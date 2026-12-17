// content/homeworkcollapse.js — сворачивание столбца «Домашнее задание к следующему занятию»
// В свёрнутом виде столбец остаётся узкой полоской с кнопкой разворачивания,
// а right-view (журнал тем) становится компактнее — место отдаётся left-view.
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['homeworkcollapse']) return;

  const BTN_CLASS = '__oat_hw_toggle_btn';
  const EXPAND_CLASS = '__oat_hw_expand_btn';
  const COLLAPSED_CLASS = '__oat_hw_collapsed';
  const STYLE_ID = '__oat_hw_collapse_style';

  // Ширины колонок таблицы планирования (CSS px, как в journal.css):
  // № 32 + Дата 60 + Часы 42 + Тема 220 + узкая полоса ДЗ 30 = 384px.
  const TABLE_COLLAPSED_WIDTH = 384;
  const RIGHT_VIEW_PADDING = 12;

  let collapsed = true;

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      table.${COLLAPSED_CLASS} {
        width: ${TABLE_COLLAPSED_WIDTH}px !important;
      }
      table.${COLLAPSED_CLASS} thead tr th:last-child,
      table.${COLLAPSED_CLASS} tbody tr > td:last-child {
        width: 30px !important;
        min-width: 30px !important;
        max-width: 30px !important;
        padding: 0 !important;
        overflow: hidden !important;
        box-sizing: border-box;
      }
      table.${COLLAPSED_CLASS} tbody tr > td:last-child > * {
        display: none !important;
      }
      table.${COLLAPSED_CLASS} thead tr th:last-child {
        font-size: 0 !important;
        line-height: 0 !important;
        padding: 0 !important;
      }
      table.${COLLAPSED_CLASS} thead tr th:nth-child(4),
      table.${COLLAPSED_CLASS} tbody tr > td:nth-child(4) {
        width: 220px !important;
        min-width: 220px !important;
        max-width: 220px !important;
      }
      [data-test-id="right-view"].${COLLAPSED_CLASS} {
        flex: 0 0 auto !important;
        min-width: 0 !important;
      }
      .${EXPAND_CLASS} {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 61px;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: #0f3159;
        font: 700 13px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
      }
      .${EXPAND_CLASS}:hover {
        background: #eef5ff;
      }
      .${BTN_CLASS} {
        height: 24px;
        padding: 0 8px;
        margin: 0 6px 0 0;
        border: 1px solid #c7d0da;
        border-radius: 6px;
        background: #fff;
        color: #0f3159;
        font: 600 12px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
        white-space: nowrap;
        align-self: center;
      }
      .${BTN_CLASS}:hover {
        background: #eef5ff;
        border-color: #2F80ED;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function getPlan() {
    return document.querySelector('[data-test-id="lesson-planning"]');
  }

  function getPlanningTable() {
    const plan = getPlan();
    return plan ? plan.querySelector('table') : null;
  }

  function getRightView() {
    return document.querySelector('[data-test-id="right-view"]');
  }

  function getZoomFactor() {
    const plan = getPlan();
    if (!plan) return 1;
    const raw = plan.style.zoom || getComputedStyle(plan).zoom || '1';
    const str = String(raw).trim();
    if (str.endsWith('%')) {
      const n = parseFloat(str) / 100;
      return Number.isFinite(n) && n > 0 ? n : 1;
    }
    const n = parseFloat(str);
    return Number.isFinite(n) && n > 0 ? n : 1;
  }

  function updateButton(btn) {
    const b = btn || document.querySelector('.' + BTN_CLASS);
    if (!b) return;
    const text = collapsed ? 'Развернуть ДЗ' : 'Свернуть ДЗ';
    const title = collapsed
      ? 'Развернуть столбец «Домашнее задание к следующему занятию»'
      : 'Свернуть столбец «Домашнее задание к следующему занятию»';
    const expanded = String(!collapsed);
    if (b.textContent !== text) b.textContent = text;
    if (b.title !== title) b.title = title;
    if (b.getAttribute('aria-expanded') !== expanded) {
      b.setAttribute('aria-expanded', expanded);
    }
  }

  function ensureToolbarButton() {
    const imp = document.querySelector('[data-test-id="lesson-planning-import-button"]');
    const period = document.querySelector('[data-test-id="planning-period"]');
    const wrap = (imp && imp.parentElement)
      || (period && (period.parentElement || period))
      || document.querySelector('[data-test-id="right-view"] .JF896')
      || document.querySelector('[data-test-id="right-view"]');
    if (!wrap) return null;

    let btn = wrap.querySelector(':scope > .' + BTN_CLASS)
      || document.querySelector('.' + BTN_CLASS);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = BTN_CLASS;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        collapsed = !collapsed;
        applyState();
      });
    }

    if (imp && imp.parentElement === wrap) {
      if (btn.parentElement !== wrap || btn.nextElementSibling !== imp) {
        wrap.insertBefore(btn, imp);
      }
    } else if (btn.parentElement !== wrap) {
      wrap.appendChild(btn);
    }

    updateButton(btn);
    return btn;
  }

  function ensureExpandButton(th) {
    if (!th) return;
    let btn = th.querySelector(':scope > .' + EXPAND_CLASS);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = EXPAND_CLASS;
      btn.textContent = '◀';
      btn.title = 'Развернуть столбец «Домашнее задание к следующему занятию»';
      btn.setAttribute('aria-label', 'Развернуть «Домашнее задание»');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        collapsed = false;
        applyState();
      });
      th.appendChild(btn);
    }
  }

  function removeExpandButtons() {
    document.querySelectorAll('.' + EXPAND_CLASS).forEach((b) => b.remove());
  }

  function applyState() {
    const table = getPlanningTable();
    const rightView = getRightView();

    if (table) {
      if (table.classList.contains(COLLAPSED_CLASS) !== collapsed) {
        table.classList.toggle(COLLAPSED_CLASS, collapsed);
      }
    }
    if (rightView) {
      if (rightView.classList.contains(COLLAPSED_CLASS) !== collapsed) {
        rightView.classList.toggle(COLLAPSED_CLASS, collapsed);
      }
    }

    if (collapsed) {
      const th = table
        ? table.querySelector('thead tr:first-child th:last-child')
        : null;
      if (th) ensureExpandButton(th);

      if (rightView) {
        const width = Math.ceil((TABLE_COLLAPSED_WIDTH + RIGHT_VIEW_PADDING) * getZoomFactor()) + 'px';
        if (rightView.style.width !== width) rightView.style.width = width;
        if (rightView.style.maxWidth !== width) rightView.style.maxWidth = width;
      }
    } else {
      removeExpandButtons();
      if (rightView) {
        if (rightView.style.width) rightView.style.width = '';
        if (rightView.style.maxWidth) rightView.style.maxWidth = '';
      }
    }

    ensureToolbarButton();
    updateButton();
  }

  let timer = null;
  function schedule() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      try { applyState(); } catch (e) { console.error('[OAT hw-collapse]', e); }
    }, 200);
  }

  function installHomeworkCollapse() {
    if (window.__oatHwCollapseInstalled) return;
    window.__oatHwCollapseInstalled = true;

    injectStyles();
    // Настройка задаёт только состояние по умолчанию при загрузке страницы.
    collapsed = OAT.settings.collapseHomework !== false;

    applyState();

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);

    window.__oatHwCollapseRebuild = schedule;

    window.__oatHwCollapseCleanup = () => {
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      clearTimeout(timer);
      timer = null;
      document.querySelectorAll('.' + BTN_CLASS).forEach((b) => b.remove());
      removeExpandButtons();
      document.querySelectorAll('table.' + COLLAPSED_CLASS)
        .forEach((t) => t.classList.remove(COLLAPSED_CLASS));
      const rv = getRightView();
      if (rv) {
        rv.classList.remove(COLLAPSED_CLASS);
        rv.style.width = '';
        rv.style.maxWidth = '';
      }
      const st = document.getElementById(STYLE_ID);
      if (st) st.remove();
      window.__oatHwCollapseRebuild = null;
    };
  }

  function uninstallHomeworkCollapse() {
    if (window.__oatHwCollapseCleanup) {
      window.__oatHwCollapseCleanup();
      window.__oatHwCollapseCleanup = null;
    }
    window.__oatHwCollapseInstalled = false;
  }

  OAT.register('homeworkcollapse', {
    install: installHomeworkCollapse,
    uninstall: uninstallHomeworkCollapse,
    isInstalled: () => !!window.__oatHwCollapseInstalled,
  });

  window.__oatInstallHomeworkCollapse = installHomeworkCollapse;
  window.__oatUninstallHomeworkCollapse = uninstallHomeworkCollapse;
  window.__oatIsHomeworkCollapseInstalled = () => !!window.__oatHwCollapseInstalled;
})();
