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
  // только по занятиям с датой <= сегодня (прошедшие и текущие), исключая отменённые.
  function collectRemarks() {
    const today = todayDate();
    const remarks = [];
    for (const r of getPlanningRows()) {
      if (isCancelled(r.row)) continue;
      const d = parseFullDate(r.dateFull);
      if (!d) continue;
      if (d > today) continue;

      const noHours = OAT.journal.getLessonHours(r.id) == null;
      const noTheme = !OAT.journal.isThemeFilled(r.id);
      const date = OAT.journal.normDate(r.dateFull) || '';

      if (noHours) remarks.push({ id: r.id, date, dateFull: r.dateFull, reason: 'часы', ts: d.getTime() });
      if (noTheme) remarks.push({ id: r.id, date, dateFull: r.dateFull, reason: 'тема', ts: d.getTime() });
    }
    remarks.sort((a, b) => (a.ts - b.ts) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return remarks;
  }

  function getRemarksSummary() {
    const remarks = collectRemarks();
    let hours = 0;
    let theme = 0;
    for (const r of remarks) {
      if (r.reason === 'часы') hours++;
      else theme++;
    }
    return { total: remarks.length, hours, theme, remarks };
  }

  // ---------- Таблица замечаний (TSV для Excel) ----------
  // Строки данных без заголовка (для копирования в буфер).
  function buildRemarksTSV() {
    const { group, subject, teacher } = getHeaderInfo();
    const remarks = collectRemarks();
    const esc = (s) => String(s == null ? '' : s).replace(/[\t\r\n]+/g, ' ').trim();
    const lines = [];
    for (const r of remarks) {
      lines.push([
        esc(group),
        esc(subject),
        esc(teacher),
        r.reason === 'часы' ? 'часы' : 'тема',
        esc(r.dateFull),
      ].join('\t'));
    }
    return lines.join('\n');
  }

  // Данные для таблицы-предпросмотра (заголовок не копируется).
  function getRemarksTable() {
    const { group, subject, teacher } = getHeaderInfo();
    const remarks = collectRemarks();
    const esc = (s) => String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').trim();
    const header = ['Группа', 'Предмет', 'Преподаватель', 'Причина замечания', 'Дата занятия'];
    const rows = remarks.map((r) => [
      esc(group),
      esc(subject),
      esc(teacher),
      r.reason === 'часы' ? 'часы' : 'тема',
      esc(r.dateFull),
    ]);
    return { header, rows };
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

  async function waitForHoursEditor(id, cell) {
    const td = cell ? (cell.closest('td') || cell.parentElement) : null;

    return await waitFor(() => {
      // 1) точечные селекторы
      const targeted = document.querySelector(
        `input[data-test-id="lesson_hours_editor_${id}"], input[data-test-id^="lesson_hours_editor"]`
      );
      if (targeted) return targeted;

      // 2) любой input внутри ячейки часов
      if (td) {
        const els = td.querySelectorAll('input');
        if (els.length) return els[0];
      }

      // 3) активный элемент — input
      const a = document.activeElement;
      if (a && a.tagName === 'INPUT') return a;

      return null;
    }, 1200);
  }

  async function setLessonHours(id, value) {
    const cell = document.querySelector(`[data-test-id="edit_lesson_hours_${id}"]`);
    if (!cell) return false;

    // Открываем редактор: кликаем по "+" (пустая ячейка) или по самой ячейке.
    const plus = cell.querySelector('a.J2MCp, a[class*="dGmgO"]');
    (plus || cell).click();

    const editor = await waitForHoursEditor(id, cell);
    if (!editor) return false;

    setNativeValue(editor, String(value));
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    editor.dispatchEvent(new Event('change', { bubbles: true }));

    await sleep(40);

    const enter = (type) =>
      editor.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    enter('keydown');
    enter('keypress');
    enter('keyup');

    try { editor.blur(); } catch {}
    await sleep(120);
    return true;
  }

  // Заполняет часы во всех свободных (без часов) занятиях до текущей даты.
  async function fillHours() {
    const value = getDefaultHours();
    const targets = collectRemarks().filter((r) => r.reason === 'часы');
    let done = 0;
    let failed = 0;

    for (const r of targets) {
      const ok = await setLessonHours(r.id, value);
      if (ok) done++;
      else failed++;
      await sleep(80);
    }

    // Перестроить пилюлю часов и бейджи после изменений.
    try { window.__oatHoursBlockRebuild?.(); } catch {}
    try { window.__oatBadgesRebuild?.(); } catch {}

    return { done, failed, total: targets.length };
  }

  OAT.remarks = {
    parseFullDate,
    getHeaderInfo,
    collectRemarks,
    getRemarksSummary,
    buildRemarksTSV,
    getRemarksTable,
    copyText,
    setLessonHours,
    fillHours,
    getDefaultHours,
  };
  OAT.loaded['remarks'] = true;
})();
