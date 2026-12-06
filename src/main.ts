import './styles/theme.css';
import { loadContent } from './lib/content';
import { applyPageColour, applyTheme } from './lib/theme';
import { onRoute, redirect, route, startRouter } from './lib/router';
import { afterRoute, initEffects, introScreen } from './lib/effects';
import { header, footer, markCurrent } from './layout';
import { notesPanel } from './widgets/notes';
import { pageArrows } from './widgets/page-arrows';
import { homePage } from './pages/home';
import { aboutPage } from './pages/about';
import { showPage } from './pages/show';
import { unitPage } from './pages/unit';
import { galleryPage } from './pages/gallery';
import { jvPartnerPage } from './pages/jv-partner';
import { notFoundPage } from './pages/not-found';
import { registerOffline } from './lib/offline';

// Register routes here. Fixed paths first; the "/:unitId" catch-alls last.
route('/', homePage);
route('/about', aboutPage);
route('/show', showPage);
route('/gallery', galleryPage);
route('/gallery/:tab', galleryPage);
route('/jvpartner', jvPartnerPage);
// Each unit opens on its main section: Unit 1 on Customers, Unit 2 on About.
redirect('/unit-1', '/unit-1/customers');
redirect('/unit-2', '/unit-2/about');
// Pages that moved or went: Supply Chain is no longer shown (old links open Unit 2); Unit 1's Clients is now Customers;
// Products is now a Gallery tab; the JV Partner page moved to /jvpartner; Promoter Profile was removed.
redirect('/products', '/gallery/products');
redirect('/supply-chain', '/unit-2/about');
redirect('/unit-2/supply-chain', '/unit-2/about');
redirect('/unit-1/clients', '/unit-1/customers');
redirect('/marico', '/jvpartner');
redirect('/promoter-profile', '/');
route('/:unitId', unitPage);
route('/:unitId/:tab', unitPage);

registerOffline();
const content = await loadContent();
applyTheme(content.site);
initEffects();

const app = document.getElementById('app')!;
const main = document.createElement('main');
const siteFooter = footer(content.site);
const notes = notesPanel();
const arrows = pageArrows(content.site);
app.replaceChildren(header(content, notes.api), main, siteFooter, notes.element, arrows.element);

const titles: Record<string, string> = Object.fromEntries([
  ...content.site.nav.map((n) => [n.path, n.label]),
  ['/show', 'Presentation'],
  ['/jvpartner', content.marico.pageTitle],
]);
onRoute((pathname) => {
  afterRoute();
  applyPageColour(pathname);
  markCurrent(pathname);
  arrows.update(pathname);
  // The footer is hidden on the full-screen pages (home and slides), as in the design reference.
  siteFooter.hidden = pathname === '/' || pathname === '/show';
  const sectionPath = '/' + (pathname.split('/')[1] ?? '');
  document.title =
    pathname === '/'
      ? content.site.name
      : `${titles[sectionPath] ?? content.site.name} | ${content.site.name}`;
});

startRouter(main, content, notFoundPage);
// Add ?nointro to the URL to skip the intro while developing.
if (location.pathname === '/' && content.home.intro && !new URLSearchParams(location.search).has('nointro'))
  introScreen();
