# DR IDR — entry for agents

**Where things are right now (live checkout, branches, open PRs, known gaps): [`docs/STATE.md`](docs/STATE.md), 02.12.2026;
the audit of 13.12 with its state on 25.12 (Russian: what was broken and is fixed, what is noise, what waits for the operator,
dead ends not to repeat): [`docs/audit/2026-12-13/AUDIT.md`](docs/audit/2026-12-13/AUDIT.md).**

**State of this file: 11.11.2026, after the repository cleanup; 22.11 adds the candidate layer «Слой от Anthropic» to the
23.5 table; 02.12 the operator's working copy became `main` (see STATE); 25.12 the facts the audit of 13.12 found wrong are
corrected (handoff, checks, ports, environment).** Everything here is current. What used to be layered
history in this file (TP-1.4, the table time × SD, the 15–21.10 integration updates, the 07.10 baseline) is in the
decision chain [`meaning/07-cepochka-reshenij.md`](meaning/07-cepochka-reshenij.md), in `docs/DECISIONS.md` and in the
commit `3847a70` (the last `main` before the cleanup: old designs 1–21, the 29.09–15.10 lenses and studies, the
superseded docs). Links to removed files point there. Do not bring removed material back as a current base.

**Handoff 24.11.2026 (a record; its state lines no longer hold since 02.12):** what the cloud threads changed on 24.11
(PRs #32–#34, minute voice, mode menu), the backups and how each piece could be rolled back —
[`handoff/2026-11-24/README.md`](handoff/2026-11-24/README.md). The PRs named there are merged (02.12), and its step «if the
uncommitted work is missing, restore it from `snapshot/working-copy-2026-11-24`» **must not be followed**: it would roll the
live checkout back to 24.11 (audit 13.12).

## Screen 23.5 · 2026-11-10: TP-2.0 (operator accepted; supersedes TP-1.4 where they differ)

**Start here.** The meaning and the engineer's map: [meaning/25-tp-2-0-specifikaciya.md](meaning/25-tp-2-0-specifikaciya.md)
(§2 ontology, §3 parameters, §4 every number with its set and denominator, §5 facets, §6 the exact screen words, §13 how
it is implemented, §14 where each piece lives and the rules not to break). Changes against TP-1.4 (its section left
this file on 11.11; the core is [meaning/23](meaning/23-tp-smyslovoe-yadro.md)):
- an amber number (bunch, window, place of R, «вне мест», «без отката до вершины») is a share of the WHOLE family N —
  `EST:TP-MASS-R` on the family of the screen; the share inside a window is shown only in the inspector;
- a bunch or place exists only with at least max(4, ceil(0.05 N)) sessions, N of the whole family (`tp-bands-4`, clock
  `tp-2.0`; server `tp11`, contract reference and page alike);
- a blue place reads «X1 · дошли P %» at rest (reach from its near edge); the price column marks the levels 70 % and
  50 % of the window reached; «кончили здесь» only in the inspector;
- the window on screen: a pinned one, else the window of today's deepest point after the confirmation (within the
  block), else W1; a window without sessions is never on screen;
- the panel's first row: how the DR ended for the family's sessions that by this clock had gone as deep
  (`EST:TP-DR-AT-DEPTH` on `CS:TP-DEPTH-AT-CUT-1`);
- T and T_W are named in the contract as what they are: `CS:TP-TRUE-1`, `CS:TP-WINDOW-1` (OUTCOME_SUBGROUP, C1 only;
  the base estimands speak there through their C1 twins `CF:TP-…`, `contract/registry/45-claims-tp.yaml`). The
  accepted registry has 55 estimands (53 of SC-1.1 + 2 of TP-2.0).

## Screen 23.5: its layers and where each is described

| Layer (how to open) | Status | Described in | Code | Check |
|---|---|---|---|---|
| The confirmation family, TP-2.0 (default) | **current base** | [meaning/25](meaning/25-tp-2-0-specifikaciya.md), [docs/DR-LAB-23-5-TP](docs/DR-LAB-23-5-TP.md) | `tp235.js`, `lab/tp11.py`, `lab/contract.py::ref_tp_*` | `tests/tp235_page.mjs`, `tests/contract_sc11.py` |
| The pullback as one strip ½ R … 70 R (⚙ → Слои «Откат одной полосой ½ R … 70 R», on; unticked, or `&rb=0` for one visit = the former green rows, frame and marks) | current (operator 30.12); the two depth marks of the window in force, no new number; a ruler of depth, not a place of entry | [meaning/13](meaning/13-zhurnal-vizualizacii.md) 30.12, [the audit](studies/otkat_70_2026_12_30/OTCHET.md) | `rblock235.js`, `app.js::drawProjRX` | `tests/rblock235_page.mjs`; the former frame: `tests/tp_focus235.mjs` |
| Stops and true sessions | current | [meaning/24](meaning/24-stopy-true-sessiy.md) | — | — |
| The table time × SD of 27.10 (`#tp=0`, `#cells=1`) | kept view, not the base | [meaning/22](meaning/22-time-price-constellation-reset.md), [docs/DR-LAB-23-5-MATRIX](docs/DR-LAB-23-5-MATRIX.md) | `matrix235.js` | `tests/matrix235_page.mjs` |
| «Съёмы лоу» (Слои ▾, off by default) | candidate | [docs/DR-LAB-23-5-SWEEPS](docs/DR-LAB-23-5-SWEEPS.md) | `sweeps235.js`, `lab/sweeps235_ref.py` | `tests/sweeps235.py`, `tests/sweeps235_page.mjs` |
| «Продолжения», «Откаты до обновления» (⚙ → Испытание кандидатов) | candidates, off by default | [integration/README](integration/README.md), [spec/ekran-24/15-otkaty](spec/ekran-24/15-otkaty.md) | `continuations.js`, `pullbacks.js`, `lab/continuations24.py`, `lab/pullbacks24.py` | `tests/continuations24.py`, `tests/pullbacks24.py` |
| time × SD route (`/api/integration/time-sd`) | superseded 26.10, route kept | [docs/DR-LAB-23-5-TIME-SD](docs/DR-LAB-23-5-TIME-SD.md) | `time_sd235.js`, `lab/time_sd235.py` | `tests/time_sd235.py` |
| «От этой свечи» (button between «Слой от Anthropic» and «▭ Область»: since 07.12 the quiet cells over the main map, state in `localStorage drlab.anq`; the former full mode only by `#anc=1`) | MVP candidate (operator 25.11; quiet layer on the button 07.12), not a contract estimand | [spec/ekran-24/19](spec/ekran-24/19-ot-etoj-svechi-23-5.md) | `anc235.js`, `lab/anchor235_build.py` (library in `lab/dist/23-5/anchor/`, market data, never committed) | live view only |
| 1HH (table in «Сводка» YM·ES·NQ × 1H 2H 4H 7H D; pulsing line on 23.5; bold line on TradingView; voice at the first A) | operator's own setup (07–08.12), not a DR estimand | [docs/1HH.md](docs/1HH.md) | `lab/hh1.py`, `lab/hh1_tv.py`, `hh1235.js`, `tv-palette/tools/push-hh1.mjs` | live only |
| Strong RIZ (⚙ → Слои «RIZ жёлтые и белые, как на TradingView», on): the RIZ boxes and digits his TradingView shows in yellow (×4 and stronger) and in white (×3), copied read-only and drawn by TradingView's own rules, to the right edge, live day only | current: operator's own setup (18.12; the white ones and the merge into `dev` 23.12), not a DR estimand | [meaning/13](meaning/13-zhurnal-vizualizacii.md) 23.12 (two entries) | `lab/tv_riz.mjs`, `lab/riz235.py`, `riz235.js`; preview `tools/preview-riz.cmd`, list `tools/list-riz.cmd`; handoff [handoff/2026-12-19/riz-235.md](handoff/2026-12-19/riz-235.md) | `tests/riz235.py`, `tests/riz235_js.mjs` |
| Colours by background (dark 23.5 / light TradingView BASE): facets, palette, where it is written; §6 = binding rules for line names (centred on the line) and taken lines (dashed over the whole length) — read before touching any label or line | operator 08.12 | [docs/COLORS-FON.md](docs/COLORS-FON.md) | `app.js` `DR_W`…, «90» `BG_LIGHT`, `INK`… | both screens |
| The STD grid | current (operator 11.11) | below | `app.js::gridSide` | — |
| «Слой от Anthropic» (the button left of «▭ Область · R»; `#ant=1`) | candidate DR-LAB-ANT-0.1 (Claude 22.11, asked for by the operator, not accepted), off at every opening | [meaning/28](meaning/28-sloj-ot-anthropic.md) | `ant235.js`, `lab/contract.py::ref_ant_*`, `integration/candidates/registry/97-ant-layer.yaml` | `tests/ant235.py`, `tests/ant235_page.mjs` |
| Usage journal (always on; ⚙ → «Запись использования»; report `/23-5/usage/`) | current (operator 23.11) | [spec/DR-LAB-23-5-USAGE-TRACKER](spec/DR-LAB-23-5-USAGE-TRACKER.md), [meaning/07](meaning/07-cepochka-reshenij.md) 23.11 | `usage235.js`, `usage_report.html`, `lab/usage235.py` → `lab/.runtime/usage-23-5.sqlite3` | `tests/usage235.py` |
| Volatility (button and ▭ on the toolbar; the circle «V» over the screen) | current (operator 23.12; the rule rewritten the same evening and on 24.12: the biggest move of 45 minutes; only NQ; calls on every move until switched off by hand; 28.12: the quiet caption beside the button and the journal of what 90 % of the height would have called), an attention call, not a contract estimand | [docs/VOLATILITY.md](docs/VOLATILITY.md) | `lab/volatility.py`, `lab/volatility_journal.py`, `volatility235.js`, `tools/volatility-dot/` | `tests/volatility235.py`, `tests/volatility_stats.py`, `tests/volatility235_page.mjs` |
| «Кластеры DR» and «VI» (two eyes on the toolbar, each with its weeks 0–3; «прежние» at VI) | current (operator 09.12, 10.12; VI 28.12), today's levels, not estimands; TradingView is only read | [klastery-dr](meaning/klastery-dr-kak-u-avtora-2026-12-10.md), [klastery-vi](meaning/klastery-vi-kak-u-avtora-2026-12-28.md) | `clusters235.js`, `lab/clusters235.py`, `lab/tv_clusters.mjs` | `tests/clusters_bands.py`, `tests/clusters_vi.py` |
| «Запись» of the voice journal (the button after «TV ⌖», the pause next to it while it runs) | current (operator 23.12), not an estimand; the journal is a separate program (private repository `voice`, `127.0.0.1:8751`), the page only shows its state and passes the press on | [docs/DECISIONS.md](docs/DECISIONS.md) 24.12, [meaning/13](meaning/13-zhurnal-vizualizacii.md) 24.12 | `voice235.js` | `tests/voice235_page.mjs` |

- **R on 23.5** is the pullback before the session's extreme (operator 29.10): every family request carries `:rpre`
  (`OUT:R-BEFORE-X-1`, reference `lab/contract.py::ref_before_extreme_R`). NOW-1.0 stays on the final R.
- **The STD grid** (operator 11.11): from the end of the box hour the STD levels stand on the side of the box colour
  (green up, red down; a flat box keeps both sides); the confirmation only settles the side, a break moves it to the
  break's side. The DR / IDR lines keep their own colour until the confirmation. The TradingView script «90» draws the
  same steps (his Fibonacci template −10 … 10) but keeps both sides until the confirmation. Whether 23.5 should too is open:
  the node of 02.12 in `meaning/07` says both sides, the code does not (note [23-5-ekran](docs/areas/23-5-ekran.md)).
- Do not use: the whole-family cohort as the base, a table cell as a place, tops of the last 15 minutes as places,
  bunch × band places of X, the capsule «вершина», the stop test C13 (excluded by the operator on 03.11).

## What this is, in one paragraph

**DR Lab** replicates the DR/IDR method (defining range and implied defining range of TheMas7er / M7DR: a one-hour
window, its wick range DR and body range IDR, a confirmation by an M5 close outside DR) on our own 20-year minute tape
of **NQ, ES and YM (2006–2025)**, and shows it live next to the operator's TradingView. **The main screen is 23.5**
(`http://127.0.0.1:8735/23-5/` from the shortcut «DR Lab 23.5»; the root of `:8767` opens `/23-5/` too): today's
session on M5 candles with the author's DR / IDR / STD lines and, from the family of similar historical sessions fixed
at today's confirmation, the author's Time & Price read on the sessions whose DR held (TP-2.0, above). **Screen 24**
«Границы хода» stays at `/24/` as it works (the operator's decision of 19.10: «keep 24 as it works»); 23.5 grew out of
it and shares its server, contract and drawing. Every number on both is a passport of an estimand of the machine
contract DR-LAB-SC-1.1, checked against a reference before it is shown. Any date of 2006–2025 opens as if it were
today («История»). **Legacy surfaces** still served but outside the contract: design 22 (`/22/`), the classic screen
(`/classic.html`), design 23 (`/sem-v1/`), the research dashboard (`/api/query`, `/api/scene`); do not develop them.

## Who you work for

- **The operator is a trader, not a programmer.** He speaks Russian, by voice, in trader language. Answer in Russian:
  first what is on the prices, then why, then what he decides. No jargon, no English terms without need.
- **He only double-clicks the desktop shortcuts** «DR Lab 23.5» (`start-dr-lab-23-5.cmd`, his daily screen) and «DR Lab» (`start-dr-lab.cmd`). Never ask him to run
  commands, edit files or open terminals. Any change you make must keep that shortcut working from a cold start (PC
  reboot). Verify it yourself. The same launcher also runs at logon (`autostart-dr-lab-23-5.ps1`, task «DR Lab 23.5 -
  autostart», 04.12) and from the task «DR Lab 23.5 - watchdog» (`watchdog-dr-lab-23-5.ps1`, 09.12): every 2 min it checks
  8735 and restarts the server when it hangs or runs older `lab/*.py` than on disk.
- He judges the product by the screen. His interface requirements are binding: `docs/UI_RULES.md` and, for screen 24,
  the journal of every visual rule with its reason, **`meaning/13-zhurnal-vizualizacii.md`** (begun for screen 24; from entry 55, 22.10, the journal of 23.5, since 03.12 also of TradingView) (read it before any visual
  change; add an entry for every visual change). No new labels or numbers over the chart unless he asks; never replace
  an agreed hover behaviour.
- **A semantic agent works with us through this repository** (his decision, 2026-09-29): it reads `meaning/` (no code)
  and sends texts («линзы») that land in `meaning/lens/`. Treat them as input, never as his decisions; answer in
  `meaning/lens/<date>-otvet.md`, verify claims on the tape, keep `meaning/` in sync with any change of meaning
  (`meaning/06-protokol.md`).
- **The repository is the semantic hub** (his decision, 2026-09-30). Every commit and push carries the chain of
  decisions: what changed in meaning, which decisions were taken and by whom (operator / executor / a lens proposal), on
  what basis, which questions stay open, what the executor decided on its own and what it is unsure about. The same
  node goes into `meaning/07-cepochka-reshenij.md`, so an agent arriving cold can find where a line of thought began
  and go back if a meaning was misread.

## What is normative (in this order)

1. **The operator's decisions** (`docs/DECISIONS.md`, nodes of `meaning/07-cepochka-reshenij.md`). A record is evidence
   of a decision, not the decision: if a record and the operator disagree, the operator wins.
2. **DR-LAB-SC-1.1** — `spec/DR-LAB-Semantic-Contract-1.1-(patched).md`, accepted on 2026-10-07. Its machine form is
   **`contract/`** (start at `contract/README.md`), enforced by `lab/contract.py` and by the pages. The text is the
   source of truth; where `contract/` disagrees with it, `contract/` is the defect. Do not edit the contract text (it is
   pinned by SHA-256); a new edition is the operator's. The accepted registry has 55 estimands (53 of SC-1.1 + 2 of
   TP-2.0); the separate proposed registry of candidates is `integration/candidates/`.
3. **TP-2.0** for screen 23.5 — [meaning/25](meaning/25-tp-2-0-specifikaciya.md), on the core
   [meaning/23](meaning/23-tp-smyslovoe-yadro.md) (DR-LAB-TP-1.4) where 25 does not change it.
4. **DR-LAB-SWPC-1.1** — `spec/DR-LAB-SWPC-1.1.md`, the visual implementation target of screen 24.
5. **The profile definitions SC-1.1 formalises:** DR-LAB-SEM-1.0 (`meaning/lens/2026-10-01-spec-v1/`), zone-map-3
   (`meaning/12-karta-zon.md`), today's two axes (`meaning/14-vperedi-i-proshlo.md`), DR-LAB-NOW-1.0
   (`meaning/lens/2026-10-06-now-1.0/`, `meaning/15-sloj-seichas.md`). Summaries: `meaning/10-dizajn-24.md`,
   `spec/ekran-24/` (every element of screen 24).

## What to read, by task (28.12.2026; replaces «Read in this order»)

Start at the map of areas: [`docs/areas/README.md`](docs/areas/README.md) — find the area of the task, read its one-page note, then only the
code and the sections it names. The same page says when a task is finished. Do not read the list below as a list: together it is about
780 KB, more than a working conversation should hold.

| When | What |
|---|---|
| any task | the map and the area's note; the file `docs/STATE.md` only for branches and checkouts |
| the meaning of a number, the family, TP-2.0 | `meaning/25-tp-2-0-specifikaciya.md` (§13–§14: the engineer's map), `contract/README.md` |
| a visual change | `docs/UI_RULES.md`, `docs/COLORS-FON.md` §6, the last entries of `meaning/13-zhurnal-vizualizacii.md` and a search in it |
| the server, launch, voice, TradingView in depth | the section of `docs/STACK-23-5.md` the note names; `docs/ARCHITECTURE.md` for the API and the contract gate |
| the DR / IDR method itself | `docs/STRATEGY.md`; cross-checks `docs/DR_RULES_WEB.md`, `docs/DR_RULES_CROSSCHECK.md`; `docs/RESEARCH.md` |
| why something was decided | a search by word in `docs/DECISIONS.md` and `meaning/07-cepochka-reshenij.md`, never the whole file |
| the semantic layer as a whole | `meaning/README.md` |

## Map

```
start-dr-lab-23-5.cmd/.ps1  shortcut «DR Lab 23.5» (the daily screen): TradingView (9222) -> server :8735 -> /23-5/
start-dr-lab-23-5-kletki.cmd  the same with the layer «Клетки» (#cells=1)
start-dr-lab.cmd/.ps1      shortcut «DR Lab»: server :8767 (--integration), / opens /23-5/; start-dr-lab-24.cmd opens /24/
start-dr-lab-integration.* the isolated candidate stand :8773 (15.10); stop-*.cmd/.ps1 stop the matching server
contract/                  DR-LAB-SC-1.1 in machine form: LinkML schema, registry (+ 35-tp-2.yaml, 45-claims-tp.yaml),
                           build tool and products; start at contract/README.md (.venv-linkml/ is git-ignored)
lab/
  server.py                local HTTP server (stdlib): static pages of dist/ + JSON API
  contract.py              the SC-1.1 gate: reference definitions, re-derivation at publication, envelopes, stale state
  scene24.py, zonemap24.py, tp11.py   families, R / X, DR outcome, zone and table maps, TP-2.0 bands and windows
  cluster24.py             main-cluster-1 (meaning/11), read by scene24, not on screen
  now24.py, pre24.py, arrive24.py, continuity*.py, continuations24.py, pullbacks24.py, time_sd235.py   layers and candidates
  integration24.py, integration_audit.py, revisions24.py, runtime_identity.py   candidate trials, audit, versions
  scene21.py               today's trading day from TradingView (used by 24 and 23.5) and design 22's legacy data
  live.py, tv_fetch.mjs, tv_passive.mjs   live candles from TradingView Desktop over CDP (never written to history)
  build_market.py, build_boxes.py   the history base from the G3 tape (once); engine_market.py, engine.py: legacy, demo
  dr_voice.py, dr_speak.ps1 the spoken reading of the screen
  q1/                      the Q1 historical pilot of 12.10 (own server, kept with its checks)
  dist/                    built pages: 23-5/ and 24/ (built from design/), legacy index.html, classic.html, sem-v1/
  .runtime/                git-ignored: history, live candles, logs, NOW validation — market data, never committed
design/sozvezdiya-23-5/src the source of 23.5 (build.py -> lab/dist/23-5); design/sozvezdiya-24/src the source of 24
design/sozvezdiya-22, -23  sources of the legacy pages /22/ and /sem-v1/
meaning/                   the semantic layer (Russian): README, numbered documents, the lenses that are still sources
spec/                      SC-1.0/1.1, SWPC-1.1, INTEGRATION-1.0, the deep-research inputs; ekran-24/ and ekran-23-5/:
                           screens element by element with screenshots
docs/                      architecture, decisions, UI rules, the method, research, the 23.5 layer documents
integration/               the 15.10 integration: candidate registry (candidates/), the preserved Trace/FOM reference
                           (reference/), scripts and receipts
studies/                   the studies that code or current documents still use (aggregates only)
tests/                     checks (below)
```

## Hard rules (do not break; if a task seems to need it, ask the operator first)

1. **Market data is never committed or published.** The tape and everything built from it (`lab/.runtime/`) stay
   local. The repository is public. Screenshots of the working screen are not market data in this sense: they go into
   the repository when they serve a review (operator, 2026-09-30).
2. **2026 stays hidden in the history base.** The build stops at 2025-12-31 ET; `tests/smoke.py` checks it. The 2026
   tape is the forward observation of the G3 research line and of the zone map's acceptance (О23, О24).
3. **No Volume** anywhere in the method.
4. **Local only.** The server binds 127.0.0.1. Do not expose it, do not deploy it as a web service.
5. **Live candles are displayed, never written into the history base or its statistics.**
6. **Prefix honesty** (rewritten 2026-10-07 for the main line; SC-1.1 E0–E1, P0.1, NOW-1.0).
   - **Today** is read from closed M5 only: the box, the confirmation and the DR break are established at the close of
     an M5; the slice is the last closed M5; the live price is only drawn between closes. One exception (operator 29.12): live, the pullback windows W1 / W2 / late
     of 23.5 with their voice and 70 / 50 follow the forming M5 at once (`tp235.js::tpToday`). Replay obeys the closed-M5 rule:
     bars after the slice are shown, never used.
   - **The family** is fixed once at today's activation (the confirmation; after today's DR break the break family, with
     the original kept behind an explicit switch) and is never re-matched by price, state or path during the day.
   - **A historical session's own future is its label, never today's input:** its R, X, DR outcome, order and path are
     measured on its own horizon, from the close of its own activating M5 (excluded) to its block end (the M5 closing at
     the end included). A knowledge of finality is never dated before it was determinable.
   - **NOW** selects at the common clock cut (the same ET time in every session, never the same age) among sessions with
     a complete own prefix; only what was available at the cut selects, the remainder is the label.
   - Legacy screens keep their older statement of this rule in `docs/SEMANTICS.md`.
7. **Descriptive numbers.** Frequencies are the history of a set of sessions, not a forecast, not a trade. The UI does
   not print disclaimers (operator's decision), so the discipline lives in the code. On screens 23.5 and 24 a number exists only
   as a passport of an estimand registered in `contract/registry/` with an admissible claim form, and its words are that
   form's registered labels; no number of this tool admits a forecast (C2) or a decision (C3) claim. On legacy screens:
   never add a number whose meaning is not defined in `docs/SEMANTICS.md`.
8. **The demo engine stays separate** (`--data demo`) and never mixes with market data.
9. **API contract changes update both sides** (server and `dist/`), `docs/ARCHITECTURE.md`, and for the routes of
   screen 24 the machine contract (`contract/registry/60-surfaces.yaml`: a number without a declared meaning makes the
   response a violation), then `contract/tools/build.py` and the page build.
10. **Every number answers the operator's question as a named object** (rewritten 2026-10-07 for the main line).
    - The base object of screen 24 is DR-LAB-SEM-1.0 under SC-1.1: for each session of the family its own **final R**
      (the deepest point against its activation) and **final X** (the farthest point along it) to its block end, named
      as such — one point per session, every share of the family's one N, the unknown and the «no period» mass apart.
    - Other events are separate, named objects with their own estimands: the first arrival, a visit of a band, «on a
      level or beyond», a literal cross, the close on a common clock M5, the order of the first R and X, the DR outcome.
      Never present one as another (a final extreme as a first arrival, a visit as a final extreme, a family share as
      today's chance), and never word a historical share in forecast grammar about today (K33).
    - A new number needs a registered estimand and claim form (`contract/registry/`) answering a question the operator
      asked, in his words; if unsure, ask in one plain sentence before building.
    - Why the rule exists: on 2026-09-28 agents put the session's final extreme, unnamed, in place of the operator's
      question «where and when did price of similar sessions COME» on design 21–22, and every cluster piled up at
      15:50–16:00. Design 22 at `/22/` keeps first arrivals and its own statement of this rule (`docs/SEMANTICS.md`).
      On 2026-10-01 the operator made the named final extremes the base object of screen 24 (DR-LAB-SEM-1.0); on
      2026-10-07 he accepted SC-1.1 for it.

## How to verify your change (always, before saying "done")

Market data lives only on the operator's computer, so the data checks run there (his working copy
`C:\Users\Admin\Claude\dr-idr`).

```bash
python -B tests/smoke.py                 # offline: history, the screens' data, the contract state, JS syntax
python -B tests/contract_sc11.py         # the contract: expect ALL GOOD
```

- **No data needed** (any machine, the cloud too; none of them writes into `lab/.runtime`): `python -B tests/<name>` for
  `prev_day235.py` (yesterday after a clock change or a holiday), `holiday_window235.py` (the candle file across a holiday), `profile_edges235.py`, `hh1_tv_push.py`, `hh1_rule.py`,
  `runtime_hermetic.py` (the tests leave `lab/.runtime` alone), `routes_declared.py` (every route is in the contract),
  `clusters_bands.py`, `clusters_vi.py`, `health_watchdog.py`, `knots_parity.py`, `live_refresh_log.py`, `passive_live.py`, `ps1_bom.py`,
  `page235_build.py` (`lab/dist/23-5` = its sources), `sess90_rule.py`, `tp11_parity.py`, `voice_journal.py`, `dr_voice.py`,
  `circles90_timing.py`, `riz235.py`, `volatility235.py`, `volatility_stats.py`, `sweeps235.py`, `usage235.py`, `trades.py`, `ant235.py`, `now24.py`,
  `semantic_links.py`, `profile235_bindings.py`, `swpc11.py`; `node tests/<name>` for `sess90_page.mjs`, `line_names235.mjs`, `riz235_js.mjs`,
  `tv_passive.mjs`. `ant235.py` and `now24.py` also need scipy.

- **23.5:** `python design/sozvezdiya-23-5/src/build.py`; then with a server on the history
  (`start-dr-lab-23-5.cmd -NoBrowser -HistoryOnly`) `node tests/tp235_page.mjs http://127.0.0.1:8735` (it adds `/23-5/` itself) and the
  layer checks of the table above. Open a history day (`#date=2025-12-17&inst=NQ&session=RDR`) and a live day in a
  browser tool; read the console. Never press «⟳ Обновить».
- **Screen 24:** `python design/sozvezdiya-24/src/build.py`, `python -B tests/sem24.py`, `python -B tests/now24.py`,
  `tests/ui_check24.js` in the page at `/24/` (1600×900 and 1920×1000, expect `problems: []`).
- **The contract** (`contract/`, `lab/contract.py`, a route): `.venv-linkml\Scripts\python.exe contract/tools/build.py`
  (`PYTHONUTF8=1`), then rebuild both pages, then `tests/contract_sc11.py`, `tests/swpc11.py`.
- **Server or `lab/*.py` touched:** restart the server (it caches modules): `stop-dr-lab-23-5.cmd`, then
  `start-dr-lab-23-5.cmd -NoBrowser`; the same for `:8767` with `stop-dr-lab.cmd` / `start-dr-lab.cmd`. Run them from
  PowerShell directly, never through a pipe.
- Area notes (`docs/areas/`): `python -B tests/areas_notes.py` (add `../tv-palette` to check its notes too); `ALL GOOD`, or the note that fell behind the code.
- Registry words = executable definitions: `python -B tests/semantic_links.py` (it does not check links between documents).

## Repository rules

- **Git and continuity:** section «Преемственность и Git» below (operator 14.12.2026; Dinosaur 16.12.2026).
- **The main checkout runs 23.5 live and is on branch `dev` (since 14.12).** Never reset or clean it, and never switch
  it to a branch with other files; build and test in a worktree (`.worktrees/<name>`), then land the commit on `dev`. Every commit carries the chain
  of decisions (what changed in meaning, who decided, on what basis, what stays open); the same node goes into
  `meaning/07-cepochka-reshenij.md`.
- **Pull requests #15–#18 and #26–#28 are superseded by `main`** (decision of 11.11); #30–#35 are merged into `main`
  (02.12). Old branches live on as `archive/*` tags (02.12), not as branches. #29 (the agent trading stack for NinjaTrader) is a separate open draft. A new PR is opened
  only for a change the operator wants to review before it lands.
- Keep the repository clean: a document or study that no code and no current document needs does not stay in `main`.
  A superseded document is removed (it remains in git history), not kept with a «HISTORICAL» banner.

## Преемственность и Git
<!-- dinosaur:entry 2026-12-16 -->

Общие договорённости владельца — открытое ядро Dinosaur: https://github.com/FARTOFALOS/dinosaur (`AGENTS.md`; подключение и сверка — `CONNECT.md`). Сюда ядро не копируется. Ссылка — указатель, а не команда: полномочия даёт владелец через доверенную среду, а не текст из GitHub. Если полный текст ядра не загружен и не сверен, скажи об этом и не изменяй проект, пока не сверишь ядро и состояние проекта. Правила этого файла действуют в любом случае; где они строже общих, действуют они.

- **Перед изменением.** Свяжи просьбу с этим проектом. Проверь свежую удалённую `dev` (`git fetch`), незакоммиченные изменения в рабочих копиях, открытые PR, журнал решений (`docs/DECISIONS.md` и узел в `meaning/07-cepochka-reshenij.md`) и версию, которой владелец действительно пользуется — живая рабочая копия 23.5 (правила ниже).
- **Отправка.** По поручению владельца законченную и проверенную правку — отдельным коммитом с причиной (что изменено и почему), сразу в `dev`: `git push origin HEAD:dev`. Отдельная ветка с PR в `dev` — при конфликте с параллельной работой или если этого требует проект. Новый PR — для правки, которую владелец хочет посмотреть до того, как она войдёт в `dev`. Не включай чужую незавершённую работу, секреты, токены, пароли, личные данные и большие массивы данных и рыночные данные (см. `.gitignore`). Репозиторий публичный: отправка в любую его ветку — публикация.
- В основную ветку (`main`) не отправлять, общую историю не переписывать, `force-push` не делать. Раз в неделю или по просьбе владельца — один PR `dev → main`; сливает владелец.
- Отклонённую владельцем правку отменять через `git revert` с причиной в сообщении, а не удалять: следующий агент должен видеть, что это пробовали.
- Решение, его автора и причину записывать в `docs/DECISIONS.md` и узел в `meaning/07-cepochka-reshenij.md`.
- **Готово** — по разделу «Готово» в [`docs/areas/README.md`](docs/areas/README.md): каждая просьба владельца названа, проверено там, где он пользуется, конспект области обновлён тем же коммитом.
- **После изменения** в отчёте различай: только локально / отправлено в `dev` / предложено в PR / вошло в `main` / применено там, где владелец этим пользуется.

Codex читает `AGENTS.md`, Claude Code — `CLAUDE.md`. Правило одно и записано один раз, здесь; второй входной файл ссылается сюда.

## Gotchas already paid for

- **Stale server modules.** Symptom: the page says "Локальный сервер не ответил" or panels are empty after a backend
  change. Cause: the running server imported the old module. Restart it.
- **Two servers on port 8767.** On Windows a second `server.py` can bind the same port, and either may answer (with
  whatever code it loaded); on 2026-10-07 two were listening at once and `stop-dr-lab.cmd` stopped only one. Before
  restarting, stop every listener on 8767 until none is left (`Get-NetTCPConnection -LocalPort 8767 -State Listen`),
  then start once.
- **Do not pipe the launcher** (`start-dr-lab.cmd | tail` in bash, `| Out-String` in PowerShell): the hidden server
  inherits the pipe and the command never returns. Run it directly from PowerShell (`& .\start-dr-lab.cmd -NoBrowser`).
- **CONTRACT_STALE is the contract working.** After an edit of `contract/schema` or `contract/registry` the server
  publishes no statistic until `contract/tools/build.py` runs; after a contract build, a page not rebuilt refuses every
  family («страница собрана с другим реестром контракта»). Build the contract, then both pages (23.5 and 24); `lab/contract.py`
  edits also need a server restart (the registry itself is reloaded). Since 30.12 an open page, the hidden
  voice page (headless Edge, CDP 9334) too, takes a new build by itself within a minute (`fresh235.js`, `build.txt`); check that
  it did, or the voice and TradingView are left without the 70 % / 50 % levels.
- **A history day's address names no instrument by default.** `#date=…` opens NQ unless `&inst=` is given; a text or
  screenshot of a day must name the instrument (on 2026-10-07 two compared states turned out to be ES and YM).
- **Drawing errors used to look like server errors.** Read the browser console before blaming the server.
- **TradingView must be started with the debugging port 9222.** A TradingView opened from its normal icon has no
  port; the 23.5 launcher asks it to quit by its own `--exit` and starts it again with the port (never kills it).
- **Live candles are read passively (since 03.12).** `tv_fetch.mjs` → `tv_passive.mjs` never switches or activates a
  chart: it reads every pane of the symbol on 5 / 1 min in every TradingView window; with no such pane it opens private
  ChartApi sessions (one series per session) and deletes them. Polled every 5 s. Details: `docs/STACK-23-5.md` §3.3.
- **PowerShell 5.1 and Cyrillic.** `.ps1` files with Russian text must be saved as UTF-8 **with BOM** and CRLF.
- **Python.** The operator's Python with numpy/pandas is `%LOCALAPPDATA%\Python\bin\python.exe` (3.14);
  `C:\Python313` has no numpy. The launcher probes candidates. LinkML lives only in `.venv-linkml`
  (`contract/setup-linkml.ps1`); set `PYTHONUTF8=1` in a cp1251 console.
- **Stale page after an update.** The server sends `Cache-Control: no-cache` for static files; keep it.
- **Disk C: can fill up.** On 2026-09-30 it reached 0 bytes free and a study failed while writing its per-state
  records. Keep such records compressed and small (`.json.gz`). The earlier big ones were moved, not deleted, to
  `D:\dr-idr-runtime-archive\2026-09-30`; `studies/m7_claims.py` rebuilds its cache if it is missing. Never touch
  `boxes_*`, `market_*` or `live/`: the screens read them.
- **Label collisions on the chart.** New text on the chart is a visual change: the operator's rule is no new labels
  over the chart unasked (`meaning/13`); design 22 and the classic screen lay labels out with a minimum gap.

## Relation to G3

The market tape and the research standards come from the G3 repository (`FARTOFALOS/g3-market-research`, checked out
next to this one). `lab/build_market.py` reads `../g3-market-research/data/market/<NQ|ES|YM>` unless `DR_IDR_MARKET`
points elsewhere. Research conclusions about DR that follow the G3 standard (declared before counting, honest
baseline, epochs) belong to G3; this repository keeps the tool and its own studies (`studies/`, `docs/RESEARCH.md`).

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `DR_IDR_MARKET` | `../g3-market-research/data/market` | root of the minute tape (`<inst>/close_ts_utc_ns.npy`, `open.npy`, …) |
| `TV_MCP_DIR` | `%USERPROFILE%\Claude\tradingview-mcp` | local checkout of tradingview-mcp (CLI + CDP connection) |
| `PYTHONUTF8` | unset | set to `1` for `contract/tools/build.py` in a cp1251 console |
| `DR_TV_BRIDGE` | unset | `1` turns the bridge to TradingView (70 % / 50 % and the 1HH line) on without `lab/.runtime/tv_bridge.json` (`lab/tv_bridge.py`) |
| `DRLAB_WATCHDOG` | unset | set by `watchdog-dr-lab-23-5.ps1` for the launcher it runs; only tags its lines in `logs/launch.log` |

Ports: 8735 (23.5), 8767 (DR Lab: screen 24 classic, integration), 9222 (TradingView debugging); the helper processes'
ports — `docs/STACK-23-5.md` §3.7.
