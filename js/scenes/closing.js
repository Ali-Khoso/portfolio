// Career slider, hire toggle, journey wheel, research, certificates, clock, questions and contact form.
import { $, $$, clamp, lerp, seg, mod, soft, tween, fitCanvas, onEnter, reduced } from '../core/motion.js';
import { addScene, refresh, view } from '../core/scroll.js';
import { COLOR, TILE } from '../core/shapes.js';

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

// ---------- career slider ----------
export function initPath() {
  const viewport = $('#pathView'), roles = $$('.role'), count = $('#pathCount');
  const total = roles.length;
  let index = 0, at = 0, pitch = 0, stop = null;
  const place = () => roles.forEach((role, i) => { role.style.transform = `translateX(${(i - at) * pitch}px)`; });
  const go = (next, ms = 1000) => {
    index = mod(next, total);
    const from = at;
    stop?.();
    stop = tween(ms, (v) => { at = lerp(from, index, v); place(); });
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    roles.forEach((role, i) => { role.classList.toggle('on', i === index); role.toggleAttribute('inert', i !== index); });
  };
  addScene(viewport, { measure() { pitch = view.vw < 700 ? view.vw - 2 * rem() : (parseFloat(getComputedStyle(viewport).getPropertyValue('--frame')) + 28.8) * rem(); place(); }, update() {} });
  $('#pathPrev').addEventListener('click', () => go(index - 1));
  $('#pathNext').addEventListener('click', () => go(index + 1));
  viewport.addEventListener('keydown', (event) => { if (event.key === 'ArrowLeft') go(index - 1); if (event.key === 'ArrowRight') go(index + 1); });
  // Drag with a mouse or a finger.
  let startX = null, startAt = 0;
  viewport.addEventListener('pointerdown', (event) => { if (event.target.closest('button, a') || event.button) return; startX = event.clientX; startAt = at; stop?.(); });
  window.addEventListener('pointermove', (event) => {
    if (startX === null) return;
    at = clamp(startAt - (event.clientX - startX) / pitch, -.25, total - .75);
    place();
  });
  const drop = (event) => {
    if (startX === null) return;
    const moved = event.clientX - startX;
    startX = null;
    const next = Math.abs(moved) > 46 ? clamp(Math.round(startAt) - Math.sign(moved), 0, total - 1) : Math.round(startAt);
    go(next, 700);
  };
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', () => { if (startX !== null) { startX = null; go(index, 500); } });
  go(0, 1);
}

// ---------- freelance / full-time toggle ----------
export function initHire() {
  const toggle = $('#hireToggle'), cards = $('#hireCards');
  const words = $$('[data-swap]', cards).map((el) => ({ el, a: el.textContent, b: el.dataset.swap }));
  const [listA, listB] = $$('[data-list]', cards);
  const set = (full) => {
    if ((toggle.getAttribute('aria-checked') === 'true') === full) return;
    toggle.setAttribute('aria-checked', String(full));
    cards.classList.add('swap');
    setTimeout(() => {
      words.forEach(({ el, a, b }) => { el.textContent = full ? b : a; });
      listA.hidden = full; listB.hidden = !full;
      cards.classList.toggle('full', full);
      cards.classList.remove('swap');
    }, reduced() ? 0 : 260);
  };
  toggle.addEventListener('click', () => set(toggle.getAttribute('aria-checked') !== 'true'));
  $('#hireA').addEventListener('click', () => set(false));
  $('#hireB').addEventListener('click', () => set(true));
}

// ---------- journey: years sit on a big wheel that turns as you scroll ----------
export function initJourney() {
  const stage = $('#journeyStage'), canvas = $('.journey-arc'), ctx = canvas.getContext('2d');
  const years = $$('.year');
  const tones = years.map((el) => getComputedStyle(document.documentElement).getPropertyValue(el.style.getPropertyValue('--c').slice(4, -1)).trim());
  const reels = years.map((el) => {
    const box = $('.year-num', el), digits = box.textContent.trim();
    box.replaceChildren(...Array.from(digits).map((digit) => {
      const reel = document.createElement('span');
      reel.className = 'reel';
      for (let i = 0; i < 3; i++) { const face = document.createElement('i'); face.textContent = digit; reel.append(face); }
      return reel;
    }));
    return $$('.reel', box);
  });
  const size = {};
  addScene($('.journey-track'), {
    margin: .05,
    measure() {
      const small = view.vw < 700;
      size.r = small ? 150 * rem() : 144 * rem();
      size.pitch = small ? .62 : .625;
      size.top = small ? view.vh * .26 : Math.max(view.vh * .24, 96);
      size.head = $('header', years[0]).offsetHeight;
      size.canvas = fitCanvas(canvas);
    },
    update({ y, scene, vw, vh }) {
      const p = seg(y, scene.top, scene.bottom - vh) * (years.length - 1);
      // Each year rests in the middle for a moment before the wheel moves on.
      const base = Math.min(Math.floor(p), years.length - 2);
      const at = base + soft(seg(p - base, .16, .84));
      const cy = size.top + size.head + size.r;
      years.forEach((el, i) => {
        const a = (i - at) * size.pitch;
        const hidden = Math.abs(a) > 1.35;
        el.style.visibility = hidden ? 'hidden' : '';
        if (hidden) return;
        el.style.transform = `translate(${vw / 2 + Math.sin(a) * size.r}px, ${cy - Math.cos(a) * size.r}px) rotate(${a}rad) translate(-50%, ${-size.head}px)`;
        const roll = clamp(i - at, -1, 1);
        reels[i].forEach((reel, n) => { reel.style.transform = `translateY(${(-1 - Math.sign(roll) * soft(Math.min(1, Math.abs(roll) * (n ? 1 : 1.18)))) * 100 / 3}%)`; });
      });
      // Ticks along the rim; the ones near the top take the colour of the year in front.
      const { width, height, ratio } = size.canvas;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const step = .0088, len = view.vw < 700 ? 13 : 2.7 * rem(), reach = Math.min(1.3, Math.asin(Math.min(1, (vw * .56) / size.r)) + .04);
      const spin = at * size.pitch, near = tones[Math.round(at)] || '#000';
      const moving = 1 - Math.abs(at - Math.round(at)) * 2;
      ctx.lineWidth = 1.2;
      for (let k = Math.ceil((spin - reach) / step); k * step < spin + reach; k++) {
        const a = k * step - spin, sin = Math.sin(a), cos = Math.cos(a);
        ctx.strokeStyle = Math.abs(a) < reach * moving * 1.2 ? shade(near) : '#1a1a1a';
        ctx.beginPath();
        ctx.moveTo(vw / 2 + sin * (size.r - len / 2), cy - cos * (size.r - len / 2));
        ctx.lineTo(vw / 2 + sin * (size.r + len / 2), cy - cos * (size.r + len / 2));
        ctx.stroke();
      }
    },
  });
  const cache = {};
  const shade = (hex) => cache[hex] ||= `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * .74)).join(' ')})`;
  return stage;
}

// ---------- research grid ----------
export function initResearch() {
  const grid = $('#researchGrid'), lines = $('.research-lines');
  const vertical = Array.from({ length: 7 }, (_, i) => { const el = document.createElement('i'); el.className = 'v'; el.style.left = `${(i + 1) * 12.5}%`; lines.append(el); return el; });
  const level = Array.from({ length: 4 }, () => { const el = document.createElement('i'); el.className = 'h'; lines.append(el); return el; });
  onEnter(grid, () => grid.classList.add('in'), '0px 0px -22% 0px');
  addScene(grid, {
    measure(scene) { level.forEach((el, i) => { el.style.top = `${i < 3 ? i * view.vw / 8 : scene.height}px`; }); },
    update({ y, scene, vh }) {
      const edge = y + vh - scene.top;
      vertical.forEach((el, i) => { el.style.transform = `scaleY(${clamp((edge - vh * (.06 + .11 * ((i * 3) % 7) / 6)) / scene.height)})`; });
      level.forEach((el, i) => { const top = i < 3 ? i * view.vw / 8 : scene.height; el.style.transform = `scaleX(${soft(seg(edge, top + vh * .02, top + vh * .44))})`; });
    },
  });
}

// ---------- certificates: three rows drift in turn ----------
export function initCerts() {
  const rows = $$('#certRows ul');
  const tints = ['steel', 'lime', 'coral', 'sage', 'apricot', 'sky'];
  rows.forEach((row, r) => {
    const items = $$('li', row);
    items.forEach((item, i) => item.style.setProperty('--c', `var(--${tints[(i + r * 2) % tints.length]})`));
    if (reduced()) { row.classList.add('still'); return; }
    items.forEach((item) => { const twin = item.cloneNode(true); twin.setAttribute('aria-hidden', 'true'); row.append(twin); });
  });
  if (reduced()) return;
  const shift = rows.map(() => 0);
  let width = [], paused = -1;
  rows.forEach((row, i) => { row.addEventListener('pointerenter', () => { paused = i; }); row.addEventListener('pointerleave', () => { paused = -1; }); });
  addScene($('#certRows'), {
    measure() { width = rows.map((row) => { const half = row.children.length / 2; return row.children[half].offsetLeft - row.children[0].offsetLeft; }); },
    update({ dt }) {
      rows.forEach((row, i) => {
        const push = Math.min(Math.abs(view.speed) * .22, 420);
        shift[i] = mod(shift[i] + dt * (paused === i ? 0 : 46 + i * 9 + push), width[i] || 1);
        row.style.transform = `translateX(${i % 2 ? shift[i] - width[i] : -shift[i]}px)`;
      });
    },
  });
}

// ---------- clock: Islamabad time, with one loose shape per project ----------
export function initClock() {
  const canvas = $('#clock'), ctx = canvas.getContext('2d'), label = $('#clockTime');
  const forms = ['square', 'circle', 'wedge', 'diamond', 'square', 'quarter', 'dome', 'square'];
  let bodies = [], total = 31, size = null, R = 0, minute = -1;
  const mouse = { x: 1e6, y: 1e6 };
  const time = () => { const d = new Date(Date.now() + 5 * 3600000); return { h: d.getUTCHours(), m: d.getUTCMinutes(), s: d.getUTCSeconds() + d.getUTCMilliseconds() / 1000 }; };
  const build = () => {
    const names = Object.keys(COLOR), r = R * Math.sqrt(.5 / total);
    bodies = Array.from({ length: total }, (_, i) => {
      const a = (i * 2.4) % 6.283, d = R * (.2 + .6 * ((i * 7) % 11) / 11), x = Math.cos(a) * d, y = Math.sin(a) * d - (reduced() ? 0 : R * .1);
      const scale = .82 + .36 * ((i * 5) % 7) / 6;
      return { x, y, px: x, py: y, r: r * scale, form: forms[i % forms.length], colour: COLOR[names[(i * 3 + Math.floor(i / 7)) % names.length]], angle: i, turn: 0 };
    });
    if (reduced()) for (let i = 0; i < 400; i++) step(1 / 60, null);
  };
  const step = (dt, hand) => {
    bodies.forEach((b) => {
      const vx = (b.x - b.px) * .985, vy = (b.y - b.py) * .985;
      b.px = b.x; b.py = b.y;
      b.x += vx; b.y += vy + R * 5.4 * dt * dt;
      b.turn = vx / b.r * .7; b.angle += b.turn;
    });
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j], dx = b.x - a.x, dy = b.y - a.y, min = (a.r + b.r) * .96, d2 = dx * dx + dy * dy;
          if (d2 >= min * min || !d2) continue;
          const d = Math.sqrt(d2), push = (min - d) / d / 2;
          a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
        }
        // The second hand sweeps shapes along with it.
        if (hand) {
          const along = a.x * hand.x + a.y * hand.y, side = a.x * -hand.y + a.y * hand.x, gap = a.r * .8;
          if (along > 0 && along < R * .86 && Math.abs(side) < gap) { const push = (side >= -gap * .35 ? 1 : -1) * gap - side; a.x += -hand.y * push * .5; a.y += hand.x * push * .5; }
        }
        const mx = a.x - mouse.x, my = a.y - mouse.y, md = Math.hypot(mx, my), reach = R * .2 + a.r;
        if (md < reach && md) { a.x += mx / md * (reach - md) * .4; a.y += my / md * (reach - md) * .4; }
        const d = Math.hypot(a.x, a.y), limit = R * .985 - a.r * .92;
        if (d > limit) { a.x *= limit / d; a.y *= limit / d; }
      }
    }
  };
  canvas.addEventListener('pointermove', (event) => { const box = canvas.getBoundingClientRect(); mouse.x = event.clientX - box.left - box.width / 2; mouse.y = event.clientY - box.top - box.height / 2; });
  canvas.addEventListener('pointerleave', () => { mouse.x = mouse.y = 1e6; });

  const hand = (turn, length, width, colour, tail = .1) => {
    ctx.save(); ctx.rotate(turn * Math.PI * 2); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(0, R * tail); ctx.lineTo(0, -R * length); ctx.stroke(); ctx.restore();
  };
  addScene($('.contact-clock'), {
    margin: .02,
    measure() {
      size = fitCanvas(canvas);
      const next = Math.min(size.width, size.height) / 2 - 2;
      if (Math.abs(next - R) > 1) { R = next; build(); }
    },
    update({ dt }) {
      const now = time();
      const turn = (now.s / 60) * Math.PI * 2;
      if (!reduced()) { const h = { x: Math.sin(turn), y: -Math.cos(turn) }; const steps = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < Math.min(steps, 3); i++) step(1 / 60, h); }
      if (now.m !== minute) { minute = now.m; label.textContent = `${String(now.h).padStart(2, '0')}:${String(now.m).padStart(2, '0')}`; }
      ctx.setTransform(size.ratio, 0, 0, size.ratio, size.width / 2 * size.ratio, size.height / 2 * size.ratio);
      ctx.clearRect(-size.width, -size.height, size.width * 2, size.height * 2);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 60; i++) { ctx.save(); ctx.rotate(i * Math.PI / 30); ctx.lineWidth = i % 5 ? 1 : 2; ctx.beginPath(); ctx.moveTo(0, -R * .97); ctx.lineTo(0, -R * (i % 5 ? .92 : .88)); ctx.stroke(); ctx.restore(); }
      bodies.forEach((b) => { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle); ctx.scale(b.r * 1.86, b.r * 1.86); ctx.fillStyle = b.colour; ctx.fill(TILE[b.form]); ctx.restore(); });
      hand((now.h % 12 + now.m / 60) / 12, .5, Math.max(4, R * .034), '#000');
      hand((now.m + now.s / 60) / 60, .7, Math.max(4, R * .03), '#000');
      hand(now.s / 60, .86, Math.max(1.6, R * .012), COLOR.coral, .16);
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, Math.max(4, R * .03), 0, Math.PI * 2); ctx.fill();
    },
  });
  return { total(n) { if (n && n !== total) { total = n; if (R) build(); } } };
}

// ---------- questions ----------
export function initFaq() {
  const items = $$('.qa');
  items.forEach((item, i) => {
    const button = $('button', item), answer = $('.qa-a', item);
    answer.id = `answer-${i + 1}`; button.setAttribute('aria-controls', answer.id);
    const set = (open) => { button.setAttribute('aria-expanded', String(open)); item.classList.toggle('open', open); answer.toggleAttribute('inert', !open); };
    set(button.getAttribute('aria-expanded') === 'true');
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      items.forEach((other) => { if (other !== item && other.classList.contains('open')) { $('button', other).setAttribute('aria-expanded', 'false'); other.classList.remove('open'); $('.qa-a', other).toggleAttribute('inert', true); } });
      set(open);
    });
    answer.addEventListener('transitionend', refresh);
  });
}

// ---------- contact form: opens the visitor's own email app ----------
export function initContact() {
  const form = $('#contactForm'), note = $('#formNote');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const value = (name) => String(data.get(name) || '').trim();
    if (!value('name') || !value('email') || !value('message')) { note.textContent = 'Please fill in all three fields.'; return; }
    const subject = encodeURIComponent(`Portfolio message from ${value('name')}`);
    const body = encodeURIComponent(`Name: ${value('name')}\nEmail: ${value('email')}\n\n${value('message')}`);
    note.textContent = 'Your email app should open now. If it does not, use the address below.';
    window.location.href = `mailto:aliahmedkhoso17081@gmail.com?subject=${subject}&body=${body}`;
  });
}
