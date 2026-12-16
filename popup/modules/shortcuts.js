// popup/modules/shortcuts.js — редактор быстрых кодов типа занятия + подсчёт
import { DEFAULT_SHORTCUTS, DEFAULT_COUNTED_TYPES } from './constants.js';
import { storageGet, storageSet } from './storage.js';

export async function initShortcuts() {
  const listEl = document.getElementById('shortcutsList');
  const addBtn = document.getElementById('addShortcut');
  const resetBtn = document.getElementById('resetShortcuts');

  let shortcuts = [];
  let countedTypes = [];

  const res = await storageGet({
    oatShortcuts: DEFAULT_SHORTCUTS,
    oatCountedTypes: DEFAULT_COUNTED_TYPES,
  });

  shortcuts = (Array.isArray(res.oatShortcuts) ? res.oatShortcuts : DEFAULT_SHORTCUTS)
    .map(s => String(s || '').trim()).filter(Boolean);
  countedTypes = (Array.isArray(res.oatCountedTypes) ? res.oatCountedTypes : DEFAULT_COUNTED_TYPES)
    .map(s => String(s || '').trim()).filter(Boolean);

  // Пересобираем countedTypes из DOM: тип + состояние чекбокса
  function saveCountedFromDOM() {
    const rows = listEl.querySelectorAll('.shortcut-row');
    const next = [];
    rows.forEach(row => {
      const input = row.querySelector('input[type="text"]');
      const cb = row.querySelector('.counted-checkbox');
      if (input && cb && cb.checked) {
        const val = input.value.trim();
        if (val) next.push(val);
      }
    });
    countedTypes = next;
    storageSet({ oatCountedTypes: countedTypes });
  }

  function saveShortcuts() {
    storageSet({
      oatShortcuts: shortcuts.map(s => String(s || '').trim()).filter(Boolean),
    });
  }

  function render() {
    listEl.innerHTML = '';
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
        saveCountedFromDOM(); // переименование типа обновляет и countedTypes
      });

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'counted-checkbox';
      cb.checked = countedTypes.includes(code);
      cb.title = 'Учитывать при подсчёте процента';
      cb.addEventListener('change', saveCountedFromDOM);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn';
      del.textContent = '✕';
      del.title = 'Удалить';
      del.addEventListener('click', () => {
        shortcuts.splice(idx, 1);
        saveShortcuts();
        render();
        saveCountedFromDOM();
      });

      row.append(input, cb, del);
      listEl.appendChild(row);
    });
  }

  addBtn.addEventListener('click', () => {
    shortcuts.push('');
    saveShortcuts();
    render();
    const inputs = listEl.querySelectorAll('input[type="text"]');
    inputs[inputs.length - 1]?.focus();
    saveCountedFromDOM();
  });

  resetBtn.addEventListener('click', () => {
    shortcuts = [...DEFAULT_SHORTCUTS];
    countedTypes = [...DEFAULT_COUNTED_TYPES];
    storageSet({
      oatShortcuts: shortcuts,
      oatCountedTypes: countedTypes,
    });
    render();
  });

  render();
}