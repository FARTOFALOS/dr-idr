"""When the 23.5 voice says a green circle of script 90 (lab/circles90.py), 17.12.2026.

No market data and no TradingView: the read schedule depends only on the clock (the 3/6/9 root of HH:MM is the same for
NQ, ES and YM), and which green is said depends only on what the reads return. So both are modelled here exactly:
  A. the clock model over every minute of a New York day: for each minute T where a green can sit (root 3/6/9), how
     many seconds after T's close the reader reads it, for three cases of when the green becomes visible in
     TradingView — during T (1m pane), at the close of the 5-min candle holding T (5m pane, if TradingView only shows
     it then), and late (the pane still recalculating at +3 s);
  B. reads fed to the decision which green is new: the old rule (before 17.12) against lab/circles90.Speaker.
What this does NOT show: when TradingView actually draws the green on a live 5m pane, and how long node + CDP + speech
take. That is the live measurement (docs/VOICE-CIRCLES90.md).
Run: python -B tests/circles90_timing.py   (prints the table; asserts the rules)
"""
import sys
from pathlib import Path
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lab'))
import circles90 as c90

READ_AFTER = 3            # s after a minute close
DAY = pd.Timestamp('2026-12-16', tz='America/New_York')   # a weekday; only the clock matters


def old_should_read(closed):
    return c90._root(closed) in (3, 6, 9)


def read_time(visible, rule, retry=False):
    """First read at or after `visible` (a Timestamp) under schedule `rule`; with `retry`, a pane that was not ready at
    the scheduled read is read again every RETRY_S (new code)."""
    m = visible.floor('min')
    while True:
        at = m + pd.Timedelta(seconds=READ_AFTER)          # read after the close of minute m - 1min
        closed = m - pd.Timedelta(minutes=1)
        if at >= visible and rule(closed):
            return at
        if retry and rule(closed) and at < visible <= at + pd.Timedelta(seconds=c90.RETRY_S * c90.RETRIES):
            k = 1
            while at + pd.Timedelta(seconds=c90.RETRY_S * k) < visible: k += 1
            return at + pd.Timedelta(seconds=c90.RETRY_S * k)
        m += pd.Timedelta(minutes=1)


def model():
    rows = []
    for i in range(24 * 60):
        T = DAY + pd.Timedelta(minutes=i)
        if c90._root(T) not in (3, 6, 9):
            continue
        close = T + pd.Timedelta(minutes=1)
        m5close = T.floor('5min') + pd.Timedelta(minutes=5)
        cases = {
            '1m: виден в течение минуты T': (T + pd.Timedelta(seconds=30), close + pd.Timedelta(seconds=READ_AFTER)),
            '5m: виден на закрытии 5-минутки': (m5close + pd.Timedelta(seconds=0.5), None),
            '1m: пересчёт 90 дольше 3 с (виден в +6 с)': (close + pd.Timedelta(seconds=6), None),
        }
        for name, (vis, _) in cases.items():
            old = (read_time(vis, old_should_read) - close).total_seconds()
            new = (read_time(vis, c90.should_read, retry=True) - close).total_seconds()
            rows.append(dict(case=name, T=T.strftime('%H:%M'), old=old, new=new))
    return pd.DataFrame(rows)


df = model()
summ = df.groupby('case').agg(minutes=('T', 'size'), old_median=('old', 'median'), old_max=('old', 'max'),
                              new_median=('new', 'median'), new_max=('new', 'max'))
print('Секунды от закрытия минуты зелёного круга до чтения TradingView (затем ещё node+CDP и запуск голоса):')
print(summ.to_string())
# rules the model must show
one = df[df.case.str.startswith('1m: виден в течение')]
assert (one.old == 3).all() and (one.new == 3).all()            # 1m pane: both schedules read 3 s after the close of T
five = df[df.case.str.startswith('5m')]
assert five.old.max() >= 180 and (five.new <= 5 * 60 + 3).all()
# new: a 5m-pane green is read 3 s after the 5-min close, never later
assert ((five.new - ((pd.to_datetime(DAY.strftime('%Y-%m-%d ') + five['T']).dt.floor('5min')
                       - pd.to_datetime(DAY.strftime('%Y-%m-%d ') + five['T'])).dt.total_seconds() + 300 - 60) == 3)).all()
late = df[df.case.str.contains('пересчёт')]
assert late.old.min() >= 60 and (late.new == 7).all()           # old waits for the next 3/6/9 minute; new retries at +7 s

# per instrument: which pane of «90» each one has on BASE (docs/STACK-23-5.md §6.3: YM M5, ES ?, NQ M5 + NQ M1)
print('\nПо инструментам (панели «90» на BASE по STACK §6.3; интервал ES там не записан):')
for inst, case in (('NQ', '1m: виден в течение минуты T'), ('YM', '5m: виден на закрытии 5-минутки'),
                   ('ES', '5m: виден на закрытии 5-минутки')):
    d = df[df.case == case]
    print(f'  {inst}: {case} — сейчас медиана {d.old.median():.0f} с, макс {d.old.max():.0f} с; '
          f'после правки медиана {d.new.median():.0f} с, макс {d.new.max():.0f} с')


# ---------- B. which green is said ----------
def g(inst, price, t, pane=('w1', 0), active=True, interval='1'):
    return dict(instrument=inst, color='green', active=active, price=price, time=t, target=pane[0], pane=pane[1],
                interval=interval)


def pane(inst, p, interval):
    return dict(instrument=inst, target=p[0], pane=p[1], interval=interval)


def old_rule(reads):
    """lab/circles90.py before 17.12 (copied logic)."""
    said, prev_green, out, primed = set(), {}, [], False
    for circles in reads:
        green_now = {c['instrument']: True for c in circles if c['active']}
        news = []
        for c in circles:
            if not c['active']: continue
            key = (c['instrument'], c['color'], c['price'], c['time'])
            if key in said: continue
            said.add(key)
            if not primed: continue
            if prev_green.get(c['instrument']): continue
            news.append(c['instrument'])
        prev_green, primed = green_now, True
        out.append(news)
    return out


def new_rule(reads, skipped=None, panes=(), finals=None):
    sp = c90.Speaker()
    return [sp.feed(r, (skipped or {}).get(i, ()), panes, True if finals is None else finals[i])
            for i, r in enumerate(reads)]


M1, M5 = ('w1', 0), ('w1', 1)
t0 = int((DAY + pd.Timedelta(hours=10, minutes=2)).timestamp())
scen = {
    # a green appears, then moves to a further 3/6/9 extreme of the same setup: said once
    'новый, потом переезд': [[], [g('YM', 100, t0)], [g('YM', 99, t0 + 180)]],
    # an older locked setup's green is still opaque when a new setup's green appears
    'новый сетап при старом зелёном': [[g('NQ', 50, t0 - 3600)], [g('NQ', 50, t0 - 3600)],
                                       [g('NQ', 50, t0 - 3600), g('NQ', 70, t0)]],
    # NQ: the same green on the M1 pane and its copy on the M5 pane in one read
    'NQ: M1 и M5 в одном чтении': [[], [g('NQ', 70, t0, M1), g('NQ', 70, t0 - 120, M5, interval='5')]],
    # NQ: the M5 copy shows up a read later
    'NQ: копия M5 позже': [[], [g('NQ', 70, t0, M1)], [g('NQ', 70, t0, M1), g('NQ', 70, t0 - 120, M5, interval='5')]],
}
want_new = {'новый, потом переезд': [[], ['YM'], []],
            'новый сетап при старом зелёном': [[], [], ['NQ']],
            'NQ: M1 и M5 в одном чтении': [[], ['NQ']],
            'NQ: копия M5 позже': [[], ['NQ'], []]}
print('\nКакой зелёный объявлен (по чтениям):')
for name, reads in scen.items():
    o, n = old_rule(reads), new_rule(reads)
    print(f'  {name}: было {o} · стало {n}')
    assert n == want_new[name], (name, n)
assert old_rule(scen['новый сетап при старом зелёном'])[-1] == []          # the old rule stayed silent
assert old_rule(scen['NQ: M1 и M5 в одном чтении'])[-1] == ['NQ', 'NQ']   # the old rule said NQ twice

# 1m against 5m (operator 17.12: «на минутке уже перебили, а на 5-минутке показывался»)
NQP = [pane('NQ', M1, '1'), pane('NQ', M5, '5')]
YMP = [pane('YM', M1, '5')]
cases = {
    # NQ: the M1 pane shows nothing (its setup invalidated), the M5 pane still shows a green: not said
    'NQ: зелёный только на M5': (new_rule([[], [g('NQ', 70, t0 - 120, M5, interval='5')]], panes=NQP), [[], []]),
    # YM (only M5): a green seen mid-candle is said only at the 5-min close, once
    'YM M5: посреди свечи, потом закрытие': (new_rule([[], [g('YM', 100, t0, M1, interval='5')],
                                                       [g('YM', 100, t0, M1, interval='5')]], panes=YMP,
                                                      finals=[True, False, True]), [[], [], ['YM']]),
    # YM: shown mid-candle, gone by the close (TradingView rolled the candle back): never said
    'YM M5: посреди свечи и пропал к закрытию': (new_rule([[], [g('YM', 100, t0, M1, interval='5')], []], panes=YMP,
                                                          finals=[True, False, True]), [[], [], []]),
}
print('\n1m против 5m:')
for name, (got, want) in cases.items():
    print(f'  {name}: {got}')
    assert got == want, (name, got)

# a pane skipped on one read keeps its previous greens: a green that moved meanwhile is not taken for a new one
reads = [[], [g('YM', 100, t0)], [], [g('YM', 99, t0 + 180)]]
assert new_rule(reads, {2: [('w1', 0)]}) == [[], ['YM'], [], []]
print('\nALL GOOD')
