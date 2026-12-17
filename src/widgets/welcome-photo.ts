/**
 * KJS India page ("/about"): a full-screen welcome photo (content.about.welcome).
 * - It opens out from the centre of the screen and comes into focus, then stays for `seconds`.
 * - Then (or sooner, on any key or a tap) it shrinks into a round down-arrow button at the top right,
 *   which slides in from the right edge. Clicking the arrow grows the photo back to full screen.
 * - Scrolling down fades the photo. The arrow only shows near the top of the page: it slides away as
 *   the visitor scrolls down and comes back when they return to the top.
 * On a phone held upright or a very wide screen the whole photo shows on a blurred copy of itself;
 * on ordinary landscape screens (laptops, TVs) it fills the screen edge to edge.
 * The photo and the arrow sit on <body> (above the header) and are removed when the page is left.
 */
import type { About } from '../../content/content.schema';
import { h } from '../lib/dom';

type Welcome = NonNullable<About['welcome']>;

const REVEAL_MS = 1300; // the opening animation; the countdown starts after it
const ARROW_DELAY_MS = 500; // the arrow slides in once the photo has nearly shrunk away
const ARROW_HIDE_AFTER_PX = 150; // the arrow slides away once the page is scrolled this far down

export function welcomePhoto(w: Welcome, colours: About['colours'], page: HTMLElement): void {
  const vars = `--ab-accent:${colours.accent};--ab-right:${colours.right}`;
  const bar = h('span', { class: 'abw-bar' });
  const card = h(
    'figure',
    { class: 'abw', style: vars, 'aria-label': w.alt },
    h('img', { class: 'abw-bg', src: w.image, alt: '' }),
    h('img', { class: 'abw-main', src: w.image, alt: w.alt }),
    bar,
  );
  card.style.setProperty('--abw-seconds', `${w.seconds}s`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M6 9l6 6 6-6');
  svg.append(path);
  const arrow = h(
    'button',
    { type: 'button', class: 'abw-arrow', style: vars, 'aria-label': w.showAgainLabel },
    h('span', { class: 'abw-tip', 'aria-hidden': 'true' }, w.showAgainLabel),
  );
  arrow.append(svg);

  let state: 'open' | 'tucked' = 'open';
  let timer = 0;
  let returning = false;

  const setHeaderGap = () => {
    const header = document.querySelector<HTMLElement>('.topbar');
    arrow.style.setProperty('--abw-top', `${(header?.offsetHeight ?? 0) + 14}px`);
  };

  // Where the photo must move to, to shrink onto the arrow's resting spot (not its slid-out one).
  const toArrow = () => {
    const c = card.getBoundingClientRect();
    const a = arrow.getBoundingClientRect();
    const shift = parseFloat(getComputedStyle(arrow).translate) || 0;
    const ax = a.left - shift + a.width / 2;
    const ay = a.top + a.height / 2;
    return `translate(${ax - (c.left + c.width / 2)}px,${ay - (c.top + c.height / 2)}px) scale(${a.width / c.width})`;
  };

  const tuck = () => {
    if (state !== 'open') return;
    state = 'tucked';
    clearTimeout(timer);
    bar.classList.remove('run');
    card.style.transform = toArrow();
    card.classList.add('tucked');
    timer = window.setTimeout(showArrowIfAtTop, ARROW_DELAY_MS);
  };

  const nearTop = () => scrollY < ARROW_HIDE_AFTER_PX;
  const showArrowIfAtTop = () => arrow.classList.toggle('show', state === 'tucked' && nearTop());

  // Scrolling down fades the photo (scrolling back up brings it back); the arrow hides while scrolled down.
  const onScroll = () => {
    if (returning) return;
    if (state === 'tucked') return showArrowIfAtTop();
    const o = Math.max(0, 1 - scrollY / Math.min(innerHeight * 0.4, 400)); // gone within 400px, even on a short 4K page
    card.style.opacity = String(o);
    const gone = o < 0.05;
    card.classList.toggle('faded', gone);
    if (gone) {
      clearTimeout(timer);
      bar.classList.remove('run');
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (!e.repeat) tuck();
  };

  arrow.addEventListener('click', () => {
    // The photo grows back out of the arrow to full screen, at the top of the page.
    clearTimeout(timer);
    returning = true;
    window.setTimeout(() => (returning = false), 1000);
    scrollTo({ top: 0, behavior: 'smooth' });
    card.classList.remove('enter');
    card.style.transition = 'none';
    card.style.opacity = '1';
    card.style.transform = toArrow();
    card.classList.remove('tucked', 'faded');
    arrow.classList.remove('show');
    void card.offsetWidth;
    card.style.transition = '';
    card.style.transform = '';
    state = 'open';
  });
  card.addEventListener('click', tuck); // phones and touch screens have no keyboard

  const cleanup = () => {
    clearTimeout(timer);
    removeEventListener('scroll', onScroll);
    removeEventListener('keydown', onKey);
    removeEventListener('resize', setHeaderGap);
    card.remove();
    arrow.remove();
  };

  // The page is put on screen right after it is built: start then, and stop when it is replaced.
  queueMicrotask(() => {
    const host = page.parentElement;
    if (!page.isConnected || !host) return;
    document.body.append(card, arrow);
    setHeaderGap();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('keydown', onKey);
    addEventListener('resize', setHeaderGap);
    const watch = new MutationObserver(() => {
      if (page.isConnected) return;
      watch.disconnect();
      cleanup();
    });
    watch.observe(host, { childList: true });
    card.classList.add('enter');
    bar.classList.add('run');
    timer = window.setTimeout(tuck, w.seconds * 1000 + REVEAL_MS);
  });
}
