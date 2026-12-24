// Project cards, the details window, and every number on the page that comes from GitHub.
import { $, $$, clamp, seg, soft, canHover, reduced } from '../core/motion.js';
import { addScene, refresh, view } from '../core/scroll.js';
import { drawGlyph, glyphFor } from '../core/shapes.js';
import { site, manageMode, categoryOf, detailsOf, liveOf, loadPosts, picturesOf, stackOf, summaryOf, titleOf, uploadUrl, videoOf } from '../core/data.js';

const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; };
const icon = (name) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`); svg.append(use); svg.setAttribute('aria-hidden', 'true');
  return svg;
};
export function button(label, href) {
  const link = make('a', 'btn');
  link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer';
  const round = make('span', 'btn-icon'); round.append(icon('arrow'), icon('arrow'));
  link.append(round, make('span', 'btn-label', label));
  return link;
}

const TINTS = ['sky', 'steel', 'coral', 'lime', 'sage', 'apricot'];
let cards = [];

// ---------- cards ----------
function card(repo, tint) {
  const el = make('button', 'card');
  el.type = 'button';
  el.style.setProperty('--c', `var(--${tint})`);
  const glyph = make('canvas', 'card-glyph');
  const open = make('span', 'card-open'); open.append(icon('arrow'));
  el.append(make('span', 'card-title', titleOf(repo)), make('span', 'card-note', summaryOf(repo)), glyph, open);
  el.setAttribute('aria-label', `${titleOf(repo)}. ${summaryOf(repo)} Open details.`);
  el.addEventListener('click', () => openSheet(repo));
  const item = { el, glyph, name: detailsOf(repo).glyph || glyphFor(repo.name), phase: 0, drawn: null, hover: false, spin: 0 };

  // Pointing at a card plays its demo without sound.
  const video = videoOf(repo);
  let player = null, timer = 0;
  if (video) el.classList.add('has-video');
  el.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    item.hover = true;
    if (!video) return;
    if (!player) {
      const frame = make('span', 'card-video');
      player = make('video');
      Object.assign(player, { muted: true, loop: true, playsInline: true, preload: 'none', poster: video.poster || '', tabIndex: -1 });
      player.setAttribute('aria-hidden', 'true');
      frame.append(player); el.append(frame);
      void frame.offsetWidth;
    }
    el.classList.add('playing');
    timer = setTimeout(() => { if (!player.src) player.src = video.src; if (!reduced()) player.play().catch(() => {}); }, 140);
  });
  el.addEventListener('pointerleave', () => { item.hover = false; clearTimeout(timer); el.classList.remove('playing'); player?.pause(); });
  return item;
}

function drawRows(repos) {
  const holder = $('#workRows');
  const groups = new Map(site.categories.map((cat) => [cat.id, []]));
  repos.forEach((repo) => groups.get(categoryOf(repo))?.push(repo));
  cards = [];
  const fragment = document.createDocumentFragment();
  let shift = 0;
  site.categories.forEach((cat) => {
    const list = groups.get(cat.id);
    if (!list?.length) return;
    const row = make('section', 'work-row');
    row.id = `projects-${cat.id}`;
    const side = make('div', 'work-side');
    side.append(make('p', 'tag', cat.title), make('h3', '', cat.statement || cat.blurb || cat.title), make('p', 'work-count', `${list.length} ${list.length === 1 ? 'project' : 'projects'}`));
    const grid = make('div', 'work-grid');
    list.forEach((repo, i) => {
      const item = card(repo, TINTS[(i + Math.floor(i / 3) + shift) % TINTS.length]);
      cards.push(item); grid.append(item.el);
    });
    shift += 2;
    row.append(side, grid);
    fragment.append(row);
  });
  holder.replaceChildren(fragment);
  refresh();
}

export function initWork() {
  const wide = canHover();
  addScene($('#workRows'), {
    margin: .3,
    measure() {
      cards.forEach((item) => {
        item.el.style.transform = '';
        const box = item.el.getBoundingClientRect();
        item.top = box.top + window.scrollY; item.height = box.height; item.lean = (box.left + box.width / 2) / view.vw - .66;
        item.drawn = null; item.k = -1;
      });
    },
    update({ y, vh, dt }) {
      cards.forEach((item) => {
        const near = item.top + item.height + vh * .2 > y && item.top - vh * .3 < y + vh;
        if (!near) return;
        // Cards swing up from below and flatten out.
        const k = reduced() ? 0 : 1 - soft(seg(y + vh, item.top - vh * .04, item.top + vh * .4));
        if (Math.abs(k - item.k) > .001) {
          item.k = k;
          item.el.style.transform = k > .001 ? `perspective(900px) translateY(${k * 60}px) rotateX(${k * -44}deg) rotateY(${item.lean * k * -46}deg) rotateZ(${item.lean * k * 10}deg)` : '';
          item.el.style.opacity = clamp(1.15 - k * 1.1);
        }
        if (item.hover) item.spin += dt * .5;
        const phase = item.spin + (reduced() ? 0 : ((y + vh * .5 - item.top) / vh) * (wide ? .8 : .6));
        if (item.drawn === null || Math.abs(phase - item.drawn) > .003) { item.drawn = phase; drawGlyph(item.glyph, item.name, phase); }
      });
    },
  });
  $$('[data-glyph]').forEach((canvas) => {
    let start = 0;
    addScene(canvas, { update({ time }) { if (!start) start = time; if (start === time || !reduced()) drawGlyph(canvas, canvas.dataset.glyph, (time - start) * .22, { centre: true }); } });
  });
  if (manageMode) $('#workRows').before(make('p', 'work-hint', 'Image manager: open a project, choose Add image on GitHub, sign in there and commit your picture. Refresh this page to see it.'));
}

// ---------- numbers, desk and folder names ----------
const TOOL = { n8n: /n8n/i, gohighlevel: /gohighlevel/i, python: /^python$/i, react: /^react$/i, vapi: /^vapi$/i, postgresql: /^postgresql$/i };
function ago(date) {
  const days = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 86400000));
  if (!Number.isFinite(days)) return '';
  return days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 30 ? `${days} days ago` : new Date(date).toLocaleDateString('en', { month: 'short', year: 'numeric' });
}
function drawNumbers(repos) {
  $$('[data-count="projects"]').forEach((el) => { el.textContent = el.dataset.final = String(repos.length); });
  const thisYear = repos.filter((repo) => repo.created_at.startsWith('2026')).length;
  if (thisYear) $$('[data-count="year-2026"]').forEach((el) => { el.textContent = String(thisYear); });
  $$('[data-tool]').forEach((el) => {
    const rule = TOOL[el.dataset.tool];
    const n = repos.filter((repo) => stackOf(repo).some((name) => rule.test(name))).length;
    if (n) $('b', el).textContent = `${n} ${n === 1 ? 'project' : 'projects'}`;
  });
  // One dot per project; the darker the dot, the more recent the last push.
  const dots = $('#deskDots');
  dots.replaceChildren(...[...repos].sort((a, b) => a.pushed_at.localeCompare(b.pushed_at)).slice(-35).map((repo, i) => {
    const dot = make('i'), days = (Date.now() - Date.parse(repo.pushed_at)) / 86400000;
    dot.style.setProperty('--i', i);
    dot.style.background = days < 14 ? '#111' : days < 60 ? '#5a5a5a' : days < 130 ? '#a9a9a9' : '#dedede';
    return dot;
  }));
  const shots = repos.filter((repo) => videoOf(repo)?.poster).slice(0, 4);
  $('#deskShots').replaceChildren(...shots.map((repo, i) => {
    const el = make('button', 'desk-shot');
    el.type = 'button';
    el.style.setProperty('--c', ['#dcebfa', '#eaf8b8', '#fde3c4', '#dbe8db'][i % 4]);
    const frame = make('span'), image = make('img');
    Object.assign(image, { src: videoOf(repo).poster, alt: '', loading: 'lazy', width: 1280, height: 720 });
    frame.append(image);
    el.append(frame, make('em', '', site.categories.find((cat) => cat.id === categoryOf(repo))?.title.replace(/ \(.*/, '') || 'Project'), make('b', '', titleOf(repo)), make('small', '', `Added ${ago(repo.created_at)}`));
    el.addEventListener('click', () => openSheet(repo));
    return el;
  }));
  if (repos[0]) $('#deskToastText').textContent = `${titleOf(repos[0])} · ${ago(repos[0].created_at)}`;
}

let shape = '';
export function drawProjects(repos) {
  drawNumbers(repos);
  const next = repos.map((repo) => [repo.name, repo.description].join('|')).join('\n');
  if (next !== shape) { shape = next; drawRows(repos); }
  refresh();
}

// ---------- details window ----------
const sheet = {};
let items = [], index = 0, request = 0, returnTo = null;
function show(next) {
  if (!items.length) return;
  index = (next + items.length) % items.length;
  const item = items[index];
  const isVideo = item.type === 'video';
  sheet.message.textContent = '';
  sheet.video.hidden = !isVideo; sheet.image.hidden = isVideo; sheet.sound.hidden = !isVideo || !item.audio || !sheet.video.muted;
  if (isVideo) {
    if (sheet.video.dataset.src !== item.url) { sheet.video.dataset.src = item.url; sheet.video.poster = item.poster || ''; sheet.video.src = item.url; }
    if (!reduced()) sheet.video.play().catch(() => {});
    else sheet.video.controls = true;
  } else {
    sheet.video.pause();
    sheet.image.src = item.url;
    sheet.image.alt = `${sheet.title.textContent}, picture: ${item.path.split('/').pop()}`;
  }
  const photos = items.filter((entry) => entry.type !== 'video').length;
  sheet.count.textContent = isVideo ? 'Demo video' : `${items.slice(0, index + 1).filter((entry) => entry.type !== 'video').length} / ${photos}`;
  $$('button', sheet.thumbs).forEach((thumb, i) => {
    thumb.setAttribute('aria-pressed', String(i === index));
    if (i === index) sheet.thumbs.scrollTo({ left: thumb.offsetLeft - sheet.thumbs.clientWidth / 2 + thumb.clientWidth / 2, behavior: reduced() ? 'auto' : 'smooth' });
  });
}
function thumbs() {
  sheet.thumbs.replaceChildren(...items.map((item, i) => {
    const el = make('button'), image = make('img');
    el.type = 'button';
    el.setAttribute('aria-label', item.type === 'video' ? 'Demo video' : `Picture ${i}: ${item.path.split('/').pop()}`);
    Object.assign(image, { src: item.type === 'video' ? item.poster || '' : item.url, alt: '', loading: 'lazy' });
    el.append(image);
    if (item.type === 'video') el.append(icon('play'));
    el.addEventListener('click', () => show(i));
    return el;
  }));
  const many = items.length > 1;
  sheet.thumbs.hidden = sheet.prev.hidden = sheet.next.hidden = !many;
}
async function openSheet(repo) {
  const ticket = ++request;
  const video = videoOf(repo), details = detailsOf(repo), live = liveOf(repo);
  returnTo = document.activeElement;
  sheet.tag.textContent = site.categories.find((cat) => cat.id === categoryOf(repo))?.title || 'Project';
  sheet.title.textContent = titleOf(repo);
  sheet.summary.textContent = summaryOf(repo);
  sheet.points.replaceChildren(...(details.points || []).map((text) => make('li', '', text)));
  sheet.stack.replaceChildren(...stackOf(repo).map((text) => make('li', '', text)));
  sheet.links.replaceChildren(button('View the code', repo.html_url), ...(live ? [button('Open live site', live)] : []), ...(manageMode ? [button('Add image on GitHub', uploadUrl(repo))] : []));
  items = video ? [{ type: 'video', url: video.src, poster: video.poster, audio: video.audio, path: 'Demo video' }] : [];
  sheet.video.muted = true; sheet.video.controls = false; sheet.video.loop = true;
  sheet.image.removeAttribute('src'); sheet.image.hidden = true; sheet.video.hidden = true; sheet.sound.hidden = true;
  sheet.count.textContent = '';
  thumbs();
  if (!sheet.el.open) sheet.el.showModal();
  sheet.body.scrollTop = 0;
  if (video) show(0); else sheet.message.textContent = 'Looking for pictures on GitHub…';
  try {
    const images = await picturesOf(repo);
    if (ticket !== request) return;
    items = items.concat(images);
    thumbs();
    if (!items.length) sheet.message.textContent = 'No pictures in this repository yet.';
    else if (!video) show(0);
    else show(index);
  } catch {
    if (ticket === request && !video) sheet.message.textContent = 'GitHub is busy right now, so the pictures could not load. The code link still works.';
  }
}
export function initSheet() {
  Object.assign(sheet, { el: $('#sheet'), body: $('.sheet-body'), video: $('#sheetVideo'), image: $('#sheetImage'), message: $('#sheetMessage'), sound: $('#sheetSound'), count: $('#sheetCount'), thumbs: $('#sheetThumbs'), prev: $('#sheetPrev'), next: $('#sheetNext'), tag: $('#sheetTag'), title: $('#sheetTitle'), summary: $('#sheetSummary'), points: $('#sheetPoints'), stack: $('#sheetStack'), links: $('#sheetLinks') });
  $('#sheetClose').addEventListener('click', () => sheet.el.close());
  sheet.prev.addEventListener('click', () => show(index - 1));
  sheet.next.addEventListener('click', () => show(index + 1));
  // Sound starts the narration from the beginning.
  sheet.sound.addEventListener('click', () => { sheet.video.muted = false; sheet.video.loop = false; sheet.video.controls = true; sheet.video.currentTime = 0; sheet.video.play().catch(() => {}); sheet.sound.hidden = true; });
  sheet.image.addEventListener('error', () => { if (sheet.image.getAttribute('src')) sheet.message.textContent = 'This picture could not load.'; });
  sheet.el.addEventListener('click', (event) => { if (event.target === sheet.el) sheet.el.close(); });
  sheet.el.addEventListener('close', () => { request++; sheet.video.pause(); returnTo?.focus?.({ preventScroll: true }); });
  sheet.el.addEventListener('keydown', (event) => {
    if (event.target === sheet.video) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); show(index - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); show(index + 1); }
  });
}

// ---------- LinkedIn ----------
export async function initFeed() {
  const holder = $('#linkedinFeed');
  if (manageMode) $('#linkedinManage').hidden = false;
  const posts = await loadPosts();
  if (!posts.length) { holder.append(make('p', 'feed-empty', 'My latest posts are on my LinkedIn profile.')); return; }
  holder.classList.toggle('single', posts.length === 1);
  holder.append(...posts.map((post, i) => {
    const el = make('article', 'post');
    el.style.setProperty('--c', `var(--${['sky', 'apricot', 'sage', 'lime', 'steel', 'coral'][i % 6]})`);
    const date = post.date && !Number.isNaN(Date.parse(post.date)) ? new Date(post.date).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' }) : 'LinkedIn post';
    const text = make('div');
    text.append(make('p', 'tag', date), make('h3', '', String(post.title || 'LinkedIn post')));
    const more = make('div');
    more.append(make('p', '', String(post.excerpt || 'Read the full post on LinkedIn.')), button('Read on LinkedIn', post.url));
    el.append(text, more);
    return el;
  }));
  refresh();
}
