"""Session highs and lows of TradingView's script «90» (its group «Session»), for screen 23.5.

Operator 09.12.2026: «в 90-м скрипте есть линии синие … лондонской сессии, нью-йоркской … всегда нью-йоркское время …
когда они валидны, и потом, когда их инвалидируют, они красными рисуются. Я хочу, чтобы саму логику этих линий и линий
отрисовки имплементировались в экран 23.5 … единственный нюанс … в 23.5 эта линия оставалась пунктирной».

The rules are those of script 90 (v163 on BASE, unchanged since v105; Pine: `slSessionOf`, the block «Session highs and
lows»), with the script's defaults, which are the values on BASE:
- four sessions by the New York clock (DST follows the clock): LONDON 00:00–08:00, NY AM 08:00–13:00,
  NY PM 13:00–19:00, ASIA 19:00–24:00;
- a session ends when a candle belongs to another session, or when more than 4 hours passed since the previous candle
  (the weekend: Sunday 18:00 starts a new NY PM);
- at its end the session leaves its high and its low: a line from its first candle, carried to the right;
- a level is taken by the first later candle whose high reaches the high (low reaches the low); the line then ends at
  that candle and turns from «untouched» to «taken»; the session's name stands at the end of the high (its session
  end, or the candle that took the high);
- the last 25 completed sessions are kept.
Script 90 checks every minute; here every M5 candle of the live file (the extremes are the same, the sessions start on
5-minute marks; a take is dated to its M5 candle). The live file begins with the earliest candle TradingView had loaded
(usually the week's open): a session that began before it is not drawn, as it is not known whole.
"""
from __future__ import annotations

import pandas as pd

NAMES = ("LONDON", "NY AM", "NY PM", "ASIA")
STARTS = (0, 480, 780, 1140)
ENDS = (480, 780, 1140, 0)
KEEP = 25
GAP = pd.Timedelta(hours=4)


def slot_of(minute):
    """slSessionOf of script 90: the session of a New York minute of the day (None outside all four)."""
    for i in range(4):
        a, b = STARTS[i], ENDS[i]
        if (a <= minute < b) if a < b else (minute >= a or minute < b):
            return i
    return None


def lines(d):
    """d = scene21._day_raw()[1]: b (rows [t, o, h, l, c]), et (New York times), D (today's 00:00 ET).
    Returns the completed sessions' levels on the screen's day minutes: [{name, start, end, hi, lo, hiT, loT}], hiT / loT
    = the day minute of the candle that took the level (None while untouched). Minutes before the previous trading day
    are placed as the screen places that day (one day before today's minute 0); older ones at -100000 (off the left)."""
    b, et, D = d["b"], d["et"], d["D"]
    if not len(b): return []
    # 24.12: et[i] one by one boxed a pandas time per candle (0.26 s of the 0.42 s of each /api/d24/day under the evening
    # load); the same Timestamps taken once in bulk
    ets = list(et)
    prev = None                                   # the previous trading day the screen shows before today's 18:00 ET
    for back in range(1, 6):
        P = D - pd.DateOffset(days=back)          # calendar days: 00:00 ET also after a DST change (as scene21)
        if P.weekday() <= 4 and ((et >= P) & (et < P + pd.Timedelta(days=1))).any():
            prev = P
            break

    def day_min(t):
        m = (t - D) / pd.Timedelta(minutes=1)
        if m >= -360: return int(round(m))
        if prev is not None:
            mp = (t - prev) / pd.Timedelta(minutes=1)
            if mp >= 0: return int(round(mp)) - 1440
        return -100000

    out, cur = [], None
    first_t = ets[0]
    # the first session of the file is whole only if the file starts at the week's open (Sunday 18:00 ET)
    whole_first = first_t.weekday() == 6 and first_t.hour * 60 + first_t.minute == 1080
    prev_t = None
    for i in range(len(b)):
        t = ets[i]
        h, l = float(b[i, 2]), float(b[i, 3])
        s = slot_of(t.hour * 60 + t.minute)
        changed = cur is None or s != cur["slot"] or (t - prev_t) > GAP
        if changed:
            if cur is not None and cur["slot"] is not None and cur["whole"]:
                out.append(dict(name=NAMES[cur["slot"]], start=cur["t0"], end=prev_t + pd.Timedelta(minutes=5),
                                hi=cur["hi"], lo=cur["lo"], hiT=None, loT=None))
                if len(out) > KEEP: out.pop(0)
            cur = dict(slot=s, t0=t, hi=h, lo=l, whole=cur is not None or whole_first)
        else:
            cur["hi"] = max(cur["hi"], h)
            cur["lo"] = min(cur["lo"], l)
        for L in out:                             # script 90: every line, the one just made included
            if L["hiT"] is None and h >= L["hi"]: L["hiT"] = t
            if L["loT"] is None and l <= L["lo"]: L["loT"] = t
        prev_t = t
    # operator 09.12 (later): the screen names a line by its age, so each carries its trading day (18:00–18:00 ET, the
    # day it ends in: Asia 19–24 belongs to the next day) and the calendar date its line starts on
    return [dict(name=L["name"], start=day_min(L["start"]), end=day_min(L["end"]), hi=L["hi"], lo=L["lo"],
                 td=(L["start"] + pd.Timedelta(hours=6)).strftime("%Y-%m-%d"), d0=L["start"].strftime("%d.%m"),
                 hiT=None if L["hiT"] is None else day_min(L["hiT"]), loT=None if L["loT"] is None else day_min(L["loT"]))
            for L in out]
