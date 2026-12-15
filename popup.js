const collectBtn = document.getElementById('collect');
const copyBtn    = document.getElementById('copy');
const out        = document.getElementById('out');
const statusEl   = document.getElementById('status');
const autoCloseBtn  = document.getElementById('autoClose');
const workHelperBtn = document.getElementById('workHelper');
const themeRequiredBtn = document.getElementById('themeRequired');

const tabs = [...document.querySelectorAll('.tab')];
const panels = {
  students: document.getElementById('panel-students'),
  settings: document.getElementById('panel-settings'),
};

const DEFAULT_SHORTCUTS = ['ОТВ', 'УР', 'ЛЗ', 'ПРК', 'ЛЕК'];
const DEFAULT_THEME_FORMAT = '[{тип}] {тема}';
const DEFAULT_THEME_FORMAT_ENABLED = true;
const DEFAULT_FAVORITE_GROUPS = [];

const shortcutsList = document.getElementById('shortcutsList');
const addShortcutBtn = document.getElementById('addShortcut');
const resetShortcutsBtn = document.getElementById('resetShortcuts');

const favoriteGroupsList = document.getElementById('favoriteGroupsList');
const addFavoriteGroupBtn = document.getElementById('addFavoriteGroup');
const resetFavoriteGroupsBtn = document.getElementById('resetFavoriteGroups');

const themeFormatEnabledBtn = document.getElementById('themeFormatEnabled');
const themeFormatInput = document.getElementById('themeFormatInput');

let shortcuts = [...DEFAULT_SHORTCUTS];
let favoriteGroups = [...DEFAULT_FAVORITE_GROUPS];

// ---------- Tabs ----------
tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    tabs.forEach(t => t.classList.toggle('active', t === tab));
    Object.entries(panels).forEach(([key, el]) => {
      el.classList.toggle('hidden', key !== tab.dataset.tab);
    });
  });
});

function setStatus(text, kind = '') {
  statusEl.textContent = text;
  statusEl.className = 'status' + (kind ? ' ' + kind : '');
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function ensureContent(tabId) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
}

// ---------- Сбор / копирование ----------

collectBtn.addEventListener('click', async () => {
  collectBtn.disabled = true;
  copyBtn.disabled = true;
  setStatus('Собираю…');
  try {
    const tab = await getActiveTab();
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const els = document.querySelectorAll('._BhZm');
        return [...els].map(e => e.getAttribute('title')).filter(Boolean);
      }
    });
    const titles = result?.result ?? [];
    if (!titles.length) {
      out.value = '';
      copyBtn.disabled = true;
      setStatus('Элементы с классом ._BhZm не найдены (или у них нет title).', 'err');
    } else {
      out.value = titles.join('\n');
      copyBtn.disabled = false;
      setStatus(`Найдено: ${titles.length}`, 'ok');
    }
  } catch (e) {
    setStatus('Ошибка: ' + e.message, 'err');
  } finally {
    collectBtn.disabled = false;
  }
});

copyBtn.addEventListener('click', async () => {
  if (!out.value) return;
  try {
    await navigator.clipboard.writeText(out.value);
    copyBtn.textContent = '✓ Скопировано';
    setTimeout(() => copyBtn.textContent = 'Копировать', 1500);
  } catch (e) {
    out.select();
    setStatus('Не удалось записать в буфер. Нажмите Ctrl+C.', 'err');
  }
});

// ---------- Shortcuts ----------

function loadShortcuts() {
  return new Promise((resolve) => {
    chrome.storage.local.get({ oatShortcuts: DEFAULT_SHORTCUTS }, (res) => {
      const arr = Array.isArray(res.oatShortcuts) ? res.oatShortcuts : DEFAULT_SHORTCUTS;
      shortcuts = arr.map(s => String(s || '').trim()).filter(Boolean);
      resolve(shortcuts);
    });
  });
}

function saveShortcuts() {
  chrome.storage.local.set({
    oatShortcuts: shortcuts.map(s => String(s || '').trim()).filter(Boolean)
  });
}

function renderShortcuts() {
  shortcutsList.innerHTML = '';
  shortcuts.forEach((code, idx) => {
    const row = document.createElement('div');
    row.className = 'shortcut-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.value = code;
    input.placeholder = 'Например: ОТВ';
    input.addEventListener('input', () => {
      shortcuts[idx] = input.value;
      saveShortcuts();
    });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = 'Удалить';
    del.addEventListener('click', () => {
      shortcuts.splice(idx, 1);
      saveShortcuts();
      renderShortcuts();
    });

    row.append(input, del);
    shortcutsList.appendChild(row);
  });
}

addShortcutBtn.addEventListener('click', () => {
  shortcuts.push('');
  saveShortcuts();
  renderShortcuts();
  const inputs = shortcutsList.querySelectorAll('input');
  inputs[inputs.length - 1]?.focus();
});

resetShortcutsBtn.addEventListener('click', () => {
  shortcuts = [...DEFAULT_SHORTCUTS];
  saveShortcuts();
  renderShortcuts();
});

loadShortcuts().then(renderShortcuts);

// ---------- Favorite groups ----------

function loadFavoriteGroups() {
  return new Promise((resolve) => {
    chrome.storage.local.get({ oatFavoriteGroups: DEFAULT_FAVORITE_GROUPS }, (res) => {
      const arr = Array.isArray(res.oatFavoriteGroups) ? res.oatFavoriteGroups : DEFAULT_FAVORITE_GROUPS;
      favoriteGroups = arr.map(s => String(s || '').trim()).filter(Boolean);
      resolve(favoriteGroups);
    });
  });
}

function saveFavoriteGroups() {
  chrome.storage.local.set({
    oatFavoriteGroups: favoriteGroups.map(s => String(s || '').trim()).filter(Boolean)
  });
}

function renderFavoriteGroups() {
  favoriteGroupsList.innerHTML = '';
  favoriteGroups.forEach((name, idx) => {
    const row = document.createElement('div');
    row.className = 'shortcut-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.value = name;
    input.placeholder = 'Например: ИС314';
    input.addEventListener('input', () => {
      favoriteGroups[idx] = input.value;
      saveFavoriteGroups();
    });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn';
    del.textContent = '✕';
    del.title = 'Удалить';
    del.addEventListener('click', () => {
      favoriteGroups.splice(idx, 1);
      saveFavoriteGroups();
      renderFavoriteGroups();
    });

    row.append(input, del);
    favoriteGroupsList.appendChild(row);
  });
}

addFavoriteGroupBtn.addEventListener('click', () => {
  favoriteGroups.push('');
  saveFavoriteGroups();
  renderFavoriteGroups();
  const inputs = favoriteGroupsList.querySelectorAll('input');
  inputs[inputs.length - 1]?.focus();
});

resetFavoriteGroupsBtn.addEventListener('click', () => {
  favoriteGroups = [...DEFAULT_FAVORITE_GROUPS];
  saveFavoriteGroups();
  renderFavoriteGroups();
});

loadFavoriteGroups().then(renderFavoriteGroups);

// ---------- Формат темы ----------

function loadThemeFormat() {
  return new Promise((resolve) => {
    chrome.storage.local.get({
      oatThemeFormat: DEFAULT_THEME_FORMAT,
      oatThemeFormatEnabled: DEFAULT_THEME_FORMAT_ENABLED,
    }, (res) => {
      resolve({
        format: res.oatThemeFormat || DEFAULT_THEME_FORMAT,
        enabled: res.oatThemeFormatEnabled !== false,
      });
    });
  });
}

function updateThemeFormatUI(format, enabled) {
  themeFormatInput.value = format;
  themeFormatInput.disabled = !enabled;
  themeFormatEnabledBtn.textContent = enabled ? 'Формат темы: вкл' : 'Формат темы: выкл';
  themeFormatEnabledBtn.classList.toggle('active', enabled);
}

let themeFormatSaveTimer = null;
themeFormatInput.addEventListener('input', () => {
  clearTimeout(themeFormatSaveTimer);
  themeFormatSaveTimer = setTimeout(() => {
    const val = themeFormatInput.value.trim() || DEFAULT_THEME_FORMAT;
    chrome.storage.local.set({ oatThemeFormat: val });
  }, 300);
});

themeFormatEnabledBtn.addEventListener('click', async () => {
  const cur = await loadThemeFormat();
  const next = !cur.enabled;
  chrome.storage.local.set({ oatThemeFormatEnabled: next });
  updateThemeFormatUI(cur.format, next);
});

loadThemeFormat().then(({ format, enabled }) => updateThemeFormatUI(format, enabled));

// ---------- Проверка / установка / удаление ----------

async function isAutoCloseInstalled(tabId) {
  await ensureContent(tabId);
  const [r] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => window.__oatIsAutoCloseInstalled?.() ?? false,
  });
  return r?.result ?? false;
}

async function isWorkHelperInstalled(tabId) {
  await ensureContent(tabId);
  const [r] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => window.__oatIsWorkHelperInstalled?.() ?? false,
  });
  return r?.result ?? false;
}

async function installAutoClose(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: { tabId },
    func: () => window.__oatInstallAutoClose?.(),
  });
}

async function uninstallAutoClose(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: { tabId },
    func: () => window.__oatUninstallAutoClose?.(),
  });
}

async function installWorkHelper(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: { tabId },
    func: () => window.__oatInstallWorkHelper?.(),
  });
}

async function uninstallWorkHelper(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: { tabId },
    func: () => window.__oatUninstallWorkHelper?.(),
  });
}

// ---------- UI ----------

function updateAutoCloseUI(on) {
  autoCloseBtn.textContent = on ? 'Автозакрытие комментария: вкл' : 'Автозакрытие комментария: выкл';
  autoCloseBtn.classList.toggle('active', on);
}

function updateWorkHelperUI(on) {
  workHelperBtn.textContent = on ? 'Быстрый выбор: вкл' : 'Быстрый выбор: выкл';
  workHelperBtn.classList.toggle('active', on);
}

function updateThemeRequiredUI(on) {
  themeRequiredBtn.textContent = on ? 'Тема обязательна: вкл' : 'Тема обязательна: выкл';
  themeRequiredBtn.classList.toggle('active', on);
}

// ---------- Инициализация при открытии popup ----------

(async () => {
  try {
    const tab = await getActiveTab();
    updateAutoCloseUI(await isAutoCloseInstalled(tab.id));
    updateWorkHelperUI(await isWorkHelperInstalled(tab.id));
  } catch { /* ignore */ }

  chrome.storage.local.get({ oatThemeRequired: true }, (res) => {
    updateThemeRequiredUI(res.oatThemeRequired !== false);
  });
})();

// ---------- Тумблеры ----------

autoCloseBtn.addEventListener('click', async () => {
  autoCloseBtn.disabled = true;
  try {
    const tab = await getActiveTab();
    const on = await isAutoCloseInstalled(tab.id);
    if (on) { await uninstallAutoClose(tab.id); updateAutoCloseUI(false); }
    else    { await installAutoClose(tab.id);   updateAutoCloseUI(true);  }
  } catch (e) {
    setStatus('Ошибка: ' + e.message, 'err');
  } finally {
    autoCloseBtn.disabled = false;
  }
});

workHelperBtn.addEventListener('click', async () => {
  workHelperBtn.disabled = true;
  try {
    const tab = await getActiveTab();
    const on = await isWorkHelperInstalled(tab.id);
    if (on) { await uninstallWorkHelper(tab.id); updateWorkHelperUI(false); }
    else    { await installWorkHelper(tab.id);   updateWorkHelperUI(true);  }
  } catch (e) {
    setStatus('Ошибка: ' + e.message, 'err');
  } finally {
    workHelperBtn.disabled = false;
  }
});

themeRequiredBtn.addEventListener('click', async () => {
  chrome.storage.local.get({ oatThemeRequired: true }, (res) => {
    const next = res.oatThemeRequired === false;
    chrome.storage.local.set({ oatThemeRequired: next });
    updateThemeRequiredUI(next);
  });
});