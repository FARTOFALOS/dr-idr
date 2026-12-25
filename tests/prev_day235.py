"""The previous trading day on 23.5 after a clock change and after a holiday (audit 13.12.2026, B1 and B3).

Offline, synthetic M5 tapes; no data, no server, nothing written to lab/.runtime.
- B1: the Monday after a DST change. «Yesterday's RDR» (scene21.day_view prev and its candles at -870), PDH / PDL
  (scene21._refs), the sessions of script 90 (sess90) and the previous RDR of «Профиль дня» and of the voice
  (day_profile, dr_voice) must be Friday 09:30 New York time, not 08:30 or 10:30.
- B3: the Monday after a Friday when CME was closed (Christmas): PDH / PDL come from the last day that traded.
"""
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lab'))
import pandas as pd

import day_profile
import dr_voice
import live
import scene21
import sess90

NY = 'America/New_York'


def tape(start, end, price=lambda t: None, closed=lambda t: False):
    """M5 bars [open_utc_s, o, h, l, c] over CME hours from start to end (New York wall clock); every bar is flat at 100
    unless price(t) gives (o, h, l, c)."""
    out = []
    t, stop = pd.Timestamp(start, tz=NY), pd.Timestamp(end, tz=NY)
    while t < stop:
        wd, hm = t.weekday(), t.hour * 60 + t.minute
        shut = wd == 5 or (wd == 6 and hm < 1080) or (wd == 4 and hm >= 1020) or (wd < 4 and 1020 <= hm < 1080)
        if not (shut or closed(t)):
            out.append([int(t.timestamp()), *(price(t) or (100.0, 100.0, 100.0, 100.0))])
        t = t + pd.Timedelta(minutes=5)                       # absolute 5 minutes: the wall clock jumps at DST
    return out


def at(t, day, a, b):
    """t is on calendar day `day` (YYYY-MM-DD, New York) between wall-clock minutes a and b."""
    return str(t.date()) == day and a <= t.hour * 60 + t.minute < b


def monday(friday, sunday, fetched):
    """A tape to `fetched` (Monday): Friday's RDR 09:30-10:30 wide (200 / 0, bodies 100-101), the hours either side
    narrow (101 / 99), today's ADR 19:30-20:30 on Sunday 150 / 50, and at 03:30 on Monday one M5 up to 250."""
    mon = str(pd.Timestamp(fetched).date())

    def price(t):
        if at(t, friday, 570, 630): return (100.0, 200.0, 0.0, 101.0)
        if at(t, friday, 510, 570) or at(t, friday, 630, 690): return (100.0, 101.0, 99.0, 100.5)
        if at(t, sunday, 1170, 1230): return (100.0, 150.0, 50.0, 100.0)
        if at(t, mon, 210, 215): return (100.0, 250.0, 100.0, 100.0)
        return None
    start = (pd.Timestamp(friday) - pd.Timedelta(days=2)).strftime('%Y-%m-%d 00:00')
    bars = tape(start, fetched, price)
    return dict(instrument='NQ', fetched_at=pd.Timestamp(fetched, tz=NY).tz_convert('UTC').isoformat(), bars=bars)


def view(raw):
    with tempfile.TemporaryDirectory() as folder, patch.object(live, 'LIVE', Path(folder)), \
         patch.object(live, '_load', lambda inst: raw), patch.object(scene21, '_boxes', lambda inst: None):
        return scene21.day_view('NQ')


cases = [('spring', '2026-03-06', '2026-03-08', '2026-03-09 11:00', '06.03'),    # DST began Sunday 08.03.2026
         ('autumn', '2026-10-30', '2026-11-01', '2026-11-02 11:00', '30.10'),    # DST ended Sunday 01.11.2026
         ('spring 2027', '2027-03-12', '2027-03-14', '2027-03-15 11:00', '12.03'),
         ('control', '2026-03-13', '2026-03-15', '2026-03-16 11:00', '13.03')]   # no clock change
for name, fri, sun, fetched, dm in cases:
    raw = monday(fri, sun, fetched)
    v = view(raw)
    p = v['prev']
    assert p and p['name'] == 'RDR ' + dm and p['drH'] == 200 and p['drL'] == 0, (name, p)
    early = {r[0]: r for r in v['bars'] if r[0] < -360}
    assert early[-870][2] == 200 and early[-810][2] == 101, (name, early.get(-870), early.get(-810))  # 09:30 / 10:30
    assert v['refs'].get('PDH') == 200 and v['refs'].get('PDL') == 0, (name, v['refs'])       # Friday's day
    s = {(x['name'], x['d0']): x for x in v['sess90']}
    assert s[('LONDON', dm)]['start'] == -1440 and s[('NY AM', dm)]['start'] == -960, (name, s.get(('LONDON', dm)))
    # «Профиль дня» at 04:00 on Monday: today's ADR (150 / 50) inside Friday's RDR (200 / 0) = contraction
    raw4 = dict(raw, fetched_at=pd.Timestamp(fetched[:10] + ' 04:00', tz=NY).tz_convert('UTC').isoformat(),
                bars=[b for b in raw['bars'] if b[0] < pd.Timestamp(fetched[:10] + ' 04:00', tz=NY).timestamp()])
    keys = [x['key'] for x in day_profile.state('NQ', raw4)[0]['profiles']]
    assert 'contraction' in keys, (name, keys)
    # the voice: Monday 03:30 trades through yesterday's RDR high = Friday's 200, not 101
    with patch.object(scene21, '_boxes', lambda inst: None):
        hits = [e['price'] for e in dr_voice.more_events('NQ', raw4) if e.get('name') == 'rdr_dh']
    assert hits == [200.0], (name, hits)
    print(f'PASS: {name}: yesterday = RDR {dm} 09:30 New York (box, candles at -870, PDH/PDL, sessions 90, profile, voice)')

# B3: Christmas 2026. CME closed from 13:15 on Thursday 24.12 to 18:00 on Sunday 27.12.
xmas = lambda t: (at(t, '2026-12-24', 795, 1440) or str(t.date()) in ('2026-12-25', '2026-12-26'))
raw = dict(instrument='NQ', fetched_at=pd.Timestamp('2026-12-28 11:00', tz=NY).tz_convert('UTC').isoformat(),
           bars=tape('2026-12-21 18:00', '2026-12-28 11:00',
                     lambda t: (100.0, 300.0, 10.0, 101.0) if at(t, '2026-12-24', 570, 630) else None, xmas))
v = view(raw)
assert v['prev']['name'] == 'RDR 24.12', v['prev']
assert v['refs'].get('PDH') == 300 and v['refs'].get('PDL') == 10, v['refs']
print('PASS: holiday: on Monday 28.12.2026 PDH / PDL are those of Thursday 24.12, the last day that traded')
# a weekday with no candles that is not a holiday is a hole in the file (the PC was off): no PDH / PDL, not an older day's
hole = lambda t: at(t, '2026-12-14', 1080, 1440) or str(t.date()) == '2026-12-15' or at(t, '2026-12-16', 0, 65)
raw = dict(instrument='NQ', fetched_at=pd.Timestamp('2026-12-16 06:05', tz=NY).tz_convert('UTC').isoformat(),
           bars=tape('2026-12-13 18:00', '2026-12-16 06:05', closed=hole))
assert not {'PDH', 'PDL'} & set(view(raw)['refs']), view(raw)['refs']
closed = [str(d.date()) for d in pd.date_range('2021-12-01', '2029-01-05', freq='B') if scene21._cme_closed(d)]
assert closed == ['2021-12-24', '2022-04-15', '2022-12-26', '2023-01-02', '2023-04-07', '2023-12-25', '2024-01-01', '2024-03-29',
                  '2024-12-25', '2025-01-01', '2025-04-18', '2025-12-25', '2026-01-01', '2026-04-03', '2026-12-25', '2027-01-01',
                  '2027-03-26', '2027-12-24', '2028-04-14', '2028-12-25', '2029-01-01'], closed
print('PASS: a hole in the file is not a holiday: no PDH / PDL; the closed days of 2021-2028')
print('ALL GOOD')
