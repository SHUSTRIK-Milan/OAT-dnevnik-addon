// content/badges.js — бейджи посещаемости + 💀 отчисленных
(() => {
  const OAT = window.__oat;
  if(!OAT || OAT.loaded['badges']) return;

  let lastBadgesKey = '';
  const greyCache = new WeakMap();

  // ---------- Стили ----------
  function injectBadgeStyles() {
    if(document.getElementById('__oat_badge_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_badge_style';
    style.textContent = `
      [data-test-id="journal-table"] td:has([data-test-id^="person_"]) {
        min-width: 180px !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] {
        min-width: 168px !important;
        display: flex !important;
        align-items: center !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] > a {
        flex: 0 1 auto !important;
        min-width: 0 !important;
        margin-right: auto !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] > div[data-test-id^="send_message_for_person_"] {
        margin-left: 0 !important;
        flex: 0 0 auto !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] a.__oat_expelled_name {
        background: rgba(0, 0, 0, 0.10) !important;
        border-radius: 4px !important;
        padding: 0 4px !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"].__oat_expelled_person {
        background: rgba(0, 0, 0, 0.06) !important;
      }
      [data-test-id="journal-table"] colgroup col:first-child {
        width: 180px !important;
      }
      [data-test-id="journal-table"] thead th:first-child {
        width: 180px !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  // ---------- Проверки ячеек ----------
  function isGreyCell(cell) {
    if(cell.classList && cell.classList.contains('ZLu3X')) return true;

    const cls = cell.className;
    const cached = greyCache.get(cell);
    if(cached && cached.cls === cls) return cached.grey;

    let bg = '';
    try {
      bg = getComputedStyle(cell).backgroundColor || '';
    } catch {}
    const grey = bg === 'rgb(229, 234, 240)'; // #e5eaf0
    greyCache.set(cell, {cls, grey});
    return grey;
  }

  function isAbsentCell(cell) {
    const gowl = cell.querySelector('.gOWl_');
    if(gowl) {
      const t = (gowl.textContent || '').trim().toLowerCase();
      if(t === 'н' || t === 'n') return true;
    } else {
      const t = (cell.textContent || '').trim().toLowerCase();
      if(t === 'н' || t === 'n') return true;
    }
    // Серые клетки (ZLu3X / #e5eaf0) НЕ считаем прогулом:
    // для полностью серого студента они идут как обычные (посещение).
    return false;
  }

  function getBadgeColors(percent) {
    if(percent <= 10) {
      return {bg: 'rgba(0,0,0,0.10)', border: 'rgba(0,0,0,0.35)', color: '#444'};
    }
    if(percent <= 25) {
      return {bg: 'rgba(139,0,0,0.15)', border: 'rgba(139,0,0,0.45)', color: '#7f1d1d'};
    }
    if(percent <= 50) {
      return {bg: 'rgba(255,0,0,0.12)', border: 'rgba(255,0,0,0.40)', color: '#b91c1c'};
    }
    if(percent <= 75) {
      return {bg: 'rgba(255,152,0,0.15)', border: 'rgba(255,152,0,0.45)', color: '#e65100'};
    }
    return {bg: 'rgba(76,175,80,0.15)', border: 'rgba(76,175,80,0.45)', color: '#2e7d32'};
  }

  // ---------- Рендер ----------
  function renderStudentBadges() {
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if(!journalTable) return;

    injectBadgeStyles();

    const counted = OAT.journal.getCountedColumnsForMarks();
    if(!counted) return;

    const totalCounted = counted.filter(Boolean).length;
    if(totalCounted === 0) {
      document.querySelectorAll('.__oat_absence_badge').forEach(b => b.remove());
      document.querySelectorAll('.__oat_expelled_skull').forEach(s => s.remove());
      document.querySelectorAll('a.__oat_expelled_name')
        .forEach(a => a.classList.remove('__oat_expelled_name'));
      document.querySelectorAll('[data-test-id^="person_"].__oat_expelled_person')
        .forEach(el => el.classList.remove('__oat_expelled_person'));
      lastBadgesKey = '';
      return;
    }

    const rows = journalTable.querySelectorAll('tbody tr');
    const badgesData = [];
    const stateKey = [];

    for(const row of rows) {
      const personCell = row.querySelector('div[data-test-id^="person_"]');
      if(!personCell) continue;

      const personTestId = personCell.getAttribute('data-test-id') || '';
      const studentId = personTestId.replace('person_', '');
      if(!studentId) continue;

      const markCells = row.querySelectorAll(
        `td[data-test-id^="mark_person_${studentId}_work_"]`
      );

      let nCount = 0;
      let hasGrey = false;
      let hasNormal = false;

      for(let i = 0; i < markCells.length; i++) {
        const cell = markCells[i];
        const grey = isGreyCell(cell);
        if(grey) hasGrey = true;
        else hasNormal = true;
        if(i < counted.length && counted[i] && isAbsentCell(cell)) nCount++;
      }

      // Отчисленный: есть серые клетки И хотя бы одна обычная
      const isExpelled = hasGrey && hasNormal;

      const percent = Math.max(
        0,
        Math.min(100, Math.round(((totalCounted - nCount) / totalCounted) * 100))
      );

      stateKey.push(`${studentId}:${nCount}:${percent}:${isExpelled ? 1 : 0}`);
      badgesData.push({personCell, nCount, percent, isExpelled});
    }

    const key = stateKey.join('|');
    if(key === lastBadgesKey) return;
    lastBadgesKey = key;

    for(const {personCell, nCount, percent, isExpelled} of badgesData) {
      let badge = personCell.querySelector('.__oat_absence_badge');
      if(!badge) {
        badge = document.createElement('span');
        badge.className = '__oat_absence_badge';
        badge.style.cssText =
          'display:inline-flex !important;' +
          'align-items:center !important;' +
          'justify-content:center !important;' +
          'flex:0 0 auto !important;' +
          'width:44px !important;' +
          'min-width:44px !important;' +
          'max-width:44px !important;' +
          'overflow:visible !important;' +
          'text-overflow:clip !important;' +
          'white-space:nowrap !important;' +
          'margin:0 4px 0 4px !important;' +
          'padding:1px 0 !important;' +
          'border-radius:4px !important;' +
          'font-size:10px !important;' +
          'font-weight:600 !important;' +
          'vertical-align:middle !important;' +
          'cursor:help !important;' +
          'font-family:system-ui,-apple-system,"Segoe UI",sans-serif !important;' +
          'line-height:1.2 !important;' +
          'box-sizing:border-box !important;' +
          'text-align:center !important;';

        badge.addEventListener('click', (e) => e.stopPropagation());

        const sendEl = personCell.querySelector('[data-test-id^="send_message_for_person_"]');
        if(sendEl) {
          sendEl.insertAdjacentElement('beforebegin', badge);
        } else {
          const linkEl = personCell.querySelector('a');
          if(linkEl) linkEl.insertAdjacentElement('afterend', badge);
          else personCell.appendChild(badge);
        }
      }

      if(isExpelled) {
        // Отчисленный: 💀 в бейдже, серый фон person-элемента
        personCell.classList.add('__oat_expelled_person');
        badge.style.background = 'rgba(0,0,0,0.06)';
        badge.style.border = '1px solid rgba(0,0,0,0.25)';
        badge.style.color = '#333';
        badge.textContent = '💀';
        badge.title = 'Отчислен (есть серые клетки)';

        const oldSkull = personCell.querySelector('.__oat_expelled_skull');
        if(oldSkull) oldSkull.remove();
        const linkEl = personCell.querySelector('a');
        if(linkEl) linkEl.classList.remove('__oat_expelled_name');
      } else {
        // Обычный студент (или полностью серая строка): процент посещаемости
        personCell.classList.remove('__oat_expelled_person');
        const colors = getBadgeColors(percent);
        badge.style.background = colors.bg;
        badge.style.border = `1px solid ${colors.border}`;
        badge.style.color = colors.color;
        badge.textContent = `${percent}%`;
        const maxNFor50 = Math.floor(totalCounted * 0.5);
        const needFix = Math.max(0, nCount - maxNFor50);
        badge.title = `Кол-во Н: ${nCount}` +
          (needFix > 0 ? `\nНужно исправить Н: ${needFix}` : '');

        const oldSkull = personCell.querySelector('.__oat_expelled_skull');
        if(oldSkull) oldSkull.remove();
        const linkEl = personCell.querySelector('a');
        if(linkEl) linkEl.classList.remove('__oat_expelled_name');
      }
    }
  }

  // ---------- Установка / удаление ----------
  function installStudentBadges() {
    if(window.__oatBadgesInstalled) return;
    window.__oatBadgesInstalled = true;

    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {renderStudentBadges();} catch(e) {console.error('[OAT badges]', e);}
      }, 250);
    };
    window.__oatBadgesRebuild = schedule;

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {childList: true, subtree: true});

    window.__oatBadgesCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      document.querySelectorAll('.__oat_absence_badge').forEach(b => b.remove());
      document.querySelectorAll('.__oat_expelled_skull').forEach(s => s.remove());
      document.querySelectorAll('a.__oat_expelled_name')
        .forEach(a => a.classList.remove('__oat_expelled_name'));
      document.querySelectorAll('[data-test-id^="person_"].__oat_expelled_person')
        .forEach(el => el.classList.remove('__oat_expelled_person'));
      const st = document.getElementById('__oat_badge_style');
      if(st) st.remove();
      lastBadgesKey = '';
      window.__oatBadgesRebuild = null;
    };

    schedule();
  }

  function uninstallStudentBadges() {
    if(window.__oatBadgesCleanup) {
      window.__oatBadgesCleanup();
      window.__oatBadgesCleanup = null;
    }
    window.__oatBadgesInstalled = false;
  }

  OAT.register('badges', {
    install: installStudentBadges,
    uninstall: uninstallStudentBadges,
    isInstalled: () => !!window.__oatBadgesInstalled,
    onStorageChange: () => {
      if(window.__oatBadgesRebuild) window.__oatBadgesRebuild();
    },
  });

  window.__oatInstallStudentBadges = installStudentBadges;
  window.__oatUninstallStudentBadges = uninstallStudentBadges;
  window.__oatIsStudentBadgesInstalled = () => !!window.__oatBadgesInstalled;
})();