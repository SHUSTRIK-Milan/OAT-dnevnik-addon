// content/studentlist.js — кнопка «Список» в шапке таблицы (у надписи «ФИО»)
// с hover-поповером: собрать/скопировать список студентов.
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['studentlist']) return;

  const BTN_CLASS = '__oat_studentlist_btn';
  const POP_CLASS = '__oat_studentlist_pop';

  let popEl = null;
  let closeTimer = null;
  let openTimer = null;
  let pinned = false;
  let fullNames = true;

  const FULL_NAMES_KEY = 'oatStudentListFullNames';

  // ---------- Стили ----------
  function injectStyles() {
    if (document.getElementById('__oat_studentlist_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_studentlist_style';
    style.textContent = `
      .${BTN_CLASS} {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-left: 8px;
        padding: 3px 9px;
        border: 1px solid #90b8e8;
        border-radius: 6px;
        background: #eef5ff;
        color: #0d47a1;
        font: 600 11px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
        white-space: nowrap;
        vertical-align: middle;
      }
      .${BTN_CLASS}:hover {
        background: #dde9fb;
        border-color: #2F80ED;
      }
      .${POP_CLASS} {
        position: fixed;
        z-index: 10001;
        width: 340px;
        background: #fff;
        border: 1px solid #d0d7de;
        border-radius: 10px;
        box-shadow: 0 12px 32px rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.08);
        padding: 12px;
        font: 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
        color: #1f2328;
        box-sizing: border-box;
      }
      .${POP_CLASS} .__oat_sl_head {
        font-weight: 700;
        font-size: 12px;
        color: #57606a;
        text-transform: uppercase;
        letter-spacing: .3px;
        margin-bottom: 8px;
      }
      .${POP_CLASS} .__oat_sl_row {
        display: flex;
        gap: 8px;
        margin-bottom: 8px;
      }
      .${POP_CLASS} button {
        padding: 6px 12px;
        border: none;
        border-radius: 6px;
        background: #2196f3;
        color: #fff;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .${POP_CLASS} button:hover { background: #1976d2; }
      .${POP_CLASS} button:disabled { background: #b0bec5; cursor: default; }
      .${POP_CLASS} button.__oat_sl_secondary {
        background: #eef1f4;
        color: #1f2328;
      }
      .${POP_CLASS} button.__oat_sl_secondary:hover { background: #dde2e8; }
      .${POP_CLASS} textarea {
        width: 100%;
        height: 200px;
        padding: 8px;
        border: 1px solid #d0d7de;
        border-radius: 6px;
        font: 12px/1.4 ui-monospace, Consolas, monospace;
        resize: vertical;
        color: #1f2328;
        background: #f6f8fa;
        box-sizing: border-box;
      }
      .${POP_CLASS} .__oat_sl_status {
        margin-top: 6px;
        font-size: 12px;
        color: #57606a;
        min-height: 16px;
      }
      .${POP_CLASS} .__oat_sl_status.ok { color: #1a7f37; }
      .${POP_CLASS} .__oat_sl_status.err { color: #cf222e; }
      .${POP_CLASS} .__oat_sl_opt {
        margin-bottom: 8px;
      }
      .${POP_CLASS} .__oat_sl_opt label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 12px;
        color: #57606a;
        cursor: pointer;
        user-select: none;
      }
      .${POP_CLASS} .__oat_sl_opt input {
        margin: 0;
        cursor: pointer;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  // ---------- Сбор студентов ----------
  function collectNames() {
    const els = document.querySelectorAll('._BhZm');
    const out = [];
    for (const e of els) {
      const full = (e.getAttribute('title') || '').trim();
      const short = (e.textContent || '').replace(/\s+/g, ' ').trim();
      const name = fullNames ? (full || short) : (short || full);
      if (name) out.push(name);
    }
    return out;
  }

  // ---------- Поповер ----------
  function buildPopover(btn) {
    const pop = document.createElement('div');
    pop.className = POP_CLASS;

    const head = document.createElement('div');
    head.className = '__oat_sl_head';
    head.textContent = 'Список студентов';
    pop.appendChild(head);

    const row = document.createElement('div');
    row.className = '__oat_sl_row';

    const collect = document.createElement('button');
    collect.type = 'button';
    collect.textContent = 'Собрать';

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = '__oat_sl_secondary';
    copy.textContent = 'Копировать';
    copy.disabled = true;

    row.append(collect, copy);
    pop.appendChild(row);

    const opt = document.createElement('div');
    opt.className = '__oat_sl_opt';
    const optLabel = document.createElement('label');
    const fullCb = document.createElement('input');
    fullCb.type = 'checkbox';
    fullCb.className = '__oat_sl_fullnames';
    fullCb.checked = fullNames;
    fullCb.addEventListener('change', () => {
      fullNames = fullCb.checked;
      try { chrome.storage.local.set({ [FULL_NAMES_KEY]: fullNames }); } catch {}
      doCollect();
    });
    optLabel.append(fullCb, document.createTextNode(' Полное ФИО (иначе — краткое имя)'));
    opt.appendChild(optLabel);
    pop.appendChild(opt);

    const ta = document.createElement('textarea');
    ta.readOnly = true;
    ta.placeholder = 'Список студентов…';
    pop.appendChild(ta);

    const status = document.createElement('div');
    status.className = '__oat_sl_status';
    pop.appendChild(status);

    const doCollect = () => {
      const titles = collectNames();
      ta.value = titles.join('\n');
      copy.disabled = titles.length === 0;
      status.textContent = titles.length
        ? `Найдено: ${titles.length}`
        : 'Студенты не найдены (нет ._BhZm).';
      status.className = '__oat_sl_status' + (titles.length ? ' ok' : ' err');
    };

    collect.addEventListener('click', doCollect);

    copy.addEventListener('click', async () => {
      if (!ta.value) return;
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(ta.value);
          ok = true;
        }
      } catch {}
      if (!ok) {
        try {
          ta.focus();
          ta.select();
          ok = document.execCommand('copy');
        } catch { ok = false; }
      }
      if (ok) {
        copy.textContent = '✓ Скопировано';
        setTimeout(() => { copy.textContent = 'Копировать'; }, 1500);
      } else {
        ta.select();
        status.textContent = 'Не удалось скопировать. Нажмите Ctrl+C.';
        status.className = '__oat_sl_status err';
      }
    });

    // Автосбор при открытии
    doCollect();

    pop.addEventListener('mouseenter', () => clearTimeout(closeTimer));
    pop.addEventListener('mouseleave', scheduleClose);
    pop.addEventListener('click', (e) => e.stopPropagation());

    return pop;
  }

  function positionPopover(btn, pop) {
    pop.style.visibility = 'hidden';
    pop.style.left = '0px';
    pop.style.top = '0px';

    const r = btn.getBoundingClientRect();
    const pw = pop.offsetWidth || 340;
    const ph = pop.offsetHeight || 0;

    let left = r.left;
    let top = r.bottom + 6;
    if (left + pw > window.innerWidth - 8) left = Math.max(8, window.innerWidth - pw - 8);
    if (left < 8) left = 8;
    if (top + ph > window.innerHeight - 8) {
      top = r.top - ph - 6;
      if (top < 8) top = Math.max(8, window.innerHeight - ph - 8);
    }

    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
    pop.style.visibility = 'visible';
  }

  function showPopover(btn, pin) {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    hidePopover();

    pinned = !!pin;
    popEl = buildPopover(btn);
    document.body.appendChild(popEl);
    positionPopover(btn, popEl);
  }

  function scheduleClose() {
    if (pinned) return;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(hidePopover, 200);
  }

  function hidePopover() {
    clearTimeout(openTimer);
    clearTimeout(closeTimer);
    pinned = false;
    if (popEl) {
      popEl.remove();
      popEl = null;
    }
  }

  function createButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.textContent = 'Список';
    btn.title = 'Собрать список студентов';

    btn.addEventListener('mouseenter', () => {
      clearTimeout(closeTimer);
      if (popEl) return;
      openTimer = setTimeout(() => {
        if (!popEl) showPopover(btn, false);
      }, 120);
    });
    btn.addEventListener('mouseleave', scheduleClose);
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearTimeout(openTimer);
      clearTimeout(closeTimer);
      if (popEl) {
        if (pinned) hidePopover();
        else pinned = true;
      } else {
        showPopover(btn, true);
      }
    });

    return btn;
  }

  // ---------- Рендер кнопки в шапке ----------
  function renderButton() {
    const header = document.querySelector('[data-test-id="journal-table"] thead');
    if (!header) return;
    const firstTh = header.querySelector('tr:first-child th:first-child');
    if (!firstTh) return;

    if (!firstTh.querySelector(':scope > .' + BTN_CLASS)) {
      firstTh.appendChild(createButton());
    }
  }

  // ---------- Установка / удаление ----------
  function installStudentList() {
    if (window.__oatStudentListInstalled) return;
    window.__oatStudentListInstalled = true;

    injectStyles();

    try {
      chrome.storage.local.get({ [FULL_NAMES_KEY]: true }, (res) => {
        fullNames = !res || res[FULL_NAMES_KEY] !== false;
        if (popEl) {
          const cb = popEl.querySelector('.__oat_sl_fullnames');
          if (cb) cb.checked = fullNames;
          const recollect = popEl.querySelector('.__oat_sl_row button');
          if (recollect) recollect.click();
        }
      });
    } catch {}

    const onDocClick = (e) => {
      if (!popEl) return;
      if (popEl.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.' + BTN_CLASS)) return;
      hidePopover();
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && popEl) hidePopover();
    };
    const onScrollOrResize = () => {
      if (popEl) hidePopover();
    };
    document.addEventListener('click', onDocClick, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    let timer = null;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        try { renderButton(); } catch (e) { console.error('[OAT studentlist]', e); }
      }, 250);
    };
    window.__oatStudentListRebuild = schedule;

    const observer = new MutationObserver((muts) => {
      if (popEl && muts.length && muts.every((m) => m.target === popEl || popEl.contains(m.target))) return;
      schedule();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });

    window.__oatStudentListCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      timer = null;
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      hidePopover();
      document.querySelectorAll('.' + BTN_CLASS).forEach((b) => b.remove());
      const st = document.getElementById('__oat_studentlist_style');
      if (st) st.remove();
      window.__oatStudentListRebuild = null;
    };

    schedule();
  }

  function uninstallStudentList() {
    if (window.__oatStudentListCleanup) {
      window.__oatStudentListCleanup();
      window.__oatStudentListCleanup = null;
    }
    window.__oatStudentListInstalled = false;
  }

  OAT.register('studentlist', {
    install: installStudentList,
    uninstall: uninstallStudentList,
    isInstalled: () => !!window.__oatStudentListInstalled,
  });

  window.__oatInstallStudentList = installStudentList;
  window.__oatUninstallStudentList = uninstallStudentList;
  window.__oatIsStudentListInstalled = () => !!window.__oatStudentListInstalled;
})();
