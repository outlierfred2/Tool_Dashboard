const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const script = fs.readFileSync(path.join(__dirname, '../external-search.js'), 'utf8');

function setup() {
  const calls = [];
  const forms = [...html.matchAll(/<form class="external-search" data-search-url="([^"]+)"/g)].map(([, searchUrl]) => {
    const input = {value: ''};
    let submit;
    return {
      dataset: {searchUrl},
      querySelector: () => input,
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
    window: {open: (...args) => calls.push(args)}
  });
  return {forms, calls};
}

test('Outlier and Corp open the correct search URLs in new tabs', () => {
  const {forms, calls} = setup();
  assert.equal(forms.length, 2);
  forms[0].search('test');
  forms[1].search('test');
  assert.deepEqual(calls, [
    ['https://app.outlier.ai/en/expert/outlieradmin/tools/lookup/test', '_blank', 'noopener,noreferrer'],
    ['https://dashboard.scale.com/corp/genai-ops-hub/search/test', '_blank', 'noopener,noreferrer']
  ]);
});

test('search terms are trimmed and safely encoded as a single URL segment', () => {
  const {forms, calls} = setup();
  forms[0].search('  a/b #?+@é  ');
  assert.equal(calls[0][0], 'https://app.outlier.ai/en/expert/outlieradmin/tools/lookup/a%2Fb%20%23%3F%2B%40%C3%A9');
});

test('blank searches and dot-only path segments do not open tabs', () => {
  const {forms, calls} = setup();
  for (const form of forms) for (const query of ['', '   ', '.', '..']) form.search(query);
  assert.equal(calls.length, 0);
});
