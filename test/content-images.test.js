import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readdir } from 'node:fs/promises';
import { primaryContentImage } from '../ui/contentImages.js';

const BASE = 'https://samaversum.com/uploads/contentus/content-images/';

test('all ten matching cards resolve to distinct hosted primary images', async () => {
  const ids = ['cnt_item_0938', 'cnt_item_0947', 'cnt_city_0088', 'cnt_vc_0009', 'cnt_item_0931', 'cnt_item_0880', 'cnt_item_0991', 'cnt_city_0031', 'cnt_item_0813', 'cnt_city_0024'];
  const urls = ids.map(id => primaryContentImage({ id }));
  assert.equal(new Set(urls).size, 10);
  for (const url of urls) {
    assert.ok(url.startsWith(BASE));
    const file = url.slice(BASE.length);
    await access(new URL(`../ui/content-images/${file}`, import.meta.url));
  }
  assert.equal((await readdir(new URL('../ui/content-images/', import.meta.url))).length, 10);
});
test('exact normalized title fallback handles synced cards without matching unrelated names', () => {
  assert.equal(primaryContentImage({ title: '  NEW   ATLANTIS ' }), primaryContentImage({ id: 'cnt_vc_0009' }));
  assert.equal(primaryContentImage({ title: 'Alexandria' }), `${BASE}alexandria-egypt-city-infographic.jpg`);
  assert.equal(primaryContentImage({ title: 'Alexandria travel notes' }), '');
  assert.equal(primaryContentImage(null), '');
});
