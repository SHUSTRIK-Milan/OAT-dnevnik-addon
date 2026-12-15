// content/separator.js — перетаскиваемый разделитель между left-view и right-view
(() => {
    const OAT = window.__oat;
    if(!OAT || OAT.loaded['separator']) return;

    const SEP_CLASS = '__oat_separator_draggable';
    const DRAG_CLASS = '__oat_separator_dragging';
    const DRAG_THRESHOLD = 4;

    function injectSeparatorStyles() {
        if(document.getElementById('__oat_sep_style')) return;
        const style = document.createElement('style');
        style.id = '__oat_sep_style';
        style.textContent = `
    .${SEP_CLASS} {
      cursor: col-resize !important;
      user-select: none !important;
      touch-action: none !important;
      flex: 0 0 auto !important;
    }
    .${SEP_CLASS}:hover {
      background: rgba(33,150,243,0.12) !important;
    }
    .${SEP_CLASS}.${DRAG_CLASS} {
      background: rgba(33,150,243,0.22) !important;
    }
    body.__oat_sep_resizing, body.__oat_sep_resizing * {
      cursor: col-resize !important;
      user-select: none !important;
    }

    [data-test-id="move-left"], [data-test-id="move-right"],
    .CUW2P, .AptDH {
        background: rgba(47,128,237,0.2) !important;
        color: #2f80ed !important;
        border: 1px solid #2f80ed !important;
        border-radius: 4px !important;
        box-sizing: border-box !important;

        font-size: 0 !important;
        line-height: 0 !important;
        padding: 2px 4px !important;
        min-width: 0 !important;
        width: auto !important;
        height: auto !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;

        writing-mode: horizontal-tb !important;
        text-orientation: mixed !important;
        -webkit-writing-mode: horizontal-tb !important;
        -ms-writing-mode: lr-tb !important;
    }
    [data-test-id="move-left"]:hover, [data-test-id="move-right"]:hover,
        .CUW2P:hover, .AptDH:hover {
        background: rgba(47,128,237,0.3) !important;
    }
    [data-test-id="move-left"] svg, [data-test-id="move-right"] svg,
        .CUW2P svg, .AptDH svg {
        display: block !important;
        width: 10px !important;
        height: 10px !important;
        flex: 0 0 auto !important;
    }
    [data-test-id="move-left"] svg path, [data-test-id="move-right"] svg path,
        .CUW2P svg path, .AptDH svg path {
        fill: currentColor !important;
    }
  `;
        (document.head || document.documentElement).appendChild(style);
    }

    function findElements() {
        const moveLeft = document.querySelector(
            '[data-test-id*="move-left"], [data-test-id*="moveLeft"], [class*="move-left"], [class*="moveLeft"]'
        );
        const moveRight = document.querySelector(
            '[data-test-id*="move-right"], [data-test-id*="moveRight"], [class*="move-right"], [class*="moveRight"]'
        );
        if(!moveLeft || !moveRight) return null;

        let separator = moveLeft.parentElement;
        while(separator && !separator.contains(moveRight)) separator = separator.parentElement;
        if(!separator) return null;

        const leftView = document.querySelector(
            '[data-test-id="left-view"], .left-view, [class*="left-view"], [data-test-id="leftView"], .leftView, [class*="leftView"]'
        );
        const rightView = document.querySelector(
            '[data-test-id="right-view"], .right-view, [class*="right-view"], [data-test-id="rightView"], .rightView, [class*="rightView"]'
        );
        if(!leftView || !rightView) return null;

        let container = leftView.parentElement;
        while(container && !(container.contains(rightView) && container.contains(separator))) {
            container = container.parentElement;
        }
        if(!container) return null;

        return {moveLeft, moveRight, separator, leftView, rightView, container};
    }

    function isButtonTarget(target, found) {
        if(!target || !target.closest) return false;
        if(target.closest('button, a, input, select, textarea, [role="button"]')) return true;
        if(found) {
            if(found.moveLeft && found.moveLeft.contains(target)) return true;
            if(found.moveRight && found.moveRight.contains(target)) return true;
        }
        return false;
    }

    function installSeparatorDragger() {
        if(window.__oatSeparatorDraggerInstalled) return;
        window.__oatSeparatorDraggerInstalled = true;

        injectSeparatorStyles();

        let startX = 0;
        let startLeftW = 0;
        let dragging = false;
        let isFlex = false;
        let activeEls = null;

        const clearInlineStyles = (els) => {
            if(!els) return;
            els.leftView.style.flex = '';
            els.leftView.style.width = '';
            els.rightView.style.flex = '';
            els.rightView.style.minWidth = '';
            els.container.style.gridTemplateColumns = '';
        };

        const onMouseDown = (e) => {
            if(e.button !== 0) return;

            const found = findElements();
            if(!found) return;
            if(isButtonTarget(e.target, found)) return;

            const contCS = getComputedStyle(found.container);
            if(!/flex|grid/.test(contCS.display)) return;

            isFlex = /flex/.test(contCS.display);
            activeEls = found;

            const leftRect = found.leftView.getBoundingClientRect();
            startX = e.clientX;
            startLeftW = leftRect.width;
            dragging = false;

            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
        };

        const beginDrag = (e) => {
            dragging = true;
            if(isFlex) {
                activeEls.leftView.style.flex = '0 0 auto';
                activeEls.leftView.style.width = startLeftW + 'px';
                activeEls.rightView.style.flex = '1 1 auto';
                activeEls.rightView.style.minWidth = '0';
            }
            activeEls.separator.classList.add(DRAG_CLASS);
            document.body.classList.add('__oat_sep_resizing');
            if(e && e.cancelable) e.preventDefault();
        };

        const onMouseMove = (e) => {
            if(!activeEls) return;

            if(!dragging) {
                if(Math.abs(e.clientX - startX) < DRAG_THRESHOLD) return;
                beginDrag(e);
            }

            const contRect = activeEls.container.getBoundingClientRect();
            const sepW = activeEls.separator.getBoundingClientRect().width;

            const minW = Math.max(120, contRect.width * 0.12);
            const maxW = Math.max(minW, contRect.width - minW - sepW);

            let newLeftW = startLeftW + (e.clientX - startX);
            newLeftW = Math.max(minW, Math.min(maxW, newLeftW));

            if(isFlex) {
                activeEls.leftView.style.width = newLeftW + 'px';
            } else {
                activeEls.container.style.gridTemplateColumns = `${newLeftW}px auto 1fr`;
            }
        };

        const onMouseUp = () => {
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);

            if(activeEls?.separator) activeEls.separator.classList.remove(DRAG_CLASS);
            document.body.classList.remove('__oat_sep_resizing');

            dragging = false;
            // Inline-стили НЕ сбрасываем, чтобы сохранить результат drag.
            // Они будут сброшены при следующем клике по кнопке (clickCapture).
        };

        // Сбрасываем inline-стили при клике по кнопке — чтобы React-обработчик
        // мог применить свои классы (свернуть/развернуть) без конфликта.
        const clickCapture = (e) => {
            const found = findElements();
            if(!found) return;
            if(!found.container.contains(e.target)) return;
            if(!isButtonTarget(e.target, found)) return;

            clearInlineStyles(found);
        };
        document.addEventListener('click', clickCapture, true);

        const bind = () => {
            const found = findElements();
            if(!found) return;
            found.separator.classList.add(SEP_CLASS);
            if(!found.separator.dataset.oatSepBound) {
                found.separator.dataset.oatSepBound = '1';
                found.separator.addEventListener('mousedown', onMouseDown);
            }
        };

        let timer = null;
        const schedule = () => {
            clearTimeout(timer);
            timer = setTimeout(bind, 300);
        };

        const observer = new MutationObserver(schedule);
        observer.observe(document.documentElement, {childList: true, subtree: true});
        schedule();

        window.__oatSeparatorDraggerCleanup = () => {
            observer.disconnect();
            clearTimeout(timer);
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            document.removeEventListener('click', clickCapture, true);
            document.querySelectorAll('.' + SEP_CLASS).forEach(el => {
                el.classList.remove(SEP_CLASS);
                el.classList.remove(DRAG_CLASS);
                el.removeEventListener('mousedown', onMouseDown);
                delete el.dataset.oatSepBound;
            });
            document.body.classList.remove('__oat_sep_resizing');
            const st = document.getElementById('__oat_sep_style');
            if(st) st.remove();
            if(activeEls) clearInlineStyles(activeEls);
            activeEls = null;
        };
    }

    function uninstallSeparatorDragger() {
        if(window.__oatSeparatorDraggerCleanup) {
            window.__oatSeparatorDraggerCleanup();
            window.__oatSeparatorDraggerCleanup = null;
        }
        window.__oatSeparatorDraggerInstalled = false;
    }

    OAT.register('separator', {
        install: installSeparatorDragger,
        uninstall: uninstallSeparatorDragger,
        isInstalled: () => !!window.__oatSeparatorDraggerInstalled,
    });

    window.__oatInstallSeparatorDragger = installSeparatorDragger;
    window.__oatUninstallSeparatorDragger = uninstallSeparatorDragger;
    window.__oatIsSeparatorDraggerInstalled = () => !!window.__oatSeparatorDraggerInstalled;
})();