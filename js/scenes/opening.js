// Loader, hero mosaic, rotating headline word, and the circle that stays while the page moves on.
import { $, $$, clamp, lerp, seg, inOut, out, soft, back, tween, fitCanvas, reduced, canHover } from '../core/motion.js';
import { addScene, view } from '../core/scroll.js';
import { COLOR, TILE, random } from '../core/shapes.js';

const WORDS = ['voice agents', 'CRM workflows', 'lead generation', 'RAG assistants', 'web apps', 'mobile apps'];
const PALETTE = [['sky', 3], ['sage', 4], ['lime', 4], ['lime2', 3], ['apricot', 3], ['coral', 3]];
const FORMS = [['square', 11], ['circle', 2], ['wedge', 4], ['diamond', 1.6], ['quarter', 3], ['dome', 2.4], ['leaf', 1.6], ['bite', 1.4]];

function pick(list, roll) {
  const total = list.reduce((sum, item) => sum + item[1], 0);
  let left = roll * total;
  for (const [name, weight] of list) { left -= weight; if (left <= 0) return name; }
  return list[0][0];
}

// ---------- mosaic: tiles slide into free cells, like a sorting puzzle ----------
class Mosaic {
  constructor(el) {
    this.el = el;
    this.canvas = $('canvas', el);
    this.ctx = this.canvas.getContext('2d');
    this.tiles = [];
    this.born = 0;
    this.next = 0;
    this.stale = true;
  }

  measure() {
    const style = getComputedStyle(this.canvas);
    const rows = Number(style.getPropertyValue('--rows'));
    const cols = Number(style.getPropertyValue('--cols'));
    this.size = fitCanvas(this.canvas);
    this.cell = this.size.height / rows;
    const extra = Math.max(1, Math.ceil((this.size.width / this.cell - cols) / 2));
    const wide = cols + extra * 2;
    this.edge = this.size.width / 2 - (cols / 2) * this.cell;
    if (wide !== this.cols || rows !== this.rows) { this.cols = wide; this.rows = rows; this.seed(); }
    this.stale = true;
  }

  seed() {
    const roll = random(this.rows === 3 ? 20261 : 77);
    const { cols, rows } = this;
    this.mid = { c: (cols - 1) / 2, r: (rows - 1) / 2 };
    this.grid = Array.from({ length: rows }, () => Array(cols).fill(null));
    this.tiles = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c === this.mid.c && r === this.mid.r) { this.grid[r][c] = 'core'; continue; }
        const near = Math.abs(c - this.mid.c) + Math.abs(r - this.mid.r) === 1;
        if (!near && roll() < .17) continue;
        const beside = [this.grid[r][c - 1], this.grid[r - 1]?.[c]].map((t) => t?.colour);
        let colour = pick(PALETTE, roll());
        for (let i = 0; i < 6 && beside.includes(colour); i++) colour = pick(PALETTE, roll());
        const form = pick(FORMS, roll());
        if (form === 'wedge' || form === 'diamond' || form === 'leaf') colour = roll() < .7 ? 'coral' : colour;
        const turn = Math.floor(roll() * 4);
        const tile = { c, r, x: c, y: r, colour, form, turn, angle: turn, delay: Math.hypot(c - this.mid.c, (r - this.mid.r) * 1.4) * .075 };
        this.grid[r][c] = tile;
        this.tiles.push(tile);
      }
    }
  }

  move(tile, c, r, time, ms = .85) {
    if (tile.busy || this.grid[r]?.[c] !== null) return false;
    this.grid[tile.r][tile.c] = 'leaving';
    this.grid[r][c] = tile;
    const spin = tile.form !== 'square' && tile.form !== 'circle' && Math.random() < .5 ? 1 : 0;
    tile.busy = { fromX: tile.x, fromY: tile.y, fromA: tile.angle, toA: tile.angle + spin, free: [tile.c, tile.r], start: time, ms };
    tile.c = c; tile.r = r;
    return true;
  }

  // Fills a few free cells from a random side.
  shuffle(time) {
    const free = [];
    this.grid.forEach((row, r) => row.forEach((cell, c) => { if (cell === null) free.push([c, r]); }));
    free.sort(() => Math.random() - .5);
    let moves = Math.max(2, Math.round(this.tiles.length / 9));
    for (const [c, r] of free) {
      if (!moves) break;
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - .5);
      for (const [dc, dr] of sides) {
        const tile = this.grid[r + dr]?.[c + dc];
        if (tile && typeof tile === 'object' && !tile.busy && this.move(tile, c, r, time)) { moves--; break; }
      }
    }
  }

  nudge(x, y, time) {
    const c = Math.floor((x - this.size.width / 2) / this.cell + this.cols / 2);
    const r = Math.floor(y / this.cell);
    const tile = this.grid[r]?.[c];
    if (!tile || typeof tile !== 'object' || tile.busy) return;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.move(tile, c + dc, r + dr, time, .6)) return;
  }

  update(time) {
    if (!this.born || !this.size) return;
    const age = time - this.born;
    if (!reduced() && age > 1.5 && time > this.next) { this.shuffle(time); this.next = time + .95 + Math.random() * .5; }
    const growing = age < 2.4;
    if (!growing && !this.stale && !this.tiles.some((tile) => tile.busy)) return;
    this.stale = false;
    const { ctx, cell, size } = this;
    ctx.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    const left = size.width / 2 - (this.cols / 2) * cell;
    this.tiles.forEach((tile) => {
      const go = tile.busy;
      if (go) {
        const t = clamp((time - go.start) / go.ms), k = inOut(t);
        tile.x = lerp(go.fromX, tile.c, k); tile.y = lerp(go.fromY, tile.r, k); tile.angle = lerp(go.fromA, go.toA, k);
        if (t >= 1) { this.grid[go.free[1]][go.free[0]] = null; tile.busy = null; this.stale = true; }
      }
      const s = reduced() ? 1 : inOut(clamp((age - tile.delay) / .8));
      if (s <= 0) return;
      ctx.save();
      ctx.translate(left + (tile.x + .5) * cell, (tile.y + .5) * cell);
      ctx.rotate(tile.angle * Math.PI / 2);
      ctx.scale(cell * s, cell * s);
      ctx.fillStyle = COLOR[tile.colour];
      ctx.fill(TILE[tile.form]);
      ctx.restore();
    });
  }
}

export function initOpening() {
  const hero = $('#hero');
  const mosaicEl = $('#mosaic');
  const mosaic = new Mosaic(mosaicEl);
  const sideL = $('.mosaic-side.left');
  const sideR = $('.mosaic-side.right');
  const wires = $$('.mosaic-side .wire');
  const core = $('#core');
  const disc = $('.core-disc');
  const word = $('#heroWord');
  const size = {};
  let discIn = 0;

  // ---------- rotating word ----------
  let at = 0;
  let nextWord = 0;
  const spell = (text) => {
    word.replaceChildren(...Array.from(text).map((ch, i) => { const s = document.createElement('span'); s.style.setProperty('--i', i); s.textContent = ch; return s; }));
    word.className = 'hero-word show';
  };
  const swap = () => {
    word.className = 'hero-word hide';
    setTimeout(() => { at = (at + 1) % WORDS.length; spell(WORDS[at]); }, WORDS[at].length * 34 + 420);
  };

  addScene($('#opening'), {
    margin: .1,
    measure(scene) {
      mosaic.measure();
      const box = mosaicEl.getBoundingClientRect();
      size.top = box.top + window.scrollY; size.bottom = size.top + box.height;
      const rule = $('.hero-rule').getBoundingClientRect().top + window.scrollY;
      wires.forEach((wire) => wire.style.setProperty('--wire-top', `${Math.max(0, view.vh - (size.top - rule))}px`));
      size.intro = $('.intro').getBoundingClientRect().top + window.scrollY;
      size.orbit = parseFloat(getComputedStyle(ring).getPropertyValue('--orbit')) * parseFloat(getComputedStyle(document.documentElement).fontSize);
      size.grow = view.vw < 700 ? 1.22 : 1.42;
      scene.ready = true;
    },
    update({ y, time, vh }) {
      // The frame opens to the full window as the page starts moving.
      const open = soft(seg(y, 0, vh * .62));
      const gap = mosaic.edge * (1 - open);
      mosaic.canvas.style.clipPath = `inset(0 ${gap}px)`;
      sideL.style.transform = `translateX(${-mosaic.edge * open}px)`;
      sideR.style.transform = `translateX(${mosaic.edge * open}px)`;
      if (y < size.bottom) mosaic.update(time);
      if (nextWord && time > nextWord && y < vh && !reduced()) { swap(); nextWord = time + 3.1; }

      // The circle settles, the ring fills, then everything blurs under the dark card.
      const p = (y - size.intro) / vh;
      const fog = seg(p, .74, 1.5);
      const grow = lerp(1, size.grow, soft(seg(y, 0, vh * .95)));
      disc.style.transform = `scale(${grow * discIn})`;
      const blur = fog ? `blur(${(Math.round(fog * 28) / 2).toFixed(1)}px)` : '';
      if (core.style.filter !== blur) { core.style.filter = blur; inner.style.filter = blur; }
      core.style.visibility = fog >= 1 ? 'hidden' : '';
      if (p < -.4 || p > 1.7) return;
      const turn = p * 1.3 + (reduced() ? 0 : time * .11);
      sats.forEach((sat, i) => {
        const s = back(seg(p, .02 + i * .07, .2 + i * .07));
        const a = -Math.PI / 2 + (i / sats.length) * Math.PI * 2 + turn;
        const r = size.orbit * lerp(.62, 1, s);
        sat.style.transform = `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px) rotate(${TILT[i] + turn * 16}deg) scale(${s})`;
      });
    },
  });
  const ring = $('#ring');
  const inner = $('.intro-inner');
  const sats = $$('.sat');
  const TILT = [-8, 38, 0, 14, -5, 0, 0, 0];

  if (canHover()) mosaicEl.addEventListener('pointermove', (event) => {
    const box = mosaicEl.getBoundingClientRect();
    if (mosaic.born && !reduced()) mosaic.nudge(event.clientX - box.left, event.clientY - box.top, performance.now() / 1000);
  });

  return {
    // Where the loader has to end up.
    frame() {
      const box = mosaicEl.getBoundingClientRect();
      return { l: mosaic.edge, r: box.width - mosaic.edge, t: box.top, b: box.bottom, mark: mosaic.cell * .5 };
    },
    tiles() {
      mosaic.born = performance.now() / 1000;
      tween(800, (v) => { discIn = v; }, { ease: back });
    },
    text() {
      $('#nav').classList.remove('wait');
      $('.hero-rule').classList.add('in');
      mosaicEl.classList.add('in');
      $$('[data-hold]', hero).forEach((el, i) => {
        el.style.setProperty('--wait', `${[0, 180, 420][i] || 0}ms`);
        el.classList.add('in');
      });
      setTimeout(() => { spell(WORDS[0]); nextWord = performance.now() / 1000 + 3; }, reduced() ? 0 : 420);
    },
    mark: $('.core-disc .mark'),
  };
}

// ---------- loader ----------
export function playLoader(hero) {
  const el = $('#loader');
  const finish = () => { el.remove(); hero.mark.style.opacity = ''; };
  // Deep links and calm motion settings go straight to the page.
  if (reduced() || location.hash.length > 1 || window.scrollY > 60) { finish(); hero.tiles(); hero.text(); return; }

  const bg = $('.loader-bg', el), lines = $$('.loader-line', el), box = $('.loader-box', el), dots = $$('.loader-dot', el);
  const mark = $('.loader-mark', el), count = $('.loader-count', el);
  const hold = (event) => event.preventDefault();
  window.addEventListener('wheel', hold, { passive: false, capture: true });
  window.addEventListener('touchmove', hold, { passive: false, capture: true });
  hero.mark.style.opacity = '0';
  let ready = false;
  Promise.race([document.fonts?.ready, new Promise((done) => setTimeout(done, 2500))]).then(() => { ready = true; });

  const TRAVEL = [[.35, 1.02], [.5, 1.18], [.42, 1.12], [.32, 1.08]];
  let start = 0, wait = 0, tiles = false, text = false;
  const run = (now) => {
    if (!start) start = now;
    let t = (now - start) / 1000 - wait;
    if (t > 2.3 && !ready) { wait += t - 2.3; t = 2.3; }
    const vw = view.vw, vh = view.vh, m = 28;
    const half = Math.min(110, vw * .2);
    const goal = hero.frame();
    const open = inOut(seg(t, 2.6, 3.3));
    const l = lerp(vw / 2 - half, goal.l, open), r = lerp(vw / 2 + half, goal.r, open);
    const top = lerp(vh / 2 - half, goal.t, open), b = lerp(vh / 2 + half, goal.b, open);

    [[m, m, l, top], [vw - m, m, r, top], [m, vh - m, l, b], [vw - m, vh - m, r, b]].forEach(([x0, y0, x1, y1], i) => {
      const go = inOut(seg(t, ...TRAVEL[i]));
      dots[i].style.transform = `translate(${lerp(x0, x1, go)}px, ${lerp(y0, y1, go)}px)`;
    });
    const reach = inOut(seg(t, .75, 1.45));
    lines[0].style.transform = `translateX(${l}px) scaleY(${reach})`;
    lines[1].style.transform = `translateX(${r}px) scaleY(${reach})`;
    lines[2].style.transform = `translateY(${top}px) scaleX(${reach})`;
    lines[3].style.transform = `translateY(${b}px) scaleX(${reach})`;
    lines.forEach((line) => { line.style.opacity = 1 - seg(t, 3.3, 3.9); });
    box.style.cssText = `width:${r - l}px;height:${b - top}px;transform:translate(${l}px,${top}px);opacity:${seg(t, 1.3, 1.5) * (1 - seg(t, 2.5, 2.7))}`;

    mark.style.opacity = t > 1 ? 1 : 0;
    mark.style.strokeDashoffset = 1 - soft(seg(t, 1, 2));
    mark.style.transform = `translate(${(l + r) / 2}px, ${(top + b) / 2}px) scale(${lerp(.78, goal.mark / 100, open)})`;
    count.textContent = `${String(Math.round(100 * out(seg(t, .3, 2.3)) ** 2)).padStart(3, '0')} %`;
    count.style.opacity = seg(t, .25, .4) * (1 - seg(t, 2.35, 2.55));
    bg.style.clipPath = `inset(0 0 ${100 * inOut(seg(t, 3, 3.75))}% 0)`;

    if (t > 3.05 && !tiles) { tiles = true; hero.tiles(); }
    if (t > 3.25 && !text) { text = true; hero.text(); }
    if (t < 4) { requestAnimationFrame(run); return; }
    window.removeEventListener('wheel', hold, { capture: true });
    window.removeEventListener('touchmove', hold, { capture: true });
    finish();
  };
  requestAnimationFrame(run);
}
