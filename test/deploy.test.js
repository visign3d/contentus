import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContentusVisualizerApp } from '../index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const APP_DIR = path.resolve(__dirname, '..');

async function walkJsFiles(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const e of entries) {
    if (e.name === 'node_modules' || e.name === 'test' || e.name === 'supabase') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      files.push(...(await walkJsFiles(full)));
    } else if (e.isFile() && e.name.endsWith('.js')) {
      files.push(full);
    }
  }
  return files;
}

test('Project is 100% self-contained with zero parent-directory imports and complete deploy manifests', async () => {
  const jsFiles = await walkJsFiles(APP_DIR);
  assert.ok(jsFiles.length >= 12, `Expected bundled JS modules, found ${jsFiles.length}`);

  for (const file of jsFiles) {
    const content = await fs.readFile(file, 'utf8');
    assert.doesNotMatch(
      content,
      /from\s+['"]\.\.\/web-app\//,
      `Found external web-app import in ${path.relative(APP_DIR, file)}`
    );
    assert.doesNotMatch(
      content,
      /https?:\/\/(www\.)?google\.com\/maps/i,
      `Found proprietary Google Maps URL in ${path.relative(APP_DIR, file)} — use OpenStreetMap`
    );
  }

  for (const required of [
    'Dockerfile',
    '.dockerignore',
    '.gitignore',
    '.env.example',
    '.cpanel.yml',
    'app.cjs',
    'render.yaml',
    'fly.toml',
    'railway.json',
    'domains.md',
    'README.md',
    'ui/logo.png',
    'ui/logo-mark.png',
    'ui/favicon.svg',
  ]) {
    await assert.doesNotReject(
      () => fs.access(path.join(APP_DIR, required)),
      `Missing required deployment file: ${required}`
    );
  }
});

test('Standalone app boots cleanly, auto-syncs from Supabase, serves UI/logo assets, and returns proper 404s', async () => {
  const remoteDomains = [
    {
      id: 'dom_linear_type_theory',
      name: 'Linear Type Theory',
      tagline: 'Exact-once resource logic',
      audience: 'PL researchers',
      voice: 'Rigorous',
      pillars: [],
      platforms: ['x_thread'],
      keywords: ['linear-type-theory'],
      constraints: [],
    },
  ];

  const mockSupabase = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.headers.apikey !== 'sb_publishable_mock') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Unauthorized' }));
      return;
    }
    if (url.pathname === '/rest/v1/domains') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(remoteDomains));
      return;
    }
    if (url.pathname === '/rest/v1/users') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([]));
      return;
    }
    if (url.pathname === '/rest/v1/contents') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify([
        {
          id: 'cnt_linear_remote_test',
          type: 'text',
          domain_id: 'dom_linear_type_theory',
          user_id: 'usr_curator',
          title: 'Remote Synced Linear Types',
          summary: 'Pulled automatically on startup.',
          source_url: '',
          payload: { hook: 'Exact-once discipline.', body: 'Linear body.', sections: [] },
          tags: ['linear-type-theory'],
          status: 'published',
          origin: 'creation_engine',
          quality_score: 95,
          metrics: { views: 1, likes: 2, saves: 3, shares: 0, rating: null },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]));
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Not found' }));
  });

  await new Promise((resolve) => mockSupabase.listen(0, '127.0.0.1', resolve));
  const sbPort = mockSupabase.address().port;

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'contentus-app-deploy-'));
  const memoryPath = path.join(tmpDir, 'memory.json');

  const { server, startupSync } = await createContentusVisualizerApp({
    authClient: {
      isConfigured: () => true,
      signIn: async () => ({ ok: true, profile: { id: 'test_user', authUid: 'test_user', role: 'explorer', filterSettings: {} }, session: { accessToken: 'test', expiresAt: Date.now() + 3600000 } }),
      upsertUserProfile: async () => ({ ok: true }),
    },
    port: 0,
    memoryPath,
    uploadsDir: path.join(tmpDir, 'uploads'),
    llmProvider: 'local',
    autoSyncSupabase: true,
    supabaseSyncTtlMs: 0,
    supabaseCredentials: {
      url: `http://127.0.0.1:${sbPort}`,
      apiKey: 'sb_publishable_mock',
    },
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    assert.equal(startupSync.pulledDomains, 1);
    assert.equal(startupSync.pulledContents, 1);

    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.app, 'contentus_app');
    assert.equal(health.domains, 1, `Expected exact Supabase domains count (1), got ${health.domains}`);

    const state = await fetch(`${base}/api/state`).then((r) => r.json());
    assert.deepEqual(
      state.domains.map((d) => d.id),
      ['dom_linear_type_theory'],
      'Supabase domains should replace local seed/file domains without showing nonexistent rows'
    );
    assert.deepEqual(state.contents.map((c) => c.id), ['cnt_linear_remote_test']);

    // New domain pushed to Supabase after startup should appear automatically on /api/state
    remoteDomains.push({
      id: 'dom_remote_added_later',
      name: 'Remote Added Later',
      tagline: 'Pushed after contentus_app booted',
      audience: 'Explorers',
      voice: 'Direct',
      pillars: [],
      platforms: ['instagram_reel'],
      keywords: ['remote'],
      constraints: [],
    });
    const refreshedState = await fetch(`${base}/api/state`).then((r) => r.json());
    assert.deepEqual(
      refreshedState.domains.map((d) => d.id),
      ['dom_linear_type_theory', 'dom_remote_added_later'],
      'GET /api/state should automatically pull newly added Supabase domains'
    );

    // Deleting a domain in Supabase should remove it from /api/state (no stale ghost domains)
    remoteDomains.pop();
    const prunedState = await fetch(`${base}/api/state`).then((r) => r.json());
    assert.deepEqual(
      prunedState.domains.map((d) => d.id),
      ['dom_linear_type_theory'],
      'GET /api/state should prune domains deleted from Supabase'
    );

    for (const [route, expectedMime, checkNoCache] of [
      ['/', 'text/html', true],
      ['/help', 'text/html', true],
      ['/app.js?v=20261216-grid3', 'application/javascript', true],
      ['/gridMode.js?v=20261216-grid3', 'application/javascript', true],
      ['/sw.js', 'application/javascript', true],
      ['/manifest.webmanifest', 'application/manifest+json', false],
      ['/item-images-manifest.json', 'application/json', false],
      ['/item-images/waterproof-rear-bike-pannier-bag.png', 'image/png', false],
      ['/artworks/oculus-01-01.svg', 'image/svg+xml', false],
      ['/cities/paris.jpg', 'image/jpeg', false],
      ['/cities/poster-paris.svg', 'image/svg+xml', false],
      ['/virtual-city/sama-polis-transit-ring.svg', 'image/svg+xml', false],
      ['/styles.css?v=20261216-grid3', 'text/css', true],
      ['/logo.png', 'image/png', false],
      ['/logo-mark.png', 'image/png', false],
      ['/favicon.svg', 'image/svg+xml', false],
    ]) {
      const res = await fetch(`${base}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
      assert.ok(res.headers.get('content-type').includes(expectedMime));
      if (checkNoCache) {
        assert.equal(res.headers.get('cache-control'), 'no-cache, must-revalidate');
      }
    }

    const html = await fetch(`${base}/`).then((r) => r.text());
    assert.match(html, /id="appBar"/);
    assert.match(html, /id="btnHelpAppBar"/);
    assert.match(html, /id="btnRefreshAppBar"/);
    assert.match(html, /id="btnUserAvatar"/);
    assert.match(html, /id="gridStage"/);
    assert.match(html, /data-widget-mode="view"/);
    assert.match(html, /id="btnWidgetView"/);
    assert.match(html, /id="btnWidgetEdit"/);
    assert.match(html, /id="cmdToolbarBar"/);
    assert.match(html, /id="cmdInput"/);
    assert.match(html, /id="gamepadBadge"/);
    assert.match(html, /id="infographicModal"/);
    assert.match(html, /id="thumbInfoDrawer"/);
    assert.match(html, /id="rememberedUserBox"/);
    assert.match(html, /id="btnForgetLastUser"/);
    assert.match(html, /id="btnTidPrev"/);
    assert.match(html, /id="btnTidNext"/);
    assert.match(html, /id="btnTidClose"/);
    assert.match(html, /id="geViewMode"/);
    assert.match(html, /id="contentFiltersPopover"/);
    assert.match(html, /id="btnCfKeepToggle"/);
    assert.match(html, /id="cfCategoryPills"/);
    assert.match(html, /id="cfActiveChips"/);
    assert.match(html, /id="gridColsRuler"/);
    assert.match(html, /id="gridRowsRuler"/);
    assert.match(html, /id="btnGridAdd"/);
    assert.match(html, /id="btnGridEraser"/);
    assert.match(html, /id="btnGridAutoCompose"/);
    assert.match(html, /id="btnGridClear"/);
    assert.match(html, /id="btnGridGuides"/);
    assert.match(html, /id="btnGridSave"/);
    assert.match(html, /id="gridEditorModal"/);
    assert.match(html, /id="osmMapModal"/);
    assert.match(html, /id="osmMapModalFrame"/);

    const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];

    // Save Grid-based mode layout and verify persistence across filter updates
    const modeRes = await fetch(`${base}/api/users/mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ mode: 'grid' }),
    }).then((r) => r.json());
    assert.equal(modeRes.user.preferredMode, 'grid');

    const gridRes = await fetch(`${base}/api/users/grid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        gridLayout: {
          theme: 'editorial',
          showCrosshairs: true,
          rows: 12,
          spacing: 'm',
          items: [
            { id: 'ge_1', kind: 'content', col: 1, row: 1, colSpan: 4, rowSpan: 3, contentId: 'cnt_linear_remote_test', props: { color: 'white', stroke: true } },
            { id: 'ge_2', kind: 'clock', col: 10, row: 1, colSpan: 3, rowSpan: 3, contentId: null, props: { color: 'blush', labelTop: 'YOU ARE', labelBottom: 'ON TIME' } },
          ],
        },
      }),
    }).then((r) => r.json());
    assert.equal(gridRes.user.filterSettings.gridLayout.items.length, 2);
    assert.equal(gridRes.user.filterSettings.gridLayout.spacing, 'm');

    const filterRes = await fetch(`${base}/api/users/filters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ filterSettings: { domainId: 'dom_linear_type_theory', sortBy: 'newest' } }),
    }).then((r) => r.json());
    assert.equal(filterRes.user.filterSettings.gridLayout.items.length, 2, 'Saving filters must preserve saved gridLayout');

    const missingFile = await fetch(`${base}/does-not-exist.png`);
    assert.equal(missingFile.status, 404);

    const missingApi = await fetch(`${base}/api/does-not-exist`);
    assert.equal(missingApi.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => mockSupabase.close(resolve));
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
