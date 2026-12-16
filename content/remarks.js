// content/remarks.js — замечания (без часов / без темы), авто-проставление часов,
// формирование таблицы замечаний для Excel, метаданные шапки журнала.
// Библиотека: функций UI нет, их добавляет hours.js в попап часов.
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['remarks']) return;

  const { sleep, waitFor } = OAT.utils;

  // ---------- Дата ----------
  // "02.09.2026" -> Date (локальная полночь)
  function parseFullDate(str) {
    const m = (str || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!m) return null;
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (!d || !mo || !y) return null;
    return new Date(y, mo - 1, d);
  }

  function todayDate() {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }

  // "2026-09-01" (ISO, из настроек периода) -> Date (локальная полночь)
  function parseIsoDate(iso) {
    const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const d = Number(m[3]);
    const mo = Number(m[2]);
    const y = Number(m[1]);
    if (!d || !mo || !y) return null;
    return new Date(y, mo - 1, d);
  }

  // ---------- Шапка (группа / предмет / преподаватель) ----------
  // Убираем tooltip-блоки (.tvlOr), чтобы textContent не дублировался.
  function cleanText(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    clone.querySelectorAll('.tvlOr').forEach((n) => n.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function getHeaderInfo() {
    const group = cleanText(document.querySelector('[data-test-id="selected-group"]'));
    const subject = cleanText(document.querySelector('[data-test-id="selected-subject"]'));
    const teacherLink = document.querySelector('[data-test-id="subject-teachers"] a');
    const teacher = teacherLink ? (teacherLink.textContent || '').trim() : '';
    return { group, subject, teacher };
  }

  // ---------- Строки планирования ----------
  function getPlanningRows() {
    const rows = document.querySelectorAll('[data-test-id^="lesson_planning_row_"]');
    const out = [];
    for (const row of rows) {
      const id = (row.getAttribute('data-test-id') || '').replace('lesson_planning_row_', '');
      if (!id) continue;
      const dateEl = row.querySelector('[data-test-id^="planning_lesson_date_"]');
      const dateFull = (dateEl ? dateEl.textContent : '').trim();
      out.push({ id, row, dateFull });
    }
    return out;
  }

  // Отменённое занятие (есть бейдж "отменён") — не считаем замечанием.
  function isCancelled(row) {
    if (!row) return false;
    if (row.classList.contains('__oat_cancelled_row')) return true;
    if (row.querySelector('.XMCKc')) return true;
    return /отмен[её]н/i.test(row.textContent || '');
  }

  // ---------- Настройка: часы по умолчанию ----------
  function getDefaultHours() {
    const raw = Number(OAT.settings.defaultHours);
    if (Number.isFinite(raw) && raw > 0) return raw;
    return 2;
  }

  // ---------- Сбор замечаний ----------
  // Возвращает [{ id, date 'DD.MM', dateFull 'DD.MM.YYYY', reason 'часы'|'тема', ts }]
  // только по занятиям с датой <= сегодня (прошедшие и текущие), исключая отменённые
  // и учитывая выбранный период (oatRangeFrom / oatRangeTo).
  // opts.ignorePeriod = true — не фильтровать по периоду.
  function collectRemarks(opts) {
    const ignorePeriod = !!(opts && opts.ignorePeriod);
    const today = todayDate();
    const from = ignorePeriod ? null : parseIsoDate(OAT.settings.rangeFrom);
    const to = ignorePeriod ? null : parseIsoDate(OAT.settings.rangeTo);
    const remarks = [];
    for (const r of getPlanningRows()) {
      if (isCancelled(r.row)) continue;
      const d = parseFullDate(r.dateFull);
      if (!d) continue;
      if (d > today) continue;
      if (from && d < from) continue;
      if (to && d > to) continue;

      const noHours = OAT.journal.getLessonHours(r.id) == null;
      const noTheme = !OAT.journal.isThemeFilled(r.id);
      if (!noHours && !noTheme) continue;

      const reasons = [];
      if (noHours) reasons.push('часы');
      if (noTheme) reasons.push('тема');

      const date = OAT.journal.normDate(r.dateFull) || '';
      remarks.push({
        id: r.id,
        date,
        dateFull: r.dateFull,
        reasons,
        reason: reasons.join('+'),
        ts: d.getTime(),
      });
    }
    remarks.sort((a, b) => (a.ts - b.ts) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return remarks;
  }

  function isPeriodActive() {
    return !!(parseIsoDate(OAT.settings.rangeFrom) || parseIsoDate(OAT.settings.rangeTo));
  }

  function getRemarksSummary() {
    const remarks = collectRemarks();
    let hours = 0;
    let theme = 0;
    for (const r of remarks) {
      if (r.reasons.includes('часы')) hours++;
      if (r.reasons.includes('тема')) theme++;
    }

    const periodActive = isPeriodActive();
    let allTotal = remarks.length;
    let allHours = hours;
    let allTheme = theme;
    if (periodActive) {
      const all = collectRemarks({ ignorePeriod: true });
      allTotal = all.length;
      allHours = 0;
      allTheme = 0;
      for (const r of all) {
        if (r.reasons.includes('часы')) allHours++;
        if (r.reasons.includes('тема')) allTheme++;
      }
    }

    return {
      total: remarks.length,
      hours,
      theme,
      remarks,
      periodActive,
      allTotal,
      allHours,
      allTheme,
    };
  }

  // ---------- Таблица замечаний (TSV для Excel) ----------
  // Строки данных; заголовок добавляется только при includeHeader = true.
  function buildRemarksTSV(includeHeader) {
    const { group, subject, teacher } = getHeaderInfo();
    const remarks = collectRemarks();
    const esc = (s) => String(s == null ? '' : s).replace(/[\t\r\n]+/g, ' ').trim();
    const lines = [];
    if (includeHeader) {
      lines.push(['Группа', 'Предмет', 'Преподаватель', 'Причина замечания', 'Дата занятия'].join('\t'));
    }
    for (const r of remarks) {
      lines.push([
        esc(group),
        esc(subject),
        esc(teacher),
        r.reason,
        esc(r.dateFull),
      ].join('\t'));
    }
    return lines.join('\n');
  }

  // ---------- Таблица замечаний (CSV для Excel) ----------
  // Разделитель ';' — корректно открывается в Excel с русской локалью.
  // Поля с разделителем/кавычками/переносами заключаются в кавычки.
  function buildRemarksCSV(includeHeader) {
    const { group, subject, teacher } = getHeaderInfo();
    const remarks = collectRemarks();
    const SEP = ';';
    const cell = (v) => {
      const s = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim();
      return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [];
    if (includeHeader) {
      lines.push(['Группа', 'Предмет', 'Преподаватель', 'Причина замечания', 'Дата занятия'].map(cell).join(SEP));
    }
    for (const r of remarks) {
      lines.push([
        cell(group),
        cell(subject),
        cell(teacher),
        cell(r.reason),
        cell(r.dateFull),
      ].join(SEP));
    }
    return lines.join('\r\n');
  }

  // Данные для таблицы-предпросмотра (с метаданными строки для перехода).
  function getRemarksTable() {
    const { group, subject, teacher } = getHeaderInfo();
    const remarks = collectRemarks();
    const esc = (s) => String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').trim();
    const header = ['Группа', 'Предмет', 'Преподаватель', 'Причина замечания', 'Дата занятия'];
    const rows = remarks.map((r) => ({
      id: r.id,
      reason: r.reason,
      cells: [
        esc(group),
        esc(subject),
        esc(teacher),
        r.reason,
        esc(r.dateFull),
      ],
    }));
    return { header, rows };
  }

  // ---------- Подсветка замечания ----------
  // Скроллит к строке планирования и «мигает» её жёлтым.
  function flashRemark(id) {
    const row = document.querySelector(`tr[data-test-id="lesson_planning_row_${id}"]`);
    if (!row) return false;
    try { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    catch { try { row.scrollIntoView(); } catch {} }

    row.classList.remove('__oat_row_flash');
    void row.offsetWidth; // перезапуск CSS-анимации
    row.classList.add('__oat_row_flash');
    setTimeout(() => {
      try { row.classList.remove('__oat_row_flash'); } catch {}
    }, 1400);
    return true;
  }

  // ---------- Скачивание файла ----------
  function downloadText(filename, text, mime) {
    try {
      const blob = new Blob(['\uFEFF' + text], {
        type: mime || 'text/tab-separated-values;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'remarks.tsv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch {
      return false;
    }
  }

  // ---------- Копирование в буфер ----------
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  // ---------- Установка часов в одной строке планирования ----------
  function setNativeValue(el, value) {
    if (!el) return;
    const proto = el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value');
    if (setter && setter.set) setter.set.call(el, value);
  }

  // Строка планирования -> td столбца «Кол-во часов».
  function getHoursCellTd(id) {
    const row = document.querySelector(`tr[data-test-id="lesson_planning_row_${id}"]`);
    if (row) {
      const td = row.querySelector('td.w0cCl') || row.children[2];
      if (td) return td;
    }
    const cell = document.querySelector(`[data-test-id="edit_lesson_hours_${id}"]`);
    if (cell) return cell.closest('td') || cell.parentElement;
    return null;
  }

  // Ищем уже открытый редактор часов. На dnevnik.ru это input
  // с data-test-id="lesson_title_editor_{id}" (да, тот же префикс, что у темы).
  function findHoursEditor(id, td) {
    if (td) {
      const inTd = td.querySelector(`input[data-test-id="lesson_title_editor_${id}"]`)
        || td.querySelector('input');
      if (inTd) return inTd;
    }
    const byId = document.querySelector(
      `input[data-test-id="lesson_title_editor_${id}"], input[data-test-id="lesson_hours_editor_${id}"]`
    );
    if (byId) return byId;

    const a = document.activeElement;
    if (a && a.tagName === 'INPUT' && (!td || td.contains(a))) return a;
    return null;
  }

  function fireClick(el) {
    if (!el) return;
    try { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); } catch {}
    try { el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true })); } catch {}
    try { el.click(); } catch {}
  }

  async function setLessonHours(id, value) {
    const td = getHoursCellTd(id);
    if (!td) {
      console.warn('[OAT remarks] hours cell not found:', id);
      return false;
    }

    // Если редактор уже открыт — не кликаем повторно, сразу заполняем.
    let editor = findHoursEditor(id, td);
    for (let attempt = 0; !editor && attempt < 3; attempt++) {
      const cell = td.querySelector(`[data-test-id="edit_lesson_hours_${id}"]`);
      const trigger = cell
        ? (cell.querySelector('a.J2MCp, a[class*="dGmgO"]') || cell)
        : td;
      fireClick(trigger);
      editor = await waitFor(() => findHoursEditor(id, td), 2000);
    }
    if (!editor) {
      console.warn('[OAT remarks] hours editor did not open:', id);
      return false;
    }

    try { editor.focus(); } catch {}
    setNativeValue(editor, String(value));
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));

    await sleep(40);

    const enter = (type) =>
      editor.dispatchEvent(new KeyboardEvent(type, {
        key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true,
      }));
    enter('keydown');
    enter('keypress');
    enter('keyup');

    try { editor.blur(); } catch {}
    await sleep(200);
    return true;
  }

  // Заполняет часы во всех свободных (без часов) занятиях до текущей даты.
  async function fillHours() {
    const value = getDefaultHours();
    const targets = collectRemarks().filter((r) => r.reasons.includes('часы'));
    let done = 0;
    let failed = 0;
    const failedIds = [];

    for (const r of targets) {
      let ok = false;
      try {
        ok = await setLessonHours(r.id, value);
      } catch (e) {
        console.warn('[OAT remarks] setLessonHours error:', r.id, e);
        ok = false;
      }
      if (ok) done++;
      else {
        failed++;
        failedIds.push(r.id);
      }
      await sleep(80);
    }

    // Перестроить пилюлю часов и бейджи после изменений.
    try { window.__oatHoursBlockRebuild?.(); } catch {}
    try { window.__oatBadgesRebuild?.(); } catch {}

    return { done, failed, total: targets.length, failedIds };
  }

  OAT.remarks = {
    parseFullDate,
    parseIsoDate,
    getHeaderInfo,
    collectRemarks,
    getRemarksSummary,
    buildRemarksTSV,
    buildRemarksCSV,
    getRemarksTable,
    flashRemark,
    downloadText,
    copyText,
    setLessonHours,
    fillHours,
    getDefaultHours,
  };
  OAT.loaded['remarks'] = true;
})();
