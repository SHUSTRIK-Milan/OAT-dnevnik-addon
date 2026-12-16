// content/core.js — namespace, настройки, storage-слушатель, утилиты, регистрация модулей
(() => {
  if (window.__oatCoreLoaded) return;
  window.__oatCoreLoaded = true;

  const OAT = {
    settings: {
      shortcuts: ['ОТВ', 'УР', 'ЛЕК', 'ЛЗ', 'ПрЗ', 'ПРК', 'КОНС'],
      themeFormat: '[{тип}] {тема}',
      themeFormatEnabled: false,
      themeRequired: true,
      rangeFrom: '',
      rangeTo: '',
      favoriteGroups: [],
      autoScrollFavorites: true,
      collapseHomework: true,
      countCoveredN: true,
      countedTypes: [],
      minAttendancePercent: 50,
      defaultHours: 2,
    },
    modules: [],
    loaded: {},
  };
  window.__oat = OAT;

  // ---------- Загрузка настроек ----------
  OAT.loadSettings = function loadSettings() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get({
          oatShortcuts: ['ОТВ', 'УР', 'ЛЕК', 'ЛЗ', 'ПрЗ', 'ПРК', 'КОНС'],
          oatThemeFormat: '[{тип}] {тема}',
          oatThemeFormatEnabled: false,
          oatThemeRequired: true,
          oatRangeFrom: '',
          oatRangeTo: '',
          oatFavoriteGroups: [],
          oatAutoScrollFavorites: true,
          oatCollapseHomework: true,
          oatCountCoveredN: true,
          oatMinAttendancePercent: '',
          oatNAllowedPercent: '',
          oatCountedTypes: [],
          oatDefaultHours: 2,
        }, (res) => {
          OAT.settings.shortcuts = (res.oatShortcuts || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          OAT.settings.themeFormat = res.oatThemeFormat || '[{тип}] {тема}';
          OAT.settings.themeFormatEnabled = !!res.oatThemeFormatEnabled;
          OAT.settings.themeRequired = !!res.oatThemeRequired;
          OAT.settings.rangeFrom = res.oatRangeFrom || '';
          OAT.settings.rangeTo = res.oatRangeTo || '';
          OAT.settings.favoriteGroups = (res.oatFavoriteGroups || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          OAT.settings.autoScrollFavorites = res.oatAutoScrollFavorites !== false;
          OAT.settings.collapseHomework = res.oatCollapseHomework !== false;
          OAT.settings.countCoveredN = res.oatCountCoveredN !== false;
          const minRaw = res.oatMinAttendancePercent;
          let minA = (minRaw == null || minRaw === '') ? NaN : Number(minRaw);
          if (!Number.isFinite(minA)) {
            const oldRaw = res.oatNAllowedPercent;
            const old = (oldRaw == null || oldRaw === '') ? NaN : Number(oldRaw);
            minA = Number.isFinite(old)
              ? 100 - Math.max(0, Math.min(100, Math.round(old)))
              : 50;
          }
          OAT.settings.minAttendancePercent = Math.max(0, Math.min(100, Math.round(minA)));
          OAT.settings.countedTypes = (res.oatCountedTypes || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          const dhRaw = Number(res.oatDefaultHours);
          OAT.settings.defaultHours = Number.isFinite(dhRaw) && dhRaw > 0 ? dhRaw : 2;
          resolve();
        });
      } catch {
        resolve();
      }
    });
  };

  OAT.saveRangeSettings = function saveRangeSettings() {
    try {
      chrome.storage.local.set({
        oatRangeFrom: OAT.settings.rangeFrom,
        oatRangeTo: OAT.settings.rangeTo,
      });
    } catch { }
  };

  // ---------- Регистрация модулей ----------
  OAT.register = function register(id, module) {
    if (OAT.loaded[id]) return;
    OAT.loaded[id] = true;
    OAT.modules.push(Object.assign({ id }, module));
  };

  // ---------- Слушатель storage ----------
  OAT.installStorageListener = function installStorageListener() {
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        let any = false;

        if (changes.oatShortcuts) {
          OAT.settings.shortcuts = (changes.oatShortcuts.newValue || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          any = true;
        }
        if (changes.oatThemeFormat) {
          OAT.settings.themeFormat = changes.oatThemeFormat.newValue || '[{тип}] {тема}';
          any = true;
        }
        if (changes.oatThemeFormatEnabled) {
          OAT.settings.themeFormatEnabled = !!changes.oatThemeFormatEnabled.newValue;
          any = true;
        }
        if (changes.oatThemeRequired) {
          OAT.settings.themeRequired = !!changes.oatThemeRequired.newValue;
          any = true;
        }
        if (changes.oatRangeFrom) {
          OAT.settings.rangeFrom = changes.oatRangeFrom.newValue || '';
          const inp = document.querySelector('.__oat_range_from');
          if (inp && inp.value !== OAT.settings.rangeFrom) inp.value = OAT.settings.rangeFrom;
          any = true;
        }
        if (changes.oatRangeTo) {
          OAT.settings.rangeTo = changes.oatRangeTo.newValue || '';
          const inp = document.querySelector('.__oat_range_to');
          if (inp && inp.value !== OAT.settings.rangeTo) inp.value = OAT.settings.rangeTo;
          any = true;
        }
        if (changes.oatFavoriteGroups) {
          OAT.settings.favoriteGroups = (changes.oatFavoriteGroups.newValue || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          any = true;
        }
        if (changes.oatAutoScrollFavorites) {
          OAT.settings.autoScrollFavorites = !!changes.oatAutoScrollFavorites.newValue;
          any = true;
        }
        if (changes.oatCollapseHomework) {
          OAT.settings.collapseHomework = changes.oatCollapseHomework.newValue !== false;
          any = true;
        }
        if (changes.oatCountCoveredN) {
          OAT.settings.countCoveredN = changes.oatCountCoveredN.newValue !== false;
          any = true;
        }

        if (changes.oatCountedTypes) {
          OAT.settings.countedTypes = (changes.oatCountedTypes.newValue || [])
            .map(s => String(s || '').trim()).filter(Boolean);
          any = true;
        }
        if (changes.oatMinAttendancePercent) {
          const raw = Number(changes.oatMinAttendancePercent.newValue);
          OAT.settings.minAttendancePercent = Number.isFinite(raw)
            ? Math.max(0, Math.min(100, Math.round(raw)))
            : 50;
          any = true;
        } else if (changes.oatNAllowedPercent) {
          // миграция со старой настройки «допустимый % Н» на «мин. % посещаемости»
          const old = Number(changes.oatNAllowedPercent.newValue);
          OAT.settings.minAttendancePercent = Number.isFinite(old)
            ? 100 - Math.max(0, Math.min(100, Math.round(old)))
            : 50;
          any = true;
        }
        if (changes.oatDefaultHours) {
          const raw = Number(changes.oatDefaultHours.newValue);
          OAT.settings.defaultHours = Number.isFinite(raw) && raw > 0 ? raw : 2;
          any = true;
        }

        if (!any) return;
        for (const m of OAT.modules) {
          try { m.onStorageChange?.(changes); }
          catch (e) { console.error('[OAT storage]', m.id, e); }
        }
      });
    } catch { }
  };

  // ---------- Общие утилиты ----------
  OAT.utils = {
    sleep(ms) {
      return new Promise(r => setTimeout(r, ms));
    },
    waitFor(fn, timeout = 1500) {
      return new Promise((resolve) => {
        const start = Date.now();
        const iv = setInterval(() => {
          let r;
          try { r = fn(); } catch { r = null; }
          if (r) { clearInterval(iv); resolve(r); }
          else if (Date.now() - start > timeout) { clearInterval(iv); resolve(null); }
        }, 50);
      });
    },
    escapeRegex(s) {
      return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    },
  };
})();