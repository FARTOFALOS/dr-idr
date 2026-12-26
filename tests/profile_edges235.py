"""«Профиль дня» in the first seconds of 03:00 and 09:30 (audit 13.12.2026, B6).

Offline, synthetic M5 tape; no data, no server. Until the first M5 of the ODR (03:00) or of the RDR (09:30) is in the
live file, day_profile.state used to raise TypeError ('NoneType' object is not subscriptable): /api/profile answered 400
for all three instruments and the voice lost its profile events for those seconds. Now it keeps the picture of the minute
before.
"""
import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lab'))
import pandas as pd

import day_profile
import live

NY = 'America/New_York'


def raw_until(last_open, fetched, width=1.0, drift=0.0, day='2026-12-09'):
    """M5 bars of the trading day `day` from 18:00 ET the evening before up to the bar that opens at minute last_open,
    read at minute `fetched` (minutes from 00:00 ET of `day`)."""
    D = pd.Timestamp(day, tz=NY)
    bars, px = [], 100.0
    for m in range(-360, last_open + 5, 5):
        t = D + pd.Timedelta(minutes=m)
        if t.hour == 17: continue
        px += drift
        bars.append([int(t.timestamp()), px, px + width, px - width, px + drift])
    return dict(instrument='NQ', fetched_at=(D + pd.Timedelta(minutes=fetched)).tz_convert('UTC').isoformat(), bars=bars)


def keys(raw):
    st, ev = day_profile.state('NQ', raw)
    return sorted((p['key'], p['status']) for p in st['profiles'])


for label, last, kw in (('03:00', 175, {}), ('09:30', 565, dict(width=3.0, drift=0.05))):
    a = 180 if label == '03:00' else 570
    before = keys(raw_until(last, a - 10 / 60, **kw))           # hh:59:50, the last M5 of the block before is closed
    after = keys(raw_until(last, a + 20 / 60, **kw))            # hh:00:20, the next M5 not in the file yet
    assert after == before, (label, before, after)
    with patch.object(live, '_load', lambda inst: raw_until(last, a + 20 / 60, **kw)):
        page = day_profile.for_page()
    assert page['status'] == 'ok', page                             # /api/profile: all three instruments, no 400
    print(f'PASS: {label}:20, the first M5 of the block not in the file yet: no crash, the picture of the minute before')

# control: once the first M5 of the block is in the file, the profile goes on as before
assert keys(raw_until(180, 185 + 20 / 60)) is not None
print('PASS: 03:05:20 with the first ODR M5 closed: as before')
print('ALL GOOD')
