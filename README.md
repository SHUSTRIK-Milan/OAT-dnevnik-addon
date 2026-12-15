# oat-dnevnik-addon

Расширение для Chrome/Chromium, которое упрощает работу с журналами на `dnevnik.ru`:
сбор списков студентов, подсчёт часов, контроль посещаемости, быстрый выбор типа занятия,
избранные группы.

---

## Функции (кратко)

| Функция | Где | Что делает |
|---|---|---|
| Список студентов | popup → «Список студентов» | Собирает `title` у всех `._BhZm` на странице, даёт скопировать |
| Автозакрытие комментария | popup → Настройки / страница журнала | Если открыт `mark_comment_popup` без текста — ставит `.` и сохраняет |
| Быстрый выбор типа занятия | страница журнала, попап работы | Панель кнопок с кодами (`ОТВ`, `УР`, `ЛЗ`, `ПРК`, `ЛЕК`); при выборе — подставляет префикс в тему |
| Формат темы | popup → Настройки | Шаблон `[{тип}] {тема}` с плейсхолдерами `{тип}` / `{тема}`, можно выключить |
| Тема обязательна | popup → Настройки | Тумблер: учитывать ли занятия без темы при подсчёте часов |
| Подсчёт часов | журнал → `journal-header` | Синий бейдж: всего часов + разбивка по типам; диапазон дат через два `input[type=date]` |
| Бейджи посещаемости | журнал → строки студентов | Бейдж `Y%` (посещаемость), цвет по градации: ≤10 серый, ≤25 тёмно-красный, ≤50 красный, ≤75 оранжевый, ≤100 зелёный; тултип «Кол-во Н: X» |
| Отчисленные | журнал → строки студентов | Если есть серая ячейка (`ZLu3X` / фон `#e5eaf0`) — 💀 после имени + серый фон имени |
| Избранные группы | popup → Настройки | Список названий/ID групп; на странице журналов: подсветка в `#classes`, панель кнопок сверху, приоритет (оранжевый фон) в `selected-group` |

---

## Архитектура

- **content-скрипты** — обычные IIFE-модули, общаются через `window.__oat` (namespace).
  Каждый модуль имеет `install()`, `uninstall()`, `isInstalled()`, `onStorageChange()`.
- **popup** — ES-модули (`<script type="module">`), без глобального состояния.
  Каждый модуль сам читает/пишет `chrome.storage.local`.
- **Связь popup ↔ страница** — через `chrome.scripting.executeScript`
  и глобальные функции `window.__oat*` (см. ниже).

---

## Структура файлов

```
oat-dnevnik-addon/
├── manifest.json              # MV3, permissions: activeTab, scripting, clipboardWrite, storage
├── logo128.png
│
├── content/                   # порядок загрузки важен (см. manifest content_scripts.js)
│   ├── core.js                # namespace __oat, settings, loadSettings, register(), installStorageListener, utils
│   ├── journal.js             # общие хелперы таблицы: даты, типы столбцов, темы, часы, учтённые столбцы
│   ├── autoclose.js           # автозакрытие mark_comment_popup
│   ├── workhelper.js          # быстрый выбор кода + formatTheme + applyThemePrefix
│   ├── hours.js               # блок часов в journal-header + контролы диапазона дат
│   ├── badges.js              # бейджи посещаемости + 💀 отчисленных
│   ├── favorites.js           # избранные группы: #classes, панель, selected-group
│   └── init.js                # оркестратор: installStorageListener() → loadSettings() → install() всех модулей
│
└── popup/
    ├── popup.html             # разметка + inline CSS; <script type="module" src="./popup.js">
    ├── popup.js               # entry point: только импорты и вызов init*()
    └── modules/
        ├── constants.js       # DEFAULT_* и CONTENT_FILES (список файлов для инъекции)
        ├── storage.js         # storageGet / storageSet (Promise-обёртки)
        ├── ui.js              # setStatus, getActiveTab, ensureContent
        ├── tabs.js            # переключение вкладок popup
        ├── students.js        # кнопки «Собрать» / «Копировать»
        ├── shortcuts.js       # редактор oatShortcuts
        ├── favoriteGroups.js  # редактор oatFavoriteGroups
        ├── themeFormat.js     # редактор oatThemeFormat + переключатель enabled
        └── toggles.js         # тумблеры AutoClose / WorkHelper / ThemeRequired
```

---

## Ключи в `chrome.storage.local`

| Ключ | Тип | Назначение |
|---|---|---|
| `oatShortcuts` | `string[]` | Коды типов занятия (по умолчанию `['ОТВ','УР','ЛЗ','ПРК','ЛЕК']`) |
| `oatThemeFormat` | `string` | Шаблон темы, по умолчанию `'[{тип}] {тема}'` |
| `oatThemeFormatEnabled` | `boolean` | Включён ли префикс темы |
| `oatThemeRequired` | `boolean` | Учитывать ли только занятия с темой при подсчёте часов |
| `oatRangeFrom` | `string` | Начало диапазона дат для подсчёта часов (`YYYY-MM-DD`) |
| `oatRangeTo` | `string` | Конец диапазона дат (`YYYY-MM-DD`) |
| `oatFavoriteGroups` | `string[]` | Избранные группы (названия или ID) |

---

## Публичный API (на странице)

Устанавливаются content-скриптами, вызываются из popup через `chrome.scripting.executeScript`:

```
window.__oatInstallAutoClose / __oatUninstallAutoClose / __oatIsAutoCloseInstalled
window.__oatInstallWorkHelper / __oatUninstallWorkHelper / __oatIsWorkHelperInstalled
window.__oatInstallHoursBlock / __oatUninstallHoursBlock / __oatIsHoursBlockInstalled
window.__oatInstallStudentBadges / __oatUninstallStudentBadges / __oatIsStudentBadgesInstalled
window.__oatInstallFavoriteGroups / __oatUninstallFavoriteGroups / __oatIsFavoriteGroupsInstalled
```

Внутренний namespace:

```
window.__oat
  .settings            // текущие настройки (обновляются storage-слушателем)
  .journal             // normDate, dateKeyDM, dateKeyIso, getColumnDates, getColumnTypes,
                       // collectPlanRowsByDate, isThemeFilled, getLessonHours,
                       // computeHoursFromJournalTable, getCountedColumnsForMarks
  .utils               // sleep, waitFor, escapeRegex
  .modules / .loaded   // реестр модулей и флаг загрузки
  .register(id, mod)   // { install, uninstall, isInstalled, onStorageChange }
```

---

## Ключевые DOM-селекторы (dnevnik.ru)

| Что | Селектор |
|---|---|
| Список студентов (имена) | `._BhZm` (`title` = ФИО) |
| Таблица журнала | `[data-test-id="journal-table"]` |
| Заголовок журнала | `[data-test-id="journal-header"]`, `.Ntgtz`, `[data-test-id="new-post-for"]` |
| Строки планирования | `[data-test-id^="lesson_planning_row_"]`, `[data-test-id^="planning_lesson_date_"]` |
| Типы работ в `thead` | `[data-test-id^="work_type_"]`, `.Q3dG6` |
| Тема / часы урока | `[data-test-id="edit_lesson_theme_{id}"]`, `[data-test-id="edit_lesson_hours_{id}"]` |
| Редактор темы | `textarea[data-test-id="lesson_title_editor_{id}"]` |
| Комментарий | `[data-test-id="mark_comment_popup"]`, `[data-test-id="mark_comment_save_button"]` |
| Попап работы | `[data-test-id="work-popup"]`, `.KNPV3`, `.Q61ux`, `.f2hTK`, `.Pa_qm`, `.UNaap` |
| Опции выбора | `.JXvyO .oRryc` (для работ), `.oRryc[data-test-id="group-list"]` (для групп) |
| Ячейки оценок | `td[data-test-id^="mark_person_{studentId}_work_"]`, `.gOWl_`, `.ZLu3X` (серый) |
| Строка студента | `div[data-test-id^="person_"]`, `div._AUCq`, `a._BhZm`, `[data-test-id^="send_message_for_person_"]` |
| Группы на странице журналов | `#classes a[title="Открыть журналы этой группы"]` |
| Dropdown выбора группы | `[data-test-id="selected-group"]` |
| Отступ шапки | `.UZsOm` (margin-bottom: -15px) |

---

## Как добавить новую функцию на страницу

1. Создать `content/<feature>.js` — IIFE с guard `OAT.loaded['<id>']`.
2. Вызвать `OAT.register('<id>', { install, uninstall, isInstalled, onStorageChange })`.
3. При необходимости выставить `window.__oatInstall...` и экспортировать в `popup/modules/toggles.js`.
4. Добавить файл в `manifest.json → content_scripts.js` (порядок: после `journal.js`, до `init.js`).
5. Добавить файл в `popup/modules/constants.js → CONTENT_FILES`.
6. Добавить UI в `popup/popup.html` и модуль `popup/modules/<feature>.js`.

---

## Как добавить новую настройку

1. Ключ в `storage.local` (например `oatMyFlag`).
2. Дефолт в `content/core.js → OAT.settings` и в `loadSettings()`.
3. Обработка в `installStorageListener()`.
4. Дефолт в `popup/modules/constants.js → DEFAULT_*`.
5. UI в `popup/popup.html` + модуль в `popup/modules/`.