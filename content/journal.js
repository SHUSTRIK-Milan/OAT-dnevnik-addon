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

  // ---------- Подгруппы ----------
  function normText(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  }

  function normSubgroup(v) {
    return normText(v).toLowerCase().replace(/[\s.]+/g, '');
  }

  // Подгруппа в шапке колонки журнала (например "1пг" / "2пг").
  function getColumnSubgroup(th) {
    if(!th) return '';
    const sgEl = th.querySelector('.Q3dG6');
    if(!sgEl) return '';
    const title = sgEl.getAttribute('title');
    const text = normText(title || sgEl.textContent || '');
    if(!text) return '';
    const m = text.match(/\d+\s*пг/i);
    return m ? m[0].replace(/\s+/g, '') : text;
  }

  // Подгруппа в строке планирования (`.mPX75` рядом с датой).
  function getPlanningRowSubgroup(row) {
    if(!row) return '';
    const sgEl = row.querySelector('.mPX75');
    let text = normText(sgEl ? sgEl.textContent : '');
    if(!text) {
      const cell = row.querySelector('td.SV2Hi') || row.children[1];
      const m = (cell && cell.textContent || '').match(/\b\d+\s*пг\b/i);
      if(m) text = normText(m[0]);
    }
    if(!text) return '';
    const m = text.match(/\d+\s*пг/i);
    return m ? m[0].replace(/\s+/g, '') : text;
  }

  function getSubgroupOrdinal(subgroup) {
    const m = normText(subgroup).match(/\d+/);
    if(!m) return null;
    const n = parseInt(m[0], 10);
    return Number.isFinite(n) ? n : null;
  }

  function compareSubgroups(a, b) {
    const oa = getSubgroupOrdinal(a);
    const ob = getSubgroupOrdinal(b);
    if(oa != null && ob != null && oa !== ob) return oa - ob;
    if(oa != null && ob == null) return -1;
    if(oa == null && ob != null) return 1;
    return normText(a).localeCompare(normText(b), 'ru');
  }

  // Все подгруппы, которые встречаются в шапке журнала или в планировании.
  function getAvailableSubgroups() {
    const set = new Set();
    const table = document.querySelector('[data-test-id="journal-table"]');
    const thead = table && table.querySelector('thead');
    if(thead) {
      for(const col of getColumnDatesAndIds(thead)) {
        const sg = normText(col.subgroup);
        if(sg) set.add(sg);
      }
    }
    for(const row of document.querySelectorAll('[data-test-id^="lesson_planning_row_"]')) {
      const sg = getPlanningRowSubgroup(row);
      if(sg) set.add(sg);
    }
    return [...set].sort(compareSubgroups);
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
      result.push({date, lessonId, subgroup: getColumnSubgroup(th)});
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
  function collectPlanRowEntriesByDate() {
    const map = new Map();
    const rows = document.querySelectorAll('[data-test-id^="lesson_planning_row_"]');
    for(const row of rows) {
      const tid = row.getAttribute('data-test-id') || '';
      const id = tid.replace('lesson_planning_row_', '');
      if(!id) continue;

      const pld = row.querySelector('[data-test-id^="planning_lesson_date_"]');
      const dateCell = pld || row.querySelector('td.SV2Hi') || row.children[1];
      let date = normDate(pld?.textContent || '');
      if(!date) date = normDate(dateCell?.textContent || '');
      if(!date) {
        const m = (dateCell?.textContent || '').match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/);
        if(m) date = m[1].padStart(2, '0') + '.' + m[2].padStart(2, '0');
      }
      if(!date) continue;

      if(!map.has(date)) map.set(date, []);
      map.get(date).push({id, subgroup: getPlanningRowSubgroup(row)});
    }
    return map;
  }

  // Совместимый вид: Map<date, string[]> (только id уроков).
  function collectPlanRowsByDate() {
    const entries = collectPlanRowEntriesByDate();
    const map = new Map();
    for(const [date, list] of entries) map.set(date, list.map((e) => e.id));
    return map;
  }

  function findPlanningRow(lessonId) {
    return document.querySelector(`tr[data-test-id="lesson_planning_row_${lessonId}"]`);
  }

  function getLessonSubgroup(lessonId) {
    if(!lessonId) return '';
    const row = findPlanningRow(lessonId);
    return row ? getPlanningRowSubgroup(row) : '';
  }

  // ---------- Тема / часы ----------
  function isThemeFilled(lessonId) {
    let raw = '';
    const el = document.querySelector(`[data-test-id="edit_lesson_theme_${lessonId}"]`);
    if(el) {
      raw = el.textContent || '';
    } else {
      // Фолбэк для read-only / изменённой вёрстки: ячейка темы в строке планирования.
      const row = findPlanningRow(lessonId);
      if(!row) return false;
      const td = row.children[3] || row.querySelector('td.e21CI');
      if(!td) return false;
      const inner = td.querySelector('.z_YCl, ._yWYE') || td;
      raw = inner.textContent || '';
    }
    const txt = normText(raw);
    if(!txt) return false;
    const lower = txt.toLowerCase();
    if(lower === '+' || lower === '-' || lower === '—' || lower === '–') return false;
    if(lower === 'добавить тему' || lower.includes('добавить тему')) return false;
    return true;
  }

  function getLessonHours(lessonId) {
    let el = document.querySelector(`[data-test-id="edit_lesson_hours_${lessonId}"]`);
    if(!el) {
      // Фолбэк: кол-во часов в ячейке строки планирования (если нет data-test-id).
      const row = findPlanningRow(lessonId);
      if(!row) return null;
      el = row.querySelector('td.w0cCl') || row.children[2];
    }
    if(!el) return null;
    const raw = (el.textContent || '').trim().replace(',', '.');
    if(!raw) return null;
    const n = parseFloat(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  // ---------- Сопоставление колонок с уроками ----------
  // Для каждой колонки находим lessonId:
  //   1) colId из шапки — если у него есть часы, берём его;
  //   2) иначе — первый неиспользованный id из планирования для этой даты
  //      (сначала с той же подгруппой) с часами;
  //   3) иначе — fallback: colId или первый неиспользованный (без часов).
  // Возвращаем { date, lessonId, hasHours, subgroup }[] (длины cols.length).
  function resolveColumnLessons(cols, planRowsByDate) {
    const used = new Set();
    const result = [];

    const candId = (c) => (typeof c === 'string' ? c : (c && c.id) || null);
    const candSubgroup = (c) => (typeof c === 'string' ? '' : (c && c.subgroup) || '');

    const pick = (queue, colSg, wantHours, allowOtherSubgroup) => {
      const want = normSubgroup(colSg);
      // Первый проход — точное совпадение подгруппы (включая пустую).
      for(const cand of queue) {
        const id = candId(cand);
        if(!id || used.has(id)) continue;
        if(wantHours && getLessonHours(id) == null) continue;
        if(normSubgroup(candSubgroup(cand)) !== want) continue;
        return id;
      }
      if(!allowOtherSubgroup) return null;
      // Второй проход — любая оставшаяся строка на эту дату.
      for(const cand of queue) {
        const id = candId(cand);
        if(!id || used.has(id)) continue;
        if(wantHours && getLessonHours(id) == null) continue;
        return id;
      }
      return null;
    };

    for(const col of cols) {
      const {date, lessonId: colId} = col;
      if(!date) {
        result.push({date: null, lessonId: null, hasHours: false, subgroup: col.subgroup || ''});
        continue;
      }
      const queue = planRowsByDate.get(date) || [];
      const colSg = col.subgroup || '';

      // 1) colId с часами
      if(colId && !used.has(colId) && getLessonHours(colId) != null) {
        used.add(colId);
        result.push({date, lessonId: colId, hasHours: true, subgroup: colSg});
        continue;
      }

      // 2) из очереди — с той же подгруппой (если есть), иначе любая с часами.
      // Если на эту дату есть строка нужной подгруппы без часов, не подменяем её
      // строкой другой подгруппы с часами (важно при доступе только к одной пг).
      const colSgNorm = normSubgroup(colSg);
      const hasSameSubgroupRow = queue.some((cand) => {
        const id = candId(cand);
        return id && !used.has(id) && normSubgroup(candSubgroup(cand)) === colSgNorm;
      });
      let foundId = pick(queue, colSg, true, false);
      if(!foundId && !hasSameSubgroupRow) foundId = pick(queue, colSg, true, true);
      if(foundId) {
        used.add(foundId);
        result.push({date, lessonId: foundId, hasHours: true, subgroup: colSg});
        continue;
      }

      // 3) fallback
      let fallbackId = null;
      if(colId && !used.has(colId)) {
        fallbackId = colId;
      } else {
        fallbackId = pick(queue, colSg, false, false);
        if(!fallbackId && !hasSameSubgroupRow) fallbackId = pick(queue, colSg, false, true);
      }
      if(fallbackId) used.add(fallbackId);
      result.push({date, lessonId: fallbackId, hasHours: false, subgroup: colSg});
    }

    return result;
  }

  // ---------- Подсчёт часов ----------
  // opts.subgroup — считать только занятия выбранной подгруппы.
  // Занятия без подгруппы (на всю группу) относим к первой подгруппе.
  function computeHoursFromJournalTable(opts) {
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

    const subgroupFilter = normSubgroup(opts && opts.subgroup);
    const availableSubgroups = getAvailableSubgroups();
    const firstSubgroup = normSubgroup(availableSubgroups[0] || '');

    const fromKey = OAT.settings.rangeFrom ? dateKeyIso(OAT.settings.rangeFrom) : null;
    const toKey = OAT.settings.rangeTo ? dateKeyIso(OAT.settings.rangeTo) : null;
    const hasRange = fromKey != null || toKey != null;

    const planRowsByDate = collectPlanRowEntriesByDate();
    const resolved = resolveColumnLessons(cols, planRowsByDate);

    for(let i = 0; i < count; i++) {
      const {date} = cols[i];
      const {lessonId, hasHours} = resolved[i];
      const type = types[i];
      if(!date || !type) continue;

      if(subgroupFilter) {
        const colSg = normText(cols[i].subgroup);
        const lessonSg = getLessonSubgroup(lessonId);
        const effectiveSg = normSubgroup(lessonSg || colSg);
        const matches = effectiveSg === subgroupFilter ||
          (!effectiveSg && subgroupFilter === firstSubgroup);
        if(!matches) continue;
      }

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

    const planRowsByDate = collectPlanRowEntriesByDate();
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
    collectPlanRowEntriesByDate,
    getColumnSubgroup,
    getPlanningRowSubgroup,
    getSubgroupOrdinal,
    getAvailableSubgroups,
    getLessonSubgroup,
    isThemeFilled,
    getLessonHours,
    resolveColumnLessons,
    computeHoursFromJournalTable,
    getCountedColumnsForMarks,
  };
  OAT.loaded['journal'] = true;
})();