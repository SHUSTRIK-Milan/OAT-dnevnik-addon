// content/workhelper.js — быстрый выбор типа работы + формат темы
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['workhelper']) return;

  const { sleep, waitFor, escapeRegex } = OAT.utils;

  const MONTHS_RU = {
    'января': 1, 'февраля': 2, 'марта': 3, 'апреля': 4,
    'мая': 5, 'июня': 6, 'июля': 7, 'августа': 8,
    'сентября': 9, 'октября': 10, 'ноября': 11, 'декабря': 12,
  };

  // ---------- Формат темы ----------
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

  function stripOldPrefix(theme) {
    let res = (theme || '').trim();
    if (!res) return '';
    const codes = OAT.settings.shortcuts.filter(Boolean).map(escapeRegex);
    if (!codes.length) return res;
    const alt = codes.join('|');
    res = res.replace(new RegExp('^\\s*\\[\\s*(?:' + alt + ')\\s*\\]\\s*', 'i'), '');
    res = res.replace(new RegExp('\\s*[|—\\-:]\\s*(?:' + alt + ')\\s*$', 'i'), '');
    return res.trim();
  }

  function formatTheme(theme, code) {
    const tpl = (OAT.settings.themeFormat || '').trim() || '[{тип}] {тема}';
    let out = tpl
      .replace(/\{тип\}|\{type\}/gi, code)
      .replace(/\{тема\}|\{theme\}/gi, theme);
    out = out.replace(/^[\s|—\-:]+/, '').replace(/[\s|—\-:]+$/, '');
    out = out.replace(/\s{2,}/g, ' ').trim();
    return out;
  }

  async function applyThemePrefix(lessonId, code) {
    if (!OAT.settings.themeFormatEnabled) return false;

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

  // ---------- Быстрый выбор ----------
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
      if (current === code) return Promise.resolve(true);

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

      for (const code of OAT.settings.shortcuts) {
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

  OAT.register('workhelper', {
    install: installWorkHelper,
    uninstall: uninstallWorkHelper,
    isInstalled: () => !!window.__workHelperInstalled,
    onStorageChange: () => {
      if (window.__workHelperRebuildBars) window.__workHelperRebuildBars();
    },
  });

  window.__oatInstallWorkHelper     = installWorkHelper;
  window.__oatUninstallWorkHelper   = uninstallWorkHelper;
  window.__oatIsWorkHelperInstalled = () => !!window.__workHelperInstalled;
})();