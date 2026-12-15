// content/init.js — инициализация после загрузки всех модулей
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.initialized) return;
  OAT.initialized = true;

  OAT.installStorageListener();

  OAT.loadSettings().then(() => {
    for (const m of OAT.modules) {
      try { m.install?.(); }
      catch (e) { console.error('[OAT init]', m.id, e); }
    }
  });
})();