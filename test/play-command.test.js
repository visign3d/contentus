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

test('show domain <name> add appends domain to active filters and suggests add operator', async () => {
  const keys = ['document', 'window', 'localStorage'];
  const saved = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { getElementById: () => null, addEventListener() {} } });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() {} } });
  const selected = new Set();
  try {
    const system = createCommandSystem({
      getState: () => ({
        domains: [{ id: 'dom_art', name: 'Artwork' }, { id: 'dom_music', name: 'Music' }],
        contents: [{ domainId: 'dom_art' }, { domainId: 'dom_music' }],
      }),
      setDomainFilter: id => { selected.clear(); if (id) selected.add(id); },
      addDomainFilter: id => { if (id) selected.add(id); },
    });
    assert.ok(system.getSuggestions('show domain music add').some(s => s.insertText === 'show domain Music add'));
    assert.equal((await system.execute('show domain Artwork')).ok, true);
    assert.deepEqual([...selected], ['dom_art']);
    assert.equal((await system.execute('show domain Music add')).ok, true);
    assert.deepEqual([...selected], ['dom_art', 'dom_music']);
    assert.equal((await system.execute('show domain Unknown add')).ok, false);
    assert.deepEqual([...selected], ['dom_art', 'dom_music']);
    assert.equal((await system.execute('show domain all')).ok, true);
    assert.deepEqual([...selected], []);
  } finally {
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  }
});

test('language command defaults to eng, switches between ru and eng, and validates arguments', async () => {
  const keys = ['document', 'window', 'localStorage'];
  const saved = new Map(keys.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const store = new Map();
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { documentElement: { lang: 'en', dataset: {} }, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
  });
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
  });
  let current = 'eng';
  try {
    const system = createCommandSystem({
      getState: () => ({}),
      getLanguage: () => current,
      setLanguage: lang => { current = lang; return lang; },
    });
    assert.ok(system.getCommands().some(c => c.name === 'language'));
    const suggestions = system.getSuggestions('language ').map(s => s.insertText);
    assert.ok(suggestions.includes('language ru'));
    assert.ok(suggestions.includes('language eng'));
    assert.equal((await system.execute('language ru')).ok, true);
    assert.equal(current, 'ru');
    assert.equal((await system.execute('lang english')).ok, true);
    assert.equal(current, 'eng');
    assert.equal((await system.execute('language russian')).ok, true);
    assert.equal(current, 'ru');
    assert.equal((await system.execute('language default')).ok, true);
    assert.equal(current, 'eng');
    assert.equal((await system.execute('language')).ok, true);
    assert.equal((await system.execute('language klingon')).ok, false);
    assert.equal(current, 'eng');
  } finally {
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; }
  }
});
