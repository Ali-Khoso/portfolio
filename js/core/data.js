// Project data. The page draws from saved files at once, then asks GitHub for the live list.
// No token is used or needed in browser code.
const OWNER = 'Ali-Khoso';
const CACHE = 'portfolio:repos:v2';
const FRESH = 10 * 60 * 1000; // ask GitHub again after 10 minutes

export const site = { details: {}, stacks: new Map(), videos: new Map(), categories: [] };
export const manageMode = new URLSearchParams(window.location.search).get('manage') === '1';

const json = (path, fallback) => fetch(path, { cache: 'no-cache' })
  .then((response) => (response.ok ? response.json() : fallback))
  .catch(() => fallback);

export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}
const slim = (repo) => ({
  id: repo.id, name: repo.name, owner: { login: repo.owner?.login || OWNER }, default_branch: repo.default_branch || 'HEAD',
  html_url: safeUrl(repo.html_url) || `https://github.com/${OWNER}/${repo.name}`, description: repo.description || '', homepage: repo.homepage || '',
  language: repo.language || '', topics: repo.topics || [], created_at: repo.created_at || '', pushed_at: repo.pushed_at || '',
});

export const detailsOf = (repo) => site.details[repo.name] || {};
export const titleOf = (repo) => detailsOf(repo).title || repo.name.replace(/[-_]+/g, ' ').trim();
export const summaryOf = (repo) => detailsOf(repo).summary || repo.description || 'Open this project on GitHub to see the code and docs.';
export const liveOf = (repo) => safeUrl(repo.homepage) || safeUrl(detailsOf(repo).live);
export const videoOf = (repo) => site.videos.get(repo.name.toLowerCase()) || null;
export const stackOf = (repo) => site.stacks.get(repo.name.toLowerCase()) || [repo.language, ...repo.topics].filter(Boolean).slice(0, 6);

async function askGitHub() {
  const repos = [];
  for (let page = 1; page <= 30; page++) {
    const response = await fetch(`https://api.github.com/users/${OWNER}/repos?per_page=100&sort=created&direction=desc&page=${page}`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('Unexpected answer from GitHub');
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos.filter((repo) => !repo.private && !['portfolio', OWNER.toLowerCase()].includes(repo.name.toLowerCase())).map(slim);
}
const newestFirst = (list) => [...list].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

// draw(repos) runs once with saved data and again only when GitHub has something different.
export async function loadProjects(draw) {
  const [details, stacks, videos, categories, snapshot] = await Promise.all([
    json('data/project-details.json', {}), json('data/project-stack.json', {}), json('data/project-videos.json', {}), json('data/project-categories.json', []), json('data/github-snapshot.json', null),
  ]);
  site.details = details || {};
  Object.entries(stacks || {}).forEach(([name, list]) => { if (Array.isArray(list) && list.length) site.stacks.set(name.toLowerCase(), list.map(String)); });
  Object.entries(videos || {}).forEach(([name, entry]) => { if (typeof entry?.src === 'string') site.videos.set(name.toLowerCase(), entry); });
  site.categories = Array.isArray(categories) ? categories : [];

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch { /* storage may be blocked */ }
  const shipped = snapshot?.repos?.length ? { time: Date.parse(snapshot.generated_at) || 0, repos: snapshot.repos } : null;
  const best = saved?.repos?.length && (!shipped || saved.time > shipped.time) ? saved : shipped;
  let current = newestFirst((best?.repos || [...site.videos.values()].map((entry, i) => ({ id: `video-${i}`, name: entry.repo || entry.src.replace(/^.*\/|\.[^.]+$/g, '') }))).map(slim));
  if (current.length) draw(current);

  if (best === saved && saved && Date.now() - saved.time < FRESH) return;
  try {
    const live = newestFirst(await askGitHub());
    if (!live.length) return;
    try { localStorage.setItem(CACHE, JSON.stringify({ time: Date.now(), repos: live })); } catch { /* storage full or blocked */ }
    const mark = (list) => list.map((repo) => [repo.name, repo.homepage, repo.description, repo.pushed_at].join('|')).join('\n');
    if (mark(live) !== mark(current)) { current = live; draw(live); }
  } catch (error) {
    console.info('GitHub is not reachable right now, showing the saved project list.', error.message);
  }
}

// The list in data/project-categories.json decides first, then a matching GitHub topic, then keywords.
export function categoryOf(repo) {
  const { categories } = site;
  const name = repo.name.toLowerCase();
  const listed = categories.find((cat) => (cat.repos || []).some((r) => String(r).toLowerCase() === name));
  if (listed) return listed.id;
  const topics = repo.topics.map((t) => String(t).toLowerCase());
  const tagged = categories.find((cat) => topics.includes(cat.id));
  if (tagged) return tagged.id;
  const text = [repo.name, repo.description, topics.join(' ')].join(' ').toLowerCase().replace(/[-_]+/g, ' ');
  const rules = [
    ['ai-automation', /\bn8n\b|\bghl\b|gohighlevel|\bvapi\b|automation|workflow|scraper|zapier|make\.com|\bleads?\b|\bcrm\b/],
    ['llm-genai', /\bllms?\b|\brag\b|\bgpt|gemini|chatbot|langchain|generative|\bgen ?ai\b|fine ?tun|\bprompt|\bopenai\b|\bclaude\b/],
    ['ai-ml', /machine learning|\bml\b|deep learning|classifier|classification|detection|prediction|regression|neural|tensorflow|pytorch|keras|scikit|sklearn|xgboost|computer vision|\bcnn\b/],
    ['full-stack-ai', /\bai\b|agent|assistant/],
  ];
  const hit = rules.find(([id, rule]) => rule.test(text) && categories.some((cat) => cat.id === id));
  if (hit) return hit[0];
  return categories.some((cat) => cat.id === 'apps') ? 'apps' : categories[0]?.id;
}

// ---------- pictures from a repository ----------
const pictures = new Map();
const path = (value) => value.split('/').map(encodeURIComponent).join('/');
const rawRoot = (repo) => `https://raw.githubusercontent.com/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/${path(repo.default_branch)}/`;
const isPicture = (value) => /\.(?:png|jpe?g|gif|webp|avif|svg)(?:[?#].*)?$/i.test(value);
const isBadge = (url) => /(?:img\.shields\.io|badgen\.net|badge\.fury\.io|github\.com\/[^/]+\/[^/]+\/(?:actions\/)?workflows\/[^/]+\/badge\.svg)/i.test(url);
export const uploadUrl = (repo) => `https://github.com/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/upload/${path(repo.default_branch)}`;

function rank(file) {
  if (/(^|\/)(cover|thumbnail|preview|hero)\.(png|jpe?g|webp|gif|avif|svg)$/i.test(file)) return 0;
  if (/(^|\/)(screenshots?|screen-shots?)(\/|$)/i.test(file)) return 1;
  if (/(^|\/)(dashboard|home|main|overview|poster)\./i.test(file)) return 2;
  return 3;
}
function readmePicture(repo, value, embedded) {
  let source = String(value || '').trim().replace(/^<|>$/g, '').replace(/&amp;/g, '&');
  if (!source || /^(javascript|data):/i.test(source)) return null;
  const root = rawRoot(repo);
  try {
    source = source.startsWith('/') ? root + source.replace(/^\/+/, '') : new URL(source, `${root}README.md`).href;
    const blob = `https://github.com/${repo.owner.login}/${repo.name}/blob/${repo.default_branch}/`;
    if (source.startsWith(blob)) source = root + source.slice(blob.length).replace(/[?&]raw=(?:1|true)/i, '');
    const url = new URL(source);
    if (!['https:', 'http:'].includes(url.protocol) || isBadge(url.href)) return null;
    if (!isPicture(url.pathname) && !(embedded && /(?:github\.com\/user-attachments\/assets\/|user-images\.githubusercontent\.com\/)/i.test(url.href))) return null;
    return { url: url.href, path: decodeURIComponent(url.pathname.split('/').pop() || 'README picture') };
  } catch { return null; }
}
function readmePictures(repo, text) {
  const list = [];
  const push = (value, embedded) => { const item = readmePicture(repo, value, embedded); if (item) list.push(item); };
  const clean = (match) => (match[1] || match[2] || '').trim().replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, '');
  for (const match of text.matchAll(/!\[[^\]]*\]\(\s*(?:<([^>]+)>|(.+?))(?:\s+["'][^"']*["'])?\s*\)/g)) push(clean(match), true);
  for (const match of text.matchAll(/(?<!!)\[[^\]]+\]\(\s*(?:<([^>]+)>|(.+?))(?:\s+["'][^"']*["'])?\s*\)/g)) push(clean(match), false);
  for (const match of text.matchAll(/<img\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))[^>]*>/gi)) push(match[1] || match[2] || match[3], true);
  const refs = new Map();
  for (const match of text.matchAll(/^\s*\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+))/gm)) refs.set(match[1].toLowerCase(), match[2] || match[3]);
  for (const match of text.matchAll(/!\[([^\]]*)\]\[([^\]]*)\]/g)) push(refs.get((match[2] || match[1]).toLowerCase()), true);
  return list;
}
async function findPictures(repo) {
  const version = `${repo.id}:${repo.default_branch}:${repo.pushed_at}:v3`;
  const key = `portfolio:images:v3:${repo.id}`;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved?.version === version && Date.now() - saved.time < 86400000 && Array.isArray(saved.images)) return saved.images;
  } catch { /* storage may be blocked */ }
  let tree = null, failed = null;
  try {
    const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    tree = (await response.json()).tree;
    if (!Array.isArray(tree)) throw new Error('No file list');
  } catch (error) { failed = error; tree = []; }
  const files = tree.filter((entry) => entry.type === 'blob' && isPicture(entry.path) && !/(^|\/)(node_modules|\.git|\.venv|venv|vendor|build|dist)(\/|$)/i.test(entry.path))
    .map((entry) => entry.path).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map((file) => ({ url: rawRoot(repo) + path(file), path: file }));
  let fromReadme = [];
  try {
    const readme = tree.find((entry) => entry.type === 'blob' && /^readme\.(md|markdown|mdown)$/i.test(entry.path));
    const response = await fetch(rawRoot(repo) + path(readme ? readme.path : 'README.md'));
    if (response.ok) fromReadme = readmePictures(repo, await response.text());
  } catch { /* a missing README is fine */ }
  if (failed && !fromReadme.length) throw failed;
  const seen = new Set(), images = [];
  [...files.filter((file) => rank(file.path) === 0), ...fromReadme, ...files].forEach((image) => {
    const id = image.url.replace(/[?#].*$/, '');
    if (!seen.has(id)) { seen.add(id); images.push(image); }
  });
  try { localStorage.setItem(key, JSON.stringify({ version, time: Date.now(), images })); } catch { /* storage full */ }
  return images;
}
// "gallery": "screenshots" in data/project-videos.json limits a project to its screenshots/ folder.
export async function picturesOf(repo) {
  if (!pictures.has(repo.name)) pictures.set(repo.name, findPictures(repo).catch((error) => { pictures.delete(repo.name); throw error; }));
  const images = await pictures.get(repo.name);
  if (videoOf(repo)?.gallery !== 'screenshots') return images;
  const folder = `${rawRoot(repo)}screenshots/`;
  return images.filter((image) => image.url.startsWith(folder)).sort((a, b) => a.url.localeCompare(b.url));
}

// ---------- LinkedIn feed written by scripts/sync_linkedin.py ----------
export async function loadPosts() {
  const data = await json('data/linkedin-posts.json', null);
  if (!data) return [];
  const valid = (post) => {
    try {
      const url = new URL(post.url);
      return url.protocol === 'https:' && ['www.linkedin.com', 'linkedin.com', 'pk.linkedin.com'].includes(url.hostname) && /^\/(posts|feed\/update)\//.test(url.pathname);
    } catch { return false; }
  };
  const seen = new Set();
  return [...(data.synced_posts || []), ...(data.posts || [])].filter((post) => post && valid(post)).filter((post) => {
    const id = (post.url.match(/(?:activity-|urn:li:(?:share|ugcPost):)(\d+)/) || [])[1] || post.url;
    return !seen.has(id) && seen.add(id);
  }).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0)).slice(0, 6);
}
