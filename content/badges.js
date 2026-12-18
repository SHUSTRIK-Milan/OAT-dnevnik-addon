// content/badges.js — бейджи посещаемости + 💀 отчисленных + click-поповер
(() => {
  const OAT = window.__oat;
  if(!OAT || OAT.loaded['badges']) return;

  let lastBadgesKey = '';
  const greyCache = new WeakMap();
  const badgeDataMap = new WeakMap();

  let popoverEl = null;
  let activeBadge = null;
  let activeData = null;

  // Выбранная подгруппа в поповере бейджа: '' — все, иначе "1пг" / "2пг".
  let subgroupFilter = '';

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

  function validateSubgroupFilter(options) {
    if(!subgroupFilter) return '';
    const activeNorm = normSubgroupValue(subgroupFilter);
    const matched = (options || []).find((sg) => normSubgroupValue(sg) === activeNorm) || '';
    subgroupFilter = matched;
    return matched;
  }

  function getActiveSubgroupStats(data) {
    if(!data) return { nCount: 0, totalCounted: 0, typeStats: {}, subgroup: '' };
    const options = (data.subgroupOptions && data.subgroupOptions.length)
      ? data.subgroupOptions
      : getSubgroupOptions();
    const active = validateSubgroupFilter(options);
    if(data.subgroupStats && data.subgroupStats[active]) {
      return { ...data.subgroupStats[active], subgroup: active, options };
    }
    return {
      nCount: data.nCount || 0,
      totalCounted: data.totalCounted || 0,
      typeStats: data.typeStats || {},
      subgroup: active,
      options,
    };
  }

  const TYPE_PALETTE = [
    '#4f46e5', '#0891b2', '#16a34a', '#d97706',
    '#dc2626', '#7c3aed', '#db2777', '#0d9488',
  ];

  function clampPercent(v) {
    let n = Number(v);
    if(!Number.isFinite(n)) n = 50;
    n = Math.round(n);
    return Math.max(0, Math.min(100, n));
  }

  function getMinAttendancePercent() {
    return clampPercent(OAT.settings.minAttendancePercent ?? 50);
  }

  // ---------- Стили ----------
  function injectBadgeStyles() {
    if(document.getElementById('__oat_badge_style')) return;
    const style = document.createElement('style');
    style.id = '__oat_badge_style';
    style.textContent = `
      [data-test-id="journal-table"] td:has([data-test-id^="person_"]) {
        min-width: 180px !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] {
        min-width: 168px !important;
        display: flex !important;
        align-items: center !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] > a {
        flex: 0 1 auto !important;
        min-width: 0 !important;
        margin-right: auto !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] > div[data-test-id^="send_message_for_person_"] {
        margin-left: 0 !important;
        flex: 0 0 auto !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"] a.__oat_expelled_name {
        background: rgba(0, 0, 0, 0.10) !important;
        border-radius: 4px !important;
        padding: 0 4px !important;
      }
      [data-test-id="journal-table"] [data-test-id^="person_"].__oat_expelled_person {
        background: rgba(0, 0, 0, 0.06) !important;
      }
      [data-test-id="journal-table"] colgroup col:first-child {
        width: 180px !important;
      }
      [data-test-id="journal-table"] thead th:first-child {
        width: 180px !important;
      }

      /* ---------- Поповер ---------- */
      .__oat_badge_pop {
        position: fixed;
        z-index: 10000;
        width: 300px;
        max-width: 340px;
        background: #fff;
        border: 1px solid #d0d7de;
        border-radius: 10px;
        box-shadow: 0 10px 28px rgba(0,0,0,.18), 0 2px 6px rgba(0,0,0,.08);
        padding: 12px;
        font: 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
        color: #1f2328;
        box-sizing: border-box;
        cursor: default;
      }
      .__oat_badge_pop .__oat_pop_row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 6px;
      }
      .__oat_badge_pop .__oat_pop_n {
        font-weight: 700;
        font-size: 12px;
      }
      .__oat_badge_pop .__oat_pop_need {
        font-weight: 700;
        font-size: 11px;
        color: #b45309;
        background: rgba(255,152,0,0.14);
        border: 1px solid rgba(255,152,0,0.45);
        border-radius: 6px;
        padding: 1px 6px;
        white-space: nowrap;
      }
      .__oat_badge_pop .__oat_pop_left {
        display: flex;
        align-items: center;
        gap: 6px;
        flex: 1 1 auto;
        min-width: 0;
      }
      .__oat_badge_pop .__oat_pop_subgroup {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        margin-left: auto;
        font-size: 11px;
        color: #57606a;
        white-space: nowrap;
      }
      .__oat_badge_pop .__oat_badge_sg_select {
        height: 22px;
        max-width: 76px;
        padding: 0 3px;
        border: 1px solid #c7d0da;
        border-radius: 5px;
        background: #fff;
        color: #1f2328;
        font: 700 11px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
        cursor: pointer;
      }
      .__oat_badge_pop .__oat_badge_sg_select:focus-visible {
        outline: 2px solid #1976d2;
        outline-offset: 1px;
      }
      .__oat_bar {
        display: flex;
        width: 100%;
        height: 14px;
        border-radius: 5px;
        overflow: hidden;
        background: #eef1f4;
        border: 1px solid #d0d7de;
        box-sizing: border-box;
        margin-bottom: 8px;
      }
      .__oat_bar .__oat_seg {
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 9px;
        font-weight: 800;
        color: #fff;
        overflow: hidden;
        white-space: nowrap;
        transition: width .15s ease;
      }
      .__oat_bar .__oat_seg_red { background: #e53935; }
      .__oat_bar .__oat_seg_yellow { background: #fbc02d; color: #5b4500; }
      .__oat_bar .__oat_seg_grey { background: #eef1f4; }
      .__oat_pop_thresh {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        color: #57606a;
        margin-bottom: 10px;
      }
      .__oat_pop_thresh input[type="range"] {
        flex: 1 1 auto;
        min-width: 0;
        accent-color: #2196f3;
      }
      .__oat_pop_thresh input[type="number"] {
        width: 46px;
        padding: 2px 4px;
        border: 1px solid #c7d0da;
        border-radius: 4px;
        font: inherit;
        color: #1f2328;
        background: #fff;
      }
      .__oat_pop_types {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .__oat_type_head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 8px;
        font-size: 11px;
        margin-bottom: 3px;
      }
      .__oat_type_name {
        font-weight: 700;
        color: #1f2328;
      }
      .__oat_type_val {
        color: #57606a;
        white-space: nowrap;
      }
      .__oat_type_val b { color: #1f2328; }
      .__oat_type_bar {
        width: 100%;
        height: 8px;
        border-radius: 4px;
        background: #eef1f4;
        border: 1px solid #d0d7de;
        overflow: hidden;
        box-sizing: border-box;
      }
      .__oat_type_fill {
        height: 100%;
        border-radius: 3px;
        transition: width .15s ease;
      }
      .__oat_pop_expelled {
        font-size: 12px;
        color: #333;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  // ---------- Проверки ячеек ----------
  function isGreyCell(cell) {
    if(cell.classList && cell.classList.contains('ZLu3X')) return true;

    const cls = cell.className;
    const cached = greyCache.get(cell);
    if(cached && cached.cls === cls) return cached.grey;

    let bg = '';
    try {
      bg = getComputedStyle(cell).backgroundColor || '';
    } catch {}
    const grey = bg === 'rgb(229, 234, 240)'; // #e5eaf0
    greyCache.set(cell, {cls, grey});
    return grey;
  }

  // Есть ли в ячейке положительная оценка (любое число > 2)
  // Работает для форматов "5", "2/5", "4-", "3+".
  function cellHasPositiveMark(cell) {
    const marks = cell.querySelectorAll('.JpY3Q .XPuOO');
    for (const m of marks) {
      const num = parseInt((m.textContent || '').trim(), 10);
      if (!isNaN(num) && num > 2) return true;
    }
    return false;
  }

  function isAbsentCell(cell) {
    const gowl = cell.querySelector('.gOWl_');
    if(gowl) {
      const t = (gowl.textContent || '').trim().toLowerCase();
      if(t === 'н' || t === 'n') return true;
    } else {
      const t = (cell.textContent || '').trim().toLowerCase();
      if(t === 'н' || t === 'n') return true;
    }
    // Серые клетки (ZLu3X / #e5eaf0) НЕ считаем прогулом:
    // для полностью серого студента они идут как обычные (посещение).
    return false;
  }

  function getBadgeColors(percent) {
    if(percent <= 10) {
      return {bg: 'rgba(0,0,0,0.10)', border: 'rgba(0,0,0,0.35)', color: '#444'};
    }
    if(percent <= 25) {
      return {bg: 'rgba(139,0,0,0.15)', border: 'rgba(139,0,0,0.45)', color: '#7f1d1d'};
    }
    if(percent <= 50) {
      return {bg: 'rgba(255,0,0,0.12)', border: 'rgba(255,0,0,0.40)', color: '#b91c1c'};
    }
    if(percent <= 75) {
      return {bg: 'rgba(255,152,0,0.15)', border: 'rgba(255,152,0,0.45)', color: '#e65100'};
    }
    return {bg: 'rgba(76,175,80,0.15)', border: 'rgba(76,175,80,0.45)', color: '#2e7d32'};
  }

  // ---------- Поповер: контент ----------
  function buildPopoverContent(data) {
    const root = document.createElement('div');

    if(data.isExpelled) {
      const t = document.createElement('div');
      t.className = '__oat_pop_expelled';
      t.textContent = 'Отчислен (итоговая оценка скрыта)';
      root.appendChild(t);
      return root;
    }

    const stats = getActiveSubgroupStats(data);
    const options = stats.options || [];
    const activeSubgroup = stats.subgroup || '';
    const T = stats.totalCounted || 0;
    const N = stats.nCount || 0;
    const p = getMinAttendancePercent();

    // Допустимое число пропусков, чтобы посещаемость осталась >= p%
    const allowedN = Math.floor(T * (100 - p) / 100);
    const red = Math.min(N, allowedN);
    const yellow = Math.max(0, N - allowedN);
    const grey = Math.max(0, T - N);
    const widthPct = (v) => T > 0 ? (v / T * 100) : 0;
    const needFix = Math.max(0, N - allowedN);

    // Выбор подгруппы: на неё опирается подсчёт в поповере
    let subgroupControl = null;
    if(options.length) {
      const sgBox = document.createElement('div');
      sgBox.className = '__oat_pop_subgroup';

      const sgLab = document.createElement('span');
      sgLab.textContent = 'пг';

      const sgSelect = document.createElement('select');
      sgSelect.className = '__oat_badge_sg_select';
      sgSelect.setAttribute('aria-label', 'Подгруппа для подсчёта посещаемости');
      sgSelect.title = 'Считать посещаемость по выбранной подгруппе' +
        (options.length > 1
          ? `. Занятия без подгруппы (на всю группу) относятся к ${formatSubgroupLabel(options[0])}`
          : '');

      const allOpt = document.createElement('option');
      allOpt.value = '';
      allOpt.textContent = 'Все';
      sgSelect.appendChild(allOpt);
      for(const sg of options) {
        const opt = document.createElement('option');
        opt.value = sg;
        opt.textContent = formatSubgroupLabel(sg);
        sgSelect.appendChild(opt);
      }
      sgSelect.value = activeSubgroup;
      sgSelect.addEventListener('change', () => {
        subgroupFilter = sgSelect.value;
        refreshPopover();
      });

      sgBox.append(sgLab, sgSelect);
      subgroupControl = sgBox;
    }

    const row = document.createElement('div');
    row.className = '__oat_pop_row';

    const left = document.createElement('div');
    left.className = '__oat_pop_left';

    const nEl = document.createElement('div');
    nEl.className = '__oat_pop_n';
    nEl.textContent = `Кол-во Н: ${N}`;
    left.appendChild(nEl);
    if(subgroupControl) left.appendChild(subgroupControl);

    const needEl = document.createElement('div');
    needEl.className = '__oat_pop_need';
    needEl.textContent = `Нужно исправить Н: ${needFix}`;
    if(needFix <= 0) needEl.style.display = 'none';

    row.append(left, needEl);
    root.appendChild(row);

    const bar = document.createElement('div');
    bar.className = '__oat_bar __oat_n_bar';

    const segRed = document.createElement('div');
    segRed.className = '__oat_seg __oat_seg_red';
    segRed.style.width = widthPct(red) + '%';
    if(red > 0) segRed.textContent = String(red);

    const segYellow = document.createElement('div');
    segYellow.className = '__oat_seg __oat_seg_yellow';
    segYellow.style.width = widthPct(yellow) + '%';
    if(yellow > 0) segYellow.textContent = String(yellow);

    const segGrey = document.createElement('div');
    segGrey.className = '__oat_seg __oat_seg_grey';
    segGrey.style.width = widthPct(grey) + '%';

    bar.append(segRed, segYellow, segGrey);
    root.appendChild(bar);

    // Слайдер порога + ручной ввод
    const threshRow = document.createElement('div');
    threshRow.className = '__oat_pop_thresh';

    const lab = document.createElement('span');
    lab.textContent = 'Мин. посещаемость:';

    const range = document.createElement('input');
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.step = '1';
    range.value = String(p);
    range.title = 'Минимальный процент посещаемости для получения оценки';

    const num = document.createElement('input');
    num.type = 'number';
    num.min = '0';
    num.max = '100';
    num.step = '1';
    num.value = String(p);

    const pctSign = document.createElement('span');
    pctSign.textContent = '%';

    let saveTimer = null;
    const saveValue = (val, immediate) => {
      if(immediate) {
        clearTimeout(saveTimer);
        try { chrome.storage.local.set({oatMinAttendancePercent: val}); } catch {}
      } else {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
          try { chrome.storage.local.set({oatMinAttendancePercent: val}); } catch {}
        }, 250);
      }
    };

    const apply = (raw, immediate) => {
      if(raw === '') return;
      const valNum = Number(raw);
      if(!Number.isFinite(valNum)) return;
      const val = Math.max(0, Math.min(100, Math.round(valNum)));
      OAT.settings.minAttendancePercent = val;
      range.value = String(val);
      num.value = String(val);
      updateThresholdUI();
      saveValue(val, immediate);
    };

    range.addEventListener('input', () => apply(range.value, false));
    range.addEventListener('change', () => apply(range.value, true));
    num.addEventListener('input', () => apply(num.value, false));
    num.addEventListener('change', () => apply(num.value, true));

    threshRow.append(lab, range, num, pctSign);
    root.appendChild(threshRow);

    // Проценты по типам с подсчётом (с учётом выбранной подгруппы)
    const entries = Object.entries(stats.typeStats || {});
    if(entries.length) {
      const list = document.createElement('div');
      list.className = '__oat_pop_types';

      entries.forEach(([type, stat], idx) => {
        const x = stat.x || 0;
        const y = stat.y || 0;
        const z = x > 0 ? Math.round((y / x) * 100) : 0;

        const item = document.createElement('div');
        item.className = '__oat_type_item';

        const head = document.createElement('div');
        head.className = '__oat_type_head';

        const nm = document.createElement('span');
        nm.className = '__oat_type_name';
        nm.textContent = type;

        const val = document.createElement('span');
        val.className = '__oat_type_val';
        if(x > 0) {
          val.innerHTML = `<b>${z}%</b> (${y}/${x})`;
        } else {
          val.textContent = '— (0 зан.)';
        }

        head.append(nm, val);

        const tbar = document.createElement('div');
        tbar.className = '__oat_type_bar';

        const fill = document.createElement('div');
        fill.className = '__oat_type_fill';
        fill.style.width = (x > 0 ? z : 0) + '%';
        fill.style.background = TYPE_PALETTE[idx % TYPE_PALETTE.length];

        tbar.appendChild(fill);
        item.append(head, tbar);
        list.appendChild(item);
      });

      root.appendChild(list);
    }

    return root;
  }

  function updateThresholdUI() {
    if(!popoverEl || !activeData || activeData.isExpelled) return;

    const stats = getActiveSubgroupStats(activeData);
    const T = stats.totalCounted || 0;
    const N = stats.nCount || 0;
    const p = getMinAttendancePercent();
    const allowedN = Math.floor(T * (100 - p) / 100);
    const needFix = Math.max(0, N - allowedN);
    const red = Math.min(N, allowedN);
    const yellow = Math.max(0, N - allowedN);
    const grey = Math.max(0, T - N);
    const widthPct = (v) => T > 0 ? (v / T * 100) : 0;

    const needEl = popoverEl.querySelector('.__oat_pop_need');
    if(needEl) {
      needEl.textContent = `Нужно исправить Н: ${needFix}`;
      needEl.style.display = needFix > 0 ? '' : 'none';
    }

    const segRed = popoverEl.querySelector('.__oat_seg_red');
    const segYellow = popoverEl.querySelector('.__oat_seg_yellow');
    const segGrey = popoverEl.querySelector('.__oat_seg_grey');

    if(segRed) {
      segRed.style.width = widthPct(red) + '%';
      segRed.textContent = red > 0 ? String(red) : '';
    }
    if(segYellow) {
      segYellow.style.width = widthPct(yellow) + '%';
      segYellow.textContent = yellow > 0 ? String(yellow) : '';
    }
    if(segGrey) {
      segGrey.style.width = widthPct(grey) + '%';
    }
  }

  function syncThresholdInputs() {
    if(!popoverEl) return;
    const p = getMinAttendancePercent();
    const range = popoverEl.querySelector('input[type="range"]');
    const num = popoverEl.querySelector('input[type="number"]');
    if(range && document.activeElement !== range) range.value = String(p);
    if(num && document.activeElement !== num) num.value = String(p);
    updateThresholdUI();
  }

  function positionPopover(badge) {
    if(!popoverEl) return;

    const r = badge.getBoundingClientRect();
    popoverEl.style.visibility = 'hidden';
    popoverEl.style.left = '0px';
    popoverEl.style.top = '0px';

    const pw = popoverEl.offsetWidth || 300;
    const ph = popoverEl.offsetHeight || 0;

    // Уходим вправо от бейджа
    let left = r.left;
    let top = r.bottom + 6;

    if(left + pw > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - pw - 8);
    }
    if(left < 8) left = 8;

    if(top + ph > window.innerHeight - 8) {
      top = r.top - ph - 6;
      if(top < 8) top = Math.max(8, window.innerHeight - ph - 8);
    }

    popoverEl.style.left = left + 'px';
    popoverEl.style.top = top + 'px';
    popoverEl.style.visibility = 'visible';
  }

  function showPopover(badge) {
    const data = badgeDataMap.get(badge);
    if(!data) return;

    activeBadge = badge;
    activeData = data;

    if(!popoverEl) {
      popoverEl = document.createElement('div');
      popoverEl.className = '__oat_badge_pop';

      popoverEl.addEventListener('click', (e) => e.stopPropagation());

      document.body.appendChild(popoverEl);
    }

    popoverEl.innerHTML = '';
    popoverEl.appendChild(buildPopoverContent(data));
    popoverEl.style.visibility = 'hidden';
    popoverEl.style.display = 'block';
    positionPopover(badge);
  }

  function refreshPopover() {
    if(!popoverEl || !activeBadge || !activeData) return;
    popoverEl.innerHTML = '';
    popoverEl.appendChild(buildPopoverContent(activeData));
    positionPopover(activeBadge);
  }

  function hidePopover() {
    if(popoverEl) {
      popoverEl.remove();
      popoverEl = null;
    }
    activeBadge = null;
    activeData = null;
  }

  // ---------- Рендер ----------
  function renderStudentBadges() {
    const journalTable = document.querySelector('[data-test-id="journal-table"]');
    if(!journalTable) return;

    injectBadgeStyles();

    const counted = OAT.journal.getCountedColumnsForMarks();
    if(!counted) return;

    const thead = journalTable.querySelector('thead');
    const types = thead ? OAT.journal.getColumnTypes(thead) : [];
    const cols = (thead && OAT.journal.getColumnDatesAndIds)
      ? OAT.journal.getColumnDatesAndIds(thead)
      : [];
    const colSubgroups = cols.map((c) => c.subgroup || '');

    // Подгруппы для фильтра в поповере и привязка колонок к ним
    const subgroupOptions = getSubgroupOptions();
    const firstSubgroupNorm = normSubgroupValue(subgroupOptions[0] || '');
    const colBucketKeys = colSubgroups.map((rawSg) => {
      const keys = [''];
      const sgNorm = normSubgroupValue(rawSg);
      for(const opt of subgroupOptions) {
        const optNorm = normSubgroupValue(opt);
        if(sgNorm ? sgNorm === optNorm : (firstSubgroupNorm && optNorm === firstSubgroupNorm)) {
          keys.push(opt);
        }
      }
      return keys;
    });

    const totalCounted = counted.filter(Boolean).length;
    if(totalCounted === 0) {
      hidePopover();
      document.querySelectorAll('.__oat_absence_badge').forEach(b => b.remove());
      document.querySelectorAll('.__oat_expelled_skull').forEach(s => s.remove());
      document.querySelectorAll('.__oat_transferred_icon').forEach(i => i.remove());
      document.querySelectorAll('a.__oat_expelled_name')
        .forEach(a => a.classList.remove('__oat_expelled_name'));
      document.querySelectorAll('[data-test-id^="person_"].__oat_expelled_person')
        .forEach(el => el.classList.remove('__oat_expelled_person'));
      lastBadgesKey = '';
      return;
    }

    const rows = journalTable.querySelectorAll('tbody tr');
    // Определяем "чужой журнал": если во ВСЕХ work-ячейках нет ни одной белой —
    // мы не видим своих оценок и не можем судить об отчислении.
    let anyWhiteWorkCell = false;
    for(const row of rows) {
      const pc = row.querySelector('div[data-test-id^="person_"]');
      if(!pc) continue;
      const sid = (pc.getAttribute('data-test-id') || '').replace('person_', '');
      if(!sid) continue;
      const mcs = row.querySelectorAll(`td[data-test-id^="mark_person_${sid}_work_"]`);
      for(const c of mcs) {
        if(!isGreyCell(c)) { anyWhiteWorkCell = true; break; }
      }
      if(anyWhiteWorkCell) break;
    }
    const canDetectExpelled = anyWhiteWorkCell;

    // Список типов с включённым «Подсчётом» (уникальный, с сохранением порядка)
    const countedTypesList = [];
    const countedSeen = new Set();
    for(const raw of (OAT.settings.countedTypes || [])) {
      const t = String(raw || '').trim();
      if(t && !countedSeen.has(t)) {
        countedSeen.add(t);
        countedTypesList.push(t);
      }
    }

    const badgesData = [];
    const stateKey = [];

    for(const row of rows) {
      const personCell = row.querySelector('div[data-test-id^="person_"]');
      if(!personCell) continue;

      const personTestId = personCell.getAttribute('data-test-id') || '';
      const studentId = personTestId.replace('person_', '');
      if(!studentId) continue;

      const markCells = row.querySelectorAll(
        `td[data-test-id^="mark_person_${studentId}_work_"]`
      );

      const makeTypeStats = () => {
        const ts = {};
        for(const t of countedTypesList) ts[t] = {x: 0, y: 0};
        return ts;
      };
      const subgroupStats = {};
      subgroupStats[''] = { nCount: 0, totalCounted: 0, typeStats: makeTypeStats() };
      for(const sg of subgroupOptions) {
        subgroupStats[sg] = { nCount: 0, totalCounted: 0, typeStats: makeTypeStats() };
      }

      for(let i = 0; i < markCells.length; i++) {
        const cell = markCells[i];
        if(i >= counted.length || !counted[i]) continue;

        const bucketKeys = colBucketKeys[i] || [''];

        // --- Н-ки ---
        if(isAbsentCell(cell)) {
          const skipCovered = !OAT.settings.countCoveredN && cellHasPositiveMark(cell);
          if(!skipCovered) {
            for(const key of bucketKeys) subgroupStats[key].nCount++;
          }
        }

        // --- Проценты по типам (только counted-столбцы и типы из countedSet) ---
        const type = i < types.length ? types[i] : null;
        const typeCounted = !!(type && countedSeen.has(type));
        const hasPositive = typeCounted ? cellHasPositiveMark(cell) : false;

        for(const key of bucketKeys) {
          const st = subgroupStats[key];
          st.totalCounted++;
          if(typeCounted) {
            if(!st.typeStats[type]) st.typeStats[type] = {x: 0, y: 0};
            st.typeStats[type].x++;
            if(hasPositive) st.typeStats[type].y++;
          }
        }
      }

      const allStats = subgroupStats[''];
      const nCount = allStats.nCount;

      // Статистика по типам с подсчётом: { "ОТВ": { x, y }, ... }
      const typeStats = allStats.typeStats;

      let finalCell = row.querySelector('td[data-test-id*="final"], td[data-test-id*="summary"]');
      if(!finalCell) {
        const qCells = row.querySelectorAll('td.qni1O');
        if(qCells.length) finalCell = qCells[qCells.length - 1];
      }

      const finalIsGrey = !!finalCell && isGreyCell(finalCell);

      // Отчислен: итоговая серая, и мы видим свои клетки.
      const isExpelled = canDetectExpelled && finalIsGrey;

      const percent = Math.max(
        0,
        Math.min(100, Math.round(((totalCounted - nCount) / totalCounted) * 100))
      );

      const typeKey = countedTypesList
        .map(t => `${t}:${typeStats[t].x}:${typeStats[t].y}`)
        .join(',');

      stateKey.push(
        `${studentId}:${nCount}:${percent}:${totalCounted}:${isExpelled ? 1 : 0}:${typeKey}`
      );

      const dataObj = {
        studentId,
        nCount,
        totalCounted,
        isExpelled,
        typeStats,
        subgroupStats,
        subgroupOptions,
      };

      badgesData.push({personCell, nCount, percent, isExpelled, dataObj});
    }

    const key = `${subgroupOptions.join(',')}|${stateKey.join('|')}`;
    if(key === lastBadgesKey) return;
    lastBadgesKey = key;

    for(const {personCell, nCount, percent, isExpelled, dataObj} of badgesData) {
      // ---- Основной бейдж (процент или 💀) ----
      let badge = personCell.querySelector('.__oat_absence_badge');
      if(!badge) {
        badge = document.createElement('span');
        badge.className = '__oat_absence_badge';
        badge.style.cssText =
          'display:inline-flex !important;' +
          'align-items:center !important;' +
          'justify-content:center !important;' +
          'position:relative !important;' +
          'flex:0 0 auto !important;' +
          'width:44px !important;' +
          'min-width:44px !important;' +
          'max-width:44px !important;' +
          'overflow:visible !important;' +
          'text-overflow:clip !important;' +
          'white-space:nowrap !important;' +
          'margin:0 4px 0 4px !important;' +
          'padding:1px 0 !important;' +
          'border-radius:4px !important;' +
          'font-size:10px !important;' +
          'font-weight:600 !important;' +
          'vertical-align:middle !important;' +
          'cursor:pointer !important;' +
          'font-family:system-ui,-apple-system,"Segoe UI",sans-serif !important;' +
          'line-height:1.2 !important;' +
          'box-sizing:border-box !important;' +
          'text-align:center !important;';

        badge.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if(activeBadge === badge && popoverEl) {
            hidePopover();
          } else {
            showPopover(badge);
          }
        });

        const sendEl = personCell.querySelector('[data-test-id^="send_message_for_person_"]');
        if(sendEl) {
          sendEl.insertAdjacentElement('beforebegin', badge);
        } else {
          const linkEl = personCell.querySelector('a');
          if(linkEl) linkEl.insertAdjacentElement('afterend', badge);
          else personCell.appendChild(badge);
        }
      }

      badgeDataMap.set(badge, dataObj);

      if(isExpelled) {
        personCell.classList.add('__oat_expelled_person');
        badge.style.background = 'rgba(0,0,0,0.06)';
        badge.style.border = '1px solid rgba(0,0,0,0.25)';
        badge.style.color = '#333';
        badge.textContent = '💀';
      } else {
        personCell.classList.remove('__oat_expelled_person');
        const colors = getBadgeColors(percent);
        badge.style.background = colors.bg;
        badge.style.border = `1px solid ${colors.border}`;
        badge.style.color = colors.color;
        badge.textContent = `${percent}%`;
      }

      // Убираем нативный title, чтобы не дублировать поповер
      badge.removeAttribute('title');

      // Чистим возможные остатки старой логики «переведённых»
      const oldTransfer = personCell.querySelector('.__oat_transferred_icon');
      if(oldTransfer) oldTransfer.remove();

      const oldSkull = personCell.querySelector('.__oat_expelled_skull');
      if(oldSkull) oldSkull.remove();
      const linkEl = personCell.querySelector('a');
      if(linkEl) linkEl.classList.remove('__oat_expelled_name');
    }

    // Если поповер открыт — обновляем его под новые данные
    if(popoverEl && activeBadge) {
      if(!activeBadge.isConnected) {
        hidePopover();
      } else {
        const nd = badgeDataMap.get(activeBadge);
        if(nd) {
          activeData = nd;
          if(!popoverEl.contains(document.activeElement)) {
            popoverEl.innerHTML = '';
            popoverEl.appendChild(buildPopoverContent(nd));
            positionPopover(activeBadge);
          } else {
            updateThresholdUI();
          }
        }
      }
    }
  }

  // ---------- Установка / удаление ----------
  function installStudentBadges() {
    if(window.__oatBadgesInstalled) return;
    window.__oatBadgesInstalled = true;

    let timer = null;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        try {renderStudentBadges();} catch(e) {console.error('[OAT badges]', e);}
      }, 250);
    };
    window.__oatBadgesRebuild = schedule;

    const observer = new MutationObserver((muts) => {
      const pe = popoverEl;
      if(pe && muts.length && muts.every(m => m.target === pe || pe.contains(m.target))) return;
      schedule();
    });
    observer.observe(document.documentElement, {childList: true, subtree: true});

    const onViewportChange = () => {
      if(popoverEl && activeBadge) positionPopover(activeBadge);
    };
    const onKeyDown = (e) => {
      if(e.key === 'Escape' && popoverEl) hidePopover();
    };
    const onDocClick = (e) => {
      if(!popoverEl) return;
      const target = e.target;
      if(target && target.closest && target.closest('.__oat_absence_badge')) return;
      if(popoverEl.contains(target)) return;
      hidePopover();
    };

    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('click', onDocClick, true);

    window.__oatBadgesCleanup = () => {
      observer.disconnect();
      clearTimeout(timer);
      timer = null;
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('click', onDocClick, true);
      hidePopover();
      document.querySelectorAll('.__oat_absence_badge').forEach(b => b.remove());
      document.querySelectorAll('.__oat_expelled_skull').forEach(s => s.remove());
      document.querySelectorAll('.__oat_transferred_icon').forEach(i => i.remove());
      document.querySelectorAll('a.__oat_expelled_name')
        .forEach(a => a.classList.remove('__oat_expelled_name'));
      document.querySelectorAll('[data-test-id^="person_"].__oat_expelled_person')
        .forEach(el => el.classList.remove('__oat_expelled_person'));
      const st = document.getElementById('__oat_badge_style');
      if(st) st.remove();
      lastBadgesKey = '';
      window.__oatBadgesRebuild = null;
    };

    schedule();
  }

  function uninstallStudentBadges() {
    if(window.__oatBadgesCleanup) {
      window.__oatBadgesCleanup();
      window.__oatBadgesCleanup = null;
    }
    window.__oatBadgesInstalled = false;
  }

  OAT.register('badges', {
    install: installStudentBadges,
    uninstall: uninstallStudentBadges,
    isInstalled: () => !!window.__oatBadgesInstalled,
    onStorageChange: (changes) => {
      if(changes && (changes.oatMinAttendancePercent || changes.oatNAllowedPercent)) {
        if(popoverEl && activeData) {
          syncThresholdInputs();
        }
      }
      if(window.__oatBadgesRebuild) window.__oatBadgesRebuild();
    },
  });

  window.__oatInstallStudentBadges = installStudentBadges;
  window.__oatUninstallStudentBadges = uninstallStudentBadges;
  window.__oatIsStudentBadgesInstalled = () => !!window.__oatBadgesInstalled;
})();