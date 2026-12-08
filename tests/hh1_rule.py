"""1HH (lab/hh1.py, operator 07.12.2026) on synthetic candles: the operator's cases as he described them.

Run: python tests/hh1_rule.py
"""
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'lab'))
import hh1  # noqa: E402

NY = ZoneInfo('America/New_York')
T = lambda s: datetime.fromisoformat(s).replace(tzinfo=NY).timestamp()
ok = 0


def check(name, cond):
    global ok
    if not cond: raise SystemExit('FAIL ' + name)
    ok += 1


def m(t, o, h, l, c):
    return [T(t), o, h, l, c]


# --- the M1 rule inside the third bar (short, level 100) ---
L, S = 100.0, T('2026-12-07T10:00')
# NQ-like: opens below, A candidates whose next minute fails, then A + B
rows = [m('2026-12-07T10:00', 95, 96, 94, 95.5),       # below, no reach
        m('2026-12-07T10:01', 95.5, 101, 95, 100.5),    # green, closes above
        m('2026-12-07T10:02', 100.5, 101, 98, 99),      # A (red, reached, closed below)
        m('2026-12-07T10:03', 99, 102, 98.5, 101),      # B fails (not below A's low 98)
        m('2026-12-07T10:04', 101, 108, 100.5, 106),    # swing high 108
        m('2026-12-07T10:05', 106, 107, 103, 104),
        m('2026-12-07T10:06', 104, 104.5, 99, 99.5),    # A
        m('2026-12-07T10:07', 99.5, 100, 97, 97.5)]     # B: 97.5 < 99
stage, sig, a, a0 = hh1.third_bar(rows, S, L, -1)
check('short signal', stage == 'signal' and len(sig) == 1 and sig[0]['a'] == T('2026-12-07T10:06') and sig[0]['b'] == T('2026-12-07T10:07'))
check('entry = B close', sig[0]['entry'] == 97.5)
check('stop behind the swing before A, not A', sig[0]['stop'] == 108)
# ES-like: a green minute reaching the level and closing below is not A
rows2 = [m('2026-12-07T10:07', 98, 100.5, 97, 99.5),    # green: not A
         m('2026-12-07T10:08', 99.5, 100.8, 97.5, 98),  # A
         m('2026-12-07T10:09', 98, 98.2, 96, 96.5)]     # B
stage, sig, a, a0 = hh1.third_bar(rows2, S, L, -1)
check('green touch is not A', stage == 'signal' and sig[0]['a'] == T('2026-12-07T10:08'))
# trading above the level first («заходить глубже … проторговка»), then the first body close back below
rows3 = [m('2026-12-07T10:00', 102, 105, 101, 104), m('2026-12-07T10:01', 104, 106, 103, 105),
         m('2026-12-07T10:02', 105, 105.5, 99, 99.2)]
stage, sig, a, a0 = hh1.third_bar(rows3, S, L, -1)
check('deeper trading, then A waits for B', stage == 'A' and a == T('2026-12-07T10:02') and a0 == a)
# minutes before the third bar do not count (09:58)
rows4 = [m('2026-12-07T09:58', 101, 101, 99, 99.5), m('2026-12-07T09:59', 99.5, 99.6, 98, 98.2)]
stage, sig, a, a0 = hh1.third_bar(rows4, S, L, -1)
check('before the third bar: nothing', stage == 'wait' and not sig)
# long, mirror: YM-like red touch is not A; a green one is
L2 = 50.0
rows5 = [m('2026-12-07T04:00', 52, 52.5, 49, 51.5),    # red, reached, closed above: not A for a long
         m('2026-12-07T04:01', 51.5, 54, 51.4, 53)]
stage, sig, a, a0 = hh1.third_bar(rows5, T('2026-12-07T04:00'), L2, 1)
check('red touch is not a long A', stage == 'wait' and not sig)
rows6 = [m('2026-12-07T04:00', 49, 51.5, 48.5, 51), m('2026-12-07T04:01', 51, 53, 50.8, 52.6)]
stage, sig, a, a0 = hh1.third_bar(rows6, T('2026-12-07T04:00'), L2, 1)
check('long signal', stage == 'signal' and sig[0]['entry'] == 52.6)
# reactivation: a second A / B after the first signal
stage, sig, a, a0 = hh1.third_bar(rows + [m('2026-12-07T10:08', 97.5, 101, 97, 100.5), m('2026-12-07T10:09', 100.5, 100.6, 98, 98.5),
                                      m('2026-12-07T10:10', 98.5, 98.6, 96, 96.2)], S, L, -1)
check('second signal in the same bar', stage == 'signal' and len(sig) == 2)

# --- bars of the timeframes: CME day from 18:00 ET ---
start = lambda t, mins: datetime.fromtimestamp(hh1.bar_span(hh1.bar_key(T(t), mins), mins)[0], NY).strftime('%H:%M')
check('1H', start('2026-12-07T10:14', 60) == '10:00')
check('2H from 18:00', start('2026-12-07T09:30', 120) == '08:00')
check('4H from 18:00', start('2026-12-07T13:00', 240) == '10:00')
check('7H from 18:00', start('2026-12-07T09:00', 420) == '08:00' and start('2026-12-07T00:30', 420) == '18:00')
check('D from 18:00', start('2026-12-07T09:00', 1380) == '18:00')

# --- state: two red hours, the second closes below the first one's low; minutes of the third hour ---
with tempfile.TemporaryDirectory() as d:
    hh1.LIVE = Path(d)
    m5 = []
    for i in range(12): m5.append([T('2026-12-07T08:00') + i * 300, 110 - i, 110.5 - i, 108.5 - i, 109 - i])   # 08: low 97.5
    for i in range(12): m5.append([T('2026-12-07T09:00') + i * 300, 98 - i, 98.5 - i, 96.5 - i, 97 - i])        # 09: close 86 < 97.5
    m1 = [m('2026-12-07T10:00', 90, 91, 89, 90.5), m('2026-12-07T10:01', 90.5, 99, 90, 98.8),
          m('2026-12-07T10:02', 98.8, 99.2, 97, 97.4), m('2026-12-07T10:03', 97.4, 97.5, 95, 95.5)]
    hh1.feed('NQ', m1, m5, T('2026-12-07T10:04'))
    c = hh1.state('NQ', T('2026-12-07T10:04'))['1H']
    check('state 1H short level', c['side'] == -1 and c['level'] == 97.5)
    check('state 1H signal', c['stage'] == 'signal' and c['signals'][0]['b'] == T('2026-12-07T10:03'))
    ev = hh1.events('NQ', T('2026-12-07T10:04'))
    check('voice at the first A', [e['kind'] for e in ev] == ['hh1a', 'hh1'] and ev[0]['say'] == 'one H H, 1 hour, N Q, red, start looking.'
          and ev[0]['closed_at'] == T('2026-12-07T10:03'))
    tv = hh1.tv_lines('NQ', T('2026-12-07T10:04:20'))
    check('TradingView line from the first bar to now + 15 min', [(x['tf'], x['level'], x['start'], x['end']) for x in tv]
          == [('1H', 97.5, int(T('2026-12-07T08:00')), int(T('2026-12-07T10:19')))])
    check('no line after the third bar', hh1.tv_lines('NQ', T('2026-12-07T11:00:30')) == [])
    check('the next hour is not 1HH any more', hh1.state('NQ', T('2026-12-07T11:00:30'))['1H']['stage'] != 'signal')
print('hh1_rule: %d checks ok' % ok)
