'use strict';
const {seed, makeCatalog, fetchRepos} = ToolCatalog;
const storageKey = 'tool-dashboard-catalog-v1';
const cacheLifetime = 30 * 60 * 1000;
const sections = document.querySelector('#sections');
const statusLine = document.querySelector('#sync-status');
const refresh = document.querySelector('#refresh');
const search = document.querySelector('#search');
const filters = [...document.querySelectorAll('.filter')];
const preferences = DashboardPreferences.load();
const quicklinkDialog = document.querySelector('#quicklink-dialog');
const quicklinkForm = document.querySelector('#quicklink-form');
const quicklinkTitle = document.querySelector('#quicklink-title');
const quicklinkUrl = document.querySelector('#quicklink-url');
const quicklinkDescription = document.querySelector('#quicklink-description');
let editingLink = null;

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
let busy = false;

function create(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content !== undefined) el.textContent = content;
  return el;
}

function newTabLink(item, label) {
  const link = create('a', 'card-action new-tab-link', label);
  link.href = item.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.title = `Open ${item.title} in a new tab`;
  link.setAttribute('aria-label', link.title);
  return link;
}

function card(item) {
  const el = create('article', 'card ' + item.kind);
  const header = create('div', 'card-header');
  const icon = create('span', 'card-icon');
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' + icons[item.kind] + '</svg>';
  header.append(icon, create('span', 'type-tag', item.kind === 'tool' ? 'Web app' : item.kind === 'resource' ? 'Resource' : 'Not deployed'));
  const title = create('h3');
  if (item.url) {
    const link = create('a', 'card-link', item.title);
    link.href = item.url;
    link.rel = 'noreferrer';
    title.append(link);
  } else {
    title.textContent = item.title;
  }
  const desc = create('p', 'card-description', item.description);
  const bottom = create('div', 'card-bottom');
  const action = item.url
    ? newTabLink(item, item.kind === 'tool' ? 'Launch ↗' : 'View repo ↗')
    : create('span', 'card-action', 'No site yet');
  bottom.append(create('span', 'repo-name', item.name), action);
  el.append(header, title, desc, bottom);
  return el;
}

function quicklinkCard(item) {
  const el = create('a', 'quicklink-anchor card-link');
  el.href = item.url;
  el.rel = 'noreferrer';
  const icon = create('span', 'quicklink-icon');
  icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const text = create('div', 'quicklink-text');
  text.append(create('h3', '', item.title), create('span', '', item.description));
  el.append(icon, text);
  const wrapper = create('div', 'quicklink-card');
  wrapper.append(el, newTabLink(item, '↗'));
  const index = preferences.quicklinks.indexOf(item);
  if (index === -1) return wrapper;
  const actions = create('div', 'quicklink-actions');
  const edit = quicklinkAction('Edit', item, '<path d="m13 6 5 5M4 20l5-1L20 8l-5-5L4 14z"/>', () => openQuicklinkDialog(item));
  const remove = quicklinkAction('Remove', item, '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', () => {
    if (!window.confirm('Remove “' + item.title + '” from your quick links?')) return;
    preferences.quicklinks = preferences.quicklinks.filter(link => link !== item);
    savePreferences();
    render();
    document.querySelector('#add-quicklink')?.focus();
  });
  actions.append(edit, remove);
  wrapper.append(actions);
  return wrapper;
}

function quicklinkAction(label, item, icon, onClick) {
  const button = create('button', 'quicklink-action');
  button.type = 'button';
  button.title = label + ' ' + item.title;
  button.setAttribute('aria-label', button.title);
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' + icon + '</svg>';
  button.addEventListener('click', onClick);
  return button;
}

function savePreferences() {
  document.querySelector('#preferences-status').textContent = DashboardPreferences.save(preferences)
    ? '' : 'Browser storage unavailable. Preferences will not be saved after reload.';
}

function openQuicklinkDialog(item = null) {
  editingLink = item;
  quicklinkForm.reset();
  quicklinkTitle.setCustomValidity('');
  quicklinkUrl.setCustomValidity('');
  document.querySelector('#quicklink-dialog-title').textContent = item ? 'Edit quick link' : 'Add quick link';
  if (item) {
    quicklinkTitle.value = item.title;
    quicklinkUrl.value = item.url;
    quicklinkDescription.value = item.description;
  }
  quicklinkDialog.showModal();
}

quicklinkTitle.addEventListener('input', () => quicklinkTitle.setCustomValidity(''));
quicklinkUrl.addEventListener('input', () => quicklinkUrl.setCustomValidity(''));
document.querySelector('#quicklink-cancel').addEventListener('click', () => quicklinkDialog.close());
quicklinkForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!quicklinkTitle.value.trim()) {
    quicklinkTitle.setCustomValidity('Enter a name.');
    quicklinkTitle.reportValidity();
    return;
  }
  const item = DashboardPreferences.makeQuicklink({
    title: quicklinkTitle.value,
    url: quicklinkUrl.value,
    description: quicklinkDescription.value
  });
  if (!item) {
    quicklinkUrl.setCustomValidity('Enter a valid HTTP or HTTPS URL.');
    quicklinkUrl.reportValidity();
    return;
  }
  const index = preferences.quicklinks.indexOf(editingLink);
  if (index === -1) preferences.quicklinks.push(item);
  else preferences.quicklinks[index] = item;
  savePreferences();
  if (!matchesSearch(item, search.value.trim().toLowerCase())) search.value = '';
  quicklinkDialog.close();
  render();
  document.querySelector('#add-quicklink')?.focus();
});

function matchesSearch(item, query) {
  return !query || [item.title, item.name, item.description, item.url, ...item.topics].join(' ').toLowerCase().includes(query);
}

function render() {
  const catalog = [...makeCatalog(repos, location.hostname === 'outlierfred2.github.io' ? location.pathname : ''), ...quicklinks, ...preferences.quicklinks];
  document.querySelector('#count-all').textContent = catalog.length;
  for (const kind of ['tool', 'resource', 'quicklink']) document.querySelector('#count-' + kind).textContent = catalog.filter(r => r.kind === kind).length;
  const query = search.value.trim().toLowerCase();
  const visible = catalog.filter(r => (preferences.filter === 'all' || r.kind === preferences.filter) && matchesSearch(r, query));
  sections.replaceChildren();
  for (const group of groups) {
    const items = visible.filter(r => r.kind === group.kind);
    const showQuicklinkControls = group.kind === 'quicklink' && ['all', 'quicklink'].includes(preferences.filter);
    if (!items.length && !showQuicklinkControls) continue;
    const section = create('section', 'group');
    const heading = create('div', 'group-heading');
    heading.append(create('h2', '', group.title));
    if (showQuicklinkControls) {
      const add = create('button', 'secondary-button', '+ Add quick link');
      add.id = 'add-quicklink';
      add.type = 'button';
      add.addEventListener('click', () => openQuicklinkDialog());
      heading.append(add);
    }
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
  message('');
  try {
    const fresh = await fetchRepos();
    repos = fresh;
    cached = {repos: fresh, time: Date.now()};
    try { localStorage.setItem(storageKey, JSON.stringify(cached)); } catch { /* keep in memory */ }
    render();
  } catch {
    message(cached ? 'Offline · Cached catalog' : 'Offline · Starter catalog (links unverified)');
  } finally {
    busy = false;
    refresh.disabled = false;
    refresh.removeAttribute('aria-busy');
  }
}

function updateFilterButtons() {
  for (const b of filters) {
    const selected = b.dataset.filter === preferences.filter;
    b.classList.toggle('active', selected);
    b.setAttribute('aria-pressed', String(selected));
  }
}
for (const button of filters) button.addEventListener('click', () => {
  preferences.filter = button.dataset.filter;
  savePreferences();
  updateFilterButtons();
  render();
});
updateFilterButtons();
search.addEventListener('input', render);
refresh.addEventListener('click', sync);
render();
if (!cached || Date.now() - cached.time >= cacheLifetime) {
  sync();
}
