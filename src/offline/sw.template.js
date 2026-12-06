/**
 * Offline mode (service worker). Built into dist/sw.js by the offlineMode() plugin in vite.config.ts,
 * which fills in the build version and the list of the page and its code files for this build.
 *
 * - The page and its code are saved when the site first opens, so it opens even with no internet.
 * - Pages: tries the internet first (4 s), else the saved copy.
 * - /api/content: internet first, else the last saved copy. Other /api calls (admin, login) need the internet.
 * - Pictures, PDFs and fonts: shown from the saved copy at once, and refreshed in the background.
 * - Videos: played from the saved copy only after "Run Offline" saved them whole (src/lib/offline.ts).
 *
 * Cache names are shared with src/lib/offline.ts: keep them in step.
 */
const VERSION = __VERSION__;
const SHELL_FILES = __SHELL__;
const SHELL = 'kjs-shell-' + VERSION;
const MEDIA = 'kjs-media';
const RUNTIME = 'kjs-runtime';
const NETWORK_WAIT_MS = 4000;
// Some servers add "Vary: Origin"; a saved file is the same file whoever asks for it.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kjs-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** The internet, but give up after NETWORK_WAIT_MS so a dead connection does not hang the page. */
function fromNetwork(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), NETWORK_WAIT_MS);
    fetch(request).then(
      (res) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function networkFirst(request, cacheName, fallbackKey) {
  try {
    const res = await fromNetwork(request);
    if (res.ok && cacheName) (await caches.open(cacheName)).put(fallbackKey || request, res.clone());
    return res;
  } catch (err) {
    const saved = await caches.match(fallbackKey || request, MATCH);
    if (saved) return saved;
    throw err;
  }
}

async function cacheFirst(request, cacheName) {
  const saved = await caches.match(request, MATCH);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') (await caches.open(cacheName)).put(request, res.clone());
  return res;
}

/** Saved copy at once if there is one, and fetch a fresh copy for next time. */
async function staleWhileRevalidate(request, cacheName, event) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request, MATCH);
  const fresh = fetch(request).then((res) => {
    if (res.ok || res.type === 'opaque') return cache.put(request, res.clone()).then(() => res);
    return res;
  });
  if (saved) {
    event.waitUntil(fresh.catch(() => {}));
    return saved;
  }
  return fresh;
}

/** Videos ask for byte ranges; answer them from the whole saved file. */
async function savedVideo(request) {
  const saved = await caches.match(request.url, MATCH);
  if (!saved) return fetch(request);
  const range = request.headers.get('range');
  if (!range) return saved;
  const blob = await saved.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start = m && m[1] ? Number(m[1]) : 0;
  let end = m && m[2] ? Number(m[2]) : blob.size - 1;
  if (m && !m[1] && m[2]) {
    start = Math.max(0, blob.size - Number(m[2]));
    end = blob.size - 1;
  }
  end = Math.min(end, blob.size - 1);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': saved.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    const path = url.pathname;
    if (path.startsWith('/admin') || path === '/sw.js') return;
    if (request.mode === 'navigate') {
      if (path.startsWith('/api/') || path.startsWith('/pitches/')) return;
      event.respondWith(networkFirst(request, null).catch(() => caches.match('/index.html', MATCH)));
      return;
    }
    if (path === '/api/content') return event.respondWith(networkFirst(request, RUNTIME));
    if (path.startsWith('/api/')) return;
    if (path.startsWith('/assets/')) return event.respondWith(cacheFirst(request, SHELL));
    if (/\.(mp4|webm)$/i.test(path)) return event.respondWith(savedVideo(request));
    if (path.startsWith('/media/') || path.startsWith('/favicon'))
      return event.respondWith(staleWhileRevalidate(request, MEDIA, event));
    return;
  }

  // Google Fonts and pictures uploaded through the admin page (Vercel Blob).
  if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|[a-z0-9-]+\.public\.blob\.vercel-storage\.com)$/.test(url.hostname)) {
    if (/\.(mp4|webm)$/i.test(url.pathname)) return event.respondWith(savedVideo(request));
    event.respondWith(staleWhileRevalidate(request, url.hostname.includes('blob') ? MEDIA : RUNTIME, event));
  }
});
