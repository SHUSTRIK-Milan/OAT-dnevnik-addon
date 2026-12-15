// popup/modules/shortcuts.js — редактор быстрых кодов типа занятия
import { DEFAULT_SHORTCUTS } from './constants.js';
import { storageGet, storageSet } from './storage.js';

export async function initShortcuts() {
  const listEl = document.getElementById('shortcutsList');
  const addBtn = document.getElementById('addShortcut');
  const resetBtn = document.getElementById('resetShortcuts');

  let shortcuts = [];
  const res = await storageGet({ oatShortcuts: DEFAULT_SHORTCUTS });
  shortcuts = (Array.isArray(res.oatShortcuts) ? res.oatShortcuts : DEFAULT_SHORTCUTS)
    .map(s => String(s || '').trim()).filter(Boolean);

  const save = () => storageSet({
    oatShortcuts: shortcuts.map(s => String(s || '').trim()).filter(Boolean),
  });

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
        save();
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn';
      del.textContent = '✕';
      del.title = 'Удалить';
      del.addEventListener('click', () => {
        shortcuts.splice(idx, 1);
        save();
        render();
      });

      row.append(input, del);
      listEl.appendChild(row);
    });
  }

  addBtn.addEventListener('click', () => {
    shortcuts.push('');
    save();
    render();
    const inputs = listEl.querySelectorAll('input');
    inputs[inputs.length - 1]?.focus();
  });

  resetBtn.addEventListener('click', () => {
    shortcuts = [...DEFAULT_SHORTCUTS];
    save();
    render();
  });

  render();
}