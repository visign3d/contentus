import { EventEmitter } from 'node:events';
import { clamp, posteriorMean } from './bandit.js';
import { SuggestionEngine } from './suggestionEngine.js';
import { CreationEngine } from './creationEngine.js';
import { uid } from '../store/memoryStore.js';
import {
  CONTENT_TYPES,
  CONTENT_TYPE_META,
  VISUALIZATION_MODES,
  normalizeVisualizationMode,
  createContentModel,
  createUserModel,
  renderInfographicSvg,
} from '../models/schemas.js';
import { SupabaseClient, loadSupabaseCredentials } from '../store/supabaseClient.js';
import { CpanelUploader } from '../storage/cpanelUploader.js';

/**
 * Dual-Engine Co-Evolution Orchestrator for contentus.samaversum.
 * Coordinates:
 *  1) Self-Developing General Content Suggestion Engine
 *  2) Self-Developing Content Creation Engine
 *  3) Shared Memory, Domain Management, Auto-Evolution Triggers & Live SSE Events
 */
export class ContentusOrchestrator extends EventEmitter {
  constructor(store, llmBridge, config) {
    super();
    this.store = store;
    this.llm = llmBridge;
    this.config = config;
    this.suggestionEngine = new SuggestionEngine(store, llmBridge, config);
    this.creationEngine = new CreationEngine(store, llmBridge, config);
    const sbCreds = loadSupabaseCredentials(config.supabasePath);
    this.supabase = new SupabaseClient(sbCreds);
    this.uploader = new CpanelUploader(config);
  }

  getDashboardState() {
    const state = this.store.getState();
    const sugGenomeSummary = {};
    for (const [locus, alleles] of Object.entries(state.suggestionEngine.genome)) {
      sugGenomeSummary[locus] = alleles.map((g) => ({
        ...g,
        posteriorMean: Number(posteriorMean(g.alpha, g.beta).toFixed(3)),
      }));
    }

    const blueprints = state.creationEngine.blueprints.map((bp) => ({
      ...bp,
      posteriorMean: Number(posteriorMean(bp.alpha, bp.beta).toFixed(3)),
    }));

    return {
      meta: state.meta,
      llm: this.llm.getStatus(),
      supabase: this.supabase.getStatus(),
      cpanel: this.uploader.getStatus(),
      config: {
        autoEvolveEvery: this.config.autoEvolveEvery,
        explorationRate: this.config.explorationRate,
        qualityThreshold: this.config.qualityThreshold,
        maxRefineIterations: this.config.maxRefineIterations,
      },
      domains: state.domains,
      users: state.users || [],
      contents: (state.contents || []).slice(0, 500),
      personalizedRecommendations: this.getPersonalizedContentForUser(state.meta.activeUserId),
      contentTypes: CONTENT_TYPES,
      contentTypeMeta: CONTENT_TYPE_META,
      visualizationModes: VISUALIZATION_MODES,
      suggestionEngine: {
        generation: state.suggestionEngine.generation,
        policyWeights: state.suggestionEngine.policyWeights,
        genome: sugGenomeSummary,
        learnedRules: state.suggestionEngine.learnedRules,
      },
      creationEngine: {
        generation: state.creationEngine.generation,
        blueprints,
        learnedDirectives: state.creationEngine.learnedDirectives,
      },
      suggestions: state.suggestions.slice(0, 40),
      creations: state.creations.slice(0, 30),
      feedbackLog: state.feedbackLog.slice(0, 40),
      evolutionLineage: state.evolutionLineage.slice(0, 40),
    };
  }

  async setActiveDomain(domainId) {
    const state = this.store.getState();
    const found = state.domains.find((d) => d.id === domainId);
    if (!found) throw new Error(`Domain not found: ${domainId}`);
    state.meta.activeDomainId = domainId;
    await this.store.save();
    this.#broadcast('domain_changed', { domainId });
    return found;
  }

  async createDomain(payload) {
    const state = this.store.getState();
    const name = String(payload.name || '').trim();
    if (!name) throw new Error('Domain name is required');

    const rawPillars = Array.isArray(payload.pillars)
      ? payload.pillars
      : String(payload.pillars || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

    const pillars = (rawPillars.length ? rawPillars : ['Core Thesis', 'Process & Craft', 'Deep Signals']).map(
      (p) =>
        typeof p === 'string'
          ? { id: uid('pil'), name: p, focus: `High-signal insights & artifacts exploring ${p} in ${name}` }
          : { id: p.id || uid('pil'), name: p.name, focus: p.focus || `Exploring ${p.name}` }
    );

    const domain = {
      id: uid('dom'),
      name,
      tagline: String(payload.tagline || `Self-developing content universe for ${name}`),
      audience: String(payload.audience || 'Curious thinkers, builders, and creative explorers'),
      voice: String(payload.voice || 'Sharp, original, concrete, high-signal'),
      pillars,
      platforms:
        Array.isArray(payload.platforms) && payload.platforms.length
          ? payload.platforms
          : ['instagram_reel', 'carousel', 'x_thread', 'tiktok', 'newsletter'],
      keywords:
        Array.isArray(payload.keywords) && payload.keywords.length
          ? payload.keywords
          : String(payload.keywords || name)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
      constraints:
        Array.isArray(payload.constraints) && payload.constraints.length
          ? payload.constraints
          : ['Lead with concrete tension', 'No generic filler intros'],
    };

    state.domains.push(domain);
    state.meta.activeDomainId = domain.id;
    await this.store.persistNewDomainToFile(domain.name, '');
    await this.store.save();
    await this.supabase.upsertDomain(domain).catch(() => {});
    this.#broadcast('domain_created', { domain });
    return domain;
  }

  async suggest(options = {}) {
    const suggestions = await this.suggestionEngine.generateSuggestions(options);
    this.#broadcast('suggestions_generated', { count: suggestions.length, suggestions });
    return suggestions;
  }

  async create(options = {}) {
    const creation = await this.creationEngine.createContent(options);
    // Automatically materialize a typed Content item so it appears in contentus_app visualizer!
    if (options.autoPublish !== false) {
      const state = this.store.getState();
      const contentType = CONTENT_TYPES.includes(options.contentType)
        ? options.contentType
        : inferContentTypeFromPlatform(creation.platform, creation.domainId);
      const item = createContentModel({
        type: contentType,
        domainId: creation.domainId,
        userId: options.userId || state.meta.activeUserId || 'usr_curator',
        title: creation.artifact.title,
        summary: creation.artifact.hook,
        sourceUrl: options.sourceUrl || '',
        tags: (creation.artifact.hashtags || []).map((h) => h.replace(/^#/, '')),
        origin: 'creation_engine',
        suggestionId: creation.suggestionId,
        creationId: creation.id,
        qualityScore: creation.qualityScore,
        evolutionMeta: {
          generation: creation.generation,
          blueprintName: creation.blueprintName,
          blueprintVersion: creation.blueprintVersion,
          improvementDelta: creation.improvementDelta,
          dimensions: creation.critique?.dimensions || null,
        },
        payload: buildPayloadFromCreation(contentType, creation, options),
      });
      state.contents.unshift(item);
      state.contents = state.contents.slice(0, 200);
      creation.contentId = item.id;
      await this.store.save();
      await this.supabase.upsertContent(item).catch(() => {});
    }
    this.#broadcast('content_created', { creation });
    return creation;
  }

  // --- USER MODEL OPERATIONS ---
  async createUser(payload = {}) {
    const state = this.store.getState();
    const user = createUserModel(payload);
    state.users.push(user);
    state.meta.activeUserId = user.id;
    await this.store.save();
    await this.supabase.upsertUser(user).catch(() => {});
    this.#broadcast('user_created', { user });
    return user;
  }

  async setActiveUser(userId) {
    const state = this.store.getState();
    const user = state.users.find((u) => u.id === userId);
    if (!user) throw new Error(`User not found: ${userId}`);
    state.meta.activeUserId = user.id;
    await this.store.save();
    this.#broadcast('user_changed', { userId });
    return user;
  }

  async setUserVisualizationMode(userId, mode) {
    if (!['simple', 'grid', 'grid-based', 'advanced'].includes(mode)) {
      throw new Error(`Invalid mode: ${mode}`);
    }
    const normalized = normalizeVisualizationMode(mode);
    const state = this.store.getState();
    const user = state.users.find((u) => u.id === (userId || state.meta.activeUserId));
    if (!user) throw new Error('User not found');
    user.preferredMode = normalized;
    user.filterSettings = {
      ...(user.filterSettings || {}),
      visualizerMode: normalized,
    };
    user.updatedAt = new Date().toISOString();
    await this.store.save();
    await this.supabase.upsertUser(user).catch(() => {});
    return user;
  }

  async saveUserFilterSettings(userId, filterSettings = {}) {
    const state = this.store.getState();
    const user = state.users.find((u) => u.id === (userId || state.meta.activeUserId));
    if (!user) throw new Error('User not found');
    user.filterSettings = {
      ...(user.filterSettings || {}),
      domainId: filterSettings.domainId ?? user.filterSettings?.domainId ?? 'all',
      type: filterSettings.type ?? user.filterSettings?.type ?? 'all',
      savedOnly: Boolean(filterSettings.savedOnly ?? user.filterSettings?.savedOnly ?? false),
      minQuality: Number(filterSettings.minQuality ?? user.filterSettings?.minQuality ?? 0),
      sortBy: filterSettings.sortBy ?? user.filterSettings?.sortBy ?? 'recommended',
      search: String(filterSettings.search ?? user.filterSettings?.search ?? ''),
    };
    user.updatedAt = new Date().toISOString();
    await this.store.save();
    await this.supabase.upsertUser(user).catch(() => {});
    return user;
  }

  async saveUserGridLayout(userId, gridLayout = {}) {
    const state = this.store.getState();
    const user = state.users.find((u) => u.id === (userId || state.meta.activeUserId));
    if (!user) throw new Error('User not found');
    const rawItems = Array.isArray(gridLayout.items) ? gridLayout.items.slice(0, 100) : [];
    const items = rawItems.map((it, idx) => ({
      id: String(it.id || `el_${idx}_${Date.now()}`),
      kind: String(it.kind || 'shape'),
      col: Math.max(1, Math.min(12, Math.round(Number(it.col) || 1))),
      row: Math.max(1, Math.min(24, Math.round(Number(it.row) || 1))),
      colSpan: Math.max(1, Math.min(12, Math.round(Number(it.colSpan) || 2))),
      rowSpan: Math.max(1, Math.min(12, Math.round(Number(it.rowSpan) || 2))),
      contentId: it.contentId ? String(it.contentId) : null,
      props: it.props && typeof it.props === 'object' ? it.props : {},
    }));
    const cleanLayout = {
      theme: gridLayout.theme === 'dark' ? 'dark' : 'editorial',
      showCrosshairs: gridLayout.showCrosshairs !== false,
      rows: Math.max(8, Math.min(24, Math.round(Number(gridLayout.rows) || 12))),
      spacing: ['xs', 's', 'm', 'l'].includes(gridLayout.spacing) ? gridLayout.spacing : 's',
      items,
      updatedAt: new Date().toISOString(),
    };
    user.filterSettings = {
      ...(user.filterSettings || {}),
      gridLayout: cleanLayout,
    };
    user.updatedAt = new Date().toISOString();
    await this.store.save();
    await this.supabase.upsertUser(user).catch(() => {});
    return user;
  }

  /**
   * Per-User Content Suggestion Ranker (User { content suggestion for user }):
   * Ranks content items by alignment with the user's tasteVector, favorite domains,
   * content quality score, engagement, and novelty.
   */
  getPersonalizedContentForUser(userId) {
    const state = this.store.getState();
    const user = (state.users || []).find((u) => u.id === (userId || state.meta.activeUserId)) || state.users?.[0];
    if (!user) return [];

    const domTaste = user.tasteVector?.domains || {};
    const typeTaste = user.tasteVector?.types || {};
    const favDomains = new Set(user.favoriteDomainIds || []);
    const liked = new Set(user.likedContentIds || []);
    const saved = new Set(user.savedContentIds || []);

    return (state.contents || [])
      .map((c) => {
        const dScore = domTaste[c.domainId] ?? (favDomains.has(c.domainId) ? 0.72 : 0.5);
        const tScore = typeTaste[c.type] ?? 0.55;
        const qScore = clamp((c.qualityScore ?? 80) / 100, 0.2, 1);
        const engBoost = Math.min(0.12, ((c.metrics?.likes || 0) * 0.004 + (c.metrics?.saves || 0) * 0.006));
        const freshnessBoost = liked.has(c.id) || saved.has(c.id) ? -0.04 : 0.06;
        const matchScore = Number(
          clamp(dScore * 0.42 + tScore * 0.26 + qScore * 0.22 + engBoost + freshnessBoost, 0.05, 0.99).toFixed(3)
        );
        const reason =
          favDomains.has(c.domainId) || dScore >= 0.65
            ? `Strong match for your interest in ${state.domains.find((d) => d.id === c.domainId)?.name || c.domainId}`
            : `High-signal ${CONTENT_TYPE_META[c.type]?.label || c.type} discovery (${c.qualityScore}/100)`;
        return { contentId: c.id, matchScore, reason };
      })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 12);
  }

  // --- SUPABASE SYNC & CPANEL UPLOAD ---
  async syncWithSupabase({ pushLocal = false } = {}) {
    const state = this.store.getState();
    const report = {
      configured: this.supabase.isConfigured(),
      pulledContents: 0,
      pulledDomains: 0,
      pulledUsers: 0,
      pushedContents: 0,
      error: null,
    };
    if (!report.configured) {
      report.error = 'Supabase credentials not configured (check supabase.txt)';
      return report;
    }

    if (pushLocal) {
      for (const d of state.domains) await this.supabase.upsertDomain(d);
      for (const u of state.users) await this.supabase.upsertUser(u);
      for (const c of state.contents) {
        const r = await this.supabase.upsertContent(c);
        if (r.ok) report.pushedContents += 1;
        else if (!report.error) report.error = r.error;
      }
    }

    const [domRes, usrRes, cntRes] = await Promise.all([
      this.supabase.fetchDomains(),
      this.supabase.fetchUsers(),
      this.supabase.fetchContents(500),
    ]);

    if (domRes.ok && Array.isArray(domRes.data)) {
      state.domains = [...domRes.data];
      state.meta.domainsSyncedFromSupabase = true;
      if (!state.domains.some((d) => d.id === state.meta.activeDomainId)) {
        state.meta.activeDomainId = state.domains[0]?.id || '';
      }
      report.pulledDomains = domRes.data.length;
    } else if (!domRes.ok && !report.error) {
      report.error = domRes.error;
    }
    if (usrRes.ok && usrRes.data.length) {
      const byId = new Map(state.users.map((u) => [u.id, u]));
      for (const u of usrRes.data) byId.set(u.id, u);
      state.users = [...byId.values()];
      report.pulledUsers = usrRes.data.length;
    }
    if (cntRes.ok && Array.isArray(cntRes.data)) {
      state.contents = [...cntRes.data].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );
      state.meta.contentsSyncedFromSupabase = true;
      report.pulledContents = cntRes.data.length;
    } else if (!cntRes.ok && !report.error) {
      report.error = cntRes.error;
    }

    await this.store.save();
    return report;
  }

  async uploadFile(payload) {
    return this.uploader.upload(payload);
  }

  async generateAndUploadInfographic({ domainId, title, subtitle, stats, steps, accentColor, pushToCpanel = true } = {}) {
    const svg = renderInfographicSvg({ headline: title, subtitle, stats, steps, accentColor });
    const uploaded = await this.uploader.upload({
      filename: `${String(title || 'infographic').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.svg`,
      buffer: Buffer.from(svg, 'utf8'),
      mimeType: 'image/svg+xml',
      pushToCpanel,
    });
    const content = await this.addContentItem({
      type: 'infographic',
      domainId,
      title: title || 'Infographic',
      summary: subtitle || '',
      sourceUrl: uploaded.publicUrl,
      origin: 'creation_engine',
      payload: {
        headline: title,
        subtitle,
        stats,
        steps,
        accentColor,
        imageUrl: uploaded.publicUrl,
      },
    });
    return { content, upload: uploaded };
  }

  async generateImageContent({ domainId, title, prompt, aspectRatio = '16:9', pushToCpanel = true } = {}) {
    const gen = await this.llm.generateImage({ prompt: prompt || title, aspectRatio });
    let imageUrl = '';
    let upload = null;
    if (gen.ok && gen.base64Data) {
      upload = await this.uploader.upload({
        filename: `${String(title || 'image').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.png`,
        base64Data: gen.base64Data,
        mimeType: gen.mimeType,
        pushToCpanel,
      });
      imageUrl = upload.publicUrl;
    } else {
      // Fallback: generate a bespoke SVG visual study so image creation still produces a tangible file locally
      const svg = renderInfographicSvg({
        headline: title || 'Visual Study',
        subtitle: prompt || 'Generated Samaversum visual study',
        stats: [{ label: 'MODE', value: 'VISUAL', detail: aspectRatio }],
        steps: [prompt || 'Configure a Gemini API key to render photographic Imagen visuals.'],
        accentColor: '#a78bfa',
      });
      upload = await this.uploader.upload({
        filename: `${String(title || 'visual').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.svg`,
        buffer: Buffer.from(svg, 'utf8'),
        mimeType: 'image/svg+xml',
        pushToCpanel,
      });
      imageUrl = upload.publicUrl;
    }

    const content = await this.addContentItem({
      type: 'image_url',
      domainId,
      title: title || 'Generated Visual',
      summary: prompt || '',
      sourceUrl: imageUrl,
      origin: 'creation_engine',
      payload: {
        imageUrl,
        caption: prompt || title,
        imagePrompt: prompt || title,
        aspectRatio,
      },
    });
    return { content, upload, usedGeminiImagen: Boolean(gen.ok), fallbackReason: gen.ok ? null : gen.reason };
  }

  updateIntegrations({ llm, supabase, cpanel } = {}) {
    if (llm) this.llm.updateConfig(llm);
    if (supabase) this.supabase.configure(supabase);
    if (cpanel) this.uploader.configure(cpanel);
    return {
      llm: this.llm.getStatus(),
      supabase: this.supabase.getStatus(),
      cpanel: this.uploader.getStatus(),
    };
  }

  // --- CONTENT MODEL OPERATIONS (ALL 8 CONTENT TYPES) ---
  async addContentItem(payload = {}) {
    const state = this.store.getState();
    const item = createContentModel({
      ...payload,
      domainId: payload.domainId || state.meta.activeDomainId || 'dom_samaversum',
      userId: payload.userId || state.meta.activeUserId || 'usr_curator',
    });
    state.contents.unshift(item);
    state.contents = state.contents.slice(0, 250);
    await this.store.save();
    await this.supabase.upsertContent(item).catch(() => {});
    this.#broadcast('content_item_added', { content: item });
    return item;
  }

  async deleteContentItem(contentId) {
    const state = this.store.getState();
    const idx = state.contents.findIndex((c) => c.id === contentId);
    if (idx === -1) throw new Error(`Content not found: ${contentId}`);
    const [removed] = state.contents.splice(idx, 1);
    await this.store.save();
    await this.supabase.deleteContent(contentId).catch(() => {});
    this.#broadcast('content_item_deleted', { contentId });
    return removed;
  }

  async interactWithContent({ contentId, userId, action = 'like', rating = null } = {}) {
    const state = this.store.getState();
    const content = state.contents.find((c) => c.id === contentId);
    if (!content) throw new Error(`Content not found: ${contentId}`);
    const user = state.users.find((u) => u.id === (userId || state.meta.activeUserId)) || state.users[0];

    let tasteDelta = 0.05;
    if (action === 'view') {
      content.metrics.views += 1;
      tasteDelta = 0.03;
    } else if (action === 'like') {
      const already = user.likedContentIds.includes(content.id);
      if (already) {
        user.likedContentIds = user.likedContentIds.filter((id) => id !== content.id);
        content.metrics.likes = Math.max(0, content.metrics.likes - 1);
        tasteDelta = -0.06;
      } else {
        user.likedContentIds.push(content.id);
        content.metrics.likes += 1;
        tasteDelta = 0.14;
      }
    } else if (action === 'save') {
      const already = user.savedContentIds.includes(content.id);
      if (already) {
        user.savedContentIds = user.savedContentIds.filter((id) => id !== content.id);
        content.metrics.saves = Math.max(0, content.metrics.saves - 1);
        tasteDelta = -0.08;
      } else {
        user.savedContentIds.push(content.id);
        content.metrics.saves += 1;
        tasteDelta = 0.2;
      }
    } else if (action === 'share') {
      content.metrics.shares += 1;
      tasteDelta = 0.22;
    } else if (action === 'rate' && typeof rating === 'number') {
      content.metrics.rating = rating;
      tasteDelta = (rating - 3) * 0.1;
    }

    // Self-develop user's tasteVector across domains and content types
    const prevDom = user.tasteVector.domains[content.domainId] ?? 0.5;
    const prevType = user.tasteVector.types[content.type] ?? 0.5;
    user.tasteVector.domains[content.domainId] = Number(clamp(prevDom + tasteDelta, 0.05, 0.99).toFixed(3));
    user.tasteVector.types[content.type] = Number(clamp(prevType + tasteDelta, 0.05, 0.99).toFixed(3));
    content.updatedAt = new Date().toISOString();
    user.updatedAt = content.updatedAt;
    await this.store.save();

    // Propagate strong interaction back into the self-developing engines if linked
    let engineFeedback = null;
    if (['like', 'save', 'share', 'rate'].includes(action) && tasteDelta > 0) {
      const derivedRating =
        typeof rating === 'number'
          ? rating
          : action === 'share'
          ? 5
          : action === 'save'
          ? 4.7
          : 4.3;
      if (content.creationId) {
        try {
          engineFeedback = await this.submitFeedback({
            targetType: 'creation',
            targetId: content.creationId,
            metrics: { rating: derivedRating },
          });
        } catch {
          // ignore if creation pruned
        }
      } else if (content.suggestionId) {
        try {
          engineFeedback = await this.submitFeedback({
            targetType: 'suggestion',
            targetId: content.suggestionId,
            metrics: { rating: derivedRating },
          });
        } catch {
          // ignore if suggestion pruned
        }
      }
    }

    this.#broadcast('content_interaction', { contentId, action, userId: user.id });
    return { content, user, engineFeedback };
  }

  async submitFeedback({ targetType, targetId, metrics }) {
    let result;
    if (targetType === 'suggestion') {
      result = await this.suggestionEngine.recordFeedback(targetId, metrics);
    } else if (targetType === 'creation') {
      result = await this.creationEngine.recordFeedback(targetId, metrics);
      // Co-evolution bridge: propagate creation performance back into its originating suggestion!
      if (result.creation?.suggestionId) {
        try {
          result.propagatedSuggestion = await this.suggestionEngine.recordFeedback(
            result.creation.suggestionId,
            { reward: result.reward }
          );
        } catch {
          // Suggestion may have been pruned from rolling window
        }
      }
    } else {
      throw new Error(`Unsupported targetType: ${targetType}`);
    }

    let autoEvolution = null;
    const state = this.store.getState();
    if (state.meta.feedbackSinceLastEvolution >= this.config.autoEvolveEvery) {
      autoEvolution = await this.evolveBoth({ reason: 'auto_threshold_reached' });
    }

    this.#broadcast('feedback_recorded', { targetType, targetId, reward: result.reward, autoEvolution });
    return { ...result, autoEvolution };
  }

  async evolveBoth({ reason = 'manual_evolution' } = {}) {
    const state = this.store.getState();
    const sugEvo = await this.suggestionEngine.evolve({ reason });
    const crtEvo = await this.creationEngine.evolveBlueprints({ reason });

    state.meta.generation = Math.max(
      state.suggestionEngine.generation,
      state.creationEngine.generation
    );
    state.meta.feedbackSinceLastEvolution = 0;
    await this.store.save();

    const payload = {
      generation: state.meta.generation,
      suggestionEvolution: sugEvo,
      creationEvolution: crtEvo,
    };
    this.#broadcast('engines_evolved', payload);
    return payload;
  }

  /**
   * Closed-loop Autonomous Co-Evolution Cycle:
   * 1. Generates suggestions
   * 2. Sends top suggestion to the Creation Engine (Draft -> Critic -> Self-Refine)
   * 3. Evaluates via realistic algorithmic market simulation (when simulateMarket=true)
   * 4. Feeds performance back to BOTH engines & triggers synchronized evolution
   */
  async runAutonomousCycle({ domainId, platform = 'auto', rounds = 1, simulateMarket = true } = {}) {
    const reports = [];

    for (let r = 0; r < Math.max(1, Math.min(5, rounds)); r++) {
      const suggestions = await this.suggest({ domainId, platform, count: 3 });
      const topSuggestion = suggestions[0];
      const creation = await this.create({ suggestionId: topSuggestion.id });

      let marketFeedback = null;
      if (simulateMarket) {
        // Simulated audience/algorithm response correlated with real structural quality + stochastic market noise
        const baseSignal =
          creation.qualityScore / 100 * 0.55 +
          topSuggestion.features.hookPull * 0.25 +
          topSuggestion.features.novelty * 0.20;
        const noise = (Math.random() - 0.45) * 0.16;
        const simulatedReward = Number(clamp(baseSignal + noise, 0.22, 0.97).toFixed(3));
        const metrics = {
          retention: Math.round(clamp(simulatedReward * 92, 25, 96)),
          saveRate: Number(clamp(simulatedReward * 7.8, 0.6, 8.5).toFixed(1)),
          shareRate: Number(clamp(simulatedReward * 4.6, 0.3, 5.2).toFixed(1)),
          ctr: Number(clamp(simulatedReward * 8.9, 1.1, 9.8).toFixed(1)),
          source: 'simulated_algorithm_market',
        };
        marketFeedback = await this.submitFeedback({
          targetType: 'creation',
          targetId: creation.id,
          metrics,
        });
      }

      const evolution = await this.evolveBoth({ reason: `autonomous_cycle_round_${r + 1}` });
      reports.push({
        round: r + 1,
        suggestion: topSuggestion,
        creation,
        marketFeedback: marketFeedback
          ? { reward: marketFeedback.reward, metrics: marketFeedback.feedbackEntry?.metrics }
          : null,
        evolution,
      });
    }

    this.#broadcast('autonomous_cycle_completed', { rounds: reports.length });
    return reports;
  }

  updateLLMSettings(settings) {
    this.llm.updateConfig(settings);
    const status = this.llm.getStatus();
    this.#broadcast('llm_updated', status);
    return status;
  }

  async resetMemory() {
    await this.store.reset();
    this.#broadcast('memory_reset', {});
    return this.getDashboardState();
  }

  #broadcast(event, data) {
    this.emit('event', { event, data, timestamp: new Date().toISOString() });
  }
}

function inferContentTypeFromPlatform(platform, domainId) {
  if (domainId === 'dom_current_news') return 'news';
  if (domainId === 'dom_cities_travel') return 'travel_destination';
  if (platform === 'x_thread') return 'twitter_link';
  if (platform === 'youtube_short') return 'youtube_video_url';
  if (platform === 'carousel') return 'image_url';
  return 'text';
}

function buildPayloadFromCreation(contentType, creation, options = {}) {
  const a = creation.artifact;
  const custom = options.payload || {};
  switch (contentType) {
    case 'image_url':
      return {
        imageUrl: custom.imageUrl || options.sourceUrl || '',
        caption: a.caption,
        imagePrompt: a.imagePrompt,
        altText: a.title,
      };
    case 'youtube_video_url':
      return {
        youtubeUrl: custom.youtubeUrl || options.sourceUrl || '',
        notes: a.caption,
        chapters: a.sections.map((s) => s.beat),
      };
    case 'twitter_link':
      return {
        twitterUrl: custom.twitterUrl || options.sourceUrl || '',
        handle: custom.handle || '@samaversum',
        excerpt: a.hook,
        threadNodes: a.sections.map((s) => s.copy),
      };
    case 'news':
      return {
        articleUrl: custom.articleUrl || options.sourceUrl || '',
        source: custom.source || 'contentus.samaversum',
        headline: a.title,
        keyTakeaways: a.sections.map((s) => s.copy),
        secondOrderEffect: a.caption,
      };
    case 'travel_destination':
      return {
        destination: custom.destination || a.title,
        country: custom.country || '',
        coordinates: custom.coordinates || '',
        atmosphere: a.caption,
        highlights: a.sections.map((s) => s.copy),
        imageUrl: custom.imageUrl || '',
      };
    case 'audio_url':
      return {
        audioUrl: custom.audioUrl || options.sourceUrl || '',
        artist: custom.artist || creation.domainName,
        mood: custom.mood || 'Speculative / Editorial',
        notes: a.caption,
      };
    case 'infographic':
      return {
        headline: custom.headline || a.title,
        subtitle: custom.subtitle || a.hook,
        accentColor: custom.accentColor || '#22d3ee',
        stats: custom.stats || [
          { label: 'QUALITY', value: `${creation.qualityScore}/100`, detail: 'Algorithmic Critic' },
          { label: 'BLUEPRINT', value: creation.blueprintVersion, detail: creation.blueprintName },
          { label: 'DOMAIN', value: creation.domainName.slice(0, 12), detail: creation.pillarName },
        ],
        steps: custom.steps || a.sections.map((s) => `${s.beat}: ${s.copy}`),
      };
    default:
      return {
        hook: a.hook,
        body: a.sections.map((s) => `${s.beat}: ${s.copy}`).join('\n\n'),
        sections: a.sections,
      };
  }
}
