// Smooth wheel scrolling plus one ticker that updates only the scenes near the screen.
// Touch, keyboard and the scrollbar keep the browser's own scrolling.
import { clamp, inOut, reduced } from './motion.js';

export const view = { y: 0, vw: window.innerWidth, vh: window.innerHeight, max: 0, speed: 0 };

const scenes = [];
let target = 0;
let gliding = false;   // following the wheel
let jump = null;       // moving to an anchor
let last = 0;
let dirty = true;

// el is the section, measure() caches sizes, update(info) runs while the section is near the screen.
export function addScene(el, { measure, update, margin = .25 }) {
  scenes.push({ el, measure, update, margin, top: 0, bottom: 0 });
  dirty = true;
}
export function refresh() { dirty = true; }

function measureAll() {
  dirty = false;
  view.vw = document.documentElement.clientWidth;
  view.vh = window.innerHeight;
  view.max = Math.max(0, document.documentElement.scrollHeight - view.vh);
  scenes.forEach((scene) => {
    const box = scene.el.getBoundingClientRect();
    scene.top = box.top + window.scrollY;
    scene.bottom = scene.top + box.height;
    scene.height = box.height;
    scene.measure?.(scene);
  });
}

function onWheel(event) {
  if (reduced() || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  if (document.querySelector('dialog[open]') || event.target.closest?.('[data-native-scroll]')) return;
  event.preventDefault();
  const unit = event.deltaMode === 1 ? 36 : event.deltaMode === 2 ? view.vh : 1;
  if (!gliding) { target = window.scrollY; gliding = true; }
  jump = null;
  target = clamp(target + event.deltaY * unit, 0, view.max);
}

export function scrollToY(y, ms) {
  const from = window.scrollY;
  const to = clamp(y, 0, view.max);
  if (reduced()) { window.scrollTo(0, to); return; }
  gliding = false;
  jump = { from, to, start: performance.now(), ms: ms || clamp(700 + Math.abs(to - from) * .12, 800, 2000) };
}

// Scrolls to a section and moves keyboard focus there.
export function goTo(hash, { focus = true } = {}) {
  const el = hash === '#top' ? document.body : document.getElementById(decodeURIComponent(hash.slice(1)));
  if (!el) return false;
  if (dirty) measureAll();
  const offset = Number(getComputedStyle(el).getPropertyValue('--jump')) || 0;
  const y = hash === '#top' ? 0 : el.getBoundingClientRect().top + window.scrollY + offset * view.vh;
  scrollToY(y);
  if (focus && hash !== '#top') {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }
  return true;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(64, now - (last || now)) / 1000;
  last = now;
  if (dirty) measureAll();
  if (jump) {
    const t = clamp((now - jump.start) / jump.ms);
    window.scrollTo(0, jump.from + (jump.to - jump.from) * inOut(t));
    if (t >= 1) jump = null;
  } else if (gliding) {
    const here = window.scrollY;
    const next = here + (target - here) * (1 - Math.exp(-dt * 7.5));
    if (Math.abs(target - here) < .6) { window.scrollTo(0, target); gliding = false; }
    // Browsers round scroll positions, so always move at least one pixel.
    else window.scrollTo(0, Math.abs(next - here) < 1 ? here + Math.sign(target - here) : next);
  }
  const y = window.scrollY;
  view.speed = dt ? (y - view.y) / dt : 0;
  view.y = y;
  const time = now / 1000;
  scenes.forEach((scene) => {
    const edge = view.vh * scene.margin;
    if (scene.bottom + edge < y || scene.top - edge > y + view.vh) return;
    scene.update({ y, dt, time, scene, vh: view.vh, vw: view.vw });
  });
}

export function initScroll() {
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', refresh);
  ['pointerdown', 'touchstart', 'keydown'].forEach((name) => window.addEventListener(name, () => { gliding = false; jump = null; }, { passive: true }));
  // Page height changes when projects load or a question opens.
  if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(document.body);
  document.fonts?.ready.then(refresh);
  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const hash = link.getAttribute('href');
    if (hash.length < 2 || !goTo(hash)) return;
    event.preventDefault();
    history.pushState(null, '', hash === '#top' ? location.pathname + location.search : hash);
  });
  window.addEventListener('popstate', () => { if (location.hash) goTo(location.hash, { focus: false }); });
  requestAnimationFrame(frame);
}
