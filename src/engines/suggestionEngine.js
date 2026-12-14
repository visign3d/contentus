import {
  clamp,
  jaccardSimilarity,
  posteriorMean,
  thompsonSelect,
  updatePolicyWeights,
  updatePosterior,
} from './bandit.js';
import { uid } from '../store/memoryStore.js';

const LOCI = ['hooks', 'angles', 'formats', 'pacing', 'ctas'];

const PLATFORM_AFFINITY = {
  instagram_reel: { fm_reel: 0.96, fm_short: 0.85, fm_carousel: 0.55, fm_thread: 0.35, fm_dispatch: 0.25 },
  tiktok: { fm_short: 0.96, fm_reel: 0.92, fm_carousel: 0.65, fm_thread: 0.3, fm_dispatch: 0.2 },
  carousel: { fm_carousel: 0.98, fm_thread: 0.72, fm_reel: 0.52, fm_short: 0.42, fm_dispatch: 0.58 },
  x_thread: { fm_thread: 0.98, fm_carousel: 0.72, fm_dispatch: 0.76, fm_reel: 0.42, fm_short: 0.4 },
  youtube_short: { fm_short: 0.96, fm_reel: 0.94, fm_carousel: 0.45, fm_thread: 0.35, fm_dispatch: 0.25 },
  newsletter: { fm_dispatch: 0.98, fm_thread: 0.78, fm_carousel: 0.66, fm_reel: 0.32, fm_short: 0.3 },
};

const FORMAT_TO_PLATFORM = {
  fm_reel: 'instagram_reel',
  fm_carousel: 'carousel',
  fm_thread: 'x_thread',
  fm_short: 'tiktok',
  fm_dispatch: 'newsletter',
};

/**
 * ENGINE 1: Self-Developing General Content Suggestion Engine
 * - Works for ANY domain/brand/universe
 * - Selects & combines evolutionary strategy genes via Thompson Sampling (Explore vs. Exploit)
 * - Predicts algorithmic score via an adaptive Policy Weight Matrix
 * - Self-develops by updating posteriors, tuning scoring weights, retiring weak genes,
 *   synthesizing mutated hybrid genes, and distilling learned playbook rules.
 */
export class SuggestionEngine {
  constructor(store, llmBridge, config) {
    this.store = store;
    this.llm = llmBridge;
    this.config = config;
  }

  getDomain(domainId) {
    const state = this.store.getState();
    const targetId = domainId || state.meta.activeDomainId;
    return state.domains.find((d) => d.id === targetId) || state.domains[0];
  }

  async generateSuggestions({
    domainId,
    count = 4,
    platform = 'auto',
    pillarId = 'auto',
    focusTopic = '',
    explorationRate,
  } = {}) {
    const state = this.store.getState();
    const engineState = state.suggestionEngine;
    const domain = this.getDomain(domainId);
    const expRate = explorationRate ?? this.config.explorationRate ?? 0.28;

    const recentSuggestions = state.suggestions.slice(0, 16);
    const recentGeneIds = recentSuggestions.flatMap((s) => Object.values(s.genes || {}));
    const recentTitles = recentSuggestions.map((s) => s.title);

    const generated = [];

    for (let i = 0; i < count; i++) {
      // Guarantee at least 1 exploratory mutation when generating 3+ ideas
      const isExplore =
        (count >= 3 && i === count - 1) || Math.random() < expRate;

      const pillar = this.#pickPillar(domain, pillarId, generated);
      const selectedGenes = this.#selectGeneCombo(engineState.genome, platform, domain, recentGeneIds, isExplore);
      const targetPlatform = this.#resolvePlatform(platform, selectedGenes.formats, domain);

      const candidate = await this.#synthesizeSuggestion({
        domain,
        pillar,
        selectedGenes,
        targetPlatform,
        focusTopic,
        isExplore,
        learnedRules: engineState.learnedRules,
        existingTitles: [...recentTitles, ...generated.map((g) => g.title)],
      });

      const features = this.#evaluateFeatures(candidate, selectedGenes, targetPlatform, recentTitles);
      const predictedScore = this.#scoreWithPolicy(features, engineState.policyWeights);

      const suggestion = {
        id: uid('sug'),
        domainId: domain.id,
        domainName: domain.name,
        pillarId: pillar.id,
        pillarName: pillar.name,
        platform: targetPlatform,
        mode: isExplore ? 'EXPLORE' : 'EXPLOIT',
        generation: engineState.generation,
        title: candidate.title,
        hook: candidate.hook,
        concept: candidate.concept,
        visualAngle: candidate.visualAngle,
        whyItWorks: candidate.whyItWorks,
        genes: {
          hooks: selectedGenes.hooks.id,
          angles: selectedGenes.angles.id,
          formats: selectedGenes.formats.id,
          pacing: selectedGenes.pacing.id,
          ctas: selectedGenes.ctas.id,
        },
        geneLabels: {
          hook: selectedGenes.hooks.name,
          angle: selectedGenes.angles.name,
          format: selectedGenes.formats.name,
          pacing: selectedGenes.pacing.name,
          cta: selectedGenes.ctas.name,
        },
        features,
        predictedScore,
        observedReward: null,
        feedbackCount: 0,
        status: 'suggested',
        provider: candidate.provider,
        createdAt: new Date().toISOString(),
      };

      generated.push(suggestion);
      recentGeneIds.push(...Object.values(suggestion.genes));
    }

    // Rank by predicted score (keeping clear explore tags)
    generated.sort((a, b) => b.predictedScore - a.predictedScore);

    state.suggestions.unshift(...generated);
    state.suggestions = state.suggestions.slice(0, 120);
    await this.store.save();

    return generated;
  }

  /**
   * Ingest performance feedback (real metrics or creator rating) and immediately update:
   * 1. Every contributing strategy gene's Bayesian Beta posterior
   * 2. The adaptive Scoring Policy Weight Matrix
   */
  async recordFeedback(suggestionId, metrics = {}) {
    const state = this.store.getState();
    const suggestion = state.suggestions.find((s) => s.id === suggestionId);
    if (!suggestion) {
      throw new Error(`Suggestion not found: ${suggestionId}`);
    }

    const reward = computeNormalizedReward(metrics);
    suggestion.observedReward =
      suggestion.observedReward == null
        ? reward
        : Number(((suggestion.observedReward * suggestion.feedbackCount + reward) / (suggestion.feedbackCount + 1)).toFixed(4));
    suggestion.feedbackCount += 1;
    suggestion.lastMetrics = metrics;
    suggestion.status = reward >= 0.7 ? 'winner' : reward <= 0.35 ? 'underperformed' : 'evaluated';

    const genome = state.suggestionEngine.genome;
    for (const locus of LOCI) {
      const geneId = suggestion.genes?.[locus];
      const allele = genome[locus]?.find((g) => g.id === geneId);
      if (allele) {
        updatePosterior(allele, reward, 1.0);
      }
    }

    // Self-develop scoring weights toward what actually produced reward
    const beforeWeights = { ...state.suggestionEngine.policyWeights };
    state.suggestionEngine.policyWeights = updatePolicyWeights(
      state.suggestionEngine.policyWeights,
      suggestion.features,
      reward,
      0.16
    );

    const entry = {
      id: uid('fb'),
      targetType: 'suggestion',
      targetId: suggestionId,
      reward,
      predictedScore: suggestion.predictedScore,
      predictionError: Number(Math.abs(reward - suggestion.predictedScore).toFixed(4)),
      metrics,
      timestamp: new Date().toISOString(),
    };
    state.feedbackLog.unshift(entry);
    state.feedbackLog = state.feedbackLog.slice(0, 250);
    state.meta.totalFeedbackCount += 1;
    state.meta.feedbackSinceLastEvolution += 1;

    await this.store.save();

    return {
      suggestion,
      reward,
      beforeWeights,
      afterWeights: state.suggestionEngine.policyWeights,
      feedbackEntry: entry,
    };
  }

  /**
   * Evolutionary Self-Development Step:
   * - Promotes high-performing alleles to 'elite'
   * - Retires consistently weak alleles (while protecting diversity)
   * - Synthesizes mutated / crossed-over offspring alleles from top performers
   * - Distills quantitative Learned Algorithmic Rules from recent feedback
   */
  async evolve({ reason = 'scheduled_evolution' } = {}) {
    const state = this.store.getState();
    const eng = state.suggestionEngine;
    const genome = eng.genome;
    const changes = [];

    eng.generation += 1;
    const nextGen = eng.generation;

    for (const locus of LOCI) {
      const pool = genome[locus];
      const active = pool.filter((g) => g.status !== 'retired');
      if (active.length < 2) continue;

      const ranked = [...active].sort(
        (a, b) => posteriorMean(b.alpha, b.beta) - posteriorMean(a.alpha, a.beta)
      );

      // 1. Promote elite top performers
      const top = ranked[0];
      const topMean = posteriorMean(top.alpha, top.beta);
      if (top.uses >= 2 && topMean >= 0.62 && top.status !== 'elite') {
        top.status = 'elite';
        changes.push(`Promoted ${locus} allele "${top.name}" to ELITE (mean ${(topMean * 100).toFixed(0)}%).`);
      }

      // 2. Retire weak performers if pool stays >= 4 active alleles
      const weakest = ranked[ranked.length - 1];
      const weakMean = posteriorMean(weakest.alpha, weakest.beta);
      if (active.length > 4 && weakest.uses >= 3 && weakMean < 0.42) {
        weakest.status = 'retired';
        changes.push(`Retired weak ${locus} allele "${weakest.name}" (mean ${(weakMean * 100).toFixed(0)}% over ${weakest.uses} uses).`);
      }

      // 3. Crossover + Mutation of top 2 alleles on key loci (hooks, angles, pacing)
      if (['hooks', 'angles', 'pacing', 'ctas'].includes(locus) && ranked.length >= 2) {
        const parentA = ranked[0];
        const parentB = ranked[1];
        const activeCountNow = pool.filter((g) => g.status !== 'retired').length;
        const alreadyCrossed = pool.some(
          (g) =>
            g.parentIds?.includes(parentA.id) &&
            g.parentIds?.includes(parentB.id)
        );
        if (!alreadyCrossed && activeCountNow < 9 && (parentA.uses >= 1 || nextGen > 1)) {
          const mutant = await this.#mutateAllele(locus, parentA, parentB, nextGen);
          pool.push(mutant);
          changes.push(`Synthesized Gen-${nextGen} ${locus} mutation "${mutant.name}" from "${parentA.name}" × "${parentB.name}".`);
        }
      }
    }

    // 4. Distill new Learned Algorithmic Rules from evaluated suggestions
    const evaluated = state.suggestions.filter((s) => s.observedReward != null);
    if (evaluated.length >= 2) {
      const sorted = [...evaluated].sort((a, b) => b.observedReward - a.observedReward);
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];
      const delta = Math.round((best.observedReward - worst.observedReward) * 100);
      if (delta >= 8) {
        const ruleText = `On ${best.platform}, combining "${best.geneLabels.hook}" + "${best.geneLabels.angle}" (${best.geneLabels.pacing}) outperformed bottom baseline by +${delta} pts.`;
        const exists = eng.learnedRules.some((r) => r.text === ruleText);
        if (!exists) {
          eng.learnedRules.unshift({
            id: uid('rule'),
            generation: nextGen,
            text: ruleText,
            confidence: Number(clamp(0.6 + delta / 100, 0.62, 0.96).toFixed(2)),
            evidenceCount: evaluated.length,
          });
          eng.learnedRules = eng.learnedRules.slice(0, 14);
          changes.push(`Distilled new algorithmic rule: ${ruleText}`);
        }
      }
    }

    if (!changes.length) {
      changes.push(`Completed Gen-${nextGen} calibration pass; exploring more combinations before pruning.`);
    }

    const avgPredicted = average(state.suggestions.slice(0, 20).map((s) => s.predictedScore));
    const avgObserved = average(evaluated.slice(0, 20).map((s) => s.observedReward));

    const lineageRecord = {
      id: uid('evo'),
      generation: nextGen,
      engine: 'suggestionEngine',
      reason,
      timestamp: new Date().toISOString(),
      summary: `Suggestion Engine evolved to Gen ${nextGen} (${changes.length} adaptation${changes.length === 1 ? '' : 's'}).`,
      changes,
      metricsSnapshot: {
        avgPredictedScore: avgPredicted,
        avgObservedReward: avgObserved,
        policyWeights: { ...eng.policyWeights },
      },
    };

    state.evolutionLineage.unshift(lineageRecord);
    state.evolutionLineage = state.evolutionLineage.slice(0, 80);
    await this.store.save();

    return lineageRecord;
  }

  #pickPillar(domain, pillarId, alreadyGenerated) {
    if (pillarId && pillarId !== 'auto') {
      const exact = domain.pillars.find((p) => p.id === pillarId);
      if (exact) return exact;
    }
    const usedIds = new Set(alreadyGenerated.map((g) => g.pillarId));
    const unused = domain.pillars.filter((p) => !usedIds.has(p.id));
    const pool = unused.length ? unused : domain.pillars;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  #selectGeneCombo(genome, requestedPlatform, domain, recentGeneIds, isExplore) {
    const selected = {};
    for (const locus of LOCI) {
      let pool = genome[locus];
      if (locus === 'formats' && requestedPlatform && requestedPlatform !== 'auto') {
        const affinities = PLATFORM_AFFINITY[requestedPlatform];
        if (affinities) {
          const matched = pool.filter((g) => (affinities[g.id] ?? 0.5) >= 0.7 && g.status !== 'retired');
          if (matched.length) pool = matched;
        }
      }
      selected[locus] = thompsonSelect(pool, { recentIds: recentGeneIds, explore: isExplore });
    }
    return selected;
  }

  #resolvePlatform(requestedPlatform, formatGene, domain) {
    if (requestedPlatform && requestedPlatform !== 'auto') return requestedPlatform;
    const inferred = FORMAT_TO_PLATFORM[formatGene.id];
    if (inferred && domain.platforms.includes(inferred)) return inferred;
    return domain.platforms[Math.floor(Math.random() * domain.platforms.length)] || 'instagram_reel';
  }

  async #synthesizeSuggestion({
    domain,
    pillar,
    selectedGenes,
    targetPlatform,
    focusTopic,
    isExplore,
    learnedRules,
    existingTitles,
  }) {
    const topicSeed = focusTopic?.trim() || pillar.focus.split(',')[0].trim();

    // Try live LLM if configured
    const llmResult = await this.llm.generateJSON({
      systemPrompt:
        'You are the Self-Developing Content Suggestion Engine of contentus.samaversum. Output strictly valid JSON with keys: title, hook, concept, visualAngle, whyItWorks.',
      userPrompt: JSON.stringify({
        domain: {
          name: domain.name,
          tagline: domain.tagline,
          audience: domain.audience,
          voice: domain.voice,
          constraints: domain.constraints,
        },
        pillar,
        focusTopic: topicSeed,
        platform: targetPlatform,
        mode: isExplore ? 'EXPLORE_NOVEL_MUTATION' : 'EXPLOIT_PROVEN_PATTERN',
        selectedGenes: {
          hook: selectedGenes.hooks.name + ' — ' + selectedGenes.hooks.description,
          angle: selectedGenes.angles.name + ' — ' + selectedGenes.angles.description,
          format: selectedGenes.formats.name + ' — ' + selectedGenes.formats.description,
          pacing: selectedGenes.pacing.name + ' — ' + selectedGenes.pacing.description,
          cta: selectedGenes.ctas.name + ' — ' + selectedGenes.ctas.description,
        },
        learnedRules: learnedRules.slice(0, 4).map((r) => r.text),
        avoidDuplicateTitles: existingTitles.slice(0, 8),
      }),
      temperature: isExplore ? 0.92 : 0.72,
    });

    if (llmResult.ok && llmResult.data?.title && llmResult.data?.hook) {
      return {
        title: String(llmResult.data.title),
        hook: String(llmResult.data.hook),
        concept: String(llmResult.data.concept || ''),
        visualAngle: String(llmResult.data.visualAngle || ''),
        whyItWorks: String(llmResult.data.whyItWorks || ''),
        provider: llmResult.provider,
      };
    }

    // Rich local evolutionary synthesis engine (zero-dependency fallback)
    return this.#localSynthesize({
      domain,
      pillar,
      selectedGenes,
      targetPlatform,
      topicSeed,
      isExplore,
    });
  }

  #localSynthesize({ domain, pillar, selectedGenes, targetPlatform, topicSeed, isExplore }) {
    const keyword =
      domain.keywords[Math.floor(Math.random() * domain.keywords.length)] || pillar.name;
    const artifact = `${pillar.name} Artifact #${Math.floor(10 + Math.random() * 89)}`;

    const hookText = (selectedGenes.hooks.template || 'What if {topic} hides a second rule?')
      .replaceAll('{concept}', topicSeed.toLowerCase())
      .replaceAll('{topic}', topicSeed.toLowerCase())
      .replaceAll('{pillar}', pillar.name)
      .replaceAll('{domain}', domain.name)
      .replaceAll('{artifact}', artifact);

    const titleTemplates = [
      `${pillar.name}: ${capitalize(selectedGenes.angles.name)} of ${capitalize(topicSeed)}`,
      `Inside ${domain.name} — ${capitalize(topicSeed)} via ${selectedGenes.hooks.name}`,
      `Why ${capitalize(topicSeed)} Breaks Under ${pillar.name} Logic`,
      `${artifact}: ${capitalize(selectedGenes.angles.name)} for ${capitalize(keyword)}`,
      `The Hidden ${selectedGenes.angles.name} Behind ${pillar.name}`,
    ];
    const title = titleTemplates[Math.floor(Math.random() * titleTemplates.length)];

    const concept =
      `Build a ${selectedGenes.formats.name.toLowerCase()} for ${targetPlatform} anchored in "${pillar.name}" (${pillar.focus}). ` +
      `Apply ${selectedGenes.angles.name} with ${selectedGenes.pacing.name.toLowerCase()} pacing: ` +
      `open with "${selectedGenes.hooks.name}", reveal the core mechanics of ${topicSeed.toLowerCase()}, and close with "${selectedGenes.ctas.name}".`;

    const visualAngle =
      `High-contrast ${domain.name} visual motif: stark architectural framing around ${pillar.name.toLowerCase()}, ` +
      `progressive micro-zoom on ${topicSeed.toLowerCase()}, subtle kinetic typography syncing to ${selectedGenes.pacing.name.toLowerCase()} rhythm.`;

    const hookMean = Math.round(posteriorMean(selectedGenes.hooks.alpha, selectedGenes.hooks.beta) * 100);
    const angleMean = Math.round(posteriorMean(selectedGenes.angles.alpha, selectedGenes.angles.beta) * 100);
    const whyItWorks = isExplore
      ? `Exploration probe: tests under-sampled synergy between "${selectedGenes.hooks.name}" (${hookMean}% prior) and "${selectedGenes.angles.name}" (${angleMean}% prior) to discover fresh algorithmic pockets.`
      : `Exploitation pick: combines high-posterior genes ("${selectedGenes.hooks.name}" at ${hookMean}% + "${selectedGenes.angles.name}" at ${angleMean}%) tuned for ${targetPlatform} retention & saves.`;

    return { title, hook: hookText, concept, visualAngle, whyItWorks, provider: 'local' };
  }

  #evaluateFeatures(candidate, selectedGenes, targetPlatform, recentTitles) {
    const hookMean = posteriorMean(selectedGenes.hooks.alpha, selectedGenes.hooks.beta);
    const angleMean = posteriorMean(selectedGenes.angles.alpha, selectedGenes.angles.beta);
    const pacingMean = posteriorMean(selectedGenes.pacing.alpha, selectedGenes.pacing.beta);
    const ctaMean = posteriorMean(selectedGenes.ctas.alpha, selectedGenes.ctas.beta);

    const hookWordCount = candidate.hook.split(/\s+/).filter(Boolean).length;
    const hookConciseness = hookWordCount <= 15 ? 0.92 : hookWordCount <= 22 ? 0.78 : 0.62;
    const hookPull = clamp(hookMean * 0.65 + hookConciseness * 0.35, 0.1, 0.99);

    let maxSim = 0;
    for (const prev of recentTitles.slice(0, 12)) {
      maxSim = Math.max(maxSim, jaccardSimilarity(candidate.title, prev));
    }
    const mutationBonus = Object.values(selectedGenes).some((g) => g.generation > 1) ? 0.08 : 0;
    const novelty = clamp(1 - maxSim * 0.85 + mutationBonus, 0.15, 0.99);

    const affinities = PLATFORM_AFFINITY[targetPlatform] || {};
    const formatAffinity = affinities[selectedGenes.formats.id] ?? 0.75;
    const platformFit = clamp(formatAffinity * 0.7 + posteriorMean(selectedGenes.formats.alpha, selectedGenes.formats.beta) * 0.3, 0.15, 0.99);

    const retentionPotential = clamp(pacingMean * 0.55 + hookPull * 0.45, 0.15, 0.99);
    const shareability = clamp(angleMean * 0.5 + ctaMean * 0.5, 0.15, 0.99);
    const domainCoherence = clamp(0.76 + (candidate.visualAngle.length > 40 ? 0.12 : 0) + (candidate.concept.length > 60 ? 0.06 : 0), 0.2, 0.98);

    return {
      hookPull: round3(hookPull),
      novelty: round3(novelty),
      platformFit: round3(platformFit),
      retentionPotential: round3(retentionPotential),
      shareability: round3(shareability),
      domainCoherence: round3(domainCoherence),
    };
  }

  #scoreWithPolicy(features, weights) {
    let total = 0;
    let wSum = 0;
    for (const [k, w] of Object.entries(weights)) {
      total += (features[k] ?? 0.5) * w;
      wSum += w;
    }
    return round3(wSum > 0 ? total / wSum : 0.5);
  }

  async #mutateAllele(locus, parentA, parentB, generation) {
    const llmResult = await this.llm.generateJSON({
      systemPrompt:
        'You are an evolutionary strategy mutator. Combine two high-performing content strategy genes into one crisp, distinct next-generation hybrid gene. Return JSON: { "name": string, "description": string, "template": string }.',
      userPrompt: JSON.stringify({ locus, parentA, parentB, generation }),
      temperature: 0.88,
    });

    if (llmResult.ok && llmResult.data?.name) {
      return {
        id: uid(`${locus.slice(0, 2)}_g${generation}`),
        name: String(llmResult.data.name),
        description: String(llmResult.data.description || `Hybrid of ${parentA.name} and ${parentB.name}`),
        template: String(llmResult.data.template || parentA.template),
        alpha: 2.3,
        beta: 1.9,
        uses: 0,
        avgScore: Number((2.3 / 4.2).toFixed(4)),
        generation,
        parentIds: [parentA.id, parentB.id],
        status: 'mutated',
        createdAt: new Date().toISOString(),
      };
    }

    const shortA = parentA.name.split(/\s+/)[0];
    const shortB = parentB.name.split(/\s+/).slice(-1)[0];
    const hybridName = `${shortA}-${shortB} Hybrid G${generation}`;
    return {
      id: uid(`${locus.slice(0, 2)}_g${generation}`),
      name: hybridName,
      description: `Gen-${generation} crossover fusing "${parentA.name}" (${parentA.description.slice(0, 48)}...) with "${parentB.name}".`,
      template:
        locus === 'hooks'
          ? `Look closer at {artifact}: ${parentA.template}`
          : `${parentA.template} + ${parentB.name}`,
      alpha: 2.3,
      beta: 1.9,
      uses: 0,
      avgScore: Number((2.3 / 4.2).toFixed(4)),
      generation,
      parentIds: [parentA.id, parentB.id],
      status: 'mutated',
      createdAt: new Date().toISOString(),
    };
  }
}

export function computeNormalizedReward(metrics = {}) {
  // Supports either a direct 0-100 / 1-5 rating OR real platform telemetry metrics
  if (typeof metrics.reward === 'number') {
    return round3(clamp(metrics.reward, 0, 1));
  }

  const signals = [];
  if (typeof metrics.rating === 'number') {
    // Accept 1-5 or 0-100
    const norm = metrics.rating > 5 ? metrics.rating / 100 : (metrics.rating - 1) / 4;
    signals.push({ val: clamp(norm, 0, 1), weight: 0.45 });
  }
  if (typeof metrics.retention === 'number') {
    signals.push({ val: clamp(metrics.retention / 100, 0, 1), weight: 0.3 });
  }
  if (typeof metrics.saveRate === 'number') {
    // 8%+ save rate is exceptional
    signals.push({ val: clamp(metrics.saveRate / 8, 0, 1), weight: 0.2 });
  }
  if (typeof metrics.shareRate === 'number') {
    // 5%+ share rate is exceptional
    signals.push({ val: clamp(metrics.shareRate / 5, 0, 1), weight: 0.2 });
  }
  if (typeof metrics.ctr === 'number') {
    // 10%+ CTR is exceptional
    signals.push({ val: clamp(metrics.ctr / 10, 0, 1), weight: 0.15 });
  }

  if (!signals.length) return 0.5;
  const weightSum = signals.reduce((acc, s) => acc + s.weight, 0);
  const weighted = signals.reduce((acc, s) => acc + s.val * s.weight, 0) / weightSum;
  return round3(clamp(weighted, 0, 1));
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function round3(n) {
  return Number(n.toFixed(3));
}

function average(nums) {
  const valid = nums.filter((n) => typeof n === 'number' && !Number.isNaN(n));
  if (!valid.length) return null;
  return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(3));
}
