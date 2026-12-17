/**
 * KJS India ("/about", header link "KJS India"): the company story.
 * A light left side and a dark right side, split by one smooth curved line. Sections zig-zag across it:
 * the first has its circle on the left and its text on the dark side, the next the other way round, and so on.
 * Each circle is a photo, or the client logos (site.partners) turning around a hub.
 * Circles are 400 px, but never reach the curve: when the window is narrower they shrink to fit.
 * Hover a section: the text grows a little, the short lines light up and the circle grows slightly.
 * Optional full-screen welcome photo on arrival: see src/widgets/welcome-photo.ts.
 * Everything (words, photos, colours, fonts) comes from content.about.
 */
import type { About, Content } from '../../content/content.schema';
import type { Page } from '../lib/router';
import { h, routeLink } from '../lib/dom';
import { ABOUT_FONT_WEIGHTS, googleFontsHref } from '../lib/theme';
import { welcomePhoto } from '../widgets/welcome-photo';

const MAX = 400; // circle size when there is room (px)
const MIN = 180;
const GAP = 28; // space kept between a circle and the curve (px)
const HOVER = 1.03; // circles grow this much on hover

let fontsLoaded = '';
function loadFonts(families: string[]): void {
  const key = families.join('|');
  if (!families.length || fontsLoaded === key) return;
  fontsLoaded = key;
  document.head.append(h('link', { rel: 'stylesheet', href: googleFontsHref(families, ABOUT_FONT_WEIGHTS) }));
}

function circle(section: About['sections'][number], content: Content): HTMLElement {
  const m = section.media;
  if (m.kind === 'photo')
    return h(
      'div',
      { class: 'ab-circle' },
      h('img', {
        class: 'ab-photo',
        src: m.image,
        alt: m.alt,
        loading: 'lazy',
        style: m.focus ? `object-position:${m.focus}` : undefined,
      }),
    );
  const partners = content.site.partners;
  const orbit = h('div', { class: 'ab-orbit' });
  partners.forEach((p, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / partners.length;
    orbit.append(
      h(
        'div',
        { class: 'ab-logo', style: `left:${50 + 36 * Math.cos(a)}%;top:${50 + 36 * Math.sin(a)}%` },
        h('img', { src: p.logo, alt: p.name, loading: 'lazy' }),
      ),
    );
  });
  return h(
    'div',
    { class: 'ab-circle ab-clients' },
    h('div', { class: 'ab-hub' }, h('div', {}, h('img', { src: content.site.icon, alt: '' }), m.hubLabel)),
    orbit,
  );
}

function row(section: About['sections'][number], index: number, content: Content): HTMLElement {
  const photoLeft = index % 2 === 0; // text then sits on the dark side
  const text = h(
    'div',
    { class: 'ab-text' },
    h('p', { class: 'ab-label' }, h('i'), h('span', {}, section.label)),
    h('h2', {}, section.title),
    h('ul', { class: 'ab-body ab-points' }, ...section.points.map((t) => h('li', {}, t))),
    section.stat
      ? h('div', { class: 'ab-stat' }, h('strong', {}, section.stat.value), h('span', {}, section.stat.label))
      : null,
    section.link
      ? (() => {
          const a = routeLink(section.link.path, '', 'ab-link');
          a.append(h('i'), h('span', {}, `${section.link.label} →`));
          return a;
        })()
      : null,
  );
  const pic = h('div', { class: 'ab-pic' }, circle(section, content));
  return h(
    'article',
    { class: `ab-row ${photoLeft ? 'on-dark' : 'on-light'}` },
    ...(photoLeft ? [pic, text] : [text, pic]),
  );
}

export const aboutPage: Page = (content) => {
  const a = content.about;
  loadFonts(a.fonts.googleFonts);

  const fill = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  fill.setAttribute('fill', a.colours.right);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', a.colours.accent);
  line.setAttribute('stroke-width', '3');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ab-split');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(fill, line);

  const rows = a.sections.map((s, i) => row(s, i, content));
  const story = h('section', { class: 'ab-story' }, svg as unknown as HTMLElement, ...rows);

  const root = h(
    'div',
    {
      class: 'page-about',
      style: `--ab-left:${a.colours.left};--ab-right:${a.colours.right};--ab-accent:${a.colours.accent};--ab-head:${a.fonts.heading};--ab-font:${a.fonts.body}`,
    },
    h(
      'header',
      { class: 'ab-intro' },
      h('p', { class: 'ab-eyebrow' }, a.eyebrow),
      h('h1', {}, a.title),
      h('p', {}, a.intro),
    ),
    story,
  );

  /* Draw the curve through the middle of each section (bowing away from its circle),
     and size each circle so it never reaches the curve. */
  const stacked = matchMedia('(max-width: 760px)');
  const layout = () => {
    if (!root.isConnected) return;
    const W = story.clientWidth;
    const H = story.clientHeight;
    const mid = W / 2;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (stacked.matches) {
      rows.forEach((r) => r.style.removeProperty('--d'));
      return;
    }
    const box = story.getBoundingClientRect();
    const pts: [number, number][] = [[mid, 0]];
    rows.forEach((r, i) => {
      const apex = i % 2 === 0 ? W * 0.44 : W * 0.56;
      pts.push([apex, r.offsetTop + r.offsetHeight / 2]);
      const pic = r.querySelector<HTMLElement>('.ab-pic')!.getBoundingClientRect();
      const centre = pic.left - box.left + pic.width / 2;
      const size = Math.max(MIN, Math.min(MAX, (2 * (Math.abs(apex - centre) - GAP)) / HOVER, pic.width));
      r.style.setProperty('--d', `${Math.floor(size)}px`);
    });
    pts.push([mid, H]);
    // One smooth curve through the points (Catmull-Rom written as Bézier curves): no corners between sections.
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] ?? p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    line.setAttribute('d', d);
    fill.setAttribute('d', `${d} L${W} ${H} L${W} 0 Z`);
  };
  const sizer = new ResizeObserver(() => {
    if (!root.isConnected && story.clientWidth === 0) return sizer.disconnect();
    layout();
  });
  sizer.observe(story);
  if (a.welcome) welcomePhoto(a.welcome, a.colours, root);
  return root;
};
