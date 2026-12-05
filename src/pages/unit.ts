/**
 * Unit pages ("/unit-1", "/unit-1/products", ...).
 * A big photo with buttons popping up over it. Each button opens one section below the photo.
 * Which buttons appear (and their order) comes from unit.tabs in content.json.
 */
import type { Page } from '../lib/router';
import type { Certification, Content, Unit, UnitTabId } from '../../content/content.schema';
import { icon } from '../lib/icons';
import { h } from '../lib/dom';
import { byOrder, cards, groupBy, productTile, stats, tile, partnerLogo } from '../components';
import { notFoundPage } from './not-found';
import { supplyChainSection } from './supply-chain';

type Tab = Unit['tabs'][number];
type Section = (unit: Unit, content: Content, tab: Tab) => HTMLElement[];

const empty = (text: string) => [h('p', { class: 'empty' }, text)];

/**
 * A titled grid that shows one row, with a button that opens the rest.
 * The row length follows the grid's column count, so it stays one row at any screen width.
 */
function foldedGrid(title: string, tiles: HTMLElement[], showAll: string, showLess: string): HTMLElement[] {
  const grid = h('div', { class: 'tile-grid' }, ...tiles);
  const toggle = h('button', { type: 'button', class: 'secondary show-all', 'aria-expanded': 'false' });
  let open = false;
  const layout = () => {
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    // A class, not `hidden`, so the PDF (print) still shows every tile.
    tiles.forEach((t, i) => t.classList.toggle('folded', !open && i >= cols));
    toggle.hidden = tiles.length <= cols;
    toggle.textContent = open ? showLess : `${showAll} (${tiles.length})`;
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => {
    open = !open;
    layout();
    if (!open) grid.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  new ResizeObserver(layout).observe(grid);
  layout();
  return [
    h('h3', { class: 'group-title' }, title, h('span', {}, String(tiles.length))),
    grid,
    h('div', { class: 'actions show-all-row' }, toggle),
  ];
}

/** A group heading and its tiles: folded to one row when the tab has show-all labels, otherwise all shown. */
function group(title: string, tiles: HTMLElement[], tab: Tab): HTMLElement[] {
  if (tab.showAllLabel && tab.showLessLabel)
    return foldedGrid(title, tiles, tab.showAllLabel, tab.showLessLabel);
  return [
    h('h3', { class: 'group-title' }, title, h('span', {}, String(tiles.length))),
    h('div', { class: 'tile-grid' }, ...tiles),
  ];
}

/** unit.productPacks: client packs at the top of the Products section, one row, then "Show all". */
function packShowcase(pp: NonNullable<Unit['productPacks']>, content: Content): HTMLElement[] {
  const byId = new Map(content.clientPacks.map((p) => [p.id, p]));
  const tiles = pp.packs.map((id) => byId.get(id)!).map((p) => tile(p.image, p.name));
  return foldedGrid(pp.title, tiles, pp.showAllLabel, pp.showLessLabel);
}

/** One renderer per tab id. To add a new kind of section, add its id to unitTabIds in the schema and a renderer here. */
const sections: Record<UnitTabId, Section> = {
  products: (unit, content, tab) => {
    const { products } = content;
    const list = products.filter((p) => p.unit === unit.id).sort(byOrder);
    const showcase = unit.productPacks ? packShowcase(unit.productPacks, content) : [];
    if (!list.length) return showcase.length ? showcase : empty('No products added yet.');
    return showcase.concat(
      groupBy(list, (p) => p.group).flatMap(([name, items]) =>
        group(
          name,
          items.map((p) => productTile(p, content)),
          tab,
        ),
      ),
    );
  },
  customers: (unit, { clientPacks, site }, tab) => {
    const list = clientPacks.filter((p) => p.unit === unit.id).sort(byOrder);
    if (!list.length) return empty('No customers added yet.');
    return [
      h('div', { class: 'logos compact' }, ...site.partners.map(partnerLogo)),
      ...groupBy(list, (p) => p.brand).flatMap(([brand, items]) =>
        group(
          brand,
          items.map((p) => tile(p.image, p.name)),
          tab,
        ),
      ),
    ];
  },
  about: (unit) => [
    h('p', { class: 'lead' }, unit.summary),
    stats(unit.stats),
    cards(unit.highlights),
    unit.mapUrl
      ? h(
          'div',
          { class: 'actions' },
          h(
            'a',
            { class: 'secondary', href: unit.mapUrl, target: '_blank', rel: 'noopener noreferrer' },
            `Find ${unit.title} on Google Maps`,
          ),
        )
      : h('span'),
  ],
  machinery: (unit, { machinery }) => {
    const list = machinery.filter((m) => m.unit === unit.id).sort(byOrder);
    if (!list.length) return empty('No machinery added yet.');
    return [h('div', { class: 'tile-grid wide' }, ...list.map((m) => tile(m.image, m.name, m.description)))];
  },
  'supply-chain': (_unit, content) => [supplyChainSection(content)],
  certifications: (unit, { certifications }) => {
    const list = certifications.filter((c) => c.units.includes(unit.id)).sort(byOrder);
    if (!list.length) return empty('No certifications added yet.');
    return [h('div', { class: 'cert-grid' }, ...list.map(certCard))];
  },
};

function certCard(c: Certification): HTMLElement {
  return h(
    'article',
    { class: 'cert-card' },
    c.image
      ? h('img', { src: c.image, alt: c.name, class: 'cert-image', loading: 'lazy' })
      : h('div', { class: 'cert-image cert-placeholder', 'aria-hidden': 'true' }, icon('award')),
    h(
      'div',
      { class: 'cert-text' },
      h('h3', {}, c.name),
      h('p', { class: 'cert-issuer' }, c.issuer),
      h('p', {}, c.description),
      c.validUntil ? h('p', { class: 'cert-valid' }, `Valid until ${c.validUntil}`) : null,
    ),
  );
}

/** One section of a unit, below the photo. Also used to build the full-profile PDF. */
export function unitPanel(unit: Unit, tab: Tab, content: Content): HTMLElement {
  return h(
    'section',
    { class: 'unit-panel', id: 'unit-panel' },
    h(
      'div',
      { class: 'wrap' },
      // Supply Chain brings its own heading (content.supplyChain.title).
      tab.id === 'supply-chain' ? null : h('h2', {}, tab.label),
      ...sections[tab.id](unit, content, tab),
    ),
  );
}

/** unit.video: a silent loop over the big photo (skipped when the viewer prefers less motion). */
function backgroundVideo(src: string): HTMLVideoElement | null {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const video = h('video', {
    class: 'unit-photo unit-video',
    playsinline: true,
    loop: true,
    'aria-hidden': 'true',
  });
  // Browsers only autoplay muted video, and they check the property, not the attribute.
  video.muted = true;
  video.autoplay = true;
  video.src = src;
  return video;
}

type FullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

/**
 * The background video, plus (when unit.videoFullscreenLabel is set) a button at the bottom right that plays it
 * full screen. The button stays faint and slightly blurred, and sharpens as the pointer comes near it.
 */
function addVideo(stage: HTMLElement, src: string, label: string | undefined): void {
  let video = backgroundVideo(src) as FullscreenVideo | null;
  if (video) stage.prepend(video);
  stage.prepend(stage.querySelector('img.unit-photo')!); // the photo stays underneath the video
  if (!label) return;

  const button = h('button', {
    type: 'button',
    class: 'video-fullscreen',
    'aria-label': label,
    title: label,
  });
  button.append(icon('maximize')); // icon only; the label is read out and shown as a tooltip

  button.addEventListener('click', () => {
    if (!video) {
      // Reduced-motion viewers have no background video; make one only when they ask for it.
      video = h('video', {
        class: 'unit-photo unit-video',
        playsinline: true,
        loop: true,
      }) as FullscreenVideo;
      video.muted = true;
      video.src = src;
      stage.insertBefore(video, stage.querySelector('img.unit-photo')!.nextSibling);
    }
    video.controls = true;
    void video.play().catch(() => {});
    if (video.requestFullscreen) video.requestFullscreen().catch(() => (video!.controls = false));
    else video.webkitEnterFullscreen?.(); // iPhone Safari
  });
  document.addEventListener('fullscreenchange', () => {
    if (video && document.fullscreenElement !== video) video.controls = false;
  });

  // 0 = far away, 1 = on the button. Drives opacity and blur in the CSS (--near).
  stage.addEventListener('pointermove', (e) => {
    const r = button.getBoundingClientRect();
    const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
    const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
    const near = 1 - Math.min(Math.hypot(dx, dy) / 320, 1);
    button.style.setProperty('--near', near.toFixed(2));
  });
  stage.addEventListener('pointerleave', () => button.style.setProperty('--near', '0'));

  // Phones: the button stays hidden (it would sit on the page buttons) until the video itself is tapped,
  // then shows at the top right for a few seconds.
  const phone = window.matchMedia('(max-width: 760px)');
  let hideTimer = 0;
  const hide = () => {
    window.clearTimeout(hideTimer);
    button.classList.remove('shown');
  };
  stage.addEventListener('click', (e) => {
    if (!phone.matches || (e.target as Element).closest('a, button')) return;
    button.classList.add('shown');
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hide, 4000);
  });
  button.addEventListener('click', hide);
  window.addEventListener('scroll', hide, { passive: true });
  document.addEventListener('click', (e) => {
    if (!stage.contains(e.target as Node)) hide();
  });
  stage.append(button);
}

export const unitPage: Page = (content, params) => {
  const unit = content.units.find((u) => u.id === params.unitId);
  if (!unit) return notFoundPage(content, params);
  // A tab with a url opens that site instead, so it never shows a section here.
  const active = unit.tabs.find((t) => t.id === params.tab && !t.url);
  if (params.tab && !active) return notFoundPage(content, params);

  const tabs = h(
    'nav',
    { class: 'unit-tabs', 'aria-label': `${unit.title} sections` },
    ...unit.tabs.map((t, i) => {
      const link = h(
        'a',
        {
          ...(t.url
            ? { href: t.url, target: '_blank', rel: 'noopener noreferrer' }
            : { href: `/${unit.id}/${t.id}`, 'data-route': true }),
          class: 'unit-tab',
          'aria-current': t.id === active?.id ? 'page' : undefined,
        },
        t.label,
      );
      link.style.setProperty('--i', String(i));
      return link;
    }),
  );

  const stage = h(
    'section',
    { class: `unit-stage${active ? ' has-tab' : ''}` },
    h('img', { src: unit.photo, alt: `${unit.title} building`, class: 'unit-photo' }),
    unit.photoCaption ? h('span', { class: 'photo-caption' }, unit.photoCaption) : null,
    h('div', { class: 'unit-heading' }, h('h1', {}, unit.title), h('p', {}, unit.subtitle)),
    tabs,
  );
  if (unit.video) addVideo(stage, unit.video, unit.videoFullscreenLabel);

  const panel = active ? unitPanel(unit, active, content) : null;

  return h('div', { class: 'page-unit' }, stage, panel);
};
