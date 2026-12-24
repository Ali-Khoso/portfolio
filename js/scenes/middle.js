// Dark scene, desk, tools grid, service cards and the folder pile.
import { $, $$, clamp, lerp, seg, inOut, out, soft, back, reduced, onEnter, countUp } from '../core/motion.js';
import { addScene, view } from '../core/scroll.js';
import { random } from '../core/shapes.js';

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

// ---------- dark scene: the frame widens, the brackets open, the pills arrive ----------
export function initPressure() {
  const stage = $('.pressure-stage');
  const [vl, vr, ht, hb] = $$('.pressure-frame .wire');
  const [tl, tr, bl, br] = $$('.pressure-frame .dot');
  const left = $('.pressure-text.left'), right = $('.pressure-text.right');
  const rows = $$('.pill-row');
  const pills = rows.flatMap((row, i) => $$('span', row).map((el, k) => ({ el, order: Math.abs(i - 2.4) * .13 + k * .035 })));
  const [open, close] = $$('.paren');
  const figure = $('.pressure-figure'), dock = $('#dock');
  const size = {};
  addScene($('#pressure'), {
    margin: .05,
    measure() {
      const u = rem(), small = view.vw < 700;
      const first = rows[0], last = rows[rows.length - 1], box = $('#pressurePills');
      size.lw = left.offsetWidth; size.rw = right.offsetWidth; size.rh = right.offsetHeight;
      size.pad = small ? 14 : 1.8 * u; size.padY = small ? 14 : 2.6 * u;
      // On wide screens the contact icons run up the right edge, so the text stops just before them.
      size.edge = view.vw < 1100 ? Infinity : dock.offsetLeft - 2.4 * u;
      const shift = (row) => (parseFloat(getComputedStyle(row).translate) || 0);
      const w = box.offsetWidth, h = box.offsetHeight, gap = small ? 13 : 2.4 * u;
      size.ox = first.offsetLeft + shift(first) - w / 2 - gap; size.oy = -h / 2 + first.offsetHeight / 2;
      size.cx = last.offsetLeft + shift(last) + last.offsetWidth - w / 2 + gap; size.cy = h / 2 - last.offsetHeight / 2;
      size.from = small ? [.05, .95, .3, .7] : [.184, .816, .352, .65];
      size.to = small ? [.04, .96, .135, .88] : [.03, .97, .165, .835];
    },
    update({ y, scene, vw, vh }) {
      const enter = seg(y, scene.top - vh, scene.top);
      const leave = seg(y, scene.bottom - vh, scene.bottom);
      const p = seg(y, scene.top, scene.bottom - vh);
      const side = 30 * (1 - soft(seg(enter, .1, .95))) + Math.min(vw * .05, 70) * soft(seg(leave, .02, .6));
      stage.style.clipPath = side > .3 ? `inset(0 ${side}px ${leave ? side * .4 : 0}px round ${Math.min(34, side * 1.1)}px)` : '';
      const k = soft(seg(p, .05, .5));
      const [l, r, t, b] = size.from.map((v, i) => lerp(v, size.to[i], k) * (i < 2 ? vw : vh));
      vl.style.transform = `translateX(${l}px)`; vr.style.transform = `translateX(${r}px)`;
      ht.style.transform = `translateY(${t}px)`; hb.style.transform = `translateY(${b}px)`;
      tl.style.transform = `translate(${l}px, ${t}px)`; tr.style.transform = `translate(${r}px, ${t}px)`;
      bl.style.transform = `translate(${l}px, ${b}px)`; br.style.transform = `translate(${r}px, ${b}px)`;
      left.style.transform = `translate(${l + size.pad}px, ${t + size.padY}px)`;
      right.style.transform = `translate(${Math.min(r - size.pad, size.edge) - size.rw}px, ${b - size.padY - size.rh}px)`;
      const spread = soft(seg(p, .1, .52));
      open.style.transform = `translate(-50%, -56%) translate(${lerp(-12, size.ox, spread)}px, ${lerp(0, size.oy, spread)}px)`;
      close.style.transform = `translate(-50%, -56%) translate(${lerp(12, size.cx, spread)}px, ${lerp(0, size.cy, spread)}px)`;
      const flow = seg(p, .14, .74);
      pills.forEach(({ el, order }) => {
        const s = back(seg(flow, order, order + .46));
        el.style.transform = `scale(${s})`;
        el.style.opacity = clamp(s * 1.3 - .2);
      });
      figure.style.transform = `scale(${1.1 - p * .1}) translateY(${(1 - enter) * -14}%)`;
    },
  });
}

// ---------- desk: lime blocks fade out, panels slide apart, the window fills in ----------
export function initDesk() {
  const canvas = $('.desk-blocks'), ctx = canvas.getContext('2d');
  const board = $('#deskBoard'), frame = $('.desk-window'), panels = $$('.desk-panel');
  const from = [[16, 26], [0, 34], [-16, 26], [14, -24], [-14, -24]];
  const size = {};
  let shown = -1;
  let noise = [];
  $$('.desk-side > *, .desk-main > *', board).forEach((el, i) => el.style.setProperty('--d', el.closest('.desk-side') ? i * .5 : i - 4));
  onEnter(board, () => board.classList.add('in'), '0px 0px -34% 0px');

  const now = new Date(), hour = now.getHours();
  $('#deskHello').textContent = `${hour < 5 ? 'Up late?' : hour < 12 ? 'Good morning,' : hour < 18 ? 'Good afternoon,' : 'Good evening,'} welcome in`;
  $('#deskDay').textContent = now.getDate();
  $('#deskMonth').textContent = now.toLocaleDateString('en', { month: 'short' });
  $('#deskWeekday').textContent = now.toLocaleDateString('en', { weekday: 'short' });

  addScene($('#desk'), {
    measure() {
      const cols = view.vw < 700 ? 5 : 9, rows = Math.max(3, Math.round(canvas.clientHeight / (view.vw / cols)));
      if (canvas.width !== cols || canvas.height !== rows) {
        canvas.width = cols; canvas.height = rows;
        const roll = random(41); noise = Array.from({ length: cols * rows }, () => roll());
        shown = -1;
      }
      const box = board.getBoundingClientRect();
      size.top = box.top + window.scrollY; size.height = box.height;
    },
    update({ y, scene, vh }) {
      const fade = seg(y + vh, scene.top + vh * .15, scene.top + vh * 1.75);
      if (Math.abs(fade - shown) > .004) {
        shown = fade;
        const { width: w, height: h } = canvas, image = ctx.createImageData(w, h);
        for (let i = 0; i < w * h; i++) {
          const row = Math.floor(i / w) / (h - 1);
          const a = clamp(1.5 - row * 1.25 - fade * 1.75 + (noise[i] - .5) * .9 * Math.min(1, fade * 3 + row));
          // 240,240,240 is the page grey; 196,240,65 is lime.
          image.data.set([240 - 44 * a, 240, 240 - 175 * a, 255], i * 4);
        }
        ctx.putImageData(image, 0, 0);
      }
      const k = out(seg(y + vh, size.top - vh * .05, size.top + Math.min(size.height, vh) * .95));
      panels.forEach((panel, i) => {
        panel.style.transform = `translate(${from[i][0] * (1 - k)}%, ${from[i][1] * (1 - k)}%) scale(${lerp(.9, 1, k)})`;
        panel.style.opacity = lerp(.35, 1, k);
      });
      frame.style.transform = `translateY(${(1 - k) * 90}px)`;
      frame.style.opacity = lerp(.2, 1, seg(k, 0, .8));
    },
  });
}

// ---------- tools grid: lines draw themselves, cards land, the loop runs ----------
export function initStack() {
  const grid = $('#stackGrid'), lines = $('.stack-lines'), loop = $('#loop'), kit = $('#kit');
  let vertical = [], level = [];
  const size = {};
  $$('.tool', grid).forEach((card, i) => onEnter(card, () => setTimeout(() => card.classList.add('in'), (i % 2) * 110), '0px 0px -8% 0px'));
  $$('.loop-pill', loop).forEach((pill, i) => pill.style.setProperty('--i', i));
  $$('section', kit).forEach((group, i) => group.style.setProperty('--i', i));
  onEnter(loop, () => loop.classList.add('in'), '0px 0px -38% 0px');
  onEnter(kit, () => kit.classList.add('in'));
  $$('[data-tally]').forEach((el) => onEnter(el, () => countUp(el)));

  const pills = $$('.loop-pill', loop);
  let on = -1;
  new IntersectionObserver(([entry]) => loop.classList.toggle('live', entry.isIntersecting)).observe(loop);

  addScene(grid, {
    measure() {
      const cols = view.vw < 700 ? 2 : 8;
      const box = grid.getBoundingClientRect(), top = box.top;
      const marks = cols === 8
        ? [0, 1, 2, 3, 4, 5, 6, 7].map((n) => n * view.vw / 8).concat(kit.getBoundingClientRect().top - top)
        : [0, 1, 2, 3, 4].map((n) => n * view.vw / 2).concat(kit.getBoundingClientRect().top - top);
      if (size.cols !== cols) {
        size.cols = cols;
        lines.replaceChildren();
        const line = (kind) => { const el = document.createElement('i'); el.className = kind; lines.append(el); return el; };
        vertical = Array.from({ length: cols - 1 }, () => line('v'));
        level = marks.map(() => line('h'));
      }
      vertical.forEach((el, i) => { el.style.left = `${(i + 1) * 100 / cols}%`; });
      level.forEach((el, i) => { el.style.top = `${marks[i]}px`; });
      size.marks = marks; size.height = box.height;
    },
    update({ y, scene, vh, time }) {
      const edge = y + vh - scene.top;
      vertical.forEach((el, i) => { el.style.transform = `scaleY(${clamp((edge - vh * (.08 + .13 * ((i * 5) % 7) / 6)) / size.height)})`; });
      level.forEach((el, i) => { el.style.transform = `scaleX(${soft(seg(edge, size.marks[i] + vh * .04, size.marks[i] + vh * .5))})`; });
      const step = reduced() ? 0 : Math.floor(time / .95) % pills.length;
      if (step !== on && loop.classList.contains('in')) { on = step; pills.forEach((pill, i) => pill.classList.toggle('on', i === on)); }
    },
  });
}

// ---------- services: each card covers the last one, which shrinks behind it ----------
export function initServices() {
  const stack = $('#svcStack');
  const items = $$('.svc', stack).map((el) => ({ el, card: $('.svc-card', el) }));
  const size = {};
  let live = -1;
  addScene(stack, {
    measure(scene) {
      const style = getComputedStyle(items[0].el);
      size.stick = parseFloat(style.top) || 0;
      size.card = items[0].card.offsetHeight;
      size.step = items[0].el.offsetHeight + (parseFloat(style.marginBottom) || 0);
      size.rise = view.vw < 700 ? 7 : 1.75 * rem();
      scene.first = scene.top;
    },
    update({ y, scene }) {
      const cover = items.map((_, j) => (j ? seg(y + size.stick, scene.first + j * size.step - size.card, scene.first + j * size.step) : 1));
      let depth = 0;
      for (let i = items.length - 1; i >= 0; i--) {
        const { card } = items[i];
        const d = Math.min(depth, 4);
        card.style.transform = d ? `translateY(${-size.rise * d}px) scale(${1 - .042 * d})` : '';
        card.style.setProperty('--shade', (.085 * d).toFixed(3));
        depth += cover[i];
      }
      // Only the card in front keeps its drawing moving.
      const front = cover.reduce((best, v, i) => (v > .35 ? i : best), 0);
      if (front !== live) { live = front; items.forEach(({ el }, i) => el.classList.toggle('live', i === front || i === front + 1)); }
    },
  });
}

// ---------- folders: the pile keeps moving up, one tab at a time ----------
export function initFolders() {
  const pile = $('#folderPile');
  const colours = ['steel', 'lime', 'sage', 'sky', 'lime-2', 'apricot', 'coral'];
  const tabs = ['64%', '35%', '4%'];
  let names = ['Voice agents', 'CRM', 'Workflows', 'RAG', 'Apps', 'Models'];
  let items = [], pitch = 0, serial = 0, first = 0, base = 0;
  const fill = (el) => {
    el.style.setProperty('--c', `var(--${colours[serial % colours.length]})`);
    el.style.setProperty('--tab', tabs[serial % 3]);
    el.style.zIndex = serial + 1;
    const name = names[serial % names.length];
    el.querySelector('span').textContent = name;
    el.style.setProperty('--w', `${Math.max(28.8, name.length * 1.34 + 14)}rem`);
    serial++;
  };
  addScene($('#folders'), {
    measure() {
      pitch = view.vw < 700 ? 11.5 * rem() : 8.7 * rem();
      const need = Math.ceil(pile.clientHeight / pitch) + 4;
      while (items.length < need) {
        const el = document.createElement('div');
        el.className = 'folder';
        el.innerHTML = '<svg viewBox="0 0 288 60" preserveAspectRatio="none"><path d="M0 60C18 60 24 52 31 36L40 15C45 4 51 0 63 0H225C237 0 243 4 248 15L257 36C264 52 270 60 288 60Z"/></svg><span class="script"></span>';
        fill(el); pile.append(el); items.push(el);
      }
    },
    update({ time }) {
      if (!first) first = time;
      const beat = reduced() ? 0 : (time - first) / 1.15;
      const move = Math.floor(beat) + inOut(beat % 1);
      while (move - base >= 2) { const el = items.shift(); fill(el); items.push(el); base++; }
      items.forEach((el, i) => { el.style.transform = `translateY(${(i - 1 - (move - base)) * pitch}px)`; });
    },
  });
  return { names(list) { const short = list.filter((name) => name.length < 21); if (short.length > 5) names = short; } };
}
