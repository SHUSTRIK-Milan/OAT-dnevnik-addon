# oat-dnevnik-addon

Расширение для Chrome/Chromium и Microsoft Edge, упрощающее работу с журналами на
`dnevnik.ru`: сбор списков студентов, подсчёт часов, контроль посещаемости, быстрый
выбор типа занятия, избранные группы, перетаскиваемый разделитель панелей.

---

## Установка

### Chrome / Chromium
1. Скачайте/клонируйте репозиторий.
2. Откройте [`chrome://extensions/`](chrome://extensions/).
3. Включите **Режим разработчика** (тумблер справа сверху).
4. Нажмите **Загрузить распакованное расширение** и выберите папку с проектом
   (ту, где лежит `manifest.json`).
5. При изменениях кода нажимайте **Обновить** (↻) на карточке расширения и
   перезагружайте страницу Дневника (`Ctrl+Shift+R`).

### Microsoft Edge
1. Откройте [`edge://extensions/`](edge://extensions/).
2. Включите **Режим разработчика** (тумблер слева внизу).
3. Нажмите **Загрузить распакованное** и выберите папку с проектом.
4. Обновление — так же, **Обновить** (↻) на карточке расширения.

> Если после правок пропали табы/кнопки в popup — откройте
> [`chrome://extensions/`](chrome://extensions/) (или
> [`edge://extensions/`](edge://extensions/)) → **Errors** у расширения,
> либо консоль страницы `chrome-extension://<ID>/popup/popup.html`.
> Самая частая причина — сломанный граф ES-модулей (например, дубликат
> экспорта в `constants.js`): в ES-модулях падение одного `import` убивает
> весь `popup.js`.

---

## Функции (кратко)

| Функция | Где | Что делает |
|---|---|---|
| Список студентов | шапка таблицы (у «ФИО») | Кнопка «Список»: собирает `title`/имя у всех `._BhZm`, даёт скопировать; переключатель «полное ФИО / краткое имя» |
| Автозакрытие комментария | Настройки / страница журнала | Если открыт `mark_comment_popup` без текста — ставит `.` и сохраняет |
| Быстрый выбор типа занятия | страница журнала, попап работы | Панель кнопок (`ОТВ`, `УР`, `ЛЗ`, `ПРК`, `ЛЕК`); при выборе — подставляет префикс в тему |
| Формат темы | popup → Настройки | Шаблон `[{тип}] {тема}` с плейсхолдерами, можно выключить |
| Тема обязательна | popup → Настройки | Тумблер: учитывать ли занятия без темы при подсчёте часов |
| Подсчёт часов | шапка журнала | Компактная пилюля `84 ч` + `!` с встроенным выпадающим списком подгруппы (`Все` / `1 пг` / `2 пг`); выбор подгруппы сразу пересчитывает итог и разбивку по типам только по её занятиям. По клику на число — поповер: период дат, крупный итог, разбивка по типам, объединённый блок «Замечания» (без часов / без темы) с таблицей и кнопками |
| План часов по типам | попап часов | У каждого типа занятий — поле «План»; отображается `отведено из плана`, `%` и `осталось: N ч` + тонкий прогресс-бар. Если поле пустое — подсчёт не ведётся. План хранится по ключу «предмет + первая цифра группы» |
| Бейджи посещаемости | строки студентов | Бейдж `Y%` (посещаемость). Цвет: ≤10 серый, ≤25 тёмно-красный, ≤50 красный, ≤75 оранжевый, ≤100 зелёный. Поповер открывается по клику на бейдж: `Кол-во Н: X` + `пг:` + выбор подгруппы (`Все` / `1 пг` / `2 пг`), `Нужно исправить Н: N` (если посещаемость ниже минимального порога, по умолчанию 50%), проценты по выбранным типам занятий с учётом этой подгруппы |
| Отчисленные | строки студентов | Если есть ≥1 серая ячейка **и** ≥1 обычная — бейдж `💀`, фон `person_*` серее. Полностью серая строка считается обычной |
| Замечания + «Проставить часы» | попап часов | Замечания по занятиям до текущей даты (с учётом выбранного периода); кнопка «Проставить часы» заполняет часы (по умолчанию 2, настраивается) во все занятия без часов и показывает тост-итог |
| «Скопировать замечания» | попап часов | Таблица замечаний (Группа, Предмет, Преподаватель, Причина `часы`/`тема`, Дата) видна всегда; преподаватель подставляется по подгруппе занятия (`1пг` → 1-й преподаватель из шапки, `2пг` → 2-й и т.д.); в заголовке «Преподаватель» есть кнопка-фильтр (Excel-style: «Выделить все» + чекбоксы по преподавателям), фильтр влияет на видимые строки таблицы, копирование TSV и выгрузку CSV; подряд идущие замечания с одинаковыми преподавателем и причиной объединяются в диапазон дат (`05.12.2026 - 10.12.2026`); кнопка копирует TSV (без заголовка; опция «с заголовком»), «Скачать CSV» сохраняет `.csv` (`;`, BOM UTF-8). Клик по строке — прокручивает и «мигает» жёлтым все строки планирования из диапазона |
| Кнопка «Список» у «ФИО» | шапка таблицы журнала | Квадрат «Список» рядом с «ФИО»: открывается только по клику, закрывается только по клику вне попапа; опция «полное ФИО / краткое имя» |
| Калькулятор часов | вместо виджета «Чаты Сферум» | Компактный сворачиваемый калькулятор в правом нижнем углу: строка текущего выражения, журнал шагов (`2 + 3 = 5`) с очисткой, клавиатурный ввод; `#sferum_chat_widget` скрывается |
| Сворачивание «ДЗ» | планирование (правая панель) | Столбец «Домашнее задание к следующему занятию» сворачивается в узкую полоску с кнопкой «◀» (разворачивание в один клик) + кнопка «Свернуть/Развернуть ДЗ» в шапке планирования. В свёрнутом виде `right-view` становится уже, освобождая место левой таблице. Тумблер в настройках задаёт только состояние по умолчанию при открытии страницы (`oatCollapseHomework`, по умолчанию `true`) |
| Избранные группы | popup → Настройки | Подсветка в `#classes`, панель кнопок сверху, приоритет в `selected-group` (оранжевый фон + `order: -1`), автоскролл к избранным при открытии списка |
| Автоскролл к избранным | popup → Настройки | Тумблер: при открытии `selected-group` список прокручивается к избранным |
| Draggable-разделитель | между `left-view` и `right-view` | Тянем за сепаратор — меняется ширина левой панели, правая забирает остаток. Кнопки `move-left`/`move-right` остаются рабочими, кнопки стилизованы (только SVG, полупрозрачный голубой фон) |
| Подсветка отменённых занятий | правая панель (планирование) | Строки `lesson_planning_row_*` с текстом «отменён» получают лёгкий красный фон |
| Скрытие рекламы | журнал | `.asyncJournalDayWeekBanner` / `.asyncJournalSubjectBanner` и их контейнеры `.rVtWe` / `.t4aup` скрываются |

---

## Архитектура

- **content-скрипты** — IIFE-модули, общаются через `window.__oat` (namespace).
  Каждый модуль имеет `install()`, `uninstall()`, `isInstalled()`, `onStorageChange()`.
- **popup** — ES-модули (`<script type="module">`), без глобального состояния.
  Каждый модуль сам читает/пишет `chrome.storage.local`.
- **Связь popup ↔ страница** — через `chrome.scripting.executeScript` и глобальные
  функции `window.__oatInstall...` / `window.__oatUninstall...` / `window.__oatIs...Installed`.
- **Drag-сепаратор** — `mousedown` → фиксируем ширину левой панели в пикселях,
  `mousemove` пересчитывает ширину, `mouseup` отпускает. Inline-стили сбрасываются
  при клике по кнопкам `move-left` / `move-right`, чтобы родной обработчик Дневника
  снова работал.

---

## Структура файлов

```
oat-dnevnik-addon/
├── manifest.json              # MV3, permissions: activeTab, scripting, clipboardWrite, storage
├── logo128.png
│
├── content/                   # порядок загрузки важен (см. manifest content_scripts.js)
│   ├── core.js                # namespace __oat, settings, loadSettings, register(), installStorageListener, utils
│   ├── journal.js             # даты, типы столбцов, темы, часы, resolveColumnLessons, учтённые столбцы
│   ├── remarks.js             # замечания (без часов/без темы до сегодня), авто-проставление часов, TSV/CSV
│   ├── autoclose.js           # автозакрытие mark_comment_popup
│   ├── workhelper.js          # быстрый выбор кода + formatTheme + applyThemePrefix
│   ├── hours.js               # пилюля часов + попап, скрытие рекламы, подсветка отменённых строк
│   ├── badges.js              # бейджи посещаемости + 💀 отчисленных
│   ├── favorites.js           # избранные группы: #classes, панель, selected-group, автоскролл
│   ├── separator.js           # draggable-разделитель left-view / right-view, стили move-кнопок
│   ├── studentlist.js         # кнопка «Список» у «ФИО» + попап сбора студентов (hover/клик)
│   ├── calculator.js          # компактный «Калькулятор часов» вместо «Чаты Сферум»
│   ├── homeworkcollapse.js    # сворачивание столбца «Домашнее задание к следующему занятию»
│   └── init.js                # оркестратор: loadSettings → install всех модулей
│
└── popup/
    ├── popup.html             # разметка + inline CSS; <script type="module" src="./popup.js">
    ├── popup.js               # entry point: только импорты и вызов init*()
    └── modules/
        ├── constants.js       # DEFAULT_* и CONTENT_FILES
        ├── storage.js         # storageGet / storageSet (Promise-обёртки)
        ├── ui.js              # setStatus, getActiveTab, ensureContent
        ├── shortcuts.js       # редактор oatShortcuts + oatCountedTypes
        ├── favoriteGroups.js  # редактор oatFavoriteGroups
        ├── themeFormat.js     # редактор oatThemeFormat + enabled
        ├── defaultHours.js    # редактор oatDefaultHours (часы по умолчанию)
        ├── toggles.js         # тумблеры AutoClose / WorkHelper / ThemeRequired / AutoScrollFavorites / CountCoveredN
        └── settingsTransfer.js# экспорт/импорт настроек
```

---

## Ключи в `chrome.storage.local`

| Ключ | Тип | Назначение |
|---|---|---|
| `oatShortcuts` | `string[]` | Коды типов занятия (по умолчанию `['ОТВ','УР','ЛЕК','ЛЗ','ПрЗ','ПРК','КОНС']`) |
| `oatThemeFormat` | `string` | Шаблон темы, по умолчанию `'[{тип}] {тема}'` |
| `oatThemeFormatEnabled` | `boolean` | Включён ли префикс темы |
| `oatThemeRequired` | `boolean` | Учитывать ли только занятия с темой при подсчёте часов |
| `oatCountCoveredN` | `boolean` | Считать ли «Н», закрытые оценкой > 2 |
| `oatCountedTypes` | `string[]` | Типы занятий для статистики в поповере бейджа |
| `oatMinAttendancePercent` | `number` | Минимальный процент посещаемости для оценки (по умолчанию `50`) |
| `oatRangeFrom` | `string` | Начало диапазона дат (`YYYY-MM-DD`) |
| `oatRangeTo` | `string` | Конец диапазона дат (`YYYY-MM-DD`) |
| `oatFavoriteGroups` | `string[]` | Избранные группы (названия или ID) |
| `oatAutoScrollFavorites` | `boolean` | Автоскролл `selected-group` к избранным (по умолчанию `true`) |
| `oatDefaultHours` | `number` | Часы по умолчанию для кнопки «Проставить часы» (по умолчанию `2`) |
| `oatStudentListFullNames` | `boolean` | Показывать полное ФИО в «Списке» (по умолчанию `true`; иначе краткое имя) |
| `oatHoursPlan` | `object` | План часов по типам: `{ [предмет]: { [курс = первая цифра группы]: { [тип]: число } } }` |
| `oatCollapseHomework` | `boolean` | Сворачивать столбец «Домашнее задание» в планировании по умолчанию (по умолчанию `true`) |

---

## Публичный API (на странице)

```
window.__oatInstallAutoClose / __oatUninstallAutoClose / __oatIsAutoCloseInstalled
window.__oatInstallWorkHelper / __oatUninstallWorkHelper / __oatIsWorkHelperInstalled
window.__oatInstallHoursBlock / __oatUninstallHoursBlock / __oatIsHoursBlockInstalled
window.__oatInstallStudentBadges / __oatUninstallStudentBadges / __oatIsStudentBadgesInstalled
window.__oatInstallFavoriteGroups / __oatUninstallFavoriteGroups / __oatIsFavoriteGroupsInstalled
window.__oatInstallSeparatorDragger / __oatUninstallSeparatorDragger / __oatIsSeparatorDraggerInstalled
window.__oatInstallStudentList / __oatUninstallStudentList / __oatIsStudentListInstalled
window.__oatInstallCalculator / __oatUninstallCalculator / __oatIsCalculatorInstalled
window.__oatInstallHomeworkCollapse / __oatUninstallHomeworkCollapse / __oatIsHomeworkCollapseInstalled
```

Внутренний namespace:

```
window.__oat
  .settings              // текущие настройки (обновляются storage-слушателем)
  .journal               // normDate, dateKeyDM, dateKeyIso, getColumnDates, getColumnDatesAndIds,
                         // getColumnTypes, getColumnSubgroup, getPlanningRowSubgroup,
                         // collectPlanRowsByDate, collectPlanRowEntriesByDate, isThemeFilled, getLessonHours,
                         // resolveColumnLessons, computeHoursFromJournalTable, getCountedColumnsForMarks
  .remarks               // collectRemarks, getRemarksSummary, buildRemarksTSV, buildRemarksCSV, getRemarksTable,
                         // flashRemark, downloadText, fillHours, setLessonHours,
                         // copyText, getHeaderInfo, getSelectedSubgroup, getTeachers, getTeacherForSubgroup,
                         // splitTeacherNames, filterRemarksByTeachers,
                         // groupRemarks, formatRemarkDateRange, flashRemarks,
                         // getDefaultHours, parseFullDate, parseIsoDate
  .utils                 // sleep, waitFor, escapeRegex
  .favorites             // applyFavoriteHighlight, applyFavoriteDropdown, scrollDropdownToTop
  .modules / .loaded     // реестр модулей и флаг загрузки
  .register(id, mod)     // { install, uninstall, isInstalled, onStorageChange }
```

---

## Ключевые DOM-селекторы (dnevnik.ru)

| Что | Селектор |
|---|---|
| Список студентов (имена) | `._BhZm` (`title` = ФИО) |
| Таблица журнала | `[data-test-id="journal-table"]` |
| Заголовок журнала | `[data-test-id="journal-header"]`, `[data-test-id="new-post-for"]`, `.Ntgtz` |
| Рекламный блок | `.asyncJournalDayWeekBanner`, `.asyncJournalSubjectBanner`, `.rVtWe`, `.t4aup` |
| Строки планирования | `[data-test-id^="lesson_planning_row_"]`, `[data-test-id^="planning_lesson_date_"]` (фолбэк: дата `DD.MM.YYYY` в `td.SV2Hi .MOR_j`) |
| Подгруппа в планировании | `.mPX75` (например `1пг` / `2пг`), фолбэк — `\d+пг` в `td.SV2Hi` |
| Подгруппа в шапке журнала | `thead tr:first-child th .Q3dG6` (`title` / текст: `1пг`, `2пг`); дата колонки — `.kQNgd` |
| Отменённое занятие в планировании | бейдж `.XMCKc` с текстом «отменён» / текст «отменён» в строке `lesson_planning_row_*` |
| Типы работ в `thead` | `[data-test-id^="work_type_"]`, `.Q3dG6` |
| Дата колонки + id урока | `[data-test-id^="lesson_date_"]` (может отсутствовать — тогда колонка сопоставляется со строками планирования по дате и подгруппе) |
| Тема / часы урока | `[data-test-id="edit_lesson_theme_{id}"]`, `[data-test-id="edit_lesson_hours_{id}"]` |
| Редактор темы / часов | `textarea[data-test-id="lesson_title_editor_{id}"]` (тема), `input[data-test-id="lesson_title_editor_{id}"].UBFQh` (часы — тот же префикс!) |
| Комментарий | `[data-test-id="mark_comment_popup"]`, `[data-test-id="mark_comment_save_button"]` |
| Попап работы | `[data-test-id="work-popup"]`, `.KNPV3`, `.Q61ux`, `.f2hTK`, `.Pa_qm`, `.UNaap` |
| Опции выбора | `.JXvyO .oRryc` (работы), `.oRryc[data-test-id="group-list"]` (группы) |
| Ячейки оценок | `td[data-test-id^="mark_person_{studentId}_work_"]`, `.gOWl_`, `.ZLu3X` (серая) |
| Строка студента | `div[data-test-id^="person_"]`, `a` (имя), `[data-test-id^="send_message_for_person_"]` |
| Группа / предмет / преподаватель | `[data-test-id="selected-group"]`, `[data-test-id="selected-subject"]`, `[data-test-id="subject-teachers"] a` (порядок ссылок = порядок подгрупп: `1пг`, `2пг`, …), выбранная подгруппа — `[data-test-id="selected-subgroup"]` |
| Шапка «ФИО» (для кнопки «Список») | `[data-test-id="journal-table"] thead tr:first-child th:first-child` |
| Виджет «Чаты Сферум» (скрывается) | `#sferum_chat_widget` |
| Калькулятор часов | `#__oat_calc_root`, `.__oat_calc_header`, `.__oat_calc_panel`, `.__oat_calc_display` |
| Планирование / «ДЗ» | `[data-test-id="lesson-planning"] table`, `[data-test-id="lesson-planning-import-button"]`; скрытие: `table.__oat_hw_collapsed th:last-child` / `tbody tr > td:last-child`; кнопка `.__oat_hw_toggle_btn` |
| Пустая ячейка часов / темы | `edit_lesson_hours_{id} > a.J2MCp`, `edit_lesson_theme_{id} > a.qJxGJ` («+» / «Добавить тему») |
| Группы на странице журналов | `#classes a[title="Открыть журналы этой группы"]` |
| Dropdown выбора группы | `[data-test-id="selected-group"]` |
| Разделитель панелей | `[data-test-id*="move-left"]`, `[data-test-id*="move-right"]`, `left-view`, `right-view` |
| Кнопки move | `.CUW2P`, `.AptDH` (хэши, но есть `data-test-id` — используем его) |
| Хлебные крошки (для `.UZsOm`) | `[data-test-id="breadcrumbs"]` |
| Кнопка часов / обёртка / попап | `.__oat_hours_block`, `.__oat_hours_wrapper`, `.__oat_hours_popover` |
| Фильтр подгруппы в пилюле часов | `.__oat_hours_sg_select` (внутри `.__oat_hours_block`), кнопка открытия — `.__oat_hours_open` |
| Поповер бейджа посещаемости / фильтр подгруппы | `.__oat_badge_pop`, `.__oat_badge_sg_select`, `.__oat_pop_subgroup` |
| Бейдж / череп / отчисленный | `.__oat_absence_badge`, `.__oat_expelled_skull`, `.__oat_expelled_person` |
| Класс отменённой строки | `.__oat_cancelled_row` |
| Панель избранных групп | `#__oat_fav_groups_bar`, `.__oat_fav_group`, `.__oat_fav_option` |

---

## Как добавить новую функцию на страницу

1. Создать `content/<feature>.js` — IIFE с guard `OAT.loaded['<id>']`.
2. Вызвать `OAT.register('<id>', { install, uninstall, isInstalled, onStorageChange })`.
3. При необходимости выставить `window.__oatInstall...` и экспортировать в `popup/modules/toggles.js`.
4. Добавить файл в `manifest.json → content_scripts.js` (после `journal.js`, до `init.js`).
5. Добавить файл в `popup/modules/constants.js → CONTENT_FILES`.
6. UI — в `popup/popup.html` + модуль в `popup/modules/<feature>.js`.

---

## Как добавить новую настройку

1. Ключ в `storage.local` (например `oatMyFlag`).
2. Дефолт в `content/core.js → OAT.settings` и в `loadSettings()`.
3. Обработка в `installStorageListener()`.
4. Дефолт в `popup/modules/constants.js → DEFAULT_*`.
5. UI в `popup/popup.html` + модуль в `popup/modules/`.

---

## Заметки (для себя и будущих правок)

- **Порядок в `CONTENT_FILES` и `manifest.content_scripts.js` должен совпадать**:
  `core → journal → remarks → autoclose → workhelper → hours → badges → favorites → separator → studentlist → calculator → homeworkcollapse → init`.
- **`popup.js` намеренно пустой** — только импорты и `init*()`.
- **`journal.js` без `install/uninstall`** — это библиотека, регистрируется через
  `OAT.loaded['journal'] = true` без `register()`.
- **Изменения настроек** проходят через `chrome.storage.onChanged` — `core.js`
  рассылает `onStorageChange(changes)` во все модули.
- **Бейдж посещаемости** — без квадратных скобок: `textContent = `${percent}%``.
  Порог задаётся минимальным процентом посещаемости (`oatMinAttendancePercent`, по умолчанию 50).
  Тултип: `Кол-во Н: X` и (если посещаемость ниже порога) `Нужно исправить Н: N`, где
  `allowedN = floor(totalCounted * (100 − p) / 100)`, `N = max(0, nCount − allowedN)`.
  Старый ключ `oatNAllowedPercent` («допустимый % Н») мигрирует как `100 − old`.
- **Отчисленные** — серая ячейка = `.ZLu3X` **или** `getComputedStyle().backgroundColor === 'rgb(229, 234, 240)'` (#e5eaf0).
  Считается отчисленным только если есть **и** серые, **и** хотя бы одна обычная ячейка.
  Полностью серая строка — обычная (серые клетки не идут в «Н»).
- **`isAbsentCell`** = `н`/`n` в `.gOWl_` **или** (фолбэк) текст ячейки `н`/`n`.
  Серые клетки в `isAbsentCell` **не** считаются прогулом — только для детекции отчисленного.
- **Реклама** `.asyncJournal*Banner`, `.rVtWe`, `.t4aup` — скрываем в `hours.js`.
  `margin-bottom: -15px` на `.UZsOm` **не** используем — он перекрывал кнопки шапки.
- **`hours.js`**: кнопка «Проставить часы» скрывается, если журнал read-only (`window.__JOURNAL__INITIAL__STATE__.isReadOnly === true`), у всех «+» в ячейках часов есть класс `s6O6E` (нередактируемое поле: `J2MCp dGmgO s6O6E` против редактируемого `J2MCp dGmgO`) или в таблице планирования нет ячеек `edit_lesson_hours_*`; попап можно перетаскивать за верхнюю ручку `.__oat_popover_drag` (позиция запоминается до перезагрузки страницы, двойной клик по ручке возвращает его к кнопке); попап — ширина `460px` (`max-width: calc(100vw - 24px)`), `position: absolute; right: 0` внутри
  `. __oat_hours_wrapper { position: relative }`. Никаких `getBoundingClientRect`
  и scroll/resize-слушателей — попап сам едет за кнопкой. Если React пересоздал
  шапку, `renderHoursBlock` проверяет `popoverEl.isConnected` и сбрасывает `isOpen`.
- **«Сформировать/Скопировать замечания» / объединение**: `collectRemarks()` возвращает одну
  запись на занятие с массивом `reasons` (`['часы']`, `['тема']` или `['часы','тема']`);
  в таблице/CSV причина пишется через `+` (`часы+тема`).
- **Фильтр подгруппы часов**: селектор `.__oat_hours_sg_select` встроен прямо в пилюлю часов (`.__oat_hours_block`, рядом с кнопкой открытия `.__oat_hours_open`), а не в поповер; список подгрупп собирается из шапки журнала (`.Q3dG6`) и строк планирования (`.mPX75`) через `OAT.journal.getAvailableSubgroups()`. Выбранная подгруппа передаётся в `computeHoursFromJournalTable({ subgroup })`: занятие относится к подгруппе из строки планирования (фолбэк — подгруппа колонки), занятия без подгруппы (на всю группу) считаются в первой подгруппе (как и преподаватель по умолчанию). Меняет итог `data.total`, `byType` и число в пилюле; сбрасывается при смене группы/предмета/курса. Клик по селекту не открывает/не закрывает поповер. Таблица замечаний фильтруется отдельно (по преподавателю).
- **Фильтр подгруппы в бейдже посещаемости**: поповер `badges.js` (`.__oat_badge_pop`) открывается только по клику на бейдж (`.__oat_absence_badge`), а не при наведении; повторный клик по бейджу, клик вне поповера или `Esc` закрывают его. Рядом с «Кол-во Н: X» выводится сокращённая подпись `пг` и селектор `.__oat_badge_sg_select` («Все» / `1 пг` / `2 пг`); выбор подгруппы пересчитывает содержимое поповера (`Кол-во Н`, `Нужно исправить Н`, полосу и проценты по выбранным типам занятий) только по её занятиям. Колонки привязываются к подгруппам через `journal.js → getColumnDatesAndIds`; занятия без подгруппы, как и в часах, относятся к первой подгруппе. Сам бейдж `Y%` в строке студента по-прежнему показывает общую посещаемость.
- **План часов**: хранится в `oatHoursPlan` по ключу `subject → первая цифра названия группы → тип → часы`.
  Пустое поле плана = подсчёт по этому типу не ведётся, отображается просто `X ч`.
- **`hours.js` / «Замечания»**: отдельного блока «Пропущено» больше нет — он объединён
  с «Замечаниями». `computeHoursFromJournalTable` по-прежнему возвращает `skipped*`,
  но в попапе используется `OAT.remarks.getRemarksSummary()` (учитывает период, дату ≤ сегодня,
  отменённые исключены). Таблица замечаний строится всегда; клик по строке вызывает
  `OAT.remarks.flashRemark(id)` — скролл + CSS-анимация `__oat_row_flash` (жёлтое «мигание»).
- **`hours.js` / подсветка отменённых**: `renderCancelledRows()` навешивает
  `.__oat_cancelled_row` на `tr[data-test-id^="lesson_planning_row_"]`, если в
  `textContent` есть `отмен[её]н`. В `cleanup` классы снимаются.
- **`journal.js` / `resolveColumnLessons`**: для каждой колонки сначала пробуем
  `lessonId` из шапки (`lesson_date_{id}`), если у него есть часы — берём его;
  иначе — неиспользованный id из планирования для этой даты **с той же подгруппой**
  (`.Q3dG6` в `thead` ↔ `.mPX75` в строке планирования) и с часами; если строки
  этой подгруппы на дату есть, но без часов — не подменяем её строкой другой
  подгруппы; иначе — fallback (id из шапки или первый неиспользованный). Это лечит
  дубли дат/подгрупп, когда вторая колонка имеет «новый» id, а планирование — старый.
- **Подгруппы и преподаватели**: в шапке `subject-teachers` ссылки идут в порядке
  подгрупп (`1пг` → первый преподаватель, `2пг` → второй). `remarks.js` берёт
  подгруппу из `.mPX75` строки планирования (`getPlanningRowSubgroup`), а в
  TSV/CSV/таблице замечаний для каждой строки подставляет преподавателя через
  `getTeacherForSubgroup(subgroup)`. Если подгруппа не указана (занятие на всю
  группу) или её номер не найден — ведущим считается первый преподаватель.
  `getHeaderInfo()` теперь возвращает также `teachers` (массив) и `subgroup`
  (из `selected-subgroup`), `teacher` — все преподаватели через запятую.
- **Доступ только к одной подгруппе**: строки планирования могут быть read-only
  или без `data-test-id` у ячеек. `getLessonHours` и `isThemeFilled` имеют
  фолбэк на текст ячеек строки (`td.w0cCl` / 4-й `td`), а дата строки планирования
  читается не только из `planning_lesson_date_*`, но и из `td.SV2Hi` (регулярка
  `DD.MM.YYYY`). Отменённой строка считается только если бейдж `.XMCKc` (или
  текст строки) действительно содержит «отменён» — раньше любой `.XMCKc` в строке
  безусловно исключал её из замечаний.
- **Draggable-разделитель**: левая панель `flex: 0 0 auto; width: Npx`,
  правая `flex: 1 1 auto; min-width: 0`, сепаратор `flex: 0 0 auto` без
  `min-width` (иначе «пропадает»). При клике по `move-left`/`move-right` inline-стили
  сбрасываются (`clearInlineStyles` в фазе capture), чтобы обработчик Дневника
  снова мог менять `flex` классами.
- **Кнопки `move-left`/`move-right`**: только SVG (текст скрыт `font-size: 0`),
  полупрозрачный голубой фон (`rgba(47,128,237,0.2)`), `fill: currentColor`
  для перекраски белого SVG, `writing-mode: horizontal-tb` — перебивает
  `vertical-rl` Дневника.
- **Автоскролл `selected-group`** — по клику на `[data-test-id="selected-group"]`
  серией таймаутов (0…900 мс). Скролл-контейнер ищется вверх по DOM с
  `overflow-y: auto|scroll|overlay` и `scrollHeight > clientHeight`.
  Отключается `oatAutoScrollFavorites`.
- **Хэши CSS-классов (`CUW2P`, `AptDH`, `_BhZm`, `_04qW`, `M04OW`) — волатильны**:
  при редизайне Дневника могут поменяться. Везде, где возможно, используем
  `data-test-id`, семантические классы (`.asyncJournal*Banner`, `.journal-actions`)
  и `:has()`. Там, где без хэша никак (`.gOWl_`, `.kQNgd`, `.Q3dG6`, `.Ntgtz`,
  `.UZsOm`, `.KNPV3`, `.Q61ux`, `.f2hTK`), оставлены фолбэки.
- **ES-модули popup**: если один `import` не резолвится (нет файла / нет экспорта в
  `constants.js`) — весь `popup.js` падает, табы и кнопки «мёртвые». Проверять в
  консоли `chrome-extension://<ID>/popup/popup.html` или в
  [`chrome://extensions/`](chrome://extensions/) → Errors.