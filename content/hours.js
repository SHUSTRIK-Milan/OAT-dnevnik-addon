// content/hours.js — блок часов + диапазон дат
(() => {
  const OAT = window.__oat;
  if(!OAT || OAT.loaded['hours']) return;

  const HOURS_BLOCK_CLASS = '__oat_hours_block';
  let lastHoursKey = '';

  // ---------- Контролы диапазона ----------
  function buildRangeControls() {
    const ctrl = document.createElement('div');
    ctrl.className = '__oat_range_ctrl';
    ctrl.style.cssText =
      'display:inline-flex;align-items:center;gap:4px;font-size:12px;color:#57606a;';
    ctrl.addEventListener('click', (e) => e.stopPropagation());

    const label = document.createElement('span');
    label.textContent = 'Период:';
    label.style.cssText = 'font-size:12px;color:#57606a;margin-right:2px;';

    const fromInput = document.createElement('input');
    fromInput.type = 'date';
    fromInput.className = '__oat_range_from';
    fromInput.title = 'Начало периода (включительно)';
    fromInput.style.cssText =
      'padding:3px 6px;border:1px solid #c7d0da;border-radius:4px;' +
      'font-size:12px;font-family:inherit;color:#1f2328;background:#fff;';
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
    toInput.style.cssText =
      'padding:3px 6px;border:1px solid #c7d0da;border-radius:4px;' +
      'font-size:12px;font-family:inherit;color:#1f2328;background:#fff;';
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
      'padding:2px 6px;border:1px solid #c7d0da;background:#fff;' +
      'border-radius:4px;font-size:12px;cursor:pointer;color:#cf222e;' +
      'line-height:1;font-family:inherit;';
    clearBtn.addEventListener('click', () => {
      OAT.settings.rangeFrom = '';
      OAT.settings.rangeTo = '';
      OAT.saveRangeSettings();
      fromInput.value = '';
      toInput.value = '';
      lastHoursKey = '';
      renderHoursBlock();
    });

    ctrl.append(label, fromInput, dash, toInput, clearBtn);
    return ctrl;
  }

  function injectHoursStyles() {
    if(document.getElementById('__oat_hours_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_hours_style';
    style.textContent = `
    /* Скрываем рекламный блок под хедером.
       Основной селектор — семантический класс .asyncJournalDayWeekBanner,
       остальные — фолбэк на хэши. */
    .asyncJournalDayWeekBanner,
    [data-test-id="journal-header"] > div > div:has(.asyncJournalDayWeekBanner),
    .UZsOm ~ .rVtWe,
    .UZsOm ~ .rVtWe .t4aup {
      display: none !important;
    }
  `;
    (document.head || document.documentElement).appendChild(style);
  }

  function applyHeaderMargin() {
    // Стабильный поиск: контейнер `.UZsOm` — родитель `[data-test-id="breadcrumbs"]`.
    // Если он есть — берём его; иначе фолбэк на хэш.
    const bc = document.querySelector('[data-test-id="breadcrumbs"]');
    const el = bc ? bc.parentElement : document.querySelector('.UZsOm');
    if(!el) return;

    // Убираем старый костыль с отрицательным отступом (если он был из прошлых версий).
    if(el.style.marginBottom === '-15px') el.style.marginBottom = '';
    if(el.style.position === 'relative') el.style.position = '';
    if(el.style.zIndex === '20') el.style.zIndex = '';
  }

  // ---------- Рендер блока часов ----------
  function renderHoursBlock() {
    applyHeaderMargin();

    const header = document.querySelector('[data-test-id="journal-header"]');
    if(!header) return;

    const anchor =
      header.querySelector('[data-test-id="new-post-for"]')?.parentElement ||
      header.querySelector('.Ntgtz');
    if(!anchor) return;

    const {total, byType, skippedTheme, skippedNoHours} =
      OAT.journal.computeHoursFromJournalTable();

    const key = JSON.stringify({
      total, byType, skippedTheme, skippedNoHours,
      from: OAT.settings.rangeFrom, to: OAT.settings.rangeTo,
    });

    let block = anchor.querySelector(':scope > .' + HOURS_BLOCK_CLASS);
    if(!block) {
      block = document.createElement('div');
      block.className = HOURS_BLOCK_CLASS;
      block.style.cssText =
        'display:inline-flex;align-items:center;margin-left:12px;vertical-align:middle;' +
        'gap:8px;flex-wrap:wrap;';
      anchor.appendChild(block);
      lastHoursKey = '';
    }

    if(key === lastHoursKey) return;
    lastHoursKey = key;

    let rangeCtrl = block.querySelector(':scope > .__oat_range_ctrl');
    if(!rangeCtrl) {
      rangeCtrl = buildRangeControls();
      block.appendChild(rangeCtrl);
    }

    let inner = block.querySelector(':scope > .__oat_hours_inner');
    if(!inner) {
      inner = document.createElement('div');
      inner.className = '__oat_hours_inner';
      inner.style.cssText =
        'background:#2196f3;color:#fff;border-radius:8px;padding:6px 12px;' +
        'font-weight:700;font-size:13px;line-height:1.35;text-align:left;' +
        'box-shadow:0 2px 8px rgba(33,150,243,.35);white-space:nowrap;' +
        'font-family:system-ui,-apple-system,"Segoe UI",sans-serif;';
      block.appendChild(inner);
    }

    inner.innerHTML = '';

    const lines = [`Всего часов: ${total}`];
    const entries = Object.entries(byType)
      .sort((a, b) => a[0].localeCompare(b[0], 'ru'));
    for(const [type, hours] of entries) {
      lines.push(`${type}: ${hours}`);
    }
    if(skippedTheme > 0) {
      lines.push(`Не учтено (без темы): ${skippedTheme}`);
    }
    if(skippedNoHours > 0) {
      lines.push(`Не учтено (нет часов): ${skippedNoHours} зан.`);
    }

    lines.forEach((line, i) => {
      if(i > 0) inner.appendChild(document.createElement('br'));
      inner.appendChild(document.createTextNode(line));
    });
  }

  // ---------- Установка / удаление ----------
  function installHoursBlock() {
    if(window.__oatHoursBlockInstalled) return;
    window.__oatHoursBlockInstalled = true;

    let timer = null;
    injectHoursStyles();
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {renderHoursBlock();} catch(e) {console.error('[OAT hours]', e);}
      }, 250);
    };
    window.__oatHoursBlockRebuild = schedule;

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {childList: true, subtree: true});

    window.__oatHoursBlockCleanup = () => {
      const st = document.getElementById('__oat_hours_style');
      if(st) st.remove();
      observer.disconnect();
      clearTimeout(timer);
      document.querySelectorAll('.' + HOURS_BLOCK_CLASS).forEach(b => b.remove());
      window.__oatHoursBlockRebuild = null;
    };

    schedule();
  }

  function uninstallHoursBlock() {
    if(window.__oatHoursBlockCleanup) {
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
      if(window.__oatHoursBlockRebuild) window.__oatHoursBlockRebuild();
    },
  });

  window.__oatInstallHoursBlock = installHoursBlock;
  window.__oatUninstallHoursBlock = uninstallHoursBlock;
  window.__oatIsHoursBlockInstalled = () => !!window.__oatHoursBlockInstalled;
})();