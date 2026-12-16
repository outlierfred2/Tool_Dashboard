const test = require('node:test');
const assert = require('node:assert/strict');
const {makeQuicklink, load, save} = require('../preferences.js');

function memoryStorage() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value)
  };
}

test('defaults to All and no personal quicklinks on first visit', () => {
  assert.deepEqual(load(memoryStorage()), {filter: 'all', quicklinks: []});
});

test('personal links and every filter choice survive reload independently of the catalog cache', () => {
  const storage = memoryStorage();
  storage.setItem('tool-dashboard-catalog-v1', 'existing cache');
  const link = makeQuicklink({title: 'My docs', url: 'https://example.com/docs', description: 'Work'});
  for (const filter of ['tool', 'quicklink', 'resource', 'all']) {
    assert.equal(save({filter, quicklinks: [link]}, storage), true);
    assert.deepEqual(load(storage), {filter, quicklinks: [link]});
  }
  assert.equal(storage.getItem('tool-dashboard-catalog-v1'), 'existing cache');
});

test('edits and deletions persist without changing the saved filter', () => {
  const storage = memoryStorage();
  const link = makeQuicklink({title: 'Old', url: 'https://example.com'});
  const preferences = {filter: 'quicklink', quicklinks: [link]};
  save(preferences, storage);
  const edited = load(storage);
  edited.quicklinks[0] = makeQuicklink({title: 'New', url: 'https://example.org'});
  save(edited, storage);
  assert.equal(load(storage).quicklinks[0].title, 'New');
  edited.quicklinks = [];
  save(edited, storage);
  assert.deepEqual(load(storage), {filter: 'quicklink', quicklinks: []});
});

test('quicklinks trim inputs and use hostname if description is omitted', () => {
  assert.deepEqual(makeQuicklink({title: '  Docs  ', url: ' https://example.com ', description: ' '}), {
    title: 'Docs', url: 'https://example.com/', description: 'example.com', kind: 'quicklink', topics: []
  });
});

test('rejects unsafe URLs, relative URLs, malformed entries, and blank names', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,hello', 'file:///tmp/test', '/docs', 'not a URL']) {
    assert.equal(makeQuicklink({title: 'Test', url}), null);
  }
  assert.equal(makeQuicklink({title: '   ', url: 'https://example.com'}), null);
  assert.equal(makeQuicklink(null), null);
});

test('handles corrupt, invalid, and unavailable local storage', () => {
  const storage = memoryStorage();
  storage.setItem('tool-dashboard-preferences-v1', '{bad json');
  assert.deepEqual(load(storage), {filter: 'all', quicklinks: []});
  storage.setItem('tool-dashboard-preferences-v1', JSON.stringify({
    filter: 'invalid', quicklinks: [null, {title: 'Unsafe', url: 'javascript:alert(1)'}, {title: 'Valid', url: 'https://example.com'}]
  }));
  const recovered = load(storage);
  assert.equal(recovered.filter, 'all');
  assert.equal(recovered.quicklinks.length, 1);
  const blocked = {getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); }};
  assert.deepEqual(load(blocked), {filter: 'all', quicklinks: []});
  assert.equal(save(recovered, blocked), false);
});
