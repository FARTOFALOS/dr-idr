# State of the repository · 02.12.2026 (updated 07.12.2026; gaps 2 and 11 and the branch note checked by the audit of 13.12)

The short answer to «what is where, right now». Update this file whenever branches, the live checkout or the
running screens change. Meaning and decisions stay in [`meaning/07`](../meaning/07-cepochka-reshenij.md) and
[`AGENTS.md`](../AGENTS.md); this file only says where things are.

## One line

**Snapshot 09.12.2026**: the working copy as a benchmark on `main`, with the speed decision for «Подписи DR» —
[SNAPSHOT-2026-12-09.md](SNAPSHOT-2026-12-09.md).

**Checkpoint 07.12.2026** (tag `checkpoint/2026-12-07`): what 23.5, the voice, the bridge and «90» mean together, how they
stay in step, what was verified and what is still the operator's decision — [meaning/31](../meaning/31-chekpoint-2026-12-07.md).

`main` = what the operator runs. On 02.12 the operator's uncommitted working copy (everything used on 23.5 since
11.11) became `main`; the PRs #30–#35 are merged into it; every other branch is kept as an `archive/*` tag.

## What runs, from where

The full working stack of 23.5 (processes, ports, voice, TradingView, rules) is taken apart in
[`STACK-23-5.md`](STACK-23-5.md); the table below is the short form.

| What | From | Port / entry |
|---|---|---|
| Screen 23.5 (the working screen; ▥ = 1/2/3 instrument windows YM · ES · NQ, ⤢ = one window on the whole page) | the main checkout `C:\Users\Admin\Claude\dr-idr`, branch `dev` (since 14.12; `main` = weekly reviewed merges of `dev`) | `127.0.0.1:8735/23-5/`, shortcut «DR Lab 23.5» → `start-dr-lab-23-5.cmd` |
| Screen 24 with R9 (for practice) | worktree `.worktrees/ekran-24-r9`, branch `ekran-24-r9` | `127.0.0.1:8741`, shortcut «DR Lab 24» |
| Screen 24 classic / integration | the main checkout | `start-dr-lab.cmd` (8767), shortcut «DR Lab — интеграция» |
| 23.5 → TradingView bridge (70 % / 50 % levels into «Dark» and, since 07.12 on the operator's word, BASE; dashed once touched) | `lab/tv_bridge.py` inside the 23.5 server; receiver `push-levels` in the local repo `tv-palette` | writes only its own rays (label «70% · +1.1», since 07.12 night without « · 23.5»; an earlier window's reached level dim «W1 · 70% · +0.6»; one ray per pair of panes sharing drawings) |
| Trade journal | `lab/trades.py` every 15 min (Windows task `lab/trades_task.ps1`) | private output in `lab/.runtime/trades/` |
| NinjaTrader M1 archive | `lab/nt_market_archive.py --launch-daily`, started by the 23.5 launcher | private output in `lab/.runtime/nt-market/` |
| Autostart (04.12) | Windows task «DR Lab 23.5 - autostart» (`autostart-dr-lab-23-5.ps1`): the 23.5 launcher 5 s after logon (server first, TradingView after; 07.12) | log `lab/.runtime/autostart.log` |
| Clusters' eye (04.12) | `lab/tv_solo.mjs`, started by the 23.5 launcher | guard 127.0.0.1:8749, log `lab/.runtime/tv_solo.log` |
| Hidden voice page (04.12) | `lab/voice_page.mjs` → headless Edge with 23.5 in 3 windows, started by the 23.5 launcher | guard 8748, Edge CDP 9334 |

The main checkout is a live tool. Never switch its branch, reset or clean it while 23.5 runs: the server reads
its files. Build and test in a separate worktree (`git worktree add .worktrees/<name> main`) and bring the
result back as a commit on `main`.

## Branches and pull requests

- **`main`** — the line. Commit with the chain of decisions (see AGENTS «Repository rules»).
- **Open:** PR #29 `codex/agent-trading-stack-spec` (draft, the NinjaTrader agent stack; the code itself now lives
  in the separate repo `FARTOFALOS/modul`). `ekran-24-r9` (screen 24 + R9, used for practice, not merged).
- **Archived as tags** `archive/<branch>`: every other branch that existed on 02.12 (closed PRs, lenses, studies,
  earlier screens, Codex and Claude work branches). A tag keeps the exact head; `git checkout archive/<name>` or
  `git branch <name> archive/<name>` brings it back. Branches already contained in `main` were deleted without a tag.
- **On GitHub now:** `main`, `codex/agent-trading-stack-spec` (PR #29), `ekran-24-r9`, and 24 `archive/*` tags. All other
  remote branches were deleted on 02.12 after checking that each is in `main` or in its tag. *(Audit 13.12: no longer
  complete. Since then `claude/project-thread-m84bpg` (already in `main`), the tag `checkpoint/2026-12-07` and six
  `backup/*` branches (the laptop's `local-main-2026-12-13` and `local-wip-2026-12-13` among them) are there too; the list
  and what each holds: [`docs/audit/2026-12-13/round1/3-branches.md`](audit/2026-12-13/round1/3-branches.md).)*
- **Local worktrees still present** (not removed: they may hold uncommitted files or serve a shortcut): `.worktrees/`
  ekran-23-5, ekran-24-r9, fom, trade-journal, usage-23-5, xreach; `.claude/worktrees/` modest-volhard, upbeat-leakey;
  two Codex worktrees under `C:\Users\Admin\.codex\worktrees`. Their branches are in `main` or in `archive/*`.
- **Kept only locally (not published):** `snapshot/working-copy-2026-11-24` (contains the author's video transcripts,
  copyrighted) and the backups in `C:\Users\Admin\Claude\_repo-backups-2026-12-02\` (full bundles of 02.12).

## Known gaps (open)

1. Closed 02.12: the live checkout equals `main` (contract fix and rebuilt pages applied while 23.5 ran; the server
   reloads `contract/build/registry.json` by its mtime, so no restart was needed — an open page needs a browser reload).
2. `meaning/13-zhurnal-vizualizacii.md` has two entries numbered 64 (05.11 and 06.11) and no 69–70; from 25.11 the
   entries carry dates only, except 71 and 72 (25–26.11). Refer to entries by date and title, not by number. Why 69–70
   are empty (audit 13.12): the five colour entries of PR #32 (24–25.11) were numbered 66–70 in its branch; on 02.12 the
   working copy became `main` without them (the merge `7fe9cd1` records #32 as merged; its code and
   `spec/ekran-24/18` came with the working copy, these five entries did not). Their text is in git at `6a71c50`;
   bringing them back is the operator's decision (`docs/audit/2026-12-13/CANDIDATES.md`).
3. `integration/candidates/build/*` was last built with LinkML 1.12.1; the local `.venv-linkml` has 1.11.1, which
   writes a slightly different JSON Schema. Rebuild candidates only with 1.12.1, or the diff is noise.
4. Three old `git stash` entries (SWPC-1.0 drafts, pre-time-SD rollback) are superseded by `main` and by
   `archive/swpc-1.0-drafts`; kept, not needed.
5. An empty `.git/index.lock` left over from 11.11 blocked every index write in the main checkout until 02.12, when it
   was removed. If git reports «index.lock exists» again, first check that no git process is running.
6. `tv-palette` (TradingView palette «Dark», script versions, the bridge's receiver `push-levels`) is the private
   repository `FARTOFALOS/tv-palette` since 02.12 (before that it was local only), branch `master`.
7. Closed 02.12 evening: a leftover test server on 8742 (worktree `.worktrees/declutter-23-5`, old code, started with
   `--passive-live-refresh` on the shared runtime) also wrote the live candle files; stopped. Only 8735 refreshes them.
   Windows refuses to replace a candle file while another request reads it; `lab/live.py` `_put` / `_load` retry.
8. Tests of 23.5 (audited 02–03.12): the page tests `tests/*235*_page.mjs`, `tests/tp_focus235.mjs`,
   `tests/visit_states_page.mjs` run against the live server, default `http://127.0.0.1:8735`; the Python tests
   `tests/*235*.py` run on their own. `time_sd235_page.mjs` now guards the operator's 26.10 decision (the time × SD map
   stays off); its detailed checks of the retired page are in git history at 7bb533e. Optional cases that need a
   particular live day (`tp_focus235 --ym-case/--nq-count`, `visit_states_page --today`) were not run.
   03.12 added `draw235_page.mjs` (drawing tools as in TradingView) and `dblwin235_page.mjs` (double click: windows ↔ one).
   Later on 03.12: `notify235_page.mjs` (the notifications of the day in «Сводка»: the voice journal `GET /api/voice/events`,
   lab/dr_voice.py; «Сводка» of 23.5 holds only the DR outcome and the notifications).
9. Script «90» in TradingView (BASE, all 4 panes) is v155 since 08.12 (v155: DR/IDR names in one column at the right as on 23.5, one per line, spread apart, dotted lead to each name, high green / low red with contrast ≥ 5:1 on the light BASE, IDR named only for the newest session, docs/COLORS-FON.md §6; v149–v154 intermediate; v148: DR names centred on the line, right of its end, docs/COLORS-FON.md §6; v147: session names at the end of the DR lines in the 23.5 grammar, «ODR high», «RDR вчера low», white, no plate, IDR unnamed; knot letters 14 pt; v142–v146 by other sessions replaced; before: v141 DR, IDR and STD steps of all sessions white on both backgrounds, RDR thickest; only green knot letters follow the background, docs/COLORS-FON.md; v140 had them dark on the light chart for minutes; v138: knot labels without plates, letters in the knot colour; `90.pine` in TRADING = v138) (v137 07.12 night: dark conifer knots, the duplicate name above the line on a plate, 15 pt; `90.pine` in TRADING = v137) (v132: knot plates back at each member's own step, an unreached knot's line bright to the right edge, its name small at the current time; `90.pine` in TRADING = v132) (v131: gap quarters removed; v130 knot rings next to the current bar, undone by v132; v127: the auto DR grid from 0.5, no 0.25) (v126 07.12 evening; v125: knot names in the order of time; v126: the forming box in the knots, as 23.5) (v122: knots on both sides all day; v123: the
   «Кластеры DR» solo input, docs/STACK-23-5.md 6.4; v124: thicker knots, both rings named, coloured names, white knots); v121 (03.12 RDR): reached knots grey; v120: ±10 symmetric (v118) and the STD knots of DR Lab
   23.5 (same sessions, steps, tolerance; meaning/13, entry 03.12 morning). Its own repository is the private
   `FARTOFALOS/TRADING` (`90.pine` = v120, all 120 TradingView versions in `history/tradingview/`, CHANGELOG v82–v120).
   Work files of the Nov–Dec changes: local `C:\Users\Admin\Claude\tv-sd10` (README). The local folders
   `C:\Users\Admin\Claude\TRADING` and `C:\Users\Admin\Claude\Projects\90` are old copies (June) — clone afresh.
10. Level tracker (03.12): `lab/knots235.py` records the STD knots of 23.5 and their touches each minute into the
    private `lab/.runtime/levels-23-5.sqlite3`; the usage export carries it under `levels`. Backtest of the knots:
    `lab/knots_backtest.py`, results `studies/uzly_std_2026_12_03/`.
11. Routes without a contract declaration (audit 13.12): `lab/server.py` serves `/api/hh1` (07.12), `/api/clusters`
    (09.12) and `/api/voice/events` (03.12), which `contract/registry/60-surfaces.yaml` does not declare: the server
    marks their answers `profile=UNDECLARED; status=VIOLATION`, and `tests/contract_sc11.py::test_routes_and_encodings`
    fails on them. Declaring them is a contract change: the operator's decision.
