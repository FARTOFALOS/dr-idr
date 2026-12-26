"""the refresh log of the live candles (lab/live.py::_log_changes, operator 09.12.2026: «after
an offline start NQ came minutes after ES/YM and nothing kept why»), hermetic: LIVE points to a temporary folder.

Asserts: one line per instrument when its state changes between «candles came» and «no candles (cause)»; nothing when
nothing changed (a quiet day adds nothing); the cause is cut to 240 characters; the real lab/.runtime is not touched.

Run: python -B tests/live_refresh_log.py
"""
import os
import re
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'lab'))
import live  # noqa: E402

REAL = ROOT / 'lab' / '.runtime' / 'live' / 'refresh.log'
real_before = REAL.stat().st_mtime_ns if REAL.exists() else None
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


with tempfile.TemporaryDirectory() as tmp, patch.object(live, 'LIVE', Path(tmp)), patch.dict(live._last_state, clear=True):
    log = Path(tmp) / 'refresh.log'
    lines = lambda: log.read_text(encoding='utf-8').splitlines() if log.exists() else []
    live._log_changes({'NQ': {'ok': False, 'error': 'TradingView не ответил'}, 'ES': {'ok': True}, 'YM': {'ok': True}})
    first = lines()
    got = [x.split(' ', 1)[1] for x in first]          # «ok» or, since the laptop's 09.12, «ok · <the minutes' source>»
    check('first status: one line per instrument', len(got) == 3 and got[0] == 'NQ нет свечей: TradingView не ответил'
          and all(re.fullmatch(rf'{i} ok( · .*)?', g) for i, g in zip(('ES', 'YM'), got[1:])), first)
    check('each line starts with a UTC time', all(x.split(' ', 1)[0].endswith('+00:00') for x in first), first)
    live._log_changes({'NQ': {'ok': False, 'error': 'TradingView не ответил'}, 'ES': {'ok': True}, 'YM': {'ok': True}})
    check('no change: nothing added', len(lines()) == 3, lines())
    live._log_changes({'NQ': {'ok': True}, 'ES': {'ok': True}, 'YM': {'ok': False, 'error': 'x' * 500}})
    now = lines()
    check('changes only: NQ came, YM lost', [x.split(' ', 2)[1] for x in now[3:]] == ['NQ', 'YM'], now[3:])
    check('the cause is cut to 240 characters', now[-1].endswith('нет свечей: ' + 'x' * 240), len(now[-1]))

real_after = REAL.stat().st_mtime_ns if REAL.exists() else None
check('the real lab/.runtime/live/refresh.log was not touched', real_before == real_after)
for x in bad: print(x)
print(f'live_refresh_log: ALL GOOD · {ok} checks' if not bad else f'live_refresh_log: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
