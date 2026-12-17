"""Proposed test (audit 13.12): the session highs / lows of script «90» (lab/sess90.py, layer «Сессии 90» of 23.5,
operator 09.12.2026) on synthetic M5 candles. No market data, no server, no TradingView.

Asserts the rules written in lab/sess90.py: four sessions by the New York clock (DST follows the clock), a session ends
at another session's candle or after a gap of more than 4 h, the first session of the file is drawn only when the file
starts at Sunday 18:00 ET, a level is taken by the first later candle that reaches it, the last 25 sessions are kept,
td = the trading day (18:00–18:00 ET), d0 = the start date.

Run: python sess90_rule.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder)
"""
import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
sys.path.insert(0, str(ROOT / 'lab'))
import sess90  # noqa: E402

NY = 'America/New_York'
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


def day(rows, today):
    """The shape scene21._day_raw gives sess90.lines: b (rows [t, o, h, l, c]), et (New York), D (today 00:00 ET)."""
    b = np.asarray(rows, float)
    et = pd.to_datetime(b[:, 0].astype(np.int64), unit='s', utc=True).tz_convert(NY)
    return dict(b=b, et=et, D=pd.Timestamp(today, tz=NY))


def bars(t0, t1, spikes=None, skip=None):
    """M5 rows from t0 to t1 (New York clock, t1 excluded); spikes {'YYYY-MM-DD HH:MM': (h, l)}; skip (a, b) leaves a gap."""
    spikes, out = spikes or {}, []
    for t in pd.date_range(pd.Timestamp(t0, tz=NY), pd.Timestamp(t1, tz=NY), freq='5min', inclusive='left'):
        if skip and pd.Timestamp(skip[0], tz=NY) <= t < pd.Timestamp(skip[1], tz=NY): continue
        h, l = spikes.get(t.strftime('%Y-%m-%d %H:%M'), (100.5, 99.5))
        out.append([t.timestamp(), 100.0, h, l, 100.0])
    return out


# 1. slot_of: the four sessions by the New York minute of the day
check('slot_of boundaries', [sess90.slot_of(m) for m in (0, 479, 480, 779, 780, 1139, 1140, 1439)] == [0, 0, 1, 1, 2, 2, 3, 3])

# 2. a week that opens at Sunday 18:00 ET (winter): NY PM (Sun), ASIA, LONDON, NY AM are complete; Monday's NY PM is not
SP = {'2026-01-04 18:20': (120, 99.5), '2026-01-04 18:40': (100.5, 80),      # NY PM (Sunday)
      '2026-01-04 20:00': (115, 99.5), '2026-01-04 22:00': (100.5, 85),      # ASIA
      '2026-01-05 02:00': (112, 99.5), '2026-01-05 03:00': (100.5, 88),      # LONDON
      '2026-01-05 09:00': (111, 99.5),                                       # NY AM, below London's high: no take
      '2026-01-05 10:00': (100.5, 87),                                       # NY AM low, takes London's low 88
      '2026-01-05 11:00': (113, 99.5),                                       # NY AM high, takes London's high 112
      '2026-01-05 14:00': (114, 99.5)}                                       # NY PM (Monday), takes NY AM's high 113
L = sess90.lines(day(bars('2026-01-04 18:00', '2026-01-05 16:00', SP), '2026-01-05'))
got = [(x['name'], x['start'], x['end'], x['hi'], x['lo'], x['hiT'], x['loT'], x['td'], x['d0']) for x in L]
want = [('NY PM', -360, -300, 120.0, 80.0, None, None, '2026-01-05', '04.01'),
        ('ASIA', -300, 0, 115.0, 85.0, None, None, '2026-01-05', '04.01'),
        ('LONDON', 0, 480, 112.0, 88.0, 660, 600, '2026-01-05', '05.01'),
        ('NY AM', 480, 780, 113.0, 87.0, 840, None, '2026-01-05', '05.01')]
check('four complete sessions, levels, takes, trading day', got == want, got)

# 3. a file that starts after the week's open: its first (partial) session is not drawn
L = sess90.lines(day(bars('2026-01-05 02:00', '2026-01-05 16:00', SP), '2026-01-05'))
check('a partial first session is not drawn', [x['name'] for x in L] == ['NY AM'], [x['name'] for x in L])

# 4. a gap of more than 4 h splits a session; exactly 4 h does not
L = sess90.lines(day(bars('2026-01-04 18:00', '2026-01-05 16:00', SP, skip=('2026-01-05 00:30', '2026-01-05 05:00')), '2026-01-05'))
check('a gap > 4 h ends the session', [x['name'] for x in L] == ['NY PM', 'ASIA', 'LONDON', 'LONDON', 'NY AM'], [x['name'] for x in L])
L = sess90.lines(day(bars('2026-01-04 18:00', '2026-01-05 16:00', SP, skip=('2026-01-05 00:30', '2026-01-05 04:25')), '2026-01-05'))
check('a gap of exactly 4 h does not', [x['name'] for x in L] == ['NY PM', 'ASIA', 'LONDON', 'NY AM'], [x['name'] for x in L])

# 5. DST: the week of 08.03.2026 (EDT): the sessions follow the New York clock, not a fixed UTC offset
L = sess90.lines(day(bars('2026-03-08 18:00', '2026-03-09 16:00'), '2026-03-09'))
check('DST week: starts on the New York clock', [(x['name'], x['start']) for x in L]
      == [('NY PM', -360), ('ASIA', -300), ('LONDON', 0), ('NY AM', 480)], [(x['name'], x['start']) for x in L])
lon = pd.Timestamp('2026-03-09 00:00', tz=NY)
check('DST week: London opens at 04:00 UTC', lon.tz_convert('UTC').hour == 4)

# 6. only the last 25 complete sessions are kept (eight days without a break: 32 complete sessions)
L = sess90.lines(day(bars('2026-01-04 18:00', '2026-01-12 10:00'), '2026-01-12'))
check('25 sessions kept', len(L) == sess90.KEEP == 25, len(L))
check('the newest are kept (the last ends where NY AM of 12.01 starts)', L[-1]['name'] == 'LONDON' and L[-1]['end'] == 480, L[-1])

# 7. a level is taken only by a LATER candle; the candle that ends a session can take the session just made
SP2 = {'2026-01-04 18:20': (120, 99.5), '2026-01-04 19:00': (121, 99.5)}   # ASIA's first candle reaches NY PM's high
L = sess90.lines(day(bars('2026-01-04 18:00', '2026-01-05 01:00', SP2), '2026-01-05'))
check('the next session\'s first candle takes the level', L[0]['name'] == 'NY PM' and L[0]['hiT'] == -300, L[0])

for b in bad: print(b)
print(f'sess90_rule: ALL GOOD · {ok} checks' if not bad else f'sess90_rule: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
