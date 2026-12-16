const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const script = fs.readFileSync(path.join(__dirname, '../external-search.js'), 'utf8');

function setup({blockedAttempts = []} = {}) {
  const calls = [];
  const openedUrls = [];
  let tabAttempts = 0;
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
    assert.match(markup, /<button type="button"[^>]+data-open-project-tabs disabled>/);
    let openTabs;
    const combinedButton = {
      disabled: true,
      addEventListener(name, handler) {
        assert.equal(name, 'click');
        openTabs = handler;
      },
      click() {
        if (!this.disabled) openTabs();
      }
    };
    const status = {textContent: ''};
    const controls = {
      input,
      '[data-open-project-tabs]': combinedButton,
      '.project-status': status
    };
    let submit;
    return {
      dataset: {searchUrl},
      querySelector: selector => controls[selector],
      querySelectorAll: () => links,
      combinedButton,
      status,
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
    window: {
      location: {assign: url => calls.push(url)},
      open(url, target) {
        assert.equal(url, '');
        assert.equal(target, '_blank');
        if (blockedAttempts.includes(++tabAttempts)) return null;
        const tab = {
          opener: {},
          location: {
            replace(destination) {
              assert.equal(tab.opener, null);
              openedUrls.push(destination);
            }
          }
        };
        return tab;
      }
    }
  });
  return {forms, calls, openedUrls, get tabAttempts() { return tabAttempts; }};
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

test('the combined button opens Rubric in one new tab and sends the current tab to Disputes', () => {
  const browser = setup();
  const {forms, calls, openedUrls} = browser;
  for (const [index, form] of forms.entries()) {
    assert.equal(form.combinedButton.disabled, true);
    form.combinedButton.click();
    form.type(`project-${index}`);
    assert.equal(form.combinedButton.disabled, false);
    form.combinedButton.click();
    assert.equal(form.status.textContent, '');
  }
  assert.equal(browser.tabAttempts, forms.length);
  assert.deepEqual(openedUrls, forms.map(form => form.projectUrls[0]));
  assert.deepEqual(calls, forms.map(form => form.projectUrls[1]));
});

test('a blocked Rubric tab leaves the dashboard open and clears feedback when the ID changes', () => {
  const {forms: [outlier], calls, openedUrls} = setup({blockedAttempts: [1]});
  outlier.type('project');
  outlier.combinedButton.click();
  assert.deepEqual(openedUrls, []);
  assert.deepEqual(calls, []);
  assert.match(outlier.status.textContent, /blocked the new Rubric tab/);
  outlier.type('');
  assert.equal(outlier.status.textContent, '');
  assert.equal(outlier.combinedButton.disabled, true);
});
