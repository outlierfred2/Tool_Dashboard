(function (root) {
  'use strict';
  const OWNER = 'outlierfred2';
  const PAGES = 'https://' + OWNER + '.github.io/';
  const priority = ['universaljsonviewer', 'rubricdiffreport', 'jsonsanitizer', 'slaplayground'];
  const selfNames = new Set(['tooldashboard', 'githubdashboard']);
  const normalize = name => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  // Local starting catalog: GitHub's public API replaces it when available.
  const seed = [
    {name: 'Universal-JSON-Viewer', description: 'Inspect and navigate JSON in a browser-friendly viewer.', has_pages: true},
    {name: 'SLA-Playground', description: 'Edit SLA rubrics, compare JSON, approve changes and convert between CSV and JSON.', has_pages: true},
    {name: 'rubric-diff-report', description: 'Compare rubric versions and export readable, shareable diff reports.', has_pages: true},
    {name: 'SLA_skill', description: 'Reusable rubric-writing guidance and skills.', has_pages: false}
  ];
  // Optional manual overrides for repositories whose names do not indicate their purpose.
  // Keys are repository names (case insensitive). Example: { 'my-repo': {kind:'resource'} }
  const overrides = {
    'universal-json-viewer': {title: 'Universal JSON Viewer'},
    'sla-playground': {title: 'SLA Playground'},
    'sla_skill': {title: 'SLA Skill'}
  };
  const wordMatch = /(?:^|[^a-z0-9])(?:skills?|templates?|starter|boilerplate)(?:$|[^a-z0-9])/i;

  function classify(repo) {
    const override = overrides[repo.name.toLowerCase()] || {};
    if (override.kind) return override.kind;
    if (repo.is_template || wordMatch.test(repo.name) || (Array.isArray(repo.topics) && repo.topics.some(t => wordMatch.test(t))) ||
      /^(?:an? |the )?(?:reusable )?(?:template|skill|starter|boilerplate)\b/i.test((repo.description || '').trim())) return 'resource';
    if (repo.has_pages) return 'tool';
    return 'other';
  }

  function pageUrl(repo) {
    // A configured GitHub Pages homepage can point to a specific deployed path.
    try {
      const homepage = new URL(repo.homepage);
      if (homepage.protocol === 'https:' && homepage.hostname.toLowerCase() === OWNER + '.github.io') return homepage.href;
    } catch { /* use standard project Pages URL */ }
    return repo.name.toLowerCase() === OWNER + '.github.io' ? PAGES : PAGES + encodeURIComponent(repo.name) + '/';
  }

  function makeCatalog(repos, currentPath = '') {
    const currentName = currentPath.split('/').filter(Boolean)[0] || '';
    const excluded = new Set(selfNames);
    if (currentName && normalize(currentName) !== 'indexhtml') excluded.add(normalize(currentName));
    const seen = new Set();
    return repos.filter(repo => {
      if (!repo || typeof repo.name !== 'string' || !repo.name || repo.private || excluded.has(normalize(repo.name)) || seen.has(repo.name.toLowerCase())) return false;
      seen.add(repo.name.toLowerCase());
      return true;
    }).map(repo => {
      const kind = classify(repo);
      const repoUrl = 'https://github.com/' + OWNER + '/' + encodeURIComponent(repo.name);
      const override = overrides[repo.name.toLowerCase()] || {};
      return {
        name: repo.name,
        title: override.title || repo.name.replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, letter => letter.toUpperCase()),
        description: override.description || repo.description || (kind === 'tool' ? 'Open the deployed web tool.' : kind === 'resource' ? 'Explore this reusable repository.' : 'No GitHub Pages site is listed.'),
        kind,
        url: kind === 'tool' ? pageUrl(repo) : kind === 'resource' ? repoUrl : null,
        topics: Array.isArray(repo.topics) ? repo.topics : []
      };
    }).sort((a, b) => {
      const rank = item => {
        const index = priority.indexOf(normalize(item.name));
        return index === -1 ? priority.length : index;
      };
      return rank(a) - rank(b) || a.title.localeCompare(b.title, undefined, {sensitivity:'base'});
    });
  }

  async function fetchRepos(fetcher = fetch) {
    const repos = [];
    for (let page = 1; ; page++) {
      const response = await fetcher('https://api.github.com/users/' + OWNER + '/repos?type=owner&per_page=100&page=' + page, {
        headers: {Accept: 'application/vnd.github+json'},
        ...(typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? {signal: AbortSignal.timeout(12000)} : {})
      });
      if (!response.ok) throw new Error('GitHub returned ' + response.status);
      const batch = await response.json();
      if (!Array.isArray(batch)) throw new Error('Invalid repository response');
      repos.push(...batch);
      if (batch.length < 100) return repos;
      if (page >= 100) throw new Error('Repository pagination limit reached');
    }
  }

  const api = {OWNER, seed, makeCatalog, fetchRepos};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ToolCatalog = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
