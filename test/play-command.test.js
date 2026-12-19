import test from 'node:test';
import assert from 'node:assert/strict';
import { createCommandSystem } from '../ui/commandSystem.js';

test('play content is suggested, starts playback, and reports empty sources', async () => {
  const keys = ['document', 'window', 'localStorage'];
  const saved = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { getElementById: () => null, addEventListener() {} } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() {} } });
  let calls = 0, available = true;
  try {
    const system = createCommandSystem({ getState: () => ({}), playContent: () => { calls++; return available; } });
    assert.ok(system.getCommands().some(c => c.syntax === 'play content'));
    assert.ok(system.getSuggestions('play ').some(s => s.insertText === 'play content'));
    assert.equal((await system.execute('play content')).ok, true);
    assert.equal((await system.execute(' /PLAY   CONTENT ')).ok, true);
    assert.equal(calls, 2);
    assert.equal((await system.execute('play something')).ok, false);
    assert.equal((await system.execute('play')).ok, false);
    assert.equal(calls, 2, 'invalid arguments must not start playback');
    available = false;
    assert.equal((await system.execute('play content')).ok, false);
  } finally {
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  }
});

test('search content pipe searches names and preserves ordinary search and aliases', async () => {
  const keys = ['document', 'window', 'localStorage'];
  const saved = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { getElementById: () => null, addEventListener() {} } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() {} } });
  const searches = [];
  try {
    const system = createCommandSystem({
      getState: () => ({ contents: [{ title: 'New Atlantis' }, { title: 'Porto', summary: 'Atlantis' }] }),
      domainName: () => '',
      setSearchQuery: (...args) => searches.push(args),
    });
    assert.deepEqual(system.getSuggestions('search content | atl').map(s => s.insertText), ['search content | New Atlantis']);
    assert.equal((await system.execute('search content | New Atlantis')).ok, true);
    assert.deepEqual(searches.at(-1), ['New Atlantis', { titleOnly: true }]);
    assert.equal((await system.execute('/SEARCH CONTENT|Porto')).ok, true);
    assert.deepEqual(searches.at(-1), ['Porto', { titleOnly: true }]);
    assert.equal((await system.execute('search content | ')).ok, false);
    assert.equal(searches.length, 2);
    await system.execute('search Atlantis');
    assert.deepEqual(searches.at(-1), ['Atlantis']);
    await system.execute('find content | Porto');
    assert.deepEqual(searches.at(-1), ['Porto', { titleOnly: true }]);
    await system.execute('search');
    assert.deepEqual(searches.at(-1), ['']);
  } finally {
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  }
});
