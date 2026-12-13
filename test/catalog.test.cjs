const test = require('node:test');
const assert = require('node:assert/strict');
const {makeCatalog, fetchRepos, seed} = require('../catalog.js');

test('Pages tools use deployed URLs, resources use repository links, other repos are not launchable', () => {
  const rows = makeCatalog([
    {name:'Universal-JSON-Viewer', has_pages:true},
    {name:'SLA_skill', has_pages:false},
    {name:'Example', is_template:true, has_pages:true},
    {name:'another', topics:['template']},
    {name:'backend', has_pages:false},
    {name:'custom', has_pages:true, homepage:'https://outlierfred2.github.io/custom/app/'},
    {name:'evil', has_pages:true, homepage:'https://example.org/'}
  ]);
  const get = name => rows.find(row => row.name === name);
  assert.equal(get('Universal-JSON-Viewer').url, 'https://outlierfred2.github.io/Universal-JSON-Viewer/');
  assert.equal(get('SLA_skill').url, 'https://github.com/outlierfred2/SLA_skill');
  assert.equal(get('Example').kind, 'resource');
  assert.equal(get('another').kind, 'resource');
  assert.equal(get('backend').url, null);
  assert.equal(get('custom').url, 'https://outlierfred2.github.io/custom/app/');
  assert.equal(get('evil').url, 'https://outlierfred2.github.io/evil/');
});

test('exclude dashboard aliases, private repos and duplicates', () => {
  const rows = makeCatalog([...seed, {name:'Tool_Dashboard',has_pages:true},{name:'tool-dashboard'},{name:'GitHub Dashboard'},{name:'private',private:true},seed[0]]);
  assert.equal(rows.length, seed.length);
});

test('pagination collects all repos', async () => {
  const calls = [];
  const result = await fetchRepos(async url => {
    calls.push(url);
    return {ok:true,json:async () => calls.length === 1 ? Array.from({length:100}, (_,i)=>({name:'repo-'+i})) : [{name:'last'}]};
  });
  assert.equal(result.length,101);
  assert.equal(calls.length,2);
  assert.match(calls[1], /page=2$/);
});

test('API error rejects for cache fallback', async () => {
  await assert.rejects(fetchRepos(async () => ({ok:false,status:403})), /403/);
});
