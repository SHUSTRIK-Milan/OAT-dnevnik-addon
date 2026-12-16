// popup/popup.js — entry point, подключает и запускает модули
import { initShortcuts } from './modules/shortcuts.js';
import { initFavoriteGroups } from './modules/favoriteGroups.js';
import { initThemeFormat } from './modules/themeFormat.js';
import { initToggles } from './modules/toggles.js';
import { initDefaultHours } from './modules/defaultHours.js';
import { initSettingsTransfer } from './modules/settingsTransfer.js';

// Асинхронные — стартуют параллельно, каждая сама читает storage
initShortcuts();
initFavoriteGroups();
initThemeFormat();
initToggles();
initDefaultHours();
initSettingsTransfer();
