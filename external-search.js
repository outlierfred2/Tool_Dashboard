'use strict';

for (const form of document.querySelectorAll('.external-search')) {
  const input = form.querySelector('input');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query || query === '.' || query === '..') return;
    const url = form.dataset.searchUrl + encodeURIComponent(query);
    window.open(url, '_blank', 'noopener,noreferrer');
  });
}
