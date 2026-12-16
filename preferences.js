(function (root) {
  'use strict';
  const key = 'tool-dashboard-preferences-v1';
  const filters = new Set(['all', 'tool', 'quicklink', 'resource']);

  function makeQuicklink(value) {
    if (!value || typeof value.title !== 'string' || typeof value.url !== 'string') return null;
    const title = value.title.trim();
    if (!title) return null;
    try {
      const url = new URL(value.url.trim());
      if (!['https:', 'http:'].includes(url.protocol)) return null;
      const description = typeof value.description === 'string' ? value.description.trim() : '';
      return {title, url: url.href, description: description || url.hostname, kind: 'quicklink', topics: []};
    } catch {
      return null;
    }
  }

  function normalize(value) {
    return {
      filter: filters.has(value?.filter) ? value.filter : 'all',
      quicklinks: Array.isArray(value?.quicklinks) ? value.quicklinks.map(makeQuicklink).filter(Boolean) : []
    };
  }

  function load(storage) {
    try {
      return normalize(JSON.parse((storage ?? root.localStorage).getItem(key)));
    } catch {
      return normalize(null);
    }
  }

  function save(value, storage) {
    try {
      (storage ?? root.localStorage).setItem(key, JSON.stringify(normalize(value)));
      return true;
    } catch {
      return false;
    }
  }

  const api = {makeQuicklink, load, save};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashboardPreferences = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
