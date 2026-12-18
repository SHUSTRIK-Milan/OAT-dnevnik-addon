// content/hours.js — компактная пилюля часов + absolute-попап с подробностями
(() => {
  const OAT = window.__oat;
  if(!OAT || OAT.loaded['hours']) return;

  const BTN_CLASS = '__oat_hours_block';
  const WRAP_CLASS = '__oat_hours_wrapper';
  const POPOVER_CLASS = '__oat_hours_popover';
  const POPOVER_ID = '__oat_hours_popover';

  const TYPE_PALETTE = [
    '#2F80ED', '#00BFA5', '#7C4DFF', '#FF6D00',
    '#00C853', '#E91E63', '#0091EA', '#AA00FF',
  ];

  let lastHoursKey = '';
  let isOpen = false;
  let popoverEl = null;
  let btnEl = null;

  let toastEl = null;
  let toastTimer = null;
  let hoursPlan = {};
  let hoursPlanSaveTimer = null;

  // Фильтр по преподавателю в таблице замечаний: null — все, Set — выбранные.
  let teacherFilter = null;
  let filterCloseHandler = null;
  let lastFilterContext = '';

  // Фильтр подгруппы для подсчёта часов: '' — все, иначе "1пг" / "2пг".
  let subgroupFilter = '';

  // Перетаскивание попапа: последняя позиция и текущее состояние drag.
  let draggedPos = null;
  let dragState = null;

  function showToast(text, kind) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = '__oat_toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.className = '__oat_toast' + (kind ? ' ' + kind : '');
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.style.display = 'none';
    }, 3000);
  }

  // ---------- Стили ----------
  function injectHoursStyles() {
    if(document.getElementById('__oat_hours_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_hours_style';
    style.textContent = `
      /* Скрываем рекламный блок под хедером */
      .asyncJournalDayWeekBanner,
      .asyncJournalSubjectBanner,
      [data-test-id="journal-header"] > div > div:has(.asyncJournalDayWeekBanner),
      [data-test-id="journal-header"] > div > div:has(.asyncJournalSubjectBanner),
      .UZsOm ~ .rVtWe,
      .UZsOm ~ .rVtWe .t4aup {
        display: none !important;
      }

      /* Обёртка (containing block для поповера) */
      .${WRAP_CLASS} {
        position: relative;
        display: inline-block;
        vertical-align: middle;
        margin-left: 12px;
      }

      /* Пилюля часов: кнопка открытия + встроенный выбор подгруппы */
      .${BTN_CLASS} {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 7px 4px 10px;
        border-radius: 10px;
        background: linear-gradient(135deg, #e3f0ff 0%, #cfe2ff 100%);
        border: 1px solid #90b8e8;
        font: 700 14px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
        color: #0d47a1;
        white-space: nowrap;
        box-shadow: 0 1px 3px rgba(33,150,243,.15);
        transition: box-shadow .15s, transform .15s;
      }
      .${BTN_CLASS}:hover {
        box-shadow: 0 3px 8px rgba(33,150,243,.25);
      }
      .${BTN_CLASS}:active {
        transform: translateY(1px);
      }
      .${BTN_CLASS} .__oat_hours_open {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        margin: 0;
        padding: 3px 2px;
        border: none;
        border-radius: 6px;
        background: transparent;
        font: inherit;
        color: inherit;
        cursor: pointer;
        white-space: nowrap;
      }
      .${BTN_CLASS} .__oat_hours_open:focus-visible {
        outline: 2px solid #1976d2;
        outline-offset: 1px;
      }
      .${BTN_CLASS} .__oat_hours_sg_select {
        height: 24px;
        max-width: 78px;
        padding: 0 3px;
        border: 1px solid #90b8e8;
        border-radius: 6px;
        background: #fff;
        color: #0d47a1;
        font: 700 12px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
      }
      .${BTN_CLASS} .__oat_hours_sg_select:focus-visible {
        outline: 2px solid #1976d2;
        outline-offset: 1px;
      }
      .${BTN_CLASS} .__oat_hours_badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: rgba(255,152,0,0.25);
        border: 1px solid rgba(255,152,0,0.7);
        color: #e65100;
        font-size: 12px;
        font-weight: 800;
        line-height: 1;
      }

      /* Поповер */
      .${POPOVER_CLASS} {
        position: absolute;
        top: calc(100% + 8px);
        right: 0;        /* было: left: 0; */
        z-index: 100;
        min-width: 320px;
        width: 460px;
        max-width: calc(100vw - 24px);
        background: #fff;
        border: 1px solid #d0d7de;
        border-radius: 12px;
        box-shadow: 0 12px 32px rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.08);
        padding: 16px;
        font: 14px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
        color: #1f2328;
        box-sizing: border-box;
      }
      .${POPOVER_CLASS}.is-dragging {
        box-shadow: 0 18px 44px rgba(0,0,0,.24), 0 4px 10px rgba(0,0,0,.10);
      }
      .${POPOVER_CLASS} .__oat_popover_drag {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: -16px -16px 12px;
        padding: 7px 12px;
        border-radius: 11px 11px 0 0;
        border-bottom: 1px solid #e1e6ec;
        background: #f6f8fa;
        font-size: 12px;
        font-weight: 700;
        color: #57606a;
        cursor: grab;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
      }
      .${POPOVER_CLASS} .__oat_popover_drag:active {
        cursor: grabbing;
      }
      .${POPOVER_CLASS} .__oat_popover_drag_grip {
        font-size: 14px;
        line-height: 1;
        letter-spacing: -1px;
        color: #8c959f;
      }
      .${POPOVER_CLASS} .__oat_popover_drag_hint {
        margin-left: auto;
        font-weight: 400;
        font-size: 10px;
        color: #8c959f;
      }
      .${POPOVER_CLASS} .__oat_popover_drag_reset {
        flex: 0 0 auto;
        padding: 1px 5px;
        border: 1px solid #c7d0da;
        border-radius: 4px;
        background: #fff;
        color: #57606a;
        font: 11px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
      }
      .${POPOVER_CLASS} .__oat_popover_drag_reset:hover {
        background: #eef3f8;
      }
      .${POPOVER_CLASS} .__oat_period_row {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 13px;
        color: #57606a;
        margin-bottom: 12px;
      }
      .${POPOVER_CLASS} input[type=date] {
        padding: 3px 6px;
        border: 1px solid #c7d0da;
        border-radius: 5px;
        font-size: 13px;
        font-family: inherit;
        color: #1f2328;
        background: #fff;
        width: auto;
      }
      .${POPOVER_CLASS} .__oat_clear_btn {
        padding: 2px 7px;
        border: 1px solid #c7d0da;
        background: #fff;
        border-radius: 5px;
        font-size: 13px;
        cursor: pointer;
        color: #cf222e;
        line-height: 1;
        font-family: inherit;
      }
      .${POPOVER_CLASS} .__oat_total_card {
        display: flex;
        align-items: baseline;
        gap: 8px;
        padding: 10px 14px;
        border-radius: 10px;
        background: linear-gradient(135deg, #2F80ED 0%, #1976D2 100%);
        color: #fff;
        margin-bottom: 12px;
        box-shadow: 0 2px 8px rgba(33,150,243,.25);
      }
      .${POPOVER_CLASS} .__oat_total_label {
        font-size: 13px;
        opacity: .85;
      }
      .${POPOVER_CLASS} .__oat_total_value {
        font-size: 26px;
        font-weight: 800;
        line-height: 1;
      }
      .${POPOVER_CLASS} .__oat_types_section {
        margin-bottom: 12px;
      }
      .${POPOVER_CLASS} .__oat_types {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-bottom: 0;
      }
      .${POPOVER_CLASS} .__oat_type_row {
        padding: 4px 8px;
        border-radius: 6px;
        background: #f6f8fa;
        font-size: 13px;
      }
      .${POPOVER_CLASS} .__oat_type_line {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 34px 14px 52px 12px 40px;
        align-items: center;
        column-gap: 4px;
      }
      .${POPOVER_CLASS} .__oat_type_remaining {
        display: block;
        width: 100%;
        margin-top: 2px;
        font-size: 11px;
        color: #57606a;
        white-space: nowrap;
        text-align: right;
      }
      .${POPOVER_CLASS} .__oat_type_from,
      .${POPOVER_CLASS} .__oat_type_unit {
        font-size: 12px;
        color: #57606a;
      }
      .${POPOVER_CLASS} .__oat_type_plan_input {
        width: 100%;
        padding: 1px 4px;
        border: 1px solid #c7d0da;
        border-radius: 4px;
        font: inherit;
        font-size: 13px;
        text-align: right;
        color: #1f2328;
        background: #fff;
        box-sizing: border-box;
      }
      .${POPOVER_CLASS} .__oat_type_plan_input:focus {
        outline: 2px solid #2F80ED;
        outline-offset: -1px;
      }
      .${POPOVER_CLASS} .__oat_type_pct {
        font-size: 12px;
        font-weight: 700;
        text-align: center;
        color: #0d47a1;
        background: #e3f0ff;
        border: 1px solid #90b8e8;
        border-radius: 4px;
        padding: 1px 0;
        line-height: 1.3;
        white-space: nowrap;
      }
      .${POPOVER_CLASS} .__oat_type_pct.is-done {
        color: #1a7f37;
        background: rgba(76,175,80,0.15);
        border-color: rgba(76,175,80,0.45);
      }
      .${POPOVER_CLASS} .__oat_type_progress {
        display: none;
        height: 3px;
        margin-top: 3px;
        border-radius: 2px;
        background: #e3e8ee;
        overflow: hidden;
      }
      .${POPOVER_CLASS} .__oat_type_progress_fill {
        height: 100%;
        width: 0;
        border-radius: 2px;
        background: #2F80ED;
        transition: width .15s ease;
      }
      .${POPOVER_CLASS} .__oat_type_progress_fill.is-done {
        background: #2e7d32;
      }
      .${POPOVER_CLASS} .__oat_type_name {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        font-weight: 600;
        color: #1f2328;
      }
      .${POPOVER_CLASS} .__oat_type_name > span:last-child {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .${POPOVER_CLASS} .__oat_type_dot {
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        flex: 0 0 auto;
      }
      .${POPOVER_CLASS} .__oat_type_hours {
        font-weight: 700;
        color: #0d47a1;
        text-align: right;
        white-space: nowrap;
      }
      .${POPOVER_CLASS} .__oat_skipped_card {
        padding: 10px 12px;
        border-radius: 8px;
        background: rgba(255,152,0,0.12);
        border-left: 3px solid #FF9800;
      }
      .${POPOVER_CLASS} .__oat_skipped_title {
        font-size: 11px;
        font-weight: 800;
        color: #e65100;
        text-transform: uppercase;
        letter-spacing: .4px;
        margin-bottom: 6px;
      }
      .${POPOVER_CLASS} .__oat_skipped_item + .__oat_skipped_item {
        margin-top: 6px;
        padding-top: 6px;
        border-top: 1px dashed rgba(255,152,0,0.3);
      }
      .${POPOVER_CLASS} .__oat_skipped_row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        font-size: 13px;
        color: #1f2328;
        padding: 2px 0;
      }
      .${POPOVER_CLASS} .__oat_skipped_val {
        font-weight: 700;
        color: #e65100;
      }

      /* Тоггл «Даты (N)» */
      .${POPOVER_CLASS} .__oat_skipped_toggle {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        margin-top: 4px;
        padding: 2px 6px;
        background: transparent;
        border: none;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        color: #8c5a00;
        cursor: pointer;
        font-family: inherit;
        line-height: 1.4;
      }
      .${POPOVER_CLASS} .__oat_skipped_toggle:hover {
        color: #e65100;
        background: rgba(255,152,0,0.12);
      }
      .${POPOVER_CLASS} .__oat_skipped_arrow {
        display: inline-block;
        font-size: 10px;
        line-height: 1;
      }

      /* Раскрытый список дат (скроллится по высоте) */
      .${POPOVER_CLASS} .__oat_skipped_dates {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 6px;
        padding: 6px;
        background: rgba(255,255,255,0.7);
        border: 1px solid rgba(255,152,0,0.3);
        border-radius: 6px;
        max-height: 120px;
        overflow-y: auto;
        scrollbar-width: thin;
      }
      .${POPOVER_CLASS} .__oat_skipped_dates::-webkit-scrollbar {
        width: 6px;
      }
      .${POPOVER_CLASS} .__oat_skipped_dates::-webkit-scrollbar-thumb {
        background: rgba(255,152,0,0.5);
        border-radius: 3px;
      }
      .${POPOVER_CLASS} .__oat_skipped_dates::-webkit-scrollbar-track {
        background: transparent;
      }
      .${POPOVER_CLASS} .__oat_skipped_date_chip {
        display: inline-block;
        padding: 1px 6px;
        background: rgba(255,152,0,0.25);
        border: 1px solid rgba(255,152,0,0.5);
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        color: #8c5a00;
        line-height: 1.4;
        white-space: nowrap;
      }

      /* Блок «Замечания» */
      .${POPOVER_CLASS} .__oat_remarks_card {
        position: relative;
        padding: 10px 12px;
        border-radius: 8px;
        background: rgba(255, 193, 7, 0.10);
        border: 1.5px solid rgba(255, 193, 7, 0.85);
        margin-top: 12px;
      }
      .${POPOVER_CLASS} .__oat_remarks_title {
        font-size: 11px;
        font-weight: 800;
        color: #8a5a00;
        text-transform: uppercase;
        letter-spacing: .4px;
        margin-bottom: 4px;
      }
      .${POPOVER_CLASS} .__oat_remarks_summary {
        font-size: 13px;
        color: #1f2328;
        margin-bottom: 8px;
      }
      .${POPOVER_CLASS} .__oat_remarks_btns {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .${POPOVER_CLASS} .__oat_remarks_btns button {
        padding: 6px 10px;
        border: 1px solid #2F80ED;
        border-radius: 6px;
        background: #fff;
        color: #0d47a1;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        font-family: inherit;
        line-height: 1.3;
      }
      .${POPOVER_CLASS} .__oat_remarks_btns button:hover {
        background: #e3f0ff;
      }
      .${POPOVER_CLASS} .__oat_remarks_btns button:disabled {
        opacity: .6;
        cursor: default;
      }
      .${POPOVER_CLASS} .__oat_remarks_btns button.__oat_fill_hours_btn {
        background: #2F80ED;
        color: #fff;
      }
      .${POPOVER_CLASS} .__oat_remarks_btns button.__oat_fill_hours_btn:hover {
        background: #1976d2;
      }
      .${POPOVER_CLASS} .__oat_remarks_preview {
        margin-top: 8px;
        max-height: 140px;
        overflow-y: auto;
        overflow-x: hidden;
        border: 1px solid #c7d0da;
        border-radius: 6px;
        background: #fff;
      }
      .${POPOVER_CLASS} .__oat_remarks_table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        font-size: 10px;
        line-height: 1.3;
      }
      .${POPOVER_CLASS} .__oat_remarks_table th,
      .${POPOVER_CLASS} .__oat_remarks_table td {
        padding: 3px 4px;
        border-bottom: 1px solid #d8e2ee;
        text-align: left;
        vertical-align: top;
        word-break: break-word;
        overflow-wrap: anywhere;
      }
      .${POPOVER_CLASS} .__oat_remarks_table th {
        font-weight: 700;
        color: #8a5a00;
        background: #fff3cd;
        position: sticky;
        top: 0;
      }
      .${POPOVER_CLASS} .__oat_remarks_table tr:last-child td {
        border-bottom: none;
      }
      .${POPOVER_CLASS} .__oat_remarks_status {
        margin-top: 6px;
        font-size: 11px;
        color: #57606a;
      }
      .${POPOVER_CLASS} .__oat_remarks_status.ok { color: #1a7f37; }
      .${POPOVER_CLASS} .__oat_remarks_table tbody tr {
        cursor: pointer;
      }
      .${POPOVER_CLASS} .__oat_remarks_table tbody tr:hover td {
        background: #f0f7ff;
      }
      .${POPOVER_CLASS} .__oat_remarks_hdr_opt {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 11px;
        color: #57606a;
        cursor: pointer;
        user-select: none;
      }
      .${POPOVER_CLASS} .__oat_remarks_hdr_opt input {
        margin: 0;
        cursor: pointer;
      }

      /* Фильтр по преподавателю (как в Excel) */
      .${POPOVER_CLASS} .__oat_remarks_th_filter {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 3px;
      }
      .${POPOVER_CLASS} .__oat_remarks_filter_btn {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 16px;
        height: 16px;
        padding: 0 3px;
        border: 1px solid #d9b64a;
        border-radius: 3px;
        background: #fff8e1;
        color: #8a5a00;
        font: 10px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
      }
      .${POPOVER_CLASS} .__oat_remarks_filter_btn:hover {
        background: #ffecb3;
      }
      .${POPOVER_CLASS} .__oat_remarks_filter_btn.is-active {
        background: #2F80ED;
        border-color: #2F80ED;
        color: #fff;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter {
        position: absolute;
        z-index: 20;
        width: 200px;
        max-width: calc(100% - 16px);
        display: none;
        flex-direction: column;
        background: #fff;
        border: 1px solid #c7d0da;
        border-radius: 6px;
        box-shadow: 0 6px 18px rgba(0,0,0,.18);
        overflow: hidden;
        box-sizing: border-box;
        text-transform: none;
        letter-spacing: normal;
        font-weight: 400;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter.is-open {
        display: flex;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter_head {
        padding: 5px 8px;
        border-bottom: 1px solid #e1e6ec;
        background: #f6f8fa;
        font-size: 11px;
        font-weight: 700;
        color: #57606a;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter_all,
      .${POPOVER_CLASS} .__oat_teacher_filter_item {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 8px;
        font-size: 11px;
        color: #1f2328;
        cursor: pointer;
        user-select: none;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter_all {
        border-bottom: 1px solid #e1e6ec;
        font-weight: 600;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter_list {
        overflow-y: auto;
        padding: 3px 0;
        max-height: 150px;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter_item {
        padding: 4px 8px;
        white-space: nowrap;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter_item:hover {
        background: #f0f7ff;
      }
      .${POPOVER_CLASS} .__oat_teacher_filter input {
        margin: 0;
        cursor: pointer;
      }
      .${POPOVER_CLASS} .__oat_remarks_empty_row td {
        text-align: center;
        color: #57606a;
        padding: 8px 4px;
        cursor: default;
      }

      /* Тост */
      .__oat_toast {
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 10050;
        display: none;
        max-width: 340px;
        padding: 10px 14px;
        border-radius: 8px;
        background: #1f2328;
        color: #fff;
        font: 600 13px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
        box-shadow: 0 8px 24px rgba(0,0,0,.25);
        box-sizing: border-box;
      }
      .__oat_toast.ok { background: #1a7f37; }
      .__oat_toast.err { background: #cf222e; }

      tr[data-test-id^="lesson_planning_row_"].__oat_cancelled_row,
      tr[data-test-id^="lesson_planning_row_"].__oat_cancelled_row > td {
        background: rgba(220, 38, 38, 0.08) !important;
      }

      /* Подсветка-«мигание» строки замечания */
      @keyframes __oat_row_flash_kf {
        0%   { background-color: rgba(255, 235, 59, 0); }
        15%  { background-color: rgba(255, 235, 59, 0.9); }
        40%  { background-color: rgba(255, 235, 59, 0.9); }
        55%  { background-color: rgba(255, 235, 59, 0.1); }
        70%  { background-color: rgba(255, 235, 59, 0.9); }
        100% { background-color: rgba(255, 235, 59, 0); }
      }
      tr[data-test-id^="lesson_planning_row_"].__oat_row_flash,
      tr[data-test-id^="lesson_planning_row_"].__oat_row_flash > td {
        animation: __oat_row_flash_kf 1.3s ease-in-out;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function applyHeaderMargin() {
    const bc = document.querySelector('[data-test-id="breadcrumbs"]');
    const el = bc ? bc.parentElement : document.querySelector('.UZsOm');
    if(!el) return;
    if(el.style.marginBottom === '-15px') el.style.marginBottom = '';
    if(el.style.position === 'relative') el.style.position = '';
    if(el.style.zIndex === '20') el.style.zIndex = '';
  }

  // ---------- Данные ----------
  function getHoursData() {
    return OAT.journal.computeHoursFromJournalTable({ subgroup: subgroupFilter });
  }

  function normSubgroupValue(v) {
    return String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase();
  }

  function formatSubgroupLabel(sg) {
    const text = String(sg == null ? '' : sg).trim();
    if(!text) return 'Все';
    const m = text.match(/(\d+)\s*пг/i);
    return m ? `${m[1]} пг` : text;
  }

  function getSubgroupOptions() {
    if(!OAT.journal || typeof OAT.journal.getAvailableSubgroups !== 'function') return [];
    try { return OAT.journal.getAvailableSubgroups() || []; } catch { return []; }
  }

  // ---------- План часов по типам (по предмету + курсу из первой цифры группы) ----------
  function getHeaderKey() {
    const info = (OAT.remarks && OAT.remarks.getHeaderInfo)
      ? OAT.remarks.getHeaderInfo()
      : { group: '', subject: '' };
    const subject = (info.subject || '').trim();
    const group = (info.group || '').trim();
    const m = (info.group || '').match(/\d/);
    const course = m ? m[0] : '';
    return { subject, course, group };
  }

  function getPlanMap() {
    const { subject, course } = getHeaderKey();
    if (!subject) return {};
    const bySubject = hoursPlan[subject];
    if (!bySubject || typeof bySubject !== 'object') return {};
    const byCourse = bySubject[course];
    return (byCourse && typeof byCourse === 'object') ? byCourse : {};
  }

  function setPlanHours(type, value) {
    const { subject, course } = getHeaderKey();
    if (!subject || !type) return;
    if (!hoursPlan[subject] || typeof hoursPlan[subject] !== 'object') hoursPlan[subject] = {};
    if (!hoursPlan[subject][course] || typeof hoursPlan[subject][course] !== 'object') {
      hoursPlan[subject][course] = {};
    }
    const map = hoursPlan[subject][course];
    if (value == null) delete map[type];
    else map[type] = value;
  }

  function saveHoursPlan(immediate) {
    clearTimeout(hoursPlanSaveTimer);
    const doSave = () => {
      try { chrome.storage.local.set({ oatHoursPlan: hoursPlan }); } catch {}
    };
    if (immediate) doSave();
    else hoursPlanSaveTimer = setTimeout(doSave, 300);
  }

  function hasRemarks() {
    return !!(OAT.remarks && OAT.remarks.getRemarksSummary().total > 0);
  }

  // ---------- Кнопка-пилюля ----------
  function createButton() {
    const btn = document.createElement('div');
    btn.className = BTN_CLASS;
    return btn;
  }

  function buildSubgroupSelect(options) {
    if(!options.length) {
      subgroupFilter = '';
      return null;
    }
    const activeNorm = normSubgroupValue(subgroupFilter);
    const matched = activeNorm
      ? (options.find((sg) => normSubgroupValue(sg) === activeNorm) || '')
      : '';
    subgroupFilter = matched;

    const select = document.createElement('select');
    select.className = '__oat_hours_sg_select';
    select.setAttribute('aria-label', 'Подгруппа для подсчёта часов');
    select.title = 'Считать часы только по занятиям выбранной подгруппы' +
      (options.length > 1
        ? `. Занятия без подгруппы (на всю группу) относятся к ${formatSubgroupLabel(options[0])}`
        : '');

    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'Все';
    select.appendChild(allOpt);

    for(const sg of options) {
      const opt = document.createElement('option');
      opt.value = sg;
      opt.textContent = formatSubgroupLabel(sg);
      select.appendChild(opt);
    }
    select.value = subgroupFilter;
    select.addEventListener('change', () => {
      subgroupFilter = select.value;
      lastHoursKey = '';
      renderHoursBlock();
    });
    select.addEventListener('click', (e) => e.stopPropagation());

    return select;
  }

  function updateButton(btn, data) {
    btn.innerHTML = '';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = '__oat_hours_open';
    openBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePopover(btn);
    });

    const label = document.createElement('span');
    label.textContent = `${data.total} ч`;
    openBtn.appendChild(label);

    const options = getSubgroupOptions();
    const select = buildSubgroupSelect(options);
    const sgText = subgroupFilter ? formatSubgroupLabel(subgroupFilter) : '';

    if(hasRemarks()) {
      const badge = document.createElement('span');
      badge.className = '__oat_hours_badge';
      badge.textContent = '!';
      badge.title = 'Есть замечания — нажмите для подробностей';
      openBtn.appendChild(badge);
      btn.title = 'Есть замечания — нажмите для подробностей' + (sgText ? ` (подгруппа: ${sgText})` : '');
    } else {
      btn.title = 'Часы — нажмите для подробностей' + (sgText ? ` (подгруппа: ${sgText})` : '');
    }

    btn.appendChild(openBtn);
    if(select) btn.appendChild(select);
  }

  // ---------- Поповер ----------
  function cleanupFilterUi() {
    if(filterCloseHandler && popoverEl) {
      popoverEl.removeEventListener('click', filterCloseHandler, true);
    }
    filterCloseHandler = null;
  }

  function cleanupDrag() {
    if(popoverEl) popoverEl.classList.remove('is-dragging');
    window.removeEventListener('pointermove', onDragMove, true);
    window.removeEventListener('pointerup', onDragEnd, true);
    window.removeEventListener('pointercancel', onDragEnd, true);
    dragState = null;
  }

  function closePopover() {
    cleanupFilterUi();
    cleanupDrag();
    if(popoverEl) {
      popoverEl.remove();
      popoverEl = null;
    }
    isOpen = false;
  }

  function buildRangeRow() {
    const row = document.createElement('div');
    row.className = '__oat_period_row';
    row.addEventListener('click', (e) => e.stopPropagation());

    const label = document.createElement('span');
    label.textContent = 'Период:';

    const fromInput = document.createElement('input');
    fromInput.type = 'date';
    fromInput.className = '__oat_range_from';
    fromInput.title = 'Начало периода (включительно)';
    fromInput.value = OAT.settings.rangeFrom;
    fromInput.addEventListener('change', () => {
      OAT.settings.rangeFrom = fromInput.value;
      OAT.saveRangeSettings();
      lastHoursKey = '';
      renderHoursBlock();
    });

    const dash = document.createElement('span');
    dash.textContent = '—';

    const toInput = document.createElement('input');
    toInput.type = 'date';
    toInput.className = '__oat_range_to';
    toInput.title = 'Конец периода (включительно)';
    toInput.value = OAT.settings.rangeTo;
    toInput.addEventListener('change', () => {
      OAT.settings.rangeTo = toInput.value;
      OAT.saveRangeSettings();
      lastHoursKey = '';
      renderHoursBlock();
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = '__oat_clear_btn';
    clearBtn.textContent = '×';
    clearBtn.title = 'Сбросить период';
    clearBtn.addEventListener('click', () => {
      OAT.settings.rangeFrom = '';
      OAT.settings.rangeTo = '';
      OAT.saveRangeSettings();
      lastHoursKey = '';
      renderHoursBlock();
    });

    row.append(label, fromInput, dash, toInput, clearBtn);
    return row;
  }

  function renderSkippedItem(label, value, dates) {
    const wrap = document.createElement('div');
    wrap.className = '__oat_skipped_item';

    const row = document.createElement('div');
    row.className = '__oat_skipped_row';
    const t = document.createElement('span');
    t.textContent = label;
    const v = document.createElement('span');
    v.className = '__oat_skipped_val';
    v.textContent = value;
    row.append(t, v);
    wrap.appendChild(row);

    if(Array.isArray(dates) && dates.length) {
      // Тоггл «▸ Даты (N)»
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = '__oat_skipped_toggle';

      const arrow = document.createElement('span');
      arrow.className = '__oat_skipped_arrow';
      arrow.textContent = '▸';
      toggle.appendChild(arrow);

      const toggleText = document.createElement('span');
      toggleText.textContent = `Даты (${dates.length})`;
      toggle.appendChild(toggleText);

      // Раскрывающийся скроллируемый список
      const datesBox = document.createElement('div');
      datesBox.className = '__oat_skipped_dates';
      datesBox.style.display = 'none';

      for(const d of dates) {
        const chip = document.createElement('span');
        chip.className = '__oat_skipped_date_chip';
        chip.textContent = d;
        datesBox.appendChild(chip);
      }

      let expanded = false;
      toggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        expanded = !expanded;
        datesBox.style.display = expanded ? 'flex' : 'none';
        arrow.textContent = expanded ? '▾' : '▸';
        if(expanded) datesBox.scrollTop = 0;
      });

      wrap.appendChild(toggle);
      wrap.appendChild(datesBox);
    }

    return wrap;
  }

  function clearPeriodAndRerender() {
    OAT.settings.rangeFrom = '';
    OAT.settings.rangeTo = '';
    OAT.saveRangeSettings();
    lastHoursKey = '';
    renderHoursBlock();
  }

  // Можно ли менять часы в текущем журнале.
  // Признаки отсутствия доступа:
  //  - window.__JOURNAL__INITIAL__STATE__.isReadOnly === true;
  //  - у «+» в ячейках часов есть класс s6O6E (у редактируемого «+» его нет:
  //    J2MCp dGmgO  — можно менять,  J2MCp dGmgO s6O6E — нельзя);
  //  - в таблице планирования вообще нет ячеек edit_lesson_hours_*.
  function canEditHours() {
    try {
      const state = window.__JOURNAL__INITIAL__STATE__;
      if (state && state.isReadOnly === true) return false;
    } catch {}
    const table = document.querySelector('[data-test-id="lesson-planning"]');
    if (!table) return true;
    const cells = table.querySelectorAll('td.w0cCl [data-test-id^="edit_lesson_hours_"]');
    if (!cells.length) return false;
    const anchors = table.querySelectorAll(
      'td.w0cCl [data-test-id^="edit_lesson_hours_"] a.J2MCp, td.w0cCl [data-test-id^="edit_lesson_hours_"] a[class*="dGmgO"]'
    );
    if (anchors.length) {
      const hasEditable = [...anchors].some((a) => !a.classList.contains('s6O6E'));
      if (!hasEditable) return false;
    }
    return true;
  }

  function buildRemarksSection() {
    if (!OAT.remarks) return null;
    const { total, hours, theme, periodActive, allTotal, allHours, allTheme } =
      OAT.remarks.getRemarksSummary();
    if (total === 0 && allTotal === 0) return null;

    const card = document.createElement('div');
    card.className = '__oat_remarks_card';

    const title = document.createElement('div');
    title.className = '__oat_remarks_title';
    title.textContent = total > 0 ? `Замечания (${total})` : 'Замечания за период: 0';
    card.appendChild(title);

    const summary = document.createElement('div');
    summary.className = '__oat_remarks_summary';
    if (total > 0) {
      summary.textContent =
        `Без часов: ${hours} · Без темы: ${theme}` +
        (periodActive ? ' · за выбранный период' : '');
    } else {
      summary.textContent =
        `За выбранный период замечаний нет. Всего вне периода: ${allTotal}` +
        ` (без часов: ${allHours}, без темы: ${allTheme}).`;
    }
    card.appendChild(summary);

    const topRow = document.createElement('div');
    topRow.className = '__oat_remarks_btns';

    const bottomRow = document.createElement('div');
    bottomRow.className = '__oat_remarks_btns';
    bottomRow.style.marginTop = '8px';

    const status = document.createElement('div');
    status.className = '__oat_remarks_status';
    let visibleRemarksCount = total;

    if (total === 0) {
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = '__oat_reset_period_btn';
      resetBtn.textContent = 'Сбросить период';
      resetBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearPeriodAndRerender();
      });
      topRow.appendChild(resetBtn);
      card.appendChild(topRow);
      return card;
    }

    if (hours > 0 && canEditHours()) {
      const fillBtn = document.createElement('button');
      fillBtn.type = 'button';
      fillBtn.className = '__oat_fill_hours_btn';
      fillBtn.textContent = 'Проставить часы';
      fillBtn.title = `Заполнить часы (${OAT.remarks.getDefaultHours()}) во всех занятиях без часов до текущей даты`;
      fillBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const value = OAT.remarks.getDefaultHours();
        const targets = OAT.remarks.collectRemarks().filter((r) => r.reasons.includes('часы')).length;
        if (targets === 0) return;

        fillBtn.disabled = true;
        fillBtn.textContent = 'Проставляю…';
        status.textContent = `Заполняю: ${targets} × ${value} ч`;
        status.className = '__oat_remarks_status';
        try {
          const res = await OAT.remarks.fillHours();
          const done = res.done || 0;
          const failed = res.failed || 0;
          fillBtn.textContent = 'Проставить часы';
          const msg = failed
            ? `Часы проставлены: ${done}, не удалось: ${failed}`
            : `Часы проставлены: ${done}`;
          showToast(msg, failed ? 'err' : 'ok');
          status.textContent = msg;
          status.className = '__oat_remarks_status' + (failed ? '' : ' ok');
          if (failed) {
            console.warn('[OAT remarks] failed lesson ids:', res.failedIds || []);
          }
        } catch (err) {
          fillBtn.textContent = 'Проставить часы';
          const msg = 'Ошибка: ' + (err && err.message ? err.message : err);
          showToast(msg, 'err');
          status.textContent = msg;
          status.className = '__oat_remarks_status';
        } finally {
          fillBtn.disabled = false;
        }
      });
      topRow.appendChild(fillBtn);
    }

    const headerOpt = document.createElement('label');
    headerOpt.className = '__oat_remarks_hdr_opt';
    headerOpt.title = 'Добавлять строку заголовка при копировании и выгрузке';
    const headerCb = document.createElement('input');
    headerCb.type = 'checkbox';
    headerOpt.append(headerCb, document.createTextNode(' с заголовком'));

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = '__oat_gen_remarks_btn';
    copyBtn.textContent = 'Скопировать замечания';
    copyBtn.title = 'Скопировать таблицу (Группа, Предмет, Преподаватель, Причина, Дата) в буфер';
    copyBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const withHeader = !!headerCb.checked;
      const tsv = OAT.remarks.buildRemarksTSV(withHeader, { teacherFilter });
      if (!tsv || visibleRemarksCount === 0) {
        status.textContent = teacherFilter != null
          ? 'Нет замечаний по выбранному фильтру'
          : 'Нет замечаний';
        status.className = '__oat_remarks_status';
        return;
      }
      const copied = await OAT.remarks.copyText(tsv);
      status.textContent = copied
        ? `Скопировано в буфер${withHeader ? ' с заголовком' : ' без заголовка'} (вставьте в Excel)`
        : 'Не удалось скопировать автоматически — выделите таблицу и нажмите Ctrl+C';
      status.className = '__oat_remarks_status' + (copied ? ' ok' : '');
    });
    bottomRow.appendChild(copyBtn);

    const dlBtn = document.createElement('button');
    dlBtn.type = 'button';
    dlBtn.className = '__oat_download_remarks_btn';
    dlBtn.textContent = 'Скачать CSV';
    dlBtn.title = 'Скачать таблицу замечаний файлом CSV (открывается в Excel)';
    dlBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const csv = OAT.remarks.buildRemarksCSV(!!headerCb.checked, { teacherFilter });
      if (!csv || visibleRemarksCount === 0) {
        showToast(
          teacherFilter != null
            ? 'Нет замечаний по выбранному фильтру'
            : 'Нет замечаний для выгрузки',
          'err'
        );
        return;
      }
      const { group } = OAT.remarks.getHeaderInfo();
      const safeGroup = (group || 'journal').replace(/[^\wа-яА-ЯёЁ-]+/g, '_');
      const d = new Date();
      const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const ok = OAT.remarks.downloadText(
        `zamechaniya_${safeGroup}_${stamp}.csv`,
        csv,
        'text/csv;charset=utf-8'
      );
      showToast(ok ? 'Файл скачан' : 'Не удалось скачать файл', ok ? 'ok' : 'err');
    });
    bottomRow.appendChild(dlBtn);
    bottomRow.appendChild(headerOpt);

    card.appendChild(topRow);

    // Таблица замечаний доступна всегда
    const { header, rows } = OAT.remarks.getRemarksTable();
    const wrap = document.createElement('div');
    wrap.className = '__oat_remarks_preview';
    wrap.title = 'Колонки: Группа, Предмет, Преподаватель, Причина, Дата';

    const table = document.createElement('table');
    table.className = '__oat_remarks_table';

    const colgroup = document.createElement('colgroup');
    [14, 20, 21, 24, 21].forEach((pct) => {
      const col = document.createElement('col');
      col.style.width = pct + '%';
      colgroup.appendChild(col);
    });
    table.appendChild(colgroup);

    const thead = document.createElement('thead');
    const headTr = document.createElement('tr');
    let filterBtn = null;
    header.forEach((h, idx) => {
      const th = document.createElement('th');
      if (idx === 2) {
        const box = document.createElement('div');
        box.className = '__oat_remarks_th_filter';
        const label = document.createElement('span');
        label.textContent = h;
        filterBtn = document.createElement('button');
        filterBtn.type = 'button';
        filterBtn.className = '__oat_remarks_filter_btn';
        filterBtn.textContent = '▾';
        filterBtn.title = 'Фильтр по преподавателю';
        filterBtn.setAttribute('aria-label', 'Фильтр по преподавателю');
        box.append(label, filterBtn);
        th.appendChild(box);
      } else {
        th.textContent = h;
      }
      headTr.appendChild(th);
    });
    thead.appendChild(headTr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const rowInfos = [];
    const splitNames = (v) => (
      OAT.remarks.splitTeacherNames
        ? OAT.remarks.splitTeacherNames(v)
        : String(v == null ? '' : v).split(',').map((s) => s.trim()).filter(Boolean)
    );
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.title = 'Подсветить занятие';
      tr.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (Array.isArray(r.ids) && r.ids.length && OAT.remarks.flashRemarks) {
          OAT.remarks.flashRemarks(r.ids);
        } else {
          OAT.remarks.flashRemark(r.id);
        }
      });
      for (const cell of r.cells) {
        const tdCell = document.createElement('td');
        tdCell.textContent = cell;
        tr.appendChild(tdCell);
      }
      tbody.appendChild(tr);
      rowInfos.push({ tr, names: splitNames(r.teacher || r.cells[2] || '') });
    }

    // Пустая строка, если фильтр скрыл все замечания
    const emptyRow = document.createElement('tr');
    emptyRow.className = '__oat_remarks_empty_row';
    const emptyTd = document.createElement('td');
    emptyTd.colSpan = header.length;
    emptyTd.textContent = 'Нет строк по выбранному фильтру';
    emptyRow.appendChild(emptyTd);
    emptyRow.style.display = 'none';
    tbody.appendChild(emptyRow);

    table.appendChild(tbody);
    wrap.appendChild(table);
    card.appendChild(wrap);

    // --- Фильтр по преподавателю (Excel-style) ---
    const teacherOptions = [];
    for (const info of rowInfos) {
      for (const name of info.names) {
        if (!teacherOptions.includes(name)) teacherOptions.push(name);
      }
    }
    teacherOptions.sort((a, b) => a.localeCompare(b, 'ru'));

    // Убираем устаревшие имена из активного фильтра
    if (teacherFilter !== null) {
      const valid = new Set(teacherOptions.filter((n) => teacherFilter.has(n)));
      teacherFilter = (teacherOptions.length > 0 && valid.size === teacherOptions.length)
        ? null
        : valid;
    }

    const filterPanel = document.createElement('div');
    filterPanel.className = '__oat_teacher_filter';
    filterPanel.addEventListener('click', (e) => e.stopPropagation());

    const filterHead = document.createElement('div');
    filterHead.className = '__oat_teacher_filter_head';
    filterHead.textContent = 'Преподаватель';
    filterPanel.appendChild(filterHead);

    const allLabel = document.createElement('label');
    allLabel.className = '__oat_teacher_filter_all';
    const allCb = document.createElement('input');
    allCb.type = 'checkbox';
    allLabel.append(allCb, document.createTextNode('Выделить все'));
    filterPanel.appendChild(allLabel);

    const filterList = document.createElement('div');
    filterList.className = '__oat_teacher_filter_list';
    const optionCbs = new Map();
    for (const name of teacherOptions) {
      const itemLabel = document.createElement('label');
      itemLabel.className = '__oat_teacher_filter_item';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = name;
      itemLabel.append(cb, document.createTextNode(name));
      filterList.appendChild(itemLabel);
      optionCbs.set(name, cb);
    }
    filterPanel.appendChild(filterList);
    card.appendChild(filterPanel);

    const getSelectedTeachers = () => (
      teacherFilter === null ? new Set(teacherOptions) : new Set(teacherFilter)
    );

    const applyTeacherFilter = () => {
      let visible = 0;
      for (const info of rowInfos) {
        const show = teacherFilter === null ||
          info.names.some((name) => teacherFilter.has(name));
        info.tr.style.display = show ? '' : 'none';
        if (show) visible++;
      }
      emptyRow.style.display = visible === 0 ? '' : 'none';
      visibleRemarksCount = visible;
    };

    const syncFilterUi = () => {
      const allSelected = teacherFilter === null;
      const selectedCount = allSelected ? teacherOptions.length : teacherFilter.size;
      allCb.checked = allSelected;
      allCb.indeterminate = !allSelected && selectedCount > 0 && selectedCount < teacherOptions.length;
      for (const [name, cb] of optionCbs) {
        cb.checked = allSelected || teacherFilter.has(name);
      }
      if (filterBtn) {
        const active = teacherFilter !== null;
        filterBtn.classList.toggle('is-active', active);
        filterBtn.title = active
          ? `Фильтр по преподавателю: выбрано ${selectedCount} из ${teacherOptions.length}`
          : 'Фильтр по преподавателю';
      }
      applyTeacherFilter();
    };

    const setSelectedTeachers = (set) => {
      if (set == null || (teacherOptions.length > 0 && teacherOptions.every((n) => set.has(n)))) {
        teacherFilter = null;
      } else {
        teacherFilter = new Set(set);
      }
      syncFilterUi();
    };

    allCb.addEventListener('change', () => {
      if (allCb.checked) setSelectedTeachers(new Set(teacherOptions));
      else setSelectedTeachers(new Set());
    });

    for (const [name, cb] of optionCbs) {
      cb.addEventListener('change', () => {
        const selected = getSelectedTeachers();
        if (cb.checked) selected.add(name);
        else selected.delete(name);
        setSelectedTeachers(selected);
      });
    }

    const openFilterPanel = () => {
      filterPanel.classList.add('is-open');
      if (!filterBtn) return;
      const cardRect = card.getBoundingClientRect();
      const btnRect = filterBtn.getBoundingClientRect();
      const panelWidth = Math.min(200, Math.max(120, cardRect.width - 16));
      let left = btnRect.left - cardRect.left;
      left = Math.max(4, Math.min(left, Math.max(4, cardRect.width - panelWidth - 4)));
      filterPanel.style.top = (btnRect.bottom - cardRect.top + 4) + 'px';
      filterPanel.style.left = left + 'px';
      filterPanel.style.width = panelWidth + 'px';
    };

    if (filterBtn) {
      filterBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (filterPanel.classList.contains('is-open')) {
          filterPanel.classList.remove('is-open');
        } else {
          openFilterPanel();
        }
      });
    }

    cleanupFilterUi();
    if (popoverEl) {
      filterCloseHandler = (ev) => {
        if (!filterPanel.classList.contains('is-open')) return;
        if (filterPanel.contains(ev.target) || (filterBtn && filterBtn.contains(ev.target))) return;
        filterPanel.classList.remove('is-open');
      };
      popoverEl.addEventListener('click', filterCloseHandler, true);
    }

    syncFilterUi();
    card.appendChild(status);
    card.appendChild(bottomRow);

    return card;
  }

  function buildPopoverContent(data) {
    const root = document.createElement('div');

    // Ручка перетаскивания попапа
    const dragHandle = document.createElement('div');
    dragHandle.className = '__oat_popover_drag';
    dragHandle.title = 'Перетащить окно (двойной клик — вернуть на место)';
    const dragGrip = document.createElement('span');
    dragGrip.className = '__oat_popover_drag_grip';
    dragGrip.textContent = '⠿';
    const dragTitle = document.createElement('span');
    dragTitle.textContent = 'Часы';
    const dragHint = document.createElement('span');
    dragHint.className = '__oat_popover_drag_hint';
    dragHint.textContent = 'перетащить';
    const dragReset = document.createElement('button');
    dragReset.type = 'button';
    dragReset.className = '__oat_popover_drag_reset';
    dragReset.textContent = '↺';
    dragReset.title = 'Вернуть окно к кнопке';
    dragReset.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      resetPopoverPosition();
    });
    dragHandle.append(dragGrip, dragTitle, dragHint, dragReset);
    root.appendChild(dragHandle);

    // Период
    root.appendChild(buildRangeRow());

    // Карточка «Всего»
    const totalCard = document.createElement('div');
    totalCard.className = '__oat_total_card';
    const totalLabel = document.createElement('span');
    totalLabel.className = '__oat_total_label';
    totalLabel.textContent = subgroupFilter
      ? `Всего (${formatSubgroupLabel(subgroupFilter)}):`
      : 'Всего:';
    const totalValue = document.createElement('span');
    totalValue.className = '__oat_total_value';
    totalValue.textContent = `${data.total} ч`;
    totalCard.append(totalLabel, totalValue);
    root.appendChild(totalCard);

    // Разбивка по типам (+ план часов по типам)
    const planMap = getPlanMap();
    const mergedTypes = Object.assign({}, data.byType);
    for (const type of Object.keys(planMap)) {
      if (!(type in mergedTypes)) mergedTypes[type] = 0;
    }
    const entries = Object.entries(mergedTypes)
      .sort((a, b) => a[0].localeCompare(b[0], 'ru'));

    if(entries.length) {
      const section = document.createElement('div');
      section.className = '__oat_types_section';

      const list = document.createElement('div');
      list.className = '__oat_types';

      entries.forEach(([type, hours], idx) => {
        const row = document.createElement('div');
        row.className = '__oat_type_row';

        const line = document.createElement('div');
        line.className = '__oat_type_line';

        const nameWrap = document.createElement('span');
        nameWrap.className = '__oat_type_name';
        const dot = document.createElement('span');
        dot.className = '__oat_type_dot';
        dot.style.background = TYPE_PALETTE[idx % TYPE_PALETTE.length];
        const name = document.createElement('span');
        name.textContent = type;
        nameWrap.append(dot, name);

        const hoursEl = document.createElement('span');
        hoursEl.className = '__oat_type_hours';
        hoursEl.textContent = String(hours);

        const fromEl = document.createElement('span');
        fromEl.className = '__oat_type_from';
        fromEl.textContent = 'из';

        const planInput = document.createElement('input');
        planInput.type = 'number';
        planInput.min = '0';
        planInput.step = '1';
        planInput.className = '__oat_type_plan_input';
        planInput.dataset.planType = type;
        planInput.title = 'Сколько всего часов по плану (оставьте пустым, чтобы не вести подсчёт)';
        planInput.placeholder = '—';

        const unitEl = document.createElement('span');
        unitEl.className = '__oat_type_unit';
        unitEl.textContent = 'ч';

        const pctEl = document.createElement('span');
        pctEl.className = '__oat_type_pct';

        const remainingEl = document.createElement('span');
        remainingEl.className = '__oat_type_remaining';

        const initial = Number(planMap[type]);
        planInput.value = (Number.isFinite(initial) && initial > 0) ? String(initial) : '';

        line.append(nameWrap, hoursEl, fromEl, planInput, unitEl, pctEl);
        row.appendChild(line);
        row.appendChild(remainingEl);

        const progress = document.createElement('div');
        progress.className = '__oat_type_progress';
        const progressFill = document.createElement('div');
        progressFill.className = '__oat_type_progress_fill';
        progress.appendChild(progressFill);
        row.appendChild(progress);

        const updateTypeDisplay = () => {
          const target = Number(getPlanMap()[type]);
          const hasTarget = Number.isFinite(target) && target > 0;
          if (hasTarget) {
            const pct = Math.round((hours / target) * 100);
            pctEl.textContent = `${pct}%`;
            pctEl.style.display = '';
            pctEl.classList.toggle('is-done', pct >= 100);
            const rem = Math.max(0, Math.round((target - hours) * 100) / 100);
            const remText = String(rem).replace('.', ',');
            remainingEl.textContent = `осталось: ${remText} ч`;
            remainingEl.style.display = '';
            progress.style.display = 'block';
            progressFill.style.width = Math.max(0, Math.min(100, pct)) + '%';
            progressFill.classList.toggle('is-done', pct >= 100);
            progress.title = `${type}: ${hours} из ${target} ч (${pct}%)`;
          } else {
            pctEl.textContent = '';
            pctEl.style.display = 'none';
            remainingEl.textContent = '';
            remainingEl.style.display = 'none';
            progress.style.display = 'none';
            progressFill.style.width = '0';
            progress.title = '';
          }
        };
        updateTypeDisplay();

        const commitPlan = (immediate) => {
          const raw = planInput.value.trim();
          const num = Number(raw);
          const valid = raw !== '' && Number.isFinite(num) && num > 0;
          setPlanHours(type, valid ? num : null);
          updateTypeDisplay();
          saveHoursPlan(immediate);
        };
        planInput.addEventListener('input', () => commitPlan(false));
        planInput.addEventListener('change', () => commitPlan(true));

        list.appendChild(row);
      });

      section.appendChild(list);
      root.appendChild(section);
    }

    // Объединённый блок «Замечания» (вкл. пропуски) + таблица и кнопки
    const remarksSection = buildRemarksSection();
    if (remarksSection) root.appendChild(remarksSection);

    return root;
  }

  function updatePopover(data) {
    if(!popoverEl) return;
    const active = document.activeElement;
    const activeClass = (active && active.className) || '';
    const activePlanType = active && active.dataset ? active.dataset.planType : null;

    cleanupFilterUi();
    popoverEl.innerHTML = '';
    popoverEl.appendChild(buildPopoverContent(data));

    // Восстановить фокус на инпуте периода, если он был
    if(activeClass.includes('__oat_range_from')) {
      popoverEl.querySelector('.__oat_range_from')?.focus();
    } else if(activeClass.includes('__oat_range_to')) {
      popoverEl.querySelector('.__oat_range_to')?.focus();
    } else if(activeClass.includes('__oat_type_plan_input') && activePlanType) {
      const inp = [...popoverEl.querySelectorAll('.__oat_type_plan_input')]
        .find(i => i.dataset.planType === activePlanType);
      if(inp) inp.focus();
    }
  }

  function applyDraggedPosition() {
    if (!popoverEl || !draggedPos) return;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const rect = popoverEl.getBoundingClientRect();
    const width = rect.width || 0;
    const height = rect.height || 0;
    const maxLeft = Math.max(0, vw - width);
    const maxTop = Math.max(0, vh - Math.min(height, vh));
    const left = Math.min(Math.max(0, draggedPos.left), maxLeft);
    const top = Math.min(Math.max(0, draggedPos.top), maxTop);
    draggedPos = { left, top };
    popoverEl.style.position = 'fixed';
    popoverEl.style.right = 'auto';
    popoverEl.style.left = left + 'px';
    popoverEl.style.top = top + 'px';
    if (popoverEl.parentElement !== document.body) document.body.appendChild(popoverEl);
  }

  function resetPopoverPosition() {
    if (!popoverEl) return;
    draggedPos = null;
    popoverEl.style.position = '';
    popoverEl.style.right = '';
    popoverEl.style.left = '';
    popoverEl.style.top = '';
    const wrapper = btnEl && btnEl.parentElement;
    if (wrapper && popoverEl.parentElement !== wrapper) wrapper.appendChild(popoverEl);
  }

  function onDragStart(e) {
    if (!popoverEl) return;
    if (e.button != null && e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    const handle = e.target && e.target.closest
      ? e.target.closest('.__oat_popover_drag')
      : null;
    if (!handle || !popoverEl.contains(handle)) return;
    e.preventDefault();
    const rect = popoverEl.getBoundingClientRect();
    popoverEl.style.position = 'fixed';
    popoverEl.style.right = 'auto';
    popoverEl.style.left = rect.left + 'px';
    popoverEl.style.top = rect.top + 'px';
    if (popoverEl.parentElement !== document.body) document.body.appendChild(popoverEl);
    popoverEl.classList.add('is-dragging');
    draggedPos = { left: rect.left, top: rect.top };
    dragState = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
    window.addEventListener('pointermove', onDragMove, true);
    window.addEventListener('pointerup', onDragEnd, true);
    window.addEventListener('pointercancel', onDragEnd, true);
  }

  function onDragMove(e) {
    if (!dragState || !popoverEl) return;
    if (dragState.pointerId != null && e.pointerId != null && e.pointerId !== dragState.pointerId) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const maxLeft = Math.max(0, vw - dragState.width);
    const maxTop = Math.max(0, vh - Math.min(dragState.height, vh));
    const left = Math.min(Math.max(0, dragState.left + dx), maxLeft);
    const top = Math.min(Math.max(0, dragState.top + dy), maxTop);
    popoverEl.style.left = left + 'px';
    popoverEl.style.top = top + 'px';
    draggedPos = { left, top };
  }

  function onDragEnd() {
    cleanupDrag();
  }

  function onDragReset(e) {
    if (!popoverEl) return;
    const handle = e.target && e.target.closest
      ? e.target.closest('.__oat_popover_drag')
      : null;
    if (!handle || !popoverEl.contains(handle)) return;
    if (e.target && e.target.closest && e.target.closest('button')) return;
    e.preventDefault();
    resetPopoverPosition();
  }

  function openPopover() {
    if(isOpen) return;
    isOpen = true;

    popoverEl = document.createElement('div');
    popoverEl.id = POPOVER_ID;
    popoverEl.className = POPOVER_CLASS;
    popoverEl.addEventListener('click', (e) => e.stopPropagation());
    popoverEl.addEventListener('pointerdown', onDragStart);
    popoverEl.addEventListener('dblclick', onDragReset);

    const wrapper = btnEl && btnEl.parentElement;
    if (draggedPos) {
      document.body.appendChild(popoverEl);
    } else {
      (wrapper || document.body).appendChild(popoverEl);
    }
    updatePopover(getHoursData());
    if (draggedPos) applyDraggedPosition();
  }

  function togglePopover(btn) {
    btnEl = btn;
    if(isOpen) closePopover();
    else openPopover();
  }

  // ---------- Рендер ----------
  function renderCancelledRows() {
    const rows = document.querySelectorAll('tr[data-test-id^="lesson_planning_row_"]');
    for(const row of rows) {
      const txt = (row.textContent || '').toLowerCase();
      const cancelled = /отмен[её]н/.test(txt);
      row.classList.toggle('__oat_cancelled_row', cancelled);
    }
  }

  function renderHoursBlock() {
    applyHeaderMargin();

    // Если попап остался висеть без кнопки (React пересоздал шапку) — сбросим
    if(isOpen && popoverEl && !popoverEl.isConnected) {
      isOpen = false;
      popoverEl = null;
    }

    const header = document.querySelector('[data-test-id="journal-header"]');
    if(!header) return;

    const anchor =
      header.querySelector('[data-test-id="new-post-for"]')?.parentElement ||
      header.querySelector('.Ntgtz');
    if(!anchor) return;

    let wrapper = anchor.querySelector(':scope > .' + WRAP_CLASS);
    if(!wrapper) {
      wrapper = document.createElement('span');
      wrapper.className = WRAP_CLASS;
      anchor.appendChild(wrapper);
      btnEl = createButton();
      wrapper.appendChild(btnEl);
      lastHoursKey = '';
    } else {
      let btn = wrapper.querySelector(':scope > .' + BTN_CLASS);
      if(!btn) {
        btn = createButton();
        wrapper.appendChild(btn);
      }
      btnEl = btn;
    }

    const btn = btnEl;
    if(!btn) return;

    const hk = getHeaderKey();
    const filterContext = `${hk.group}|${hk.subject}|${hk.course}`;
    if(filterContext !== lastFilterContext) {
      lastFilterContext = filterContext;
      teacherFilter = null;
      subgroupFilter = '';
    }
    if(subgroupFilter) {
      const activeNorm = normSubgroupValue(subgroupFilter);
      const matched = getSubgroupOptions()
        .find((sg) => normSubgroupValue(sg) === activeNorm);
      subgroupFilter = matched || '';
    }

    const data = getHoursData();
    const remarksSummary = OAT.remarks ? OAT.remarks.getRemarksSummary() : null;
    const key = JSON.stringify({
      total: data.total,
      byType: data.byType,
      remarks: remarksSummary
        ? [remarksSummary.total, remarksSummary.hours, remarksSummary.theme, remarksSummary.allTotal]
        : null,
      header: filterContext,
      plan: getPlanMap(),
      from: OAT.settings.rangeFrom,
      to: OAT.settings.rangeTo,
      subgroup: subgroupFilter,
    });

    if(key !== lastHoursKey) {
      lastHoursKey = key;
      updateButton(btn, data);
      if(isOpen) updatePopover(data);
    }
  }

  // ---------- Установка / удаление ----------
  function onDocClick(e) {
    if(!isOpen) return;
    if(popoverEl && popoverEl.contains(e.target)) return;
    if(e.target.closest && e.target.closest('.' + BTN_CLASS)) return;
    closePopover();
  }

  function onDocKeyDown(e) {
    if(isOpen && e.key === 'Escape') closePopover();
  }

  function installHoursBlock() {
    if(window.__oatHoursBlockInstalled) return;
    window.__oatHoursBlockInstalled = true;

    injectHoursStyles();

    let timer = null;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        try {renderHoursBlock();} catch(e) {console.error('[OAT hours]', e);}
        try {renderCancelledRows();} catch(e) {console.error('[OAT cancelled]', e);}
      }, 250);
    };
    window.__oatHoursBlockRebuild = schedule;

    try {
      chrome.storage.local.get({ oatHoursPlan: {} }, (res) => {
        hoursPlan = (res && res.oatHoursPlan && typeof res.oatHoursPlan === 'object')
          ? res.oatHoursPlan
          : {};
        lastHoursKey = '';
        schedule();
      });
    } catch {}

    const onPlanStorageChange = (changes, area) => {
      if (area !== 'local' || !changes.oatHoursPlan) return;
      const v = changes.oatHoursPlan.newValue;
      hoursPlan = (v && typeof v === 'object') ? v : {};
      lastHoursKey = '';
      schedule();
    };
    try { chrome.storage.onChanged.addListener(onPlanStorageChange); } catch {}

    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, {childList: true, subtree: true});

    document.addEventListener('click', onDocClick, true);
    document.addEventListener('keydown', onDocKeyDown, true);

    window.__oatHoursBlockCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      timer = null;
      clearTimeout(hoursPlanSaveTimer);
      try { chrome.storage.onChanged.removeListener(onPlanStorageChange); } catch {}
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('keydown', onDocKeyDown, true);
      closePopover();
      document.querySelectorAll('.' + WRAP_CLASS).forEach(w => w.remove());
      document.querySelectorAll('.' + BTN_CLASS).forEach(b => b.remove());
      const st = document.getElementById('__oat_hours_style');
      if(st) st.remove();
      window.__oatHoursBlockRebuild = null;
      document.querySelectorAll('.__oat_cancelled_row')
        .forEach(r => r.classList.remove('__oat_cancelled_row'));
    };

    schedule();
  }

  function uninstallHoursBlock() {
    if(window.__oatHoursBlockCleanup) {
      window.__oatHoursBlockCleanup();
      window.__oatHoursBlockCleanup = null;
    }
    window.__oatHoursBlockInstalled = false;
  }

  OAT.register('hours', {
    install: installHoursBlock,
    uninstall: uninstallHoursBlock,
    isInstalled: () => !!window.__oatHoursBlockInstalled,
    onStorageChange: () => {
      if(window.__oatHoursBlockRebuild) window.__oatHoursBlockRebuild();
    },
  });

  window.__oatInstallHoursBlock = installHoursBlock;
  window.__oatUninstallHoursBlock = uninstallHoursBlock;
  window.__oatIsHoursBlockInstalled = () => !!window.__oatHoursBlockInstalled;
})();