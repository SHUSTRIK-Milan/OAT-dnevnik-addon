// popup/modules/favoriteGroups.js — редактор избранных групп
import { DEFAULT_FAVORITE_GROUPS } from './constants.js';
import { storageGet, storageSet } from './storage.js';

export async function initFavoriteGroups() {
  const listEl = document.getElementById('favoriteGroupsList');
  const addBtn = document.getElementById('addFavoriteGroup');
  const resetBtn = document.getElementById('resetFavoriteGroups');

  let groups = [];
  const res = await storageGet({ oatFavoriteGroups: DEFAULT_FAVORITE_GROUPS });
  groups = (Array.isArray(res.oatFavoriteGroups) ? res.oatFavoriteGroups : DEFAULT_FAVORITE_GROUPS)
    .map(s => String(s || '').trim()).filter(Boolean);

  const save = () => storageSet({
    oatFavoriteGroups: groups.map(s => String(s || '').trim()).filter(Boolean),
  });

  function render() {
    listEl.innerHTML = '';
    groups.forEach((name, idx) => {
      const row = document.createElement('div');
      row.className = 'shortcut-row';

      const input = document.createElement('input');
      input.type = 'text';
      input.value = name;
      input.placeholder = 'Например: ИС314';
      input.addEventListener('input', () => {
        groups[idx] = input.value;
        save();
      });

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'icon-btn';
      del.textContent = '✕';
      del.title = 'Удалить';
      del.addEventListener('click', () => {
        groups.splice(idx, 1);
        save();
        render();
      });

      row.append(input, del);
      listEl.appendChild(row);
    });
  }

  addBtn.addEventListener('click', () => {
    groups.push('');
    save();
    render();
    const inputs = listEl.querySelectorAll('input');
    inputs[inputs.length - 1]?.focus();
  });

  resetBtn.addEventListener('click', () => {
    groups = [...DEFAULT_FAVORITE_GROUPS];
    save();
    render();
  });

  render();
}