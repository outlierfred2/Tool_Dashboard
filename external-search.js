'use strict';

for (const form of document.querySelectorAll('.external-search')) {
  const input = form.querySelector('input');
  const projectLinks = form.querySelectorAll('[data-project-url]');

  function encodedQuery() {
    const query = input.value.trim();
    if (!query || query === '.' || query === '..') return '';
    return encodeURIComponent(query);
  }

  function updateProjectLinks() {
    const id = encodedQuery();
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

  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = encodedQuery();
    if (query) window.location.assign(form.dataset.searchUrl + query);
  });
}
