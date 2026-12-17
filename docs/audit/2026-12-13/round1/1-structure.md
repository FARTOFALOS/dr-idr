# Аудит DR IDR · 13.12.2026 · блок 1: структура и шум

Аудитор блока 1 из пяти. База: ветка `audit/23-5-2026-12-13`, коммит `ce0d351`. Это `origin/main` `30311dc` (снимок 09.12) плюс каркас аудита.

Ограничения работы:
- В `/home/claude/dr-idr` я только читал: `cat`, `grep`, `git grep`, `git show`, `git log`, `git ls-files`, `git check-ignore --no-index`. Ничего не правил.
- Всё, что пишет, делалось в копии `/home/claude/wt-structure` (`cp -a`): там пересобраны все страницы. После сборок `git status --short` в копии пуст, то есть вывод совпал с коммитом байт в байт.
- Вспомогательные скрипты лежат вне репозитория, в `/home/claude/audit-tools-structure/`:

| Скрипт | Что делает |
|---|---|
| `refs.py` → `refs.tsv` | кто на какой файл ссылается |
| `dead2.py` | итеративный поиск никогда не вызываемых функций в бандле |
| `fnrange.py` | диапазон строк функции |
| `reach.py` | достижимость `lab/*` от корней рантайма |

- Рыночных данных (`lab/.runtime`) здесь нет. Всё, что их требует, помечено «здесь не запускается».
- Серверы, лаунчеры, NinjaTrader и TradingView не запускались.

## Сводка (10 строк)

1. Сборки синхронны: 23.5, 24, 22 и sem-v1 пересобраны в копии. `lab/dist` совпадает с коммитом байт в байт.
2. `lab/dist/23-5-cx/` и `lab/dist/23-5-hh/` занимают 2 МБ (28 753 строки). Это устаревшие копии 23.5 без исходников: BUILD235 не совпадает, расхождение 623 и 420 строк. Они пишут в те же ключи localStorage и в тот же журнал, что и 23.5. Вердикт: NEEDS-OPERATOR, при отсутствии закладок — удалить.
3. В исходниках 23.5 нашлось:
   - 16 функций, которые нигде не вызываются (около 176 строк);
   - 2 ветки `if (… false …)` (18 строк);
   - остатки обработчиков и CSS удалённых кнопок `#fsq` и «Авто».

   В экране 24 таких функций нет. Вердикт: CANDIDATE-FOR-REMOVAL.
4. Режим откатов выключен строкой `const pullbackMode = () => false` (790 строк в pullbacks.js и time_sd235.js), но вплетён в живые пути. Убрать его можно только рефакторингом по решению оператора.
5. Три ползунка ⚙ в 23.5 ничего не меняют: `drW`, `sideA`, `bandRise`. Ещё два ключа `DEF` мёртвые: `midDash`, `domLine`.
6. Лаунчеры:
   - Ярлык «DR Lab» (`start-dr-lab.ps1`, порт 8767) поднимает второй `--passive-live-refresh` в той же `lab/.runtime`. Это то самое двойное письмо, которое STATE п.7 считает закрытым.
   - watchdog вызывает лаунчер через пайп (`| Out-String`), хотя AGENTS.md:250 это запрещает.
7. `lab/nt_market_archive_task.ps1` при повторном запуске выключит живую задачу Windows «DR Lab - trade journal». Его комментарий о «both collectors» ложен.
8. `.gitignore` не закрывает:
   - `lab/.q1-pilot/` — README обещает, что папка игнорируется; без правила есть риск нарушить правило 1;
   - `watchdog-dr-lab-23-5.vbs`;
   - `.worktrees/`, `.claude/settings.local.json`;
   - `*.orig`, `*.rej`, `*.patch`.
9. Документы:
   - AGENTS.md ведёт в handoff 24.11, где шаг 2 советует «восстановить из snapshot/working-copy-2026-11-24». Это откат на 2,5 недели.
   - Карты в AGENTS, STACK и STATE не знают 8 модулей.
   - Спецификации 23.5 разбросаны по папкам.
   - Паспорт 23.5 ссылается на 4 теста, которых нет.
10. Вес. Двоичных файлов 124, всего 24,9 МиБ. Крупнейшие:

    | Что | Размер |
    |---|---|
    | галерея линзы 14.10 | 9,4 МБ |
    | 7 неиспользуемых снимков bounds | 1,38 МБ, плюс 1 точный дубль |
    | `meaning/img/22-*.png` | 0,77 МБ |

    Текст наследия (/22/, classic, sem-v1, Q1) весит около 1,0 МБ. Всё перечисленное — NEEDS-OPERATOR.

## Вердикты

- **KEEP** — живое или нужное. Сюда входит всё, что достижимо со страницы 23.5, из `start-dr-lab-23-5.cmd`, автозапуска, watchdog или маршрутов сервера.
- **CANDIDATE-FOR-REMOVAL** — недостижимо, доказано grep'ом. Риск низкий; удалять после пересборки и прогона тестов 23.5 на машине оператора.
- **NEEDS-OPERATOR** — решает оператор: закладки, ярлыки, задачи Windows, замороженные свидетельства, наследие.

Порты, на которые ссылается таблица:

| Порт | Что на нём |
|---|---|
| 8735 | 23.5 (основной экран) |
| 8767 | «DR Lab» |
| 8741 | экран 24 в worktree |
| 8773 | интеграционный стенд |

## Подробная таблица

Пути к исходникам 23.5 сокращены: `S` = `design/sozvezdiya-23-5/src`. Счётчики получены командами из колонки «Доказательство». Сокращение «→ N» означает, что команда вернула N строк или файлов.

### A. `lab/dist`: синхронность сборок и копии

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| A1 | `lab/dist/23-5/` (index.html, d24.js, usage/index.html) | Проверка: совпадает ли сборка с исходниками | В копии `python -B design/sozvezdiya-23-5/src/build.py` → «index.html 39 kB · d24.js 912 kB»; затем `git -C /home/claude/wt-structure status --short` → пусто. BUILD235 = `8152f158dcee` | Главный экран | KEEP (в sync) |
| A2 | `lab/dist/24/` | То же | `design/sozvezdiya-24/src/build.py` → «21 kB · 437 kB», статус чист | Экран 24 (worktree 8741, маршрут /24/), `tests/swpc11.py`, `tests/smoke.py:127` | KEEP (в sync) |
| A3 | `lab/dist/index.html` + `sozvezdiya.js` (/22/) и `lab/dist/sem-v1/` | То же | `design/sozvezdiya-22/src/build.py` → «built/index.html 171 kB · lab/dist/index.html + sozvezdiya.js 140 kB»; `design/sozvezdiya-23/src/build.py` → статус чист | см. E1, E3 | KEEP (в sync); судьба — E1, E3 |
| A4 | `lab/dist/23-5-cx/`, `lab/dist/23-5-hh/` | Копии сборки 23.5 без исходников и без скрипта сборки. Добавлены только в снимке `30311dc` | `git grep -n -e 23-5-cx -e 23-5-hh` (кроме самих папок) → 1 строка: `docs/SNAPSHOT-2026-12-09.md:24` («копии сборки 23.5 тестовых стендов»). `git log -- lab/dist/23-5-cx lab/dist/23-5-hh` → только 30311dc. BUILD235: cx `fa63c756aabf`, hh `d93c50ea5900`, текущая `8152f158dcee`. `diff` d24.js с текущим: 623 (cx) и 420 (hh) изменённых строк. index.html у cx и hh одинаковы и отличаются от 23-5; usage/index.html совпадает с 23-5. Вместе 1 999 595 Б, 28 753 строки | Сервер раздаёт их как статику: `http://127.0.0.1:8735/23-5-cx/` и `/23-5-hh/`. Возможны закладки. **Риск оставить:** на том же origin копии читают и пишут те же ключи (`drlab.d235.cfg`, `drlab.d235.drawings.v1`, `drlab.d235.layout`, `drlab.d235.alerts` …). Их трекер шлёт события в `/api/usage/23-5/events` со старым BUILD235. Открытие копии может переписать настройки и рисунки оператора и засорить журнал | NEEDS-OPERATOR (закладки?), иначе CANDIDATE-FOR-REMOVAL |

### B. Страница 23.5: мёртвый код, флаги, адресные параметры

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| B1 | `S/app.js`: `columnPctW` 352, `columnPctDraw` 353–359, `sideCol` 530, `tpOnStd` 2050–2055, `brightLine` 2193–2203, `projectionFocus` 3065–3079, `areaFromDrag` 4591–4595 (46 строк) | Функции объявлены и нигде не вызываются | Для каждого имени `git grep -n -w ИМЯ -- design/sozvezdiya-23-5/src` → 1 (только объявление). `grep -c -w ИМЯ lab/dist/23-5/d24.js` → 1. `dead2.py lab/dist/23-5/d24.js lab/dist/23-5/index.html` → 1-й раунд (бандл: 354–360, 531, 5093–5098, 5236–5246, 6108–6122, 13230–13234). Динамического вызова нет: модули в одном замыкании, через `window.__d24` эти имена не выдаются | В рантайме нет. Упоминания только в журналах (`meaning/13`). `sideCol` — код-якорь SWPC B03 в `tests/swpc11.py:92`, но тест читает `design/sozvezdiya-24/src` (`SRC`, строка 29), не 23.5 | CANDIDATE-FOR-REMOVAL |
| B2 | `S/integration.js` `phasePanel` 213–220; `S/pullbacks.js` `pbScaleSwitch` 191–192, `pbPanel` 199–226, `pbTodayHtml` 227–234, `pbScalesHtml` 296–303; `S/tp235.js` `tpPanel` 1094–1134, `tpGhostPanel` 1137–1151; `S/sweeps235.js` `swPanel` 206–218; `S/panel.js` `todayFacts` 108–114 (130 строк) | То же | `git grep -n -w` → 1 для `phasePanel`, `pbPanel`, `pbScalesHtml`, `tpPanel`, `tpGhostPanel`, `swPanel`, `todayFacts`. → 2 для `pbScaleSwitch` (191, 205) и `pbTodayHtml` (224, 227): оба вызова внутри мёртвого `pbPanel`, поэтому `dead2.py` нашёл их во 2-м раунде. В бандле экрана 24 `dead2.py` → 0 мёртвых | Нет. `docs/STACK-23-5.md:684` уже отмечает `tpPanel`. `docs/DR-LAB-23-5-TP.md:147` перечисляет `tpGhostPanel` среди кода — эту строку поправить вместе с удалением | CANDIDATE-FOR-REMOVAL |
| B3 | `S/app.js` 2933–2946 `if (on && false) {` и 3182–3185 `if (false && n > o && cfg.domLine > 0 …)` (18 строк) | Отключённые ветки: контур клеток зоны снят 06.10, контур победителя снят 29.10 | `git grep -n -e "&& false)" -e "(false &&" -- design/sozvezdiya-23-5/src design/sozvezdiya-24/src` → 23.5 app.js:2933, 3182; 24 app.js:1720 | Нет | CANDIDATE-FOR-REMOVAL (в 24 — по решению оператора) |
| B4 | `S/app.js` 151–152 (`fsMark` и слушатель `fullscreenchange`), 4869 (`else if (t.id === 'fsq')`); `S/page.html` 60–62 (селекторы `#fsq`) | Элемента `#fsq` нет. Полноэкранный режим живёт на `#fsb` (4852, 4872) | `git grep -n fsq -- design/sozvezdiya-23-5/src` → 5 строк: getElementById, обработчик и CSS. Ни одна не создаёт элемент. `docs/STACK-23-5.md:684` («`#fsq` has CSS but no element») верна до сих пор | Нет: `fsMark` выходит сразу при `!b`. Сам полноэкранный режим (`fsOn`, `fsSet`, `fsAuto`) живой, его не трогать | CANDIDATE-FOR-REMOVAL |
| B5 | `S/app.js` 4900 (обработчик `#auto21`), 4957 (`if (!A.auto …)`); `S/panel.css` 50, 69 (`#apibar .auto`) | Переключатель «Авто» убран 02.12 (`A.auto = true`, 5168), его обработчик и CSS остались | `git grep -n auto21 -- design/sozvezdiya-23-5/src` → 1 (только обработчик; в `#apibar` переключатель не рисуется, 4408–4409). `git grep -n "A\.auto"` → 4: 4900, 4957, 4961, 5168. Ключ `drlab.auto` пишет только мёртвый обработчик | Нет. `schedule()` и `online` (4961) оставить, условие `!A.auto` всегда ложно | CANDIDATE-FOR-REMOVAL |
| B6 | `S/app.js` `DEF` 191 `drW`, 195 `sideA`, 194 `bandRise`; строки ⚙ 277 «DR · толщина», 280 «DR / IDR · цвет стороны активации, %», 271 «Подъём в пустое место, % графика» | Ползунки видны оператору, но на рисунок 23.5 не влияют | `git grep -n -w` по `S` → `drW` 2 (191, 277); `sideA` 4 (195, 280, 529 — комментарий, 530 — только мёртвый `sideCol`); `bandRise` 4 (194, 210, 214 — разовые миграции, 271). Динамических обращений к ним нет: `cfg[...+...]` только `'proj' + ev` (365, 380) и `'vib' + A.inst` (1916). В 24 эти ключи читаются (`drW` 4 строки, `bandRise` 5, 24 app.js:1871) | UI: оператор лишится строк ⚙, которые и так ничего не делают. Старые ключи в `drlab.d235.cfg` безвредны | NEEDS-OPERATOR (убрать строки или подключить к рисунку) |
| B7 | `S/app.js` `DEF` 192 `midDash`, 195 `domLine` | Ключи без чтения | `git grep -n -w midDash -- S` → 1 (только DEF). `domLine` → 3: DEF и мёртвая ветка 3182–3183 | Нет. Строки в ⚙ нет | CANDIDATE-FOR-REMOVAL (вместе с B3) |
| B8 | `S/pullbacks.js` (545 строк), `S/time_sd235.js` (245 строк), `pullbackMode` в app.js, panel.js, matrix235.js | Режим откатов выключен: `const pullbackMode = () => false;` (pullbacks.js:21). `integration.js:15–26` принудительно снимает `trial=pullbacks` и `#mode=pullbacks` | `git grep -c -w pullbackMode -- S` → app.js 6, matrix235.js 1, panel.js 3, pullbacks.js 9, time_sd235.js 8 (всего 27 строк). `requestPullbacks` выходит сразу (pullbacks.js:29–30), поэтому `/api/integration/time-sd` не вызывается; `tests/sweeps235_page.mjs:38` проверяет это. **Но** `pbMapContext` (pullbacks.js:374, переопределён в time_sd235.js:109) вызывается в живых путях app.js:1403, 3844, 4482 (при выключенном режиме возвращает `ctx` как есть), а `zoneHeld` (app.js:937) ветвится на `F._ts`/`F._pb` | Глубокая связность с живыми путями. AGENTS.md:44 — «superseded 26.10, route kept». Серверная часть покрыта `tests/time_sd235.py` и `tests/time_sd235_routes.py` | NEEDS-OPERATOR (вывести режим совсем — рефакторинг с прогоном тестов 23.5; или оставить спящим) |
| B9 | `S/pullbacks.js` 11–16: `#pbscale` и localStorage `drlab.d235.pbscale` | Масштаб влияет только на спящий режим | `git grep -n "PB\.scale" -- S`: все чтения внутри функций режима откатов или веток `F._pb`/`F._ts` (app.js:937) | Адрес `#pbscale` ни в одном ярлыке не встречается (`git grep -n pbscale -- '*.cmd' '*.ps1'` → 0) | NEEDS-OPERATOR (вместе с B8) |
| B10 | `S/app.js` 5164–5165 (комментарий-справка адреса), 5186 (хвост `// &geo=1: geometry for spec/ekran-24` после ~100 пробелов) | Справка устарела: `&mode=path` игнорируется (5172), `&hist=1` нигде не читается | `git grep -n "get('hist')" -- S` → 0. Фактически читаются: `inst session ev view det at area pt lvl col scope zone geo cells hov date` (5169–5190), `win n` (33–34), `anc` (anc235.js:20), `ant` (ant235.js:18), `usage=0` (usage235.js:12), `tp=0`/`tpw` (tp235.js:34), `trial`, `mode=continuations` (integration.js:21–26, continuations.js:253), `pbscale` (pullbacks.js:15) | Нет (комментарий). Единственный адрес из ярлыка — `23-5/#cells=1` (`start-dr-lab-23-5-kletki.cmd`); он читается | CANDIDATE (исправить комментарий, не удалять код) |
| B11 | `S/app.js` 4478–4551 `geoDump` и `&geo=1` (1477, 5185) | Наследство 24: экспорт геометрии для аннотированных спецификаций | Единственный потребитель `spec/ekran-24/tools/shots.py` (`BASE = 'http://127.0.0.1:8767/24/'`, строка 20) снимает экран 24. `git grep -n "geo=1" -- spec tests tools` → только файлы ekran-24 | Достижимо со страницы 23.5 через `&geo=1`, поэтому по правилу консерватизма считается живым | NEEDS-OPERATOR |
| B12 | `S/anc235.js:28` `window.__anc` | Отладочный крючок «for checks from the console» | `git grep -n "__anc\b"` → только бандлы и `docs/STACK-23-5.md:441`; в тестах нет. Для сравнения: `window.__d24` (app.js:5138) используют тесты, проверка окон (app.js:104 — перезагрузка не поднявшихся окон) и `lab/voice_page.mjs:55`; `window.__usage235` (usage235.js:546) — тесты | Дёшево, задокументировано | KEEP |
| B13 | `S/panel.css` 22–23 `.p24-a`, 233–234 `.p24-scope` | CSS без элементов | `git grep -n -e 'p24-a[^-a-z]' -e p24-scope -- 'S/*.js' 'S/*.html'` → 0; динамической сборки имени (`'p24-' +`) нет. `.p24-a` мёртв и в 24 | Нет | CANDIDATE-FOR-REMOVAL |
| B14 | `S/page.html:54` скрывает `#areab, #ev, #mode, .version24, #dayb, #step21, #lay, #cmp22, #refresh21, #back` (`display:none!important`) | 10 элементов верхней панели невидимы, но лежат в DOM | Решение 02.12, коммит `04533ec` («quiet top bar by the usage journal»). Код ими управляет, `tests/continuations235_page.mjs` обращается к `#areab`, `#mode`, `#step21` | Сломает тесты и ветки кода | KEEP (записать в STACK, почему скрыты) |
| B15 | Пары исходников 23.5 и 24 | Почти-дубли | Доля непустых строк файла 23.5, которые дословно (после strip) есть в одноимённом файле 24: panel.js 91 % (475/524), integration.js 84 % (259/310), continuations.js 72 % (186/260), pullbacks.js 64 % (348/544), panel.css 62 % (163/264), app.js 59 % (3033/5174), page.html 55 % (106/194), build.py 45 % (15/33) | Форк сделан намеренно (оператор, 19.10); объединение — отдельная работа | KEEP (см. улучшение S10) |

### C. Python в `lab/`

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| C1 | `lab/live.py` 70–84: `minute_work`, строки 73–74 `if True:` / `if True:` | След правки `91ca2dd` («minute work off the poll»): условия заменены на `True`, отступ остался | `git grep -n "if True:" -- lab` → 2 строки, обе здесь | Поведение не меняется. Это минутная работа: knots и выгрузка hh1 в TradingView. Любая правка `lab/*.py` меняет `runtime_identity` и перезапускает 8735 через watchdog | CANDIDATE (снять отступ, не удалять) |
| C2 | `lab/usage235.py` 186–188 `_ctx_key(e)` | Функция без вызовов; единственная такая верхнеуровневая функция в `lab/*.py` (индекс слов по всему репозиторию) | `git grep -n -w _ctx_key` → 1 (объявление) | Нет | CANDIDATE-FOR-REMOVAL |
| C3 | `lab/knots_backtest.py` (267), `lab/knots_midnight.py` (203) | Исследования 03.12 лежат в `lab/` | `reach.py` от корней (`server.py`, `nt_market_archive.py`, `tv_solo.mjs`, `voice_page.mjs`, `runtime_identity.py`) → «NOT REACHED: anchor235_build.py knots_backtest.py knots_midnight.py nt_market_archive_task.ps1 sweeps235_ref.py trades_task.ps1». Ссылки: `studies/uzly_std_2026_12_03/README.md`, `meaning/07`, `docs/STATE.md`, комментарий в `lab/knots235.py` | **Связь с рантаймом:** `runtime_identity.current()` хэширует `lab/*.py` и `lab/q1/*.py` (runtime_identity.py:10), watchdog смотрит на самый свежий `lab/*.py` (watchdog:59). Правка исследования перезапускает 8735 и включает `SOURCE_CHANGED` на маршрутах integration | KEEP (перенос — улучшение S3) |
| C4 | `lab/anchor235_build.py` | Вне рантайма | Ручной сборщик библиотеки «От этой свечи». Его называет сообщение страницы `anc235.js:48` и `spec/ekran-24/19…md:116` | Без него слой «От этой свечи» не наполнить | KEEP |
| C5 | `lab/sweeps235_ref.py` | Вне рантайма | Эталон для `tests/sweeps235.py` и `tests/sweeps235_page.mjs` | Сломает тесты | KEEP |
| C6 | `lab/engine.py`, `lab/engine_market.py` (25 460 Б, 507 строк) | Наследие | AGENTS.md:187, жёсткое правило 8: «The demo engine stays separate (`--data demo`)». `engine.initialize()` вызывается при каждом старте, `/api/health` отдаёт `engine.VERSION` | Ломает старт сервера | KEEP |

### D. Лаунчеры и задачи Windows

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| D1 | `start-dr-lab-23-5.cmd`/`.ps1`, `autostart-dr-lab-23-5.ps1`, `stop-dr-lab-23-5.cmd`/`.ps1`, `start-dr-lab-23-5-kletki.cmd` | Проверка | Ссылки (файлов, кроме себя): 11, 11, 4, 3, 1, 2. По комментарию в самом `kletki.cmd`, на него указывает ярлык «DR Lab 23.5 - cells»; страница `23-5/#cells=1` | Главный запуск и автозапуск | KEEP |
| D2 | `start-dr-lab.ps1` 104–105 (`.cmd` — ярлык «DR Lab», AGENTS.md:79, 130) | Не лишний: только он строит историю (`build_market.py`, `build_boxes.py`). **Но** запускает `server.py --integration` плюс `--passive-live-refresh` (если не `-HistoryOnly`) из того же checkout и в ту же `lab/.runtime`, что и 8735 | `grep -n passive-live-refresh start-dr-lab.ps1` → 105. STATE.md:69–70: такой же второй писатель (8742) уже давал двойную запись live-файлов, «Only 8735 refreshes them». STACK-23-5.md:248: «the ONLY process that refreshes the live files» | Если оператор щёлкнет «DR Lab» при работающем 23.5, два процесса будут опрашивать TradingView, обновлять свечи, гонять минутную работу (knots, hh1) и запускать голос | NEEDS-OPERATOR (исправление: улучшение S1) |
| D3 | `start-dr-lab-24.cmd` | Комментарий «the working screen since 2026-10-01» устарел. Открывает `/24/` на 8767 из основного checkout, а по STATE.md:26 ярлык «DR Lab 24» — это worktree `ekran-24-r9` на 8741 | Ссылки: 10 файлов (AGENTS, ARCHITECTURE, STACK, design/sozvezdiya-24/README …) | Возможный ярлык; тянет за собой D2 | NEEDS-OPERATOR |
| D4 | `start-dr-lab-integration.cmd`/`.ps1` (8773) | Интеграционный стенд от 15.10; страница по умолчанию `24/#date=2025-12-17…&trial=continuations&mode=continuations&cont=…` | Ссылки: `.cmd` → 1 (`integration/README.md`); `.ps1` → 5 (`.gitattributes`, `integration/pr-dispositions.json`, `integration/pr-review-2026-10-15/units.json`, `integration/update_launcher.py`, свой `.cmd`). Единственный CRLF-файл среди лаунчеров (`git ls-files --eol` → `i/crlf`) | Возможный ярлык | NEEDS-OPERATOR |
| D5 | `stop-dr-lab-integration.ps1` | Ни одной ссылки, нет `.cmd` | `git grep -l -F stop-dr-lab-integration.ps1` → 0 | Парный к D4 | NEEDS-OPERATOR (CANDIDATE, если D4 выводится) |
| D6 | `stop-dr-lab.ps1` 2–3 | Убивает владельца порта 8767 без проверки рабочей копии | Сравнить с `stop-dr-lab-23-5.ps1:6`, где `health.workspace` проверяется | Может остановить чужой сервер (другой worktree на 8767) | KEEP (исправить, улучшение S12) |
| D7 | `watchdog-dr-lab-23-5.ps1` 18–23, 69 | Строка 69 вызывает лаунчер через пайп: `& … start-dr-lab-23-5.ps1 -NoBrowser -Port $Port *>&1 \| Out-String`. `-Register` пишет `watchdog-dr-lab-23-5.vbs` в корень репозитория (строка 18) | AGENTS.md:250–251: «Do not pipe the launcher (… `\| Out-String` in PowerShell): the hidden server inherits the pipe and the command never returns». Задача: каждые 2 мин, `ExecutionTimeLimit 10 min`, `MultipleInstances IgnoreNew` (строка 26). Ссылки на сам watchdog: 1 (SNAPSHOT) | Живая задача Windows; только починка | KEEP (исправить, улучшение S2) |
| D8 | `lab/nt_market_archive_task.ps1` | Разовый скрипт: выключает задачи 'DR Lab - NinjaTrader minute archive' **и** 'DR Lab - trade journal'. Комментарий: «The 23.5 desktop launch now starts both collectors» | `start-dr-lab-23-5.ps1:268` запускает только `nt_market_archive.py --launch-daily`, журнал сделок не запускает. STACK-23-5.md:142–145: задачу журнала «re-enabled after it on purpose». STATE.md:29 — журнал как живая задача. Лаунчеры его не вызывают (`reach.py`) | Повторный запуск молча остановит журнал сделок | NEEDS-OPERATOR (удалить или убрать журнал из списка) |
| D9 | `lab/trades_task.ps1` | Вне рантайма | Регистрирует живую задачу «DR Lab - trade journal» (STACK:142) | Без него задачу не восстановить | KEEP |
| D10 | `integration/update_launcher.py` (15 строк) | Ни одной ссылки. Патчит `start-dr-lab-integration.ps1` заменой строк | `grep -c "24/#trial=pre,arrive,paths'" start-dr-lab-integration.ps1` → 0: искомых строк уже нет. Запуск ничего не заменит, только перезапишет файл (BOM + CRLF) | Нет | CANDIDATE-FOR-REMOVAL |

### E. Наследие

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| E1 | /22/: `lab/dist/index.html` + `sozvezdiya.js` (157 774 Б, 2 203 строки); `design/sozvezdiya-22/` (360 312 Б, 4 543 строки, 11 файлов, включая собранный `built/index.html` 171 kB) | Прежний дизайн | Маршрут `/22` → `/index.html` (server.py:258–259); `/api/cohort` нужен только ему (`git grep -l -F "'/api/cohort"` → design-22 и `lab/dist/sozvezdiya.js`). `tests/smoke.py:135` проверяет синтаксис `dist/sozvezdiya.js` | Нужно править `smoke.py`, маршрут и `/api/cohort` | NEEDS-OPERATOR |
| E2 | classic: `lab/dist/classic.html`, `app.js`, `live.js`, `styles.css` (102 880 Б, 791 строка) | Без исходников и без изменений с `d8f4eb7` (2026-09-28) | Только он использует `/api/query`, `/api/scene`, `/api/spec`. `tests/smoke.py:135` проверяет `dist/app.js` и `dist/live.js` | Править `smoke.py` и три маршрута сервера | NEEDS-OPERATOR |
| E3 | sem-v1: `lab/dist/sem-v1/` (17 189 Б) + `design/sozvezdiya-23/` (18 828 Б) | Прежний вариант | Только он использует `/api/family-v1`; в тестах не упоминается | Маршрут сервера | NEEDS-OPERATOR |
| E4 | Q1: `lab/q1/`, `tests/q1*`, `studies/q1_*`, `studies/kadr_*` (338 947 Б, 7 446 строк, 23 файла) | Пилот 12.10 вне 23.5. Сервер `lab/q1` не импортирует, но `runtime_identity` хэширует `lab/q1/*.py` | `lab/q1/README.md:21–22`, `server.py:3`: `start-q1-pilot.cmd` и `stop-q1-pilot.cmd` (`git ls-files` → нет). Исследования Q1 упоминают только `integration/*`, `meaning/lens/*`, `lab/q1` | Правка Q1 перезапускает 8735 (C3). Замороженные манифесты integration ссылаются на исследования | NEEDS-OPERATOR |
| E5 | Экран 24: `lab/dist/24` + `design/sozvezdiya-24` (2 660 301 Б, 18 871 строка) | Вес | Worktree 8741 («DR Lab 24», STATE.md:26); тесты контракта (`swpc11.py`, `contract_sc11.py`, `smoke.py`); `spec/ekran-24` | Ломает тесты контракта | KEEP |
| E6 | `tests/ui_check.js`, `tests/ui_check21.js` | Проверки UI прежних экранов на 8767: `ui_check.js` — «focus mode, live panel» (classic), `ui_check21.js` — «Созвездия» 21/22 (шапки файлов) | Ссылки: `design/sozvezdiya-22/README.md`, `docs/ARCHITECTURE.md`, `docs/UI_RULES.md` | Вместе с E1 | NEEDS-OPERATOR |

### F. `integration/`

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| F1 | `integration/{port_reference, prepare_continuations, prepare_sources, prepare_time_sd235, preserve_research, update_dispositions}.py` (13–111 строк) | Ни одной ссылки (`refs.tsv`). Разовые подготовительные скрипты | Шапки: «Define the continuation candidate…», «Prepare the separate Time x SD profile…», «Transfer only declared source units from frozen PRs…» | Происхождение замороженных реестров кандидатов. Повторный запуск может переписать закоммиченные данные integration | NEEDS-OPERATOR (провенанс; не запускать) |
| F2 | `integration/pr-heads-before-main.json`, `integration/pr-review-2026-10-15/review-findings.json` | Ни одной ссылки | `refs.tsv` → 0 | Замороженные записи ревью PR | NEEDS-OPERATOR (по умолчанию KEEP) |
| F3 | `integration/reference/lab/semtrace.py` | Лежит в «reference» | Загружается в рантайме: `lab/integration_audit.py` → маршрут `/api/integration/audit`, вызов из `integration.js:296` | Ломает маршрут | KEEP |

### G. Документы и спецификации

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| G1 | `AGENTS.md:13–14` → `handoff/2026-11-24/README.md` («read before touching the working copy») | Handoff 24.11 устарел; шаг 2 опасен | `handoff/2026-11-24/README.md:55–56`: «git status — убедись, что незакоммиченная работа на месте (≈77 строк…). Если её нет — восстанови из snapshot/working-copy-2026-11-24». С 02.12 рабочая копия стала `main` (`f7e718b`), статус чист. Агент, следующий совету, откатит 23.5 на 24.11 | Указатель читают все агенты | NEEDS-OPERATOR (переписать указатель; handoff перевести в историю — улучшение S7) |
| G2 | `handoff/2026-11-24/colors-235/state-colors.patch` | Ни одной ссылки | `refs.tsv` → 0 | Нет (часть истории 24.11) | CANDIDATE (вместе с решением по G1) |
| G3 | `docs/STACK-23-5.md` (состояние 04.12) | Устарел | Строка 248 «the ONLY process» противоречит D2. §4.1 не знает `hh1235`, `clusters235`, `sess90235`, `tvcur235`. Нет watchdog, глаза кластеров, cursor-bridge 8747, `serverlog` | Нет | KEEP (обновить) |
| G4 | Карты `AGENTS.md`, `STACK`, `ARCHITECTURE`, `STATE` | Не знают модулей | Счёт `grep -c` в AGENTS / STACK / ARCH / STATE = 0/0/0/0 у `lab/clusters235.py`, `lab/tv_clusters.mjs`, `lab/serverlog.py`, `lab/sess90.py` (их знает только SNAPSHOT), а также у `lab/knots_midnight.py`, `lab/now24_validate.py`, `lab/nt_market_archive/DrlabMarketHistory.cs`, `lab/trades_report.html` (его читает `trades.py:719`). Карта dist в AGENTS не знает `23-5-cx/`, `23-5-hh/` | Нет | KEEP (дописать — S8) |
| G5 | `spec/ekran-24/README.md` | Называет 24 рабочим экраном на 8767 «DR Lab»; таблица покрывает страницы 01–11, в папке есть до 19 (16–19 — паспорта 23.5) | Чтение файла | Нет | KEEP (обновить — S9) |
| G6 | `spec/ekran-24/17-otkaty-23-5.md` (22 строки) | Заглушка «23.5 · актуальная реализация» со ссылкой на `3847a70` | `git grep -l -F 17-otkaty-23-5.md` → 0 | Нет | CANDIDATE-FOR-REMOVAL |
| G7 | `spec/ekran-23-5-scenariy-stolbika-otkata.md` (15 строк) | Сценарий столбика отката для спящего режима (B8) | Ссылок → 0 | Нет | NEEDS-OPERATOR (вместе с B8) |
| G8 | `spec/ekran-23-5/README.md` (41), `spec/ekran-23-5/time-sd.md` (32), `spec/ekran-23-5/img/` | Паспорта PB-L (22.10) и времени × SD (23.10). Оба отменены решением 26.10 (AGENTS.md:44 «superseded 26.10») | README.md:26–27, 40 называет тесты, которых нет: `profile235_page.mjs`, `pullbacks235_page.mjs`, `shading235_page.mjs`, `constellations235_page.mjs` (проверено `[ -f tests/… ]`). На папку ссылаются `AGENTS.md:151`, `integration/23-5-time-sd-checks.json`, `meaning/13`, G6 | По AGENTS.md:240 «A superseded document is removed», но на папку ссылаются чеки integration | NEEDS-OPERATOR |
| G9 | `spec/NQ-M1-volatility-onset.md` (175 строк) | Черновик 0.2 «для обсуждения» от 09.12 | 1 ссылка (SNAPSHOT); единственный коммит `30311dc` | Работа оператора | NEEDS-OPERATOR |
| G10 | `spec/deep-research-report (15).md`, `(16).md` | Странные имена | На них ссылаются редакции реестра контракта | Переименование ломает контракт | KEEP (не переименовывать) |
| G11 | `design/sozvezdiya-22/README.md` | Устарел: «lab/dist не трогается», ссылки на удалённые `all-designs/make_history.py` и `meaning/04` | Чтение файла | Нет | KEEP (поправить или убрать вместе с E1) |
| G12 | `meaning/README.md` | Индекс без `29-fokus-yacheyki-otkata-23-5.md` и `30-fasety-linij-23-5.md` | Цикл по `meaning/*.md` с `grep -q -F` по `meaning/README.md` → эти два файла отсутствуют | Нет | KEEP (дописать) |
| G13 | `lab/q1/README.md:21–22, 41`, `lab/q1/server.py:3`, `lab/q1/demo.py:15`, `lab/q1/recon.py:6`, `studies/q1_pilot_2026_10_12/README.md:6` | Ложные утверждения: `start-q1-pilot.cmd` существует, `lab/.q1-pilot/` игнорируется | `git check-ignore --no-index -v lab/.q1-pilot/x.json` → не игнорируется. Правила нет и в истории (`git log -S q1-pilot -- .gitignore` → пусто, 251 коммит). `lab/q1` своего `.gitignore` не пишет (в отличие от `anchor235_build.py:53`) | См. I1 | KEEP (исправить вместе с I1) |

### H. Двоичные файлы

Всего 124 отслеживаемых двоичных файла на 26 145 525 Б (24,9 МиБ). `.git` — 89 МБ, рабочее дерево — 44 МБ.

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| H1 | `meaning/lens/2026-10-14-integration/comparison/*.png`: 40 файлов, 9 428 559 Б (вся линза — 70 файлов, 10 367 925 Б) | Крупнейший груз репозитория; галерея сравнения, сделанная своим `tools/compare.mjs` | Каждая PNG названа в `integration/source-manifest.json` (40/40) и в `comparison/index.html`, `report.json` | Замороженное свидетельство; нужна правка манифеста | NEEDS-OPERATOR |
| H2 | `spec/ekran-23-5/img/bounds/`: 1600-hover, 1600-past, 1600-nq-rdr, 1600-nq-witness, 1920-hover, 1920-nq-rdr, 1920-nq-witness (7 из 11, 1 383 655 Б) | Ни одной ссылки | Цикл `git grep -l -F <basename>` → 0 для каждого. Ещё `1920-constellations.png` побайтно равен `1920-bounds.png` (sha1 `5c208ed2a9d4…`, 215 238 Б), оба упоминаются | `integration/23-5-time-sd-checks.json` называет только 1600-bounds и 1920-bounds | CANDIDATE (дубль — NEEDS-OPERATOR вместе с G8) |
| H3 | `meaning/img/22-*.png`: 4 файла, 768 067 Б; `meaning/img/lens4-pole-nq-{odr,rdr}.png`: 216 642 Б | Иллюстрации удалённого `meaning/04-dizajn-22.md` | Ссылки: `meaning/img/annotate.py` и трейс-манифест `integration/reference/trace/catalog/40-manifest.yaml` (`sha256_lf` и `revision` на каждый файл) плюс `build/catalog.json`; lens4-pole — только манифест | Нужна правка трейс-манифеста | NEEDS-OPERATOR |
| H4 | `spec/ekran-24/img/continuations` (4 без ссылок), `integration-first` (14) | Без ссылок из документов | Это выходы тестов (снимки проверок) | Тесты их пишут и сравнивают | KEEP |
| H5 | `studies/m7_claims.log` (26 КБ) | Лог в git | Ссылки: `docs/STRATEGY.md` и трейс-манифест | Свидетельство исследования | KEEP |

### I. `.gitignore` и `.gitattributes`

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| I1 | `lab/.q1-pilot/` | Не игнорируется, хотя 5 мест утверждают обратное (G13). Внутри данные Q1 по сделкам | `git check-ignore --no-index -v lab/.q1-pilot/x.json` → нет совпадения | Без правила: `git add -A` может опубликовать данные (AGENTS, жёсткое правило 1) | Добавить правило (S4) |
| I2 | `watchdog-dr-lab-23-5.vbs` (корень) | Пишется `watchdog -Register` (строка 18) | `git check-ignore` → нет совпадения | Засоряет `git status` у оператора | Добавить правило или писать в `lab/.runtime` (S2) |
| I3 | `.worktrees/`, `.claude/worktrees/`, `.claude/settings.local.json`, `*.orig`, `*.rej`, `*.patch` (игнорируется только `.claude-*.patch`), `*.tmp`, `*~`, `node_modules/`, `.env` | Обычный мусор; worktree у оператора есть (STATE.md:49 `.worktrees/`) | `git check-ignore --no-index` → нет совпадения ни для одного | Отслеживаемых файлов это не касается (`state-colors.patch` останется) | Добавить правила (S4) |
| I4 | `.gitattributes`: `start-dr-lab.ps1 -text whitespace=cr-at-eol` | Правило писалось для CRLF-файла, а файл сейчас LF | `git ls-files --eol` → `i/lf w/lf attr/-text start-dr-lab.ps1`; единственный CRLF — `start-dr-lab-integration.ps1`. Правил для `*.cmd`/`*.ps1` нет. Все `.ps1` с кириллицей имеют BOM; `lab/nt_market_archive_task.ps1` и `lab/trades_task.ps1` без BOM, но в них только ASCII | Нет | KEEP (упорядочить — S5) |

### J. `studies/`

| № | Путь (строки) | Почему подозрение | Доказательство | Риск удаления | Вердикт |
|---|---|---|---|---|---|
| J1 | `studies/{1hh_2026_12_07, uzly_std_2026_12_03, day_profiles_2611.py, forensic_window_2026_09_30, m7_claims.*, main_cluster_2026_10_01, zone_map_3_2026_10_01, scene_continuity_2026_10_15}` | Проверка | Внешних ссылок (`git grep -l -F studies/<имя>`): 3, 4, 3, 11, 3–15, 9, 13, 3 — из `meaning`, `docs`, `integration` | Свидетельства решений | KEEP |
| J2 | `studies/q1_sopostavimost_2026_10_13`, `kadr_2026_10_12`, `q1_pilot_2026_10_12` | Линия Q1 | Ссылки только из `integration/*`, `meaning/lens/*`, `lab/q1` | См. E4 | NEEDS-OPERATOR (вместе с E4) |
| J3 | `studies/palette_2026_12_08/` (`gen.py` 4 886 Б, `karta-sushchnostej.html` 52 242 Б, `panels.html` 38 032 Б) | `gen.py` не запускается: `from colorlib import *`, а `colorlib` в репозитории нет. HTML без ссылок | `git ls-files \| grep -i colorlib` → 0; на папку ссылается 1 файл (SNAPSHOT). Палитра TradingView — отдельный репозиторий (`handoff/2026-11-24/03`) | Работа оператора | NEEDS-OPERATOR |

## Структурные улучшения (не удаления)

**S1. Один писатель live-файлов.** Сделать «только 8735 обновляет live-файлы» инвариантом, а не памятью. Два варианта:
- В `lab/live.py` `start_minute_refresh` брать эксклюзивный файл-замок `lab/.runtime/live/.writer`: `os.open(O_CREAT|O_EXCL)`, внутри pid и порт; замок мёртвого pid считать протухшим. Второй процесс тогда не запускает опрос, голос и минутную работу, а `/api/health` отдаёт `live_writer: {port, pid}`.
- Минимально: убрать `--passive-live-refresh` из `start-dr-lab.ps1:105`. Тогда 8767 читает live-файлы, которые пишет 8735.

**S2. Watchdog без пайпа.** Заменить строку 69 на перенаправление в файл, например `& $launcher -NoBrowser -Port $Port *> $log`, где `$log` = `lab\.runtime\watchdog-launch.log`, и затем читать этот файл. Второй вариант — `Start-Process … -Wait -RedirectStandardOutput $log`. Файл `.vbs` писать в `lab\.runtime\` (уже игнорируется), а не в корень (строка 18).

**S3. Граница рантайма.** Перенести `lab/knots_backtest.py` и `lab/knots_midnight.py` в `studies/uzly_std_2026_12_03/` (с `sys.path.insert(0, 'lab')`), тогда правка исследования не будет перезапускать 8735. Альтернатива: `runtime_identity.current()` хэширует только модули, достижимые от `server.py`; список держать тестом. Сейчас хэшируются все 44 `lab/*.py` и `lab/q1/*.py`.

**S4. `.gitignore`.** Дописать:

```
lab/.q1-pilot/
watchdog-dr-lab-23-5.vbs
.worktrees/
.claude/worktrees/
.claude/settings.local.json
*.orig
*.rej
*.tmp
*~
node_modules/
.env
```

`*.patch` — по решению оператора: `state-colors.patch` отслеживается, ему правило не помешает.

**S5. Окончания строк и BOM.**
- Удалить устаревшее правило `start-dr-lab.ps1 -text whitespace=cr-at-eol`.
- Привести `start-dr-lab-integration.ps1` к LF, как все остальные, либо явно задать `*.cmd text eol=crlf` (cmd.exe надёжнее с CRLF).
- Добавить проверку: каждый `.ps1` с не-ASCII имеет BOM. PowerShell 5.1 без BOM читает файл как ANSI.

**S6. Страж синхронности `lab/dist`.**
- Добавить в четыре `build.py` режим `--check`: собрать в память, сравнить с `lab/dist`, вернуть 1 при расхождении. Вызывать его из `tests/smoke.py`.
- В список проверки синтаксиса `tests/smoke.py:135` добавить `dist/23-5/d24.js`. Сейчас проверяются наследие и 24, а главный экран — нет.

**S7. Вход для агентов.**
- В `AGENTS.md:13–14` заменить указатель на `docs/SNAPSHOT-2026-12-09.md` и `docs/STATE.md`.
- В шапку `handoff/2026-11-24/README.md` добавить: «история; с 02.12 рабочая копия = main; шаг 2 не выполнять».

**S8. Одна карта модулей.** Дописать в карту AGENTS и в STACK §4.1 всё, чего не хватает по G4, плюс:
- модули страницы `hh1235`, `clusters235`, `sess90235`, `tvcur235`;
- watchdog, cursor-bridge 8747, `23-5-cx`/`23-5-hh` (если их оставят).

Дешёвый тест: каждый `lab/*.py`, `lab/*.mjs` и `design/sozvezdiya-23-5/src/*.js` назван в AGENTS или STACK.

**S9. Спецификации 23.5 в одном месте.**
- `spec/ekran-23-5/README.md` сделать индексом действующих паспортов 23.5: `spec/ekran-24/16–19`, `spec/ekran-23-5-polosa-ceny.md`, `docs/DR-LAB-23-5-*.md`.
- Паспорта PB-L и времени × SD пометить как отменённые 26.10 или убрать по AGENTS.md:240.
- В `spec/ekran-24/README.md` расширить таблицу до 12–19 и исправить фразу «рабочий экран».

**S10. Реестр форка 23.5 ↔ 24.** Не сливать: форк намеренный. Завести скрипт, например `tools/fork_diff.py`, или раздел в STACK с таблицей совпадений из B15. Тогда правка в одном дереве будет сверяться с другим. Кандидаты на общий файл, если оператор захочет: `panel.js` (91 %) и `integration.js` (84 %).

**S11. Справка адреса.** Заменить комментарий `app.js:5164–5165` фактическим списком параметров из B10 и то же записать в STACK §4.7. Убрать сдвинутый хвост в строке 5186.

**S12. Тексты и пути лаунчеров.**
- `start-dr-lab-23-5.ps1:33`: баннер «кандидат на смену экрана 24».
- `start-dr-lab-23-5.ps1:50`: Fail «сначала запустите DR Lab 24» → «… DR Lab».
- `start-dr-lab-24.cmd:2`: комментарий про рабочий экран.
- `stop-dr-lab.ps1`: проверка `workspace`, как в `stop-dr-lab-23-5.ps1:6`.
- Путь `%LOCALAPPDATA%\Python\bin\python.exe` зашит в `start-dr-lab-23-5.ps1:36`. Нужен запасной поиск (`Get-Command python`/`py`) с понятным Fail.

**S13. Политика двоичных файлов.** Историю не переписывать. Для новых снимков спецификаций — JPEG или WebP либо меньшая ширина. Крупные замороженные галереи (H1) можно вынести в release-asset с ссылкой из манифеста — по решению оператора.

**S14. Q1 в согласованное состояние.** Одно из двух:
- игнорировать `lab/.q1-pilot/`, вернуть `start/stop-q1-pilot.cmd`, исправить README;
- вывести линию целиком (E4, J2).

## Неуверенно / требует проверки

1. **Закладки на копии.** Есть ли у оператора закладки на `/23-5-cx/` и `/23-5-hh/`, и нужны ли ещё эти «тестовые стенды» (SNAPSHOT:24). Здесь не проверить.
2. **Какие ярлыки реально есть на рабочем столе.** Источники расходятся:

   | Ярлык | Куда ведёт | Источник |
   |---|---|---|
   | «DR Lab» | `start-dr-lab.cmd` | AGENTS.md:79 |
   | «DR Lab — интеграция» | `start-dr-lab.cmd` (8767) | STATE.md:27 |
   | «DR Lab 24» | worktree 8741 | STATE.md:26 |
   | «DR Lab 24» | основной checkout | `start-dr-lab-24.cmd` |
   | «DR Lab 23.5 - cells» | `kletki.cmd` | комментарий в самом `.cmd` |

   От этого зависят D2–D5.
3. **Двойной `--passive-live-refresh` (D2).** Дублирует ли он голос и выгрузку в TradingView на деле (есть ли межпроцессная защита в `dr_voice`/`hh1_tv`), здесь не проверить: нет TradingView, NinjaTrader и данных. Если ярлык «DR Lab» больше не используется, риск теоретический.
4. **Зависание watchdog (D7).** Виснет ли он на пайпе на Windows: `Start-Process -WindowStyle Hidden` с перенаправлением вывода может не наследовать пайп. AGENTS.md:250 утверждает, что лаунчер виснет. В худшем случае watchdog слеп до 10 мин после каждого перезапуска (`ExecutionTimeLimit 10 min`, `IgnoreNew`).
5. **Локальные исключения git.** Существует ли `lab/.q1-pilot/` на машине оператора и что в его `.git/info/exclude`: `.worktrees/` может уже исключаться там.
6. **Окончания строк на Windows.** Как `core.autocrlf` на машине оператора скажется на предложениях S5 — не проверено.
7. **Сборка контракта.** Синхронность `contract/build` с источниками не проверена: LinkML здесь не запускался, а `tests/smoke.py` вызывает `contract.stale()`.
8. **Мёртвые функции (B1–B2) найдены статически** (regex по бандлу и `index.html`, итеративно). Вызовов по строковому имени не нашлось, но страничные тесты 23.5 здесь не запускаются (нужны рыночные данные). После удаления — прогнать `tests/*235*_page.mjs` у оператора.
9. **Манифесты, закрепляющие картинки (H1–H3), проверены по имени файла.** Не проверено, нет ли ссылок по хэшу под другим именем (например, `sha256` в квитанциях JSON без пути).
10. **Ползунки «без эффекта» (B6) — чтение кода.** Визуально в браузере не проверено (нет данных).
11. **Проценты совпадения 23.5 и 24 (B15)** — построчная мера (strip, дословно), не синтаксическая. Порядок величины верный, точные цифры зависят от метода.
12. **Скрытые элементы панели (B14).** Не проверено, пользуется ли оператор ими через клавиатуру или скрипты.
13. **Здесь не запускается (нужны `lab/.runtime` или живые процессы):**
    - страничные тесты `*_page.mjs`;
    - библиотека «От этой свечи» (`anchor235_build.py`);
    - живые свечи и минутная работа;
    - маршруты сервера с данными;
    - архив NinjaTrader;
    - журнал сделок;
    - голос.
14. **Сообщения сессий и задачи Windows** («DR Lab 23.5 - autostart», watchdog, «DR Lab - trade journal», «DR Lab - NinjaTrader minute archive»). Их текущее состояние на машине оператора не видно; выводы D7–D9 опираются только на тексты скриптов и STACK/STATE.
