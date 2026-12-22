import crypto from 'node:crypto';
import { renderVirtualIdSvgDataUri } from './virtualIdArt.js';

export const CONTENT_TYPES = [
  'text',
  'image_url',
  'youtube_video_url',
  'twitter_link',
  'news',
  'travel_destination',
  'audio_url',
  'infographic',
  'virtual_id',
  'model_3d',
];

export const CONTENT_TYPE_META = {
  text: { label: 'Text', icon: '¶', color: '#4de2ff', description: 'Article, essay, thread, thesis, or manifesto' },
  image_url: { label: 'Image URL', icon: '◩', color: '#a78bfa', description: 'Visual artwork, photograph, or uploaded image URL' },
  youtube_video_url: { label: 'YouTube Video', icon: '▶', color: '#fb7185', description: 'Embedded YouTube video, breakdown, or reel' },
  twitter_link: { label: 'Twitter / X Link', icon: '𝕏', color: '#60a5fa', description: 'Post, thread, or signal link from X / Twitter' },
  news: { label: 'News', icon: '◈', color: '#fbbf24', description: 'Breaking report with structural takeaways & second-order effects' },
  travel_destination: { label: 'Travel Destination', icon: '◎', color: '#34d399', description: 'City, place, urban morphology & sensory field guide' },
  audio_url: { label: 'Audio URL', icon: '♪', color: '#f472b6', description: 'Audio track, soundscape, podcast, or voice memo URL' },
  infographic: { label: 'Infographic', icon: '▦', color: '#22d3ee', description: 'Structured visual infographic with stats, steps & exportable SVG' },
  virtual_id: { label: 'Virtual ID', icon: '⬡', color: '#38bdf8', description: 'Virtual identity card with private secret ID, public ID, name, and image' },
  model_3d: { label: '3D Model', icon: '⬢', color: '#f59e0b', description: 'Interactive 3D GLB model with optional parametric architectural metadata' },
};

export const VISUALIZATION_MODES = ['simple', 'grid'];

export function normalizeVisualizationMode(mode) {
  if (mode === 'grid' || mode === 'grid-based' || mode === 'advanced') return 'grid';
  return 'simple';
}

export function modelUid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

export function extractYouTubeId(url) {
  if (!url) return '';
  const str = String(url).trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = str.match(re);
    if (m) return m[1];
  }
  return '';
}

export function extractTwitterMeta(url) {
  const str = String(url || '').trim();
  const m = str.match(/(?:twitter\.com|x\.com)\/([A-Za-z0-9_]+)(?:\/status\/(\d+))?/i);
  return {
    handle: m ? `@${m[1]}` : '',
    tweetId: m?.[2] || '',
  };
}

/**
 * Strip private Creator-only fields (such as virtual_id secretId) before serving publicly in Visualizer.
 */
export function stripPrivateContentFields(content) {
  if (!content || typeof content !== 'object') return content;
  if (content.type !== 'virtual_id' || !content.payload || typeof content.payload !== 'object') {
    return content;
  }
  if (!('secretId' in content.payload) && !('secret_id' in content.payload)) {
    return content;
  }
  const { secretId: _s1, secret_id: _s2, ...publicPayload } = content.payload;
  return { ...content, payload: publicPayload };
}

/**
 * Normalize and validate a Content model instance across all 7 content types.
 */
export function createContentModel(input = {}) {
  const now = new Date().toISOString();
  const type = CONTENT_TYPES.includes(input.type) ? input.type : 'text';
  const rawPayload = input.payload || {};
  const sourceUrl = String(input.sourceUrl || rawPayload.url || rawPayload.image || rawPayload.imageUrl || rawPayload.youtubeUrl || rawPayload.twitterUrl || rawPayload.articleUrl || rawPayload.audioUrl || '').trim();

  let payload = {};
  switch (type) {
    case 'text':
      payload = {
        hook: String(rawPayload.hook || input.hook || ''),
        body: String(rawPayload.body || input.body || input.summary || ''),
        sections: Array.isArray(rawPayload.sections) ? rawPayload.sections : [],
        readingTimeMin: Number(rawPayload.readingTimeMin || Math.max(1, Math.ceil((String(rawPayload.body || input.body || '').split(/\s+/).length) / 180))),
      };
      break;

    case 'image_url':
      payload = {
        imageUrl: String(rawPayload.imageUrl || sourceUrl || ''),
        altText: String(rawPayload.altText || input.title || 'Visual artifact'),
        caption: String(rawPayload.caption || input.summary || ''),
        imagePrompt: String(rawPayload.imagePrompt || ''),
        aspectRatio: String(rawPayload.aspectRatio || '16:9'),
      };
      break;

    case 'youtube_video_url': {
      const youtubeUrl = String(rawPayload.youtubeUrl || sourceUrl || '');
      const videoId = rawPayload.videoId || extractYouTubeId(youtubeUrl);
      payload = {
        youtubeUrl,
        videoId,
        embedUrl: videoId ? `https://www.youtube.com/embed/${videoId}` : '',
        thumbnailUrl: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '',
        duration: String(rawPayload.duration || ''),
        notes: String(rawPayload.notes || input.summary || ''),
        chapters: Array.isArray(rawPayload.chapters) ? rawPayload.chapters : [],
      };
      break;
    }

    case 'twitter_link': {
      const twitterUrl = String(rawPayload.twitterUrl || sourceUrl || '');
      const parsed = extractTwitterMeta(twitterUrl);
      payload = {
        twitterUrl,
        handle: String(rawPayload.handle || parsed.handle || '@samaversum'),
        tweetId: String(rawPayload.tweetId || parsed.tweetId || ''),
        excerpt: String(rawPayload.excerpt || input.summary || ''),
        threadNodes: Array.isArray(rawPayload.threadNodes) ? rawPayload.threadNodes : [],
      };
      break;
    }

    case 'news':
      payload = {
        articleUrl: String(rawPayload.articleUrl || sourceUrl || ''),
        source: String(rawPayload.source || 'Field Dispatch'),
        publishedAt: String(rawPayload.publishedAt || now.slice(0, 10)),
        headline: String(rawPayload.headline || input.title || ''),
        keyTakeaways: Array.isArray(rawPayload.keyTakeaways)
          ? rawPayload.keyTakeaways
          : String(rawPayload.keyTakeaways || '')
              .split(/\r?\n|;/)
              .map((s) => s.trim())
              .filter(Boolean),
        secondOrderEffect: String(rawPayload.secondOrderEffect || ''),
      };
      break;

    case 'travel_destination': {
      const coordsText = String(rawPayload.coordinates || '');
      const parsedCoords = parseCoordinatesText(coordsText);
      const lat = typeof rawPayload.lat === 'number' ? rawPayload.lat : parsedCoords?.lat ?? null;
      const lon = typeof rawPayload.lon === 'number' ? rawPayload.lon : parsedCoords?.lon ?? null;
      const defaultOsmUrl =
        lat !== null && lon !== null
          ? `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=12/${lat}/${lon}`
          : rawPayload.destination
            ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(
                `${rawPayload.destination} ${rawPayload.country || ''}`.trim()
              )}`
            : '';
      const rawMapUrl = String(rawPayload.mapUrl || '');
      const safeMapUrl = rawMapUrl && !/google\.com\/maps/i.test(rawMapUrl) ? rawMapUrl : defaultOsmUrl;
      payload = {
        destination: String(rawPayload.destination || input.title || ''),
        country: String(rawPayload.country || ''),
        coordinates: coordsText,
        ...(lat !== null && lon !== null ? { lat, lon } : {}),
        bestTime: String(rawPayload.bestTime || ''),
        atmosphere: String(rawPayload.atmosphere || input.summary || ''),
        highlights: Array.isArray(rawPayload.highlights)
          ? rawPayload.highlights
          : String(rawPayload.highlights || '')
              .split(/,|\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean),
        mapUrl: safeMapUrl,
        imageUrl: String(rawPayload.imageUrl || ''),
      };
      break;
    }

    case 'audio_url':
      payload = {
        audioUrl: String(rawPayload.audioUrl || sourceUrl || ''),
        artist: String(rawPayload.artist || 'Samaversum Sound Lab'),
        duration: String(rawPayload.duration || ''),
        mood: String(rawPayload.mood || 'Ambient / Speculative'),
        notes: String(rawPayload.notes || input.summary || ''),
      };
      break;

    case 'infographic': {
      const stats = normalizeInfographicStats(rawPayload.stats);
      const steps = Array.isArray(rawPayload.steps)
        ? rawPayload.steps.map((s) => String(s).trim()).filter(Boolean)
        : String(rawPayload.steps || '')
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
      const headline = String(rawPayload.headline || input.title || 'Infographic');
      const subtitle = String(rawPayload.subtitle || input.summary || '');
      const accentColor = String(rawPayload.accentColor || '#22d3ee');
      payload = {
        headline,
        subtitle,
        accentColor,
        stats,
        steps,
        imageUrl: String(rawPayload.imageUrl || sourceUrl || ''),
        svgDataUri: rawPayload.svgDataUri || renderInfographicSvgDataUri({ headline, subtitle, stats, steps, accentColor }),
      };
      break;
    }

    case 'virtual_id': {
      const name = String(rawPayload.name || input.name || input.title || '').trim();
      const publicId = String(rawPayload.publicId ?? rawPayload.public_id ?? input.publicId ?? '').trim();
      const secretId = String(rawPayload.secretId ?? rawPayload.secret_id ?? input.secretId ?? '').trim();
      const imageSalt = String(rawPayload.imageSalt ?? input.imageSalt ?? '').trim();
      const rawImage = String(rawPayload.image || rawPayload.imageUrl || input.image || sourceUrl || '').trim();
      const image = rawImage || renderVirtualIdSvgDataUri({ publicId, name, salt: imageSalt });
      payload = {
        ...(secretId ? { secretId } : {}),
        publicId,
        name,
        image,
        imageUrl: image,
        ...(imageSalt ? { imageSalt } : {}),
      };
      break;
    }

    case 'model_3d': {
      const modelUrl = String(rawPayload.modelUrl || rawPayload.glbUrl || sourceUrl || '').trim();
      const thumbnailUrl = String(rawPayload.thumbnailUrl || rawPayload.imageUrl || '').trim();
      payload = {
        modelUrl,
        format: String(rawPayload.format || 'glb'),
        elementType: String(rawPayload.elementType || ''),
        params: rawPayload.params && typeof rawPayload.params === 'object' ? rawPayload.params : {},
        ...(thumbnailUrl ? { thumbnailUrl, imageUrl: thumbnailUrl } : {}),
        notes: String(rawPayload.notes || input.summary || ''),
      };
      break;
    }
  }

  return {
    id: input.id || modelUid('cnt'),
    type,
    domainId: String(input.domainId || 'dom_samaversum'),
    userId: String(input.userId || 'usr_curator'),
    title: String(input.title || 'Untitled Content').trim(),
    summary: String(input.summary || '').trim(),
    sourceUrl,
    payload,
    tags: Array.isArray(input.tags)
      ? input.tags.map((t) => String(t).trim()).filter(Boolean)
      : String(input.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
    status: input.status || 'published',
    origin: input.origin || 'manual',
    suggestionId: input.suggestionId || null,
    creationId: input.creationId || null,
    qualityScore: typeof input.qualityScore === 'number' ? input.qualityScore : 82,
    metrics: {
      views: Number(input.metrics?.views ?? 0),
      likes: Number(input.metrics?.likes ?? 0),
      saves: Number(input.metrics?.saves ?? 0),
      shares: Number(input.metrics?.shares ?? 0),
      rating: input.metrics?.rating ?? null,
    },
    evolutionMeta: input.evolutionMeta || null,
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}

/**
 * Create a User model instance with self-developing taste profile.
 */
export function createUserModel(input = {}) {
  const now = new Date().toISOString();
  const username = String(input.username || input.displayName || 'creator')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'creator';

  return {
    id: input.id || modelUid('usr'),
    username,
    displayName: String(input.displayName || username),
    role: ['creator', 'curator', 'explorer'].includes(input.role) ? input.role : 'creator',
    bio: String(input.bio || ''),
    preferredMode: normalizeVisualizationMode(input.preferredMode),
    favoriteDomainIds: Array.isArray(input.favoriteDomainIds) ? input.favoriteDomainIds : [],
    savedContentIds: Array.isArray(input.savedContentIds) ? input.savedContentIds : [],
    likedContentIds: Array.isArray(input.likedContentIds) ? input.likedContentIds : [],
    filterSettings: {
      domainId: input.filterSettings?.domainId || 'all',
      type: input.filterSettings?.type || 'all',
      savedOnly: Boolean(input.filterSettings?.savedOnly),
      minQuality: Number(input.filterSettings?.minQuality ?? 0),
      sortBy: input.filterSettings?.sortBy || 'recommended',
      search: String(input.filterSettings?.search || ''),
      ...(input.filterSettings?.visualizerMode ? { visualizerMode: normalizeVisualizationMode(input.filterSettings.visualizerMode) } : {}),
      ...(input.filterSettings?.gridLayout ? { gridLayout: input.filterSettings.gridLayout } : {}),
    },
    tasteVector: {
      domains: input.tasteVector?.domains || {},
      types: input.tasteVector?.types || {},
    },
    createdAt: input.createdAt || now,
    updatedAt: now,
  };
}

/**
 * Starter showcase items covering all 7 content types across the domains.txt domains.
 */
export function createSeedContents() {
  return [
    createContentModel({
      id: 'cnt_seed_text',
      type: 'text',
      domainId: 'dom_type_theory',
      userId: 'usr_curator',
      title: 'Propositions as Spaces: Why Equality Is a Path',
      summary: 'A concise intuition for Homotopy Type Theory: instead of checking whether two terms are identical, ask how many paths transform one into the other.',
      tags: ['type-theory', 'homotopy', 'curry-howard'],
      origin: 'creation_engine',
      qualityScore: 91,
      metrics: { views: 42, likes: 14, saves: 11, shares: 5, rating: 4.8 },
      payload: {
        hook: 'What if equality is not a boolean — but a geometric path between worlds?',
        body: 'In classical logic, two objects are either equal or not. In Homotopy Type Theory, a proof of equality a = b is a path from point a to point b inside a space. And proofs that two paths are equal are surfaces (homotopies) stretching between them. Computation stops looking like flat bookkeeping and starts behaving like architecture.',
        sections: [
          { beat: '01 · Fracture', copy: 'Boolean equality erases HOW two structures correspond.' },
          { beat: '02 · Mechanism', copy: 'Paths preserve the exact isomorphism transporting structure from A to B.' },
          { beat: '03 · Payoff', copy: 'Univalence lets equivalent constructions swap seamlessly without rewriting proofs.' },
        ],
        readingTimeMin: 2,
      },
    }),
    createContentModel({
      id: 'cnt_seed_image',
      type: 'image_url',
      domainId: 'dom_artwork',
      userId: 'usr_curator',
      title: 'Architecton Study 04 — Grid vs. Organic Emergence',
      summary: 'High-contrast generative schematic contrasting rigid Euclidean frames against fluid Pneuma distortion.',
      sourceUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
      tags: ['samaversum', 'artwork', 'architecton'],
      origin: 'creation_engine',
      qualityScore: 89,
      metrics: { views: 67, likes: 23, saves: 19, shares: 8, rating: 4.7 },
      payload: {
        imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
        altText: 'Abstract obsidian and iridescent geometric light study',
        caption: 'Inside Samaversum, structure never contains emergence — it bends until the grid itself starts breathing.',
        imagePrompt: 'Speculative obsidian museum installation, hairline cyan diagramma geometry refracting organic fluid light, brutalist symmetry, 8k',
        aspectRatio: '16:9',
      },
    }),
    createContentModel({
      id: 'cnt_seed_youtube',
      type: 'youtube_video_url',
      domainId: 'dom_movies',
      userId: 'usr_curator',
      title: 'Blocking & Negative Space as Unspoken Power in Cinema',
      summary: 'How subtle camera height, architectural doorways, and off-center framing telegraph a character shift before a single line of dialogue lands.',
      sourceUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      tags: ['movies', 'cinematography', 'blocking'],
      origin: 'manual',
      qualityScore: 86,
      metrics: { views: 31, likes: 9, saves: 7, shares: 3, rating: 4.4 },
      payload: {
        youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        duration: '08:42',
        notes: 'Replace with any YouTube film-essay or trailer URL in contentus_creator_app — the visualizer embeds it directly.',
        chapters: ['00:00 Frame Tension', '02:15 Doorway Framing', '05:30 Eye-Line Inversion'],
      },
    }),
    createContentModel({
      id: 'cnt_seed_twitter',
      type: 'twitter_link',
      domainId: 'dom_cognitive_framework',
      userId: 'usr_curator',
      title: 'The Inversion Test for Cognitive Frameworks',
      summary: 'A mental model only earns space in your head if you can name the exact situation where applying it makes your decision worse.',
      sourceUrl: 'https://x.com/samaversum/status/1890000000000000001',
      tags: ['cognitive-framework', 'epistemology', 'mental-models'],
      origin: 'suggestion_engine',
      qualityScore: 88,
      metrics: { views: 54, likes: 18, saves: 15, shares: 9, rating: 4.6 },
      payload: {
        twitterUrl: 'https://x.com/samaversum/status/1890000000000000001',
        handle: '@samaversum',
        excerpt: 'If a framework explains everything after the fact and forbids nothing in advance, it is aesthetic vocabulary — not a cognitive tool.',
        threadNodes: [
          '1/ Most "mental models" fail one ruthless test: what observation would falsify them?',
          '2/ Pair every framework with its boundary condition — where it breaks first.',
          '3/ Real cognitive leverage comes from knowing WHICH lens to drop, not collecting 100 lenses.',
        ],
      },
    }),
    createContentModel({
      id: 'cnt_seed_news',
      type: 'news',
      domainId: 'dom_current_news',
      userId: 'usr_curator',
      title: 'Autonomous Creative Agents Shift From Prompting to Closed-Loop Memory',
      summary: 'Why the real shift in AI media is no longer single-shot generation, but persistent self-evaluating feedback loops that rewrite their own strategy.',
      sourceUrl: 'https://samaversum.com',
      tags: ['current-news', 'ai-agents', 'second-order'],
      origin: 'creation_engine',
      qualityScore: 87,
      metrics: { views: 39, likes: 12, saves: 10, shares: 6, rating: 4.5 },
      payload: {
        articleUrl: 'https://samaversum.com',
        source: 'Samaversum Signal Desk',
        publishedAt: new Date().toISOString().slice(0, 10),
        headline: 'Self-Developing Content Loops Outperform Static Prompt Libraries',
        keyTakeaways: [
          'Static prompt packs decay as audience tastes and platform algorithms drift.',
          'Bayesian exploration + automated critic loops preserve novelty while compounding winners.',
          'Domain-specific memory turns generic models into unmistakable personal voices.',
        ],
        secondOrderEffect: 'Individual creators can now operate miniature adaptive research-and-publishing labs with persistent taste memory.',
      },
    }),
    createContentModel({
      id: 'cnt_seed_travel',
      type: 'travel_destination',
      domainId: 'dom_cities_travel',
      userId: 'usr_curator',
      title: 'Kyoto at Blue Hour — Timber Lattices & Rain Reflection',
      summary: 'Psychogeographic field note: walking Higashiyama and Kamogawa canals just after dusk when cedar screens glow warm against slate rain.',
      tags: ['cities-travel', 'kyoto', 'urban-morphology'],
      origin: 'manual',
      qualityScore: 90,
      metrics: { views: 58, likes: 21, saves: 22, shares: 7, rating: 4.9 },
      payload: {
        destination: 'Kyoto',
        country: 'Japan',
        coordinates: '35.0116° N, 135.7681° E',
        bestTime: 'Late October – November / April blue hour',
        atmosphere: 'Quiet human-scale alleys, rhythmic wooden machiya facades, sudden openings onto stone riverbanks.',
        highlights: ['Higashiyama backstreets at 19:00', 'Kamogawa stepping stones', 'Tofuku-ji moss geometry', 'Philosopher’s Path dawn walk'],
        imageUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80',
      },
    }),
    createContentModel({
      id: 'cnt_seed_audio',
      type: 'audio_url',
      domainId: 'dom_samaversum',
      userId: 'usr_curator',
      title: 'Oculus Transmission 01 — Generative Soundscape',
      summary: 'Minimal pulsing synth architecture designed as a sonic companion for Samaversum visual studies and deep work.',
      sourceUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
      tags: ['samaversum', 'audio', 'oculus', 'soundscape'],
      origin: 'manual',
      qualityScore: 85,
      metrics: { views: 29, likes: 11, saves: 9, shares: 4, rating: 4.6 },
      payload: {
        audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
        artist: 'Samaversum // Pneuma Audio',
        duration: '06:12',
        mood: 'Hypnotic · Architectural · Nocturnal',
        notes: 'Paste any direct MP3 / OGG / WAV audio URL in contentus_creator_app for instant playback in contentus_app.',
      },
    }),
    createContentModel({
      id: 'cnt_seed_infographic',
      type: 'infographic',
      domainId: 'dom_samaversum',
      userId: 'usr_curator',
      title: 'The 4-Layer Samaversum Signal Loop',
      summary: 'Visual schematic mapping how content moves from domain discovery to self-developing creation and personalized visualization.',
      tags: ['samaversum', 'infographic', 'diagramma', 'architecture'],
      origin: 'creation_engine',
      qualityScore: 93,
      metrics: { views: 64, likes: 26, saves: 28, shares: 12, rating: 4.9 },
      payload: {
        headline: 'The 4-Layer Samaversum Signal Loop',
        subtitle: 'Solving information overload with self-developing domain intelligence',
        accentColor: '#22d3ee',
        stats: [
          { label: 'DOMAINS', value: '7+', detail: 'Synced via domains.txt' },
          { label: 'TYPES', value: '8', detail: 'Text to Infographics' },
          { label: 'LOOP', value: 'Closed', detail: 'Thompson + Critic' },
        ],
        steps: [
          '01 · Domain Sensing — Track active domains & user taste vector',
          '02 · Suggestion Engine — Rank high-signal ideas (Explore vs Exploit)',
          '03 · Creator Engine — Draft, critique, self-refine & upload media',
          '04 · Visualizer App — Render in Simple or Advanced mode via Supabase',
        ],
      },
    }),
  ];
}

export function normalizeInfographicStats(rawStats) {
  if (Array.isArray(rawStats)) {
    return rawStats
      .map((s) => ({
        label: String(s.label || '').trim(),
        value: String(s.value || '').trim(),
        detail: String(s.detail || '').trim(),
      }))
      .filter((s) => s.label || s.value);
  }
  return String(rawStats || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label = '', value = '', detail = ''] = line.split('|').map((x) => x.trim());
      return { label, value: value || label, detail };
    });
}

function xmlEsc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderInfographicSvg({ headline, subtitle = '', stats = [], steps = [], accentColor = '#22d3ee' }) {
  const safeStats = normalizeInfographicStats(stats).slice(0, 3);
  const normalizedSteps = Array.isArray(steps)
    ? steps.map((s) => String(s).trim()).filter(Boolean)
    : String(steps || '')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
  const safeSteps = normalizedSteps.slice(0, 4);
  const w = 800;
  const h = 460;

  const statCards = safeStats
    .map((s, idx) => {
      const x = 36 + idx * 248;
      return `
        <rect x="${x}" y="128" width="232" height="92" rx="12" fill="#0f172a" stroke="${xmlEsc(accentColor)}" stroke-opacity="0.45" />
        <text x="${x + 16}" y="152" fill="#94a3b8" font-family="monospace" font-size="11" letter-spacing="1.5">${xmlEsc(s.label.toUpperCase().slice(0, 18))}</text>
        <text x="${x + 16}" y="186" fill="${xmlEsc(accentColor)}" font-family="monospace" font-size="26" font-weight="700">${xmlEsc(s.value.slice(0, 14))}</text>
        <text x="${x + 16}" y="206" fill="#cbd5e1" font-family="sans-serif" font-size="11">${xmlEsc(s.detail.slice(0, 30))}</text>
      `;
    })
    .join('');

  const stepRows = safeSteps
    .map((step, idx) => {
      const y = 250 + idx * 46;
      return `
        <rect x="36" y="${y}" width="728" height="36" rx="8" fill="#0b1220" stroke="#334155" />
        <circle cx="56" cy="${y + 18}" r="5" fill="${xmlEsc(accentColor)}" />
        <text x="72" y="${y + 22}" fill="#e2e8f0" font-family="sans-serif" font-size="13">${xmlEsc(step.slice(0, 88))}</text>
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#050811"/>
      <stop offset="100%" stop-color="#0f1526"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" rx="18" fill="url(#bgGrad)"/>
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="14" fill="none" stroke="${xmlEsc(accentColor)}" stroke-opacity="0.22"/>
  <text x="36" y="48" fill="${xmlEsc(accentColor)}" font-family="monospace" font-size="11" letter-spacing="2">CONTENTUS.SAMAVERSUM // INFOGRAPHIC</text>
  <text x="36" y="82" fill="#f8fafc" font-family="sans-serif" font-size="24" font-weight="700">${xmlEsc(headline.slice(0, 56))}</text>
  <text x="36" y="106" fill="#94a3b8" font-family="sans-serif" font-size="13">${xmlEsc(subtitle.slice(0, 96))}</text>
  ${statCards}
  ${stepRows}
</svg>`;
}

export function renderInfographicSvgDataUri(opts) {
  const svg = renderInfographicSvg(opts);
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

export function parseCoordinatesText(coordsText = '') {
  const m = String(coordsText || '').match(/([0-9.]+)\s*°?\s*([NS]),\s*([0-9.]+)\s*°?\s*([EW])/i);
  if (!m) return null;
  const lat = Number(m[1]) * (m[2].toUpperCase() === 'S' ? -1 : 1);
  const lon = Number(m[3]) * (m[4].toUpperCase() === 'W' ? -1 : 1);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat: Number(lat.toFixed(4)), lon: Number(lon.toFixed(4)) };
}

export function createSeedUsers() {
  return [
    createUserModel({
      id: 'usr_curator',
      username: 'curator',
      displayName: 'Samaversum Curator',
      role: 'creator',
      bio: 'Architect of Samaversum — speculative art, type theory, cognitive frameworks & self-developing content systems.',
      preferredMode: 'simple',
      favoriteDomainIds: ['dom_samaversum', 'dom_type_theory', 'dom_artwork'],
    }),
    createUserModel({
      id: 'usr_explorer',
      username: 'explorer',
      displayName: 'Guest Explorer',
      role: 'explorer',
      bio: 'Browsing curated signals across Samaversum domains in clean simple mode.',
      preferredMode: 'simple',
      favoriteDomainIds: ['dom_movies', 'dom_cities_travel'],
    }),
  ];
}
