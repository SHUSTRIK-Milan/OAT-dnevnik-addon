// content/autoclose.js — автозакрытие комментария
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['autoclose']) return;

  function installAutoClose() {
    if (window.__commentPopupAutoCloseInstalled) return;

    const MODAL_SELECTOR = '#journal_modal';
    const observers = [];
    const handledPopups = new WeakSet();

    const closeIfOpen = () => {
      const popup = document.querySelector('[data-test-id="mark_comment_popup"]');
      if (!popup) return;

      const saveBtn = popup.querySelector('[data-test-id="mark_comment_save_button"]');
      const ta      = popup.querySelector('textarea');
      if (!saveBtn || !ta) return;
      if (handledPopups.has(popup)) return;
      handledPopups.add(popup);

      if (!ta.value.trim()) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLTextAreaElement.prototype, 'value'
        ).set;
        setter.call(ta, '.');
        ta.dispatchEvent(new Event('input',  { bubbles: true }));
        ta.dispatchEvent(new Event('change', { bubbles: true }));
      }

      requestAnimationFrame(() => {
        const b = document.querySelector('[data-test-id="mark_comment_save_button"]');
        if (b && !b.disabled) b.click();
      });
    };

    const startObserving = (modal) => {
      closeIfOpen();
      const o = new MutationObserver(() => closeIfOpen());
      o.observe(modal, { childList: true, subtree: true });
      observers.push(o);
    };

    const modal = document.querySelector(MODAL_SELECTOR);
    if (modal) {
      startObserving(modal);
    } else {
      const boot = new MutationObserver(() => {
        const m = document.querySelector(MODAL_SELECTOR);
        if (m) { boot.disconnect(); startObserving(m); }
      });
      boot.observe(document.documentElement, { childList: true, subtree: true });
      observers.push(boot);
    }

    window.__commentPopupAutoCloseCleanup = () => {
      observers.forEach(o => o.disconnect());
      observers.length = 0;
    };
    window.__commentPopupAutoCloseInstalled = true;
  }

  function uninstallAutoClose() {
    if (window.__commentPopupAutoCloseCleanup) {
      window.__commentPopupAutoCloseCleanup();
      window.__commentPopupAutoCloseCleanup = null;
    }
    window.__commentPopupAutoCloseInstalled = false;
  }

  OAT.register('autoclose', {
    install: installAutoClose,
    uninstall: uninstallAutoClose,
    isInstalled: () => !!window.__commentPopupAutoCloseInstalled,
  });

  window.__oatInstallAutoClose     = installAutoClose;
  window.__oatUninstallAutoClose   = uninstallAutoClose;
  window.__oatIsAutoCloseInstalled = () => !!window.__commentPopupAutoCloseInstalled;
})();