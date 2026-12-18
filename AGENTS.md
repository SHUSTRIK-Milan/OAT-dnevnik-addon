# AGENTS.md — памятка для AI-агентов

Проект: **OAT** — расширение Chrome/Edge (Manifest V3) для `dnevnik.ru`.
Задача: упрощать работу с журналами (часы, замечания, посещаемость, избранные группы,
планирование). Пользователь — русскоязычный, интерфейс и ответы — по-русски.

## Главные правила

- **Отвечай по-русски.** Тексты интерфейса, комментарии и сообщения — на русском.
- **Не ломай существующее поведение.** Правки делай точечно, в стиле окружающего кода.
- **Пользователь сам проверяет результат в браузере.** Не запускай Python-тесты и
  тяжёлую автоматизацию без явной необходимости. Для JS достаточно `node --check`.
- **Коммиты — только по запросу пользователя.** Push пользователь тоже делает сам
  (в окружении может не быть доступа к GitHub). Не делай `git push`.
- **README.md — источник правды по функциям и DOM.** При изменении поведения, API,
  селекторов или настроек обновляй `README.md`.
- Не трогай пользовательские изменения в рабочем дереве. Новые функции не должны
  конфликтовать с уже внесёнными правками.

## Сборка и проверка

Сборки, `package.json` и тестового фреймворка нет: файлы расширения загружаются как есть.

- Синтаксис изменённого JS: `node --check content/<file>.js` (и `popup/...`).
- JSON: `node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8'))"`.
- Ручная проверка: `chrome://extensions/` → «Обновить» у расширения → `Ctrl+Shift+R`
  на странице Дневника.
- Сохранённые HTML журналов могут содержать старые инъекции расширения
  (`#__oat_*_style`, `.__oat_hours_wrapper`, старый попап) — при отладке по такому
  HTML их нужно удалять.
- В репозитории есть `.bak`-файлы (`content.js.bak`, `manifest.json.bak` и т.д.) —
  это не активные файлы расширения, не редактируй их без причины.

## Архитектура

### Content-скрипты

IIFE-модули, общаются через `window.__oat`:

```js
(() => {
  const OAT = window.__oat;
  if (!OAT || OAT.loaded['<id>']) return;
  // ...
  OAT.register('<id>', { install, uninstall, isInstalled, onStorageChange });
  window.__oatInstall... = install;
  window.__oatUninstall... = uninstall;
  window.__oatIs...Installed = isInstalled;
  OAT.loaded['<id>'] = true; // если регистрация не через register()
})();
```

- Порядок загрузки в `manifest.json → content_scripts[0].js` и
  `popup/modules/constants.js → CONTENT_FILES` **должен совпадать**:
  `core → journal → remarks → autoclose → workhelper → hours → badges → favorites →
  separator → studentlist → calculator → homeworkcollapse → init`.
- `content/init.js` — оркестратор: `loadSettings()` → `install` всех модулей.
- `content/core.js` — namespace `OAT`, `settings`, `loadSettings()`, `register()`,
  `installStorageListener()` (рассылает `onStorageChange` всем модулям), `OAT.utils`.
- `content/journal.js` — библиотека без install/uninstall: даты, типы колонок,
  подгруппы, темы, часы, `resolveColumnLessons`, `computeHoursFromJournalTable`,
  `getCountedColumnsForMarks`. Подключается напрямую через `OAT.loaded['journal']`.
- `content/remarks.js` — библиотека замечаний: `collectRemarks`, `getRemarksSummary`,
  `getRemarksTable`, TSV/CSV, `fillHours`, `flashRemarks`, определение преподавателя
  по подгруппе.
- `content/hours.js` — пилюля часов в шапке журнала (встроенный выбор подгруппы
  `__oat_hours_sg_select`) + попап (период, итог, план по типам, замечания,
  фильтр преподавателя, drag попапа).
- Остальные модули: `autoclose.js`, `workhelper.js`, `badges.js` (бейджи
  посещаемости, 💀, click-поповер с фильтром подгруппы и процентами по типам),
  `favorites.js`, `separator.js`, `studentlist.js`, `calculator.js`,
  `homeworkcollapse.js`.

### Popup

- `popup/popup.html` + `popup/popup.js` — ES-модули (`<script type="module">`).
- `popup/popup.js` намеренно содержит только импорты и вызовы `init*()`.
- Модули в `popup/modules/`: `constants.js`, `storage.js`, `ui.js`, `shortcuts.js`,
  `favoriteGroups.js`, `themeFormat.js`, `defaultHours.js`, `toggles.js`,
  `settingsTransfer.js`.
- **Осторожно с графом импортов:** падение одного `import` (нет файла, дубликат
  экспорта) убивает весь `popup.js`, и в popup «пропадают» табы/кнопки.

### Связь popup ↔ страница

`chrome.scripting.executeScript` вызывает глобальные
`window.__oatInstall...` / `window.__oatUninstall...` / `window.__oatIs...Installed`
(в `popup/modules/ui.js → ensureContent`).

## Настройки

- Все ключи в `chrome.storage.local` начинаются с `oat` (`oatRangeFrom`, `oatHoursPlan`,
  `oatDefaultHours`, `oatMinAttendancePercent` и т.д.). Полный список — в `README.md`.
- Добавление настройки:
  1. дефолт в `content/core.js → OAT.settings` и `loadSettings()`;
  2. обработка в `installStorageListener()`;
  3. дефолт в `popup/modules/constants.js` (если используется в popup);
  4. UI в `popup/popup.html` + модуль в `popup/modules/`;
  5. запись в `README.md`.
- Экспорт/импорт настроек (`settingsTransfer.js`) автоматически берёт все ключи
  с префиксом `oat`, отдельной регистрации не требует.

## Договорённости по предметной области

- **Подгруппы:** в шапке журнала — `.Q3dG6` (текст/`title` вида `1пг`, `2пг`) в
  `thead tr:first-child th`; в строке планирования — `.mPX75` рядом с датой.
  Нормализация — `journal.js → normSubgroup`.
- **Преподаватели:** ссылки в `[data-test-id="subject-teachers"]` идут в порядке
  подгрупп: `1пг` → первый преподаватель, `2пг` → второй и т.д. Если подгруппа не
  указана/не распознана — считается первый преподаватель (`teachers[0]`).
- **Подсчёт часов:** `computeHoursFromJournalTable({ subgroup })`. Выпадающий список
  подгруппы (`Все` / `1 пг` / `2 пг`) встроен в саму пилюлю часов
  (`.__oat_hours_sg_select`), а не в поповер. При выбранной подгруппе занятие
  определяется по подгруппе строки планирования (фолбэк — подгруппа колонки);
  занятия без подгруппы (на всю группу) относятся к первой подгруппе.
  Смена группы/предмета/курса сбрасывает фильтр подгруппы. Клик по селекту не
  должен открывать/закрывать поповер.
- **Бейджи посещаемости (`badges.js`):** `Y%` на строке студента — общая
  посещаемость; поповер (`.__oat_badge_pop`) открывается только по клику на
  бейдж (повторный клик/клик вне/`Esc` закрывают). В поповере есть селектор
  подгруппы `.__oat_badge_sg_select` («Все» / `1 пг` / `2 пг`) рядом с подписью
  `пг` и «Кол-во Н», который пересчитывает `Кол-во Н`, `Нужно исправить Н`,
  полосу и проценты по выбранным типам занятий (`OAT.settings.countedTypes`)
  только по занятиям этой подгруппы. Колонки привязываются к подгруппам через
  `getColumnDatesAndIds`; пустая подгруппа относится к первой.
- **Замечания:** занятия до сегодняшней даты без часов/темы, кроме отменённых;
  учитывается период `oatRangeFrom` / `oatRangeTo`. Подряд идущие замечания с
  одинаковыми преподавателем и причиной объединяются в диапазон дат. В TSV/CSV
  причина пишется через `+` (`часы+тема`).
- **Фильтр преподавателя** в таблице замечаний — Excel-style (чекбоксы, «Выделить
  все»), влияет на видимые строки, TSV и CSV; сбрасывается при смене
  группы/предмета/курса.
- **Права на часы:** кнопка «Проставить часы» скрывается, если
  `window.__JOURNAL__INITIAL__STATE__.isReadOnly === true`, у всех «+» в ячейках часов
  есть класс `s6O6E`, или в таблице планирования нет ячеек `edit_lesson_hours_*`.
- **Попап часов** перетаскивается за `.__oat_popover_drag`, позиция живёт до
  перезагрузки, двойной клик/кнопка `↺` возвращают к пилюле.

## Стиль кода и DOM

- Отступы — 2 пробела; точки с запятой; в основном `function`-декларации и IIFE.
- Пользовательские классы/идентификаторы расширения: `__oat_*` (стили —
  `#__oat_*_style`). Не переиспользуй хэши Дневника без необходимости.
- Приоритет селекторов: `data-test-id` и семантические классы; хэши (`Q3dG6`,
  `mPX75`, `kQNgd`, `w0cCl` и т.п.) — с фолбэками, они волатильны при редизайне.
- После изменения DOM Дневника модули обычно перерисовываются через
  `MutationObserver` с задержкой ~250 мс (см. `hours.js`, `badges.js`).
- Не удаляй и не переименовывай публичные функции `OAT.*` и `window.__oat*` без
  обновления `README.md` и всех вызовов.
- Сохраняй CRLF-концы строк файлов; не переформатируй файлы целиком.

## Где искать при правках

- Часы, итог, разбивка по типам, план, подгруппа, попап — `content/hours.js`.
- Сопоставление колонок журнала с уроками, подгруппы, расчёт часов, учтённые
  столбцы — `content/journal.js`.
- Замечания, преподаватели, TSV/CSV, проставление часов — `content/remarks.js`.
- Бейджи посещаемости и отчисленные — `content/badges.js`.
- Сворачивание ДЗ и кнопка в шапке планирования — `content/homeworkcollapse.js`.
- Настройки popup, тумблеры, импорт/экспорт — `popup/modules/*`, `popup/popup.html`.

Перед началом правок полезно прочитать `README.md` (функции, API, селекторы,
заметки о подводных камнях) и `git log --oneline -10` для контекста последних
изменений.
