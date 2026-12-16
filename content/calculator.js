// content/calculator.js — заменяет виджет «Чаты Сферум» на компактный «Калькулятор часов».
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['calculator']) return;

  const ROOT_ID = '__oat_calc_root';
  const STYLE_ID = '__oat_calc_style';

  let rootEl = null;
  let displayEl = null;
  let exprEl = null;
  let stepsWrapEl = null;
  let stepsListEl = null;
  let isOpen = false;

  let display = '0';
  let acc = null;
  let pendingOp = null;
  let freshEntry = true;
  let justEvaluated = false;
  let hasError = false;
  let lastExpr = '';
  const steps = [];

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #sferum_chat_widget { display: none !important; }
      #${ROOT_ID} {
        position: fixed;
        right: 12px;
        bottom: 0;
        z-index: 10040;
        width: 250px;
        font: 13px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif;
        color: #1f2328;
      }
      #${ROOT_ID} .__oat_calc_header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        height: 44px;
        padding: 0 14px;
        border: none;
        border-radius: 10px 10px 0 0;
        background: linear-gradient(135deg, #2F80ED 0%, #1976D2 100%);
        color: #fff;
        font: 600 15px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
        box-shadow: 0 -2px 12px rgba(0,0,0,.18);
        box-sizing: border-box;
      }
      #${ROOT_ID} .__oat_calc_header:hover { filter: brightness(1.04); }
      #${ROOT_ID} .__oat_calc_chevron {
        display: inline-block;
        transition: transform .15s ease;
        font-size: 12px;
      }
      #${ROOT_ID}.is-open .__oat_calc_header { border-radius: 0; }
      #${ROOT_ID}.is-open .__oat_calc_chevron { transform: rotate(180deg); }
      #${ROOT_ID} .__oat_calc_panel {
        display: none;
        background: #fff;
        border: 1px solid #90b8e8;
        border-bottom: none;
        border-radius: 10px 10px 0 0;
        padding: 10px;
        box-shadow: 0 -6px 24px rgba(0,0,0,.18);
        box-sizing: border-box;
      }
      #${ROOT_ID}.is-open .__oat_calc_panel { display: block; }
      #${ROOT_ID} .__oat_calc_steps_wrap {
        display: none;
        position: relative;
        margin-bottom: 6px;
      }
      #${ROOT_ID} .__oat_calc_steps_list {
        max-height: 64px;
        overflow-y: auto;
        padding: 4px 22px 4px 8px;
        background: #f6f8fa;
        border: 1px solid #e1e4e8;
        border-radius: 6px;
        font: 500 12px/1.5 ui-monospace, Consolas, monospace;
        color: #57606a;
        text-align: right;
        box-sizing: border-box;
        scrollbar-width: thin;
      }
      #${ROOT_ID} .__oat_calc_step {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${ROOT_ID} .__oat_calc_steps_clear {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 18px;
        height: 18px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: #9ca7b5;
        font: 700 14px/1 system-ui, sans-serif;
        cursor: pointer;
      }
      #${ROOT_ID} .__oat_calc_steps_clear:hover {
        color: #cf222e;
        background: #fff5f5;
      }
      #${ROOT_ID} .__oat_calc_expr {
        min-height: 17px;
        padding: 0 4px;
        margin-bottom: 2px;
        font: 500 12px/1.4 ui-monospace, Consolas, monospace;
        color: #57606a;
        text-align: right;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        box-sizing: border-box;
      }
      #${ROOT_ID} .__oat_calc_display {
        height: 40px;
        line-height: 40px;
        padding: 0 10px;
        margin-bottom: 8px;
        border: 1px solid #d0d7de;
        border-radius: 6px;
        background: #f6f8fa;
        font: 600 20px/40px ui-monospace, Consolas, monospace;
        text-align: right;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        box-sizing: border-box;
      }
      #${ROOT_ID} .__oat_calc_keys {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
      }
      #${ROOT_ID} .__oat_calc_keys button {
        height: 36px;
        padding: 0;
        border: 1px solid #d0d7de;
        border-radius: 6px;
        background: #f6f8fa;
        color: #1f2328;
        font: 600 15px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
        user-select: none;
      }
      #${ROOT_ID} .__oat_calc_keys button:hover { background: #eaeef2; }
      #${ROOT_ID} .__oat_calc_keys button:active { transform: translateY(1px); }
      #${ROOT_ID} .__oat_calc_keys button.__oat_calc_op {
        background: #e3f0ff;
        color: #0d47a1;
        border-color: #90b8e8;
      }
      #${ROOT_ID} .__oat_calc_keys button.__oat_calc_op:hover { background: #d3e6ff; }
      #${ROOT_ID} .__oat_calc_keys button.__oat_calc_eq {
        background: #2F80ED;
        color: #fff;
        border-color: #2F80ED;
      }
      #${ROOT_ID} .__oat_calc_keys button.__oat_calc_eq:hover { background: #1976D2; }
      #${ROOT_ID} .__oat_calc_span2 { grid-column: span 2; }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  // ---------- Логика калькулятора ----------
  function parseDisplay(s) {
    return Number(String(s).replace(',', '.'));
  }

  function formatNumber(n) {
    if (!Number.isFinite(n)) return 'Ошибка';
    const rounded = Math.round(n * 1e10) / 1e10;
    let str = String(rounded);
    if (str.includes('e')) str = rounded.toFixed(10).replace(/\.?0+$/, '');
    return str.replace('.', ',');
  }

  function opSymbol(op) {
    return { '+': '+', '-': '−', '*': '×', '/': '÷' }[op] || op;
  }

  function getExpression() {
    if (hasError) return lastExpr ? `${lastExpr} =` : '';
    if (pendingOp !== null) {
      const left = formatNumber(acc == null ? 0 : acc);
      return freshEntry
        ? `${left} ${opSymbol(pendingOp)}`
        : `${left} ${opSymbol(pendingOp)} ${display}`;
    }
    if (justEvaluated && lastExpr) return `${lastExpr} =`;
    if (freshEntry && display === '0') return '';
    return display;
  }

  function addStep(text) {
    steps.push(text);
    if (steps.length > 50) steps.shift();
  }

  function renderSteps() {
    if (!stepsWrapEl || !stepsListEl) return;
    stepsListEl.innerHTML = '';
    for (const s of steps) {
      const line = document.createElement('div');
      line.className = '__oat_calc_step';
      line.textContent = s;
      stepsListEl.appendChild(line);
    }
    stepsWrapEl.style.display = steps.length ? 'block' : 'none';
    if (steps.length) stepsListEl.scrollTop = stepsListEl.scrollHeight;
  }

  function clearSteps() {
    steps.length = 0;
    renderSteps();
  }

  function render() {
    if (displayEl) displayEl.textContent = display;
    if (exprEl) exprEl.textContent = getExpression();
    renderSteps();
  }

  function resetAll() {
    display = '0';
    acc = null;
    pendingOp = null;
    freshEntry = true;
    justEvaluated = false;
    hasError = false;
    lastExpr = '';
    render();
  }

  function applyOp(a, b, op) {
    if (op === '+') return a + b;
    if (op === '-') return a - b;
    if (op === '*') return a * b;
    if (op === '/') return b === 0 ? NaN : a / b;
    return b;
  }

  function setError(expr) {
    if (expr) lastExpr = expr;
    display = 'Ошибка';
    hasError = true;
    acc = null;
    pendingOp = null;
    freshEntry = true;
    justEvaluated = true;
    render();
  }

  function inputDigit(ch) {
    if (hasError) resetAll();
    if (freshEntry || justEvaluated) {
      display = ch === ',' ? '0,' : ch;
      freshEntry = false;
      justEvaluated = false;
      lastExpr = '';
    } else {
      if (ch === ',' && display.includes(',')) return;
      if (display === '0' && ch !== ',') display = ch;
      else display += ch;
    }
    render();
  }

  function inputOp(op) {
    if (hasError) return;
    if (pendingOp !== null && !freshEntry) {
      const left = formatNumber(acc);
      const right = display;
      const val = applyOp(acc, parseDisplay(display), pendingOp);
      if (!Number.isFinite(val)) {
        setError(`${left} ${opSymbol(pendingOp)} ${right}`);
        return;
      }
      const resText = formatNumber(val);
      addStep(`${left} ${opSymbol(pendingOp)} ${right} = ${resText}`);
      acc = val;
      display = resText;
    } else {
      acc = parseDisplay(display);
    }
    pendingOp = op;
    freshEntry = true;
    justEvaluated = false;
    lastExpr = '';
    render();
  }

  function equals() {
    if (hasError) return;
    if (pendingOp === null) {
      freshEntry = true;
      justEvaluated = true;
      return;
    }
    const left = formatNumber(acc);
    const right = display;
    const expr = `${left} ${opSymbol(pendingOp)} ${right}`;
    const val = applyOp(acc, parseDisplay(display), pendingOp);
    if (!Number.isFinite(val)) {
      setError(expr);
      return;
    }
    const resText = formatNumber(val);
    addStep(`${expr} = ${resText}`);
    lastExpr = expr;
    display = resText;
    acc = null;
    pendingOp = null;
    freshEntry = true;
    justEvaluated = true;
    render();
  }

  function percent() {
    if (hasError) return;
    display = formatNumber(parseDisplay(display) / 100);
    freshEntry = true;
    justEvaluated = false;
    lastExpr = '';
    render();
  }

  function backspace() {
    if (hasError) { resetAll(); return; }
    if (freshEntry || justEvaluated) return;
    display = display.slice(0, -1);
    if (!display || display === '-') display = '0';
    render();
  }

  function press(key) {
    if (/^[0-9]$/.test(key)) { inputDigit(key); return; }
    if (key === ',' || key === '.') { inputDigit(','); return; }
    if (key === '+' || key === '-' || key === '*' || key === '/') { inputOp(key); return; }
    if (key === '=') { equals(); return; }
    if (key === '%') { percent(); return; }
    if (key === 'C') { resetAll(); return; }
    if (key === 'back') { backspace(); return; }
  }

  // ---------- Виджет ----------
  function buildWidget() {
    const root = document.createElement('div');
    root.id = ROOT_ID;

    const panel = document.createElement('div');
    panel.className = '__oat_calc_panel';

    const stepsWrap = document.createElement('div');
    stepsWrap.className = '__oat_calc_steps_wrap';
    const stepsList = document.createElement('div');
    stepsList.className = '__oat_calc_steps_list';
    const stepsClear = document.createElement('button');
    stepsClear.type = 'button';
    stepsClear.className = '__oat_calc_steps_clear';
    stepsClear.textContent = '×';
    stepsClear.title = 'Очистить шаги';
    stepsClear.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      clearSteps();
    });
    stepsWrap.append(stepsList, stepsClear);
    panel.appendChild(stepsWrap);

    const expr = document.createElement('div');
    expr.className = '__oat_calc_expr';
    panel.appendChild(expr);

    const disp = document.createElement('div');
    disp.className = '__oat_calc_display';
    panel.appendChild(disp);

    const keys = document.createElement('div');
    keys.className = '__oat_calc_keys';

    const layout = [
      { label: 'C', key: 'C' },
      { label: '⌫', key: 'back' },
      { label: '%', key: '%', op: true },
      { label: '÷', key: '/', op: true },
      { label: '7', key: '7' },
      { label: '8', key: '8' },
      { label: '9', key: '9' },
      { label: '×', key: '*', op: true },
      { label: '4', key: '4' },
      { label: '5', key: '5' },
      { label: '6', key: '6' },
      { label: '−', key: '-', op: true },
      { label: '1', key: '1' },
      { label: '2', key: '2' },
      { label: '3', key: '3' },
      { label: '+', key: '+', op: true },
      { label: '0', key: '0', span2: true },
      { label: ',', key: ',' },
      { label: '=', key: '=', eq: true },
    ];

    for (const b of layout) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = b.label;
      if (b.op) btn.className = '__oat_calc_op';
      if (b.eq) btn.className = '__oat_calc_eq';
      if (b.span2) btn.classList.add('__oat_calc_span2');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        press(b.key);
      });
      keys.appendChild(btn);
    }
    panel.appendChild(keys);

    const header = document.createElement('button');
    header.type = 'button';
    header.className = '__oat_calc_header';
    const title = document.createElement('span');
    title.textContent = 'Калькулятор часов';
    const chev = document.createElement('span');
    chev.className = '__oat_calc_chevron';
    chev.textContent = '▾';
    header.append(title, chev);
    header.title = 'Открыть/закрыть калькулятор часов';
    header.setAttribute('aria-expanded', 'false');
    header.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(!isOpen);
    });

    root.appendChild(panel);
    root.appendChild(header);
    root.addEventListener('click', (e) => e.stopPropagation());

    return { root, disp, expr, stepsWrap, stepsList };
  }

  function setOpen(open) {
    isOpen = !!open;
    if (!rootEl) return;
    rootEl.classList.toggle('is-open', isOpen);
    const header = rootEl.querySelector('.__oat_calc_header');
    if (header) header.setAttribute('aria-expanded', String(isOpen));
  }

  function onKeyDown(e) {
    if (!isOpen) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const k = e.key;
    if (/^[0-9]$/.test(k)) { e.preventDefault(); press(k); return; }
    if (k === '.' || k === ',') { e.preventDefault(); press(','); return; }
    if (k === '+' || k === '-' || k === '*' || k === '/') { e.preventDefault(); press(k); return; }
    if (k === 'Enter' || k === '=') { e.preventDefault(); press('='); return; }
    if (k === '%') { e.preventDefault(); press('%'); return; }
    if (k === 'Backspace') { e.preventDefault(); press('back'); return; }
    if (k === 'Escape') { setOpen(false); return; }
    if (k === 'c' || k === 'C' || k === 'Delete') { e.preventDefault(); press('C'); }
  }

  // ---------- Установка / удаление ----------
  function installCalculator() {
    if (window.__oatCalcInstalled) return;
    window.__oatCalcInstalled = true;

    injectStyles();

    const existing = document.getElementById(ROOT_ID);
    if (existing) existing.remove();

    const { root, disp, expr, stepsWrap, stepsList } = buildWidget();
    rootEl = root;
    displayEl = disp;
    exprEl = expr;
    stepsWrapEl = stepsWrap;
    stepsListEl = stepsList;
    document.body.appendChild(rootEl);
    render();

    document.addEventListener('keydown', onKeyDown, true);

    window.__oatCalcCleanup = () => {
      document.removeEventListener('keydown', onKeyDown, true);
      if (rootEl) {
        rootEl.remove();
        rootEl = null;
      }
      displayEl = null;
      exprEl = null;
      stepsWrapEl = null;
      stepsListEl = null;
      isOpen = false;
      const st = document.getElementById(STYLE_ID);
      if (st) st.remove();
    };
  }

  function uninstallCalculator() {
    if (window.__oatCalcCleanup) {
      window.__oatCalcCleanup();
      window.__oatCalcCleanup = null;
    }
    window.__oatCalcInstalled = false;
  }

  OAT.register('calculator', {
    install: installCalculator,
    uninstall: uninstallCalculator,
    isInstalled: () => !!window.__oatCalcInstalled,
  });

  window.__oatInstallCalculator = installCalculator;
  window.__oatUninstallCalculator = uninstallCalculator;
  window.__oatIsCalculatorInstalled = () => !!window.__oatCalcInstalled;
})();
