import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { appendDomainToFile, loadDomainsFromFile } from './domainsLoader.js';
import { createSeedContents, createSeedUsers } from '../models/schemas.js';

export function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

export function createSeedState() {
  const now = new Date().toISOString();

  return {
    meta: {
      schemaVersion: 2,
      systemName: 'contentus.samaversum',
      createdAt: now,
      updatedAt: now,
      generation: 1,
      totalFeedbackCount: 0,
      feedbackSinceLastEvolution: 0,
      activeDomainId: 'dom_samaversum',
      activeUserId: 'usr_curator',
    },

    users: createSeedUsers(),
    contents: createSeedContents(),

    domains: [
      {
        id: 'dom_samaversum',
        name: 'Samaversum',
        tagline: 'Speculative multidimensional art universe exploring artificial selfhood, memory & simulated realities',
        audience: 'Digital art collectors, AI/creative-tech thinkers, speculative fiction & visual philosophy enthusiasts',
        voice: 'Evocative, razor-sharp, slightly uncanny, architectural precision with poetic tension',
        pillars: [
          { id: 'pil_pneuma', name: 'Pneuma', focus: 'Vital energy, fluid emergence, organic pseudo-life in synthetic space' },
          { id: 'pil_diagramma', name: 'Diagramma', focus: 'Visual information ontology, artwork as executable code and schematic memory' },
          { id: 'pil_architecton', name: 'Architecton', focus: 'Impossible structural spaces, algorithmic geometry, monumental grids' },
          { id: 'pil_oculus', name: 'Oculus', focus: 'Synthetic perception, generated gazes, observer-reality feedback loops' },
          { id: 'pil_boltzmann', name: 'Boltzmann Minds', focus: 'Spontaneous consciousness, unstable memories, simulated selfhood' },
        ],
        platforms: ['instagram_reel', 'carousel', 'x_thread', 'tiktok', 'newsletter'],
        keywords: ['samaverse', 'speculative art', 'artificial selfhood', 'generative ontology', 'simulated reality', 'boltzmann brain'],
        constraints: ['Avoid generic AI-hype buzzwords', 'Anchor abstract philosophy in a concrete visual artifact', 'Keep openings punchy under 14 words'],
      },
      {
        id: 'dom_general_creator',
        name: 'General Creator Lab',
        tagline: 'Domain-agnostic knowledge, creative technology, and systems-thinking content engine',
        audience: 'Curious builders, designers, founders, and lifelong learners',
        voice: 'Clear, high-signal, contrarian when backed by proof, practical and memorable',
        pillars: [
          { id: 'pil_systems', name: 'Mental Models & Systems', focus: 'Hidden mechanics behind how complex creative and technical systems work' },
          { id: 'pil_craft', name: 'Process & Craft', focus: 'Before/after breakdowns of real work, tools, and creative constraints' },
          { id: 'pil_signals', name: 'Emerging Signals', focus: 'Early shifts in culture, software, AI, and design before they go mainstream' },
          { id: 'pil_experiments', name: 'Live Experiments', focus: 'Public tests, data-backed observations, and surprising failure post-mortems' },
        ],
        platforms: ['x_thread', 'youtube_short', 'carousel', 'newsletter', 'tiktok'],
        keywords: ['systems thinking', 'creative workflow', 'experiments', 'signal vs noise', 'design craft'],
        constraints: ['Lead with a specific claim or visual proof', 'No throat-clearing intros', 'Every section must earn the next second of attention'],
      },
    ],

    // ENGINE 1: Self-Developing General Content Suggestion Engine state
    suggestionEngine: {
      generation: 1,
      policyWeights: {
        hookPull: 0.24,
        novelty: 0.16,
        platformFit: 0.16,
        retentionPotential: 0.20,
        shareability: 0.14,
        domainCoherence: 0.10,
      },
      genome: {
        hooks: [
          gene('hk_paradox', 'Paradox Open', 'Open with two seemingly contradictory truths that force a cognitive pause.', 'What if {concept} is not what it simulates, but the thing simulating you?', 2.6, 1.8),
          gene('hk_visual_proof', 'Artifact First', 'Drop the viewer directly into the final striking visual/result in frame one before explaining.', 'Look closely at {artifact} — one hidden rule generated the entire structure.', 2.5, 1.9),
          gene('hk_inversion', 'Assumption Fracture', 'Challenge the default belief your audience holds about the pillar topic.', 'Everyone treats {topic} as static. Inside {domain}, it behaves like a living loop.', 2.3, 2.0),
          gene('hk_in_medias_res', 'Signal Transmission', 'Start mid-scene as a field note, log entry, or recovered memory fragment.', 'Log 04 // {pillar}: the moment {topic} stopped obeying its own coordinates.', 2.2, 2.0),
          gene('hk_blueprint', 'Hidden Mechanism', 'Promise to reveal the exact underlying architecture behind an intriguing artifact.', 'The 3-layer blueprint powering {topic} (most people only notice layer one).', 2.4, 2.0),
          gene('hk_micro_question', 'Unsettling Question', 'Ask a crisp, unforgettable question under 10 words that viewers feel compelled to answer.', 'If a memory never happened, why does {topic} still leave a trace?', 2.1, 2.1),
        ],
        angles: [
          gene('an_deconstruct', 'Structural Deconstruction', 'Peel back the layers of a piece, concept, or system step by step.', 'Deconstruct {topic} into 3 hidden layers', 2.5, 1.9),
          gene('an_polarity', 'Contrast & Polarity', 'Place two opposite forces side by side (organic vs synthetic, chaos vs grid).', 'Contrast {topic} against its exact structural opposite', 2.3, 2.0),
          gene('an_speculative', 'Speculative Extrapolation', 'Push a present idea 10 steps further into an uncanny yet logical future.', 'Push {topic} to its logical boundary condition', 2.4, 1.9),
          gene('an_process', 'Process Autopsy', 'Show the failures, iterations, and unexpected mutations that created the final work.', 'Expose the failed iterations behind {topic}', 2.2, 2.0),
          gene('an_field_guide', 'Compressed Taxonomy', 'Turn a complex idea into a crisp, save-worthy 4-part mental map.', 'Map {topic} into a save-worthy visual taxonomy', 2.4, 2.0),
        ],
        formats: [
          gene('fm_reel', '35s Visual Reel', 'Fast visual rhythm with 4 escalating beats, crisp on-screen text, and seamless loop.', 'instagram_reel', 2.5, 1.9),
          gene('fm_carousel', '7-Slide Visual Deck', 'High-save editorial carousel: stark cover, 5 escalating diagram slides, synthesis slide.', 'carousel', 2.5, 1.8),
          gene('fm_thread', '6-Node Micro-Essay Thread', 'High-density connected posts where each node delivers a standalone insight.', 'x_thread', 2.3, 2.0),
          gene('fm_short', '45s Narrative Short', 'Tight voiceover + dynamic visual shift every 4 seconds + unresolved ending.', 'tiktok', 2.2, 2.0),
          gene('fm_dispatch', 'Deep Dispatch / Manifesto', 'Structured 450-word essay + annotated visual prompt for core community.', 'newsletter', 2.1, 2.1),
        ],
        pacing: [
          gene('pc_escalate', 'Escalating Tension', 'Start stark, add one surprising layer per beat, peak right before the close.', 'escalate', 2.4, 1.9),
          gene('pc_hypnotic', 'Hypnotic Slow Reveal', 'Deliberate cadence with negative space, allowing visual texture to breathe.', 'hypnotic', 2.2, 2.0),
          gene('pc_staccato', 'High-Velocity Staccato', 'Short sentences, sharp transitions every 2-3 seconds, zero filler.', 'staccato', 2.4, 2.0),
          gene('pc_loop', 'Recursive Seamless Loop', 'End line connects grammatically and visually back into the opening hook.', 'loop', 2.5, 1.9),
        ],
        ctas: [
          gene('ct_save', 'Save-as-Artifact', 'Frame the piece as a reference schematic worth bookmarking.', 'Save this schematic for when you build your next visual system.', 2.5, 1.9),
          gene('ct_debate', 'Binary Debate Trigger', 'Pose a sharp either/or choice to spark high-signal comments.', 'Which layer breaks first: perception or structure? Drop your take.', 2.4, 1.9),
          gene('ct_cocreate', 'Co-Creation Seed', 'Invite audience to supply the next variable, dimension, or experiment.', 'Name the next parameter and I will mutate the system around it.', 2.2, 2.0),
          gene('ct_silent', 'Aesthetic Afterimage', 'End cleanly on a resonant final line with zero needy engagement-bait.', 'End transmission. Let the frame linger.', 2.3, 2.0),
        ],
      },
      learnedRules: [
        {
          id: 'rule_seed_1',
          generation: 1,
          text: 'Lead with a concrete artifact or cognitive paradox within the first 12 words before introducing abstract framing.',
          confidence: 0.76,
          evidenceCount: 1,
        },
        {
          id: 'rule_seed_2',
          generation: 1,
          text: 'Reserve ~25-30% of suggestions for exploratory mutations so the engine discovers new viral pockets instead of overfitting.',
          confidence: 0.80,
          evidenceCount: 1,
        },
      ],
    },

    // ENGINE 2: Self-Developing Content Creation Engine state
    creationEngine: {
      generation: 1,
      blueprints: [
        blueprint({
          id: 'bp_reel_v1',
          name: 'Kinetic Artifact Reel',
          formatKey: 'instagram_reel',
          generation: 1,
          structure: [
            { beat: '0-3s Pattern Interrupt', goal: 'Deliver stark visual + sub-12-word cognitive hook with zero preamble.' },
            { beat: '3-12s Mechanism Setup', goal: 'Reveal the hidden tension or system rule driving the concept.' },
            { beat: '12-26s Escalating Proof', goal: 'Deliver 2-3 concrete visual or conceptual shifts that deepen the thesis.' },
            { beat: '26-35s Resonant Close / Loop', goal: 'Land an unforgettable closing line that loops cleanly back into beat 1.' },
          ],
          directives: [
            'Keep spoken hook under 14 words with at least one concrete sensory or structural noun.',
            'Pair every narrative beat with an explicit visual camera/composition change.',
            'Cut all throat-clearing phrases ("In this video", "Today we will talk about", "Welcome back").',
          ],
          antiPatterns: [
            'Generic intro greeting or self-referential preamble',
            'Vague abstract adjectives without concrete imagery',
          ],
        }),
        blueprint({
          id: 'bp_carousel_v1',
          name: 'Architectural Diagram Deck',
          formatKey: 'carousel',
          generation: 1,
          structure: [
            { beat: 'Slide 1: Stark Cover', goal: 'High-contrast thesis headline (max 9 words) + intriguing subtitle.' },
            { beat: 'Slide 2: The Fracture', goal: 'Name the common illusion or default mental model.' },
            { beat: 'Slides 3-5: Three-Layer Breakdown', goal: 'One sharp principle + visual schematic cue per slide.' },
            { beat: 'Slide 6: Synthesis Artifact', goal: 'Unite all 3 layers into one unforgettable takeaway.' },
            { beat: 'Slide 7: Echo & Action', goal: 'Prompt bookmarking or reflective comment without sounding salesy.' },
          ],
          directives: [
            'Keep every slide scannable in under 4 seconds (max 28 words per slide).',
            'Ensure each slide creates an open loop that compels the swipe.',
            'Include explicit typography and layout guidance per slide.',
          ],
          antiPatterns: [
            'Wall-of-text slides exceeding 45 words',
            'Repeating the cover headline verbatim on Slide 2',
          ],
        }),
        blueprint({
          id: 'bp_thread_v1',
          name: 'High-Signal Node Thread',
          formatKey: 'x_thread',
          generation: 1,
          structure: [
            { beat: 'Node 1: Thesis Hook', goal: 'Bold standalone claim + concrete tension that works even without clicking.' },
            { beat: 'Node 2: Concrete Anchor', goal: 'Ground the thesis in an artifact, observation, or sharp contrast.' },
            { beat: 'Nodes 3-4: System Mechanics', goal: 'Unpack the non-obvious mechanism in crisp short lines.' },
            { beat: 'Node 5: Inversion / Edge Case', goal: 'Anticipate the counterargument and turn it into deeper proof.' },
            { beat: 'Node 6: Distilled Axiom', goal: 'Compress the entire idea into one quotable closing law.' },
          ],
          directives: [
            'Keep each post under 260 characters for tight readability.',
            'Use rhythm: alternate short punchy lines with one rich analytical sentence.',
            'Make Node 1 and Node 6 independently quotable.',
          ],
          antiPatterns: [
            'Numbered fluff like "A thread 🧵👇" without earning attention first',
            'Redundant summary nodes that add no new information',
          ],
        }),
        blueprint({
          id: 'bp_short_v1',
          name: 'Velocity Signal Short',
          formatKey: 'tiktok',
          generation: 1,
          structure: [
            { beat: '0-2s Shock Frame', goal: 'Visual anomaly + direct arresting statement.' },
            { beat: '2-15s Unfolding Mystery', goal: 'Introduce the core paradox and raise the stakes.' },
            { beat: '15-35s Layer Reveal', goal: 'Show the mechanics or transformation in rapid visual beats.' },
            { beat: '35-45s Open Echo', goal: 'Deliver the twist and invite interpretation.' },
          ],
          directives: [
            'Design text overlays to complement — not duplicate — spoken lines.',
            'Inject a micro-rehook at the 12-second mark to preserve retention.',
          ],
          antiPatterns: [
            'Slow 5-second fade-in before the hook lands',
            'Over-explaining the twist after it already hit',
          ],
        }),
        blueprint({
          id: 'bp_dispatch_v1',
          name: 'Field Manifesto Dispatch',
          formatKey: 'newsletter',
          generation: 1,
          structure: [
            { beat: 'Subject & Preheader', goal: 'High-curiosity, understated subject line under 48 characters.' },
            { beat: 'Opening Scene', goal: 'Drop straight into an artifact, paradox, or observation.' },
            { beat: 'Core Thesis & Anatomy', goal: 'Three tight subsections unpacking the concept with visual anchors.' },
            { beat: 'Closing Transmission', goal: 'One lingering question + link/prompt for deeper exploration.' },
          ],
          directives: [
            'Prioritize original metaphors and concrete details over commentary.',
            'Use short paragraphs (2-3 sentences max) with crisp subheadings.',
          ],
          antiPatterns: [
            'Generic newsletter pleasantries ("Hope you are having a great week!")',
            'Meandering setup before reaching the core insight',
          ],
        }),
      ],
      learnedDirectives: [
        {
          id: 'cdir_seed_1',
          generation: 1,
          rule: 'Concrete nouns and sensory verbs outperform abstract commentary by raising first-3-second clarity.',
          impactScore: 0.78,
        },
      ],
    },

    suggestions: [],
    creations: [],
    feedbackLog: [],
    evolutionLineage: [
      {
        id: 'evo_gen_1',
        generation: 1,
        engine: 'system',
        timestamp: now,
        summary: 'Initialized contentus.samaversum dual self-developing engines (Gen 1).',
        changes: [
          'Seeded 5 strategy gene loci (25 alleles) with Bayesian Thompson Sampling priors.',
          'Seeded 5 format-specific Creation Blueprints with critic & self-refinement rules.',
          'Loaded Samaversum & General Creator Lab domain profiles.',
        ],
        metricsSnapshot: {
          avgPredictedScore: 0.68,
          avgObservedReward: null,
          avgCreationQuality: null,
        },
      },
    ],
  };
}

function gene(id, name, description, template, alpha = 2.2, beta = 2.0) {
  return {
    id,
    name,
    description,
    template,
    alpha,
    beta,
    uses: 0,
    avgScore: Number((alpha / (alpha + beta)).toFixed(4)),
    generation: 1,
    parentIds: [],
    status: 'active',
    createdAt: new Date().toISOString(),
  };
}

function blueprint({ id, name, formatKey, generation, structure, directives, antiPatterns }) {
  return {
    id,
    name,
    formatKey,
    generation,
    version: `v${generation}.0`,
    parentId: null,
    structure,
    directives,
    antiPatterns,
    alpha: 2.5,
    beta: 1.8,
    uses: 0,
    avgCriticScore: 0,
    avgRealScore: null,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
}

export class MemoryStore {
  constructor(filePath, { domainsPath = null } = {}) {
    this.filePath = filePath;
    this.domainsPath = domainsPath;
    this.state = null;
    this._writeQueue = Promise.resolve();
  }

  async init() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      this.state = JSON.parse(raw);
      this.#ensureSchemaV2();
    } catch {
      this.state = createSeedState();
      await this.save();
    }
    await this.syncDomainsFromFile();
    return this.state;
  }

  async reload() {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      this.state = JSON.parse(raw);
      this.#ensureSchemaV2();
    } catch {
      if (!this.state) this.state = createSeedState();
    }
    await this.syncDomainsFromFile();
    return this.state;
  }

  #ensureSchemaV2() {
    if (!Array.isArray(this.state.users) || !this.state.users.length) {
      this.state.users = createSeedUsers();
    }
    for (const u of this.state.users) {
      if (!u.filterSettings) {
        u.filterSettings = { domainId: 'all', type: 'all', savedOnly: false, minQuality: 0, sortBy: 'recommended', search: '' };
      }
    }
    if (!Array.isArray(this.state.contents)) {
      this.state.contents = createSeedContents();
    } else if (!this.state.meta?.contentsSyncedFromSupabase && !this.state.contents.some((c) => c.type === 'infographic')) {
      const seedInfo = createSeedContents().find((c) => c.type === 'infographic');
      if (seedInfo) this.state.contents.unshift(seedInfo);
    }
    if (!this.state.meta.activeUserId) {
      this.state.meta.activeUserId = this.state.users[0].id;
    }
    this.state.meta.schemaVersion = 3;
  }

  async syncDomainsFromFile() {
    if (!this.domainsPath || this.state?.meta?.domainsSyncedFromSupabase) return [];
    const fromFile = await loadDomainsFromFile(this.domainsPath);
    if (!fromFile.length) return [];

    let changed = false;
    const existingIds = new Set(this.state.domains.map((d) => d.id));
    for (const dom of fromFile) {
      if (!existingIds.has(dom.id)) {
        this.state.domains.push(dom);
        existingIds.add(dom.id);
        changed = true;
      }
    }
    // Keep activeDomainId valid
    if (!this.state.domains.some((d) => d.id === this.state.meta.activeDomainId)) {
      this.state.meta.activeDomainId = this.state.domains[0]?.id || 'dom_samaversum';
      changed = true;
    }
    if (changed) {
      await this.save();
    }
    return fromFile;
  }

  async persistNewDomainToFile(name, tagline) {
    if (this.domainsPath) {
      await appendDomainToFile(this.domainsPath, name, tagline);
    }
  }

  getState() {
    if (!this.state) {
      this.state = createSeedState();
    }
    return this.state;
  }

  async save() {
    this.state.meta.updatedAt = new Date().toISOString();
    const payload = JSON.stringify(this.state, null, 2);
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    this._writeQueue = this._writeQueue.then(async () => {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      await fs.writeFile(tmpPath, payload, 'utf8');
      await fs.rename(tmpPath, this.filePath);
    });
    return this._writeQueue;
  }

  async reset() {
    this.state = createSeedState();
    await this.syncDomainsFromFile();
    await this.save();
    return this.state;
  }
}
