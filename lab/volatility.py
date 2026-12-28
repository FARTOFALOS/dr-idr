"""Volatility — the operator's button of 23.12.2026: «кнопочка простая, я её включаю … мне нужно подойти на рынок».

He presses Volatility and may walk away. The server watches the closed minutes and calls right after the close of the minute on
which the market has made a strong move. Until 24.12 one call switched the button off; now it calls on every next move until he
switches it off himself («пока я ее вручную не отключу, то есть она всегда работает и говорит каждый следующий»): neither the
close of the market nor a silent source nor a restart switches it off.

The rule. 23.12, evening: «звук срабатывает … не в сильно адекватных ситуациях, а в моменты, когда была волатильность, он молчал».
24.12: «в 6.00 было супер движение … создай какой-то иной вид алгоритма подсчета, потому что мы пропускаем движение». The rule of
23.12 measured every move by the last five days only: on the quiet morning before Christmas the minutes were half as wide, and it
was deaf from 00:24 to 06:11. Now a move calls for either of two reasons:
  move    the height of the last n closed minutes, n = 1..SPAN, all of them after the press (the gap from the previous
          close counts): one very long candle, two or three wide ones, or a run of up to ten minutes. Direction does not count;
  u       the ordinary minute before that move: the median range of the BACK minutes that stand right before it, not above
          CEIL of the market's ordinary minute of the last DAYS sessions (a loud hour does not make the button deaf);
  record  (24.12) the market against itself: the move is higher than every move of the same n minutes over the RECORD minutes
          before it, and at least SHORT ordinary minutes, LONG * sqrt(n) of them when it took longer. No other day is asked;
  big     (23.12) the move is as many ordinary minutes, u being held above FLOOR of the ordinary minute of the last days:
          big for these days, it calls even when the last RECORD minutes saw a bigger one;
  strong  the move is at least STRONG ordinary minutes of the last days: after such a move the market usually stays alive.
His own rectangle only cuts the measure on the left: the minutes before its edge (the jerk before the range) do not count in u.
An FVG on the call is only named by the voice: as a condition it made the calls worse in every form tried.
While it is silent, the word beside the button says how near the last hour came to a call (operator 28.12: «давай подписью кнопки»), and
the journal also keeps what a button with LOW of the height would have called. Neither changes when it calls; lab/volatility_journal.py counts.
What was measured and what was not: docs/VOLATILITY.md; the study itself: FARTOFALOS/volatility-indicator, research/2026-12-23-reaudit and 2026-12-24-record.
Only NQ is watched (operator 24.12: «чтобы … только просто он работал на» NQ, «не надо мне» YM): the button in the window of any
instrument is the same button. It says the call once, after a chime (his words of the same day).

Rules not to break (audit of 23.12, section 5): only closed minutes; every minute after the press is read again on every poll
(a late or a corrected minute is not lost); a missing minute is never glued; the state is on disk, so a restart goes on
and says what it missed; the voice does not wait in the queue of lab/dr_voice.py and has no 180-second filter; silence of
the source is said aloud. Market data stays in lab/.runtime (never committed).

live.py calls start() once and observe(inst, data) on every poll; server.py: GET / POST /api/volatility.
"""
import json
import os
import queue
import math
import struct
import subprocess
import threading
import time
from bisect import bisect_right
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
HOME = ROOT / '.runtime' / 'volatility'          # state.json, log.jsonl
NY = ZoneInfo('America/New_York')
INST, TICK = 'NQ', .25

SHORT, LONG = 3.6, 1.8   # a move that calls, in ordinary minutes: 3.6 for 1-4 minutes, 1.8 * sqrt(n) for longer ones
SPAN = 10                # minutes: the longest move looked at
BACK = 30                # minutes right before the move whose median is the ordinary minute
FLOOR, CEIL = .9, 1.5    # shares of the ordinary minute of the last days: «big» is measured from FLOOR up, no measure is above CEIL
PAUSE = 5                # minutes after a call that belong to the same move: the next one is measured after them (without the pause a third of the calls repeat a move)
RECORD = 45              # minutes before the move that must not hold a bigger one of the same length
DAYS, WORK = 5, (4, 16)  # sessions behind (three at least), hours of New York (11:00-23:00 Kyiv: the hours he works)
M5 = 2.35                # an ordinary five-minute candle in ordinary minutes (2015-2018: NQ 2.38, YM 2.40, ES 2.17)
STRONG = 5.              # ordinary minutes of the last days: from here the voice says «strong»
LOW = .9                 # for the journal only: the share of the height that calls from which a second, silent button is written down
MIN_N = 10               # fewer closed minutes in the measure or in the rectangle: no reading
TOUCH = 15 * 60          # the rectangle ended up to 15 min ago: it is taken «to now»; older: draw it again
STALE = 150              # seconds after the end of the last closed minute without a new one: «no candles»
DEAD = 20 * 60           # no candles for so long: the laptop may sleep; a server that was off for so long does not call on what it missed
REREAD = 3600            # seconds back that every poll reads again; later than DEAD nothing comes, and the button may wait for days
KEEP = 30 * 3600         # minutes kept in memory

SILENT = 'Минутные свечи не идут: биржа закрыта или TradingView не отвечает'

_lock = threading.RLock()
_m1 = {}           # instrument -> {minute open, unix s: [o, h, l, c]}, closed minutes only
_days = {}         # (instrument, session) -> (the ordinary minute of the DAYS sessions before it, when it was read, read from the store)
_w = None          # the watch (dict) or None: it survives switching off, so the page can show the last call
_draw = 0.         # when the circle V asked for the rectangle (cmd 'draw'): an open page of 23.5 takes it in hand
_say = queue.Queue()
_threads = []
_now = time.time   # replaced by the test


# ---------- the rule ----------
def _median(v):
    v = sorted(v); n = len(v)
    return (v[n // 2] + v[(n - 1) // 2]) / 2


@lru_cache(maxsize=512)
def _session(hour):
    """The CME day of an hour (unix s // 3600): 18:00 New York opens the next one."""
    return (datetime.fromtimestamp(hour * 3600, NY) + timedelta(hours=6)).date()


def ordinary(m5, session):
    """The ordinary minute of the last DAYS sessions before `session`: the median five-minute range of the working hours, in
    minutes. 0 = fewer than three such sessions in the store. The server keeps M5 for 8 days and M1 for 30 hours, hence M5."""
    by = {}
    for t, v in m5.items():
        d = datetime.fromtimestamp(t, NY)
        if WORK[0] <= d.hour < WORK[1] and d.date() < session:
            p = m5.get(t - 300)
            by.setdefault(d.date(), []).append(max(v[1], p[3]) - min(v[2], p[3]) if p else v[1] - v[2])
    full = sorted(k for k in by if len(by[k]) >= 60)[-DAYS:]
    return _median([x for d in full for x in by[d]]) / M5 if len(full) >= 3 else 0.


def scan(m1, after, day, left=None, tick=.25, level=1.):
    """(call, now, peak). m1 {minute open: [o, h, l, c]}, closed minutes; after: the last minute before the press;
    day(t): the ordinary minute of the last days for minute t, 0 = unknown; left: the left edge of his rectangle; level: the share
    of the height that is enough (1: the button; LOW: the journal's silent one).
    call  the first minute after the press that ends a move big enough, by the fewest minutes that suffice, or None;
    now   the ordinary minute now (u), the heights that would call from here in 1, 3 and SPAN minutes (need), how near the last minute was (k = 1 calls);
    peak  the nearest miss of the wait: the journal keeps it, so that a silence can be judged afterwards."""
    ts = sorted(t for t in m1 if left is None or t >= left)
    first = bisect_right(ts, after); back = max(0, first - max(BACK, RECORD + SPAN)); top, bot, size = {}, {}, []
    for i in range(back, len(ts)):
        o, h, l, c = m1[ts[i]]; p = m1.get(ts[i] - 60)          # over a missing minute there is no gap to add
        top[i], bot[i] = (max(h, p[3]), min(l, p[3])) if p else (h, l)
        size.append(max(top[i] - bot[i], tick))
    base, tall = {}, {}

    def unit(j, t):
        """The ordinary minute before minute number j: as it is, and held above FLOOR of the last days."""
        if j not in base: v = size[max(0, j - BACK - back):j - back]; base[j] = _median(v) if len(v) >= MIN_N else 0.
        v, x = base[j], day(t)
        return (min(v, CEIL * x), min(max(v, FLOOR * x), CEIL * x)) if v and x else (v, v)

    def height(i, n):
        """The height of the n minutes that end with minute number i; 0 over a hole."""
        if i not in tall:
            hi, lo, out = float('-inf'), float('inf'), []
            for m in range(SPAN):
                if i - m < back or ts[i - m] != ts[i] - 60 * m: break
                hi, lo = max(hi, top[i - m]), min(lo, bot[i - m]); out.append(hi - lo)
            tall[i] = out
        return tall[i][n - 1] if n <= len(tall[i]) else 0.

    def before(j, n):
        """The highest move of n minutes that ended in the RECORD minutes before minute number j; None: too few minutes to say."""
        a = max(back, j - RECORD)
        return max(height(i, n) for i in range(a, j)) if j - a >= MIN_N else None

    def bar(j, n, t):
        """The height that calls, and the record it has to beat."""
        (u, v), x = unit(j, t), max(SHORT, LONG * n ** .5); b = before(j, n)
        return min(v * x, max(u * x, b + tick)) if b is not None else v * x, b

    peak = last = None
    for i in range(first, len(ts)):
        t = ts[i]; last = None
        for n in range(1, SPAN + 1):
            j = i - n + 1
            if j < first or ts[j] != t - 60 * (n - 1): break     # only minutes after the press, never over a hole
            u = unit(j, t)[0]
            if not u: continue
            h = height(i, n); low = u * max(SHORT, LONG * n ** .5)  # the cheap half of the rule first: a poll reads the whole wait again
            if last and h < low * last['k']: continue
            need, b = bar(j, n, t); k = h / need; x = dict(t=t, n=n, size=h, u=u, k=k)
            if k >= level: return dict(x, day=day(t), record=b is not None and h > b, strong=bool(day(t)) and h >= STRONG * day(t), **side(m1, t, n)), x, peak
            if last is None or k > last['k']: last = x
        if last and (peak is None or last['k'] > peak['k']): peak = last
    u = unit(len(ts), ts[-1])[0] if ts else 0.
    return None, (dict(t=ts[-1], u=u, need=[bar(len(ts), n, ts[-1])[0] for n in (1, 3, SPAN)], k=last['k'] if last else 0.) if u else None), peak


def side(m1, t, n):
    """Which way the n minutes that end with minute t went, and the FVG of that way in them (operator 28.12: «куда? В long или в short?»).
    dir   1 long, -1 short, 0 there and back: from the close before the move to its last close, at least a third of its height;
    gaps  how many minutes of the move completed an FVG of its direction. Two in a row are two: each has its own three candles."""
    a = t - 60 * (n - 1); rows = [m1[a + 60 * k] for k in range(n)]; p = m1.get(a - 60); start = p[3] if p else rows[0][0]
    hi, lo = max([r[1] for r in rows] + [start]), min([r[2] for r in rows] + [start]); net = rows[-1][3] - start
    d = 0 if 3 * abs(net) < hi - lo or not net else 1 if net > 0 else -1
    return dict(dir=d, gaps=gaps(m1, a, t, d))


def gaps(m1, a, b, d):
    """How many minutes a..b completed an FVG of direction d."""
    return sum(1 for x in range(int(a), int(b) + 60, 60) if fvg(m1, x) == d) if d else 0


def fvg(m1, t):
    """The fair value gap of ICT on the close of minute t, the third candle: 1 BISI (buyside imbalance, sellside inefficiency: its low
    is above the high of the first one), -1 SIBI (its high is below the low of the first one), 0 none. As in RIZ v9.7, the body of the
    middle candle has traded in the gap: a jump of price between two candles alone is not one."""
    x, y, z = m1.get(t - 120), m1.get(t - 60), m1.get(t)
    if not (x and y and z): return 0
    top, bot = max(y[0], y[3]), min(y[0], y[3])
    if z[2] > x[1] and top > x[1] and bot < z[2]: return 1
    if z[1] < x[2] and bot < x[2] and top > z[1]: return -1
    return 0


def edges(ta, tb):
    """The drawn edges (absolute New York wall minutes of the page, fractions, any order) -> the first and the last M1
    open, unix s. An M5 is inside when its middle is inside, with a minute to spare: the drawing does not stick to candles."""
    ta, tb = min(ta, tb), max(ta, tb)
    first = 5 * -int(-(ta - 3.5) // 5)
    last = 5 * int((tb - 1.5) // 5) + 4
    unix = lambda m: int((datetime(1970, 1, 1) + timedelta(minutes=m)).replace(tzinfo=NY).timestamp())
    return unix(first), unix(last)


def market_open(now):
    """CME index futures: Sunday 18:00 – Friday 17:00 New York, a break 17:00–18:00. Short days are seen by the silence."""
    d = datetime.fromtimestamp(now, NY); wd, h = d.weekday(), d.hour
    if h == 17 or wd == 5: return False
    if wd == 4 and h >= 17: return False
    if wd == 6 and h < 18: return False
    return True


# ---------- words ----------
def _f(v):
    s = f'{int(v + .5)}' if v >= 9.95 else f'{int(v * 10 + .5) / 10:.1f}'
    return (s[:-2] if s.endswith('.0') else s).replace('.', ',')


def _clock(t):
    return datetime.fromtimestamp(t, NY).strftime('%H:%M')          # the clock of the chart


def _words(r):
    a, b, c = map(_f, r['need'])
    return f"Позову, когда ход станет самым большим за {RECORD} минут: сейчас это около {a} п. за минуту, {b} п. за 3 или {c} п. за {SPAN}. Обычная минутка {_f(r['u'])} п."


WAY = {1: 'long', -1: 'short', 0: 'both ways'}
KIND = {1: 'BISI', -1: 'SIBI'}
SAID = {1: 'Bissy', -1: 'Sibby'}                                     # as ICT says them; written in capitals the Windows voice spells SIBI by letters
COUNT = {1: '', 2: 'two ', 3: 'three ', 4: 'four '}


def _phrase(call, late):
    d, n = call.get('dir'), call.get('gaps')                         # a call saved before 28.12 has neither
    way = f', {WAY[d]}' if d is not None else ''
    if late:
        at = datetime.fromtimestamp(call['t'] + 60, NY)
        return f'Volatility was at {at.hour} {at.minute:02d}{way}'
    return 'Volatility' + way + (', strong' if call['strong'] else '') + (f', {COUNT.get(n, "many ")}{SAID[d]}' if n else '')


def _near(p):
    """The nearest miss of the last hour, for the word beside the button. Its minute is called as the chart calls it, by its opening."""
    at, pct = _clock(p['t']), min(99, int(100 * p['k'] + .5)); q = lambda v: f'{v:g}'.replace('.', ',')
    need = math.ceil(p['size'] / p['k'] / TICK - 1e-6) * TICK
    return dict(t=p['t'], k=p['k'], text=f'{at}, {pct} %', say=f"За последний час молчания ближе всего было в {at}: {q(p['size'])} п. за {p['n']} мин из нужных {q(need)} ({pct} %).")


def _text(c):
    d, n = c.get('dir'), c.get('gaps')
    return ' · '.join([_clock(c['t'] + 60)] + ([{1: 'long', -1: 'short', 0: 'туда-обратно'}[d]] if d is not None else [])
                      + ['сильно' if c['strong'] else f'крупнейший за {RECORD} мин' if c.get('record') else 'ход', f"{_f(c['size'])} п. за {c['n']} мин"]
                      + ([KIND[d] + (f' ×{n}' if n > 1 else '')] if n else []))


# ---------- state ----------
def _write(path, text):
    HOME.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f'.{os.getpid()}.tmp')
    tmp.write_text(text, encoding='utf-8')
    for i in range(20):                       # Windows: the file may be open in another program for a moment
        try: os.replace(tmp, path); return
        except OSError: time.sleep(.05)


def _save():
    try: _write(HOME / 'state.json', json.dumps(_w, ensure_ascii=False))
    except OSError: pass


def _log(kind, **kw):
    """The journal of presses and calls: the measure, the call, the nearest miss of a wait, what LOW of the height would have called.
    Read by lab/volatility_journal.py."""
    try:
        HOME.mkdir(parents=True, exist_ok=True)
        with open(HOME / 'log.jsonl', 'a', encoding='utf-8') as f:
            f.write(json.dumps(dict(at=datetime.fromtimestamp(_now(), timezone.utc).isoformat(timespec='seconds'), kind=kind, **kw), ensure_ascii=False) + '\n')
    except OSError: pass


def _short(x):
    """A reading for the journal."""
    return {k: round(v, 3) if isinstance(v, float) else v for k, v in x.items()} if x else None


def _minutes(inst):
    """What is known of the instrument's closed minutes: this module's polls over the 30-hour store of lab/hh1.py."""
    have = _m1.setdefault(inst, {})
    try:
        import hh1
        old = hh1._load(inst)[0]
    except Exception: old = {}
    edge = _now()
    for t, v in old.items():
        if t + 60 <= edge: have.setdefault(int(t), [float(x) for x in v[:4]])
    return have


def _day(inst, t):
    """The ordinary minute of the sessions before the one of minute t, read once a session. While the store has none (it was
    being written, or the laptop was off for a week): the working-hour minutes known of the last 30 hours, and another try in a
    minute. Without this number a dead market would call on nothing."""
    key = inst, _session(int(t) // 3600); v, at, sure = _days.get(key, (0., 0., False))
    if sure or _now() - at < 60: return v
    try:
        import hh1
        v = ordinary(hh1._load(inst)[1], key[1])
    except Exception: v = 0.
    sure = v > 0
    if not sure:
        near = [r[1] - r[2] for x, r in _m1.get(inst, {}).items() if WORK[0] <= datetime.fromtimestamp(x, NY).hour < WORK[1]]
        v = _median(near) if len(near) >= 120 else 0.
    _days[key] = v, _now(), sure
    return v


def _closed(now, last):
    """The last minute that was over at the press. It may still be on its way: a candle he pressed after must not spend the call."""
    return max(last, int(now // 60) * 60 - 60)


def _scan(w, after, level=1.):
    return scan(_m1.get(INST, {}), after, lambda t: _day(INST, t), w.get('a'), TICK, level)


def _deaf(now, since):
    """The laptop slept or the server was off for long: what comes back is history, not a call. For the journal's silent wait too;
    since: when it began, None: it still lasts."""
    for w in (_w, _w['low']): w['after'] = max(w['after'], _closed(now, 0))
    if since: _log('deaf', instrument=_w['instrument'], since=round(since))


def _off(why, kind='off'):
    global _w
    if _w and _w.get('on'):
        _w.update(on=False, off_at=_now(), why=why)
        _log(kind, instrument=_w['instrument'], why=why, waited=round((_now() - _w['pressed_at']) / 60), peak=_short(_w.get('peak')))
        _save()


# ---------- what the page asks ----------
def press(req):
    """{cmd: 'on', ta, tb, box} | {cmd: 'auto'} | {cmd: 'draw'} | {cmd: 'off'} -> state(), with `refused` when it cannot start."""
    global _w, _draw
    cmd = req.get('cmd')
    with _lock:
        if cmd == 'draw': _draw = _now(); return state()
        if cmd == 'off': _off('выключил сам'); return state()
        if not _threads: return dict(state(), refused='Сервер запущен без живых свечей: Volatility не сработает')
        now = _now()
        if cmd not in ('on', 'auto'): raise ValueError('cmd: on, auto, draw, off')
        inst = INST                                            # whatever window the press came from
        ta, tb = (float(req['ta']), float(req['tb'])) if cmd == 'on' else (None, None)
        if not market_open(now): return dict(state(), refused='Рынок закрыт')
        m = _minutes(inst)
        # right after 18:00 there is no closed minute yet: the automatic measure waits for it, a rectangle has nothing to hold
        if (not m or now - max(m) - 60 > STALE) and (cmd == 'on' or market_open(now - STALE - 60)): return dict(state(), refused=SILENT)
        last = max(m, default=0); a = b = None; box = ''; moved = False
        if cmd == 'on':
            box = str(req.get('box') or '')[:64]
            moved = bool(_w and _w.get('on') and box and _w.get('box') == box)   # he moved the same rectangle
            a, b = edges(ta, tb)
            if last - b > TOUCH and not moved: return dict(state(), refused='Рейндж уже старый: обведи последние свечи')
            b = min(b, last) if moved else last                    # «to now»
            n = sum(1 for t in m if a <= t <= b)
            if n < MIN_N: return dict(state(), refused='Мало свечей: обведи хотя бы три пятиминутки')
            if n < .6 * ((b - a) / 60 + 1): return dict(state(), refused='За это время нет минутных свечей: обведи рейндж поновее')
        _w = dict(id=f'{inst}-{int(now)}', on=True, instrument=inst, box=box, ta=min(ta, tb) if a else None, tb=max(ta, tb) if a else None, a=a, b=b,
                  after=_closed(now, last), auto=a is None, pressed_at=now, call=None, why=None, stale=False, low=dict(k=LOW, after=_closed(now, last), a=a))
        _w['warn'] = bool(last) and _scan(_w, last - 300)[0] is not None    # a move of the last five minutes: he sees it himself, the call waits for the next
        _check()
        _log('auto' if a is None else 'move' if moved else 'on', instrument=inst, a=a, u=round(_w['now']['u'], 3) if _w.get('now') else None, day=round(_day(inst, last), 3), warn=_w['warn'], low=LOW)
        _save()
        return state()


def state():
    """What the page shows; times are unix seconds, words are ready."""
    with _lock:
        out = dict(ok=bool(_threads), on=False, draw=_draw)
        if not _w: return out
        w, r = _w, _w.get('now')
        out.update({k: w.get(k) for k in ('id', 'on', 'instrument', 'box', 'ta', 'tb', 'why', 'stale', 'warn', 'pressed_at', 'auto')})
        out['say'] = _words(r) if r and r.get('need') else 'Минуток пока мало: жду, пока их наберётся.'
        if w.get('a'): out['say'] = f"Ваш рейндж с {_clock(w['a'])}. " + out['say']
        if r: out.update(u=r['u'], k=r['k'], last=r['t'])
        p = w.get('near')
        if w['on'] and p and _now() - p['t'] < REREAD + 120: out['near'] = _near(p)     # older: the candles stand still, that hour is over
        c = w.get('call')
        if c and 'size' in c:
            out['call'] = dict({k: c.get(k) for k in ('t', 'at', 'n', 'size', 'k', 'strong', 'record', 'dir', 'gaps', 'gap_at', 'late')}, text=_text(c))
        return out


# ---------- the watch ----------
def observe(inst, raw):
    """live.py, on every successful poll of the instrument (every 5 s, and 0.6 and 1.6 s after a minute's close)."""
    if inst != INST: return
    now = _now()
    with _lock:
        have = _m1.setdefault(inst, {}); last = max(have, default=0)
        new = [b for b in raw.get('minute_bars') or [] if b[0] + 60 <= now]
        if last and now - last - 60 > DEAD and _w and _w.get('on'): _deaf(now, last + 60 if any(b[0] > last for b in new) else None)
        for b in new: have[int(b[0])] = [float(x) for x in b[1:5]]                  # a corrected minute replaces the first reading
        if len(have) > KEEP // 60 + 200:
            for t in [t for t in have if t < now - KEEP]: del have[t]
        if _w and _w.get('on'): _check(); _quiet()                                   # the call first: the journal must not stand in its way


def _check():
    """Every minute after the press or the last call (of the last hour) is read again: a minute that came late or was corrected still calls."""
    call, reading, peak = _scan(_w, max(_w['after'], _now() - REREAD))
    _more()
    if peak and (not _w.get('peak') or peak['k'] > _w['peak']['k']): _w['peak'] = peak
    _w['near'] = peak
    if reading: _w['now'] = reading
    if not call: return
    now = _now(); old = lambda c: now - c['t'] - 60 > 180                            # found after a restart or a hole
    while old(call):                                                                 # several moves passed meanwhile: the last one is said, so a move of now is never lost behind them
        later = _scan(_w, call['t'] + 60 * PAUSE)[0]
        if not later: break
        call = later
    late = old(call)
    _log('call', instrument=_w['instrument'], **_short(call), late=late, delay=round(now - call['t'] - 60, 1), waited=round((call['t'] - _w['after']) / 60))
    _w.update(call=dict(call, at=now, late=late), after=call['t'] + 60 * PAUSE, peak=None, near=None, a=None, b=None, ta=None, tb=None, box='', auto=True)     # his rectangle was for this move
    _save()
    _say.put((_w['instrument'], _phrase(call, late), _w['id']))
    _notify(call)


def _quiet():
    """For the journal only (operator 28.12: «вестись какие-то логи по такого рода срабатывания, чтобы мы потом не на мой глаз, а чисто
    инструментально … могли посмотреть в итоге статистику»): a second button on the same presses that calls at LOW of the height and keeps its
    own pause after its own calls. Its calls are written down as `call90` and nowhere said or shown."""
    w = _w['low']; call = _scan(w, max(w['after'], _now() - REREAD), LOW)[0]
    if not call: return
    w.update(after=call['t'] + 60 * PAUSE, a=None); _save()
    _log(f'call{100 * LOW:.0f}', instrument=_w['instrument'], **_short(call), late=_now() - call['t'] - 60 > 180)


def _more():
    """The minutes after a call that belong to the same move may complete its first or its second FVG (operator 28.12: «если в одном
    этом движении … формируется потом 2 FVG … добавь озвучку»): each is said once, on the close of its third candle. Then silence."""
    c = _w.get('call')
    if not c or not c.get('dir') or c['late'] or c['gaps'] >= 2: return
    m = _m1.get(INST, {}); end = c['t'] + 60 * PAUSE; last = max((t for t in m if t <= end), default=0)
    if last <= c['t']: return
    n = gaps(m, c['t'] - 60 * (c['n'] - 1), last, c['dir'])
    if n <= c['gaps']: return
    now, kind, had = _now(), SAID[c['dir']], c['gaps']
    if now - last - 60 > 180: return                                 # after a hole: that is history
    c.update(gaps=n, gap_at=now); _save(); _log('fvg', instrument=_w['instrument'], t=last, call=c['t'], dir=c['dir'], gaps=n)
    _say.put((_w['instrument'], f'second {kind}' if had else (COUNT.get(n, 'many ') + kind), None))
    _notify(c)


def _notify(call):
    """The day's feed of 23.5 repeats everything the voice says (operator 03.12): the call is there too."""
    try:
        import dr_voice
        dr_voice._journal(dict(id=f"{_w['instrument']}:volatility:{call['t']}", instrument=_w['instrument'], session='', kind='volatility',
                               text='Volatility · ' + state()['call']['text'].split(' · ', 1)[1], closed_at=call['t'] + 60),
                          dict(fetched_at=datetime.fromtimestamp(_now(), timezone.utc).isoformat()), True)
    except Exception: pass


def tick():
    """Once a second: silence of the source, the end of trading, the laptop kept awake while the button waits."""
    with _lock:
        if not _w or not _w.get('on'): return False
        now, inst = _now(), _w['instrument']
        m = _m1.get(inst) or {}
        if now - _w.get('alive', 0) >= 60: _w['alive'] = now; _save()                # load() sees how long the server was off
        if not market_open(now): _w['woke_at'] = now; return False                   # goes on by itself with the first candles
        quiet = now - max(max(m, default=0) + 60, _w['pressed_at'], _w.get('woke_at', 0))
        if quiet > STALE and not _w['stale']:
            _w['stale'] = True; _save(); _log('stale', instrument=inst); _say.put((inst, 'Volatility, no candles', None))
        elif _w['stale'] and now - max(m, default=0) - 60 <= STALE:
            _w['stale'] = False; _save(); _log('fresh', instrument=inst); _say.put((inst, 'Volatility, candles are back', None))
        return quiet <= DEAD


# ---------- threads ----------
def _awake(on):
    """Asks Windows not to fall asleep while the button waits (this process only, no setting is changed). It does not
    help when the lid is closed."""
    try:
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000000 | (0x00000001 if on else 0))
    except Exception: pass


def _watch_loop():
    was = False
    while True:
        try: on = tick()
        except Exception as exc:
            on = was
            try: _write(HOME / 'error.txt', str(exc))
            except OSError: pass
        if on != was: _awake(on); was = on
        time.sleep(1)


@lru_cache(maxsize=1)
def chime(rate=44100):
    """The sound before the voice, a wav: four soft bells going up a major chord (operator 24.12: «сделай его каким-то более
    радостным … он какой-то сильно электронный»)."""
    out = [0.] * int(1.7 * rate)
    for start, f, loud in ((0, 523.25, .8), (.11, 659.26, .85), (.22, 783.99, .9), (.35, 1046.5, 1.)):       # C E G C
        for part, share, fade in ((1, 1, .42), (2, .28, .24), (3.01, .10, .12), (.5, .22, .5)):              # a struck bar: the high parts die first
            w, a = 2 * math.pi * f * part / rate, int(start * rate)
            for i in range(len(out) - a):
                t = i / rate; out[a + i] += loud * share * min(1., t / .006) * math.exp(-t / fade) * math.sin(w * i)
    for i in range(int(.15 * rate)): out[-1 - i] *= i / (.15 * rate)
    top = max(map(abs, out)); data = struct.pack(f'<{len(out)}h', *(int(32767 * .85 * x / top) for x in out))
    return struct.pack('<4sI8sIHHIIHH4sI', b'RIFF', 36 + len(data), b'WAVEfmt ', 16, 1, 1, rate, 2 * rate, 2, 16, b'data', len(data)) + data


def _beep():
    try:
        import winsound
        winsound.PlaySound(chime(), winsound.SND_MEMORY)
    except Exception: pass


def _heard(id):
    """The call was said aloud at least once: a restart does not repeat it."""
    with _lock:
        if _w and _w.get('id') == id and _w.get('call'): _w['call']['said'] = True; _save()


def _say_loop():
    """Its own voice, apart from the queue of dr_voice: a call never waits for another phrase. Everything is said once."""
    host = None; chime()                                                             # ready before the first call
    while True:
        inst, phrase, call = _say.get()
        try:
            import dr_voice
            args = ['-Instrument', inst, '-Say', phrase, '-Raw']
            _beep()
            try:
                host = host or dr_voice._Host()
                host.say(args)
            except Exception:
                host = None
                subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', str(ROOT / 'dr_speak.ps1'), *args],
                               capture_output=True, timeout=30, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            if call: _heard(call)
        except Exception as exc:
            _log('voice_error', error=str(exc)[:300])
        _say.task_done()


def load():
    """After a restart the button goes on from where it was: the minutes missed meanwhile are read on the first poll, unless the
    server was off for longer than DEAD."""
    global _w
    with _lock:
        try: _w = json.loads((HOME / 'state.json').read_text(encoding='utf-8'))
        except (OSError, ValueError): _w = None
        if _w and 'id' not in _w: _w = _w.get(INST)                   # an hour of 24.12 kept a watch for every instrument
        if _w and _w.get('instrument') != INST: _w = None
        if _w and _w.get('auto'): _w.update(a=None, b=None)          # a wait begun under the first rule carried an automatic range
        if _w and _w.get('on') and _w.get('low', {}).get('k') != LOW:   # a wait begun before 28.12 or with another LOW: from here on the journal keeps both
            _w['low'] = dict(k=LOW, after=_closed(_now(), 0), a=_w.get('a')); _log('low', instrument=_w['instrument'], low=LOW)
        if _w and _w.get('on') and _now() - max(_w.get('alive', 0), _w['pressed_at']) > DEAD: _deaf(_now(), max(_w.get('alive', 0), _w['pressed_at']))   # the night, a closed laptop: those moves are history
        if _w and _w.get('on'):
            _w['woke_at'] = _now()
            _minutes(_w['instrument'])
        c = _w and _w.get('call')
        if c and 'size' in c and not c.get('said') and _now() - c['at'] < 300:       # the server went down between the call and the voice
            _say.put((_w['instrument'], _phrase(c, True), _w['id']))


def start():
    if _threads: return
    load()
    for f in (_watch_loop, _say_loop):
        t = threading.Thread(target=f, name='volatility' + f.__name__, daemon=True); t.start(); _threads.append(t)
