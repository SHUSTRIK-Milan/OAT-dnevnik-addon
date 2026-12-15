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
const shortcutsList = document.getElementById('shortcutsList');
const addShortcutBtn = document.getElementById('addShortcut');
const resetShortcutsBtn = document.getElementById('resetShortcuts');

let shortcuts = [...DEFAULT_SHORTCUTS];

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

// ---------- Shortcuts (настройки) ----------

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

// ---------- Инициализация при открытии popup ----------

(async () => {
  try {
    const tab = await getActiveTab();
    updateAutoCloseUI(await isAutoCloseInstalled(tab.id));
    updateWorkHelperUI(await isWorkHelperInstalled(tab.id));
  } catch { /* ignore */ }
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

// ---------- Тема обязательна ----------

const DEFAULT_THEME_REQUIRED = true;

function getThemeRequired() {
  return new Promise((resolve) => {
    chrome.storage.local.get({ oatThemeRequired: DEFAULT_THEME_REQUIRED }, (res) => {
      resolve(!!res.oatThemeRequired);
    });
  });
}

function updateThemeRequiredUI(on) {
  themeRequiredBtn.textContent = on ? 'Тема обязательна: вкл' : 'Тема обязательна: выкл';
  themeRequiredBtn.classList.toggle('active', on);
}

themeRequiredBtn.addEventListener('click', async () => {
  const current = await getThemeRequired();
  const next = !current;
  chrome.storage.local.set({ oatThemeRequired: next });
  updateThemeRequiredUI(next);
});

getThemeRequired().then(updateThemeRequiredUI);