# 1HH: the rule, the code, the decisions (07–08.12.2026)

1HH is the operator's own setup, separate from the DR method. This file holds three things: what the operator decided,
how 23.5, the voice and TradingView carry the setup, and how to change it without losing anything. Read it before
touching anything named `hh1`. The operator's words are quoted. The chain of decisions is in
[meaning/07](../meaning/07-cepochka-reshenij.md) (07.12 evening, 08.12), and every visual step is in
[meaning/13](../meaning/13-zhurnal-vizualizacii.md). His three examples, checked on data, are in
[studies/1hh_2026_12_07](../studies/1hh_2026_12_07/README.md).

## 1. The rule (operator; confirmed «да, ты правильно понял»)

| Step | Short (long = mirror) |
|---|---|
| Pair | Two consecutive bars of one timeframe, both bearish. The second bar's **body closes below the first bar's low** (by at least a tick). |
| Level | The first bar's low (long: its high). |
| Third bar | The next bar. Only here, and only on M1. Minutes before it starts do not count (09:58 with the 10:00 hour not yet open). |
| A («start looking») | The **first M1 that closes its body back below the level and is red**. Price may have traded above the level first («заходить глубже … проторговка»). A green minute that touches the level and closes below it is not A (ES 10:07). |
| B (signal) | The **next M1 closes its body below A's low (wick)**. Entry is at B's close. |
| Failed B | The scan goes on: a later A / B in the same bar counts (NQ 10:02 and 10:04 failed, then 10:13 → 10:14). |
| Stop | Behind the M1 swing before A, not behind A itself: the last swing high (a minute above both neighbours) before A, and the highest high from it through A. |
| Swing broken | A new A / B may come again in the same bar («возможна повторная активация»). |
| Life | **Only the third bar.** The setup ends when that bar closes («на 3 свечах только живет … 4-й нам уже не нужен»). |
| Timeframes | 1H, 2H, 4H, 7H, D, each on its own bars («на нативном считать таймфрейм»). The M1 rule is the same inside every third bar. |

Bars are counted in New York time on the CME day 18:00–17:00. Multi-hour bars start at 18:00: 2H at 18, 20 … 16; 4H at
18, 22, 02, 06, 10, 14; 7H at 18, 01, 08, 15; D runs 18:00–17:00. **Not yet compared with the operator's TradingView
bars.** If his bars start at other hours, only `bar_key` / `bar_span` in `lab/hh1.py` change.

## 2. What the operator sees and hears

- **The moment A closes** (first A of the third bar; operator 08.12: «в тот момент, когда … А-свеча делает … закрытие
  телом … тогда прорисовывается на графике, и везде появляется»):
  - **Voice:** «one H H, 7 hour, Y M, red, start looking» (green = long). Since 08.12 evening the timeframe is said after
    «one H H» («чтобы добавлял туда, на каком часу это все разворачивается»; before that it was not said). Several
    timeframes lit by the same minute on one side make one phrase: «one H H, 4 hour and 7 hour, Y M, …»; D is «daily». The notification reads «1HH 1H · 2H · шорт · A — смотрим».
  - **TradingView** (BASE and «Dark», every pane of the instrument; one of two panes that share drawings is skipped): a
    line of width 2 in a muted red or green («попроще … не такие яркие, жирные», 08.12 later), labelled «1HH 1H». It runs from the first bar's start to the current minute
    + 15 min, and its right end moves every minute («не в бесконечность … до торгующегося момента … плюс … 15»). It stays
    until the third bar ends, then it is removed.
  - **23.5:** the same line on the chart of that instrument, **thin (1 px), steady and faint**, named «1H» (the timeframe only; operator 09.12: «не писала 1H в начале, а просто писала 4H») at its right
    end. It does not pulse by itself.
- **Attention is the operator's switch** (08.12 later: «не хочу, чтобы они постоянно мигали … пускай они мигают, когда я
  нажимаю … могу одновременно нажать все кружки … и буду смотреть, где они»): a click on a table cell lights it (●); its
  level pulses softly on the chart (2 px, alpha 0.35–0.8, 1.6 s), named at the right end («должна быть подписана … 1 HH или
  4 HH с правой стороны»); a second click, or ✕ in its row under the table, puts it out. Any number may be lit; they are
  kept in this browser (`localStorage drlab.d235.hhon`, key `<inst>|<tf>`) and shared by every 23.5 window and tab. A lit
  cell stays lit across setups until he puts it out. The switches change only 23.5, not the voice or TradingView.
- **B** (signal): the voice says «one H H, 7 hour, Y M, red, signal», a notification «… · сигнал B» with the level, and the table
  cell turns full colour with the time and the level. No entry and no stop anywhere (operator 08.12: «мне не нужна цена
  входа … мне нужно конкретно, чтобы была эта линия … я с ценой входа сам разберусь»).
- **«Сводка» table** YM · ES · NQ × 1H 2H 4H 7H D:
  - «—» no setup;
  - dashed «▼ ждём A» + level: the pair formed, the third bar runs;
  - pale «A чч:мм» + level: A seen, waiting for B;
  - full colour «▼ время» + level: the signal was given, the setup lives until the third bar ends (then «—»);
  - «·» not enough bars known.

  Each lit cell has a row under the table: the stage, the time, the bar end, «линия 1HH» and ✕. The DR plate above the table is **not** changed («Сам DR … ты не изменяй»).

## 3. Where it lives

| Part | File | Notes |
|---|---|---|
| Rule, bars, events, TradingView lines | `lab/hh1.py` | `third_bar` (A / B / first A `a0`), `state`, `events` (kinds `hh1a`, `hh1`), `tv_lines`, `for_page` (cached until the store changes or the minute turns) |
| Data in | `lab/live.py` `_fetch` → `hh1.feed` | All minute bars TradingView gave (≈1500 M1), before the candle file trims them to 2 h; the M5. Store `lab/.runtime/live/<inst>_hh1.json` (private; M1 30 h, M5 8 days) |
| Voice | `lab/dr_voice.py` `observe` → `hh1.events`; `dr_speak.ps1 -Say … -Raw` | Each event is said once (`dr_voice_seen.sqlite3`) and kept in the notifications journal |
| TradingView | `lab/hh1_tv.py` (first poll of each minute, live.py) → `tv-palette/tools/push-hh1.mjs` | Same switch and layouts as the 70 / 50 bridge (`lab/.runtime/tv_bridge.json`). Ids in `tv-palette/work/hh1-ids.json`; only its own lines are touched (label `1HH <tf>`); the operator's hand-drawn «1HH» lines are left alone. The right end moves by `setPoints`, without redrawing |
| Page | `design/sozvezdiya-23-5/src/hh1235.js` | `hhPanel` (table), `hhPaint` on its own canvas `#hhov` (the pulse never re-renders the chart), polls `GET /api/hh1` every 2 s |
| Test | `tests/hh1_rule.py` | Synthetic candles: his cases, bar alignment, voice at the first A, TradingView line span and end |

## 4. Speed (measured 08.12)

A minute closes at :00. The server's poll reads TradingView at about :01.8 and in the same poll writes the store, makes the voice
event and pushes the TradingView line (push ≈ 0.5 s when the line exists, ≈ 3 s the first time across both windows).
The page asks every 2 s, and `/api/hh1` answers in ≈ 40 ms. Altogether the voice starts and the line appears 2–4 s after A's minute
closed.

## 5. Open / known edges

- Multi-hour bar alignment against his TradingView: not compared yet (§1).
- D (and 7H at first) shows «·» until the store holds whole bars: the candle file keeps 4 days of M5, and the store grows
  to 8 by itself.
- A server restarted in the middle of a bar, with no minutes from the bar's start, flags it in the row («минутки бара не
  с начала»).
- Whether a point 15 min in the future stays in the future on TradingView is untested live: tried only with the market closed, the right end then
  stays on the last bar.
- The voice for B and the A-time voice are both on; to silence one, drop its kind in `hh1.events`.
