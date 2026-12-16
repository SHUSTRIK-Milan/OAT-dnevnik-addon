// popup/modules/toggles.js — тумблеры функций на странице
import {storageGet, storageSet} from './storage.js';
import {getActiveTab, ensureContent, setStatus} from './ui.js';
import {DEFAULT_THEME_REQUIRED, DEFAULT_AUTO_SCROLL_FAVORITES, DEFAULT_COUNT_COVERED_N, DEFAULT_COLLAPSE_HOMEWORK} from './constants.js';

// --- Хелперы проверки/установки ---

async function isAutoCloseInstalled(tabId) {
  await ensureContent(tabId);
  const [r] = await chrome.scripting.executeScript({
    target: {tabId},
    func: () => window.__oatIsAutoCloseInstalled?.() ?? false,
  });
  return r?.result ?? false;
}

async function isWorkHelperInstalled(tabId) {
  await ensureContent(tabId);
  const [r] = await chrome.scripting.executeScript({
    target: {tabId},
    func: () => window.__oatIsWorkHelperInstalled?.() ?? false,
  });
  return r?.result ?? false;
}

async function installAutoClose(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: {tabId},
    func: () => window.__oatInstallAutoClose?.(),
  });
}

async function uninstallAutoClose(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: {tabId},
    func: () => window.__oatUninstallAutoClose?.(),
  });
}

async function installWorkHelper(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: {tabId},
    func: () => window.__oatInstallWorkHelper?.(),
  });
}

async function uninstallWorkHelper(tabId) {
  await ensureContent(tabId);
  await chrome.scripting.executeScript({
    target: {tabId},
    func: () => window.__oatUninstallWorkHelper?.(),
  });
}

// --- UI ---

function updateAutoCloseUI(btn, on) {
  btn.textContent = on ? 'Автозакрытие комментария: вкл' : 'Автозакрытие комментария: выкл';
  btn.classList.toggle('active', on);
}

function updateWorkHelperUI(btn, on) {
  btn.textContent = on ? 'Быстрый выбор: вкл' : 'Быстрый выбор: выкл';
  btn.classList.toggle('active', on);
}

function updateThemeRequiredUI(btn, on) {
  btn.textContent = on ? 'Тема обязательна: вкл' : 'Тема обязательна: выкл';
  btn.classList.toggle('active', on);
}

function updateAutoScrollFavUI(btn, on) {
  btn.textContent = on ? 'Автоскролл к избранным: вкл' : 'Автоскролл к избранным: выкл';
  btn.classList.toggle('active', on);
}

function updateCountCoveredNUI(btn, on) {
  btn.textContent = on ? 'Считать Н закрытые оценкой >2: вкл' : 'Считать Н закрытые оценкой >2: выкл';
  btn.classList.toggle('active', on);
} 

function updateCollapseHomeworkUI(btn, on) {
  btn.textContent = on ? 'Сворачивать «Домашнее задание» по умолчанию: вкл' : 'Сворачивать «Домашнее задание» по умолчанию: выкл';
  btn.classList.toggle('active', on);
}

// --- Init ---

export async function initToggles() {
  const autoCloseBtn = document.getElementById('autoClose');
  const workHelperBtn = document.getElementById('workHelper');
  const themeRequiredBtn = document.getElementById('themeRequired');
  const autoScrollFavBtn = document.getElementById('autoScrollFavorites');
  const countCoveredNBtn = document.getElementById('countCoveredN');
  const collapseHomeworkBtn = document.getElementById('collapseHomework');

  // Автозакрытие и быстрый выбор зависят от вкладки (проверяем состояние на странице)
  try {
    const tab = await getActiveTab();
    updateAutoCloseUI(autoCloseBtn, await isAutoCloseInstalled(tab.id));
    updateWorkHelperUI(workHelperBtn, await isWorkHelperInstalled(tab.id));
  } catch { /* ignore */}

  // Тема обязательна — просто настройка в storage
  const res = await storageGet({oatThemeRequired: DEFAULT_THEME_REQUIRED});
  updateThemeRequiredUI(themeRequiredBtn, res.oatThemeRequired !== false);

  const autoScrollRes = await storageGet({
    oatAutoScrollFavorites: DEFAULT_AUTO_SCROLL_FAVORITES,
  });
  updateAutoScrollFavUI(autoScrollFavBtn, autoScrollRes.oatAutoScrollFavorites !== false);
  const countCoveredNRes = await storageGet({
    oatCountCoveredN: DEFAULT_COUNT_COVERED_N,
  });
  updateCountCoveredNUI(countCoveredNBtn, countCoveredNRes.oatCountCoveredN !== false);
  const collapseHomeworkRes = await storageGet({
    oatCollapseHomework: DEFAULT_COLLAPSE_HOMEWORK,
  });
  updateCollapseHomeworkUI(collapseHomeworkBtn, collapseHomeworkRes.oatCollapseHomework !== false);

  // --- Обработчики ---

  autoCloseBtn.addEventListener('click', async () => {
    autoCloseBtn.disabled = true;
    try {
      const tab = await getActiveTab();
      const on = await isAutoCloseInstalled(tab.id);
      if(on) {await uninstallAutoClose(tab.id); updateAutoCloseUI(autoCloseBtn, false);}
      else {await installAutoClose(tab.id); updateAutoCloseUI(autoCloseBtn, true);}
    } catch(e) {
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
      if(on) {await uninstallWorkHelper(tab.id); updateWorkHelperUI(workHelperBtn, false);}
      else {await installWorkHelper(tab.id); updateWorkHelperUI(workHelperBtn, true);}
    } catch(e) {
      setStatus('Ошибка: ' + e.message, 'err');
    } finally {
      workHelperBtn.disabled = false;
    }
  });

  themeRequiredBtn.addEventListener('click', async () => {
    const cur = await storageGet({oatThemeRequired: DEFAULT_THEME_REQUIRED});
    const next = cur.oatThemeRequired === false; // переключаем
    await storageSet({oatThemeRequired: next});
    updateThemeRequiredUI(themeRequiredBtn, next);
  });

  autoScrollFavBtn.addEventListener('click', async () => {
    const cur = await storageGet({
      oatAutoScrollFavorites: DEFAULT_AUTO_SCROLL_FAVORITES,
    });
    const next = cur.oatAutoScrollFavorites === false;
    await storageSet({oatAutoScrollFavorites: next});
    updateAutoScrollFavUI(autoScrollFavBtn, next);
  });

  countCoveredNBtn.addEventListener('click', async () => {
    const cur = await storageGet({
      oatCountCoveredN: DEFAULT_COUNT_COVERED_N,
    });
    const next = cur.oatCountCoveredN === false; // переключаем
    await storageSet({oatCountCoveredN: next});
    updateCountCoveredNUI(countCoveredNBtn, next);
  });

  collapseHomeworkBtn.addEventListener('click', async () => {
    const cur = await storageGet({
      oatCollapseHomework: DEFAULT_COLLAPSE_HOMEWORK,
    });
    const next = cur.oatCollapseHomework === false;
    await storageSet({oatCollapseHomework: next});
    updateCollapseHomeworkUI(collapseHomeworkBtn, next);
  });
}