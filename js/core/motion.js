// Small helpers shared by every scene: maths, easing, tweens and masked text.
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

export const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (v, from, to) => clamp((v - from) / (to - from));
export const mod = (n, m) => ((n % m) + m) % m;

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => calm.matches;
export const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// Same curve maths as CSS cubic-bezier().
export function bezier(x1, y1, x2, y2) {
  const at = (t, a, b) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  const slope = (t, a, b) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-4) break;
      t = clamp(t - (at(t, x1, x2) - x) / d);
    }
    return at(t, y1, y2);
  };
}
export const inOut = bezier(.84, 0, .16, 1);
export const out = bezier(.16, 1, .3, 1);
export const soft = bezier(.45, 0, .2, 1);
export const back = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);

// tween(700, v => …) runs from 0 to 1 and returns a stop function.
export function tween(ms, step, { ease = inOut, delay = 0, done } = {}) {
  if (reduced()) { step(1); done?.(); return () => {}; }
  let raf = 0;
  const start = performance.now() + delay;
  const run = (now) => {
    const t = clamp((now - start) / ms);
    if (now >= start) step(ease(t), t);
    if (t < 1) raf = requestAnimationFrame(run);
    else done?.();
  };
  raf = requestAnimationFrame(run);
  return () => cancelAnimationFrame(raf);
}

// Canvas that always matches its CSS size and the screen's pixel density.
export function fitCanvas(canvas, maxRatio = 2) {
  const ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const w = Math.max(1, Math.round(width * ratio));
  const h = Math.max(1, Math.round(height * ratio));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return { width, height, ratio };
}

// ---------- masked text ----------
// Wraps words (or letters) so they can rise out of a mask. Screen readers get the plain text.
export function split(el) {
  if (el.classList.contains('ready')) return;
  const letters = el.dataset.split === 'chars';
  const plain = el.textContent.replace(/\s+/g, ' ').trim();
  let index = 0;
  const walk = (node, parent) => {
    if (node.nodeType === Node.TEXT_NODE) {
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { parent.append(' '); return; }
        const word = document.createElement('span');
        word.className = 'w';
        (letters ? Array.from(part) : [part]).forEach((bit) => {
          const inner = document.createElement('span');
          inner.style.setProperty('--i', index++);
          inner.textContent = bit;
          word.append(inner);
        });
        parent.append(word);
      });
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const copy = node.cloneNode(false);
      node.childNodes.forEach((child) => walk(child, copy));
      parent.append(copy);
    }
  };
  const holder = document.createElement('span');
  Array.from(el.childNodes).forEach((node) => walk(node, holder));
  if (letters && !el.closest('[aria-hidden="true"]')) {
    holder.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'sr-only';
    label.textContent = plain;
    el.replaceChildren(label, holder);
  } else {
    el.replaceChildren(holder);
  }
  // Long lines use a shorter step so the wave never drags.
  el.style.setProperty('--step', `${clamp(620 / Math.max(index, 1), 12, 44)}ms`);
  el.classList.add('ready');
}

let seen = null;
// Calls enter(el) once, the first time the element is on screen.
export function onEnter(el, enter, margin = '0px 0px -12% 0px') {
  if (!('IntersectionObserver' in window)) { enter(el); return; }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      enter(el);
    });
  }, { rootMargin: margin });
  observer.observe(el);
}
// Toggles a class while the element is on screen, so loops stop when nobody can see them.
export function whileVisible(el, name = 'live', margin = '0px') {
  if (!('IntersectionObserver' in window)) { el.classList.add(name); return; }
  new IntersectionObserver((entries) => {
    entries.forEach((entry) => entry.target.classList.toggle(name, entry.isIntersecting));
  }, { rootMargin: margin }).observe(el);
}

export function initText() {
  const items = $$('[data-split]');
  items.forEach(split);
  if (!('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('in')); return; }
  seen = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      seen.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  // [data-hold] text waits for the loader; the hero releases it.
  items.filter((el) => !('hold' in el.dataset)).forEach((el) => seen.observe(el));
}

// Counts up to the number already in the element.
export function countUp(el, ms = 1600) {
  const target = Number(el.textContent.replace(/\D/g, ''));
  if (!target || reduced()) return;
  tween(ms, (v) => { el.textContent = String(Math.round(target * v)); }, { ease: out, done: () => { el.textContent = el.dataset.final || String(target); } });
}
