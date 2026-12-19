import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETUP, normalizeSetup, contentKind, durationPolicy, shuffled } from '../ui/contentPlayerModel.js';

test('defaults survive corrupt or out-of-range stored settings', () => {
  const setup = normalizeSetup({ autoNext: 'false', repeat: true, contentSource: 'invalid', contentDelaySeconds: -2, transitionDurationMilliseconds: 90000, contentDurations: { image: 0, audio: null, text: 'bad' } });
  assert.equal(setup.autoNext, true);
  assert.equal(setup.repeat, true);
  assert.equal(setup.contentSource, 'currentView');
  assert.equal(setup.contentDelaySeconds, 0);
  assert.equal(setup.transitionDurationMilliseconds, 5000);
  assert.deepEqual(setup.contentDurations, { ...DEFAULT_SETUP.contentDurations, image: 1 });
  setup.contentDurations.text = 50;
  assert.equal(DEFAULT_SETUP.contentDurations.text, 30);
});
test('all current schema types have a playback duration policy', () => {
  const expected = { text: 'text', image_url: 'image', youtube_video_url: 'video', twitter_link: 'webpage', news: 'text', travel_destination: 'text', audio_url: 'audio', infographic: 'interactive' };
  for (const [type, kind] of Object.entries(expected)) assert.equal(contentKind({ type }), kind);
  assert.deepEqual(durationPolicy({ type: 'youtube_video_url' }, DEFAULT_SETUP), { mode: 'mediaEnd' });
  assert.deepEqual(durationPolicy({ type: 'infographic' }, DEFAULT_SETUP), { mode: 'manual' });
  assert.deepEqual(durationPolicy({ type: 'image_url' }, DEFAULT_SETUP), { mode: 'timer', seconds: 15 });
});
test('card duration overrides type duration and invalid values fall back', () => {
  const c = { type: 'image_url', playerSetup: { durationMode: 'timer', durationSeconds: 7 } };
  assert.deepEqual(durationPolicy(c, DEFAULT_SETUP), { mode: 'timer', seconds: 7 });
  assert.deepEqual(durationPolicy(c, DEFAULT_SETUP, { durationMode: 'manual' }), { mode: 'manual' });
  assert.deepEqual(durationPolicy(c, DEFAULT_SETUP, { durationMode: 'timer', durationSeconds: -1 }), { mode: 'timer', seconds: 15 });
  assert.deepEqual(durationPolicy(c, DEFAULT_SETUP, {}), { mode: 'timer', seconds: 15 });
});
test('shuffle preserves every item once and does not mutate the source', () => {
  const source = ['a', 'b', 'c', 'd'];
  const result = shuffled(source, () => 0);
  assert.deepEqual(source, ['a', 'b', 'c', 'd']);
  assert.deepEqual([...result].sort(), source);
  assert.notDeepEqual(result, source);
});
