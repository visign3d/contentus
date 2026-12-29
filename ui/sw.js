const SHELL_CACHE = 'contentus-app-shell-v18';
const DATA_CACHE = 'contentus-app-data-v2';
const MEDIA_CACHE = 'contentus-app-media-v1';
const MAX_MEDIA_ENTRIES = 80;

const SHELL_ASSETS = [
  '/',
  '/help',
  '/styles.css?v=20261222-hover1',
  '/app.js?v=20261224-lang1',
  '/i18n.js?v=20261224-lang1',
  '/gridMode.js?v=20261222-hover1',
  '/contentImages.js',
  '/gridLoading.js?v=20261219-loading3',
  '/gridLoading.css?v=20261219-loading3',
  '/contentPlayer.js?v=20261219-player8',
  '/contentClipboard.js',
  '/commandSystem.js?v=20261224-lang1',
  '/gamepadController.js?v=20261219-gp3',
  '/contentPlayerModel.js',
  '/contentPlayer.css?v=20261219-player5',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/logo-mark.png',
  '/logo.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => Promise.allSettled(SHELL_ASSETS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const valid = new Set([SHELL_CACHE, DATA_CACHE, MEDIA_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !valid.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'CACHE_IMAGES' && Array.isArray(msg.urls)) {
    event.waitUntil(precacheImages(msg.urls));
  }
});

async function precacheImages(urls) {
  const cache = await caches.open(MEDIA_CACHE);
  const unique = [...new Set(urls.filter((u) => typeof u === 'string' && (/^https?:\/\//i.test(u) || u.startsWith('/'))))].slice(
    0,
    MAX_MEDIA_ENTRIES
  );
  await Promise.allSettled(
    unique.map(async (url) => {
      const existing = await cache.match(url);
      if (existing) return;
      try {
        const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (res.ok) {
          await cache.put(url, res.clone());
          return;
        }
      } catch {
        // Fallback to opaque no-cors response so cross-origin <img> tags render offline
      }
      try {
        const opaqueRes = await fetch(new Request(url, { mode: 'no-cors', credentials: 'omit' }));
        if (opaqueRes && (opaqueRes.ok || opaqueRes.type === 'opaque')) {
          await cache.put(url, opaqueRes.clone());
        }
      } catch {
        // Skip unreachable image
      }
    })
  );
  await trimCache(cache, MAX_MEDIA_ENTRIES);
}

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.slice(0, keys.length - maxEntries);
  await Promise.all(excess.map((req) => cache.delete(req)));
}

function isImageRequest(req, url) {
  if (req.destination === 'image') return true;
  return /\.(png|jpe?g|webp|gif|svg|avif)(\?|$)/i.test(url.pathname) ||
    url.hostname.includes('images.unsplash.com') ||
    url.hostname.includes('ytimg.com');
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const fresh = await fetch(req);
    if (fresh && fresh.ok) {
      cache.put(req, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirstMedia(req) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = (await cache.match(req)) || (await cache.match(req.url));
  if (cached) {
    fetch(req)
      .then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          cache.put(req.url, res.clone()).then(() => trimCache(cache, MAX_MEDIA_ENTRIES)).catch(() => {});
        }
      })
      .catch(() => {});
    return cached;
  }

  try {
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) {
      await cache.put(req.url, res.clone());
      await trimCache(cache, MAX_MEDIA_ENTRIES);
    }
    return res;
  } catch {
    return Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (url.pathname.startsWith('/api/auth/')) return;

  if (isImageRequest(req, url)) {
    event.respondWith(cacheFirstMedia(req));
    return;
  }

  if (url.origin === self.location.origin && url.pathname === '/api/state') {
    event.respondWith(networkFirst(req, DATA_CACHE));
    return;
  }

  if (url.origin === self.location.origin && !url.pathname.startsWith('/api/')) {
    event.respondWith(
      networkFirst(req, SHELL_CACHE).catch(async () => {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match(req)) || (await cache.match('/'));
      })
    );
  }
});
