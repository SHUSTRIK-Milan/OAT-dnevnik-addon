// popup/modules/defaultHours.js — часы по умолчанию для «Проставить часы»
import { DEFAULT_HOURS } from './constants.js';
import { storageGet, storageSet } from './storage.js';

export async function initDefaultHours() {
  const input = document.getElementById('defaultHours');
  if (!input) return;

  const res = await storageGet({ oatDefaultHours: DEFAULT_HOURS });
  let val = Number(res.oatDefaultHours);
  if (!Number.isFinite(val) || val <= 0) val = DEFAULT_HOURS;
  input.value = String(val);

  const save = () => {
    const n = Number(input.value);
    if (Number.isFinite(n) && n > 0) {
      storageSet({ oatDefaultHours: n });
    }
  };

  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(save, 300);
  });
  input.addEventListener('change', () => {
    clearTimeout(timer);
    save();
  });
}
