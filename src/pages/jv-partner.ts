/**
 * JV Partner pitch ("/jvpartner", header link "JV Partner"). The old address /marico redirects here.
 * 1. A PIN screen. The PIN itself is not stored anywhere: content.marico.lock.pinHash holds its SHA-256,
 *    and the typed digits are hashed and compared. Unlocking is remembered until the browser tab is closed.
 *    This keeps casual visitors out; it is not strong security (the page code is public).
 * 2. The deck: one picture per slide (content.marico.deck.slides), with Back / Next, a slide counter,
 *    full screen and a PDF download. → / PageDown (or a clicker) = next, ← / PageUp = back,
 *    F = full screen, Home / End = first / last slide.
 * (The content section is still called "marico" inside the database, so saved admin edits such as the PIN are kept.)
 */
import type { Content } from '../../content/content.schema';
import type { Page } from '../lib/router';
import { h } from '../lib/dom';

const UNLOCK_KEY = 'kjs-jv-unlocked';

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function isUnlocked(hash: string): boolean {
  try {
    return sessionStorage.getItem(UNLOCK_KEY) === hash;
  } catch {
    return false;
  }
}

function lockScreen(content: Content, onUnlock: () => void): HTMLElement {
  const { lock } = content.marico;
  const error = h('p', { class: 'mlock-error', role: 'alert' });
  const boxes = Array.from({ length: lock.pinLength }, (_, i) =>
    h('input', {
      type: 'text',
      inputmode: 'numeric',
      autocomplete: 'off',
      maxlength: 1,
      'aria-label': `Digit ${i + 1}`,
      class: 'mlock-digit',
    }),
  );
  const pin = h('div', { class: 'mlock-pin' }, ...boxes);
  const card = h(
    'div',
    { class: 'mlock-card' },
    h('img', { src: content.site.logoOnLight, alt: content.site.name, class: 'mlock-logo' }),
    h('h1', {}, lock.title),
    h('p', {}, lock.text),
    pin,
    error,
  );

  const check = async () => {
    const code = boxes.map((b) => b.value).join('');
    if (code.length < lock.pinLength) return;
    boxes.forEach((b) => (b.disabled = true));
    if ((await sha256(code)) === lock.pinHash) {
      pin.classList.add('ok');
      try {
        sessionStorage.setItem(UNLOCK_KEY, lock.pinHash);
      } catch {
        /* private mode: unlock for this visit only */
      }
      setTimeout(onUnlock, 300);
      return;
    }
    pin.classList.add('bad');
    card.classList.remove('shake');
    void card.offsetWidth;
    card.classList.add('shake');
    error.textContent = lock.error;
    setTimeout(() => {
      pin.classList.remove('bad');
      boxes.forEach((b) => ((b.disabled = false), (b.value = '')));
      boxes[0].focus();
    }, 500);
  };

  boxes.forEach((box, i) => {
    box.addEventListener('input', () => {
      box.value = box.value.replace(/\D/g, '').slice(-1);
      error.textContent = '';
      if (box.value && i < boxes.length - 1) boxes[i + 1].focus();
      void check();
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && i > 0) boxes[i - 1].focus();
    });
    box.addEventListener('paste', (e) => {
      const digits = (e.clipboardData?.getData('text') ?? '').replace(/\D/g, '').slice(0, boxes.length);
      if (!digits) return;
      e.preventDefault();
      boxes.forEach((b, j) => (b.value = digits[j] ?? ''));
      boxes[Math.min(digits.length, boxes.length - 1)].focus();
      void check();
    });
  });
  requestAnimationFrame(() => boxes[0].focus());
  return h('section', { class: 'mlock' }, card);
}

function deck(content: Content): HTMLElement {
  const { labels: L, deck: D } = content.marico;
  const slides = D.slides;
  if (!slides.length) return h('div', { class: 'jvdeck' }, h('p', { class: 'jvdeck-soon' }, L.comingSoon));

  const img = h('img', { class: 'jvdeck-slide', alt: '', decoding: 'async' }) as HTMLImageElement;
  const stage = h('div', { class: 'jvdeck-stage', role: 'region', 'aria-label': L.stage }, img);

  const btn = (label: string, cls = '') => h('button', { type: 'button', class: `jvdeck-btn ${cls}` }, label);
  const backBtn = btn(L.back);
  const nextBtn = btn(L.next, 'primary');
  const fullBtn = btn(L.fullScreen);
  const now = h('span', { class: 'jvdeck-now', 'aria-live': 'polite' });
  const bar = h('div', { class: 'jvdeck-bar' }, backBtn, nextBtn, now, fullBtn);
  if (D.pdf)
    bar.append(
      h('a', { class: 'jvdeck-btn download', href: D.pdf, download: `${L.fileName}.pdf` }, L.downloadPdf),
    );
  const root = h('div', { class: 'jvdeck' }, stage, bar);

  let cur = 0;
  const show = (i: number) => {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    img.src = slides[cur].image;
    img.alt = slides[cur].alt;
    now.textContent = `${L.slide} ${cur + 1} ${L.of} ${slides.length}`;
    backBtn.disabled = cur === 0;
    nextBtn.disabled = cur === slides.length - 1;
    // Load the next slide early so it appears at once.
    const next = slides[cur + 1];
    if (next) new Image().src = next.image;
  };
  backBtn.addEventListener('click', () => show(cur - 1));
  nextBtn.addEventListener('click', () => show(cur + 1));
  // Click the right half of the slide for next, the left half for back.
  stage.addEventListener('click', (e) => {
    const r = stage.getBoundingClientRect();
    show(e.clientX - r.left > r.width / 2 ? cur + 1 : cur - 1);
  });

  const full = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else stage.requestFullscreen?.().catch(() => {});
  };
  fullBtn.addEventListener('click', full);
  const onFullChange = () => {
    if (!root.isConnected) return cleanup();
    fullBtn.textContent = document.fullscreenElement === stage ? L.exitFullScreen : L.fullScreen;
  };
  document.addEventListener('fullscreenchange', onFullChange);

  // Keys are caught before the site's own handlers (F would otherwise make the whole page full screen).
  const onKey = (e: KeyboardEvent) => {
    if (!root.isConnected) return cleanup();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], dialog'))
      return;
    const k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !target?.closest('button, a'))) show(cur + 1);
    else if (k === 'ArrowLeft' || k === 'PageUp') show(cur - 1);
    else if ((k === 'f' || k === 'F') && !e.repeat) full();
    else if (k === 'Home') show(0);
    else if (k === 'End') show(slides.length - 1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener('keydown', onKey, true);
  const cleanup = () => {
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('fullscreenchange', onFullChange);
  };

  show(0);
  return root;
}

export const jvPartnerPage: Page = (content) => {
  const root = h('div', { class: 'page-jv' });
  const show = () => root.replaceChildren(deck(content));
  if (isUnlocked(content.marico.lock.pinHash)) show();
  else root.append(lockScreen(content, show));
  return root;
};
