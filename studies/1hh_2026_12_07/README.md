# 1HH · 07.12.2026

The operator's setup 1HH, his words and the check of his three examples on the candles of 07.12 (New York time).

- `1hh-schema.png` (`schema.py`, abstract prices): the rule as understood — two signals (short, long) and four «no» cases.
  The operator: «да, ты правильно понял».
- `svodka-variants.png`: three ways to show it in «Сводка» (А cards, Б instrument × timeframe, В film of the third bar).
  He chose Б.

Check of his examples (hours = New York):

| | Bars | Level | A | B |
|---|---|---|---|---|
| NQ 1H short | 08:00, 09:00 bearish, 09:00 closed 26 534 | 26 580,75 (08:00 low) | 10:13 | 10:14, close 26 563,75 |
| ES 1H short | 08:00, 09:00 bearish, 09:00 closed 7 255 | 7 265,50 (spoken «7765,50») | 10:08 (10:07 green — not A) | 10:09, close 7 251,50 |
| YM 1H long | 02:00, 03:00 bullish, 03:00 closed 50 799 | 50 788 (02:00 high) | 04:00 red — not A; no return to the level after | — |

The implementation: `lab/hh1.py`, page `design/sozvezdiya-23-5/src/hh1235.js`, test `tests/hh1_rule.py`.
