// content.js — автозапуск при загрузке страницы + экспорт функций для popup
(() => {
  if (window.__oatContentLoaded) return;
  window.__oatContentLoaded = true;

  // ===== Глобальные настройки (из storage) =====
  let __oatShortcuts = ['ОТВ', 'УР', 'ЛЗ', 'ПРК', 'ЛЕК'];
  let __oatThemeFormat = '[{тип}] {тема}';
  let __oatThemeFormatEnabled = true;
  let __oatThemeRequired = true;
  let __oatRangeFrom = '';
  let __oatRangeTo = '';
  let __oatFavoriteGroups = [];

  function loadSettings() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get({
          oatShortcuts: ['ОТВ', 'УР', 'ЛЗ', 'ПРК', 'ЛЕК'],
          oatThemeFormat: '[{тип}] {тема}',
          oatThemeFormatEnabled: true,
          oatThemeRequired: true,
          oatRangeFrom: '',
          oatRangeTo: '',
          oatFavoriteGroups: [],
        }, (res) => {
          __oatShortcuts = (res.oatShortcuts || []).map(s => String(s || '').trim()).filter(Boolean);
          __oatThemeFormat = res.oatThemeFormat || '[{тип}] {тема}';
          __oatThemeFormatEnabled = !!res.oatThemeFormatEnabled;
          __oatThemeRequired = !!res.oatThemeRequired;
          __oatRangeFrom = res.oatRangeFrom || '';
          __oatRangeTo = res.oatRangeTo || '';
          __oatFavoriteGroups = (res.oatFavoriteGroups || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          resolve();
        });
      } catch {
        resolve();
      }
    });
  }

  function saveRangeSettings() {
    try {
      chrome.storage.local.set({ oatRangeFrom: __oatRangeFrom, oatRangeTo: __oatRangeTo });
    } catch {}
  }

  // ===== Автозакрытие комментария =====
  function installAutoClose() {
    if (window.__commentPopupAutoCloseInstalled) return;

    const MODAL_SELECTOR = '#journal_modal';
    const observers = [];
    const handledPopups = new WeakSet();

    const closeIfOpen = () => {
      const popup = document.querySelector('[data-test-id="mark_comment_popup"]');
      if (!popup) return;

      const saveBtn = popup.querySelector('[data-test-id="mark_comment_save_button"]');
      const ta      = popup.querySelector('textarea');
      if (!saveBtn || !ta) return;
      if (handledPopups.has(popup)) return;
      handledPopups.add(popup);

      if (!ta.value.trim()) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype, 'value'
        ).set;
        setter.call(ta, '.');
        ta.dispatchEvent(new Event('input',  { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
      }

      requestAnimationFrame(() => {
        const b = document.querySelector('[data-test-id="mark_comment_save_button"]');
        if (b && !b.disabled) b.click();
      });
    };

    const startObserving = (modal) => {
      closeIfOpen();
      const o = new MutationObserver(() => closeIfOpen());
      o.observe(modal, { childList: true, subtree: true });
      observers.push(o);
    };

    const modal = document.querySelector(MODAL_SELECTOR);
    if (modal) {
      startObserving(modal);
    } else {
      const boot = new MutationObserver(() => {
        const m = document.querySelector(MODAL_SELECTOR);
        if (m) { boot.disconnect(); startObserving(m); }
      });
      boot.observe(document.documentElement, { childList: true, subtree: true });
      observers.push(boot);
    }

    window.__commentPopupAutoCloseCleanup = () => {
      observers.forEach(o => o.disconnect());
      observers.length = 0;
    };
    window.__commentPopupAutoCloseInstalled = true;
  }

  function uninstallAutoClose() {
    if (window.__commentPopupAutoCloseCleanup) {
      window.__commentPopupAutoCloseCleanup();
      window.__commentPopupAutoCloseCleanup = null;
    }
    window.__commentPopupAutoCloseInstalled = false;
  }

  // ===== Пункт 3: формат темы =====
  const MONTHS_RU = {
    'января': 1, 'февраля': 2, 'марта': 3, 'апреля': 4,
    'мая': 5, 'июня': 6, 'июля': 7, 'августа': 8,
    'сентября': 9, 'октября': 10, 'ноября': 11, 'декабря': 12,
  };

  function parseRuDate(str) {
    const m = (str || '').match(/(\d{1,2})\s+([а-яё]+)\s+(\d{4})/i);
    if (!m) return null;
    const month = MONTHS_RU[m[2].toLowerCase()];
    if (!month) return null;
    return `${m[1].padStart(2, '0')}.${String(month).padStart(2, '0')}.${m[3]}`;
  }

  function findLessonIdByDate(isoDate) {
    const rows = document.querySelectorAll('[data-test-id^="lesson_planning_row_"]');
    for (const row of rows) {
      const id = row.getAttribute('data-test-id').replace('lesson_planning_row_', '');
      const dateEl = row.querySelector('[data-test-id^="planning_lesson_date_"]');
      if (dateEl && dateEl.textContent.trim() === isoDate) return id;
    }
    const short = isoDate.slice(0, 5);
    const cols = document.querySelectorAll('[data-test-id^="lesson_date_"]');
    for (const col of cols) {
      const id = col.getAttribute('data-test-id').replace('lesson_date_', '');
      const txt = (col.textContent || '').trim();
      if (txt === short) return id;
    }
    return null;
  }

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  function waitFor(fn, timeout = 1500) {
    return new Promise((resolve) => {
      const start = Date.now();
      const iv = setInterval(() => {
        let r;
        try { r = fn(); } catch { r = null; }
        if (r) { clearInterval(iv); resolve(r); }
        else if (Date.now() - start > timeout) { clearInterval(iv); resolve(null); }
      }, 50);
    });
  }

  function waitForWorkPopupGone(timeout = 1500) {
    return new Promise((resolve) => {
      if (!document.querySelector('[data-test-id="work-popup"]')) return resolve(true);
      const obs = new MutationObserver(() => {
        if (!document.querySelector('[data-test-id="work-popup"]')) {
          obs.disconnect();
          resolve(true);
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => { obs.disconnect(); resolve(false); }, timeout);
    });
  }

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function stripOldPrefix(theme) {
    let res = (theme || '').trim();
    if (!res) return '';
    const codes = __oatShortcuts.filter(Boolean).map(escapeRegex);
    if (!codes.length) return res;
    const alt = codes.join('|');
    res = res.replace(new RegExp('^\\s*\\[\\s*(?:' + alt + ')\\s*\\]\\s*', 'i'), '');
    res = res.replace(new RegExp('\\s*[|—\\-:]\\s*(?:' + alt + ')\\s*$', 'i'), '');
    return res.trim();
  }

  function formatTheme(theme, code) {
    const tpl = (__oatThemeFormat || '').trim() || '[{тип}] {тема}';
    let out = tpl
      .replace(/\{тип\}|\{type\}/gi, code)
      .replace(/\{тема\}|\{theme\}/gi, theme);
    out = out.replace(/^[\s|—\-:]+/, '').replace(/[\s|—\-:]+$/, '');
    out = out.replace(/\s{2,}/g, ' ').trim();
    return out;
  }

  async function applyThemePrefix(lessonId, code) {
    if (!__oatThemeFormatEnabled) return false;

    let ta = document.querySelector(`textarea[data-test-id="lesson_title_editor_${lessonId}"]`);

    if (!ta) {
      const cell = document.querySelector(`[data-test-id="edit_lesson_theme_${lessonId}"]`);
      if (!cell) return false;
      cell.click();
      ta = await waitFor(() =>
        document.querySelector(`textarea[data-test-id="lesson_title_editor_${lessonId}"]`)
      );
      if (!ta) return false;
    }

    const current = ta.value || '';
    const cleanTheme = stripOldPrefix(current);
    const newVal = formatTheme(cleanTheme, code);

    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype, 'value'
    ).set;
    setter.call(ta, newVal);
    ta.dispatchEvent(new Event('input',  { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    ta.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'End' }));

    await sleep(30);

    const saveBtn = ta.nextElementSibling;
    if (saveBtn) {
      saveBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      saveBtn.dispatchEvent(new MouseEvent('mouseup',   { bubbles: true, cancelable: true }));
      saveBtn.click();
      return true;
    }

    ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
    ta.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', bubbles: true }));
    ta.dispatchEvent(new KeyboardEvent('keyup',   { key: 'Enter', code: 'Enter', bubbles: true }));
    return true;
  }

  function scheduleThemePrefix(code, dateText) {
    const iso = parseRuDate(dateText);
    if (!iso) return;

    waitForWorkPopupGone(1500).then(() => {
      const id = findLessonIdByDate(iso);
      if (!id) return;
      applyThemePrefix(id, code).catch(err => console.error('[OAT prefix]', err));
    });
  }

  // ===== Быстрый выбор вида работы =====
  function installWorkHelper() {
    if (window.__workHelperInstalled) return;

    const MODAL_SELECTOR = '#journal_modal';
    const observers = [];

    const firstWord = (s) => (s || '').trim().split(/\s+/)[0] || '';
    const getCurrentValue = (popup) =>
      popup.querySelector('.KNPV3 .Q61ux .f2hTK')?.textContent || '';

    const fireClick = (el) => {
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      el.dispatchEvent(new MouseEvent('mouseup',   { bubbles: true, cancelable: true }));
      el.click();
    };

    const selectOption = (popup, code) => {
      const current = firstWord(getCurrentValue(popup));
      if (current === code) {
        return Promise.resolve(true);
      }

      const trigger =
        popup.querySelector('.KNPV3 .Q61ux') ||
        popup.querySelector('.KNPV3');
      if (!trigger) return Promise.resolve(false);

      fireClick(trigger);

      return new Promise((resolve) => {
        let tries = 0;
        const maxTries = 40;
        const poll = () => {
          tries++;
          const options = document.querySelectorAll('.JXvyO .oRryc');
          for (const opt of options) {
            if (firstWord(opt.textContent) === code) {
              fireClick(opt);
              resolve(true);
              return;
            }
          }
          if (tries < maxTries) setTimeout(poll, 50);
          else resolve(false);
        };
        setTimeout(poll, 50);
      });
    };

    const addBar = (popup) => {
      if (popup.querySelector('.__work_helper_bar')) return;

      const bar = document.createElement('div');
      bar.className = '__work_helper_bar';
      bar.style.cssText =
        'display:flex;gap:6px;padding:8px 12px;margin-bottom:8px;' +
        'background:#f5f7fa;border-radius:6px;flex-wrap:wrap;align-items:center;';

      const label = document.createElement('span');
      label.textContent = 'Быстрый выбор:';
      label.style.cssText = 'font-size:12px;color:#6c7a89;margin-right:4px;';
      bar.appendChild(label);

      for (const code of __oatShortcuts) {
        if (!code) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = code;
        b.title = code;
        b.style.cssText =
          'padding:4px 12px;border:1px solid #c7d0da;background:#fff;' +
          'border-radius:4px;cursor:pointer;font-size:12px;font-weight:600;' +
          'color:#2c3e50;';
        b.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const fresh = document.querySelector('[data-test-id="work-popup"]');
          if (!fresh) return;

          const dateText = fresh.querySelector('.Pa_qm')?.textContent?.trim() || '';

          selectOption(fresh, code).then((ok) => {
            if (ok) scheduleThemePrefix(code, dateText);
          });
        });
        bar.appendChild(b);
      }

      const anchor = popup.querySelector('.UNaap');
      if (anchor) anchor.insertBefore(bar, anchor.firstChild);
      else popup.appendChild(bar);
    };

    const rebuildBars = () => {
      document.querySelectorAll('.__work_helper_bar').forEach(b => b.remove());
      const popup = document.querySelector('[data-test-id="work-popup"]');
      if (popup) addBar(popup);
    };
    window.__workHelperRebuildBars = rebuildBars;

    const scan = () => {
      const popup = document.querySelector('[data-test-id="work-popup"]');
      if (popup) addBar(popup);
    };

    const startObserving = (modal) => {
      scan();
      const o = new MutationObserver(scan);
      o.observe(modal, { childList: true, subtree: true });
      observers.push(o);
    };

    const modal = document.querySelector(MODAL_SELECTOR);
    if (modal) {
      startObserving(modal);
    } else {
      const boot = new MutationObserver(() => {
        const m = document.querySelector(MODAL_SELECTOR);
        if (m) { boot.disconnect(); startObserving(m); }
      });
      boot.observe(document.documentElement, { childList: true, subtree: true });
      observers.push(boot);
    }

    window.__workHelperCleanup = () => {
      observers.forEach(o => o.disconnect());
      observers.length = 0;
      document.querySelectorAll('.__work_helper_bar').forEach(b => b.remove());
      window.__workHelperRebuildBars = null;
    };
    window.__workHelperInstalled = true;
  }

  function uninstallWorkHelper() {
    if (window.__workHelperCleanup) {
      window.__workHelperCleanup();
      window.__workHelperCleanup = null;
    }
    window.__workHelperInstalled = false;
  }

  // ===== Подсчёт часов =====
  const HOURS_BLOCK_CLASS = '__oat_hours_block';
  const FAV_GROUP_CLASS = '__oat_fav_group';
  const FAV_BAR_ID = '__oat_fav_groups_bar';
  let __oatLastHoursKey = '';
  let __oatLastBadgesKey = '';
  let __oatLastFavKey = '';

  function normDate(str) {
    const m = (str || '').match(/(\d{1,2})\.(\d{1,2})/);
    if (!m) return null;
    return m[1].padStart(2, '0') + '.' + m[2].padStart(2, '0');
  }

  function dateKeyDM(dm) {
    const m = (dm || '').match(/(\d{1,2})\.(\d{1,2})/);
    if (!m) return null;
    const dd = Number(m[1]);
    const mm = Number(m[2]);
    if (!dd || !mm) return null;
    const yearOffset = mm >= 9 ? 0 : 1;
    return yearOffset * 10000 + mm * 100 + dd;
  }

  function dateKeyIso(iso) {
    const m = (iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const dd = Number(m[3]);
    const mm = Number(m[2]);
    if (!dd || !mm) return null;
    const yearOffset = mm >= 9 ? 0 : 1;
    return yearOffset * 10000 + mm * 100 + dd;
  }

  function isThemeFilled(lessonId) {
    const el = document.querySelector(`[data-test-id="edit_lesson_theme_${lessonId}"]`);
    if (!el) return false;
    const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt) return false;
    const lower = txt.toLowerCase();
    if (lower === 'добавить тему' || lower.includes('добавить тему')) return false;
    return true;
  }

  function getLessonHours(lessonId) {
    const el = document.querySelector(`[data-test-id="edit_lesson_hours_${lessonId}"]`);
    if (!el) return null;
    const raw = (el.textContent || '').trim().replace(',', '.');
    if (!raw) return null;
    const n = parseFloat(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function getColumnDates(thead) {
    const trs = thead.querySelectorAll('tr');
    if (trs.length < 2) return [];
    const result = [];
    for (const th of trs[0].querySelectorAll('th')) {
      const kq = th.querySelector('.kQNgd');
      const text = kq ? kq.textContent : th.textContent;
      const date = normDate(text);
      if (date) result.push(date);
    }
    return result;
  }

  function getColumnTypes(thead) {
    const trs = thead.querySelectorAll('tr');
    if (trs.length < 2) return [];
    const result = [];
    for (const th of trs[1].querySelectorAll('th')) {
      const tid = th.getAttribute('data-test-id') || '';
      if (!tid.startsWith('work_type_')) continue;
      const type = th.querySelector('.Q3dG6')?.textContent?.trim() || null;
      result.push(type);
    }
    return result;
  }

  function collectPlanRowsByDate() {
    const map = new Map();
    const rows = document.querySelectorAll('[data-test-id^="lesson_planning_row_"]');
    for (const row of rows) {
      const tid = row.getAttribute('data-test-id') || '';
      const id = tid.replace('lesson_planning_row_', '');
      if (!id) continue;

      const pld = row.querySelector('[data-test-id^="planning_lesson_date_"]');
      const dateCell = pld || row.querySelector('td.SV2Hi') || row.children[1];
      const date = normDate(dateCell?.textContent || '');
      if (!date) continue;

      if (!map.has(date)) map.set(date, []);
      map.get(date).push(id);
    }
    return map;
  }

  function computeHoursFromJournalTable() {
    const result = { total: 0, byType: {}, skippedTheme: 0, skippedNoHours: 0 };
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if (!journalTable) return result;

    const thead = journalTable.querySelector('thead');
    if (!thead) return result;

    const dates = getColumnDates(thead);
    const types = getColumnTypes(thead);
    const count = Math.min(dates.length, types.length);
    if (count === 0) return result;

    const fromKey = __oatRangeFrom ? dateKeyIso(__oatRangeFrom) : null;
    const toKey = __oatRangeTo ? dateKeyIso(__oatRangeTo) : null;
    const hasRange = fromKey != null || toKey != null;

    const planRowsByDate = collectPlanRowsByDate();

    for (let i = 0; i < count; i++) {
      const date = dates[i];
      const type = types[i];
      if (!date || !type) continue;

      if (hasRange) {
        const dk = dateKeyDM(date);
        if (dk == null) continue;
        if (fromKey != null && dk < fromKey) continue;
        if (toKey != null && dk > toKey) continue;
      }

      const queue = planRowsByDate.get(date);
      if (!queue || !queue.length) continue;

      const lessonId = queue.shift();

      const hours = getLessonHours(lessonId);
      if (hours == null) {
        result.skippedNoHours += 1;
        continue;
      }

      if (__oatThemeRequired && !isThemeFilled(lessonId)) {
        result.skippedTheme += hours;
        continue;
      }

      result.total += hours;
      result.byType[type] = (result.byType[type] || 0) + hours;
    }

    return result;
  }

  // ===== Учтённые столбцы для бейджей =====
  function getCountedColumnsForMarks() {
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if (!journalTable) return null;

    const thead = journalTable.querySelector('thead');
    if (!thead) return null;

    const dates = getColumnDates(thead);
    const types = getColumnTypes(thead);
    const count = Math.min(dates.length, types.length);
    if (count === 0) return null;

    const planRowsByDate = collectPlanRowsByDate();
    const counted = new Array(count).fill(false);

    for (let i = 0; i < count; i++) {
      const date = dates[i];
      const type = types[i];
      if (!date || !type) continue;

      const queue = planRowsByDate.get(date);
      if (!queue || !queue.length) continue;

      const lessonId = queue.shift();
      if (isThemeFilled(lessonId)) counted[i] = true;
    }

    return counted;
  }

  // ===== Цвета бейджа по проценту посещаемости =====
  function getBadgeColors(percent) {
    if (percent <= 10) {
      return { bg: 'rgba(0,0,0,0.10)', border: 'rgba(0,0,0,0.35)', color: '#444' };
    }
    if (percent <= 25) {
      return { bg: 'rgba(139,0,0,0.15)', border: 'rgba(139,0,0,0.45)', color: '#7f1d1d' };
    }
    if (percent <= 50) {
      return { bg: 'rgba(255,0,0,0.12)', border: 'rgba(255,0,0,0.40)', color: '#b91c1c' };
    }
    if (percent <= 75) {
      return { bg: 'rgba(255,152,0,0.15)', border: 'rgba(255,152,0,0.45)', color: '#e65100' };
    }
    return { bg: 'rgba(76,175,80,0.15)', border: 'rgba(76,175,80,0.45)', color: '#2e7d32' };
  }

  // ===== Проверка ячейки на серый фон (отчислен) и на "Н" =====
  const __oatGreyCache = new WeakMap();

  function isGreyCell(cell) {
    if (cell.classList && cell.classList.contains('ZLu3X')) return true;

    const cls = cell.className;
    const cached = __oatGreyCache.get(cell);
    if (cached && cached.cls === cls) return cached.grey;

    let bg = '';
    try {
      bg = getComputedStyle(cell).backgroundColor || '';
    } catch {}
    const grey = bg === 'rgb(229, 234, 240)'; // #e5eaf0
    __oatGreyCache.set(cell, { cls, grey });
    return grey;
  }

  function isAbsentCell(cell) {
    const gowl = cell.querySelector('.gOWl_');
    if (gowl) {
      const t = gowl.textContent.trim().toLowerCase();
      if (t === 'н' || t === 'n') return true;
    }
    return isGreyCell(cell);
  }

  // ===== Стили для бейджа и колонки =====
  function injectBadgeStyles() {
    if (document.getElementById('__oat_badge_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_badge_style';
    style.textContent = `
      [data-test-id="journal-table"] td.ERrEx {
        min-width: 180px !important;
      }
      [data-test-id="journal-table"] div._AUCq {
        min-width: 168px !important;
        display: flex !important;
        align-items: center !important;
      }
      [data-test-id="journal-table"] div._AUCq > a._BhZm {
        flex: 0 1 auto !important;
        min-width: 0 !important;
        margin-right: auto !important;
      }
      [data-test-id="journal-table"] div._AUCq > div[data-test-id^="send_message_for_person_"] {
        margin-left: 0 !important;
        flex: 0 0 auto !important;
      }
      [data-test-id="journal-table"] a.__oat_expelled_name {
        background: rgba(0, 0, 0, 0.10) !important;
        border-radius: 4px !important;
        padding: 0 4px !important;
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

  // ===== Бейджи посещаемости + эмодзи отчисленных =====
  function renderStudentBadges() {
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if (!journalTable) return;

    injectBadgeStyles();

    const counted = getCountedColumnsForMarks();
    if (!counted) return;

    const totalCounted = counted.filter(Boolean).length;
    if (totalCounted === 0) {
      document.querySelectorAll('.__oat_absence_badge').forEach(b => b.remove());
      document.querySelectorAll('.__oat_expelled_skull').forEach(s => s.remove());
      document.querySelectorAll('a.__oat_expelled_name')
        .forEach(a => a.classList.remove('__oat_expelled_name'));
      __oatLastBadgesKey = '';
      return;
    }

    const rows = journalTable.querySelectorAll('tbody tr');
    const badgesData = [];
    const stateKey = [];

    for (const row of rows) {
      const personCell = row.querySelector('div[data-test-id^="person_"]');
      if (!personCell) continue;

      const personTestId = personCell.getAttribute('data-test-id') || '';
      const studentId = personTestId.replace('person_', '');
      if (!studentId) continue;

      const markCells = row.querySelectorAll(
        `td[data-test-id^="mark_person_${studentId}_work_"]`
      );

      let nCount = 0;
      let hasGrey = false;

      for (let i = 0; i < markCells.length; i++) {
        const cell = markCells[i];
        if (!hasGrey && isGreyCell(cell)) hasGrey = true;
        if (i < counted.length && counted[i] && isAbsentCell(cell)) nCount++;
      }

      // Процент посещаемости: (всего - прогулы) / всего * 100
      const percent = Math.max(
        0,
        Math.min(100, Math.round(((totalCounted - nCount) / totalCounted) * 100))
      );

      stateKey.push(`${studentId}:${nCount}:${percent}:${hasGrey ? 1 : 0}`);
      badgesData.push({ personCell, nCount, percent, hasGrey });
    }

    const key = stateKey.join('|');
    if (key === __oatLastBadgesKey) return;
    __oatLastBadgesKey = key;

    for (const { personCell, nCount, percent, hasGrey } of badgesData) {
      // --- Бейдж ---
      let badge = personCell.querySelector('.__oat_absence_badge');
      if (!badge) {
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

        const sendEl = personCell.querySelector(
          '[data-test-id^="send_message_for_person_"]'
        );
        if (sendEl) {
          sendEl.insertAdjacentElement('beforebegin', badge);
        } else {
          const linkEl = personCell.querySelector('a._BhZm');
          if (linkEl) linkEl.insertAdjacentElement('afterend', badge);
          else personCell.appendChild(badge);
        }
      }

      const colors = getBadgeColors(percent);
      badge.style.background = colors.bg;
      badge.style.border = `1px solid ${colors.border}`;
      badge.style.color = colors.color;

      badge.textContent = `${percent}%`;
      badge.title = `Кол-во Н: ${nCount}`;

      // --- Отчисленный: 💀 + серый фон имени ---
      const linkEl = personCell.querySelector('a._BhZm');
      let skull = personCell.querySelector('.__oat_expelled_skull');

      if (hasGrey) {
        if (linkEl) linkEl.classList.add('__oat_expelled_name');

        if (!skull) {
          skull = document.createElement('span');
          skull.className = '__oat_expelled_skull';
          skull.textContent = '💀';
          skull.title = 'Есть серые клетки (студент отчислен)';
          skull.style.cssText =
            'display:inline-flex !important;' +
            'align-items:center !important;' +
            'flex:0 0 auto !important;' +
            'margin-left:4px !important;' +
            'font-size:13px !important;' +
            'line-height:1 !important;' +
            'vertical-align:middle !important;' +
            'cursor:help !important;';

          if (linkEl) linkEl.insertAdjacentElement('afterend', skull);
          else personCell.appendChild(skull);
        }
      } else {
        if (linkEl) linkEl.classList.remove('__oat_expelled_name');
        if (skull) skull.remove();
      }
    }
  }

  // ===== Избранные группы =====
  function normGroupName(s) {
    return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  function matchesFavoriteGroup(name, id) {
    const n = normGroupName(name);
    const idNorm = String(id || '').replace(/^#/, '').trim();
    for (const fav of __oatFavoriteGroups) {
      const f = normGroupName(fav);
      if (!f) continue;
      if (f === n) return true;
      const fId = f.replace(/^#/, '');
      if (fId && fId === idNorm) return true;
    }
    return false;
  }

  function injectFavoriteGroupStyles() {
    if (document.getElementById('__oat_fav_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_fav_style';
    style.textContent = `
      #classes a.__oat_fav_group {
        display: inline-block !important;
        padding: 2px 8px !important;
        border-radius: 6px !important;
        background: rgba(33,150,243,0.15) !important;
        border: 1px solid rgba(33,150,243,0.35) !important;
        font-weight: 700 !important;
        color: #0d47a1 !important;
      }
      .__oat_fav_groups_bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin: 8px 0;
        padding: 6px 8px;
        background: #f6f8fa;
        border: 1px solid #d0d7de;
        border-radius: 6px;
        font-family: system-ui,-apple-system,"Segoe UI",sans-serif;
      }
      .__oat_fav_groups_bar .__oat_fav_label {
        font-size: 12px;
        color: #57606a;
        margin-right: 4px;
      }
      .__oat_fav_group_btn {
        padding: 4px 10px;
        border-radius: 6px;
        border: 1px solid rgba(33,150,243,0.35);
        background: rgba(33,150,243,0.12);
        color: #0d47a1;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        font-family: inherit;
      }
      .__oat_fav_group_btn:hover {
        background: rgba(33,150,243,0.22);
      }
      .JXvyO:has(> .oRryc[data-test-id="group-list"]) {
        display: flex !important;
        flex-direction: column !important;
      }
      .JXvyO:has(> .oRryc[data-test-id="group-list"]) > .oRryc {
        flex: 0 0 auto !important;
      }
      .JXvyO:has(> .oRryc[data-test-id="group-list"]) > .oRryc.__oat_fav_option {
        order: -1 !important;
        background: rgba(255,152,0,0.15) !important;
        border-left: 3px solid rgba(255,152,0,0.6) !important;
        font-weight: 700 !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  // Подсветка ссылок в #classes + панель кнопок
  function applyFavoriteHighlight() {
    const classesEl = document.getElementById('classes');
    if (!classesEl) return;

    let list = [...classesEl.querySelectorAll('a[title="Открыть журналы этой группы"]')];
    if (!list.length) list = [...classesEl.querySelectorAll('a[href^="#"]')];

    const favKey = __oatFavoriteGroups.map(normGroupName).filter(Boolean).sort().join(',');
    const domKey = list.map(a => {
      const href = a.getAttribute('href') || '';
      return normGroupName(a.textContent) + '|' + href;
    }).join(';');
    const key = favKey + '##' + domKey;

    const matched = [];
    let allApplied = true;

    for (const a of list) {
      const href = a.getAttribute('href') || '';
      const id = href.replace(/^#/, '');
      const displayName = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const isFav = matchesFavoriteGroup(displayName, id);

      if (isFav) {
        matched.push({ anchor: a, name: displayName, id, href });
        if (!a.classList.contains(FAV_GROUP_CLASS)) allApplied = false;
      } else {
        if (a.classList.contains(FAV_GROUP_CLASS)) allApplied = false;
      }
    }

    const barExisting = document.getElementById(FAV_BAR_ID);
    const needBar = matched.length > 0;

    if (key === __oatLastFavKey && allApplied && (barExisting || !needBar)) {
      return;
    }

    // Применяем классы
    for (const a of list) {
      const href = a.getAttribute('href') || '';
      const id = href.replace(/^#/, '');
      const displayName = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const isFav = matchesFavoriteGroup(displayName, id);
      if (isFav) a.classList.add(FAV_GROUP_CLASS);
      else a.classList.remove(FAV_GROUP_CLASS);
    }

    // Пересоздаём панель
    const oldBar = document.getElementById(FAV_BAR_ID);
    if (oldBar) oldBar.remove();

    if (matched.length) {
      const bar = document.createElement('div');
      bar.id = FAV_BAR_ID;
      bar.className = '__oat_fav_groups_bar';

      const label = document.createElement('span');
      label.className = '__oat_fav_label';
      label.textContent = 'Избранные группы:';
      bar.appendChild(label);

      for (const item of matched) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = '__oat_fav_group_btn';
        btn.textContent = item.name;
        btn.title = 'Открыть журнал группы ' + item.name;
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          let a = item.anchor;
          if (!a || !a.isConnected) {
            a = [...classesEl.querySelectorAll('a[href^="#"]')]
              .find(x => x.getAttribute('href') === item.href);
          }
          if (a) a.click();
          else if (item.id) window.location.hash = '#' + item.id;
        });
        bar.appendChild(btn);
      }

      classesEl.parentNode.insertBefore(bar, classesEl);
    }

    __oatLastFavKey = key;
  }

  // Избранные группы в списке selected-group (dropdown)
  function applyFavoriteDropdown() {
    const containers = [...document.querySelectorAll('[data-test-id="selected-group"]')];
    if (!containers.length) {
      // fallback: ищем .JXvyO со списком групп
      document.querySelectorAll('.JXvyO').forEach(l => {
        if (l.querySelector('.oRryc[data-test-id="group-list"]')) containers.push(l);
      });
    }
    if (!containers.length) return;

    for (const container of containers) {
      const options = [...container.querySelectorAll('.oRryc[data-test-id="group-list"]')];
      if (!options.length) continue;

      for (const opt of options) {
        const rawId = opt.id || '';
        const id = rawId.startsWith('option-') ? rawId.slice(7) : rawId;
        const name = (opt.textContent || '').replace(/\s+/g, ' ').trim();
        const isFav = matchesFavoriteGroup(name, id);

        if (isFav) {
          if (!opt.classList.contains('__oat_fav_option')) {
            opt.classList.add('__oat_fav_option');
          }
        } else {
          if (opt.classList.contains('__oat_fav_option')) {
            opt.classList.remove('__oat_fav_option');
          }
        }
      }
    }
  }

  function installFavoriteGroups() {
    if (window.__oatFavoriteGroupsInstalled) return;
    window.__oatFavoriteGroupsInstalled = true;

    injectFavoriteGroupStyles();

    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try { applyFavoriteHighlight(); } catch (e) { console.error('[OAT fav groups]', e); }
        try { applyFavoriteDropdown(); } catch (e) { console.error('[OAT fav dropdown]', e); }
      }, 200);
    };

    window.__oatFavoriteGroupsRebuild = () => {
      __oatLastFavKey = '';
      schedule();
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });

    window.__oatFavoriteGroupsCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      document.querySelectorAll('.' + FAV_GROUP_CLASS)
        .forEach(el => el.classList.remove(FAV_GROUP_CLASS));
      document.querySelectorAll('.__oat_fav_option')
        .forEach(el => el.classList.remove('__oat_fav_option'));
      const bar = document.getElementById(FAV_BAR_ID);
      if (bar) bar.remove();
      const st = document.getElementById('__oat_fav_style');
      if (st) st.remove();
      __oatLastFavKey = '';
      window.__oatFavoriteGroupsRebuild = null;
    };

    schedule();
  }

  function uninstallFavoriteGroups() {
    if (window.__oatFavoriteGroupsCleanup) {
      window.__oatFavoriteGroupsCleanup();
      window.__oatFavoriteGroupsCleanup = null;
    }
    window.__oatFavoriteGroupsInstalled = false;
  }

  // ===== Контролы диапазона дат =====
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
    fromInput.value = __oatRangeFrom;
    fromInput.addEventListener('change', () => {
      __oatRangeFrom = fromInput.value;
      saveRangeSettings();
      __oatLastHoursKey = '';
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
    toInput.value = __oatRangeTo;
    toInput.addEventListener('change', () => {
      __oatRangeTo = toInput.value;
      saveRangeSettings();
      __oatLastHoursKey = '';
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
      __oatRangeFrom = '';
      __oatRangeTo = '';
      saveRangeSettings();
      fromInput.value = '';
      toInput.value = '';
      __oatLastHoursKey = '';
      renderHoursBlock();
    });

    ctrl.append(label, fromInput, dash, toInput, clearBtn);
    return ctrl;
  }

  function applyHeaderMargin() {
    const marginHeader = document.querySelector('.UZsOm');
    if (marginHeader) marginHeader.style.marginBottom = '-15px';
  }

  function renderHoursBlock() {
    applyHeaderMargin();

    const header = document.querySelector('[data-test-id="journal-header"]');
    if (!header) return;

    const anchor =
      header.querySelector('.Ntgtz') ||
      header.querySelector('[data-test-id="new-post-for"]')?.parentElement;
    if (!anchor) return;

    const { total, byType, skippedTheme, skippedNoHours } = computeHoursFromJournalTable();
    const key = JSON.stringify({
      total, byType, skippedTheme, skippedNoHours,
      from: __oatRangeFrom, to: __oatRangeTo,
    });

    let block = anchor.querySelector(':scope > .' + HOURS_BLOCK_CLASS);
    if (!block) {
      block = document.createElement('div');
      block.className = HOURS_BLOCK_CLASS;
      block.style.cssText =
        'display:inline-flex;align-items:center;margin-left:12px;vertical-align:middle;' +
        'gap:8px;flex-wrap:wrap;';
      anchor.appendChild(block);
      __oatLastHoursKey = '';
    }

    if (key === __oatLastHoursKey) return;
    __oatLastHoursKey = key;

    let rangeCtrl = block.querySelector(':scope > .__oat_range_ctrl');
    if (!rangeCtrl) {
      rangeCtrl = buildRangeControls();
      block.appendChild(rangeCtrl);
    }

    let inner = block.querySelector(':scope > .__oat_hours_inner');
    if (!inner) {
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
    for (const [type, hours] of entries) {
      lines.push(`${type}: ${hours}`);
    }
    if (skippedTheme > 0) {
      lines.push(`Не учтено (без темы): ${skippedTheme}`);
    }
    if (skippedNoHours > 0) {
      lines.push(`Не учтено (нет часов): ${skippedNoHours} зан.`);
    }

    lines.forEach((line, i) => {
      if (i > 0) inner.appendChild(document.createElement('br'));
      inner.appendChild(document.createTextNode(line));
    });
  }

  function installHoursBlock() {
    if (window.__oatHoursBlockInstalled) return;
    window.__oatHoursBlockInstalled = true;

    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try { renderHoursBlock(); } catch (e) { console.error('[OAT hours]', e); }
        try { renderStudentBadges(); } catch (e) { console.error('[OAT badges]', e); }
      }, 250);
    };
    window.__oatHoursBlockRebuild = schedule;

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true });

    window.__oatHoursBlockCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      document.querySelectorAll('.' + HOURS_BLOCK_CLASS).forEach(b => b.remove());
      document.querySelectorAll('.__oat_absence_badge').forEach(b => b.remove());
      document.querySelectorAll('.__oat_expelled_skull').forEach(s => s.remove());
      document.querySelectorAll('a.__oat_expelled_name')
        .forEach(a => a.classList.remove('__oat_expelled_name'));
      const st = document.getElementById('__oat_badge_style');
      if (st) st.remove();
      __oatLastBadgesKey = '';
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

  // ===== Реакция на изменение настроек в storage =====
  function installStorageListener() {
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        let dirty = false;
        if (changes.oatShortcuts) {
          __oatShortcuts = (changes.oatShortcuts.newValue || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          dirty = true;
        }
        if (changes.oatThemeFormat) {
          __oatThemeFormat = changes.oatThemeFormat.newValue || '[{тип}] {тема}';
          dirty = true;
        }
        if (changes.oatThemeFormatEnabled) {
          __oatThemeFormatEnabled = !!changes.oatThemeFormatEnabled.newValue;
          dirty = true;
        }
        if (changes.oatThemeRequired) {
          __oatThemeRequired = !!changes.oatThemeRequired.newValue;
          dirty = true;
        }
        if (changes.oatRangeFrom) {
          __oatRangeFrom = changes.oatRangeFrom.newValue || '';
          const inp = document.querySelector('.__oat_range_from');
          if (inp && inp.value !== __oatRangeFrom) inp.value = __oatRangeFrom;
          dirty = true;
        }
        if (changes.oatRangeTo) {
          __oatRangeTo = changes.oatRangeTo.newValue || '';
          const inp = document.querySelector('.__oat_range_to');
          if (inp && inp.value !== __oatRangeTo) inp.value = __oatRangeTo;
          dirty = true;
        }
        if (changes.oatFavoriteGroups) {
          __oatFavoriteGroups = (changes.oatFavoriteGroups.newValue || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          __oatLastFavKey = '';
          if (window.__oatFavoriteGroupsRebuild) window.__oatFavoriteGroupsRebuild();
          dirty = true;
        }
        if (!dirty) return;
        if (window.__workHelperRebuildBars) window.__workHelperRebuildBars();
        if (window.__oatHoursBlockRebuild) window.__oatHoursBlockRebuild();
      });
    } catch {}
  }

  // Экспортируем для вызова из popup
  window.__oatInstallAutoClose     = installAutoClose;
  window.__oatUninstallAutoClose   = uninstallAutoClose;
  window.__oatIsAutoCloseInstalled = () => !!window.__commentPopupAutoCloseInstalled;

  window.__oatInstallWorkHelper     = installWorkHelper;
  window.__oatUninstallWorkHelper   = uninstallWorkHelper;
  window.__oatIsWorkHelperInstalled = () => !!window.__workHelperInstalled;

  window.__oatInstallHoursBlock     = installHoursBlock;
  window.__oatUninstallHoursBlock   = uninstallHoursBlock;
  window.__oatIsHoursBlockInstalled = () => !!window.__oatHoursBlockInstalled;

  window.__oatInstallFavoriteGroups     = installFavoriteGroups;
  window.__oatUninstallFavoriteGroups   = uninstallFavoriteGroups;
  window.__oatIsFavoriteGroupsInstalled = () => !!window.__oatFavoriteGroupsInstalled;

  // Запуск после загрузки настроек
  loadSettings().then(() => {
    installAutoClose();
    installWorkHelper();
    installHoursBlock();
    installFavoriteGroups();
    installStorageListener();
  });
})();