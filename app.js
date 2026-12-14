'use strict';
const {seed, makeCatalog, fetchRepos} = ToolCatalog;
const storageKey = 'tool-dashboard-catalog-v1';
const cacheLifetime = 30 * 60 * 1000;
const sections = document.querySelector('#sections');
const statusLine = document.querySelector('#sync-status');
const refresh = document.querySelector('#refresh');
const search = document.querySelector('#search');
const filters = [...document.querySelectorAll('.filter')];

// Add additional external shortcuts here.
const quicklinks = [
  {
    title: 'Code Rubric Diffs bin',
    description: 'Google Drive',
    kind: 'quicklink',
    url: 'https://drive.google.com/drive/u/0/folders/1XrooaU0knnBNgDqfkCVzTJTEQ76i6NRB',
    topics: []
  },
  {
    title: 'Super Extension',
    description: 'Chrome Web Store · Text Formatting Fixer',
    kind: 'quicklink',
    url: 'https://chromewebstore.google.com/detail/text-formatting-fixer/mddjidnnaeijdhpdngfjdkjilbdllbgg',
    topics: []
  }
];

const groups = [
  {kind: 'tool', title: 'Tools'},
  {kind: 'quicklink', title: 'Quicklinks'},
  {kind: 'resource', title: 'Skills & templates'},
  {kind: 'other', title: 'Other repositories'}
];
const icons = {
  tool: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  resource: '<path d="M5 4h10l4 4v12H5zM15 4v5h4M9 13h6M9 16h6"/>',
  other: '<path d="M5 5h14v14H5zM9 5v14M5 15h14"/>'
};
let cached;
try {
  const value = JSON.parse(localStorage.getItem(storageKey));
  if (value && Array.isArray(value.repos) && Number.isFinite(value.time)) cached = value;
} catch { /* storage unavailable */ }
let repos = cached ? cached.repos : seed;
let filter = 'all';
let busy = false;

function create(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content !== undefined) el.textContent = content;
  return el;
}

function card(item) {
  const el = create(item.url ? 'a' : 'article', 'card ' + item.kind);
  if (item.url) {
    el.href = item.url;
    el.target = '_blank';
    el.rel = 'noopener noreferrer';
    el.setAttribute('aria-label', item.title + (item.kind === 'tool' ? ' — launch app' : ' — open repository'));
  }
  const header = create('div', 'card-header');
  const icon = create('span', 'card-icon');
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' + icons[item.kind] + '</svg>';
  header.append(icon, create('span', 'type-tag', item.kind === 'tool' ? 'Web app' : item.kind === 'resource' ? 'Resource' : 'Not deployed'));
  const title = create('h3', '', item.title);
  const desc = create('p', 'card-description', item.description);
  const bottom = create('div', 'card-bottom');
  bottom.append(create('span', 'repo-name', item.name), create('span', 'card-action', item.kind === 'tool' ? 'Launch ↗' : item.kind === 'resource' ? 'View repo ↗' : 'No site yet'));
  el.append(header, title, desc, bottom);
  return el;
}

function quicklinkCard(item) {
  const el = create('a', 'quicklink-card');
  el.href = item.url;
  el.target = '_blank';
  el.rel = 'noopener noreferrer';
  const icon = create('span', 'quicklink-icon');
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const text = create('div', 'quicklink-text');
  text.append(create('h3', '', item.title), create('span', '', item.description));
  const arrow = create('span', 'card-action', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  el.append(icon, text, arrow);
  return el;
}

function render() {
  const catalog = [...makeCatalog(repos, location.hostname === 'outlierfred2.github.io' ? location.pathname : ''), ...quicklinks];
  document.querySelector('#count-all').textContent = catalog.length;
  for (const kind of ['tool', 'resource', 'quicklink']) document.querySelector('#count-' + kind).textContent = catalog.filter(r => r.kind === kind).length;
  const query = search.value.trim().toLowerCase();
  const visible = catalog.filter(r => (filter === 'all' || r.kind === filter) && (!query || [r.title, r.name, r.description, ...r.topics].join(' ').toLowerCase().includes(query)));
  sections.replaceChildren();
  for (const group of groups) {
    const items = visible.filter(r => r.kind === group.kind);
    if (!items.length) continue;
    const section = create('section', 'group');
    const heading = create('div', 'group-heading');
    heading.append(create('h2', '', group.title));
    const grid = create('div', 'card-grid');
    grid.append(...items.map(group.kind === 'quicklink' ? quicklinkCard : card));
    section.append(heading, grid);
    sections.append(section);
  }
  document.querySelector('#empty').hidden = visible.length !== 0;
}

function message(text) { statusLine.textContent = text; }
async function sync() {
  if (busy) return;
  busy = true;
  refresh.disabled = true;
  refresh.setAttribute('aria-busy', 'true');
  message('Syncing…');
  try {
    const fresh = await fetchRepos();
    repos = fresh;
    cached = {repos: fresh, time: Date.now()};
    try { localStorage.setItem(storageKey, JSON.stringify(cached)); } catch { /* keep in memory */ }
    render();
    message('Synced · ' + new Date(cached.time).toLocaleString([], {dateStyle:'medium', timeStyle:'short'}));
  } catch {
    message(cached ? 'Offline · Cached catalog' : 'Offline · Starter catalog (links unverified)');
  } finally {
    busy = false;
    refresh.disabled = false;
    refresh.removeAttribute('aria-busy');
  }
}

for (const button of filters) button.addEventListener('click', () => {
  filter = button.dataset.filter;
  for (const b of filters) {
    const selected = b === button;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-pressed', String(selected));
  }
  render();
});
search.addEventListener('input', render);
refresh.addEventListener('click', sync);
render();
if (cached && Date.now() - cached.time < cacheLifetime) {
  message('Synced · ' + new Date(cached.time).toLocaleString([], {dateStyle:'medium', timeStyle:'short'}));
} else {
  sync();
}
