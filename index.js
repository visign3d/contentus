import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createConfig, UI_DIR } from './src/config.js';
import { MemoryStore } from './src/store/memoryStore.js';
import { LLMBridge } from './src/llm/llmBridge.js';
import { ContentusOrchestrator } from './src/engines/orchestrator.js';
import { loadSupabaseCredentials } from './src/store/supabaseClient.js';
import { SupabaseAuthClient } from './supabaseAuth.js';

const SESSION_COOKIE = 'contentus_sid';

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

export async function createContentusVisualizerApp(overrides = {}) {
  const config = createConfig(overrides);

  const store = new MemoryStore(config.memoryPath, { domainsPath: config.domainsPath });
  await store.init();
  const llm = new LLMBridge(config);
  const orchestrator = new ContentusOrchestrator(store, llm, config);

  const sbCreds = overrides.supabaseCredentials || loadSupabaseCredentials(config.supabasePath);
  if (overrides.supabaseCredentials) {
    orchestrator.supabase.configure(overrides.supabaseCredentials);
  }
  const auth = overrides.authClient || new SupabaseAuthClient(sbCreds);
  const sessions = new Map(); // sid -> { accessToken, refreshToken, expiresAt, userId, email }

  // Pull latest domains, users, and contents from Supabase on startup & on stale /api/state reads
  let lastSupabaseSyncAt = 0;
  let inFlightSupabaseSync = null;

  async function syncFromSupabase({ force = false } = {}) {
    if (!orchestrator.supabase.isConfigured()) return null;
    if (!force && !config.autoSyncSupabase) return null;
    const ttl = Math.max(0, Number(config.supabaseSyncTtlMs ?? 15000));
    if (!force && lastSupabaseSyncAt && Date.now() - lastSupabaseSyncAt < ttl) {
      return null;
    }
    if (!inFlightSupabaseSync) {
      inFlightSupabaseSync = orchestrator
        .syncWithSupabase({ pushLocal: false })
        .then((report) => {
          if (report && !report.error) {
            lastSupabaseSyncAt = Date.now();
          }
          return report;
        })
        .catch((err) => ({
          configured: true,
          error: err.message || 'supabase_sync_failed',
        }))
        .finally(() => {
          inFlightSupabaseSync = null;
        });
    }
    return inFlightSupabaseSync;
  }

  let startupSync = null;
  if (config.autoSyncSupabase && orchestrator.supabase.isConfigured()) {
    startupSync = await syncFromSupabase({ force: true });
  }

  async function resolveSession(req) {
    const cookies = parseCookies(req.headers.cookie);
    const sid = cookies[SESSION_COOKIE];
    if (!sid || !sessions.has(sid)) return null;
    const sess = sessions.get(sid);

    // Refresh token if within 90s of expiry
    if (sess.expiresAt && Date.now() > sess.expiresAt - 90_000 && sess.refreshToken) {
      const refreshed = await auth.refreshSession(sess.refreshToken);
      if (refreshed.ok && refreshed.session) {
        sess.accessToken = refreshed.session.accessToken;
        sess.refreshToken = refreshed.session.refreshToken;
        sess.expiresAt = refreshed.session.expiresAt;
      } else {
        sessions.delete(sid);
        return null;
      }
    }
    return { sid, ...sess };
  }

  async function mergeProfileIntoStore(profile) {
    const state = store.getState();
    const idx = state.users.findIndex((u) => u.id === profile.id || (profile.authUid && u.authUid === profile.authUid));
    if (idx >= 0) {
      state.users[idx] = { ...state.users[idx], ...profile };
    } else {
      state.users.push(profile);
    }
    state.meta.activeUserId = profile.id;
    await store.save();
    return state.users.find((u) => u.id === profile.id);
  }

  function buildAuthState(session) {
    const dash = orchestrator.getDashboardState();
    const currentUser = session
      ? dash.users.find((u) => u.id === session.userId) || null
      : null;

    // Personalize recommendations for the signed-in user when authenticated
    const personalizedRecommendations = currentUser
      ? orchestrator.getPersonalizedContentForUser(currentUser.id)
      : dash.personalizedRecommendations;

    return {
      ...dash,
      personalizedRecommendations,
      auth: {
        configured: auth.isConfigured(),
        authenticated: Boolean(session && currentUser),
        user: currentUser,
      },
    };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const p = url.pathname;
      const isSecureRequest =
        config.nodeEnv === 'production' ||
        String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';

      res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (p === '/api/health') {
        const dash = orchestrator.getDashboardState();
        return json(res, 200, {
          ok: true,
          app: 'contentus_app',
          role: 'content_visualizer',
          defaultMode: 'simple',
          domains: dash.domains.length,
          contents: dash.contents.length,
          authConfigured: auth.isConfigured(),
          supabase: orchestrator.supabase.getStatus(),
        });
      }

      // --- REAL SUPABASE AUTH ENDPOINTS ---
      if (req.method === 'GET' && p === '/api/auth/me') {
        await store.reload();
        const session = await resolveSession(req);
        if (!session) {
          return json(res, 200, { authenticated: false, user: null, authConfigured: auth.isConfigured() });
        }
        const state = store.getState();
        const user = state.users.find((u) => u.id === session.userId) || null;
        return json(res, 200, { authenticated: Boolean(user), user, authConfigured: auth.isConfigured() });
      }

      if (req.method === 'POST' && p === '/api/auth/register') {
        await store.reload();
        const body = await readBody(req);
        const result = await auth.signUp({
          email: body.email,
          password: body.password,
          displayName: body.displayName,
          username: body.username,
          bio: body.bio || '',
        });
        if (!result.ok) {
          return json(res, result.status || 400, { error: result.error });
        }

        if (result.emailConfirmationRequired || !result.session) {
          return json(res, 201, {
            authenticated: false,
            emailConfirmationRequired: true,
            email: result.authUser.email,
            message: 'Account created! Please check your email inbox to confirm your account, then sign in.',
          });
        }

        const savedProfile = await mergeProfileIntoStore(result.profile);
        const sid = crypto.randomBytes(24).toString('hex');
        sessions.set(sid, {
          ...result.session,
          userId: savedProfile.id,
          email: savedProfile.email,
        });
        setSessionCookie(res, sid, isSecureRequest);

        return json(res, 201, {
          authenticated: true,
          emailConfirmationRequired: false,
          user: savedProfile,
          state: buildAuthState({ sid, userId: savedProfile.id, ...result.session }),
        });
      }

      if (req.method === 'POST' && p === '/api/auth/login') {
        await store.reload();
        const body = await readBody(req);
        const result = await auth.signIn({
          email: body.email,
          password: body.password,
        });
        if (!result.ok) {
          return json(res, result.status || 401, { error: result.error });
        }

        const savedProfile = await mergeProfileIntoStore(result.profile);
        const sid = crypto.randomBytes(24).toString('hex');
        sessions.set(sid, {
          ...result.session,
          userId: savedProfile.id,
          email: savedProfile.email,
        });
        setSessionCookie(res, sid, isSecureRequest);

        return json(res, 200, {
          authenticated: true,
          user: savedProfile,
          state: buildAuthState({ sid, userId: savedProfile.id, ...result.session }),
        });
      }

      if (req.method === 'POST' && p === '/api/auth/logout') {
        const session = await resolveSession(req);
        if (session) {
          await auth.signOut(session.accessToken).catch(() => {});
          sessions.delete(session.sid);
        }
        clearSessionCookie(res, isSecureRequest);
        await store.reload();
        return json(res, 200, {
          ok: true,
          authenticated: false,
          state: buildAuthState(null),
        });
      }

      // --- VISUALIZER STATE & DATA ENDPOINTS ---
      if (req.method === 'GET' && p === '/api/state') {
        await store.reload();
        await syncFromSupabase({ force: url.searchParams.get('refresh') === '1' });
        const session = await resolveSession(req);
        return json(res, 200, buildAuthState(session));
      }

      if (req.method === 'POST' && p === '/api/supabase/load') {
        await store.reload();
        const session = await resolveSession(req);
        const report = (await syncFromSupabase({ force: true })) || {
          configured: false,
          error: 'Supabase credentials not configured',
        };
        return json(res, 200, { report, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/domains/sync') {
        await store.reload();
        const session = await resolveSession(req);
        return json(res, 200, { ok: true, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/users/mode') {
        await store.reload();
        const session = await resolveSession(req);
        const body = await readBody(req);
        const targetUserId = session?.userId || body.userId;
        const user = await orchestrator.setUserVisualizationMode(targetUserId, body.mode);
        if (session && user?.authUid) {
          await auth.upsertUserProfile(user, session.accessToken).catch(() => {});
        }
        return json(res, 200, { user, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/users/filters') {
        await store.reload();
        const session = await resolveSession(req);
        const body = await readBody(req);
        const targetUserId = session?.userId || body.userId;
        const user = await orchestrator.saveUserFilterSettings(targetUserId, body.filterSettings || body);
        if (session && user?.authUid) {
          await auth.upsertUserProfile(user, session.accessToken).catch(() => {});
        }
        return json(res, 200, { user, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/users/grid') {
        await store.reload();
        const session = await resolveSession(req);
        const body = await readBody(req);
        const targetUserId = session?.userId || body.userId;
        const user = await orchestrator.saveUserGridLayout(targetUserId, body.gridLayout || body);
        if (session && user?.authUid) {
          await auth.upsertUserProfile(user, session.accessToken).catch(() => {});
        }
        return json(res, 200, { user, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/contents/interact') {
        await store.reload();
        const session = await resolveSession(req);
        const body = await readBody(req);
        const result = await orchestrator.interactWithContent({
          ...body,
          userId: session?.userId || body.userId,
        });
        if (session && result.user?.authUid) {
          await auth.upsertUserProfile(result.user, session.accessToken).catch(() => {});
        }
        return json(res, 200, { result, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/contents/delete') {
        await store.reload();
        const session = await resolveSession(req);
        const body = await readBody(req);
        const removed = await orchestrator.deleteContentItem(body.contentId);
        return json(res, 200, { removed, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/suggest') {
        await store.reload();
        const session = await resolveSession(req);
        const body = await readBody(req);
        const suggestions = await orchestrator.suggest(body);
        return json(res, 200, { suggestions, state: buildAuthState(session) });
      }

      if (req.method === 'POST' && p === '/api/evolve') {
        await store.reload();
        const session = await resolveSession(req);
        const evolution = await orchestrator.evolveBoth({ reason: 'contentus_app_advanced_evolve' });
        return json(res, 200, { evolution, state: buildAuthState(session) });
      }

      if (p.startsWith('/api/')) {
        return json(res, 404, { error: `Unknown API route: ${req.method} ${p}` });
      }

      if (p.startsWith('/uploads/')) {
        const rel = decodeURIComponent(p.slice('/uploads/'.length));
        const full = path.resolve(config.uploadsDir, rel);
        if (!full.startsWith(path.resolve(config.uploadsDir))) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        return await serveFile(res, full);
      }

      const target =
        p === '/' ? '/index.html' :
        (p === '/help' || p === '/help/') ? '/help.html' :
        p;
      const full = path.resolve(UI_DIR, `.${target}`);
      if (!full.startsWith(UI_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      await serveFile(res, full, target);
    } catch (err) {
      json(res, 500, { error: err.message });
    }
  });

  return { server, orchestrator, store, auth, config, startupSync };
}

async function serveFile(res, fullPath, routePath = '') {
  try {
    const data = await fs.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const headers = { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' };
    if (ext === '.html' || ext === '.js' || ext === '.css') {
      headers['Cache-Control'] = 'no-cache, must-revalidate';
    }
    if (routePath === '/sw.js') {
      headers['Service-Worker-Allowed'] = '/';
    }
    res.writeHead(200, headers);
    res.end(data);
  } catch (err) {
    if (err?.code === 'ENOENT' || err?.code === 'EISDIR') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    throw err;
  }
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function setSessionCookie(res, sid, secure = false) {
  const secureFlag = secure ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(sid)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800${secureFlag}`
  );
}

function clearSessionCookie(res, secure = false) {
  const secureFlag = secure ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag}`
  );
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export async function startServer(overrides = {}) {
  const app = await createContentusVisualizerApp(overrides);
  const { server, config, orchestrator, startupSync } = app;

  await new Promise((resolve) => {
    server.listen(config.port, config.host, () => {
      const s = orchestrator.getDashboardState();
      console.log(`\n  contentus_app — Content Visualizer App (starts in SIMPLE mode)`);
      console.log(`  App URL:   http://${config.host}:${config.port}`);
      console.log(`  Auth:      Supabase Auth enabled (Sign Up / Sign In / HttpOnly Sessions)`);
      console.log(`  Models:    ${s.contents.length} contents (8 types) · ${s.domains.length} domains`);
      console.log(`  Supabase:  ${s.supabase.configured ? s.supabase.url : 'local cache'}`);
      if (startupSync) {
        console.log(`  Sync:      pulled ${startupSync.pulledDomains ?? 0} domains, ${startupSync.pulledContents ?? 0} contents${startupSync.error ? ` (warning: ${startupSync.error})` : ''}`);
      }
      console.log('');
      resolve();
    });
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return app;
}

const isMain = process.argv[1] && (
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href ||
  import.meta.url === pathToFileURL(path.resolve(process.argv[1], 'index.js')).href
);
const isPassenger =
  typeof globalThis.PhusionPassenger !== 'undefined' ||
  Boolean(process.env.PASSENGER_APP_ENV || process.env.LSNODE_ROOT);

if (isMain || isPassenger) {
  await startServer();
}
