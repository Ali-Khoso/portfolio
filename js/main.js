// Starts every scene. Each one lives in its own file, so a change in one place stays there.
import { $, $$, initText, onEnter } from './core/motion.js';
import { addScene, goTo, initScroll, view } from './core/scroll.js';
import { loadProjects, titleOf } from './core/data.js';
import { initOpening, playLoader } from './scenes/opening.js';
import { initDesk, initFolders, initPressure, initServices, initStack } from './scenes/middle.js';
import { drawProjects, initFeed, initSheet, initWork } from './scenes/projects.js';
import { initCerts, initClock, initContact, initFaq, initHire, initJourney, initPath, initResearch } from './scenes/closing.js';
import { initOutro } from './scenes/outro.js';

// One broken scene must never take the rest of the page with it.
const safely = (name, start) => { try { return start(); } catch (error) { console.error(`${name} could not start`, error); return null; } };

function initNav() {
  const nav = $('#nav'), menu = $('#navMenu'), links = $('#navLinks');
  const dark = $$('[data-nav="light"]');
  nav.classList.add('wait');
  const close = () => { links.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); };
  menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); links.classList.toggle('open', open); });
  links.addEventListener('click', close);
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  const targets = $$('a', links).map((link) => ({ link, el: $(link.getAttribute('href')) }));
  addScene(document.body, {
    update({ y, vh }) {
      nav.classList.toggle('pill', y > 36);
      const line = nav.offsetTop + nav.offsetHeight / 2;
      nav.classList.toggle('light', dark.some((el) => { const box = el.getBoundingClientRect(); return box.top < line && box.bottom > line; }));
      let current = null;
      targets.forEach((item) => { const box = item.el.getBoundingClientRect(); if (box.top < vh * .5 && box.bottom > vh * .5) current = item; });
      targets.forEach((item) => { if (item === current) item.link.setAttribute('aria-current', 'true'); else item.link.removeAttribute('aria-current'); });
    },
  });
}

function initNotice() {
  const notice = $('#notice');
  let closed = false;
  try { closed = sessionStorage.getItem('portfolio:notice') === 'closed'; } catch { /* storage may be blocked */ }
  if (closed) return;
  notice.classList.add('out'); notice.hidden = false;
  // It greets people at the top of the page and steps aside once they read on.
  let ready = false, shut = false;
  setTimeout(() => { ready = true; }, location.hash ? 800 : 6000);
  addScene(document.body, { update({ y, vw, vh }) { notice.classList.toggle('out', shut || !ready || y > vh * (vw < 700 ? .8 : 1.6)); } });
  $('#noticeClose').addEventListener('click', () => {
    shut = true;
    setTimeout(() => { notice.hidden = true; }, 900);
    try { sessionStorage.setItem('portfolio:notice', 'closed'); } catch { /* fine */ }
  });
}

// On narrow screens the footer's own links open right under the floating icons, so near the end the icons make room.
function initDock() {
  const dock = $('#dock');
  addScene(document.body, { update({ y, vh }) { dock.classList.toggle('out', y > view.max - vh * .8); } });
}

history.scrollRestoration = 'manual';
safely('Text', initText);
safely('Nav', initNav);
const hero = safely('Opening', initOpening);
safely('Dark scene', initPressure);
safely('Desk', initDesk);
safely('Tools', initStack);
safely('Services', initServices);
const folders = safely('Folders', initFolders);
safely('Details window', initSheet);
safely('Projects', initWork);
safely('Career', initPath);
safely('Hire', initHire);
safely('Journey', initJourney);
safely('Research', initResearch);
safely('Certificates', initCerts);
const clock = safely('Clock', initClock);
safely('Questions', initFaq);
safely('Contact', initContact);
safely('Footer', initOutro);
safely('Notice', initNotice);
safely('Contact icons', initDock);
initScroll();

const loader = $('#loader');
if (hero) requestAnimationFrame(() => safely('Loader', () => playLoader(hero)));
else { loader?.remove(); $('#nav').classList.remove('wait'); }

loadProjects((repos) => {
  safely('Project list', () => drawProjects(repos));
  folders?.names(repos.map(titleOf));
  clock?.total(repos.length);
}).then(() => {
  // A link such as /#projects has to wait until the cards have given the page its real height.
  if (location.hash.length > 1) setTimeout(() => goTo(location.hash, { focus: false }), 250);
});
initFeed();
$$('.banner').forEach((el) => onEnter(el, () => el.classList.add('in')));
window.addEventListener('pageshow', (event) => { if (event.persisted) view.y = window.scrollY; });
