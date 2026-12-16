// popup/modules/settingsTransfer.js — экспорт/импорт настроек
import { storageGet, storageSet } from './storage.js';

const SETTINGS_PREFIX = 'oat';

export async function initSettingsTransfer() {
  const exportBtn = document.getElementById('exportSettings');
  const importBtn = document.getElementById('importSettings');
  const fileInput = document.getElementById('importSettingsFile');
  const statusEl  = document.getElementById('settingsTransferStatus');

  const setStatus = (text, kind = '') => {
    if (!statusEl) return;
    statusEl.textContent = text;
    statusEl.className = 'status' + (kind ? ' ' + kind : '');
  };

  // ---------- Экспорт ----------
  exportBtn?.addEventListener('click', async () => {
    try {
      // Забираем всё содержимое storage.local и фильтруем по префиксу
      const all = await storageGet(null); // null → все ключи
      const payload = {};
      for (const [key, value] of Object.entries(all || {})) {
        if (key.startsWith(SETTINGS_PREFIX)) payload[key] = value;
      }

      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url  = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = `oat-settings-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setStatus('Настройки экспортированы', 'ok');
    } catch (e) {
      setStatus('Ошибка экспорта: ' + e.message, 'err');
    }
  });

  // ---------- Импорт ----------
  importBtn?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Ожидался JSON-объект с настройками');
      }

      // Оставляем только ключи с префиксом oat — чужое не пишем
      const toSave = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (key.startsWith(SETTINGS_PREFIX)) toSave[key] = value;
      }

      if (Object.keys(toSave).length === 0) {
        throw new Error('В файле нет настроек OAT (ключи должны начинаться с "oat")');
      }

      await storageSet(toSave);
      setStatus('Настройки импортированы. Обновите страницу чтобы настройки применились.', 'ok');
      setTimeout(() => location.reload(), 400);
    } catch (e) {
      setStatus('Ошибка импорта: ' + e.message, 'err');
    } finally {
      fileInput.value = ''; // сброс, чтобы можно было выбрать тот же файл повторно
    }
  });
}