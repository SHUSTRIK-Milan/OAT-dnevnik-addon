// popup/popup.js — entry point, подключает и запускает модули
import { initTabs } from './modules/tabs.js';
import { initStudents } from './modules/students.js';
import { initShortcuts } from './modules/shortcuts.js';
import { initFavoriteGroups } from './modules/favoriteGroups.js';
import { initThemeFormat } from './modules/themeFormat.js';
import { initToggles } from './modules/toggles.js';
import { initSettingsTransfer } from './modules/settingsTransfer.js';

// Синхронные, безопасны в любом порядке
initTabs();
initStudents();

// Асинхронные — стартуют параллельно, каждая сама читает storage
initShortcuts();
initFavoriteGroups();
initThemeFormat();
initToggles();
initSettingsTransfer();
