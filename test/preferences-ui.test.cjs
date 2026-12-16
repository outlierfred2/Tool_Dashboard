const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ToolCatalog = require('../catalog.js');
const app = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
const preferenceScript = fs.readFileSync(path.join(__dirname, '../preferences.js'), 'utf8');

function setup(storage) {
  function element(tag = 'div') {
    return {
      tag, children: [], attributes: {}, dataset: {}, events: {}, value: '', textContent: '',
      classList: {toggle(name, value) { this[name] = value; }},
      append(...children) { this.children.push(...children); },
      replaceChildren() { this.children = []; },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; },
      addEventListener(name, fn) { this.events[name] = fn; },
      click() { this.events.click?.(); },
      focus() {},
      setCustomValidity(message) { this.validation = message; },
      reportValidity() {},
      showModal() { this.open = true; },
      close() { this.open = false; }
    };
  }
  const ids = new Map();
  const buttons = ['all', 'tool', 'quicklink', 'resource'].map(filter => {
    const button = element('button');
    button.dataset.filter = filter;
    return button;
  });
  function find(root, predicate) {
    if (predicate(root)) return root;
    for (const child of root.children) {
      const result = find(child, predicate);
      if (result) return result;
    }
  }
  function query(selector) {
    const id = selector.slice(1);
    if (id === 'add-quicklink') return find(ids.get('sections'), el => el.id === id);
    if (!ids.has(id)) ids.set(id, element());
    return ids.get(id);
  }
  const form = query('#quicklink-form');
  const fields = ['#quicklink-title', '#quicklink-url', '#quicklink-description'].map(query);
  form.reset = () => fields.forEach(field => { field.value = ''; });
  const document = {createElement: element, querySelector: query, querySelectorAll: () => buttons};
  const localStorage = {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)};
  storage.set('tool-dashboard-catalog-v1', JSON.stringify({repos: ToolCatalog.seed, time: Date.now()}));
  const context = vm.createContext({
    ToolCatalog, document, localStorage, URL, location: {hostname: 'localhost'}, window: {confirm: () => true}
  });
  vm.runInContext(preferenceScript, context);
  vm.runInContext(app, context);
  return {
    select: filter => buttons.find(b => b.dataset.filter === filter).click(),
    active: () => buttons.find(b => b.attributes['aria-pressed'] === 'true')?.dataset.filter,
    titles: () => query('#sections').children.map(section => section.children[0].children[0].textContent),
    count: () => query('#count-quicklink').textContent,
    add: () => query('#add-quicklink').click(),
    dialog: query('#quicklink-dialog'),
    enter: (title, url, description = '') => {
      fields[0].value = title;
      fields[1].value = url;
      fields[2].value = description;
      form.events.submit({preventDefault() {}});
    },
    action: label => find(query('#sections'), el => el.title === label)?.click(),
    hasAction: label => Boolean(find(query('#sections'), el => el.title === label)),
    cardLink: (url, className) => find(query('#sections'), el =>
      el.href === url && el.className?.split(' ').includes(className)),
    search: value => {
      query('#search').value = value;
      query('#search').events.input();
    }
  };
}

test('dashboard restores the selected filter and active button on reload', () => {
  const storage = new Map();
  let ui = setup(storage);
  assert.equal(ui.active(), 'all');
  for (const [filter, heading] of [['tool', 'Tools'], ['quicklink', 'Quicklinks'], ['resource', 'Skills & templates']]) {
    ui.select(filter);
    ui = setup(storage);
    assert.equal(ui.active(), filter);
    assert.deepEqual(ui.titles(), [heading]);
  }
});

test('tool, resource, and quicklink cards offer separate current-tab and new-tab links', () => {
  const ui = setup(new Map());
  ui.add();
  ui.enter('My docs', 'https://example.com/');
  for (const [url, label] of [
    ['https://outlierfred2.github.io/Universal-JSON-Viewer/', 'Launch ↗'],
    ['https://github.com/outlierfred2/SLA_skill', 'View repo ↗'],
    ['https://example.com/', '↗']
  ]) {
    const card = ui.cardLink(url, 'card-link');
    const launch = ui.cardLink(url, 'new-tab-link');
    assert.equal(card.tag, 'a');
    assert.equal(card.target, undefined);
    assert.equal(launch.tag, 'a');
    assert.equal(launch.target, '_blank');
    assert.equal(launch.textContent, label);
    assert.match(launch.attributes['aria-label'], /in a new tab$/);
  }
});

test('personal links appear in counts and search, and can be edited and removed after reload', () => {
  const storage = new Map();
  let ui = setup(storage);
  ui.select('quicklink');
  assert.equal(ui.count(), 2);
  ui.add();
  assert.equal(ui.dialog.open, true);
  ui.enter('My docs', 'https://example.com', 'Work');
  assert.equal(ui.dialog.open, false);
  assert.equal(ui.count(), 3);
  ui = setup(storage);
  assert.equal(ui.active(), 'quicklink');
  assert.equal(ui.count(), 3);
  assert.equal(ui.hasAction('Edit My docs'), true);
  assert.equal(ui.hasAction('Remove Super Extension'), false);
  ui.search('nothing matches');
  assert.equal(ui.hasAction('Edit My docs'), false);
  ui.search('my docs');
  ui.action('Edit My docs');
  ui.enter('New docs', 'https://example.org');
  assert.equal(ui.hasAction('Edit New docs'), true);
  ui = setup(storage);
  ui.action('Remove New docs');
  assert.equal(ui.count(), 2);
  ui = setup(storage);
  assert.equal(ui.count(), 2);
  assert.equal(ui.active(), 'quicklink');
});
