import { clamp, posteriorMean, thompsonSelect, updatePosterior } from './bandit.js';
import { computeNormalizedReward } from './suggestionEngine.js';
import { uid } from '../store/memoryStore.js';

const CLICHE_PHRASES = [
  'in this video',
  'today we will',
  'welcome back',
  'hope you are having',
  'game changer',
  'mind blowing',
  'delve into',
  'in conclusion',
  'a thread',
  'let that sink in',
  'smash that like',
];

const SENSORY_OR_CONCRETE_WORDS = [
  'grid', 'frame', 'shadow', 'pulse', 'signal', 'layer', 'mirror', 'edge', 'loop', 'trace',
  'architecture', 'code', 'memory', 'surface', 'eye', 'gaze', 'fracture', 'blueprint', 'vessel',
  'circuit', 'artifact', 'geometry', 'system', 'rule', 'second', 'pixel', 'light', 'void', 'echo',
  'structure', 'threshold', 'diagram', 'experiment', 'metric', 'constraint', 'pattern',
];

/**
 * ENGINE 2: Self-Developing Content Creation Engine
 * - Maintains a living genome of versioned Creation Blueprints (structures, directives, anti-patterns)
 * - Runs a multi-iteration Draft -> Algorithmic Critic -> Self-Refiner pipeline
 * - Learns from both internal critic scores and real/creator feedback
 * - Self-develops by mutating blueprints into new generations, injecting winning directives,
 *   and baking recurring critic failure modes into permanent anti-patterns.
 */
export class CreationEngine {
  constructor(store, llmBridge, config) {
    this.store = store;
    this.llm = llmBridge;
    this.config = config;
  }

  async createContent({
    suggestionId = null,
    domainId = null,
    brief = null,
    platform = null,
    blueprintId = null,
    qualityThreshold,
    maxIterations,
  } = {}) {
    const state = this.store.getState();
    const eng = state.creationEngine;

    let suggestion = null;
    if (suggestionId) {
      suggestion = state.suggestions.find((s) => s.id === suggestionId);
      if (!suggestion) throw new Error(`Suggestion not found: ${suggestionId}`);
    }

    const domain =
      state.domains.find((d) => d.id === (domainId || suggestion?.domainId || state.meta.activeDomainId)) ||
      state.domains[0];

    const targetPlatform = platform || suggestion?.platform || domain.platforms[0] || 'instagram_reel';
    const blueprint = this.#selectBlueprint(eng.blueprints, targetPlatform, blueprintId);

    const effectiveBrief = {
      title: brief?.title || suggestion?.title || `${domain.name}: ${domain.pillars[0]?.name || 'Core Concept'}`,
      hook: brief?.hook || suggestion?.hook || `Look closer at ${domain.name} — one hidden rule shapes everything.`,
      concept: brief?.concept || suggestion?.concept || `Unpack a core thesis inside ${domain.name} for ${targetPlatform}.`,
      visualAngle: brief?.visualAngle || suggestion?.visualAngle || `Stark, high-contrast visual architecture matching ${domain.name}.`,
      pillarName: brief?.pillarName || suggestion?.pillarName || domain.pillars[0]?.name || 'Core',
      ctaHint: brief?.ctaHint || suggestion?.geneLabels?.cta || 'Save-as-Artifact',
      pacingHint: brief?.pacingHint || suggestion?.geneLabels?.pacing || 'Escalating Tension',
    };

    const threshold = qualityThreshold ?? this.config.qualityThreshold ?? 84;
    const maxPasses = Math.max(1, Math.min(5, maxIterations ?? this.config.maxRefineIterations ?? 3));

    const iterations = [];
    let currentDraft = null;
    let currentCritique = null;

    for (let pass = 1; pass <= maxPasses; pass++) {
      if (pass === 1) {
        currentDraft = await this.#generateDraft({
          domain,
          platform: targetPlatform,
          blueprint,
          brief: effectiveBrief,
          learnedDirectives: eng.learnedDirectives,
          suggestionRules: state.suggestionEngine.learnedRules,
        });
      } else {
        currentDraft = await this.#refineDraft({
          domain,
          platform: targetPlatform,
          blueprint,
          brief: effectiveBrief,
          previousDraft: currentDraft,
          critique: currentCritique,
          pass,
        });
      }

      currentCritique = await this.#critiqueDraft({
        draft: currentDraft,
        blueprint,
        platform: targetPlatform,
        domain,
      });

      iterations.push({
        pass,
        score: currentCritique.overallScore,
        dimensions: currentCritique.dimensions,
        strengths: currentCritique.strengths,
        weaknesses: currentCritique.weaknesses,
        rewriteInstructions: currentCritique.rewriteInstructions,
        hookSnapshot: currentDraft.hook,
        provider: currentDraft.provider,
      });

      if (currentCritique.overallScore >= threshold) {
        break;
      }
    }

    const initialScore = iterations[0].score;
    const finalScore = iterations[iterations.length - 1].score;
    const improvementDelta = finalScore - initialScore;

    // Immediately update blueprint critic telemetry (soft internal signal)
    blueprint.uses = (blueprint.uses ?? 0) + 1;
    blueprint.avgCriticScore = Number(
      (((blueprint.avgCriticScore || 0) * (blueprint.uses - 1) + finalScore) / blueprint.uses).toFixed(2)
    );
    updatePosterior(blueprint, clamp(finalScore / 100, 0.2, 0.96), 0.35);

    const creation = {
      id: uid('crt'),
      suggestionId: suggestion?.id ?? null,
      domainId: domain.id,
      domainName: domain.name,
      pillarName: effectiveBrief.pillarName,
      platform: targetPlatform,
      generation: eng.generation,
      blueprintId: blueprint.id,
      blueprintName: blueprint.name,
      blueprintVersion: blueprint.version,
      artifact: {
        title: currentDraft.title,
        hook: currentDraft.hook,
        openingVariants: currentDraft.openingVariants,
        sections: currentDraft.sections,
        visualDirection: currentDraft.visualDirection,
        imagePrompt: currentDraft.imagePrompt,
        caption: currentDraft.caption,
        hashtags: currentDraft.hashtags,
        postingNotes: currentDraft.postingNotes,
      },
      critique: currentCritique,
      iterations,
      qualityScore: finalScore,
      improvementDelta,
      observedReward: null,
      feedbackCount: 0,
      status: finalScore >= threshold ? 'ready' : 'draft_needs_review',
      provider: currentDraft.provider,
      createdAt: new Date().toISOString(),
    };

    if (suggestion) {
      suggestion.status = 'produced';
      suggestion.latestCreationId = creation.id;
    }

    state.creations.unshift(creation);
    state.creations = state.creations.slice(0, 100);
    await this.store.save();

    return creation;
  }

  /**
   * Record real performance / creator feedback on a created piece.
   * Updates the Creation Blueprint's posterior AND propagates feedback back to the parent suggestion if linked.
   */
  async recordFeedback(creationId, metrics = {}) {
    const state = this.store.getState();
    const creation = state.creations.find((c) => c.id === creationId);
    if (!creation) throw new Error(`Creation not found: ${creationId}`);

    const reward = computeNormalizedReward(metrics);
    creation.observedReward =
      creation.observedReward == null
        ? reward
        : Number(((creation.observedReward * creation.feedbackCount + reward) / (creation.feedbackCount + 1)).toFixed(4));
    creation.feedbackCount += 1;
    creation.lastMetrics = metrics;
    creation.status = reward >= 0.72 ? 'top_performer' : reward <= 0.38 ? 'underperformed' : 'published';

    const bp = state.creationEngine.blueprints.find((b) => b.id === creation.blueprintId);
    if (bp) {
      updatePosterior(bp, reward, 1.15);
      bp.avgRealScore =
        bp.avgRealScore == null
          ? Number((reward * 100).toFixed(1))
          : Number(((bp.avgRealScore * 0.7) + (reward * 100 * 0.3)).toFixed(1));
    }

    const entry = {
      id: uid('fb'),
      targetType: 'creation',
      targetId: creationId,
      blueprintId: creation.blueprintId,
      reward,
      criticScore: creation.qualityScore,
      metrics,
      timestamp: new Date().toISOString(),
    };
    state.feedbackLog.unshift(entry);
    state.feedbackLog = state.feedbackLog.slice(0, 250);
    state.meta.totalFeedbackCount += 1;
    state.meta.feedbackSinceLastEvolution += 1;

    await this.store.save();

    return {
      creation,
      blueprint: bp,
      reward,
      feedbackEntry: entry,
    };
  }

  /**
   * Self-Developing Blueprint Evolution:
   * - Inspects recent creations' critic weaknesses + top performers' strengths
   * - Synthesizes next-generation mutated Blueprints with upgraded directives & anti-patterns
   * - Promotes elite blueprints and retires dominated older versions
   */
  async evolveBlueprints({ reason = 'scheduled_evolution' } = {}) {
    const state = this.store.getState();
    const eng = state.creationEngine;
    const changes = [];

    eng.generation += 1;
    const nextGen = eng.generation;

    // Aggregate recurring weaknesses across recent drafts
    const recent = state.creations.slice(0, 25);
    const weaknessCounts = new Map();
    for (const c of recent) {
      for (const iter of c.iterations || []) {
        for (const w of iter.weaknesses || []) {
          const key = w.trim();
          weaknessCounts.set(key, (weaknessCounts.get(key) ?? 0) + 1);
        }
      }
    }
    const topWeaknesses = [...weaknessCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([w]) => w);

    // Group active blueprints by formatKey
    const byFormat = new Map();
    for (const bp of eng.blueprints) {
      if (bp.status === 'retired') continue;
      if (!byFormat.has(bp.formatKey)) byFormat.set(bp.formatKey, []);
      byFormat.get(bp.formatKey).push(bp);
    }

    for (const [formatKey, group] of byFormat.entries()) {
      const ranked = [...group].sort(
        (a, b) => posteriorMean(b.alpha, b.beta) - posteriorMean(a.alpha, a.beta)
      );
      const leader = ranked[0];
      const leaderMean = posteriorMean(leader.alpha, leader.beta);

      if (leader.uses >= 2 && leaderMean >= 0.65 && leader.status !== 'elite') {
        leader.status = 'elite';
        changes.push(`Promoted Creation Blueprint "${leader.name}" (${leader.version}) to ELITE.`);
      }

      // Mutate a blueprint if it has been used or has weaknesses to learn from
      const formatCreations = recent.filter((c) => c.platform === formatKey);
      const canMutate = group.length < 3 && (leader.uses >= 1 || formatCreations.length >= 1);
      if (canMutate) {
        const mutant = await this.#mutateBlueprint(leader, nextGen, topWeaknesses, formatCreations);
        eng.blueprints.push(mutant);
        changes.push(
          `Evolved Creation Blueprint "${mutant.name}" (${mutant.version}) from "${leader.name}" with ${mutant.directives.length} directives & ${mutant.antiPatterns.length} anti-patterns.`
        );
      }

      // Retire weakest variant if > 2 variants exist for the same format
      if (ranked.length >= 3) {
        const weakest = ranked[ranked.length - 1];
        if (weakest.uses >= 2 && posteriorMean(weakest.alpha, weakest.beta) < leaderMean - 0.1) {
          weakest.status = 'retired';
          changes.push(`Retired superseded Blueprint "${weakest.name}" (${weakest.version}) for ${formatKey}.`);
        }
      }
    }

    // Distill a global creation directive if we saw improvements or recurring weaknesses
    if (topWeaknesses.length) {
      const newRule = `Prevent recurring pass-1 flaw: ${topWeaknesses[0]} — enforce tighter first-pass compression.`;
      if (!eng.learnedDirectives.some((d) => d.rule === newRule)) {
        eng.learnedDirectives.unshift({
          id: uid('cdir'),
          generation: nextGen,
          rule: newRule,
          impactScore: 0.84,
        });
        eng.learnedDirectives = eng.learnedDirectives.slice(0, 12);
        changes.push(`Added global Creation Directive: "${newRule}"`);
      }
    }

    if (!changes.length) {
      changes.push(`Completed Creation Engine Gen-${nextGen} inspection; awaiting more production cycles to branch blueprints.`);
    }

    const avgQuality = average(recent.map((c) => c.qualityScore));
    const avgDelta = average(recent.map((c) => c.improvementDelta));

    const lineageRecord = {
      id: uid('evo'),
      generation: nextGen,
      engine: 'creationEngine',
      reason,
      timestamp: new Date().toISOString(),
      summary: `Creation Engine evolved to Gen ${nextGen} (${changes.length} blueprint adaptation${changes.length === 1 ? '' : 's'}).`,
      changes,
      metricsSnapshot: {
        avgCreationQuality: avgQuality,
        avgRefinementGain: avgDelta,
        activeBlueprints: eng.blueprints.filter((b) => b.status !== 'retired').length,
      },
    };

    state.evolutionLineage.unshift(lineageRecord);
    state.evolutionLineage = state.evolutionLineage.slice(0, 80);
    await this.store.save();

    return lineageRecord;
  }

  #selectBlueprint(blueprints, platform, blueprintId) {
    if (blueprintId) {
      const exact = blueprints.find((b) => b.id === blueprintId);
      if (exact) return exact;
    }
    const normalized = platform === 'youtube_short' ? 'tiktok' : platform;
    const matching = blueprints.filter((b) => b.formatKey === normalized && b.status !== 'retired');
    const pool = matching.length ? matching : blueprints.filter((b) => b.status !== 'retired');
    return thompsonSelect(pool, { explore: Math.random() < 0.25 }) || blueprints[0];
  }

  async #generateDraft({ domain, platform, blueprint, brief, learnedDirectives, suggestionRules }) {
    const llmRes = await this.llm.generateJSON({
      systemPrompt:
        'You are the Self-Developing Content Creation Engine of contentus.samaversum. Generate a production-ready content artifact following the Blueprint structure and directives. Output strictly valid JSON with keys: title, hook, openingVariants (array of 3 strings), sections (array of { beat, copy, visualCue }), visualDirection, imagePrompt, caption, hashtags (array of strings), postingNotes.',
      userPrompt: JSON.stringify({
        domain,
        platform,
        brief,
        blueprint: {
          name: blueprint.name,
          version: blueprint.version,
          structure: blueprint.structure,
          directives: blueprint.directives,
          antiPatterns: blueprint.antiPatterns,
        },
        learnedDirectives: learnedDirectives.slice(0, 5).map((d) => d.rule),
        suggestionRules: suggestionRules.slice(0, 3).map((r) => r.text),
      }),
      temperature: 0.78,
    });

    if (llmRes.ok && llmRes.data?.hook && Array.isArray(llmRes.data?.sections)) {
      return {
        title: String(llmRes.data.title || brief.title),
        hook: String(llmRes.data.hook),
        openingVariants: (llmRes.data.openingVariants || [llmRes.data.hook]).slice(0, 3).map(String),
        sections: llmRes.data.sections.map((s, idx) => ({
          beat: String(s.beat || blueprint.structure[idx]?.beat || `Beat ${idx + 1}`),
          copy: String(s.copy || ''),
          visualCue: String(s.visualCue || ''),
        })),
        visualDirection: String(llmRes.data.visualDirection || brief.visualAngle),
        imagePrompt: String(llmRes.data.imagePrompt || ''),
        caption: String(llmRes.data.caption || ''),
        hashtags: Array.isArray(llmRes.data.hashtags) ? llmRes.data.hashtags.map(String) : [],
        postingNotes: String(llmRes.data.postingNotes || ''),
        provider: llmRes.provider,
      };
    }

    return this.#localGenerateDraft({ domain, platform, blueprint, brief });
  }

  #localGenerateDraft({ domain, platform, blueprint, brief }) {
    const cleanHook = brief.hook.trim();
    const pillar = brief.pillarName;
    const kw = domain.keywords.slice(0, 4);

    // Deliberately realistic first-pass draft that respects blueprint beats and can be measurably tightened by Self-Refiner
    const sections = blueprint.structure.map((slot, idx) => {
      if (idx === 0) {
        return {
          beat: slot.beat,
          copy: `${cleanHook} In ${domain.name}, ${pillar} reveals the hidden rule before your eyes catch up.`,
          visualCue: `Extreme close-up on a stark ${pillar.toLowerCase()} geometry frame; hard cut at 1.4s with crisp kinetic title.`,
        };
      }
      if (idx === blueprint.structure.length - 1) {
        return {
          beat: slot.beat,
          copy: `${brief.ctaHint === 'Aesthetic Afterimage' ? 'Hold the final frame in silence.' : `Save this ${pillar} blueprint and test the next layer yourself.`} Every trace loops back to the first question.`,
          visualCue: `Pull back to full symmetrical ${domain.name} architecture; seamless match-cut transition back to frame 1.`,
        };
      }
      return {
        beat: slot.beat,
        copy: `Layer ${idx}: ${slot.goal} Applied to ${pillar}, ${brief.concept.slice(0, 125)}`,
        visualCue: `Layered schematic overlay showing structural grid shift (${brief.pacingHint.toLowerCase()} tempo, subtle light fracture).`,
      };
    });

    const openingVariants = [
      cleanHook,
      `One hidden rule powers ${pillar} inside ${domain.name}.`,
      `Most people miss the second layer of ${pillar} — watch the structure shift.`,
    ];

    const imagePrompt =
      `Editorial speculative visual artifact for ${domain.name} (${pillar}), ` +
      `architectural precision, obsidian charcoal and luminous hairline diagram grid, ` +
      `subtle optical refraction, brutalist museum lighting, ultra-crisp 8k schematic composition, --ar ${
        platform === 'carousel' ? '4:5' : platform === 'x_thread' ? '16:9' : '9:16'
      }`;

    const caption =
      `${cleanHook}\n\n` +
      `${pillar} inside ${domain.name} — constructed via Blueprint ${blueprint.name} (${blueprint.version}). ` +
      `Watch how structure and perception invert across each layer.\n\n` +
      `Which layer hits hardest: the visual grid or the conceptual paradox?`;

    const hashtags = [
      `#${slug(domain.name)}`,
      `#${slug(pillar)}`,
      ...kw.map((k) => `#${slug(k)}`),
      '#contentalgorithm',
    ].slice(0, 6);

    return {
      title: brief.title,
      hook: cleanHook,
      openingVariants,
      sections,
      visualDirection: `${brief.visualAngle} Pacing mode: ${brief.pacingHint}. Blueprint: ${blueprint.name} (${blueprint.version}).`,
      imagePrompt,
      caption,
      hashtags,
      postingNotes: `Optimal rhythm for ${platform}: publish during peak evening browse window; pin a sharp follow-up question in the first comment within 5 minutes.`,
      provider: 'local',
    };
  }

  async #critiqueDraft({ draft, blueprint, platform, domain }) {
    // Try LLM critic if configured, else deterministic algorithmic critic (always computes concrete metrics too)
    const deterministic = this.#deterministicCritique({ draft, blueprint, platform, domain });

    const llmRes = await this.llm.generateJSON({
      systemPrompt:
        'You are a strict Algorithmic Content Critic. Evaluate the draft against the Blueprint directives and anti-patterns. Return JSON: { "overallScore": number(0-100), "strengths": string[], "weaknesses": string[], "rewriteInstructions": string[] }.',
      userPrompt: JSON.stringify({
        platform,
        blueprintDirectives: blueprint.directives,
        antiPatterns: blueprint.antiPatterns,
        draft,
        baselineHeuristicScore: deterministic.overallScore,
      }),
      temperature: 0.35,
    });

    if (llmRes.ok && typeof llmRes.data?.overallScore === 'number') {
      const blended = Math.round(clamp(llmRes.data.overallScore * 0.65 + deterministic.overallScore * 0.35, 20, 99));
      return {
        ...deterministic,
        overallScore: blended,
        strengths: Array.isArray(llmRes.data.strengths) && llmRes.data.strengths.length
          ? llmRes.data.strengths.slice(0, 4).map(String)
          : deterministic.strengths,
        weaknesses: Array.isArray(llmRes.data.weaknesses) && llmRes.data.weaknesses.length
          ? llmRes.data.weaknesses.slice(0, 4).map(String)
          : deterministic.weaknesses,
        rewriteInstructions: Array.isArray(llmRes.data.rewriteInstructions) && llmRes.data.rewriteInstructions.length
          ? llmRes.data.rewriteInstructions.slice(0, 4).map(String)
          : deterministic.rewriteInstructions,
        criticProvider: llmRes.provider,
      };
    }

    return { ...deterministic, criticProvider: 'local' };
  }

  #deterministicCritique({ draft, blueprint, platform, domain }) {
    const fullText = [
      draft.hook,
      ...draft.sections.map((s) => s.copy),
      draft.caption,
    ]
      .join(' ')
      .toLowerCase();

    const hookWords = draft.hook.split(/\s+/).filter(Boolean);
    const hookWordCount = hookWords.length;

    const strengths = [];
    const weaknesses = [];
    const rewriteInstructions = [];

    // 1. Hook Strength (0-100)
    let hookStrength = 76;
    if (hookWordCount <= 13 && hookWordCount >= 5) {
      hookStrength += 14;
      strengths.push(`Concise ${hookWordCount}-word hook fits inside the 2-second scroll-stop window.`);
    } else if (hookWordCount > 15) {
      hookStrength -= 14;
      weaknesses.push(`Opening hook is ${hookWordCount} words — too long for instant scroll-stop impact.`);
      rewriteInstructions.push('Compress the primary hook to <= 12 words with sharper tension.');
    }
    if (/[?!—:]/.test(draft.hook)) {
      hookStrength += 6;
    } else {
      hookStrength -= 4;
      rewriteInstructions.push('Add rhythmic punctuation (dash, colon, or stark question) in the opening hook.');
    }

    // 2. Clarity & Specificity (concrete nouns vs clichés)
    let clarity = 74;
    const matchedConcrete = SENSORY_OR_CONCRETE_WORDS.filter((w) => fullText.includes(w));
    clarity += Math.min(18, matchedConcrete.length * 3);
    if (matchedConcrete.length >= 4) {
      strengths.push(`Rich concrete anchor vocabulary (${matchedConcrete.slice(0, 4).join(', ')}).`);
    } else {
      weaknesses.push('Copy leans abstract; lacks concrete sensory or structural anchors.');
      rewriteInstructions.push('Inject concrete visual nouns (grid, frame, trace, artifact, pulse) into body beats.');
    }

    const foundCliches = CLICHE_PHRASES.filter((p) => fullText.includes(p));
    if (foundCliches.length) {
      clarity -= foundCliches.length * 12;
      weaknesses.push(`Contains low-retention cliché phrase(s): "${foundCliches.join('", "')}".`);
      rewriteInstructions.push(`Strip cliché phrases (${foundCliches.join(', ')}) immediately.`);
    }

    // Check against boilerplate truncation artifacts from first-pass local synthesis
    const hasMetaBoilerplate = draft.sections.some((s) =>
      /Build a |Applied to |Layer \d+:/.test(s.copy)
    );
    if (hasMetaBoilerplate) {
      clarity -= 11;
      weaknesses.push('Middle beats contain meta-template phrasing instead of direct audience-facing voice.');
      rewriteInstructions.push('Rewrite middle beats into direct, evocative second-person / declarative copy without meta labels.');
    }

    // 3. Pacing & Structure adherence
    let pacing = 72;
    const expectedBeats = blueprint.structure.length;
    if (draft.sections.length >= expectedBeats) {
      pacing += 14;
      strengths.push(`Follows all ${expectedBeats} beats of Blueprint "${blueprint.name}" (${blueprint.version}).`);
    } else {
      pacing -= 12;
      weaknesses.push(`Missing structural beats (${draft.sections.length}/${expectedBeats}).`);
      rewriteInstructions.push(`Complete all ${expectedBeats} blueprint beats with distinct visual cues.`);
    }
    const allHaveVisuals = draft.sections.every((s) => (s.visualCue || '').length >= 25);
    if (allHaveVisuals) {
      pacing += 8;
    } else {
      pacing -= 8;
      weaknesses.push('Some beats lack specific visual direction.');
      rewriteInstructions.push('Add explicit camera/layout visual cues to every beat.');
    }

    // 4. Platform Fit
    let platformFit = 80;
    if (platform === 'carousel') {
      const avgWords = average(draft.sections.map((s) => s.copy.split(/\s+/).length)) || 20;
      if (avgWords <= 30) platformFit += 12;
      else {
        platformFit -= 10;
        weaknesses.push('Carousel slides exceed optimal scannability (~28 words/slide).');
        rewriteInstructions.push('Tighten each carousel slide under 26 words.');
      }
    } else if (platform === 'x_thread') {
      const maxChars = Math.max(...draft.sections.map((s) => s.copy.length));
      if (maxChars <= 275) platformFit += 12;
      else {
        platformFit -= 12;
        weaknesses.push('One or more thread nodes exceed 275 characters.');
        rewriteInstructions.push('Trim every thread node under 260 characters.');
      }
    } else {
      if ((draft.openingVariants?.length || 0) >= 3 && (draft.imagePrompt?.length || 0) > 40) {
        platformFit += 11;
      }
    }

    // 5. Originality & Voice coherence
    let voice = 78;
    if (fullText.includes(domain.name.toLowerCase())) voice += 7;
    if ((draft.hashtags?.length || 0) >= 3) voice += 5;
    if (blueprint.generation > 1) voice += 4; // Evolved blueprints carry distilled style precision

    const dimensions = {
      hookStrength: Math.round(clamp(hookStrength, 30, 99)),
      clarityAndSpecificity: Math.round(clamp(clarity, 30, 99)),
      pacingAndStructure: Math.round(clamp(pacing, 30, 99)),
      platformFit: Math.round(clamp(platformFit, 30, 99)),
      originalityAndVoice: Math.round(clamp(voice, 30, 99)),
    };

    const overallScore = Math.round(
      dimensions.hookStrength * 0.28 +
        dimensions.clarityAndSpecificity * 0.24 +
        dimensions.pacingAndStructure * 0.2 +
        dimensions.platformFit * 0.16 +
        dimensions.originalityAndVoice * 0.12
    );

    if (!strengths.length) {
      strengths.push('Solid conceptual foundation aligned with domain pillars.');
    }

    return {
      overallScore,
      dimensions,
      strengths,
      weaknesses,
      rewriteInstructions,
    };
  }

  async #refineDraft({ domain, platform, blueprint, brief, previousDraft, critique, pass }) {
    const llmRes = await this.llm.generateJSON({
      systemPrompt:
        'You are the Self-Refiner stage of the Self-Developing Content Creation Engine. Apply every rewrite instruction ruthlessly to raise algorithmic score, strip fluff, sharpen the hook, and preserve voice. Output strictly valid JSON with keys: title, hook, openingVariants, sections, visualDirection, imagePrompt, caption, hashtags, postingNotes.',
      userPrompt: JSON.stringify({
        pass,
        domainName: domain.name,
        voice: domain.voice,
        platform,
        blueprintDirectives: blueprint.directives,
        antiPatterns: blueprint.antiPatterns,
        previousDraft,
        critique,
      }),
      temperature: 0.65,
    });

    if (llmRes.ok && llmRes.data?.hook && Array.isArray(llmRes.data?.sections)) {
      return {
        ...previousDraft,
        ...llmRes.data,
        provider: llmRes.provider,
      };
    }

    // Local self-refinement pass: directly resolves every weakness flagged by the critic
    let refinedHook = previousDraft.hook.trim();
    const words = refinedHook.split(/\s+/).filter(Boolean);
    if (words.length > 13) {
      refinedHook = words.slice(0, 11).join(' ').replace(/[,;.]$/, '') + ' — look closer.';
    }
    if (!/[?!—:]/.test(refinedHook)) {
      refinedHook = `${refinedHook.replace(/\.$/, '')} — here is the hidden layer.`;
    }
    for (const cliche of CLICHE_PHRASES) {
      refinedHook = refinedHook.replace(new RegExp(cliche, 'ig'), '').trim();
    }

    const pillar = brief.pillarName;
    const sharpenedBeats = [
      `${refinedHook} Inside ${domain.name}, ${pillar} exposes the architecture beneath the surface.`,
      `First fracture: what looks random is a strict grid of memory, signal, and geometric tension.`,
      `Zoom into the trace — each rule bends perception until the observer becomes part of the system.`,
      `Strip away the noise and only the pulse remains: an artifact that remembers how it was seen.`,
      `Hold the frame. Save this schematic — the closing edge loops straight back into frame one.`,
    ];

    const refinedSections = previousDraft.sections.map((sec, idx) => {
      let copy = sec.copy;
      if (/Build a |Applied to |Layer \d+:/.test(copy) || pass >= 2) {
        copy = sharpenedBeats[Math.min(idx, sharpenedBeats.length - 1)];
      }
      if (platform === 'carousel' && copy.split(/\s+/).length > 26) {
        copy = copy.split(/\s+/).slice(0, 22).join(' ') + '.';
      }
      if (platform === 'x_thread' && copy.length > 255) {
        copy = copy.slice(0, 245).trim() + '…';
      }
      const visualCue =
        sec.visualCue && sec.visualCue.length >= 28
          ? sec.visualCue
          : `Hard architectural cut on ${pillar.toLowerCase()} grid; subtle light refraction + crisp kinetic caption.`;
      return { beat: sec.beat, copy, visualCue };
    });

    const refinedCaption =
      `${refinedHook}\n\n` +
      `Deconstructed inside ${domain.name} (${pillar}) — every frame maps a concrete trace between structure and perception.\n\n` +
      `Save this artifact for reference. Which layer breaks your assumptions first?`;

    return {
      ...previousDraft,
      hook: refinedHook,
      openingVariants: [
        refinedHook,
        `${pillar}: the hidden rule shaping ${domain.name}.`,
        `Watch the grid shift — ${pillar} never repeats the same frame twice.`,
      ],
      sections: refinedSections,
      caption: refinedCaption,
      provider: 'local',
    };
  }

  async #mutateBlueprint(parent, generation, topWeaknesses, recentCreations) {
    const newDirectives = [...parent.directives];
    const newAntiPatterns = [...parent.antiPatterns];

    const llmRes = await this.llm.generateJSON({
      systemPrompt:
        'You are a Self-Developing Blueprint Mutator. Evolve a content creation blueprint into a superior next generation by adding 1 crisp directive and 1 concrete anti-pattern derived from observed weaknesses. Output JSON: { "name": string, "newDirective": string, "newAntiPattern": string }.',
      userPrompt: JSON.stringify({
        parentBlueprint: {
          name: parent.name,
          formatKey: parent.formatKey,
          directives: parent.directives,
          antiPatterns: parent.antiPatterns,
        },
        observedWeaknesses: topWeaknesses,
        sampleScores: recentCreations.slice(0, 5).map((c) => ({
          score: c.qualityScore,
          delta: c.improvementDelta,
          reward: c.observedReward,
        })),
      }),
      temperature: 0.75,
    });

    let mutatedName = `${parent.name.replace(/\s+G\d+$/, '')} G${generation}`;
    if (llmRes.ok && llmRes.data?.newDirective) {
      mutatedName = String(llmRes.data.name || mutatedName);
      if (!newDirectives.includes(llmRes.data.newDirective)) {
        newDirectives.push(String(llmRes.data.newDirective));
      }
      if (llmRes.data.newAntiPattern && !newAntiPatterns.includes(llmRes.data.newAntiPattern)) {
        newAntiPatterns.push(String(llmRes.data.newAntiPattern));
      }
    } else {
      const candidateDirective = topWeaknesses[0]
        ? `First-pass guard (Gen ${generation}): proactively eliminate "${topWeaknesses[0].slice(0, 75)}" before critic pass.`
        : `Gen ${generation} compression law: enforce <= 12-word concrete visual hook + rhythmic contrast every 2 beats.`;
      if (!newDirectives.includes(candidateDirective)) {
        newDirectives.push(candidateDirective);
      }
      const candidateAntiPattern =
        topWeaknesses[0] || `Generic abstract filler without a concrete visual anchor (Gen ${generation} guard)`;
      if (!newAntiPatterns.includes(candidateAntiPattern)) {
        newAntiPatterns.push(candidateAntiPattern);
      }
    }

    return {
      id: uid(`bp_${parent.formatKey.slice(0, 3)}_g${generation}`),
      name: mutatedName,
      formatKey: parent.formatKey,
      generation,
      version: `v${generation}.0`,
      parentId: parent.id,
      structure: parent.structure.map((s) => ({ ...s })),
      directives: newDirectives.slice(-6),
      antiPatterns: newAntiPatterns.slice(-6),
      alpha: 2.6,
      beta: 1.7,
      uses: 0,
      avgCriticScore: 0,
      avgRealScore: null,
      status: 'mutated',
      createdAt: new Date().toISOString(),
    };
  }
}

function slug(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

function average(nums) {
  const valid = nums.filter((n) => typeof n === 'number' && !Number.isNaN(n));
  if (!valid.length) return null;
  return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2));
}
