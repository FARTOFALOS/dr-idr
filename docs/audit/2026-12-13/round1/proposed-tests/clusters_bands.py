"""Proposed test (audit 13.12): the bands of «Кластеры DR» (lab/clusters235.py::bands_of, layer of 23.5 since 09.12.2026)
on synthetic M5 candles. No TradingView, no node, no market data: only the pure rule is called (state() / _fetch() would
start lab/tv_clusters.mjs, which talks to TradingView, and are never called here).

Asserts the rules in the docstring of bands_of: windows ADR 19:30 / ODR 03:00 / RDR 09:30 New York of one hour (DST
follows the clock), DR by wicks, IDR by bodies, a band only where the wick sticks out of the body range, the forming bar
not read, a window closed by its last M5 or by the first bar outside it, the newest `days` of each kind, the switches
adr / odr / rdr / today.

Run: python clusters_bands.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder)
"""
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
sys.path.insert(0, str(ROOT / 'lab'))
import clusters235  # noqa: E402

NY = ZoneInfo('America/New_York')
T = lambda s: int(datetime.fromisoformat(s).replace(tzinfo=NY).timestamp())
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


def window(start, body, wick, outside=True):
    """12 M5 bars from `start` whose bodies span body (lo, hi) and wicks span wick (lo, hi); a far bar before and after."""
    t0, rows = T(start), []
    if outside: rows.append([t0 - 300, 500, 999, 1, 500])            # outside: never part of the window
    for i in range(12):
        o, c = (body[0], body[1]) if i == 5 else (sum(body) / 2, sum(body) / 2)
        h = wick[1] if i == 3 else max(o, c)
        l = wick[0] if i == 8 else min(o, c)
        rows.append([t0 + 300 * i, o, h, l, c])
    if outside: rows.append([t0 + 3600, 500, 999, 1, 500])
    return rows


bars = sorted(window('2026-01-05T19:30', (50, 55), (49, 55))          # ADR: lower wick only
              + window('2026-01-06T03:00', (100, 104), (98, 107))     # ODR: both
              + window('2026-01-06T09:30', (200, 210), (200, 212)))   # RDR: upper wick only
NOW = T('2026-01-06T12:00')
bands, cnt = clusters235.bands_of(bars, {}, NOW)
got = [(b['kind'], b['date'], b['m1'], b['hi'], b['lo']) for b in bands]
check('bands of the three windows, newest first', got == [('RDR', '2026-01-06', 570, 212, 210), ('ODR', '2026-01-06', 180, 107, 104),
                                                           ('ODR', '2026-01-06', 180, 100, 98), ('ADR', '2026-01-05', 1170, 50, 49)], got)
check('sessions counted', cnt == {1: 1, 2: 1, 3: 1}, cnt)
check('t1 / t2: one hour on the New York clock (winter: RDR at 14:30 UTC)',
      bands[0]['t1'] == T('2026-01-06T09:30') and bands[0]['t2'] - bands[0]['t1'] == 3600
      and datetime.fromtimestamp(bands[0]['t1'], timezone.utc).hour == 14)

check('rdr off', [b['kind'] for b in clusters235.bands_of(bars, {'rdr': False}, NOW)[0]] == ['ODR', 'ODR', 'ADR'])
check('today off: the trading day began at 18:00 ET the evening before', clusters235.bands_of(bars, {'today': False}, NOW)[0] == [])
check('today off at 17:59: still the same trading day', clusters235.bands_of(bars, {'today': False}, T('2026-01-06T17:59'))[0] == [])
check('today off after 18:00: yesterday\'s sessions come back', len(clusters235.bands_of(bars, {'today': False}, T('2026-01-06T18:01'))[0]) == 4)

# the forming bar is not read: at 10:27 the bar of 10:25 is still forming, the RDR window is not finished
b, c = clusters235.bands_of(bars, {}, T('2026-01-06T10:27'))
check('forming bar not read: RDR not finished at 10:27', 'RDR' not in [x['kind'] for x in b] and c[3] == 0, c)
b, c = clusters235.bands_of(bars, {}, T('2026-01-06T10:30'))
check('RDR finished by its last M5 at 10:30', [x['kind'] for x in b][0] == 'RDR' and c[3] == 1, c)

# a window whose last M5 is missing is finished by the first bar outside it
gap = [r for r in bars if r[0] != T('2026-01-06T10:25')]
b, _ = clusters235.bands_of(gap, {}, NOW)
check('window closed by the first bar outside', [x['kind'] for x in b][0] == 'RDR')

# the newest `days` of each kind
many = []
for k in range(20):
    many += window((datetime(2026, 1, 5) + timedelta(days=k)).strftime('%Y-%m-%dT09:30'), (200, 210), (199, 211), outside=False)
b, c = clusters235.bands_of(many, {'days': 15}, T('2026-01-26T12:00'))
dates = sorted({x['date'] for x in b})
check('days = 15: fifteen RDR sessions, the newest', c[3] == 15 and len(dates) == 15 and dates[-1] == '2026-01-24' and dates[0] == '2026-01-10',
      (c, dates[:2], dates[-2:]))

# DST (summer): RDR at 13:30 UTC
b, _ = clusters235.bands_of(sorted(window('2026-07-07T09:30', (200, 210), (200, 212))), {}, T('2026-07-07T12:00'))
check('summer: RDR at 13:30 UTC', len(b) == 1 and datetime.fromtimestamp(b[0]['t1'], timezone.utc).hour == 13 and b[0]['m1'] == 570)

for x in bad: print(x)
print(f'clusters_bands: ALL GOOD · {ok} checks' if not bad else f'clusters_bands: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
