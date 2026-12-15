// content/journal.js — общие функции для таблицы журнала
(() => {
  const OAT = window.__oat;
  if(!OAT || OAT.loaded['journal']) return;

  // ---------- Даты ----------
  function normDate(str) {
    const m = (str || '').match(/(\d{1,2})\.(\d{1,2})/);
    if(!m) return null;
    return m[1].padStart(2, '0') + '.' + m[2].padStart(2, '0');
  }

  function dateKeyDM(dm) {
    const m = (dm || '').match(/(\d{1,2})\.(\d{1,2})/);
    if(!m) return null;
    const dd = Number(m[1]);
    const mm = Number(m[2]);
    if(!dd || !mm) return null;
    const yearOffset = mm >= 9 ? 0 : 1;
    return yearOffset * 10000 + mm * 100 + dd;
  }

  function dateKeyIso(iso) {
    const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if(!m) return null;
    const dd = Number(m[3]);
    const mm = Number(m[2]);
    if(!dd || !mm) return null;
    const yearOffset = mm >= 9 ? 0 : 1;
    return yearOffset * 10000 + mm * 100 + dd;
  }

  // ---------- Столбцы ----------
  function getColumnDates(thead) {
    const trs = thead.querySelectorAll('tr');
    if(trs.length < 2) return [];
    const result = [];
    for(const th of trs[0].querySelectorAll('th')) {
      const kq = th.querySelector('.kQNgd');
      const text = kq ? kq.textContent : th.textContent;
      const date = normDate(text);
      if(date) result.push(date);
    }
    return result;
  }

  function getColumnTypes(thead) {
    const trs = thead.querySelectorAll('tr');
    if(trs.length < 2) return [];
    const result = [];
    for(const th of trs[1].querySelectorAll('th')) {
      const tid = th.getAttribute('data-test-id') || '';
      if(!tid.startsWith('work_type_')) continue;
      const typeEl = th.querySelector('.Q3dG6');
      let type = typeEl ? (typeEl.textContent || '').trim() : '';
      if(!type) {
        // Фолбэк: если хэш-класс сломался, берём текст самого th.
        type = (th.textContent || '').replace(/\s+/g, ' ').trim();
      }
      result.push(type || null);
    }
    return result;
  }

  // ---------- Планирование по датам ----------
  function collectPlanRowsByDate() {
    const map = new Map();
    const rows = document.querySelectorAll('[data-test-id^="lesson_planning_row_"]');
    for(const row of rows) {
      const tid = row.getAttribute('data-test-id') || '';
      const id = tid.replace('lesson_planning_row_', '');
      if(!id) continue;

      const pld = row.querySelector('[data-test-id^="planning_lesson_date_"]');
      const dateCell = pld || row.querySelector('td.SV2Hi') || row.children[1];
      const date = normDate(dateCell?.textContent || '');
      if(!date) continue;

      if(!map.has(date)) map.set(date, []);
      map.get(date).push(id);
    }
    return map;
  }

  // ---------- Тема / часы ----------
  function isThemeFilled(lessonId) {
    const el = document.querySelector(`[data-test-id="edit_lesson_theme_${lessonId}"]`);
    if(!el) return false;
    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if(!txt) return false;
    const lower = txt.toLowerCase();
    if(lower === 'добавить тему' || lower.includes('добавить тему')) return false;
    return true;
  }

  function getLessonHours(lessonId) {
    const el = document.querySelector(`[data-test-id="edit_lesson_hours_${lessonId}"]`);
    if(!el) return null;
    const raw = (el.textContent || '').trim().replace(',', '.');
    if(!raw) return null;
    const n = parseFloat(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  // ---------- Подсчёт часов ----------
  function computeHoursFromJournalTable() {
    const result = {total: 0, byType: {}, skippedTheme: 0, skippedNoHours: 0};
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if(!journalTable) return result;

    const thead = journalTable.querySelector('thead');
    if(!thead) return result;

    const dates = getColumnDates(thead);
    const types = getColumnTypes(thead);
    const count = Math.min(dates.length, types.length);
    if(count === 0) return result;

    const fromKey = OAT.settings.rangeFrom ? dateKeyIso(OAT.settings.rangeFrom) : null;
    const toKey = OAT.settings.rangeTo ? dateKeyIso(OAT.settings.rangeTo) : null;
    const hasRange = fromKey != null || toKey != null;

    const planRowsByDate = collectPlanRowsByDate();

    for(let i = 0; i < count; i++) {
      const date = dates[i];
      const type = types[i];
      if(!date || !type) continue;

      if(hasRange) {
        const dk = dateKeyDM(date);
        if(dk == null) continue;
        if(fromKey != null && dk < fromKey) continue;
        if(toKey != null && dk > toKey) continue;
      }

      const queue = planRowsByDate.get(date);
      if(!queue || !queue.length) continue;

      const lessonId = queue.shift();

      const hours = getLessonHours(lessonId);
      if(hours == null) {
        result.skippedNoHours += 1;
        continue;
      }

      if(OAT.settings.themeRequired && !isThemeFilled(lessonId)) {
        result.skippedTheme += hours;
        continue;
      }

      result.total += hours;
      result.byType[type] = (result.byType[type] || 0) + hours;
    }

    return result;
  }

  // ---------- Учтённые столбцы (тема заполнена) ----------
  function getCountedColumnsForMarks() {
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if(!journalTable) return null;

    const thead = journalTable.querySelector('thead');
    if(!thead) return null;

    const dates = getColumnDates(thead);
    const types = getColumnTypes(thead);
    const count = Math.min(dates.length, types.length);
    if(count === 0) return null;

    const planRowsByDate = collectPlanRowsByDate();
    const counted = new Array(count).fill(false);

    for(let i = 0; i < count; i++) {
      const date = dates[i];
      const type = types[i];
      if(!date || !type) continue;

      const queue = planRowsByDate.get(date);
      if(!queue || !queue.length) continue;

      const lessonId = queue.shift();
      if(isThemeFilled(lessonId)) counted[i] = true;
    }

    return counted;
  }

  OAT.journal = {
    normDate,
    dateKeyDM,
    dateKeyIso,
    getColumnDates,
    getColumnTypes,
    collectPlanRowsByDate,
    isThemeFilled,
    getLessonHours,
    computeHoursFromJournalTable,
    getCountedColumnsForMarks,
  };
  OAT.loaded['journal'] = true;
})();