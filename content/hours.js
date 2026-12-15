// content/hours.js — компактная пилюля часов + поповер с подробностями
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['hours']) return;

  const BTN_CLASS = '__oat_hours_block';
  const POPOVER_CLASS = '__oat_hours_popover';
  const POPOVER_ID = '__oat_hours_popover';

  let lastHoursKey = '';
  let isOpen = false;
  let popoverEl = null;
  let btnEl = null;

  // ---------- Стили ----------
  function injectHoursStyles() {
    if (document.getElementById('__oat_hours_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_hours_style';
    style.textContent = `
      .asyncJournalDayWeekBanner,
      .asyncJournalSubjectBanner,
      [data-test-id="journal-header"] > div > div:has(.asyncJournalDayWeekBanner),
      [data-test-id="journal-header"] > div > div:has(.asyncJournalSubjectBanner),
      .UZsOm ~ .rVtWe,
      .UZsOm ~ .rVtWe .t4aup {
        display: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function applyHeaderMargin() {
    const bc = document.querySelector('[data-test-id="breadcrumbs"]');
    const el = bc ? bc.parentElement : document.querySelector('.UZsOm');
    if (!el) return;
    if (el.style.marginBottom === '-15px') el.style.marginBottom = '';
    if (el.style.position === 'relative') el.style.position = '';
    if (el.style.zIndex === '20') el.style.zIndex = '';
  }

  // ---------- Данные ----------
  function getHoursData() {
    return OAT.journal.computeHoursFromJournalTable();
  }

  function hasSkipped(data) {
    return data.skippedTheme > 0 || data.skippedNoHours > 0;
  }

  // ---------- Кнопка-пилюля ----------
  function createButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.style.cssText =
      'display:inline-flex;align-items:center;gap:6px;' +
      'margin-left:12px;vertical-align:middle;' +
      'padding:5px 10px;border-radius:8px;' +
      'background:#eef4ff;border:1px solid #b6d4fb;' +
      'font:600 13px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;' +
      'color:#0d47a1;cursor:pointer;white-space:nowrap;';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePopover(btn);
    });
    return btn;
  }

  function updateButton(btn, data) {
    btn.innerHTML = '';

    const label = document.createElement('span');
    label.textContent = `${data.total} ч`;
    btn.appendChild(label);

    if (hasSkipped(data)) {
      const badge = document.createElement('span');
      badge.textContent = '!';
      badge.title = 'Есть пропущенные занятия — нажмите для подробностей';
      badge.style.cssText =
        'display:inline-flex;align-items:center;justify-content:center;' +
        'width:14px;height:14px;border-radius:50%;' +
        'background:rgba(255,152,0,0.2);border:1px solid rgba(255,152,0,0.6);' +
        'color:#e65100;font-size:10px;font-weight:700;line-height:1;';
      btn.appendChild(badge);
      btn.title = 'Есть пропущенные занятия — нажмите для подробностей';
    } else {
      btn.title = 'Часы — нажмите для подробностей';
    }
  }

  // ---------- Поповер ----------
  function closePopover() {
    if (popoverEl) {
      popoverEl.remove();
      popoverEl = null;
    }
    isOpen = false;
  }

  function positionPopover() {
    if (!popoverEl || !btnEl) return;
    const r = btnEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popW = popoverEl.offsetWidth;
    const popH = popoverEl.offsetHeight;

    let left = r.left;
    if (left + popW > vw - 8) left = Math.max(8, vw - popW - 8);
    if (left < 8) left = 8;

    let top = r.bottom + 6;
    if (top + popH > vh - 8 && r.top - popH - 6 >= 8) {
      top = r.top - popH - 6;
    }

    popoverEl.style.left = left + 'px';
    popoverEl.style.top = top + 'px';
  }

  function buildRangeRow() {
    const row = document.createElement('div');
    row.className = '__oat_range_ctrl';
    row.style.cssText =
      'display:flex;align-items:center;gap:4px;font-size:12px;color:#57606a;' +
      'margin-bottom:8px;';
    row.addEventListener('click', (e) => e.stopPropagation());

    const label = document.createElement('span');
    label.textContent = 'Период:';
    label.style.cssText = 'font-size:12px;color:#57606a;margin-right:2px;';

    const fromInput = document.createElement('input');
    fromInput.type = 'date';
    fromInput.className = '__oat_range_from';
    fromInput.title = 'Начало периода (включительно)';
    fromInput.style.cssText =
      'padding:2px 5px;border:1px solid #c7d0da;border-radius:4px;' +
      'font-size:12px;font-family:inherit;color:#1f2328;background:#fff;' +
      'width:auto;';
    fromInput.value = OAT.settings.rangeFrom;
    fromInput.addEventListener('change', () => {
      OAT.settings.rangeFrom = fromInput.value;
      OAT.saveRangeSettings();
      lastHoursKey = '';
      renderHoursBlock();
    });

    const dash = document.createElement('span');
    dash.textContent = '—';
    dash.style.cssText = 'color:#57606a;';

    const toInput = document.createElement('input');
    toInput.type = 'date';
    toInput.className = '__oat_range_to';
    toInput.title = 'Конец периода (включительно)';
    toInput.style.cssText = fromInput.style.cssText;
    toInput.value = OAT.settings.rangeTo;
    toInput.addEventListener('change', () => {
      OAT.settings.rangeTo = toInput.value;
      OAT.saveRangeSettings();
      lastHoursKey = '';
      renderHoursBlock();
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.textContent = '×';
    clearBtn.title = 'Сбросить период';
    clearBtn.style.cssText =
      'padding:1px 5px;border:1px solid #c7d0da;background:#fff;' +
      'border-radius:4px;font-size:12px;cursor:pointer;color:#cf222e;' +
      'line-height:1;font-family:inherit;';
    clearBtn.addEventListener('click', () => {
      OAT.settings.rangeFrom = '';
      OAT.settings.rangeTo = '';
      OAT.saveRangeSettings();
      lastHoursKey = '';
      renderHoursBlock();
    });

    row.append(label, fromInput, dash, toInput, clearBtn);
    return row;
  }

  function buildPopoverContent(data) {
    const root = document.createElement('div');
    root.style.cssText = 'display:flex;flex-direction:column;gap:0;';

    // Период
    root.appendChild(buildRangeRow());

    // Итог
    const totalRow = document.createElement('div');
    totalRow.style.cssText =
      'display:flex;align-items:baseline;gap:6px;margin-bottom:6px;';
    const totalLabel = document.createElement('span');
    totalLabel.textContent = 'Всего:';
    totalLabel.style.cssText = 'font-size:12px;color:#57606a;';
    const totalValue = document.createElement('span');
    totalValue.textContent = `${data.total} ч`;
    totalValue.style.cssText =
      'font-size:20px;font-weight:700;color:#0d47a1;line-height:1;';
    totalRow.append(totalLabel, totalValue);
    root.appendChild(totalRow);

    // Разбивка по типам
    const entries = Object.entries(data.byType)
      .sort((a, b) => a[0].localeCompare(b[0], 'ru'));
    if (entries.length) {
      const list = document.createElement('div');
      list.style.cssText =
        'display:flex;flex-direction:column;gap:2px;font-size:12px;color:#1f2328;';
      for (const [type, hours] of entries) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;';
        const t = document.createElement('span');
        t.textContent = type;
        const h = document.createElement('span');
        h.textContent = `${hours} ч`;
        h.style.cssText = 'color:#57606a;';
        row.append(t, h);
        list.appendChild(row);
      }
      root.appendChild(list);
    }

    // Отдельный блок «Пропущено»
    if (hasSkipped(data)) {
      const sep = document.createElement('div');
      sep.style.cssText =
        'border-top:1px solid #eaeef2;margin:10px 0 8px;';
      root.appendChild(sep);

      const title = document.createElement('div');
      title.textContent = 'Пропущено';
      title.style.cssText =
        'font-size:11px;font-weight:700;color:#57606a;' +
        'text-transform:uppercase;letter-spacing:.3px;margin-bottom:4px;';
      root.appendChild(title);

      const list = document.createElement('div');
      list.style.cssText =
        'display:flex;flex-direction:column;gap:2px;font-size:12px;color:#1f2328;';

      if (data.skippedTheme > 0) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;';
        const t = document.createElement('span');
        t.textContent = 'Без темы';
        const h = document.createElement('span');
        h.textContent = `${data.skippedTheme} ч`;
        h.style.cssText = 'color:#57606a;';
        row.append(t, h);
        list.appendChild(row);
      }

      if (data.skippedNoHours > 0) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;';
        const t = document.createElement('span');
        t.textContent = 'Без часов';
        const h = document.createElement('span');
        h.textContent = `${data.skippedNoHours} зан.`;
        h.style.cssText = 'color:#57606a;';
        row.append(t, h);
        list.appendChild(row);
      }

      root.appendChild(list);
    }

    return root;
  }

  function updatePopover(data) {
    if (!popoverEl) return;
    const prevActive = document.activeElement;
    const prevActiveClass = prevActive && prevActive.className || '';

    popoverEl.innerHTML = '';
    popoverEl.appendChild(buildPopoverContent(data));
    positionPopover();

    // Восстановить фокус на инпуте, если он был
    if (prevActiveClass.includes('__oat_range_from')) {
      popoverEl.querySelector('.__oat_range_from')?.focus();
    } else if (prevActiveClass.includes('__oat_range_to')) {
      popoverEl.querySelector('.__oat_range_to')?.focus();
    }
  }

  function openPopover() {
    if (isOpen) return;
    isOpen = true;

    popoverEl = document.createElement('div');
    popoverEl.id = POPOVER_ID;
    popoverEl.className = POPOVER_CLASS;
    popoverEl.style.cssText =
      'position:fixed;z-index:10000;' +
      'min-width:240px;max-width:340px;' +
      'background:#fff;border:1px solid #d0d7de;border-radius:10px;' +
      'box-shadow:0 8px 24px rgba(0,0,0,.15);padding:12px;' +
      'font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;' +
      'color:#1f2328;box-sizing:border-box;';

    popoverEl.addEventListener('click', (e) => e.stopPropagation());

    document.body.appendChild(popoverEl);
    updatePopover(getHoursData());
  }

  function togglePopover(btn) {
    btnEl = btn;
    if (isOpen) closePopover();
    else openPopover();
  }

  // ---------- Рендер ----------
  function renderHoursBlock() {
    applyHeaderMargin();

    const header = document.querySelector('[data-test-id="journal-header"]');
    if (!header) return;

    const anchor =
      header.querySelector('[data-test-id="new-post-for"]')?.parentElement ||
      header.querySelector('.Ntgtz');
    if (!anchor) return;

    // Кнопка
    let btn = anchor.querySelector(':scope > .' + BTN_CLASS);
    if (!btn) {
      btn = createButton();
      anchor.appendChild(btn);
      btnEl = btn;
      lastHoursKey = '';
    }

    const data = getHoursData();
    const key = JSON.stringify({
      total: data.total,
      byType: data.byType,
      skippedTheme: data.skippedTheme,
      skippedNoHours: data.skippedNoHours,
      from: OAT.settings.rangeFrom,
      to: OAT.settings.rangeTo,
    });

    if (key !== lastHoursKey) {
      lastHoursKey = key;
      updateButton(btn, data);
      if (isOpen) updatePopover(data);
    }
  }

  // ---------- Установка / удаление ----------
  function onDocClick(e) {
    if (!isOpen) return;
    if (popoverEl && popoverEl.contains(e.target)) return;
    if (btnEl && btnEl.contains(e.target)) return;
    closePopover();
  }

  function onDocKeyDown(e) {
    if (isOpen && e.key === 'Escape') closePopover();
  }

  function onResizeScroll() {
    if (isOpen) positionPopover();
  }

  function installHoursBlock() {
    if (window.__oatHoursBlockInstalled) return;
    window.__oatHoursBlockInstalled = true;

    injectHoursStyles();

    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try { renderHoursBlock(); } catch (e) { console.error('[OAT hours]', e); }
      }, 250);
    };
    window.__oatHoursBlockRebuild = schedule;

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });

    document.addEventListener('click', onDocClick, true);
    document.addEventListener('keydown', onDocKeyDown, true);
    window.addEventListener('resize', onResizeScroll);
    window.addEventListener('scroll', onResizeScroll, true);

    window.__oatHoursBlockCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('keydown', onDocKeyDown, true);
      window.removeEventListener('resize', onResizeScroll);
      window.removeEventListener('scroll', onResizeScroll, true);
      closePopover();
      document.querySelectorAll('.' + BTN_CLASS).forEach(b => b.remove());
      const st = document.getElementById('__oat_hours_style');
      if (st) st.remove();
      window.__oatHoursBlockRebuild = null;
    };

    schedule();
  }

  function uninstallHoursBlock() {
    if (window.__oatHoursBlockCleanup) {
      window.__oatHoursBlockCleanup();
      window.__oatHoursBlockCleanup = null;
    }
    window.__oatHoursBlockInstalled = false;
  }

  OAT.register('hours', {
    install: installHoursBlock,
    uninstall: uninstallHoursBlock,
    isInstalled: () => !!window.__oatHoursBlockInstalled,
    onStorageChange: () => {
      if (window.__oatHoursBlockRebuild) window.__oatHoursBlockRebuild();
    },
  });

  window.__oatInstallHoursBlock     = installHoursBlock;
  window.__oatUninstallHoursBlock   = uninstallHoursBlock;
  window.__oatIsHoursBlockInstalled = () => !!window.__oatHoursBlockInstalled;
})();