# Аудит 4/5 — ТЕСТЫ И ПРОВЕРКИ · DR Lab (dr-idr), главный экран 23.5 · 13.12.2026

Объект: FARTOFALOS/dr-idr, ветка `audit/23-5-2026-12-13`, HEAD `ce0d351` (на один коммит выше снимка `30311dc` от 09.12).
Всё выполнено в копии `/home/claude/wt-tests`. Оригинал `/home/claude/dr-idr` не менялся: `git status` чист в обоих, HEAD тот же.
Рыночных данных (`lab/.runtime`, `../g3-market-research`) нет. Браузеров (Chrome/Edge) и PowerShell нет.

## 1. Итог (10 строк)

1. Синтаксис чист: `node --check` по 70 файлам JS/MJS (design, lab, lab/dist, tests, прочие) и `py_compile` по 122 файлам .py — 0 ошибок.
2. Сборки 23.5 и 24 воспроизводятся байт в байт (`git diff` пуст). `lab/dist/23-5-cx` и `23-5-hh` не собирает ни один скрипт репозитория.
3. Из 29 Python-тестов честно зелёные 13 (плюс `tv_passive.mjs`). Ещё 2 зелёные впустую: `integration_baseline`, `table_zones235`. 3 проходят только при эмуляции Windows: `q1_pilot`, `nt_market_archive`, `continuity24`.
4. 10 тестов требуют базу сессий. Без неё они падают с трассировкой, а не пропускаются. `smoke.py` падает на первой строке, поэтому его проверки без данных (контракт, хэш реестра, синтаксис) не выполняются вовсе.
5. **Реальный дефект контракта.** 3 маршрута сервера не объявлены в `contract/registry/60-surfaces.yaml`: `/api/clusters`, `/api/hh1`, `/api/voice/events` (добавлены 03–09.12). Сервер отвечает на них `profile=UNDECLARED; status=VIOLATION`. Проверка из AGENTS «contract_sc11 — expect ALL GOOD» с 03.12 зелёной быть не может.
6. Без данных `contract_sc11` падает уже на K08 (`KeyError: 'bars'`) и до проверки маршрутов не доходит. Если изолировать падения: 87 ok, 2 FAIL (маршруты; K30 из-за данных), 3 краха (k09, k28, k31).
7. **Тесты нарушают герметичность.** `tests/passive_live.py` и `tests/dr_voice.py` пишут синтетику в боевой `lab/.runtime/live` (`nq_hh1.json`, `dr_voice_seen.sqlite3`).
8. 13 страничных тестов 23.5 и 7 тестов стенда/24 требуют сервер и headless Chrome — здесь не запускались. Главный экран 23.5 не проверяет ни `smoke`, ни `contract_sc11`: оба смотрят только экран 24.
9. У изменений последних 3 недель тестов нет («Сессии 90», «Кластеры DR», 1HH → TradingView, журнал голоса, узлы STD, refresh.log, ядро TP-2.0 офлайн, `/api/health` для watchdog). Написано 13 офлайн-тестов: 10 PASS, 3 ожидаемо FAIL — каждый на найденном дефекте.
10. Новые дефекты, доказанные тестами: (а) `hh1_tv` не снимает линии 1HH в TradingView после неудачной отправки; (б) имена узлов STD расходятся: в трекере «−3», на странице «−3,0»; (в) `scipy` — нигде не задокументированная зависимость, без неё падают 17 тестов и маршруты на `scene24`.

## 2. Как проверялось

- Копия: `cp -a /home/claude/dr-idr /home/claude/wt-tests`. После работы копия тоже чиста по git: временные файлы удалены, `lab/.runtime` удалён.
- Сеть: каждый тест и каждый запуск сервера шёл в `unshare -n`. В пространстве поднят только loopback (`/home/claude/audit-work/netjail.py`), внешних соединений быть не могло.
- Перед каждым тестом `lab/.runtime` удалялся. Для каждого теста: тайм-аут, `TZ=UTC`, `PYTHONUTF8=1`, `PYTHONDONTWRITEBYTECODE=1`, переменные `DR_*` сняты. Раннер: `/home/claude/audit-work/run_py_tests.py`.
- Среды:
  - системный Python 3.13.18 (numpy 2.5.3, pandas 3.0.5, **без scipy**);
  - venv с scipy 1.18.1;
  - `.venv-linkml` по `contract/requirements-linkml.txt` (linkml 1.11.1, linkml-runtime 1.11.1, PyYAML 6.0.3, jsonschema 4.26.0) плюс ссылка `.venv-linkml/Scripts/python.exe` — виндовая раскладка, которую ищет `continuity24`;
  - Node v22.23.5.
- Сервер запускался только как `lab/server.py --data demo` и только на 127.0.0.1: проба маршрутов (порт 18735) и предложенный `health_watchdog.py`. Ещё был собственный эфемерный сервер теста `time_sd235_routes`. Все остановлены, процессов `server.py` не осталось. Лаунчеры .cmd/.ps1, NinjaTrader, TradingView, мост и журнал сделок на реальном счёте не запускались.
- Логи: `/home/claude/audit-work/logs/`. Предложенные тесты: `/home/claude/audit-reports/proposed-tests/`.

## 3. Синтаксис и сборки

| Проверка | Результат |
|---|---|
| `node --check`: 66 файлов JS/MJS (`design/*/src`, `lab`, `lab/dist` вместе с `23-5-cx`/`23-5-hh`, `tests`) и 4 прочих (`integration/reference/tests/trace_page.mjs`, `meaning/lens/2026-10-14-integration/tools/*.mjs`) | 0 ошибок |
| Встроенные скрипты страниц (usage report, trades report) | ok. В `lab/dist/23-5/index.html` встроенных скриптов нет |
| `python3 -m py_compile`: 122 файла .py | 0 ошибок, 0 SyntaxWarning |
| `design/sozvezdiya-23-5/src/build.py` в копии | index 39 kB, d24.js 912 kB. `git status` чист, sha256 совпадают для `lab/dist/23-5/{index.html,d24.js,usage/index.html}` |
| `design/sozvezdiya-24/src/build.py` в копии | 21 kB / 437 kB. `git status` чист, sha256 `lab/dist/24/{index.html,d24.js}` совпадают |
| `lab/dist/23-5-cx`, `lab/dist/23-5-hh` (BUILD235 `fa63c756aabf`) | Копии сборок тестового стенда (docs/SNAPSHOT-2026-12-09.md). Ни один build.py их не производит, воспроизвести и проверить нельзя. Синтаксис ok |
| `contract/tools/build.py --check` с точными пинами | IN SYNC, все 4 продукта |
| `contract/tools/build.py --check` с linkml-runtime 1.12.1 (без пинов) | FAIL: `dr_lab_sc.schema.json` отличается только `metamodel_version` 1.11.0 → 1.12.0. Пины в `requirements-linkml.txt` обязательны (`setup-linkml.ps1` ставит именно их) |
| Встроенный хэш реестра | `69ea3e8c5d842432` = `contract/build/page_registry.json` во всех четырёх `d24.js` (24, 23-5, 23-5-cx, 23-5-hh). `contract.stale()` → None |
| Литералы `EST:` в исходниках 23.5 | 41, все есть в принятом или предложенном реестре; 11 только в предложенном (ANT-COND-WINDOW, ANT-REACH-AHEAD, C-WINDOW, K-ARRIVE, P-DIR, P-DR, P-WHEN, PB-REGION, PB-SESSIONS, PB-ZONE, TS-CORE-R) |

## 4. Инвентаризация `tests/` (53 файла) и результаты

Обозначения:
- PASS — зелёный по существу;
- PASS-пусто — зелёный, но без проверки по существу;
- PASS-эмул. — зелёный только при эмуляции Windows/окружения;
- SKIPPED-needs-data — нужна база сессий `lab/.runtime`. Синтетическая часть, если есть, прошла;
- SKIPPED-needs-server — нужен сервер (8735 — 23.5, 8773 — стенд интеграции, 8767 — 24) и headless Chrome;
- FAIL — реальный дефект.

«Без scipy» — системный Python. Без scipy падают 17 тестов: 15 прямо с `ModuleNotFoundError: No module named 'scipy'` (scipy импортируют `zonemap24.py` и `pullbacks24.py`; `zonemap24` тянется через `scene24`), ещё 2 косвенно — `integration_baseline` (`CalledProcessError` дочернего процесса) и `time_sd235_routes` (маршрут отвечает не 200, `AssertionError`).

### 4.1 Python (29)

| Тест | Что охраняет (слой) | Нужно | Результат здесь | Ключевая строка / примечание |
|---|---|---|---|---|
| ant235.py | 23.5 «Слой от Anthropic» (кандидат ANT-0.1), синтетическая семья | scipy | PASS | ALL GOOD |
| arrive24.py | 24 ARRIVE-24 «Отсюда до места» (Q1) | база сессий | SKIPPED-needs-data | `FileNotFoundError: no built session base (boxes_*): set DR_IDR_RUNTIME…` |
| continuations24.py | «Продолжения» (кандидат; 23.5 ⚙ и 24): публикация, свидетели | база, scipy | SKIPPED-needs-data | `KeyError: 'contract'`: ответ `no_base` без поля, падение вместо пропуска |
| continuations_transfer.py | «Продолжения»: перенос смысла на сцене NQ RDR 17.12.2025 | база, scipy | SKIPPED-needs-data | `KeyError: 'proof'` |
| continuity24.py | кандидат fixed-target (24/интеграция), контрпримеры | `.venv-linkml\Scripts\python.exe` | PASS-эмул. | Без виндовой раскладки venv: `StopIteration` в строке 174. С LinkML venv и ссылкой Scripts: ALL GOOD |
| contract_sc11.py | контракт SC-1.1 (по AGENTS — проверка базы TP-2.0 23.5), маршруты сервера | LinkML venv; для части 2 база | **FAIL** | Исходный прогон: `KeyError: 'bars'` в `_real` (K08). С изоляцией падений: 87 ok, **FAIL «every route of server.py is declared… (30): ['/api/clusters', '/api/hh1', '/api/voice/events']»**, FAIL K30 (данные), CRASH k09/k28/k31 |
| dr_voice.py | голос: события сессий/уровней, observe (озвучка 23.5) | — | PASS, но негерметичен | Пишет 10 синтетических строк журнала (день 2026-11-06) в боевой `lab/.runtime/live/dr_voice_seen.sqlite3` (§5.2) |
| hh1_rule.py | 1HH (`lab/hh1.py`) на синтетике | — | PASS | 20 проверок |
| integration24.py | стенд интеграции 24, сквозные сцены | база, scipy | SKIPPED-needs-data | `KeyError: 'candidates'` (после 2 PASS) |
| integration_baseline.py | интеграция ≡ принятый код `2672841` на пяти сценах | база, scipy, git | **PASS-пусто** | «ALL GOOD…» за 1,6 с без данных. Сравнивает `no_base` с `no_base` и пишет квитанцию `baseline.json status=PASS` (§5.2) |
| now24.py | 24 «Сейчас» NOW-1.0, T1–T15 | scipy; T1 — база | PASS | ALL GOOD; `skip T1 (no session base)` |
| nt_market_archive.py | архив минуток NinjaTrader | Windows (`msvcrt`), существующий `lab/.runtime` | PASS-эмул. | `ModuleNotFoundError: No module named 'msvcrt'`. С заглушкой msvcrt и пустым `lab/.runtime`: 6/6. Без `lab/.runtime`: `FileNotFoundError` (§5.3) |
| passive_live.py | живые свечи (`live.py`): кэш при сбое, атомарность, минутный воркер | — | PASS, но негерметичен | Пишет 300 синтетических M5 в боевой `lab/.runtime/live/nq_hh1.json`. Минутный воркер вызывает `knots235.observe` и `hh1_tv.update` с боевой конфигурацией (§5.2) |
| profile235_bindings.py | карта реализации профиля 23.5 → FOM/контракт | — | PASS | 16 carriers, 5 fact, 10 facets, 55 accepted |
| pullbacks24.py | «Откаты до обновления» (кандидат PB-0.1) | база, scipy | SKIPPED-needs-data | 32 синтетических PASS, затем `AssertionError: real: NQ RDR 17.12.2025 — every member…` |
| q1_pilot.py | Q1: примеры контракта, инварианты хранилища | права файлов Windows | PASS-эмул. | root: `KeyError: 'payload'` (read-only не мешает root). Не-root: `PermissionError` (`os.chmod(p, S_IWRITE)` на POSIX делает файл нечитаемым). С эмуляцией: ALL GOOD, 49 проверок |
| q1_prefix_metadata.py | Q1: исправление контрпримера PR6 | база | SKIPPED-needs-data | `FileNotFoundError: no session base: bind_corpus() first` |
| q1_reveal.py | Q1: исход нельзя иллюстрировать свечами другой ревизии | scipy | PASS | |
| run_candidate_checks.py | кандидатский реестр PR7 | база | SKIPPED-needs-data | как arrive24 |
| sem24.py | 24, статистический слой SEM-1.0 | база, scipy | SKIPPED-needs-data | 32/32 эталонных ok, затем `FAIL session base built` |
| semantic_links.py | связи реестр ↔ код ↔ документы | — | PASS | |
| smoke.py | общий: история (2026 скрыт), данные экранов, контракт, синтаксис | база | SKIPPED-needs-data | `FileNotFoundError: …lab/.runtime/market_nq_meta.json` на первой проверке. Части без данных не выполняются (§5.2) |
| sweeps235.py | 23.5 «Съёмы лоу» по эталону `sweeps235_ref.py` | — | PASS | 12 |
| swpc11.py | 24 SWPC-1.1, статические проверки B01–B16 | — | PASS | |
| table_zones235.py | 23.5 созвездия таблицы (table-cells-1) на реальных днях | база, scipy | **PASS-пусто** | «ALL GOOD · 3 checks»: все 5 реальных дней `skip … no confirmed family`, проверено только синтетическое правило |
| time_sd235.py | 23.5 time×SD (маршрут оставлен) | база, scipy | SKIPPED-needs-data | 20 синтетических PASS, затем `AssertionError: … Семьи нет: no_base` |
| time_sd235_routes.py | HTTP-границы маршрута time-sd (свой эфемерный сервер) | scipy | PASS | ALL GOOD · 4 |
| trades.py | журнал сделок (синтетическая база NT во временной папке) | — | PASS | |
| usage235.py | журнал использования 23.5 (временная БД) | — | PASS | |

### 4.2 Страничные и прочие (24)

| Тест | Что охраняет | Нужно | Результат |
|---|---|---|---|
| tp235_page.mjs | 23.5 TP-2.0 (текущая база) на странице | 8735 `--integration` + Chrome | SKIPPED-needs-server |
| tp_focus235.mjs | 23.5 фокус-клетка окна W1 | 8735 + Chrome; `--ym-case` — живой день | SKIPPED-needs-server |
| matrix235_page.mjs | 23.5 таблица time×SD 27.10 (`#tp=0`) | 8735 + Chrome | SKIPPED-needs-server |
| cells235_page.mjs | 23.5 «Клетки» (matrix235.js) | 8735 + Chrome | SKIPPED-needs-server |
| sweeps235_page.mjs | 23.5 «Съёмы лоу» на странице | 8735 + Chrome | SKIPPED-needs-server |
| continuations235_page.mjs | 23.5 «Продолжения» на странице | 8735 + Chrome | SKIPPED-needs-server |
| time_sd235_page.mjs | 23.5: карта time×SD остаётся выключенной (решение 26.10) | 8735 + Chrome | SKIPPED-needs-server |
| ant235_page.mjs | 23.5 «Слой от Anthropic» на странице | 8735 + Chrome | SKIPPED-needs-server |
| visit_states_page.mjs | 23.5 посещения клеток зон; `--today` — живой день | 8735 + Chrome | SKIPPED-needs-server |
| net_recover235_page.mjs | 23.5: восстановление после зависшего/упавшего запроса | 8735 + Chrome | SKIPPED-needs-server |
| notify235_page.mjs | 23.5 «Сводка» и уведомления (`/api/voice/events`) | 8735 + Chrome | SKIPPED-needs-server |
| draw235_page.mjs | 23.5 инструменты рисования «как в TradingView» | 8735 + Chrome | SKIPPED-needs-server |
| dblwin235_page.mjs | 23.5 двойной клик: три окна ↔ одно | 8735 + Chrome | SKIPPED-needs-server |
| base24_page.mjs, continuations_page.mjs, integration_page.mjs, integration_flow.mjs, integration_faults.mjs | стенд интеграции 24 | 8773 + Chrome | SKIPPED-needs-server |
| swpc11_browser.mjs | 24 SWPC-1.1, M-проверки | 8767 + Chrome | SKIPPED-needs-server |
| trace_page.mjs | 24, семантический трейс (обвязка, не тест) | сервер + Chrome | SKIPPED-needs-server |
| ui_check.js, ui_check21.js, ui_check24.js | экраны 8767 и `/24/`: скрипты для DevTools, вставляются в страницу | браузер-инструмент | не запускаемы автономно |
| tv_passive.mjs | `lab/tv_passive.mjs` (чтение свечей TradingView) на подставном виджете | node | PASS |

### 4.3 Сверка со слоями 23.5 (AGENTS.md, таблица слоёв) и docs/STATE.md п. 8

| Слой 23.5 | Проверка по AGENTS | Фактически здесь |
|---|---|---|
| TP-2.0 (текущая база) | `tp235_page.mjs`, `contract_sc11.py` | Страница — needs-server. `contract_sc11` — FAIL (маршруты) и крах без данных. Офлайн-ядро `tp11` до аудита не проверялось ничем; предложен `tp11_parity.py` — PASS |
| Стопы и true sessions | — | тестов нет |
| Таблица time×SD 27.10 | `matrix235_page.mjs` | needs-server. Python-проверка `table_zones235` пустая (§5.2) |
| «Съёмы лоу» | `sweeps235.py`, `sweeps235_page.mjs` | PASS / needs-server |
| «Продолжения», «Откаты» | `continuations24.py`, `pullbacks24.py` | needs-data. Синтетика `pullbacks24` 32/32 PASS |
| Маршрут time×SD | `time_sd235.py` | needs-data; синтетика 20 PASS; `time_sd235_routes` PASS |
| «От этой свечи» (anc235) | «live view only» | тестов нет |
| 1HH | «live only» | Таблица AGENTS устарела: `tests/hh1_rule.py` есть с 07–08.12, PASS. Отправка в TradingView не покрыта: предложен `hh1_tv_push.py` — нашёл дефект |
| Цвета по фону | «both screens» | автотестов нет (визуальная проверка) |
| Сетка STD (`gridSide`) | — | тестов нет. Узлы STD — предложен `knots_parity.py` |
| «Слой от Anthropic» | `ant235.py`, `ant235_page.mjs` | PASS / needs-server |
| Журнал использования | `usage235.py` | PASS |
| Нет в таблице AGENTS (добавлено 25.11–09.12): «Сессии 90», «Кластеры DR», уведомления/журнал голоса, профиль дня, «Крестик из TV», кружки 3-6-9, голос 70/50, узлы STD | — | см. §6 |

STATE п. 8: страничные тесты гоняются против живого 8735, а `tests/*235*.py` — сами по себе. Из `*235*.py` здесь: ant235, sweeps235, usage235, profile235_bindings, time_sd235_routes — PASS; table_zones235 — пустой PASS; time_sd235 — needs-data.

## 5. Падения: корневые причины

### 5.1 Реальные дефекты кода и контракта

1. **Необъявленные маршруты** (`lab/server.py` ↔ `contract/registry/60-surfaces.yaml`). Сервер отвечает на 30 маршрутов, объявлено 27. Добавлены без записи в реестр:
   - `/api/voice/events` — 2514ecd, 03.12, вызывает `notify235.js`;
   - `/api/hh1` — 81eeb64, 07.12, вызывает `hh1235.js`;
   - `/api/clusters` — снимок 30311dc, 09.12, вызывает `clusters235.js`.

   Последняя правка 60-surfaces.yaml — 995727a от 02.12: тогда объявили `/api/profile`, `/api/circles90`, `/api/voice/levels`. `contract.header_for()` для недекларированного маршрута возвращает `profile=UNDECLARED; status=VIOLATION`. Это подтверждено живым запросом к demo-серверу и тестом `proposed-tests/routes_declared.py`.

   Буквально правило 9 AGENTS требует 60-surfaces.yaml для маршрутов экрана 24. Но `contract_sc11` требует объявить каждый маршрут сервера, а 995727a (02.12) так и объявлял маршруты 23.5. Значит, три новых маршрута выпали из принятого процесса. То же правило требует обновлять `docs/ARCHITECTURE.md`, но ни один из шести маршрутов 23.5 (`profile`, `circles90`, `voice/levels`, `voice/events`, `hh1`, `clusters`) там не назван. Файл не менялся с 02.12; голосовой воркер в нём описан, маршруты — нет.

   Исправление (решение оператора): объявить три маршрута как SERVICE, как в 995727a; `contract/tools/build.py`; пересобрать обе страницы — хэш реестра изменится; затем `contract_sc11`.
2. **`contract_sc11.py` падает без данных до своих главных проверок.** В `_real` стоит `return fam, day["bars"], float(day.get("tick") or 0.25)`. При ответе `no_base` поля `bars` нет, отсюда `KeyError`. Тот же шаблон в k09 (`'members'`), k28 (`'today'`), k31 (`'grid'`). На машине оператора с данными тест дойдёт до части 3 и упадёт на маршрутах из п. 1. В K08 пропуск уже есть (`if fam.get("status") != "ok": … K08 skipped: no family`), но стоит после вызова `_real` и до него не доходит. У K05/K26/K27 такой пропуск работает, у k09/k28/k31 его нет. Исправление: в `_real` брать `day.get("bars") or []`, в k09/k28/k31 при статусе не `ok` печатать «skipped: no family».
3. **`/api/clusters` в demo-режиме идёт в TradingView.** Сервер с `--data demo` по запросу запускает `node lab/tv_clusters.mjs`: здесь ошибка `Cannot find module '/root/Claude/tradingview-mcp/src/connection.js'`. Demo-режим от внешних приложений не изолирован. Чтение пассивное, но для стенда это неожиданно.

### 5.2 Гигиена тестов: ложнозелёные, негерметичные, неполные

4. **`integration_baseline.py` — ложнозелёный и пишет квитанцию.** Без базы обе стороны дают `family_id=None, N=None, members=None`, дайджесты равны, `assert old==new` проходит. Затем тест пишет `lab/.runtime/integration-checks/baseline.json` со `status=PASS` и распаковывает туда 491 файл архива `2672841`. Эту квитанцию читает `integration/report.py` и переносит в отслеживаемый `integration/verification.json` (`accepted_executable_comparison`). Исправление: требовать `N` и `family_id` у каждой сцены, иначе «SKIPPED: no session base» и никакой квитанции.
5. **`table_zones235.py` — пустой «ALL GOOD»:** все 5 реальных дней пропущены. Исправление: считать проверенные реальные дни; при нуле выдавать SKIPPED с ненулевым кодом.
6. **`smoke.py`.**
   - `engine_market.initialize` на первой строке без истории бросает исключение. Проверки без данных в конце (`contract.stale()`, хэш реестра, `node --check`) не выполняются.
   - Синтаксис и хэш реестра он проверяет только у `dist/24/d24.js`. Главный экран `lab/dist/23-5/d24.js` не проверяется ни здесь, ни в `contract_sc11`: тот смотрит только `design/sozvezdiya-24/src`.

   Исправление: данные — в try, с пометкой SKIPPED; добавить `dist/23-5/d24.js` в синтаксис и в проверку хэша. Покрывает `proposed-tests/page235_build.py`.
7. **Негерметичность (доказано `proposed-tests/runtime_hermetic.py` в копии):**
   - `passive_live.py` → `live._fetch` → `hh1.feed` пишет 300 синтетических M5 (01–02.12.2026, цены 0–2) в боевой `lab/.runtime/live/nq_hh1.json`: `hh1.LIVE` не подменён. Слияние идёт по времени: реальные бары с теми же метками заменяются. Сейчас (после 10.12) синтетика вычищается при следующей реальной подаче (окно хранения M5 — 8 дней), но при прогоне 07–10.12 она держалась бы в хранилище до 8 дней. Минутный воркер также вызывает `knots235.observe` (боевая БД уровней) и `hh1_tv.update` с боевым конфигом моста (вызовы доказаны пробой; в этом прогоне записи и отправки не было).
   - `dr_voice.py`: блоки 2 и 4 не подменяют `voice.RUNTIME` и пишут 10 строк журнала дня 2026-11-06 (id вида `NQ:2026-11-06:RDR:645.0`) в боевой `dr_voice_seen.sqlite3`. При `said=True` запись с тем же id заменяется (`DELETE`+`INSERT`), так что реальная история 06.11 может быть перезаписана.

   Исправление: подменять `hh1.LIVE`, `voice.RUNTIME`, `knots235.observe`, `hh1_tv.update`. Переменной для принудительного выключения моста нет: `DR_TV_BRIDGE=1` только включает.
8. **Падение вместо пропуска.** 10 тестов с данными (§4.1) падают `KeyError`/`FileNotFoundError`/`AssertionError` при пустом `lab/.runtime`. Отличить «нет данных» от поломки по коду выхода нельзя. Предложение: единый `skip_if_no_base()` с кодом выхода 77 и строкой «SKIPPED (no session base)».

### 5.3 Привязка к Windows и окружению (на машине оператора не проявится, мешает CI и любому второму компьютеру)

9. **`scipy`** нигде не объявлен: нет requirements для рантайма, `start-dr-lab.ps1` проверяет только `import numpy, pandas`, в AGENTS/README не упомянут. Без него падают 17 тестов: 15 прямо, 2 косвенно. Падают и маршруты сервера на `scene24`: для `/api/integration/time-sd` это подтверждено тестом, для `/api/d24/*` следует из импорта `scene24` → `zonemap24`.
10. **`continuity24.py`**: `next(... ".venv-linkml/Scripts/python.exe" ...)` даёт `StopIteration` вместо понятного пропуска. Нужна раскладка `bin/` и `Scripts/` либо `jsonschema` напрямую.
11. **`nt_market_archive`**: модуль импортирует `msvcrt` на уровне файла, а тест создаёт `TemporaryDirectory(dir=lab/.runtime)` — на свежем клоне или worktree каталога нет. Нужно `mkdir(parents=True, exist_ok=True)` или временная папка по умолчанию.
12. **`q1_pilot`**: `os.chmod(p, stat.S_IWRITE)` на POSIX даёт права 0o200, файл нельзя прочитать. Под root read-only вообще не мешает записи. Нужно `stat.S_IWRITE | stat.S_IREAD` и пропуск проверки «защищён от записи» под root.

## 6. Пробелы покрытия за последние 3 недели и предложенные тесты

Изменения с 22.11 по `git log` (число коммитов): app.js 40, tp235.js 19, live.py 9, dr_voice.py 9, start-dr-lab-23-5.ps1 8, page.html 7, panel.js/css 6, build.py 6, hh1235.js 5, anc235.js 5, tv_passive.mjs 4, tv_bridge.py 4, server.py 4, hh1.py 4, prof235.js 4, notify235.js 4, sess90235.js 3, drawing235.js 3, usage235 3, tv_solo.mjs 3, dr_speak.ps1 3, sess90.py 2, knots235.py 2, knots_midnight.py 2, day_profile.py 2, autostart 2, watchdog 1, clusters235.py/.js 1, tvcur235.js 1, hh1_tv.py 1, circles90.py 1, serverlog.py 1, voice_page.mjs 1, tv_clusters.mjs 1, tv_circles90.mjs 1.

Все предложенные тесты лежат в `/home/claude/audit-reports/proposed-tests/`. Каждый — небольшой, офлайн, без данных и без браузера, корень берёт из `DR_IDR_ROOT` (иначе родитель папки с тестом). Все запускались в копии в сетевой изоляции.

| Изменение | Тест сейчас | Что проверяет предложенный тест | Файл | Результат |
|---|---|---|---|---|
| маршруты сервера (все слои) | только `contract_sc11` (крах без данных) | маршруты сервера = объявленные; каждый `/api`-вызов страниц 23.5/24 объявлен; ни один маршрут не получает `UNDECLARED` | `routes_declared.py` | **FAIL (ожид.)**: 3 маршрута, 7 проверок |
| «Сессии 90», сервер (`sess90.py`, 09.12) | нет | границы 4 сессий по часам NY; первая сессия рисуется только при старте файла в вс 18:00 ET; разрыв >4 ч рвёт сессию, ровно 4 ч — нет; снятие — первой более поздней свечой, в том числе первой свечой следующей сессии; KEEP=25 и новейшие; DST (Лондон в 04:00 UTC); td/d0 | `sess90_rule.py` | PASS, 10 |
| «Сессии 90», страница (`sess90235.js`) | нет | `sess90Lines` в node:vm: только live; незавершённая сессия не рисуется; уровень в пределах ½ тика от PDH…PML скрыт, на 1 тик дальше виден; имена «London High» / «Previous NY AM Low» / «Asia High 04.01»; снятие учитывается только до минуты (live NOW+5, replay obs) | `sess90_page.mjs` | PASS, 6 |
| «Кластеры DR» (`clusters235.py`, 09.12) | нет | `bands_of` без TradingView: окна ADR/ODR/RDR по часам NY (зима/лето); DR по теням, IDR по телам; полоса только там, где тень выходит за тела; формирующийся бар не читается; закрытие окна последней M5 или первым баром вне окна; `days`=15 новейших; выключатели adr/odr/rdr/today | `clusters_bands.py` | PASS, 12 |
| узлы STD (`knots235.py` ↔ `app.js::stdKnots`) | нет | константы TOL=CF_TOL, STEPS=STD_STEPS, KNOT_ORD; одинаковые группы (цена, полоса, число сессий, члены) на 450 случайных днях NQ/ES/YM (2040 узлов) | `knots_parity.py` | PASS, 4. **WARN**: имена узлов расходятся в 1586 из 2040 — трекер «RDR −3», страница «RDR −3,0» |
| журнал голоса / уведомления (`dr_voice._journal`, `journal`, 03.12) | только страничный `notify235_page` | пустой журнал без БД; порядок дня; день по умолчанию — последний; `said` заменяет `unsaid`, но не наоборот; `said_as` — одно уведомление; «pre» только сказанный; граница торгового дня 18:00 ET; минута от 00:00 ET; боевой `lab/.runtime` не тронут | `voice_journal.py` | PASS, 13 |
| `live._log_changes` (refresh.log, 09.12) | нет | строка только при смене состояния инструмента; тихий день ничего не пишет; причина обрезается до 240 символов; UTC-время; боевой лог не тронут | `live_refresh_log.py` | PASS, 6 |
| 1HH → TradingView (`hh1_tv.py`, 08.12) | нет | мост выключен — ничего; новый набор отправляется один раз; тот же — не отправляется; сдвиг правого конца — отправляется; пустой после непустого — снятие; ошибка не всплывает; неудачная отправка повторяется | `hh1_tv_push.py` | 9 PASS и **FAIL (дефект)**, см. ниже |
| `/api/health` для `watchdog-dr-lab-23-5.ps1` | нет | демо-сервер во временной копии: есть `workspace`, `source_revision`, `current_source_revision`, `data_revision`, `current_data_revision`; свежий сервер «актуален»; health — SERVICE; сервер остановлен | `health_watchdog.py` | PASS, 11 |
| .ps1 с кириллицей (AGENTS: BOM + CRLF; лаунчеры 23.5 правились 8 раз) | нет | каждый отслеживаемый .ps1 с не-ASCII начинается с UTF-8 BOM; концы строк в индексе выводятся для сведения | `ps1_bom.py` | PASS, 10 |
| страница 23.5 (`build.py`, 6 правок; главный экран не проверяется smoke) | нет | сборка во временном дереве = закоммиченный `lab/dist/23-5` байт в байт; все модули src в сборке; не осталось меток шаблона; встроен текущий хэш реестра; `node --check` | `page235_build.py` | PASS, 25 |
| ядро TP-2.0 (`tp11.py`, текущая база) | только на данных (contract.py в рантайме, ant235 на одной семье) | `need(N)=max(4,⌈0,05N⌉)` для N≤2000; `regions` = эталон на 20 000 рядов; часы T (клетки, сгустки, медиана, 70 %, окна BEFORE/W1/W2/LATE) = `ref_tp_clock` на 3000 семей; `bands`/`xbands` = эталон на 3000 семей окна | `tp11_parity.py` | PASS, 5 |
| герметичность офлайн-тестов | нет | 6 офлайн-тестов во временной копии `lab/` и `tests/`; после каждого `lab/.runtime` пуст | `runtime_hermetic.py` | **FAIL (ожид.)**: passive_live → `live/nq_hh1.json`, dr_voice → `live/dr_voice_seen.sqlite3` |

Итого 13 предложенных тестов: 10 PASS, 3 FAIL — каждый на дефекте, подтверждённом кодом.

**Дефект, найденный `hh1_tv_push.py`.** Если отправка не удалась, `_sent.pop(inst)` забывает последний доставленный набор. Если следующий набор пустой, сравнение `() == _sent.get(inst, ())` даёт «без изменений», и снятие не отправляется: на TradingView остаются линии последней успешной отправки. Это противоречит строке модуля «An empty set after a non-empty one removes the lines». Исправление в одну строку: при сбое ставить `_sent[inst] = None` вместо `pop`. Близкий случай — перезапуск сервера: `_sent` пуст, первый пустой набор не отправляется, и линии прошлого запуска остаются до первого непустого набора. Эта правка его не закрывает: нужно при старте один раз отправить пустой набор или хранить доставленное в `lab/.runtime`. Серьёзность низкая.

Пробелы без файла (что проверять минимально):
- **`tvcur235.js` «Крестик из TV»** (поток 127.0.0.1:8747 из tv-palette). Через node:vm `tvcMinute(unix)` при `A.day.date`: 09:30 ET → 570, 18:00 накануне → −360. `tvcRecv`: `leave` гасит курсор во всех окнах; нет `inst` — только время; чужой инструмент уходит в `tvcForeign`; своя мышь над 23.5 побеждает.
- **`day_profile.py` / `prof235.js`** (профиль дня). Синтетические M5 под каждое определение STRATEGY §2 (contraction, upside…): `state()` даёт ключ профиля, статус и время активации.
- **`circles90.py`.** `_root`: цифровой корень HH:MM (например, 10:20 → 3); `_wait_for_circle_minute` читает только минуты с корнем 3/6/9.
- **`serverlog.py`.** Ротация 5 МБ × 5; запрос дольше SLOW=3 с пишется; дольше HUNG=20 с — дамп стека один раз (поддельный обработчик).
- **`anc235.js` / `anchor235_build.py`** «От этой свечи» (нужны данные). Синтетическая библиотека из 2–3 дней: сборка детерминирована, страница находит якорь.
- **`drawing235.js`, `notify235.js`, `dblwin235`.** Страничные тесты есть, но живые. Вынести чистую геометрию (центр/радиус круга, ручки) в vm-тест.
- **`start-dr-lab-23-5.ps1` / `autostart` / `watchdog`.** Только на Windows, только разбор без запуска: `[System.Management.Automation.Language.Parser]::ParseFile(...)`, 0 ошибок у каждого .ps1. Здесь pwsh нет, не выполнялось.
- **`tv_solo.mjs`** — меняет видимость индикаторов в TradingView. Тест — только с подставным CDP-объектом, как `tv_passive.mjs`: включён глаз «Кластеры DR» → выключаются видимые прочие, их id сохраняются; выключен → возвращаются.
- **`voice_page.mjs`** (держатель скрытого Edge): только сухая проверка аргументов и пути профиля. Запуск браузера в тесте не нужен.
- **`knots_midnight.py` / `knots_backtest.py`.** Фикстура из 2 синтетических дней: подсчёт «не достигнут к концу NY» по правилу `knots235`.

## 7. Минимальные правки тестов (предложения; в репозиторий ничего не внесено)

1. 60-surfaces.yaml: три SERVICE-маршрута → `contract/tools/build.py` → пересобрать 23.5 и 24 → `contract_sc11`. Решение оператора: меняется хэш реестра.
2. `contract_sc11.py`: пропуск без данных в `_real`, k09, k28, k31.
3. `integration_baseline.py`: при `N is None` — SKIPPED и никакой `baseline.json`.
4. `table_zones235.py`: 0 реальных дней → SKIPPED, а не ALL GOOD.
5. `smoke.py`: история в try (SKIPPED); проверки контракта и синтаксиса выполнять всегда; добавить `dist/23-5/d24.js` в синтаксис и в проверку хэша.
6. `passive_live.py`, `dr_voice.py`: подменять `hh1.LIVE`, `voice.RUNTIME`, `knots235.observe`, `hh1_tv.update`.
7. `continuity24.py`: искать `bin/python` и `Scripts/python.exe`, без venv — понятный SKIPPED. `nt_market_archive.py`: `mkdir`. `q1_pilot.py`: `S_IWRITE|S_IREAD`.
8. Задокументировать `scipy` (requirements рантайма или проверка в `start-dr-lab*.ps1`).
9. `hh1_tv.py`: `_sent[inst] = None` при сбое.
10. Обновить столбец «Check» в таблице слоёв AGENTS: у 1HH есть `hh1_rule.py`. Добавить строки для «Сессии 90», «Кластеры DR», уведомлений и узлов STD.
11. Перенести предложенные тесты в `tests/` по решению оператора. Корень они уже берут как `Path(__file__).parents[1]`.

## 8. Неуверенно / требует проверки

- Запускал ли оператор `contract_sc11.py` после 03.12. По коду на его данных тест должен дойти до части 3 и упасть на маршрутах. Это вывод из кода, его прогон не проверен.
- Включён ли на его машине мост TradingView (`lab/.runtime/tv_bridge.json`). От этого зависит, может ли `passive_live.py` (через `hh1_tv.update`) что-то отправить. В изолированном прогоне вызовы были, отправки — нет. С синтетическими старыми барами `tv_lines` скорее всего пуст, но это не доказано.
- Совпадают ли синтетические id из `dr_voice.py` с реальными записями журнала за 06.11.2026 (тогда реальные записи перезаписаны). Проверяется только на его базе: `SELECT id FROM journal WHERE day='2026-11-06'`.
- CRLF у .ps1: в индексе все LF, кроме `start-dr-lab-integration.ps1`. `start-dr-lab.ps1` помечен `-text` и хранится в LF, значит и на Windows останется LF — вопреки «BOM и CRLF» в AGENTS. У остальных итог зависит от `core.autocrlf` на машине оператора (неизвестно). BOM есть у всех файлов с кириллицей. PowerShell 5.1 обычно читает и LF, так что практический риск низкий.
- 20 страничных тестов (23.5, стенд, 24) не запускались: нет браузера и данных. Их текущее состояние неизвестно. STATE п. 8 фиксирует последний аудит 02–03.12.
- Разница имён узлов «−3» / «−3,0» (`knots235.step_name` против `app.js::stepName`) косметическая, но её нет в списке намеренных отличий в docstring `knots235`. Там же устарел первый пункт: страница с 07.12 тоже берёт обе стороны сетки. Что из этого считать нормой — решение оператора.
- `lab/dist/23-5-cx`, `23-5-hh`: соответствуют ли они коду тестового стенда, проверить нельзя — источника сборки в репозитории нет.
- Результаты получены на Linux (Python 3.13.18, Node 22). Поведение на его Windows-Python (`%LOCALAPPDATA%\Python\bin\python.exe`) может отличаться в частях с правами файлов, `msvcrt` и путями venv. Именно эти части помечены «PASS-эмул.».
