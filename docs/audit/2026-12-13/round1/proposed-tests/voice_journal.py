"""Proposed test (audit 13.12): the notification journal of the voice (lab/dr_voice.py::_journal / _keep / journal, served as
GET /api/voice/events and shown by notify235.js on 23.5, operator 03.12.2026), hermetic: RUNTIME points to a temporary
folder, the real lab/.runtime is never touched (checked at the end). No sound, no server, no market data.

Asserts: an empty journal without a database; events of a trading day (18:00–18:00 New York) oldest first; the latest
day by default; a said record replaces an unsaid one with the same id and is never replaced back; an event said as
another (said_as) is one notification; «pre» moments are kept only when said; the minute from the day's 00:00 ET.

Run: python voice_journal.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder)
"""
import os
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
from zoneinfo import ZoneInfo

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
sys.path.insert(0, str(ROOT / 'lab'))
import dr_voice as voice  # noqa: E402

NY = ZoneInfo('America/New_York')
T = lambda s: datetime.fromisoformat(s).replace(tzinfo=NY).timestamp()
RAW = lambda s: dict(fetched_at=datetime.fromisoformat(s).replace(tzinfo=NY).isoformat())
REAL = ROOT / 'lab' / '.runtime' / 'live' / 'dr_voice_seen.sqlite3'
real_before = REAL.stat().st_mtime_ns if REAL.exists() else None
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


def ev(i, t, kind='touch', **kw):
    return dict(id=f'NQ:2026-11-06:RDR:{i}', instrument='NQ', session='RDR', kind=kind, closed_at=T(t), text=f'event {i}', **kw)


with tempfile.TemporaryDirectory() as tmp, patch.object(voice, 'RUNTIME', Path(tmp)):
    check('no database: empty journal', voice.journal() == dict(day=None, events=[]))
    day1 = RAW('2026-11-06T10:00')
    voice._journal(ev('b', '2026-11-06T09:50'), day1, said=False)
    voice._journal(ev('a', '2026-11-06T09:35'), day1, said=True)
    j = voice.journal('2026-11-06')
    check('one trading day, oldest first', [e['id'][-1] for e in j['events']] == ['a', 'b'], j)
    check('minute from 00:00 ET of the day', j['events'][0]['minute'] == 575.0, j['events'][0].get('minute'))
    check('said flags kept', [e['said'] for e in j['events']] == [True, False])

    voice._journal(ev('b', '2026-11-06T09:50'), day1, said=True)
    j = voice.journal('2026-11-06')
    check('a said record replaces the unsaid one', [(e['id'][-1], e['said']) for e in j['events']] == [('a', True), ('b', True)], j)
    voice._journal(ev('a', '2026-11-06T09:35'), day1, said=False)
    check('an unsaid record never replaces a said one', voice.journal('2026-11-06')['events'][0]['said'] is True)

    voice._journal(ev('c', '2026-11-06T09:51', said_as='NQ:2026-11-06:RDR:b'), day1, said=True)
    check('said_as: one notification', len(voice.journal('2026-11-06')['events']) == 2)

    voice._keep(ev('p', '2026-11-06T09:52', kind='pre'), day1, said=False)
    check('an unsaid «pre» is not kept', len(voice.journal('2026-11-06')['events']) == 2)
    voice._keep(ev('q', '2026-11-06T09:53', kind='pre'), day1, said=True)
    check('a said «pre» is kept', len(voice.journal('2026-11-06')['events']) == 3)

    voice._journal(ev('d', '2026-11-06T17:59'), RAW('2026-11-06T17:59'), said=True)
    voice._journal(ev('e', '2026-11-06T18:00'), RAW('2026-11-06T18:00'), said=True)
    j = voice.journal()
    check('the latest day by default; 18:00 ET starts the next trading day', j['day'] == '2026-11-07'
          and [e['id'][-1] for e in j['events']] == ['e'], j)
    check('17:59 ET stays in the day', 'NQ:2026-11-06:RDR:d' in [e['id'] for e in voice.journal('2026-11-06')['events']])
    check('the minute of an evening event is negative (before the day\'s 00:00)', j['events'][0]['minute'] == -360.0, j['events'][0].get('minute'))

real_after = REAL.stat().st_mtime_ns if REAL.exists() else None
check('the real lab/.runtime journal was not touched', real_before == real_after)
for x in bad: print(x)
print(f'voice_journal: ALL GOOD · {ok} checks' if not bad else f'voice_journal: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
