'use strict';

for (const form of document.querySelectorAll('.external-search[data-search-url]')) {
  const input = form.querySelector('input');
  const projectLinks = form.querySelectorAll('[data-project-url]');
  const [rubricLink, disputesLink] = projectLinks;
  const openProjectTabs = form.querySelector('[data-open-project-tabs]');
  const projectStatus = form.querySelector('.project-status');

  function encodedQuery() {
    const query = input.value.trim();
    if (!query || query === '.' || query === '..') return '';
    return encodeURIComponent(query);
  }

  function updateProjectLinks() {
    const id = encodedQuery();
    openProjectTabs.disabled = !id;
    projectStatus.textContent = '';
    for (const link of projectLinks) {
      if (id) {
        link.href = link.dataset.projectUrl.replace('{id}', id);
      } else {
        link.removeAttribute('href');
      }
    }
  }

  input.addEventListener('input', updateProjectLinks);
  updateProjectLinks();

  openProjectTabs.addEventListener('click', () => {
    const id = encodedQuery();
    if (!id) return;

    // A blank tab lets us detect blocking and detach the opener before navigation.
    const rubricTab = window.open('', '_blank');
    if (!rubricTab) {
      projectStatus.textContent = 'Your browser blocked the new Rubric tab.';
      return;
    }

    projectStatus.textContent = '';
    rubricTab.opener = null;
    rubricTab.location.replace(rubricLink.dataset.projectUrl.replace('{id}', id));
    window.location.assign(disputesLink.dataset.projectUrl.replace('{id}', id));
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = encodedQuery();
    if (query) window.location.assign(form.dataset.searchUrl + query);
  });
}
