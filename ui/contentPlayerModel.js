export const DEFAULT_SETUP = {
  playbackMode: 'sequential', contentSource: 'currentView', collectionId: '',
  autoNext: true, repeat: false, shuffle: false, fullscreen: false,
  skipUnavailable: true, pauseOnInteraction: false, initialDelaySeconds: 0,
  contentDelaySeconds: 5, transition: 'fade', transitionDurationMilliseconds: 300,
  contentDurations: { image: 15, text: 30, video: null, audio: null, webpage: 30, document: 60, interactive: null },
};
export function normalizeSetup(input = {}) {
  const out = structuredClone(DEFAULT_SETUP);
  for (const key of Object.keys(out)) {
    if (typeof out[key] === 'boolean' && typeof input[key] === 'boolean') out[key] = input[key];
  }
  for (const [key, max] of [['initialDelaySeconds', 86400], ['contentDelaySeconds', 86400], ['transitionDurationMilliseconds', 5000]]) {
    if (Number.isFinite(input[key])) out[key] = Math.max(0, Math.min(max, Math.round(input[key])));
  }
  if (['all', 'currentView', 'selected', 'collection', 'filtered'].includes(input.contentSource)) out.contentSource = input.contentSource;
  if (['none', 'fade'].includes(input.transition)) out.transition = input.transition;
  if (typeof input.collectionId === 'string') out.collectionId = input.collectionId;
  for (const key of Object.keys(out.contentDurations)) {
    const n = input.contentDurations?.[key];
    if (n === null) out.contentDurations[key] = null;
    else if (Number.isFinite(n)) out.contentDurations[key] = Math.max(1, Math.min(86400, Math.round(n)));
  }
  return out;
}
export function contentKind(c) {
  return ({ image_url: 'image', virtual_id: 'image', youtube_video_url: 'video', video_url: 'video', audio_url: 'audio', twitter_link: 'webpage', news: 'text', travel_destination: 'text', infographic: 'interactive', model_3d: 'interactive' })[c.type] || (Object.hasOwn(DEFAULT_SETUP.contentDurations, c.type) ? c.type : 'text');
}
export function durationPolicy(c, setup, override = c.playerSetup) {
  const kind = contentKind(c);
  if (override?.durationMode === 'manual') return { mode: 'manual' };
  if (override?.durationMode === 'timer' && Number.isFinite(override.durationSeconds) && override.durationSeconds > 0) return { mode: 'timer', seconds: Math.min(86400, override.durationSeconds) };
  if (override?.durationMode === 'mediaEnd' && ['audio', 'video'].includes(kind)) return { mode: 'mediaEnd' };
  const seconds = setup.contentDurations[kind];
  return seconds === null ? { mode: ['audio', 'video'].includes(kind) ? 'mediaEnd' : 'manual' } : { mode: 'timer', seconds };
}
export function shuffled(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
