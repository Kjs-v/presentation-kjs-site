/**
 * Offline mode, page side. The service worker (src/offline/sw.template.js → /sw.js) does the serving;
 * this file registers it and runs "Run Offline" from the Download menu.
 *
 * Run Offline saves, on this device: the content, every picture, PDF and video the content names, and the fonts.
 * After that the site opens and plays everything with no internet. The JV Partner code is checked in the browser
 * (a hash in the content), so it works offline too. Admin and login still need the internet.
 */
import type { Content } from '../../content/content.schema';
import { ABOUT_FONT_WEIGHTS, SITE_FONT_WEIGHTS, googleFontsHref } from './theme';

// Shared with the service worker: keep in step with src/offline/sw.template.js.
const MEDIA = 'kjs-media';
const RUNTIME = 'kjs-runtime';
const PARALLEL = 4;

export function offlineSupported(): boolean {
  return 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext;
}

/** Called once at start-up. Only in the built site: during `npm run dev` it would serve stale code. */
export function registerOffline(): void {
  if (!import.meta.env.PROD || !offlineSupported()) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* offline mode is a bonus: the site works the same without it */
    });
  });
}

/** Every picture, video and PDF the content names (site files and admin uploads). */
function mediaUrls(content: Content): string[] {
  const found = new Set<string>();
  const MEDIA_PATH =
    /^(\/media\/|https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/).+\.(jpe?g|png|webp|svg|gif|mp4|webm|pdf)$/i;
  const walk = (value: unknown): void => {
    if (typeof value === 'string') {
      if (MEDIA_PATH.test(value)) found.add(value);
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(content);
  // Videos last, so pictures are ready first if the saving is cut short.
  return [...found].sort((a, b) => Number(/\.(mp4|webm)$/i.test(a)) - Number(/\.(mp4|webm)$/i.test(b)));
}

async function saveFonts(content: Content): Promise<boolean> {
  const sheets = [
    content.site.theme.googleFonts.length ? googleFontsHref(content.site.theme.googleFonts, SITE_FONT_WEIGHTS) : '',
    content.about.fonts.googleFonts.length ? googleFontsHref(content.about.fonts.googleFonts, ABOUT_FONT_WEIGHTS) : '',
  ].filter(Boolean);
  const cache = await caches.open(RUNTIME);
  let ok = true;
  for (const sheet of sheets) {
    try {
      const res = await fetch(sheet, { mode: 'cors' });
      if (!res.ok) throw new Error(String(res.status));
      const css = await res.clone().text();
      await cache.put(sheet, res);
      const files = [...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]);
      await Promise.all(
        files.map(async (f) => {
          if (await cache.match(f)) return;
          const font = await fetch(f, { mode: 'cors' });
          if (font.ok) await cache.put(f, font);
        }),
      );
    } catch {
      ok = false;
    }
  }
  return ok;
}

async function saveOne(cache: Cache, url: string): Promise<boolean> {
  try {
    if (await cache.match(url, { ignoreVary: true })) return true;
    const sameSite = url.startsWith('/');
    const res = await fetch(url, { cache: 'reload', mode: sameSite ? 'same-origin' : 'cors' });
    if (!res.ok) return false;
    await cache.put(url, res);
    return true;
  } catch {
    return false;
  }
}

/**
 * Saves the whole site on this device. `progress(done, total)` is called as files finish.
 * Returns how many files could not be saved (0 means fully ready).
 */
export async function runOffline(content: Content, progress: (done: number, total: number) => void): Promise<number> {
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  void reg; // the page and its code are saved by the service worker when it installs
  // Ask the browser not to clear the saved copy when the device runs low on space.
  await navigator.storage?.persist?.().catch(() => false);

  const runtime = await caches.open(RUNTIME);
  const api = await fetch('/api/content', { cache: 'reload' }).catch(() => null);
  if (api?.ok) await runtime.put('/api/content', api);

  const urls = mediaUrls(content);
  const total = urls.length + 1; // + fonts
  let done = 0;
  let failed = 0;
  progress(done, total);
  if (!(await saveFonts(content))) failed++;
  progress(++done, total);

  const cache = await caches.open(MEDIA);
  const queue = [...urls];
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      if (!(await saveOne(cache, url))) failed++;
      progress(++done, total);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return failed;
}
