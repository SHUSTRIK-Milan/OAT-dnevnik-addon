// content.js — автозапуск при загрузке страницы + экспорт функций для popup
(() => {
  if (window.__oatContentLoaded) return;
  window.__oatContentLoaded = true;

  // ===== Глобальные настройки (из storage) =====
  let __oatShortcuts = ['ОТВ', 'УР', 'ЛЗ', 'ПРК', 'ЛЕК'];
  let __oatThemeFormat = '[{тип}] {тема}';
  let __oatThemeFormatEnabled = true;
  let __oatThemeRequired = true;

  function loadSettings() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get({
          oatShortcuts: ['ОТВ', 'УР', 'ЛЗ', 'ПРК', 'ЛЕК'],
          oatThemeFormat: '[{тип}] {тема}',
          oatThemeFormatEnabled: true,
          oatThemeRequired: true,
        }, (res) => {
          __oatShortcuts = (res.oatShortcuts || []).map(s => String(s || '').trim()).filter(Boolean);
          __oatThemeFormat = res.oatThemeFormat || '[{тип}] {тема}';
          __oatThemeFormatEnabled = !!res.oatThemeFormatEnabled;
          __oatThemeRequired = !!res.oatThemeRequired;
          resolve();
        });
      } catch {
        resolve();
      }
    });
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

  // Убираем старый префикс/суффикс вида [XXX], | XXX, — XXX, - XXX, : XXX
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
    // подчистка: ведущие и замыкающие разделители и пробелы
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

  // ===== Подсчёт часов (пункты 1 + 2) =====
  const HOURS_BLOCK_CLASS = '__oat_hours_block';
  let __oatLastHoursKey = '';

  function normDate(str) {
    const m = (str || '').match(/(\d{1,2})\.(\d{1,2})/);
    if (!m) return null;
    return m[1].padStart(2, '0') + '.' + m[2].padStart(2, '0');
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

    const planRowsByDate = collectPlanRowsByDate();

    for (let i = 0; i < count; i++) {
      const date = dates[i];
      const type = types[i];
      if (!date || !type) continue;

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

  function renderHoursBlock() {
    const header = document.querySelector('[data-test-id="journal-header"]');
    if (!header) return;

    const anchor =
      header.querySelector('.Ntgtz') ||
      header.querySelector('[data-test-id="new-post-for"]')?.parentElement;
    if (!anchor) return;

    const { total, byType, skippedTheme, skippedNoHours } = computeHoursFromJournalTable();
    const key = JSON.stringify({ total, byType, skippedTheme, skippedNoHours });

    let block = anchor.querySelector(':scope > .' + HOURS_BLOCK_CLASS);
    if (!block) {
      block = document.createElement('div');
      block.className = HOURS_BLOCK_CLASS;
      block.style.cssText =
        'display:inline-flex;align-items:center;margin-left:12px;vertical-align:middle;';
      anchor.appendChild(block);
      __oatLastHoursKey = '';
    }

    if (key === __oatLastHoursKey) return;
    __oatLastHoursKey = key;

    const inner = document.createElement('div');
    inner.className = '__oat_hours_inner';
    inner.style.cssText =
      'background:#2196f3;color:#fff;border-radius:8px;padding:6px 12px;' +
      'font-weight:700;font-size:13px;line-height:1.35;text-align:left;' +
      'box-shadow:0 2px 8px rgba(33,150,243,.35);white-space:nowrap;' +
      'font-family:system-ui,-apple-system,"Segoe UI",sans-serif;';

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

    block.innerHTML = '';
    block.appendChild(inner);
  }

  function installHoursBlock() {
    if (window.__oatHoursBlockInstalled) return;
    window.__oatHoursBlockInstalled = true;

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

    window.__oatHoursBlockCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      document.querySelectorAll('.' + HOURS_BLOCK_CLASS).forEach(b => b.remove());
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

  // Запуск после загрузки настроек
  loadSettings().then(() => {
    installAutoClose();
    installWorkHelper();
    installHoursBlock();
    installStorageListener();
  });
})();