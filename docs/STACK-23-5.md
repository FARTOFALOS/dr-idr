# The working stack of DR Lab 23.5 · state of 04.12.2026

The whole stack the operator trades with, taken apart: what runs, how the pieces talk, which rules hold them, and what
was decided. Written for agents who come to this repository later. Line references point to `main` at 811860c; check
them before relying on a number. Where this file and the code disagree, the code is right and this file is stale: fix
it.

What this file is not: the method (→ [`STRATEGY.md`](STRATEGY.md)), the meaning of TP-2.0 (→
[`meaning/25-tp-2-0-specifikaciya.md`](../meaning/25-tp-2-0-specifikaciya.md)), the API response shapes and the
contract gate (→ [`ARCHITECTURE.md`](ARCHITECTURE.md), [`contract/README.md`](../contract/README.md)), where branches
and worktrees are (→ [`STATE.md`](STATE.md)), the visual decisions one by one (→
[`meaning/13`](../meaning/13-zhurnal-vizualizacii.md)), the decision chain (→ [`meaning/07`](../meaning/07-cepochka-reshenij.md)).

## 0. The picture

```
Windows logon ──(task «DR Lab 23.5 - autostart», +5 s)──► start-dr-lab-23-5.ps1 -Autostart
   │
   ├─► TradingView Desktop  --remote-debugging-port=9222   (the operator's charts, layout BASE)
   │        ▲  read-only CDP: candles, script-90 labels, circles            ▲ eye only
   │        │                                                               │
   ├─► server.py :8735 --integration --passive-live-refresh                 │
   │     ├─ live.py: every 5 s  node tv_fetch.mjs → tv_passive.mjs ─────────┘ (9222)
   │     │      → lab/.runtime/live/{nq,es,ym}.json
   │     ├─ dr_voice.py: events → dr_speak.ps1 (Windows voice) → journal sqlite
   │     ├─ knots235.py (once a minute), circles90.py (3-6-9 minutes)
   │     ├─ tv_bridge.py → tv-palette push-levels → layouts «Dark» and BASE
   │     └─ serves lab/dist/23-5 (the page) and /api/*
   │
   ├─► node tv_solo.mjs  (:8749)  eye of «Кластеры DR» → hides / restores the pane's other studies
   ├─► node voice_page.mjs (:8748) → headless Edge (:9334) with 23.5 in 3 windows
   │        └─ its page posts the blue 70 % / 50 % and W1 → POST /api/voice/levels
   └─► pythonw nt_market_archive.py --launch-daily (NinjaTrader M1 archive, then trades.collect)

Operator's browser ──► http://127.0.0.1:8735/23-5/  (single screen or ▥ 1–3 windows YM · ES · NQ)
Windows task «DR Lab - trade journal» every 15 min ──► trades.py collect (private, lab/.runtime/trades)
```

Everything is local (127.0.0.1). No cloud, no orders, no trading decisions: every number is a description of history
(2006–2025; 2026 hidden in the base) or of today's candles.
## 1. How to work here (the procedure that holds this stack together)

These are the operator's working rules as they stand on 04.12.2026. The normative list of hard rules stays in
[`AGENTS.md`](../AGENTS.md) («Hard rules», «Repository rules»); this section is the day-to-day procedure behind them.

**Who decides.** The operator decides what the screen means and shows; the executor decides how. Before building a new
idea, ask idea-level questions, not technical ones. Before asking anything, read [`STRATEGY.md`](STRATEGY.md) and the
`meaning/` texts: never ask what they already answer. Every message of the operator during work is an item of the plan;
check all of them before reporting. If a nuance is unclear, ask about it.

**What you may change and how.**
- Change the meaning, not the drawing: a semantic change feeds the existing picture of 23.5. Never redraw layers,
  constellations or the band unasked. No new labels or numbers over the chart unasked; never replace an agreed hover
  behaviour.
- Every visual change gets an entry in [`meaning/13-zhurnal-vizualizacii.md`](../meaning/13-zhurnal-vizualizacii.md)
  (What / Why with the operator's words / How with file and function / Don't lose) — read its recent entries before
  editing 23.5. Every decision gets an entry in [`meaning/07-cepochka-reshenij.md`](../meaning/07-cepochka-reshenij.md)
  («Решил оператор … Исполнитель …»). If you correct your own earlier mistake, say so there.
- Commit and push to `dev` after each finished piece, with the decision chain in the message (since 14.12; never to `main`).
- The main checkout `C:\Users\Admin\Claude\dr-idr` is the live tool: never switch its branch, reset or clean it.

**Build → restart → verify (23.5).**
```
cd design/sozvezdiya-23-5/src && "$LOCALAPPDATA/Python/bin/python.exe" build.py && node --check ../../../lab/dist/23-5/d24.js
# restart 8735 (PowerShell):
Get-NetTCPConnection -LocalPort 8735 -State Listen | % { Stop-Process -Id $_.OwningProcess -Force }
Start-Process C:\Users\Admin\Claude\dr-idr\start-dr-lab-23-5.cmd -ArgumentList '-NoBrowser' -WindowStyle Hidden
```
Then run the page tests against the live server (4.8) and `tests/dr_voice.py`, `tests/passive_live.py`, and LOOK
at the page (a headless Edge screenshot of 1900×1000, one window and three). A green test that reads only a registry
proves nothing about what the page draws: check the live carriers. The hidden voice page (5.4) reloads itself; after a
page change you may reload it through CDP 9334 at once.

**Public repository.** `dr-idr` is public. Never commit: market data (lab/.runtime is git-ignored; candles, per-day
results), the author's transcripts, the Pine source of script «90» or «Кластеры DR» (they live in the private
`FARTOFALOS/TRADING`; working copies in the local `C:\Users\Admin\Claude\tv-sd10`), tokens, the operator's e-mail or
account names. Screenshots of the screen are fine.

**TradingView.** The layout BASE changes only on the operator's explicit word; the layout RIZ never. Section 6.

**Patching big files.** `app.js` is ~4 900 lines: patch with a script that asserts each anchor occurs exactly once; a
failed assert must write nothing (a script that writes file A and then fails on file B leaves A changed). PowerShell 5.1
scripts with Cyrillic need a UTF-8 BOM; when a Python patch touches a `.ps1`, read with `utf-8-sig` and write one BOM
back (a double BOM breaks the parser).

## 2. What was built 02–04.12.2026 (this stretch, in order)

| Date | Commit | What |
|---|---|---|
| 02.12 | f7e718b … b8a37ed | the operator's working copy became `main`; line grammar, script-90 levels, STD knots, manual drawing, split screen 1–3 windows, live candle fixes |
| 03.12 | a081999 | rings only for STD knots; 70/50 through the price scale; band rise capped; double click windows ↔ one; TradingView-like drawing; test audit |
| 03.12 | 8799298, 0f3cf6b | windows always YM · ES · NQ; candles without an M1/M5 chart (ChartApi data channel); SC-1.1 check no longer sticks |
| 03.12 | 2514ecd | «Сводка» = DR outcome + the day's notifications (voice journal); soft highlight under the candles |
| 03.12 | a559372, 750b3b5 | reached STD knot turns grey; level tracker; 20-year knots backtest (`studies/uzly_std_2026_12_03`) |
| 03.12 | 2d19210, 2ac3ec4 | forming box: no IDR fractions, STD from start + 30 min, recomputed each M5 |
| 03.12 | 651adf1, 04b0f24 | stars as background; R / X column half as wide; day profile in 3 windows; voice every 5 s |
| 04.12 | 37a692a | YM keeps its night M5 (ADR was missing): M5 built from the minutes present; 23.5 starts at Windows logon |
| 04.12 | (private TRADING, clusters/) | TradingView script «Кластеры DR» (previous DR/IDR bands, 15 days) |
| 04.12 | 5e8f3bf | `lab/tv_solo.mjs`: the eye of «Кластеры DR» hides the pane's other indicators and brings back only those |
| 04.12 | a270dfa | far view: band half as tall, no numbers; the blue 70 % / 50 % always in the frame |
| 04.12 | 8195a1a | voice: no 0.7 SD (the operator meant the blue 70 % line); 0.5 / 1 SD stay |
| 04.12 | 564841b | hidden voice page: the 70 % / 50 % are said with no 23.5 open |
| 04.12 | bafe735 | band words on hover, «½» → «50%», far view = bunch columns only; six voice additions (5.2) |
| 04.12 | f20d62f | single window: the band never squeezes; «− + ↺» right of the live candle above the band |
| 04.12 | 811860c | blue 70 % / 50 %: solid until the M5 that traded at them, dashed after; own saturated blue, bigger words |

Open, waiting for the operator: the voice for a «Кластеры DR» break (he wants to try the clusters first); the usage
tracker's first reading (~07.12); `ekran-24-r9` (screen 24 + R9, for practice, not merged); PR #29 (NinjaTrader agent
stack, draft).
## 3. Server and data pipeline

### 3.1 Launchers and Windows tasks

**`start-dr-lab-23-5.cmd` → `start-dr-lab-23-5.ps1`** (the shortcut «DR Lab 23.5», and the autostart task).
Parameters `-NoBrowser`, `-HistoryOnly`, `-Autostart` (implies `-NoBrowser`), `-Page` (default `23-5/`), `-Port`
(default 8735) (`start-dr-lab-23-5.ps1:10,13`). Python is `%LOCALAPPDATA%\Python\bin\python.exe`, `PYTHONUTF8=1`.
Steps in order:
1. Copies missing history files (`boxes_*`, `market_*` of nq/es/ym, `now24_validation.json`) from the main checkout's
   `lab/.runtime` (found through `git rev-parse --git-common-dir`); it never builds history itself (`:31-51`).
2. The server: restarted when its `source_revision` (`lab/runtime_identity.py`) or data revision changed, or it runs
   without `--integration` / `--passive-live-refresh`; found by command line `server.py --port <port>` (Windows may
   report the socket owner as PID 0), never stops a non-python process. Start: `python -u -B server.py --port 8735
   --integration --passive-live-refresh`, hidden, cwd `lab`, logs `lab/.runtime/server8735.{out,err}.log` (`:132-180`).
3. TradingView with the CDP channel (skipped with `-HistoryOnly`), under the mutex `Local\DRLab235CandleLaunch`
   (`:57-127`): a `TVDesktop/` answer on `127.0.0.1:9222/json/version` = already up; another owner of 9222 is reported
   and left alone; a TradingView without the port is asked to quit by its own `--exit` (never killed) and started again
   with `--remote-debugging-port=9222` (fallback: `node <tradingview-mcp>/src/cli/index.js launch --no-kill`); waits up
   to 60 s for a `tradingview.com/chart` page. Since 07.12 after the server (it needs no
   TradingView to answer; its live polling retries every 5 s): a restored browser tab finds the server sooner.
4. Unless `-HistoryOnly`: `node tv_solo.mjs` and `node voice_page.mjs`, hidden (`:182-191`).
5. Opens the browser unless `-NoBrowser`.
6. NinjaTrader archive `pythonw -B nt_market_archive.py --launch-daily` when the browser opens or with `-Autostart`,
   only for `Page` = `23-5/` (`:194-202`); so the «Клетки» shortcut (`#cells=1`) does not start it.

**`stop-dr-lab-23-5.*`** stops only the python server on 8735 (checks the workspace by `/api/health`); TradingView,
`tv_solo`, `voice_page`/Edge and the archive keep running.

**`autostart-dr-lab-23-5.ps1`** registers the task «DR Lab 23.5 - autostart» of the current user: at logon, 5 s (45 s until 07.12)
delay, runs the launcher with `-Autostart`, output to `lab/.runtime/autostart.log`, 10-min limit, `IgnoreNew`;
`-Remove` deletes it. PowerShell 5.1: the file carries a UTF-8 BOM (Cyrillic comments).

**`lab/trades_task.ps1`** registers «DR Lab - trade journal»: `pythonw lab\trades.py collect` every 15 min and at
logon (on by the operator's word, 23.11 and 04.12). `lab/nt_market_archive_task.ps1` only disables the old separate
tasks (the 23.5 launch starts the archive now); the trade journal task was re-enabled after it on purpose — the 600 s
lock in `trades.py` keeps the two starts from colliding.

Other launchers: `start-dr-lab.cmd/.ps1` (main checkout, 8767, screen 24 classic; builds missing history),
`start-dr-lab-24.cmd` (same, page `24/`), the shortcut «DR Lab 24» = worktree `.worktrees/ekran-24-r9` on 8741,
`start-dr-lab-integration.*` (8773, no passive refresh).

### 3.2 `lab/server.py`

Standard library `ThreadingHTTPServer` on `127.0.0.1:<port>` (`:4,311`). Flags: `--port` (default 8767), `--data
market|demo`, `--integration`, `--passive-live-refresh` (starts `live.start_minute_refresh`, `:312-314`),
`--usage-db`. With market data it also starts `circles90` (`:315-317`). Static files from `lab/dist` with
`Cache-Control: no-cache`; `/` → 302 `/23-5/`. JSON: `no-store`, header `X-DR-Lab-Contract`. `same_origin()`
(`:47-53`) admits only host `127.0.0.1|localhost:<port>`, an empty or same Origin and `Sec-Fetch-Site` same-origin/none.
«Revision guard» = 409 `SOURCE_CHANGED` if sources or data changed during the computation.

| Route | Purpose | Module | Line |
|---|---|---|---|
| GET `/integration-config.js` | `window.DR_INTEGRATION` | integration24 | 65 |
| GET `/api/integration/scene`, `/audit`, `/time-sd`, `/pullbacks` | candidate layers (403 without `--integration`) | integration24, time_sd235, pullbacks24 | 70-110 |
| GET `/api/profile` | the author's day profiles for «Профиль дня» | day_profile.for_page | 111 |
| GET `/api/voice/events?day=` | the day's notifications (voice journal) | dr_voice.journal | 115 |
| GET `/api/health` | status, workspace, source/data revisions, integration, passive_live_refresh | runtime_identity | 121 |
| GET `/api/circles90` | script-90 green circles | circles90 | 131 |
| GET `/api/riz?instrument=&day=&prev=` | the yellow and white RIZ his TradingView shows now | riz235 | — |
| GET `/api/live`, `/api/day`, `/api/cohort`, `/api/family*` | classic and design-21/22 layers | live, scene21 | 135-162 |
| GET `/api/contract` | SC-1.1 registry and status | contract | 163 |
| GET `/api/d24/now`, `/dates`, `/day[?refresh=1]`, `/family` | the data of 23.5 (fail-closed when the contract is stale) | scene24, now24, contract | 166-199 |
| GET `/api/usage/23-5/export` | usage journal export (same-origin) | usage235 | 200 |
| GET `/api/spec` | text of `docs/SEMANTICS.md` | — | 206 |
| POST `/api/usage/23-5/events` | usage events (same-origin, ≤ 512 000 B) | usage235 | 230 |
| POST `/api/integration/continuations` | candidate continuations | continuations24 | 238 |
| POST `/api/voice/levels` | the page's blue 70 % / 50 % and W1 (same-origin, ≤ 10 kB, memory only) | dr_voice.set_levels | 250 |
| POST `/api/d24/verify` | re-derive the page's passports | contract | 258 |

### 3.3 Live candles

**`lab/live.py`.** Instruments `NQ` = `CME_MINI:NQ1!`, `ES` = `CME_MINI:ES1!`, `YM` = `CBOT_MINI:YM1!`, ticks 0.25 /
0.25 / 1 (`:29-30`). `start_minute_refresh` (`:38-80`): starts the voice; every 5 s (1 s after each 5-second mark;
operator 03.12 «при закрытии минуты сразу») fetches the three instruments in parallel, hands each to
`dr_voice.observe`, and once a minute to `knots235.observe`; errors stay per instrument; status in
`live/refresh_status.json`. `_tv` runs `node tv_fetch.mjs <symbol> 1500 [need5]` (12 s timeout). `aggregate_m1`
(`:115-130`): clock M5 from the minutes PRESENT (a minute without trades is not a hole; since 04.12, so YM keeps its
thin night and its ADR); only the group cut by the start of the read window is dropped. `_fetch` keeps `minute_bars`
for 2 h, merges the previous file up to 4 days back (the whole previous trading day if longer, 26.12), backfills M5 once a day when < 22 h is known, raises «stale» in
a session if the newest bar is ≥ 360 s old. Files: `live/<i>.json`, `live/<i>_refs.json`. `_put` / `_load` retry
(Windows refuses to replace a file another request reads).

**`lab/tv_fetch.mjs` → `lab/tv_passive.mjs`** (read-only by design, first line of each). For every CDP page
`tradingview.com/chart`: panes of the wanted symbol on 5 or 1 min (only 5 with `need5`), not loading, ≥ 50 bars;
script-«90» labels PDH/PDL/PWH/PWL/PMH/PML/8:30/9:30 from any pane of the symbol. One retry after 1.5 s. If no
M1/M5 pane exists (the operator keeps some on the hour chart): the **ChartApi data channel** (03.12) — private sessions
`drlab_m5_*` / `drlab_m1_*`, one series per session (two series in one session return nothing), `extended`, ≤ 7 s,
deleted in `finally`; tagged `source:'tv-data-channel'`. Candidates ranked by newest 5-min bucket, then M5 before M1;
`minute_bars` from an M1 pane in the same bucket. `switched` is always false. Live candles are shown, never written
into the history base.

**`lab/runtime_identity.py`**: source revision = SHA-256 of `lab/*.py` + `lab/q1/*.py` (LF-normalised); data revision
= name/size/mtime of `lab/.runtime/boxes_*`.

### 3.4 History base

`lab/build_market.py` (2006-01-01 … 2026-01-01 exclusive: **2026 hidden**; confirmed episodes; `market_<i>.npz`),
`lab/build_boxes.py` (every complete session box, weekdays; seven levels, colour, conf, side, fail; `boxes_<i>.npz`,
version `dr-lab-boxes-1`). `lab/scene21.py`: `SESS` in day minutes ADR (−270, −210, 120), ODR (180, 240, 510), RDR
(570, 630, 960) (`:36`); the trading day starts at 18:00 ET (−360); `_state(bars, k, obs, now, is_live)` (`:139-166`)
gives `complete`, `drH drL idrH idrL open close width box(up|down|flat) price conf side failed status` (status ∈ before
forming waiting noconf confirmed broken done; only closed M5 confirm or break). `scene24` replays a history date.

### 3.5 Trackers and side modules

- `lab/day_profile.py` — the author's day profiles (STRATEGY §2): contraction (ADR DR inside yesterday's RDR DR),
  upside / downside (no M5 close below the ADR DR low since 03:00, from 09:30 also the ODR DR low; mirror), strong
  (+ previous IDR mid untouched, all boxes green), expansion (+ widths ADR < ODR < RDR), range expansion, trumpet, no
  model. Served by `/api/profile`; its events are voiced (`kind 'profile'`).
- `lab/knots235.py` — STD knots of 23.5 and their touches each minute → `lab/.runtime/levels-23-5.sqlite3`.
- `lab/usage235.py` — the operator's usage journal (no prices) → `lab/.runtime/usage-23-5.sqlite3`; report page
  `/23-5/usage/`; CLI `export|summary`.
- `lab/volatility.py` — the button Volatility ([VOLATILITY.md](VOLATILITY.md)): calls, presses and what 90 % of the height would have called →
  `lab/.runtime/volatility/log.jsonl`; `lab/volatility_journal.py` counts them for the report page above.
- `lab/trades.py` — trade journal from a COPY of NinjaTrader's sqlite (never writes to NinjaTrader) →
  `lab/.runtime/trades/` (private); prop vs Sim101.
- `lab/nt_market_archive.py` — NinjaTrader M1 archive (NQ ES YM + micros) → `lab/.runtime/nt-market/`.
- `lab/circles90.py` + `lab/tv_circles90.mjs` — reads the script-90 3-6-9 circles after a 3/6/9 minute and after each
  5-min close (17.12), re-reads a pane «90» is still recalculating, speaks a new green one
  ([VOICE-CIRCLES90.md](VOICE-CIRCLES90.md), `tests/circles90_timing.py`).
- `lab/contract.py` — the SC-1.1 gate: every number of the page is a registered quantity, re-derived by the server
  (`contract/`).

### 3.6 `lab/.runtime` (git-ignored, private) — who writes what

| File | Writer |
|---|---|
| `boxes_*`, `market_*`, `now24_validation.json` | build_boxes / build_market / now24_validate (or copied by the launcher) |
| `live/{nq,es,ym}.json`, `live/*_refs.json`, `live/*_backfill.txt`, `live/refresh_status.json` | live.py |
| `live/dr_voice_seen.sqlite3` (tables `spoken`, `journal`), `live/dr_voice_status.json`, `live/dr_voice_*error.txt`, `live/day_profile_error.txt` | dr_voice.py |
| `live/tv_bridge.log`; config `tv_bridge.json` | tv_bridge.py |
| `levels-23-5.sqlite3` | knots235.py |
| `usage-23-5.sqlite3` | usage235.py |
| `volatility/` (`log.jsonl`, `state.json`) | volatility.py |
| `trades/`, `nt-market/` | trades.py, nt_market_archive.py |
| `server8735.{out,err}.log`, `autostart.log` | the launcher, the autostart task |
| `tv_solo.log` | tv_solo.mjs |
| `voice_page.log`, `voice_page/` (Edge profile) | voice_page.mjs |

### 3.7 Ports and processes

| Port | Process | Started by |
|---|---|---|
| 8735 | `server.py --port 8735 --integration --passive-live-refresh` (main checkout; the ONLY process that refreshes the live files) | the 23.5 launcher |
| 9222 | TradingView Desktop CDP | the 23.5 launcher |
| 8749 | `node tv_solo.mjs` (single-instance guard) | the 23.5 launcher |
| 8748 | `node voice_page.mjs` (single-instance guard) | the 23.5 launcher |
| 9334 | headless Edge of the voice page (CDP) | voice_page.mjs |
| 8767 | screen 24 classic (`start-dr-lab.ps1`) | by hand |
| 8741 | screen 24 + R9 (worktree `ekran-24-r9`) | shortcut «DR Lab 24» |
| 8773 | integration stand | by hand |

Short-lived children: `node tv_fetch.mjs` (3 every 5 s), `node tv_circles90.mjs`, `powershell dr_speak.ps1` (one per
spoken event), `pythonw nt_market_archive.py --launch-daily` (once a day, up to 30 min).
## 4. The page 23.5

Paths: `src/` = `design/sozvezdiya-23-5/src/`, `dist/` = `lab/dist/23-5/`.

### 4.1 Build

`src/build.py` assembles one script: `app.js` is the template; its marker `/*__INTEGRATION24__*/` takes, in order,
`integration.js continuations.js pullbacks.js time_sd235.js matrix235.js tp235.js ant235.js anc235.js sweeps235.js
usage235.js prof235.js notify235.js`; `/*__PANEL24__*/` takes `panel.js`; `/*__DRAWING235__*/` `drawing235.js`;
`/*__SC11__*/` the contract's `page_registry.json`; `/*__BUILD235__*/` the first 12 hex of the script's sha1 (stamped on
every usage event). `page.html` takes `panel.css` + `drawing235.css`. Output: `dist/index.html`, `dist/d24.js`,
`dist/usage/index.html`. Every module lives in ONE closure: never reuse shared names (`A st V pct sd clk band lbl pp`).
Build, then `node --check lab/dist/23-5/d24.js`, then restart 8735. `*.bak*`, `*.v1/.v2*` in `src/` are old backups,
not built.

### 4.2 Modules

| Module | What it is |
|---|---|
| `app.js` | the chart: layout and split screen, config, geometry (`geom`, `autoRange`), `render`, levels, STD grid and knots, reference levels, script-90 circles, the band frame, the R/X price column, hit-testing, inspector, interaction, alerts, live loading, `window.__d24` |
| `tp235.js` | TP-2.0: family F, true sessions T, window sessions T_W; band clock, bunches, windows, places; blue 70 % / 50 % (`tpLevels`, `tpReachLines`, `tpReachMarks`); voice hand-off `tpVoice` |
| `rblock235.js` | the pullback as one strip ½ R … 70 R (30.12): `rbOf`, `rbPlot`, `rbColumn`, its checkbox in ⚙ → Слои; hooks in `app.js::drawProjRX` |
| `notify235.js` | the day's notifications in «Сводка» (`GET /api/voice/events` every 15 s), soft highlight on the chart |
| `prof235.js` | «Профиль дня» box; a click lights the profile's defining lines |
| `usage235.js` | usage journal (view changes, hovers, opens, pointer trace in method coordinates; no prices) |
| `drawing235.js/.css` | drawing tools as in TradingView (ray, fib, box, vertical, path, gann, short/long, circle, text, line, arrow, oval, pen): floating style toolbar, right-click menu, Settings dialog (Style · Text · Coordinates), style remembered per tool, Ctrl + drag clones, Ctrl+Z / Ctrl+Y; per instrument in localStorage (18.12) |
| `matrix235.js` | the 27.10 time × SD table, now only `#tp=0` and the «Клетки» layer |
| `sweeps235.js` | «Съёмы лоу» SW-0.1, off by default |
| `time_sd235.js` | retired 26.10 view, route kept |
| `anc235.js`, `ant235.js` | «От этой свечи» (`#anc=1`), «Слой от Anthropic» (`#ant=1`); since 07.12 night ON THE BUTTON (operator: «да, на кнопку»; state kept in `localStorage drlab.anq`; the old full mode only by `#anc=1`): the quiet layer of «От этой свечи» over the main map (`anqChart`) — of each place its one 5 min × 0.1 SD cell with the most ends, at most 3 per side (densest first), the number = share of all M similar sessions whose M5 crossed that cell |
| `continuations.js`, `pullbacks.js`, `integration.js` | candidate trials (PB-0.1 off) |
| `panel.js` | «Сводка»: DR outcome of the whole family (+ «день недели / все дни») and the notifications; the inspector details |

### 4.3 Layout: one screen and ▥ 1–3 windows

- The top page with `drlab.d235.layout` `{n>1}` builds `#wins235`: N iframes `#win=i&n=N&inst=X`, always **YM · ES ·
  NQ** left to right (`layoutGet` rewrites the order every time). Frames and top talk by `postMessage` (`drlab235`:
  `inst`, `nt`, `focus`, `layout`, `xhair`).
- ⤢ in a window = that window on the whole page (others hidden, still running), ⤡ back.
- `CMP() = WIN && WN > 1 && !WFOCUS` (`app.js:121`) = «compact, 2–3 charts side by side»: thinner lines (`LW`, `LA`),
  price axis 38 px, small right field, opens zoomed fully out, and only here the far view (4.4).
- Double click: a drawing first; price axis = auto range; time axis = fit session; in 2–3 windows anywhere = ⤢ / ⤡;
  on the single screen an empty place opens the three windows (operator 03.12).
- «Сводка» toggle per window (`drlab.d235.panel[.wN]`); windows open with it closed.
- **A window that did not come up** (07.12): the top page checks every 5 s that each frame holds a page of 23.5
  (`__d24`); a frame without it for 10 s (the browser's error page: the tab was restored before the server) is replaced
  by a new frame of the same instrument (`alive`, `onLoad` in the top-page block of `app.js`).
- **Shared cursor** (07.12, operator: compare one stretch across instruments). The window under the mouse posts
  `{drlab235:'xhair', win, t, z}` to the top page on every mouse move (`xhairTell`, only when the value changes; `t:null`
  on leave), the top page forwards `{t, z}` to the other frames. Since 07.12 (later; operator: two monitors, the same
  23.5 duplicated in browser tabs) the cursor and a notification click go over `BroadcastChannel('drlab235')` (`XBC` in
  `app.js`, `notify235.js`): every 23.5 page and frame of the browser hears them, in any tab or window, and the single
  screen posts its cursor too; `postMessage` through the top page stays only where BroadcastChannel is missing. `t` = the M5 under the cursor, ET minutes of the trading
  day, candle middle (`snapT`). `z` = the cursor's price in IDR units of the session on that window's screen:
  `z = (P − IDR low) / (IDR high − IDR low)` — 0 = IDR low, 1 = IDR high, `1 + k` = +k SD, `−k` = −k SD (the SD grid of
  23.5 steps by the IDR width from the IDR edges, `levels()`); `null` while that session has no IDR. A receiving window
  draws the vertical dashed line at `t` and the horizontal one at its own `IDR low + z × IDR width` (the same SD of its
  own session; its session is the one on its screen), with grey time and price tags. Its own cursor always wins.
  **Since 07.12 evening** (operator: «синхронизация по Standard Deviation … своего времени»): `z` is measured in the IDR of
  the session whose TIME the cursor is in (`sdKeyAt`: before 19:30 the day before = yesterday's RDR, ADR from 19:30, ODR
  from 03:00, RDR from 09:30; the gaps belong to the session before), and the message carries its key `k`; every
  receiver draws `IDR low + z × IDR width` of ITS OWN session `k` (`sdSess`), whatever session it shows. A session not
  begun yet falls back to the one on screen. A receiving window whose own cross stayed set without a mouseleave (another
  monitor) drops it when a remote cursor arrives and it is not hovered (`xRecv`). Drawn
  on a transparent layer `#xov` over `#cv` (`drawXov`, once per animation frame, and after every `render`), never by
  re-rendering the chart: same-origin frames share one main thread, and a full render is ~75 ms (NQ, 07.12), so the
  old way (a full render of each other window on every new M5 under the cursor) made the screen stutter. Delivery
  measured 3–6 ms.
- **The cursor layer `#xov` also carries the window's own cursor** (07.12, operator: «плавно, нативно, отдача
  моментальная, не проигрывая в остальном»). `render` no longer draws the crosshair, the cursor's price tag, the alert
  «+» or the cursor's time tag; `drawOwnCross` draws them on `#xov` with the same look and rules (no time tag while a TP
  window's tag is shown, `V.tCurTag`; the plain time labels within 42 px of the cursor are covered, `V.tLab`; `V.alPlus`
  is set on every move by `alPlusBox`). A mouse move renders the chart only when something on it changes: the hover
  object (`hoverKey`, as before), the lit × of an alert (`alHotId`), or — while a TP focus tag stands on the time axis —
  the M5 under the cursor (`drawTimeAxis` moves that tag out of the cursor's way). Otherwise only `#xov` is repainted
  (≈1 ms instead of a 60–100 ms render, measured 07.12). `render` keeps `V.fastKey`, the state it was drawn with.
  Anything new on the chart that depends on the cursor must either go on `#xov` or into that key.

### 4.4 View, zoom, «− + ↺»

- `geom` builds `V`: `plot`, `axisW`, `projW` (R/X column), `bandH`, `far`, `taxisY`, `proj`, `X/T` (time ↔ px),
  `Y/P` (price ↔ px). `V.bandOv` = how far the band rises into free space above it, capped at
  `min(plot.h·bandRise%·(far ? .5 : 1), 1.45·band.h)` (operator 03.12: «полоса не раздувается»).
- **Far view** `farView() = CMP() && !st.free && st.v0 < box start − 30` (`app.js:1238`). Only in 2–3 windows
  (04.12): band half as tall, half its room and rise, only bunch columns (or the hovered one), no shares, no line words.
  **The single window never squeezes the band** (04.12: «на одиночном экране мне нужно видеть полную картину этих
  боксов … там я рассматриваю детали»).
- `autoRange`: DR box, zones still possible, strong «Клетки», the next STD within 30 % of the frame, **always the blue
  70 % / 50 %** (04.12), the selected «Профиль дня» lines; room below for the band.
- Wheel: over the price axis/column = price scale; Ctrl or free mode = zoom under the cursor (to 20 min); Shift /
  horizontal = pan; plain = more or less history on the left, right edge fixed. Drag: plot pans / moves price; price
  axis scales; time axis changes span; the column of clusters (right of the scale) scales the price as the scale does
  (07.12 evening). Speed (07.12 evening, CPU profile): `num` keeps one Intl.NumberFormat per digits and a string cache;
  `placeNav` reads the plate size once; knots once per frame (`allKnots`); while a wheel / drag gesture runs
  (`gestureStep`, 0.2 s) `cloudsOf` carries the last exact constellation geometry by the axes' affine map
  (`cloudsMoved`) and remakes it exactly after the gesture. YM wheel frame ~190 → ~15 ms. The haze of a constellation is a cached bitmap (`hazeDraw`, 07.12 night): the canvas blur on every frame held a large screen at 15 fps on YM; now 51. The default view keeps the time ahead to at most half of the chart (`halfAhead`). The selected area («Выбранная область») can no longer be made by any gesture (operator 07.12 evening:
  «оно мне не нужно»; Shift-drag, column drag / click, band drag / click removed; `st.area` only from the address).
- ↺ / Alt+R (also к/К) = `fitSession` (RDR from 09:05). − / + = span ×1.35^±1 with the right edge fixed.
- **`placeNav`** (`app.js:4226`, 04.12): the «− + ↺» plate stands right of the live candle (history: the last bar) +
  14 px, just above the band; clamped left 8 px and right before the level names (`proj.x − width − 64`); always shown,
  opacity .38, 1 on hover, does not move while the mouse is on it. Reason: the usage journal (23.11–04.12) puts his
  pointer right of the middle in the lower half by the live candle; the top-left corner gets 1–2 % of the time.
- Esc clears, in order: notification highlight, drag, pin, area, tool, strip pin, replay. ← / → step the replay by 5 min.

### 4.5 TP-2.0 band (over the time axis) and the blue 70 % / 50 %

- Families: `GET /api/d24/family?…&view=conf[:all]:rpre:held[:tw=W]`; T = the family's sessions whose DR held, T_W =
  one window's sessions. The window shown at rest: pinned, else the window of today's deepest point, else W1.
- Clock: 15-min cells. **R side** = when the max pullback before the session top happened (share of the whole family
  N); **X side** = when the window's tops were made (share of |T_W|). Bunch = dense region (`tpRegions`), needs
  `max(4, ceil(N/20))` sessions.
- **Vertical lines**: solid «50%» = by the close of this M5 half of ALL known events of the set had happened; dashed
  «70%» = 70 % of all, cumulative from the start, not of the remainder (`tpQuant`, `tp235.js:76-81`). Words only for the
  hovered line, on a dark plate (04.12; earlier «½», read as «1.2»).
- **Windows**: W1 = first bunch → median; W2 = median → 70 %; «late» after (until 15.12 «позже»); «до окна» before W1.
  Capsules carry the family share; a click pins a window (`#tpw=W2` too); a second click releases.
  Colour by the scenario in force (07.12 night, `tpWindowState`): ACTIVE green = today's deepest point is in it; OVER red
  = it held that point once (`tpHeldWindows`, running minimum over the day's M5; live since 29.12 with the forming one), then price went deeper in a
  later window; MISSED red = its time passed without holding it; NOW / AHEAD grey. The ✓ (visited) is separate.
  Places of R of the other windows (`tpOthers`): only of windows not earlier than the one in force (`tpGone`, 30.12).
- Column numbers on dark plates `rgba(10,11,15,.86)` beyond the column's end; hovered one 11.5 px.
- **Blue 70 % / 50 %** (`tpLevels`, `tp235.js:266`): the highest 0.1-SD cell that at least q % of the window's
  sessions' tops reached. Colour `TP_BLUE = #2F8CFF` (04.12; band X columns keep `cfg.X = #72A9EC`). Across the whole
  chart and through the price scale with no gap (03.12); **solid until the first closed M5 that traded at the level
  since the window's start, dashed `[6,4]` and dimmer after** (03.12 rule, restored 04.12 after the executor had dropped
  it in a081999); never touched = solid to the edge. In the column: words «70% · +1,2» 11.5 px (10 px in a narrow column),
  dashed once touched.
- **Earlier windows' reached levels stay** (operator 07.12 night: «если при V1 были достигнуты уже 50-70 … пускай тускло,
  но … светятся»): when the window on screen is a later one (today's deepest point moved on, or a pin / hover), the 70 % /
  50 % of every earlier window that price already traded at today (touch from the session start) stay — `tpPrior`:
  width 1.5, dash `[4,4]`, alpha 0.6 / 0.48; in the column «W1 · 70% · −0,6» (narrow: «W1 70%»). Never touched = not kept;
  a level at the price of a line already drawn is not drawn twice. The window families come from `tpView` (`_tp.byW`).
- **After the DR break the lines stay** to the session end (operator 07.12: «50-70 не удаляется, даже если DR сломан …
  остаются до конца временного окна»). The break view (the break family) has no TP; `tpKeep` (`tp235.js`) builds the
  confirmation family's view on the last M5 before the breaking one (`sess(…, failed − 5)`, its window at rest, no pin)
  and `render` draws its levels with `tpReachLines` (touch counted from the session start, so dashed once traded at).
  That family is asked on its own (`snapOf(D, s, true)` → `requestFamily(…, direct)`, key `…|keep<min>`), beside the
  integration scene, which carries only the view on screen.
- The time band keeps its own height whatever room a price drag frees (`bandOverlay() = 0`, 07.12) and carries no
  «X продолжение слома» / «R откат против слома» words.
- `tpVoice` (`tp235.js:301`) posts the window at rest (never a hovered or pinned one) to `POST /api/voice/levels`:
  `{instrument, session, side, edge, width, levels:[{q, price}], w1:[start, end] (day minutes) | null}`, the same body
  at most once a minute; live only, not in replay, not after a break. See 5.3.

### 4.6 Other layers and panels

- STD grid: steps 0.5 … 4 SD and 10 SD from the IDR edge; on the side of the box colour from the box end, confirmation
  only refines it (`AGENTS.md:52-55`); past grids (yesterday's RDR, ADR, ODR) across their own box; ±10 rays.
- STD knots: steps of ≥ 2 sessions within ES 0.25 / NQ 1 / YM 2 points; green `#4CBF86`, 3+ `#7DF0AE`, reached grey;
  names in the order of time, left to right: RDR вчера · ADR · ODR · RDR (07.12 evening; was RDR · RDR вчера · ODR · ADR
  since 03.12; also lab/knots235.py and «90» v125). Rings only on knots (03.12). Forming box: no IDR fractions, STD from start + 30 min,
  recomputed each M5. Since 07.12 every grid makes knots on BOTH sides, whatever side the newest session took or broke
  (operator: «они должны всегда целый день, если не достигнуты, оставаться зелёными»; ES ODR +3,0 · ADR +0,5 vanished
  when ODR broke short); a member's ring only on a step its grid shows. Script 90 v122 does the same. Since 07.12
  evening a member on the side out of play of the session on screen is ringed at the left of its box hour too («кружок
  не может быть 1, всегда 2»).
- White knots (07.12 evening, operator: «такие же самые кружки, только … белого цвета … когда совпадают standard
  deviation … с low DR ADR»): an STD step of one session within the knots' tolerance of a DR or IDR edge of ANOTHER
  formed session (`drEdges`, `drKnots`) — the same rules as the green: line from the later box end until reached
  (`KNOT_W #F4F6FA`), grey after; the member step ringed with a white fill and dark figures (`knotRing`); name over the
  line «ODR −3 · ADR DR low». A step in both kinds keeps the green. Script 90 v124 does the same.
- A hovered thing whose price is within one tick of a past session's DR or IDR edge lights that band too and carries it
  to the right edge (07.12 evening; ES: ADR IDR low 7268,75 one tick from today's IDR high 7268,50).
- The last price and the countdown to the M5 close are on the scale also while the box forms and before the session
  (07.12 evening: «как было раньше»; `sess()` names `priceNow` only from the formed box).
- A hovered past level (an ADR / ODR / yesterday's RDR edge, DR or IDR, or a past SD step) runs to the right edge while
  under the cursor and keeps being hovered along all of it; at rest it keeps its own length (07.12, `drawPrev`,
  `drawPastStd`, `pstdHit`).
- Reference levels PDH/PDL, PWH/PWL, PMH/PML (from script 90), 8:30 / 9:30 opens; `stateLine` = solid until touched,
  dashed after. ±10 and the 00:00 NY line as in TradingView, gone at 17:00 NY.
- «Сводка»: the DR outcome of the whole family and the day's notifications (`ntText` by kind; the 04.12 voice
  additions bring their own `text`); click = show on the chart (switches instrument / session or hands over to that
  window), mutes it; seen marks `drlab.d235.ntseen`.
- «Профиль дня» box under the inspector (live only). Inspector `#insp` bottom right: hovered, else pinned, else empty.
- Price alerts `drlab.d235.alerts` (the «+» menu at a price; drag, right click deletes; chime + notification).
- Usage tracker on by default; off by `#usage=0` or `localStorage drlab.usage235.off = 1` (the hidden voice page) or ⚙.

### 4.7 Address flags, storage, debug handle

Hash: `inst date session at ev view det area pt lvl col scope=all zone geo cells hov`, `tp=0`, `tpw=W`, `anc=1`,
`ant=1`, `usage=0`, `trial=…`, `mode=continuations`, frame `win n inst`. localStorage: `drlab.d235.layout`,
`drlab.d235.cfg` (+ backups), `drlab.d235.cfgOpen`, `drlab.d235.alerts`, `drlab.auto`, `drlab.d235.panel[.wN]`,
`drlab.d235.ntseen`, `drlab.d235.drawings.v2` (v1 per day, migrated once and kept), `drlab.d235.drawstyle.v1`, `drlab.d235.drawbar.v1`, `drlab.d235.drawclip.v1`, `drlab.d235.trials*`, `drlab.usage235.q[.wN]`, `drlab.usage235.off`;
sessionStorage `drlab.d235.fsauto`. `window.__d24` (`app.js:4812`): `st A render cur V hit cfg verify levels stdKnots
refLevels pastStd sd10Rays … tp() tpHit contract() ant()`; also `window.__usage235`, `window.__anc`.

### 4.8 Page tests (against the live server)

Run `node tests/<file> http://127.0.0.1:8735` (pass the origin; the test adds `/23-5/#…`). Some need `--integration`.

| Test | Guards |
|---|---|
| `tp235_page.mjs` | TP core: T / T_W, verified passports, windows partition T, hover / pin, `#tp=0` |
| `tp_focus235.mjs` | focus cell inside the open window |
| `visit_states_page.mjs` | visits of zone cells kept apart from final R/X |
| `ant235_page.mjs`, `cells235_page.mjs`, `matrix235_page.mjs`, `sweeps235_page.mjs`, `continuations235_page.mjs` | their layers; restoring the original when off |
| `time_sd235_page.mjs` | the retired time × SD stays off (guard of 26.10) |
| `dblwin235_page.mjs` | double click windows ↔ one; order YM ES NQ (flaky once on 04.12, passed on rerun) |
| `draw235_page.mjs` | drawing tools as in TradingView |
| `net_recover235_page.mjs` | recovery from a hung / failed request without reload |
| `fresh235_page.mjs` | an open page takes a new build by itself and stands as it stood; busy hands get the button; no loop |
| `notify235_page.mjs` | «Сводка» = outcome + notifications; click, mute (every event of the day, 1HH too), Esc |

Python: `tests/dr_voice.py`, `tests/passive_live.py`, `tests/*235*.py`. Visual check: headless Edge 1900×1000, one
window and three (`localStorage drlab.d235.layout = {"n":1|3,"v":2}`), look at the PNG.
## 5. Voice: what is said, when, and by whom

The voice is a female English voice (Windows SAPI, «Microsoft Zira Desktop» first, rate 5, pitch +15 %) that says
events of the three instruments YM · ES · NQ while the server 8735 runs with live polling. It never depends on a
browser being open (since 04.12, see 5.4).

### 5.1 The chain

| Step | Where | What |
|---|---|---|
| 1 | `lab/live.py:38` `start_minute_refresh` | started with the server's live refresh; calls `dr_voice.start()` (speaker thread) |
| 2 | `lab/live.py:44-60` | every 5 s (1 s after each 5-second mark) each instrument is fetched from TradingView and handed to `dr_voice.observe(inst, data)` |
| 3 | `lab/dr_voice.py:342` `observe` | gathers `session_events` + `more_events` + `day_profile.state(...)[1]`; filters; queues the new ones |
| 4 | `lab/dr_voice.py:380` `_speak` | one thread; runs `powershell -File lab/dr_speak.ps1 -Instrument X …` per event; status in `lab/.runtime/live/dr_voice_status.json` |
| 5 | `lab/dr_speak.ps1` | builds the phrase («Y M, …») and speaks it through SSML |
| 6 | `lab/dr_voice.py:304` `_journal` | every event of the day goes to the table `journal` of `lab/.runtime/live/dr_voice_seen.sqlite3` with `said` true/false |
| 7 | `GET /api/voice/events` (`lab/server.py:115`) → `notify235.js` | the page's «Уведомления · YM · ES · NQ» list in «Сводка» (the `profile` kind is not listed there: «Профиль дня» box shows it) |

**Once only.** Every event has an id (`<inst>:<trading date>:<session>:<what>`; «boxsoon» has no instrument in it, 1HH has
no date: `<inst>:hh1a|hh1:<unix time>:<side>`, so the day of an event is read from the journal, never from its id); the
table `spoken` of the same sqlite file keeps the ids already said (`_seen`, `lab/dr_voice.py:287`). A touch said on the
minute inside a forming M5 (`said_as`) is not said again when that M5 closes.

**Never stale.** `observe` drops (keeps unsaid in the journal) anything that happened before the server started, more
than 180 s ago, or that was already true on the first poll after launch (`_primed`); a page level counts only once a poll
after it was handed over saw it unreached. So a restart never makes the voice read out the morning.

### 5.2 Events and phrases

Since 29.12 the session is spoken by its name: ADR = Asia, ODR = London, RDR = Regular (`SAY_NAME`, `dr_speak.ps1 -Session`); ids and
notifications keep the abbreviations.

Day minutes are New York time from 00:00 of the trading day (ADR box −270…−210 = 19:30–20:30 of the evening before, ODR
180–240, RDR 570–630; `lab/scene21.py:36`). «Box» = the formation hour. All M5 rules follow `docs/STRATEGY.md` §1.3–1.6.

| kind | When it is said | Phrase (after the instrument) | Source |
|---|---|---|---|
| `boxsoon` | 5 min before the box closes (20:25 / 03:55 / 10:25) | «Five minutes to London D R box.» (once for the three instruments) | `more_events` |
| `box` | the box has closed (all 12 M5): green close > open, red <, grey = | «Regular D R box green.» | `more_events` |
| `early` | first M5 close beyond the IDR but inside the DR, before the confirmation (early indication) | «…, early indication long.» | `more_events` |
| `pre` | the forming M5 trades beyond the DR, not closed yet | «beyond London D R. Not confirmed, wait for the close.» | `session_events` |
| `activation` | the first M5 CLOSE beyond the DR (confirmation) | «Activation London D R, Y M» | `session_events` |
| `sd` | 0.5 and 1 SD from the IDR edge reached by the extreme (minute data when available); 0.7 SD removed 04.12 | «zero point five standard deviation. Tuk.» | `session_events`, `SD_LEVELS` `lab/dr_voice.py:43` |
| `tp` | the blue 70 % / 50 % levels of the page reached | «seventy percent level reached.» | page levels, see 5.3 |
| `back` | after the confirmation: first touch back of the DR edge, then of the IDR edge (0); not on the confirming M5 itself; before a break | «pullback into London D R.» / «… into London I D R.» | `more_events` |
| `retire` | after the confirmation, first touch of −0.7 (retirement setup zone), before a break | «…, retirement zone, minus zero point seven.» | `more_events` |
| `prebreak` | the forming M5 is beyond the opposite DR edge | «beyond the opposite London D R. Break not confirmed, wait for the close.» | `session_events` |
| `broken` | an M5 close beyond the opposite DR edge (DR false) | «London D R broken.» | `session_events` |
| `level` | price COMES to ADR mid (IDR mid of today's ADR) or to yesterday's RDR DR high / low, IDR high / low: an M5 trades at it while the M5 before did not; once per part of the day (to 03:00, 03:00–09:30, from 09:30, `DAY_PARTS` `lab/dr_voice.py:174`) | «Asia D R mid.» / «yesterday Regular D R high.» | `more_events` |
| `window` | the family's pullback window W1 begins / ends (only while the DR is whole and the page's levels match the server's side, edge and width) | «…, pullback window W 1 begins.» / «window W 1 is over.» | `more_events` + page |
| `invalid` | the window holding today's deepest pullback is overtaken: price strictly beyond it in a later window, at once inside the forming M5 (29.12; from 15.12 on its close); once per window and session | «…, window W 1 invalidated, W 2 active.» | `more_events` on the server's candles + the page's `wins` |
| `profile` | the author's day profile changes (contraction, upside / downside, strong, expansion, range expansion, trumpet, model broken) | e.g. «upside model. Expect longs, the previous high, then one standard deviation.» | `lab/day_profile.py` |

Events of `more_events` carry `say` (passed as `-Say`) and `text` (the Russian line in the notifications, used by
`ntText` in `notify235.js` as its fallback). Deliberately NOT voiced: the break of a «Кластеры DR» cluster (operator
04.12: «кластер мы только сегодня сделали, мне нужно его опробовать») and the green STD knots (03.12 backtest: no edge
over a single STD at the same distance).

### 5.3 Levels the page hands over

The blue 70 % / 50 % lines and the W1 window are computed by the PAGE (family clock, TP-2.0), not by the server, so that
the voice says exactly what the trader sees. `tp235.js` `tpVoice` posts to `POST /api/voice/levels` (same origin only,
body ≤ 10 kB, `lab/server.py:250`) at most once a minute per change:

```
{ instrument, session, side, edge, width, levels: [{q: 70|50, price}], w1: [startDayMinute, endDayMinute] | null }
```

Only the window «at rest» is sent (today's window, else W1); a window under the mouse or pinned is the operator's look,
not the voice's (`F._tp.hover`, `why === 'pin'`). `dr_voice.set_levels` keeps them in memory with the time each price was
first seen; a level already reached before it was handed over is not said. The same levels also go to TradingView
«Dark» and BASE through `lab/tv_bridge.py` (off unless configured), each with its touched flag. After the DR break the
page hands over the levels kept from before it (`tpKeep`, same side / edge / width as before), so TradingView keeps them
to the session end; a page on «Исходная» after the break hands over nothing. The voice still stops counting at the break.

### 5.4 The hidden voice page (always on)

`lab/voice_page.mjs`, started by `start-dr-lab-23-5.ps1` (also at Windows logon): keeps one headless Microsoft Edge
(`--headless=new`, CDP port 9334, own profile `lab/.runtime/voice_page`, no sign-in, no sync, muted) with
`http://127.0.0.1:8735/23-5/` in three windows YM · ES · NQ (`drlab.d235.layout` n=3) and the usage journal off
(`drlab.usage235.off`). Every 30 s it checks that the three frames have `A.day.status === 'ok'`; otherwise it reopens the
page, and restarts Edge if Edge is gone. One instance: it holds 127.0.0.1:8748. Log `lab/.runtime/voice_page.log`.
Check it: `node <cdp script> 9334` or the log; `GET http://127.0.0.1:9334/json/list` lists its page.

### 5.5 Testing the voice

`tests/dr_voice.py` (synthetic sessions: activation only on a closed M5, gaps, break, SD reaches by minute data, startup
silence, dedup, and the 04.12 additions: box soon / colour, early indication, pullback DR / IDR, −0.7, W1, yesterday's
RDR arrival). `tests/passive_live.py` (M5 aggregation from minutes, a failing feed isolated). Speech itself:
`powershell -File lab/dr_speak.ps1 -Instrument NQ -TestAudio` plays a sample (it is loud: not during the operator's
trading without asking).
### 5.x 1HH (07–08.12)

The whole of it — rule, voice, TradingView line, page, speed, open edges — is in [docs/1HH.md](1HH.md). In short:
`lab/hh1.py` counts YM / ES / NQ × 1H 2H 4H 7H D on every poll (live.py `feed` → its own store
`lab/.runtime/live/<inst>_hh1.json`); `dr_voice.observe` adds `hh1.events` (first A: «one H H, Y M, red, start looking»,
B: «… signal»; `dr_speak.ps1 -Raw`); `lab/hh1_tv.py` draws the bold line on TradingView (`tv-palette/tools/push-hh1.mjs`);
`GET /api/hh1` feeds the table of «Сводка» and the pulsing line of 23.5 (`hh1235.js`).

## 6. TradingView Desktop

### 6.1 The channel

TradingView Desktop exposes CDP on `127.0.0.1:9222` only when started with `--remote-debugging-port=9222`; only the 23.5
launcher restarts it (3.1). Each TradingView window is one CDP target of type `page` with a `tradingview.com/chart` URL;
every reader loops over ALL of them (the 30.10 «ES flips to NQ» bug came from reading only the first window). Target ids
change on restart: match by layout or symbol. The connection library is the local `tradingview-mcp` checkout
(`TV_MCP_DIR`, default `%USERPROFILE%\Claude\tradingview-mcp`); `tv_solo.mjs` and `voice_page.mjs` use a raw
WebSocket. In-page API: `window.TradingViewApi` — `_chartWidgetCollection.getAll()`, `chart(p)`, `chartsCount()`,
`getAllStudies()`, `getStudyById(id).isVisible()/setVisible()`, `layoutId()`, `_chartApiInstance`.

Readers: candles (3.3, read-only); script-90 circles (`lab/tv_circles90.mjs` + `lab/circles90.py`: labels of style
`cir` of the study «90min Cycle Extremes» on 1/5-min panes, read 3 s after a minute whose root is 3/6/9 and after each 5-min close (17.12); active = opaque,
not grey). The strong RIZ, yellow and white (18.12, drawn as on TradingView since 23.12; `lab/tv_riz.mjs` + `lab/riz235.py`, `GET
/api/riz`): the boxes of every visible study «RIZ…» on NQ / ES / YM panes, read only while 23.5 asks (every 10 s). RIZ has
no labels: its digits (the RIZ's own timeframe) are the text of a second, transparent box of the same top and bottom.
Yellow starts at ×4 in both scripts, ×3 is white, ×2 stays blue and is not taken. Both are drawn on 23.5 by the rules of TradingView's own box
renderer, at the scale of his window (`riz235.js`). RIZ itself is never touched. `tools/list-riz.cmd` (19.12) reads once
and prints the list for checking.

**Prices and depth of his charts (measured 23.12.2026).** Every pane is contract-adjusted («B-ADJ» on): the candles before
the last roll are shifted by the sum of the roll gaps, so an old price on his screen is not the price of our tape or of
NinjaTrader. To put an old level on his chart, add the shift of that trading day = the daily candle of `…1!` asked with
`backadjustment: "default"` minus the same candle without it. Near a roll our tape can sit on the neighbouring contract: take
the shift that fits the day's high and low. At every roll all old prices move again (the next one is in the middle of March
2027), so a list of old levels lives for one quarter. His plan gives about 10–13 thousand candles per timeframe: 1 min ≈ 10
days, 5 min ≈ 7 weeks, 1 h ≈ 2 years, 4 h ≈ 6–7 years, the day since 2003. An expired contract (`CME_MINI:ESM2025`) gives its own
last 10 thousand: that is how to see old small-timeframe candles. The ChartApi fallback of `tv_passive.mjs` (3.3) asks for
unadjusted candles: equal to his panes since the last roll, different before it, so in the first days after a roll
yesterday's levels read through the fallback may be off by the roll gap (read from the code, not seen on the screen, not fixed).
The clusters' reader `tv_clusters.mjs` asks for adjusted candles since 28.12.2026; before that its bands older than 14.12 stood
off his charts by 271.5 (NQ), 62.5 (ES) and 396 (YM) points, measured.

### 6.2 Layouts

| Layout | Role | An agent may write? |
|---|---|---|
| **BASE** | the operator's trading layout, in all his TradingView windows, autosave on | **only on his explicit word for that change**; then the same change on every pane that holds the study. Standing word 07.12: the 23.5 bridge writes its blue 70 % / 50 % here |
| **«Dark»** | the accepted dark palette (25.11) and the target of the 23.5 bridge; opened in an extra tab | yes, through the tv-palette tools |
| Unnamed | held a rejected «BASE · dark» attempt, restored | no |
| «dow» | test bench layout | tests only, restore after |

Layout ids are in the private `tv-palette/AGENTS.md`, not here. **RIZ scripts are never touched** (RIZ v9.7 MTF, RIZ
BLUE, «RIZ v9.8 · dark»). Every BASE change keeps a snapshot first (`tv-sd10/perf/base-before/`) and an input-carry log.

### 6.3 Script «90» (90min Cycle Extremes)

On BASE (all 4 panes: YM M5, ES, NQ M5, NQ M1) since 07.12 evening **v126** (v125: knot names in the order of time; v126: the forming box joins the knots from its 30th minute — ODR 03:30, RDR 10:00 — both sides, re-read with each M5, as 23.5; a forming ADR is left out) (v122: knots on both sides of every grid all
day; v123: the «Кластеры DR» solo input, 6.4; v124: knot line 3 px (three sessions 4), every member ringed with its
session and step «ODR +3,0», the name in tokens coloured as 23.5 — RDR white, ODR yellow, ADR light green — one label
per token at the same point in a monospaced font shifted by no-break spaces; white knots SD × DR/IDR edge, for which the
security tuple carries each box's DR high / low); before that v121 since 03.12 RDR. Draws the DR/IDR grid of ADR/ODR/RDR with STD
steps by box colour (the same rule as 23.5), ±10 IDR rays symmetric from each IDR edge, the 00:00 NY line and open,
90-min SMT boxes (only on 1–15 min), SYNC and 3-6-9 circles (1–5 min), NDOG/NWOG captions, PDH…PML / 8:30 / 9:30 labels,
and the STD knots of 23.5 (≥ 2 sessions within ES 0.25 / NQ 1 / YM 2; green, grey once reached). **Source of truth:**
the private GitHub repository `FARTOFALOS/TRADING` (`90.pine`, every TradingView version in `history/tradingview/`,
CHANGELOG) — clone it afresh. Local `C:\Users\Admin\Claude\TRADING` (unrelated old history; never merge or push from it)
and `C:\Users\Admin\Claude\Projects\90` (June; its git remote embeds a credential — never print or use it) are stale.
Work files: local `C:\Users\Admin\Claude\tv-sd10` (`fix-1203/` = v118–v121, `perf/` tools). A test version «zz 90 v105
test» (5-min circles decided by the 1-min chart) waits for his word. Never put the Pine source into this public repo.

### 6.4 «Кластеры DR» (04.12)

Private indicator «Кластеры DR · прошлые DR/IDR» (as M7DR's «previous DR levels»): for every finished ADR / ODR / RDR
two translucent blue bands, IDR→DR high and DR→IDR low, extended across the chart; overlaps darken = clusters. Always
computed on M5 through one `request.security` returning a flat array, so history does not depend on loaded bars.
Inputs: trading days back 15 (1–60, each session type counted apart), RDR / ODR / ADR on, today's finished sessions on,
colour #3D7BFF at transparency 86, extend both ways on. On BASE on YM, ES and NQ (the operator added ES and NQ himself).
Source: private `FARTOFALOS/TRADING`, folder `clusters/` (pushed from a fresh clone); work copy
`tv-sd10/clusters/` with tools `check.mjs` (compile via `translate_light`), `save-new.mjs`, `save-next.mjs` (allow-list
of this script only), `add.mjs` (writes BASE: only on his word). A leftover «zz Кластеры DR debug» is in the account. A
cluster break is NOT voiced yet (his decision, 04.12).

**Solo eye — `lab/tv_solo.mjs`** (04.12). Once a second, in every chart page and every pane holding a study named
`^Кластеры DR`: the eye turned ON → every other study visible at that moment is hidden, their ids kept in
`window.__drSolo` and `localStorage drSolo|<layout>|<pane>|<studyId>`; the eye turned OFF → exactly those come back
(the ones he had hidden himself stay hidden). The first state seen is taken as is. Since 07.12 (operator: keep 90's
DR/IDR with their logic, all SD and the green knots) a visible «90» with the input «Только DR/IDR, SD и узлы (глаз
«Кластеры DR»)» (v123, `in_142`, declared last) is not hidden: that input is turned on, and off again with the eye (only
if it was off before); kept as `{hidden, solo:[{id, in}]}` (an old plain array still reads). v123 computes everything as
before and, on the last bar, makes transparent all that is not DR/IDR (both modules), their SD, the SD10 rays or the
knots: 90-min boxes, SMT, bridge markers, SYNC, target, 3-6-9, RTH gap, sessions, NDOG/NWOG, PDH…, opens, 00:00. Touches
only visibility and that one input, never the study list. Single instance on 8749; log `lab/.runtime/tv_solo.log`.

### 6.5 Bridge 23.5 → «Dark» and BASE

`lab/tv_bridge.py` inside the server: on `POST /api/voice/levels` it queues the 70 % / 50 % and runs the private
receiver `tv-palette/tools/push-levels.mjs` (stdin JSON) only when levels appear, change, get touched or the session
changes; cleared only at the session end (07.12 later: a DR break leaves them, and an empty list within the session is
ignored — a page built before that day still sends one after the break); retried at most every
5 min if no target layout is open. Config `lab/.runtime/tv_bridge.json`: `layout_ids` (since 07.12 `["JQAY3Tb6",
"kUwtVNuo"]` = «Dark» and BASE, operator 07.12 «сделай в бейс»), `color` `#2F8CFF` (TP_BLUE). The receiver never writes
Unnamed. Look = 23.5 (`tpReachLines`): rays from the session start, width 2, solid while ahead, the whole line dashed
and at 0.75 alpha once touched. The touch is the page's own `tpLvlHit` (the same as the screen's dash), sent as `hit`;
the bridge keeps a touch for the rest of the session (`_touched`), so a page built before the flag cannot turn a line
solid again. Removes only its own rays (recorded ids per layout and the label «70% · +1.1»; the « · 23.5» suffix dropped 07.12 night, operator: «лишние данные»). Off unless `enabled` or
`DR_TV_BRIDGE=1` (enabled on this machine); errors only to `live/tv_bridge.log`.
Since 07.12 night the page also hands over `prior` — the earlier windows' levels price already reached (`tpPrior`):
`dr_voice` never says them (not in the voice targets), `tv_bridge` sends them with `w` and the receiver draws them dim
(`rgba(…,0.5)`, width 1, dashed, label «W1 · 70% · +0.6»). A page without the field (built before) keeps the session's
last known `prior` (`_prior`), so an old and a new tab never take turns removing them. Two panes of one symbol in one
window (BASE: NQ 5m and NQ 1m) share drawings: the receiver draws in the first and skips a pane where its new rays
appear within 6 s — before that fix every bridge line on BASE NQ lay twice. After a change of `tv_bridge.py` or
`dr_voice.py` the server must be restarted (the launcher does it when the code changed); the open pages and the hidden
voice page need a reload to send the new fields.

### 6.6 Alerts

The alert server rejects script «90» (`study_error`), so alerts run on a separate private off-chart script «SD10 +
00:00 NY» v3.0: four «Any alert() function call» alerts on NQ1!, QQQ, YM1!, ES1!, **expiring 2026-12-25**. Do not
delete that script.

### 6.7 Pine and platform lessons already paid for

- `x != na` is never true: use `na(x)`.
- `chart.left_visible_bar_time` / `right_visible_bar_time` force a full recompute on every visible-range change (every
  bar live; 2–6 s per script on BASE): never in «90»; count from the last bar.
- The alert server rejects `color.new()` / `color.rgb()` on an input colour: use literals or `color(na)`.
- `color.black` in v6 is #363A45; true black is #000000.
- Inputs are carried by position id (`in_0`, `in_1`, …): add new inputs LAST or make them constants (v119 abandoned).
- Undo-able model calls fail from CDP; background tabs get no realtime bars; a blocking in-page await stops updates.
- Parallel sessions edit the same scripts: fetch the latest version before saving; after any swap verify the version on
  every pane by a live read (a BASE pane once silently reverted, 26.11).
- Never click by guessed coordinates; never «Apply defaults», «Save as default», «Reset settings», layout «Save».
- pine-facade endpoints (called from inside a TradingView page): `translate_light` (compile check), `save/new/`,
  `save/next/<id>`, `list/?filter=saved`, `get/<id>/<N>.0`.

### 6.8 What an agent may do on TradingView

May: passive reads over CDP; compile checks; write into «Dark» (and BASE, 70 % / 50 % only) through the bridge or tv-palette tools; test layouts
(restored after). Only on the operator's explicit word: any write to BASE (study versions, add/remove, inputs,
drawings), saving a new version of «90» or «Кластеры DR», deleting test scripts or alerts, restarting TradingView outside
the launcher. Never: RIZ; Unnamed; editing original scripts in place; deleting the alert script; printing tokens or
credentialed remotes; copying private Pine into this repository; writing live candles into the history base.
## 7. Open, stale, and what not to lose

**Waiting for the operator:** the voice for a «Кластеры DR» break (he wants to try the clusters first); the first
reading of the usage journal (~07.12); `ekran-24-r9` (screen 24 + R9, for practice, not merged); PR #29 (NinjaTrader
agent stack, draft); the test «zz 90 v105 test».

**Stale elsewhere (fixed with this file where marked):**
- `docs/STATE.md` said script «90» v120 — BASE runs v121 since 03.12 (fixed).
- `AGENTS.md` «Gotchas» described `tv_fetch.mjs` switching the active chart for 2–4 s — reads are passive now, with the
  ChartApi data channel as fallback (fixed).
- `docs/ARCHITECTURE.md` says `tv_fetch.mjs <symbol> 500` and a once-a-minute poll — it is 1500 bars every 5 s; its
  launcher section is about 8767, not 23.5. Use sections 3.1–3.3 here.
- `tpPanel` in `tp235.js` is defined but never called; `#fsq` has CSS but no element.
- `docs/STATE.md` item 9 records `FARTOFALOS/TRADING` `90.pine` as v120 while BASE runs v121: not checked here whether
  v121 was pushed to that repository — check before treating it as the source of v121.

**Do not lose (the operator said each of these explicitly):**
- the voice says 0.5 and 1 SD, never 0.7 SD; the blue 70 % / 50 % are said even with no 23.5 open;
- the single window keeps the whole band; the squeeze is for 2–3 windows only;
- «− + ↺» in the working area by the live candle, not in a corner, not over the boxes;
- the blue 70 % / 50 % always in the frame, solid until touched and dashed after, through the price scale without a gap;
- windows always YM · ES · NQ; double click windows ↔ one;
- no new on-chart labels or numbers unasked; hover behaviour as agreed;
- the clusters' eye hides only what was visible and brings back only that.
