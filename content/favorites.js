// content/favorites.js — избранные группы (подсветка, панель, dropdown)
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['favorites']) return;

  const FAV_GROUP_CLASS = '__oat_fav_group';
  const FAV_BAR_ID = '__oat_fav_groups_bar';
  let lastFavKey = '';

  function normGroupName(s) {
    return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function matchesFavoriteGroup(name, id) {
    const n = normGroupName(name);
    const idNorm = String(id || '').replace(/^#/, '').trim();
    for (const fav of OAT.settings.favoriteGroups) {
      const f = normGroupName(fav);
      if (!f) continue;
      if (f === n) return true;
      const fId = f.replace(/^#/, '');
      if (fId && fId === idNorm) return true;
    }
    return false;
  }

  function injectFavoriteGroupStyles() {
    if (document.getElementById('__oat_fav_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_fav_style';
    style.textContent = `
      #classes a.__oat_fav_group {
        display: inline-block !important;
        padding: 2px 8px !important;
        border-radius: 6px !important;
        background: rgba(33,150,243,0.15) !important;
        border: 1px solid rgba(33,150,243,0.35) !important;
        font-weight: 700 !important;
        color: #0d47a1 !important;
      }
      .__oat_fav_groups_bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin: 8px 0;
        padding: 6px 8px;
        background: #f6f8fa;
        border: 1px solid #d0d7de;
        border-radius: 6px;
        font-family: system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .__oat_fav_groups_bar .__oat_fav_label {
        font-size: 12px;
        color: #57606a;
        margin-right: 4px;
      }
      .__oat_fav_group_btn {
        padding: 4px 10px;
        border-radius: 6px;
        border: 1px solid rgba(33,150,243,0.35);
        background: rgba(33,150,243,0.12);
        color: #0d47a1;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        font-family: inherit;
      }
      .__oat_fav_group_btn:hover {
        background: rgba(33,150,243,0.22);
      }
      .JXvyO:has(> .oRryc[data-test-id="group-list"]) {
        display: flex !important;
        flex-direction: column !important;
      }
      .JXvyO:has(> .oRryc[data-test-id="group-list"]) > .oRryc {
        flex: 0 0 auto !important;
      }
      .JXvyO:has(> .oRryc[data-test-id="group-list"]) > .oRryc.__oat_fav_option {
        order: -1 !important;
        background: rgba(255,152,0,0.15) !important;
        border-left: 3px solid rgba(255,152,0,0.6) !important;
        font-weight: 700 !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  // ---------- Подсветка ссылок в #classes + панель ----------
  function applyFavoriteHighlight() {
    const classesEl = document.getElementById('classes');
    if (!classesEl) return;

    let list = [...classesEl.querySelectorAll('a[title="Открыть журналы этой группы"]')];
    if (!list.length) list = [...classesEl.querySelectorAll('a[href^="#"]')];

    const favKey = OAT.settings.favoriteGroups.map(normGroupName).filter(Boolean).sort().join(',');
    const domKey = list.map(a => {
      const href = a.getAttribute('href') || '';
      return normGroupName(a.textContent) + '|' + href;
    }).join(';');
    const key = favKey + '##' + domKey;

    const matched = [];
    let allApplied = true;

    for (const a of list) {
      const href = a.getAttribute('href') || '';
      const id = href.replace(/^#/, '');
      const displayName = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const isFav = matchesFavoriteGroup(displayName, id);

      if (isFav) {
        matched.push({ anchor: a, name: displayName, id, href });
        if (!a.classList.contains(FAV_GROUP_CLASS)) allApplied = false;
      } else {
        if (a.classList.contains(FAV_GROUP_CLASS)) allApplied = false;
      }
    }

    const barExisting = document.getElementById(FAV_BAR_ID);
    const needBar = matched.length > 0;

    if (key === lastFavKey && allApplied && (barExisting || !needBar)) return;

    for (const a of list) {
      const href = a.getAttribute('href') || '';
      const id = href.replace(/^#/, '');
      const displayName = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const isFav = matchesFavoriteGroup(displayName, id);
      if (isFav) a.classList.add(FAV_GROUP_CLASS);
      else a.classList.remove(FAV_GROUP_CLASS);
    }

    const oldBar = document.getElementById(FAV_BAR_ID);
    if (oldBar) oldBar.remove();

    if (matched.length) {
      const bar = document.createElement('div');
      bar.id = FAV_BAR_ID;
      bar.className = '__oat_fav_groups_bar';

      const label = document.createElement('span');
      label.className = '__oat_fav_label';
      label.textContent = 'Избранные группы:';
      bar.appendChild(label);

      for (const item of matched) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = '__oat_fav_group_btn';
        btn.textContent = item.name;
        btn.title = 'Открыть журнал группы ' + item.name;
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          let a = item.anchor;
          if (!a || !a.isConnected) {
            a = [...classesEl.querySelectorAll('a[href^="#"]')]
              .find(x => x.getAttribute('href') === item.href);
          }
          if (a) a.click();
          else if (item.id) window.location.hash = '#' + item.id;
        });
        bar.appendChild(btn);
      }

      classesEl.parentNode.insertBefore(bar, classesEl);
    }

    lastFavKey = key;
  }

  // ---------- Dropdown selected-group ----------
  function applyFavoriteDropdown() {
    const containers = [...document.querySelectorAll('[data-test-id="selected-group"]')];
    if (!containers.length) {
      document.querySelectorAll('.JXvyO').forEach(l => {
        if (l.querySelector('.oRryc[data-test-id="group-list"]')) containers.push(l);
      });
    }
    if (!containers.length) return;

    for (const container of containers) {
      const options = [...container.querySelectorAll('.oRryc[data-test-id="group-list"]')];
      if (!options.length) continue;

      for (const opt of options) {
        const rawId = opt.id || '';
        const id = rawId.startsWith('option-') ? rawId.slice(7) : rawId;
        const name = (opt.textContent || '').replace(/\s+/g, ' ').trim();
        const isFav = matchesFavoriteGroup(name, id);

        if (isFav) {
          if (!opt.classList.contains('__oat_fav_option')) {
            opt.classList.add('__oat_fav_option');
          }
        } else {
          if (opt.classList.contains('__oat_fav_option')) {
            opt.classList.remove('__oat_fav_option');
          }
        }
      }
    }
  }

  // ---------- Установка / удаление ----------
  function installFavoriteGroups() {
    if (window.__oatFavoriteGroupsInstalled) return;
    window.__oatFavoriteGroupsInstalled = true;

    injectFavoriteGroupStyles();

    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try { applyFavoriteHighlight(); } catch (e) { console.error('[OAT fav groups]', e); }
        try { applyFavoriteDropdown(); } catch (e) { console.error('[OAT fav dropdown]', e); }
      }, 200);
    };

    window.__oatFavoriteGroupsRebuild = () => {
      lastFavKey = '';
      schedule();
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });

    window.__oatFavoriteGroupsCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      document.querySelectorAll('.' + FAV_GROUP_CLASS)
        .forEach(el => el.classList.remove(FAV_GROUP_CLASS));
      document.querySelectorAll('.__oat_fav_option')
        .forEach(el => el.classList.remove('__oat_fav_option'));
      const bar = document.getElementById(FAV_BAR_ID);
      if (bar) bar.remove();
      const st = document.getElementById('__oat_fav_style');
      if (st) st.remove();
      lastFavKey = '';
      window.__oatFavoriteGroupsRebuild = null;
    };

    schedule();
  }

  function uninstallFavoriteGroups() {
    if (window.__oatFavoriteGroupsCleanup) {
      window.__oatFavoriteGroupsCleanup();
      window.__oatFavoriteGroupsCleanup = null;
    }
    window.__oatFavoriteGroupsInstalled = false;
  }

  OAT.register('favorites', {
    install: installFavoriteGroups,
    uninstall: uninstallFavoriteGroups,
    isInstalled: () => !!window.__oatFavoriteGroupsInstalled,
    onStorageChange: () => {
      if (window.__oatFavoriteGroupsRebuild) window.__oatFavoriteGroupsRebuild();
    },
  });

  window.__oatInstallFavoriteGroups     = installFavoriteGroups;
  window.__oatUninstallFavoriteGroups   = uninstallFavoriteGroups;
  window.__oatIsFavoriteGroupsInstalled = () => !!window.__oatFavoriteGroupsInstalled;
})();