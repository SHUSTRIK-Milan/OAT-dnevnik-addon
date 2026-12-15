// popup/modules/themeFormat.js — формат темы (шаблон + переключатель)
import {
  DEFAULT_THEME_FORMAT,
  DEFAULT_THEME_FORMAT_ENABLED,
} from './constants.js';
import { storageGet, storageSet } from './storage.js';

export async function initThemeFormat() {
  const btn = document.getElementById('themeFormatEnabled');
  const input = document.getElementById('themeFormatInput');

  const state = {
    format: DEFAULT_THEME_FORMAT,
    enabled: DEFAULT_THEME_FORMAT_ENABLED,
  };

  function updateUI() {
    input.value = state.format;
    input.disabled = !state.enabled;
    btn.textContent = state.enabled ? 'Формат темы: вкл' : 'Формат темы: выкл';
    btn.classList.toggle('active', state.enabled);
  }

  const res = await storageGet({
    oatThemeFormat: DEFAULT_THEME_FORMAT,
    oatThemeFormatEnabled: DEFAULT_THEME_FORMAT_ENABLED,
  });
  state.format = res.oatThemeFormat || DEFAULT_THEME_FORMAT;
  state.enabled = res.oatThemeFormatEnabled !== false;
  updateUI();

  let saveTimer = null;
  input.addEventListener('input', () => {
    state.format = input.value;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const val = input.value.trim() || DEFAULT_THEME_FORMAT;
      state.format = val;
      storageSet({ oatThemeFormat: val });
    }, 300);
  });

  btn.addEventListener('click', async () => {
    state.enabled = !state.enabled;
    await storageSet({ oatThemeFormatEnabled: state.enabled });
    updateUI();
  });
}