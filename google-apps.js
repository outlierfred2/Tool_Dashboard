(() => {
  'use strict';

  const iconRoot = 'https://knowledge.workspace.google.com/static/images/icons/product/';
  const apps = new Map([
    ['Account', ['https://myaccount.google.com/', 'https://ssl.gstatic.com/accounts/ui/avatar_2x.png']],
    ['Gmail', ['https://mail.google.com/', 'gmail']],
    ['Drive', ['https://drive.google.com/', 'drive']],
    ['Gemini', ['https://gemini.google.com/', 'gemini']],
    ['Docs', ['https://docs.google.com/', 'docs']],
    ['Sheets', ['https://sheets.google.com/', 'sheets']],
    ['Slides', ['https://slides.google.com/', 'slides']],
    ['Calendar', ['https://calendar.google.com/', 'calendar']],
    ['Chat', ['https://chat.google.com/', 'chat']],
    ['Meet', ['https://meet.google.com/', 'meet']],
    ['Studio', ['https://studio.workspace.google.com/', 'https://www.gstatic.com/images/branding/productlogos/workspace_studio/v1/web-512dp/logo_workspace_studio_color_1x_web_512dp.png']],
    ['Vids', ['https://vids.google.com/', 'https://storage.googleapis.com/gweb-workspace-assets/uploads/7uffzv9dk4sn-36zr3eOKIw8RmBdd3Xqfkn-581094b6c8d5554e50a56b8b01fcf73b-vids_2026-192px.optimized.svg']],
    ['Forms', ['https://forms.google.com/', 'forms']],
    ['Contacts', ['https://contacts.google.com/', 'https://play-lh.googleusercontent.com/Ojx9mA-MvK6RMsiLR9RqNuXldBBlFLGCBakylruyouG9L4GDadjgO4-T9CpbHpo4N7Y7YshMkcgdtPH48YFgSw=s128']],
    ['Groups', ['https://groups.google.com/', 'https://www.gstatic.com/images/branding/product/2x/groups_512dp.png']],
    ['Search', ['https://www.google.com/']],
    ['Maps', ['https://maps.google.com/']],
    ['YouTube', ['https://www.youtube.com/']],
    ['Photos', ['https://photos.google.com/']],
    ['Translate', ['https://translate.google.com/']],
    ['News', ['https://news.google.com/']],
    ['NotebookLM', ['https://notebooklm.google.com/']],
    ['Keep', ['https://keep.google.com/', 'keep']],
    ['Tasks', ['https://calendar.google.com/calendar/u/0/r/tasks', 'https://lh3.googleusercontent.com/MVhSM0ZclJxOg0rprf7nok8FD4dUzkvJdnmhNC3V5EiAr-sCUaZ3NEpye4od9IWwZE=w36-h36']],
    ['Sites', ['https://sites.google.com/', 'sites']],
    ['Voice', ['https://voice.google.com/', 'voice']],
    ['Classroom', ['https://classroom.google.com/', 'classroom']],
    ['Earth', ['https://earth.google.com/']],
    ['Books', ['https://books.google.com/']],
    ['Play', ['https://play.google.com/']],
    ['Shopping', ['https://shopping.google.com/', 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Google_Shopping_Logo_2025.svg']],
    ['Finance', ['https://www.google.com/finance/', 'https://upload.wikimedia.org/wikipedia/commons/9/9f/Google_Finance_icon_%282020%29.svg']],
    ['Travel', ['https://www.google.com/travel/', 'https://upload.wikimedia.org/wikipedia/commons/7/7e/Google_Travel_logo.svg']],
    ['Arts & Culture', ['https://artsandculture.google.com/']],
    ['Google One', ['https://one.google.com/', 'https://upload.wikimedia.org/wikipedia/commons/3/34/Google_One_logo.svg']],
    ['Password Manager', ['https://passwords.google.com/', 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons/svg/google-password-manager.svg']],
    ['Store', ['https://store.google.com/']]
  ]);
  const storageKey = 'tool-dashboard-google-apps-v1';
  const favoriteCount = 9;
  const launcher = document.querySelector('#google-apps');
  const launcherButton = document.querySelector('[popovertarget="google-apps"]');
  const editButton = document.querySelector('#edit-google-apps');
  const instructions = document.querySelector('#google-apps-instructions');
  const status = document.querySelector('#google-apps-status');
  const favorites = document.querySelector('#google-apps-favorites');
  const more = document.querySelector('#google-apps-more');
  const order = loadOrder();
  let editing = false;
  let selected = null;
  let dragged = null;

  function loadOrder() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch { /* use the default order when storage is unavailable */ }
    const known = Array.isArray(saved) ? saved.filter(name => apps.has(name)) : [];
    return [...new Set([...known, ...apps.keys()])];
  }

  function iconFor(name, url, productIcon) {
    const badge = document.createElement('span');
    badge.className = 'google-app-badge';
    badge.setAttribute('aria-hidden', 'true');
    const initial = document.createElement('span');
    initial.textContent = name[0];

    const image = document.createElement('img');
    image.alt = '';
    // Start fetching while the launcher is closed without competing with page content.
    image.loading = 'eager';
    image.fetchPriority = 'low';
    image.draggable = false;
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('load', () => {
      initial.remove();
      image.classList.add('loaded');
    }, {once: true});
    if (productIcon) {
      image.src = productIcon.startsWith('https://') ? productIcon : `${iconRoot}${productIcon}.svg`;
    } else {
      const favicon = new URL('https://www.google.com/s2/favicons');
      favicon.searchParams.set('domain', new URL(url).hostname);
      favicon.searchParams.set('sz', '64');
      image.src = favicon.href;
    }
    badge.append(initial, image);
    return badge;
  }

  function render(focusName) {
    const tiles = order.map(name => {
      const [url, productIcon] = apps.get(name);
      const item = document.createElement('li');
      const tile = document.createElement(editing ? 'button' : 'a');
      tile.className = 'google-app-tile';
      tile.dataset.app = name;
      if (editing) {
        tile.type = 'button';
        tile.draggable = true;
        tile.setAttribute('aria-pressed', String(name === selected));
      } else {
        tile.href = url;
      }
      tile.append(iconFor(name, url, productIcon), name);
      item.append(tile);
      return item;
    });
    favorites.replaceChildren(...tiles.slice(0, favoriteCount));
    more.replaceChildren(...tiles.slice(favoriteCount));
    if (focusName) tiles[order.indexOf(focusName)]?.firstElementChild.focus();
  }

  function setEditing(value) {
    editing = value;
    selected = null;
    dragged = null;
    editButton.textContent = editing ? 'Done' : 'Reorder';
    instructions.hidden = !editing;
    status.textContent = '';
    render();
  }

  function moveApp(source, destination) {
    const from = order.indexOf(source);
    const to = order.indexOf(destination);
    selected = null;
    dragged = null;
    if (from !== to) {
      order.splice(from, 1);
      order.splice(to, 0, source);
      try {
        localStorage.setItem(storageKey, JSON.stringify(order));
        status.textContent = `${source} moved to position ${to + 1}.`;
      } catch {
        status.textContent = 'This browser could not save the new order.';
      }
    }
    render(source);
  }

  function positionLauncher() {
    const button = launcherButton.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    launcher.style.setProperty('--launcher-top', `${Math.max(12, button.bottom + 8)}px`);
    launcher.style.setProperty('--launcher-right', `${Math.max(12, viewportWidth - button.right)}px`);
  }

  function repositionOpenLauncher() {
    if (launcher.matches(':popover-open')) positionLauncher();
  }

  editButton.addEventListener('click', () => setEditing(!editing));
  launcher.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') positionLauncher();
  });
  window.addEventListener('resize', repositionOpenLauncher);
  window.addEventListener('scroll', repositionOpenLauncher, {passive: true});
  launcher.addEventListener('toggle', event => {
    if (event.newState === 'closed' && editing) setEditing(false);
  });
  launcher.addEventListener('click', event => {
    const tile = event.target.closest('button[data-app]');
    if (!tile) return;
    const name = tile.dataset.app;
    if (selected && selected !== name) {
      moveApp(selected, name);
      return;
    }
    selected = selected === name ? null : name;
    tile.setAttribute('aria-pressed', String(Boolean(selected)));
  });
  launcher.addEventListener('dragstart', event => {
    const tile = event.target.closest('button[data-app]');
    if (!tile) return;
    dragged = tile.dataset.app;
    event.dataTransfer.setData('text/plain', dragged);
    event.dataTransfer.effectAllowed = 'move';
  });
  launcher.addEventListener('dragover', event => {
    if (dragged && event.target.closest('button[data-app]')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  });
  launcher.addEventListener('drop', event => {
    const tile = event.target.closest('button[data-app]');
    if (!dragged || !tile) return;
    event.preventDefault();
    moveApp(dragged, tile.dataset.app);
  });
  launcher.addEventListener('dragend', () => { dragged = null; });

  render();
  launcherButton.hidden = false;
})();
