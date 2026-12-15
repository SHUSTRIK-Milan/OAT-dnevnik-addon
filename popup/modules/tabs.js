// popup/modules/tabs.js — переключение вкладок
export function initTabs() {
  const tabs = [...document.querySelectorAll('.tab')];
  const panels = {
    students: document.getElementById('panel-students'),
    settings: document.getElementById('panel-settings'),
  };

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.toggle('active', t === tab));
      Object.entries(panels).forEach(([key, el]) => {
        if (el) el.classList.toggle('hidden', key !== tab.dataset.tab);
      });
    });
  });
}