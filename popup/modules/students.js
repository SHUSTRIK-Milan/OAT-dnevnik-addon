// popup/modules/students.js — вкладка «Список студентов»
import { setStatus, getActiveTab } from './ui.js';

export function initStudents() {
  const collectBtn = document.getElementById('collect');
  const copyBtn = document.getElementById('copy');
  const out = document.getElementById('out');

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
        },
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
      setTimeout(() => { copyBtn.textContent = 'Копировать'; }, 1500);
    } catch {
      out.select();
      setStatus('Не удалось записать в буфер. Нажмите Ctrl+C.', 'err');
    }
  });
}