const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const script = fs.readFileSync(path.join(__dirname, '../external-search.js'), 'utf8');

function setup() {
  const calls = [];
  const forms = [...html.matchAll(/<form class="external-search" data-search-url="([^"]+)">([\s\S]*?)<\/form>/g)].map(([, searchUrl, markup]) => {
    let updateLinks;
    const input = {
      value: '',
      addEventListener(name, handler) {
        assert.equal(name, 'input');
        updateLinks = handler;
      }
    };
    const links = [...markup.matchAll(/<a class="secondary-button" data-project-url="([^"]+)">/g)].map(([, projectUrl]) => ({
      dataset: {projectUrl},
      removeAttribute(name) {
        delete this[name];
      }
    }));
    let submit;
    return {
      dataset: {searchUrl},
      querySelector: () => input,
      querySelectorAll: () => links,
      get projectUrls() {
        return links.map(link => link.href);
      },
      type(value) {
        input.value = value;
        updateLinks();
      },
      addEventListener: (name, handler) => {
        assert.equal(name, 'submit');
        submit = handler;
      },
      search(value) {
        input.value = value;
        let prevented = false;
        submit({preventDefault: () => { prevented = true; }});
        assert.equal(prevented, true);
      }
    };
  });
  vm.runInNewContext(script, {
    document: {querySelectorAll: () => forms},
    window: {location: {assign: url => calls.push(url)}}
  });
  return {forms, calls};
}

test('Outlier and Corp navigate to the correct search URLs in the current tab', () => {
  const {forms, calls} = setup();
  assert.equal(forms.length, 2);
  forms[0].search('test');
  forms[1].search('test');
  assert.deepEqual(calls, [
    'https://app.outlier.ai/en/expert/outlieradmin/tools/lookup/test',
    'https://dashboard.scale.com/corp/genai-ops-hub/search/test'
  ]);
});

test('search terms are trimmed and safely encoded as a single URL segment', () => {
  const {forms, calls} = setup();
  forms[0].search('  a/b #?+@é  ');
  assert.equal(calls[0], 'https://app.outlier.ai/en/expert/outlieradmin/tools/lookup/a%2Fb%20%23%3F%2B%40%C3%A9');
});

test('blank searches and dot-only path segments do not navigate', () => {
  const {forms, calls} = setup();
  for (const form of forms) for (const query of ['', '   ', '.', '..']) form.search(query);
  assert.equal(calls.length, 0);
});

test('project shortcuts expose native links using each search box’s current ID', () => {
  const {forms: [outlier, corp], calls} = setup();
  assert.deepEqual(outlier.projectUrls, [undefined, undefined]);
  outlier.type('  outlier/id  ');
  corp.type('corp#id');
  assert.deepEqual([...outlier.projectUrls, ...corp.projectUrls], [
    'https://app.outlier.ai/en/expert/outlieradmin/tools/audit_rubric_approval/outlier%2Fid',
    'https://app.outlier.ai/en/expert/outlieradmin/tools/qc_audit_disputes/outlier%2Fid',
    'https://dashboard.scale.com/corp/genai-ops-hub/projects/corp%23id/quality/audit-hub/audit-rubric',
    'https://dashboard.scale.com/corp/genai-ops-hub/projects/corp%23id/quality/data-quality/qc-metrics?view=disputes'
  ]);
  corp.type('updated');
  assert.match(corp.projectUrls[0], /\/projects\/updated\//);
  for (const invalid of [' ', '.', '..', '']) {
    corp.type(invalid);
    assert.deepEqual(corp.projectUrls, [undefined, undefined]);
  }
  assert.deepEqual(calls, []);
});
