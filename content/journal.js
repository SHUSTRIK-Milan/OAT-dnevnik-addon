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

  function getColumnDatesAndIds(thead) {
    const trs = thead.querySelectorAll('tr');
    if(trs.length < 2) return [];
    const result = [];
    for(const th of trs[0].querySelectorAll('th')) {
      const kq = th.querySelector('.kQNgd');
      const text = kq ? kq.textContent : th.textContent;
      const date = normDate(text);
      if(!date) continue;

      const linkEl = (kq || th).querySelector('[data-test-id^="lesson_date_"]');
      let lessonId = null;
      if(linkEl) {
        const tid = linkEl.getAttribute('data-test-id') || '';
        lessonId = tid.replace('lesson_date_', '');
      }
      result.push({date, lessonId});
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

  // ---------- Сопоставление колонок с уроками ----------
  // Для каждой колонки находим lessonId:
  //   1) colId из шапки — если у него есть часы, берём его;
  //   2) иначе — первый неиспользованный id из планирования для этой даты с часами;
  //   3) иначе — fallback: colId или первый неиспользованный (без часов).
  // Возвращаем { date, lessonId, hasHours }[] (длины cols.length).
  function resolveColumnLessons(cols, planRowsByDate) {
    const used = new Set();
    const result = [];

    for(const col of cols) {
      const {date, lessonId: colId} = col;
      if(!date) {
        result.push({date: null, lessonId: null, hasHours: false});
        continue;
      }
      const queue = planRowsByDate.get(date) || [];

      // 1) colId с часами
      if(colId && !used.has(colId) && getLessonHours(colId) != null) {
        used.add(colId);
        result.push({date, lessonId: colId, hasHours: true});
        continue;
      }

      // 2) из очереди — первый неиспользованный с часами
      let foundId = null;
      for(const cand of queue) {
        if(used.has(cand)) continue;
        if(getLessonHours(cand) != null) {
          foundId = cand;
          break;
        }
      }
      if(foundId) {
        used.add(foundId);
        result.push({date, lessonId: foundId, hasHours: true});
        continue;
      }

      // 3) fallback
      let fallbackId = null;
      if(colId && !used.has(colId)) {
        fallbackId = colId;
      } else {
        for(const cand of queue) {
          if(!used.has(cand)) {fallbackId = cand; break;}
        }
      }
      if(fallbackId) used.add(fallbackId);
      result.push({date, lessonId: fallbackId, hasHours: false});
    }

    return result;
  }

  // ---------- Подсчёт часов ----------
  function computeHoursFromJournalTable() {
    const result = {
      total: 0, byType: {},
      skippedTheme: 0, skippedNoHours: 0,
      skippedThemeDates: [], skippedNoHoursDates: [],
    };
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if(!journalTable) return result;

    const thead = journalTable.querySelector('thead');
    if(!thead) return result;

    const cols = getColumnDatesAndIds(thead);
    const types = getColumnTypes(thead);
    const count = Math.min(cols.length, types.length);
    if(count === 0) return result;

    const fromKey = OAT.settings.rangeFrom ? dateKeyIso(OAT.settings.rangeFrom) : null;
    const toKey = OAT.settings.rangeTo ? dateKeyIso(OAT.settings.rangeTo) : null;
    const hasRange = fromKey != null || toKey != null;

    const planRowsByDate = collectPlanRowsByDate();
    const resolved = resolveColumnLessons(cols, planRowsByDate);

    for(let i = 0; i < count; i++) {
      const {date} = cols[i];
      const {lessonId, hasHours} = resolved[i];
      const type = types[i];
      if(!date || !type) continue;

      if(hasRange) {
        const dk = dateKeyDM(date);
        if(dk == null) continue;
        if(fromKey != null && dk < fromKey) continue;
        if(toKey != null && dk > toKey) continue;
      }

      if(!hasHours || !lessonId) {
        result.skippedNoHours += 1;
        result.skippedNoHoursDates.push(date);
        continue;
      }

      const hours = getLessonHours(lessonId);
      if(hours == null) {
        result.skippedNoHours += 1;
        result.skippedNoHoursDates.push(date);
        continue;
      }

      if(OAT.settings.themeRequired && !isThemeFilled(lessonId)) {
        result.skippedTheme += hours;
        result.skippedThemeDates.push(date);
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

    const cols = getColumnDatesAndIds(thead);
    const types = getColumnTypes(thead);
    const count = Math.min(cols.length, types.length);
    if(count === 0) return null;

    const planRowsByDate = collectPlanRowsByDate();
    const resolved = resolveColumnLessons(cols, planRowsByDate);
    const counted = new Array(count).fill(false);

    for(let i = 0; i < count; i++) {
      const {date} = cols[i];
      const {lessonId} = resolved[i];
      const type = types[i];
      if(!date || !type) continue;
      if(!lessonId) continue;
      if(isThemeFilled(lessonId)) counted[i] = true;
    }

    return counted;
  }

  OAT.journal = {
    normDate,
    dateKeyDM,
    dateKeyIso,
    getColumnDates,
    getColumnDatesAndIds,
    getColumnTypes,
    collectPlanRowsByDate,
    isThemeFilled,
    getLessonHours,
    resolveColumnLessons,
    computeHoursFromJournalTable,
    getCountedColumnsForMarks,
  };
  OAT.loaded['journal'] = true;
})();