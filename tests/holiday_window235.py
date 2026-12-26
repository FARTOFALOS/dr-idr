"""The candle file across a holiday next to a weekend (audit 13.12.2026, S1): Monday 28.12.2026, CME closed from Thursday
24.12 13:15 to Sunday 27.12 18:00 New York. An instrument read from a pane that holds only 300 candles (1-minute, or a
5-minute one just loaded) must still have the whole Thursday on Monday: PDH / PDL and yesterday's RDR box.

Offline: the real live.fetch and scene21.day_view on a synthetic tape; TradingView, the clock and lab/.runtime replaced.
    python -B tests/holiday_window235.py"""
import bisect
import json
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lab'))
import pandas as pd

import hh1
import live
import scene21

NY = 'America/New_York'
ts = lambda s: int(pd.Timestamp(s, tz=NY).timestamp())
SHUT, OPEN = ts('2026-12-24 13:15'), ts('2026-12-27 18:00')
BOX = ts('2026-12-24 09:30')

M1 = []
for t in range(ts('2026-12-21 18:00'), ts('2026-12-28 17:00'), 60):
    d = pd.Timestamp(t, unit='s', tz='UTC').tz_convert(NY)
    if SHUT <= t < OPEN or 1020 <= d.hour * 60 + d.minute < 1080: continue
    k = t - BOX
    M1.append([t, 100., 300. if k == 1500 else 101., 10. if k == 2400 else 99., 101. if 0 <= k < 3600 else 100.5])
M5 = live.aggregate_m1(M1, 0)
K1, K5 = [b[0] for b in M1], [b[0] for b in M5]
clock = [0]


def last(rows, keys, n):
    j = bisect.bisect_right(keys, clock[0] - 1)
    return rows[max(0, j - n):j]


def pane(interval):
    def tv(inst, extra=()):
        if 'need5' in extra: d = dict(interval='5', bars=last(M5, K5, 1500))
        elif interval == 5: d = dict(interval='5', bars=last(M5, K5, 300), minute_bars=last(M1, K1, 240))
        else: d = dict(interval='1', bars=last(M1, K1, 300))
        return SimpleNamespace(stdout=json.dumps(dict(d, success=True)), stderr='')
    return tv


for interval in (1, 5):
    with tempfile.TemporaryDirectory() as f, patch.object(live, 'LIVE', Path(f)), patch.object(hh1, 'LIVE', Path(f)), \
         patch.object(live, '_tv', pane(interval)), patch.object(live.time, 'time', lambda: clock[0]), \
         patch.object(scene21, '_boxes', lambda inst: None):
        for t in K5[::12]:
            if t < ts('2026-12-23 12:00'): continue
            clock[0] = t + 301
            live.fetch('NQ')
            if t < OPEN: continue
            v = scene21.day_view('NQ')
            when = pd.Timestamp(clock[0], unit='s', tz='UTC').tz_convert(NY).strftime('%a %H:%M')
            assert v['refs'].get('PDH') == 300 and v['refs'].get('PDL') == 10, (interval, when, v['refs'])
            assert v['prev'] and v['prev']['name'] == 'RDR 24.12' and v['prev']['drH'] == 300, (interval, when, v['prev'])
    print(f'PASS: a {interval}-minute pane with 300 candles: PDH / PDL and RDR 24.12 all Monday 28.12.2026')
# the change installed late: the file is already cut (it begins on Monday 00:00); a 1-minute pane reads Thursday back
with tempfile.TemporaryDirectory() as f, patch.object(live, 'LIVE', Path(f)), patch.object(hh1, 'LIVE', Path(f)), \
     patch.object(live, '_tv', pane(1)), patch.object(live.time, 'time', lambda: clock[0]), \
     patch.object(scene21, '_boxes', lambda inst: None):
    clock[0] = ts('2026-12-28 10:05')
    cut = [b for b in M5 if ts('2026-12-28 00:00') <= b[0] < clock[0] - 600]
    (Path(f) / 'nq.json').write_text(json.dumps(dict(instrument='NQ', fetched_at='2026-12-28T14:55:00+00:00', bars=cut)))
    live.fetch('NQ')
    v = scene21.day_view('NQ')
    assert v['refs'].get('PDH') == 300 and v['prev'] and v['prev']['name'] == 'RDR 24.12', (v['refs'], v['prev'])
print('PASS: installed on Monday with the file already cut: Thursday is read back')
# ordinary days: yesterday begins less than four days back, so the four days stay as they were
for day in ('2026-12-14 12:00', '2026-12-16 12:00', '2026-12-18 16:00', '2026-11-27 12:00'):
    assert ts(day) - 4 * 86400 <= live._yesterday_start(ts(day)), day
assert live._yesterday_start(ts('2026-12-28 12:00')) == ts('2026-12-23 18:00')
print('ALL GOOD')
