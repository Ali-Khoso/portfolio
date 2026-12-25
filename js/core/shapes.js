// All artwork here is drawn in code: mosaic tiles, project glyphs and a seeded random helper.
export const COLOR = {
  sky: '#bce6fa', steel: '#9ec3d5', sage: '#aac2aa', lime: '#c4f041', lime2: '#e0f661', coral: '#fa8e66', apricot: '#f3bd77',
};

// Same seed, same picture on every visit.
export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- mosaic tiles: unit shapes from -0.5 to 0.5 ----------
const unit = (d) => new Path2D(d);
export const TILE = {
  square: unit('M-.5-.5H.5V.5H-.5Z'),
  circle: unit('M.5 0A.5.5 0 1 1-.5 0 .5.5 0 1 1 .5 0Z'),
  wedge: unit('M-.5 .5 .5-.5V.5Z'),
  diamond: unit('M0-.5 .5 0 0 .5-.5 0Z'),
  quarter: unit('M-.5-.5H.5A1 1 0 0 1-.5 .5Z'),
  dome: unit('M-.5 .5V0A.5.5 0 0 1 .5 0V.5Z'),
  leaf: unit('M-.5 .5V.1A.6.6 0 0 1 .1-.5H.5V-.1A.6.6 0 0 1-.1 .5Z'),
  bite: unit('M-.5-.5H.5V.5H.32A.32.32 0 0 0-.32 .5H-.5Z'),
};

// ---------- project glyphs ----------
// Each one draws in a box 100 units high, starting at x = 0. t is a phase that repeats every 1.
const TAU = Math.PI * 2;
const wave = (t) => .5 + .5 * Math.sin(TAU * t);
const fold = (t) => { const f = ((t % 1) + 1) % 1; return f * f * (3 - 2 * f); };

const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(r, 0), 0, TAU); c.fill(); };
const box = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, Math.max(w, 0), Math.max(h, 0), r); c.fill(); };
const poly = (c, ...p) => { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const ring = (c, x, y, r, w, a = 0, b = TAU) => { c.lineWidth = w; c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
const cut = (c, draw) => { c.save(); c.globalCompositeOperation = 'destination-out'; draw(); c.restore(); };
const around = (c, x, y, angle, draw) => { c.save(); c.translate(x, y); c.rotate(angle); draw(); c.restore(); };

export const GLYPH = {
  equalizer(c, t) { for (let i = 0; i < 6; i++) { const h = 26 + 74 * wave(t + i * .19); box(c, i * 21, 50 - h / 2, 14, h, 7); } },
  hourglass(c, t) {
    const w = 8 + 30 * wave(t - .25);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(92, 0); c.quadraticCurveTo(92, 34, 46 + w, 50); c.quadraticCurveTo(92, 66, 92, 100);
    c.lineTo(0, 100); c.quadraticCurveTo(0, 66, 46 - w, 50); c.quadraticCurveTo(0, 34, 0, 0); c.fill();
  },
  nodes(c, t) {
    around(c, 50, 50, TAU * t / 3, () => {
      c.lineWidth = 9;
      for (let i = 0; i < 3; i++) { const a = TAU * i / 3 - Math.PI / 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 36, Math.sin(a) * 36); c.stroke(); disc(c, Math.cos(a) * 36, Math.sin(a) * 36, 11 + 4 * wave(t + i / 3)); }
      disc(c, 0, 0, 14);
    });
  },
  chevrons(c, t) {
    c.save(); c.beginPath(); c.rect(0, 8, 150, 84); c.clip();
    const s = fold(t) * 44;
    for (let i = -1; i < 4; i++) { const x = i * 44 + s; poly(c, [x, 8], [x + 24, 8], [x + 58, 50], [x + 24, 92], [x, 92], [x + 34, 50]); }
    c.restore();
  },
  target(c, t) { const s = wave(t); ring(c, 50, 50, 42 - 5 * s, 15); disc(c, 50, 50, 10 + 11 * s); },
  burst(c, t) {
    around(c, 50, 50, TAU * t / 6, () => { for (let i = 0; i < 12; i++) { c.save(); c.rotate(TAU * i / 12); c.beginPath(); c.ellipse(0, -28, 7.5, 20 + 3 * wave(t + (i % 2) / 2), 0, 0, TAU); c.fill(); c.restore(); } });
  },
  drops(c, t) {
    for (let i = 0; i < 4; i++) {
      const y = 62 + 20 * Math.sin(TAU * (t + i * .22)), x = 19 + i * 36;
      c.beginPath(); c.moveTo(x, y - 44); c.bezierCurveTo(x + 5, y - 26, x + 17, y - 12, x + 17, y); c.arc(x, y, 17, 0, Math.PI); c.bezierCurveTo(x - 17, y - 12, x - 5, y - 26, x, y - 44); c.fill();
    }
  },
  clover(c, t) { const r = 23 + 4 * wave(t); around(c, 50, 50, TAU * t / 4, () => { for (let i = 0; i < 4; i++) disc(c, r * Math.cos(TAU * i / 4), r * Math.sin(TAU * i / 4), 25); cut(c, () => disc(c, 0, 0, 9)); }); },
  wave(c, t) {
    c.lineWidth = 21; c.lineCap = 'butt'; c.beginPath();
    for (let x = 0; x <= 150; x += 3) { const y = 50 + 28 * Math.sin(TAU * (x / 75 - t)); if (x) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
  },
  moons(c, t) {
    for (let i = 0; i < 4; i++) {
      const k = Math.cos(TAU * (t + i / 8)), x = 27 + i * 38;
      c.beginPath(); c.arc(x, 64, 26, Math.PI / 2, -Math.PI / 2); c.ellipse(x, 64, Math.abs(k) * 26, 26, 0, -Math.PI / 2, Math.PI / 2, k < 0); c.fill();
    }
  },
  dots(c, t) { for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) disc(c, 12 + x * 25, 12 + y * 25, 3.5 + 8 * wave(t - (x + y) * .11)); },
  leaf(c, t) {
    const b = 8 * Math.sin(TAU * t);
    c.beginPath(); c.moveTo(4, 98); c.bezierCurveTo(-8 + b, 34, 40 + b, 0, 104, 2); c.bezierCurveTo(108 + b, 62, 70 + b, 108, 4, 98); c.fill();
    cut(c, () => { c.lineWidth = 5; c.beginPath(); c.moveTo(14, 88); c.quadraticCurveTo(48 + b, 62, 84, 22); c.stroke(); });
  },
  heart(c, t) {
    const s = 1 - .13 * wave(t * 2);
    c.save(); c.translate(56, 54); c.scale(s, s); c.beginPath(); c.moveTo(0, 44); c.bezierCurveTo(-72, 0, -48, -52, -22, -46); c.bezierCurveTo(-8, -44, 0, -32, 0, -26); c.bezierCurveTo(0, -32, 8, -44, 22, -46); c.bezierCurveTo(48, -52, 72, 0, 0, 44); c.fill(); c.restore();
  },
  arch(c, t) { c.save(); c.beginPath(); c.rect(0, 0, 140, 100); c.clip(); const s = fold(t); for (let i = 0; i < 4; i++) { const r = (i + s) * 24 - 2; if (r > 1) ring(c, 70, 100, r, 13, Math.PI, TAU); } c.restore(); },
  comb(c, t) { const w = [92, 140, 66, 116]; w.forEach((n, i) => { const k = .55 + .45 * wave(t + i * .27); box(c, i % 2 ? 0 : (150 - n) * wave(t + i * .3) * .5, i * 26 + 2, n * k, 17, 8.5); }); },
  loop(c, t) { const d = 24 + 13 * wave(t); ring(c, 70 - d, 58, 29, 21); ring(c, 70 + d, 58, 29, 21); },
  stairs(c, t) { const s = fold(t); for (let i = 0; i < 6; i++) { const h = Math.min(100, Math.max(0, (i + s) * 20)); box(c, i * 23 - s * 0, 100 - h, 20, h); } },
  bars(c, t) { for (let i = 0; i < 7; i++) { const h = 22 + 78 * Math.abs(Math.sin(Math.PI * (t * 1 + i * .23))); box(c, i * 20, 100 - h, 13, h); } },
  ring(c, t) { c.lineCap = 'butt'; for (let i = 0; i < 3; i++) { const a = TAU * (t / 3 + i / 3); ring(c, 50, 50, 37, 26, a, a + 1.55); } },
  switch(c, t) { box(c, 0, 18, 122, 64, 32); const x = 32 + 58 * (.5 - .5 * Math.cos(TAU * t)); cut(c, () => disc(c, x, 50, 22)); },
  brackets(c, t) {
    const g = 8 * wave(t); c.lineWidth = 17; c.lineJoin = 'miter'; c.lineCap = 'butt';
    c.beginPath(); c.moveTo(42 - g, 12); c.lineTo(14 - g, 50); c.lineTo(42 - g, 88); c.stroke();
    c.beginPath(); c.moveTo(104 + g, 12); c.lineTo(132 + g, 50); c.lineTo(104 + g, 88); c.stroke();
    around(c, 73, 50, .32 + .5 * Math.sin(TAU * t) * .4, () => box(c, -7, -48, 14, 96));
  },
  domes(c, t) { for (let i = 0; i < 4; i++) { const k = Math.cos(TAU * (t + i / 4) / 1); c.save(); c.translate(20 + i * 38, 62); c.scale(1, k >= 0 ? Math.max(k, .12) : Math.min(k, -.12)); c.beginPath(); c.arc(0, 0, 18, Math.PI, TAU); c.fill(); c.restore(); box(c, 2 + i * 38, 60, 36, 4); } },
  flame(c, t) {
    const a = 9 * Math.sin(TAU * t), b = 7 * Math.cos(TAU * t);
    c.beginPath(); c.moveTo(48 + a, 0); c.bezierCurveTo(54, 26, 92 + b, 36, 88, 66); c.bezierCurveTo(86, 90, 68, 100, 46, 100); c.bezierCurveTo(22, 100, 4, 88, 6, 62); c.bezierCurveTo(8, 44, 24 - b, 40, 26, 22); c.bezierCurveTo(36, 30, 46, 18, 48 + a, 0); c.fill();
    cut(c, () => { c.beginPath(); c.moveTo(48 - a * .6, 48); c.bezierCurveTo(52, 62, 66, 66, 64, 80); c.bezierCurveTo(62, 92, 34, 92, 32, 80); c.bezierCurveTo(30, 68, 44, 64, 48 - a * .6, 48); c.fill(); });
  },
  peaks(c, t) { const h = (i) => 46 + 46 * wave(t + i * .31); poly(c, [0, 100], [36, 100 - h(0)], [72, 100]); poly(c, [40, 100], [84, 100 - h(1)], [128, 100]); poly(c, [98, 100], [126, 100 - h(2) * .8], [154, 100]); },
  sunset(c, t) { c.beginPath(); c.arc(62, 100, 62, Math.PI, TAU); c.fill(); cut(c, () => { const s = fold(t); for (let i = 0; i < 4; i++) { const y = 98 - (i + s) * 15; box(c, 0, y, 124, Math.max(0, 7 - (i + s) * 1.6)); } }); },
  blocks(c, t) {
    const path = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let i = 0; i < 3; i++) { const at = t * 4 + i * 1.3334, k = Math.floor(at), f = fold(at - k), a = path[((k % 4) + 4) % 4], b = path[(((k + 1) % 4) + 4) % 4]; box(c, (a[0] + (b[0] - a[0]) * f) * 51, (a[1] + (b[1] - a[1]) * f) * 51, 47, 47); }
  },
  rays(c, t) { around(c, 50, 50, TAU * t / 8, () => { for (let i = 0; i < 8; i++) { c.save(); c.rotate(TAU * i / 8); const h = 13 + 9 * wave(t + (i % 2) * .5); box(c, -5, -28 - h, 10, h, 5); c.restore(); } }); disc(c, 50, 50, 17 + 3 * wave(t)); },
  ovals(c, t) { for (let i = 0; i < 6; i++) { const f = ((i + t) % 6 + 6) % 6; around(c, 66, 100, -1.15 + f * .46, () => { c.globalAlpha = Math.min(1, f * 2, (6 - f) * 2); box(c, -5, -92, 10, 84, 5); c.globalAlpha = 1; }); } disc(c, 66, 94, 8); },
  bubble(c, t) {
    box(c, 0, 6, 124, 70, 30); poly(c, [22, 66], [58, 66], [24, 100]);
    cut(c, () => { for (let i = 0; i < 3; i++) disc(c, 34 + i * 28, 42 - 9 * Math.max(0, Math.sin(TAU * (t - i * .14))), 8); });
  },
  pinwheel(c, t) { around(c, 50, 50, TAU * t / 4, () => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(TAU * i / 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -48); c.arc(0, -24, 24, -Math.PI / 2, Math.PI / 2); c.fill(); c.restore(); } }); },
  smile(c, t) {
    disc(c, 50, 50, 50);
    const blink = Math.abs(Math.sin(TAU * t)) > .97 ? .15 : 1, look = 5 * Math.sin(TAU * t);
    cut(c, () => { [33, 67].forEach((x) => { c.beginPath(); c.ellipse(x + look, 38, 6.5, 9 * blink, 0, 0, TAU); c.fill(); }); c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.arc(50 + look * .6, 54, 23, .35, Math.PI - .35); c.stroke(); });
  },
};
const NAMES = Object.keys(GLYPH);

// New repositories get a glyph picked from their name, so it never changes between visits.
export function glyphFor(name) {
  let hash = 7;
  for (const ch of String(name)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return NAMES[hash % NAMES.length];
}

// Draws a glyph into a canvas of any size, bottom-left aligned (or centred for square tiles).
// Some glyphs are wider than tall; centred tiles need to know so they can fit them.
const SPAN = { wave: 150, brackets: 146, stairs: 135, equalizer: 119, chevrons: 150, comb: 150, drops: 146, arch: 140 };
export function drawGlyph(canvas, name, t, { centre = false, colour = '#000', ratio = Math.min(devicePixelRatio || 1, 2) } = {}) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height) return;
  const w = Math.round(width * ratio), h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  const span = SPAN[name] || 100;
  const size = centre ? Math.min(w, h) * .6 / Math.max(104, span) : h / 104;
  c.setTransform(size, 0, 0, size, centre ? w / 2 - span / 2 * size : size * 1, centre ? h / 2 - 50 * size : size * 2);
  c.fillStyle = c.strokeStyle = colour;
  c.lineCap = 'round'; c.lineJoin = 'round';
  (GLYPH[name] || GLYPH.target)(c, t);
}
