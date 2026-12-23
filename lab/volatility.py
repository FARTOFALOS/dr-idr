"""Volatility — the operator's button of 23.12.2026: «кнопочка простая, я её включаю … мне нужно подойти на рынок».

He sees himself that the market has settled into a range after a move, presses Volatility, draws the range with the
rectangle on M5 and walks away. The server watches the closed minutes and calls once, right after the close of the minute
on which volatility began relative to THAT range; then the button switches itself off (his decision, 23.12 00:54).

The rule (FARTOFALOS/volatility-indicator, research/2026-12-23-range-watch: three studies, an audit, runs 01-52):
  R    the range of a minute with the gap from the previous close: max(h, c[-1]) - min(l, c[-1]), at least a tick;
  u    the ordinary minute of the range: the median R from the rectangle's left edge to «three minutes ago» — the
       rectangle grows to the right by itself while the button waits;
  call the first closed minute after the press on which the last three minutes together made at least TOTAL ordinary
       minutes: one very strong candle, or two wide ones, or three. Direction, points and the rectangle's height do not count.
An FVG on the call is only named by the voice: as a condition it made the calls worse in every form tried.

Rules not to break (audit, section 5): only closed minutes; every minute after the press is read again on every poll
(a late or a corrected minute is not lost); a missing minute is never glued; the state is on disk, so a restart goes on
and says what it missed; the voice does not wait in the queue of lab/dr_voice.py and has no 180-second filter; silence of
the source is said aloud. Market data stays in lab/.runtime (never committed).

Without a rectangle (operator 23.12: «нажимаю, и она становится зелёной … автоматика просчитывает range сама») the range is
taken by lab/auto_range.py: the last 15 minutes; after a jerk it first waits for 5 calm minutes, still switched on.

live.py calls start() once and observe(inst, data) on every poll; server.py: GET / POST /api/volatility.
"""
import json
import os
import queue
import subprocess
import threading
import time
from bisect import insort
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

import auto_range

ROOT = Path(__file__).resolve().parent
HOME = ROOT / '.runtime' / 'volatility'          # state.json, log.jsonl
NY = ZoneInfo('America/New_York')
INSTRUMENTS = ('NQ', 'ES', 'YM')                 # the rule was measured on NQ only

TOTAL = 6.0        # three last minutes together, in ordinary minutes of the range (6.5 calls less often, 5.5 more often)
STRONG = 8.0       # from here the voice says «strong»
LAG = 3            # the ordinary minute never includes the last three minutes: they are what is being judged
MIN_N = 10         # fewer closed minutes in the rectangle: refuse
TOUCH = 15 * 60    # the rectangle ended up to 15 min ago: it is taken «to now»; older: draw it again
STALE = 150        # seconds after the end of the last closed minute without a new one: «no candles»
DEAD = 20 * 60     # no candles for so long: the button switches off (a short trading day, a closed TradingView)
AGAIN = 60 * 60    # «пусто, жду дальше» is offered for an hour after the call
KEEP = 30 * 3600   # minutes kept in memory

_lock = threading.RLock()
_m1 = {}           # instrument -> {minute open, unix s: [o, h, l, c]}, closed minutes only
_poll = {}         # instrument -> time of the last successful poll
_w = None          # the watch (dict) or None: it survives switching off, so the page can show the last call
_draw = 0.         # when the circle V asked for the rectangle (cmd 'draw'): an open page of 23.5 takes it in hand
_say = queue.Queue()
_threads = []
_now = time.time   # replaced by the test


# ---------- the rule ----------
def ranges(m1, a, b):
    """[(minute, R)] of the closed minutes a..b; a missing minute breaks the chain (its neighbour has no gap to add)."""
    out = []
    for t in sorted(k for k in m1 if a <= k <= b):
        o, h, l, c = m1[t]
        p = m1.get(t - 60)
        out.append((t, max((max(h, p[3]) - min(l, p[3])) if p else h - l, .25)))
    return out


def scan(m1, a, b, after, total=TOTAL):
    """(call, now): the first minute later than `after` on which the last three minutes gave `total` ordinary minutes, or
    None; and the reading of the last closed minute. a, b — the first and the last minute of the rectangle."""
    rs = ranges(m1, a, max(m1) if m1 else a)
    r = dict(rs)
    kb = sum(1 for t, _ in rs if t <= b)          # the minutes of the rectangle itself are always in the measure
    if kb < MIN_N: return None, None
    seen, take, call, last = [], 0, None, None
    for i, (t, x) in enumerate(rs):
        want = max(i - LAG + 1, kb)               # grows to the right, always three minutes behind
        while take < min(want, len(rs)): insort(seen, rs[take][1]); take += 1
        if i < kb - 1 and t <= after: continue
        n = len(seen); u = (seen[n // 2] + seen[(n - 1) // 2]) / 2
        # «in a row» means without a missing minute; the minutes before the left edge are not in r (at least MIN_N follow it)
        y = r.get(t - 60, 0.); z = r.get(t - 120, 0.)
        last = dict(t=t, u=u, n=n, k=(x + y + z) / u, parts=[round(v / u, 2) for v in (z, y, x)])
        if call is None and t > after and last['k'] >= total: call = dict(last, fvg=fvg(m1, t)); break
    return call, last


def fvg(m1, t):
    """The gap of RIZ v9.7 on the close of minute t: 1 up, -1 down, 0 none."""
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


def _shape(parts):
    k = sum(1 for v in parts if v >= 1.75)
    return 'одна мощная свеча' if k <= 1 else 'две широкие свечи' if k == 2 else 'три широкие свечи'


def _phrase(call, late):
    s = 'Volatility' + (', strong' if call['k'] >= STRONG else '') + (', with a gap' if call['fvg'] else '')
    if late:
        d = datetime.fromtimestamp(call['t'] + 60, NY)
        s = f'Volatility was at {d.hour} {d.minute:02d}'
    return s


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
    """The journal of presses and calls: what he drew, the measure, the call, whether he pressed «пусто» after it."""
    try:
        HOME.mkdir(parents=True, exist_ok=True)
        with open(HOME / 'log.jsonl', 'a', encoding='utf-8') as f:
            f.write(json.dumps(dict(at=datetime.fromtimestamp(_now(), timezone.utc).isoformat(timespec='seconds'), kind=kind, **kw), ensure_ascii=False) + '\n')
    except OSError: pass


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


def _off(why, kind='off'):
    global _w
    if _w and _w.get('on'):
        _w.update(on=False, off_at=_now(), why=why)
        _log(kind, instrument=_w['instrument'], why=why)
        _save()


# ---------- what the page asks ----------
def press(req):
    """{cmd: 'on', instrument, ta, tb, box} | {cmd: 'auto', instrument} | {cmd: 'draw'} | {cmd: 'again'} | {cmd: 'off'} -> state(), with `refused` when it cannot start."""
    global _w, _draw
    cmd = req.get('cmd')
    with _lock:
        if cmd == 'draw': _draw = _now(); return state()
        if cmd == 'off': _off('выключил сам'); return state()
        if not _threads: return dict(state(), refused='Сервер запущен без живых свечей: Volatility не сработает')
        now = _now()
        if cmd == 'again':
            if not _w or _w.get('on') or not _w.get('call') or now - _w['call']['at'] > AGAIN: return dict(state(), refused='Рейндж уже старый: обведи заново')
            m = _minutes(_w['instrument'])
            _log('again', instrument=_w['instrument'], call=_w['call']['t'], seconds=round(now - _w['call']['at']))
            _w.update(on=True, after=max(m), pressed_at=now, call=None, why=None, stale=False, again=_w.get('again', 0) + 1)
            _check(); _save(); return state()
        if cmd not in ('on', 'auto'): raise ValueError('cmd: on, auto, draw, again, off')
        inst = req.get('instrument')
        if cmd == 'auto': return _auto(inst, now)
        ta, tb = float(req['ta']), float(req['tb'])
        if inst not in INSTRUMENTS: raise ValueError('instrument')
        box = str(req.get('box') or '')[:64]
        moved = bool(_w and _w.get('on') and box and _w.get('box') == box and _w['instrument'] == inst)   # he moved the same rectangle
        if not market_open(now): return dict(state(), refused='Рынок закрыт')
        m = _minutes(inst)
        if not m or now - max(m) - 60 > STALE: return dict(state(), refused='Минутные свечи не идут: проверь TradingView')
        a, b = edges(ta, tb); last = max(m)
        if last - b > TOUCH and not moved: return dict(state(), refused='Рейндж уже старый: обведи последние свечи')
        b = min(b, last) if moved else last                        # «to now»
        n = sum(1 for t in m if a <= t <= b)
        if n < MIN_N: return dict(state(), refused='Мало свечей: обведи хотя бы три пятиминутки')
        if n < .6 * ((b - a) / 60 + 1): return dict(state(), refused='За это время нет минутных свечей: обведи рейндж поновее')
        _w = dict(id=f'{inst}-{int(now)}', on=True, instrument=inst, box=box, ta=min(ta, tb), tb=max(ta, tb), a=a, b=b, after=last,
                  pressed_at=now, total=TOTAL, call=None, why=None, stale=False, again=0)
        read = scan(m, a, b, last - 120)[0]                        # the last two minutes are already wide: he sees it himself
        _w['warn'] = bool(read)
        _check()
        _log('move' if moved else 'on', instrument=inst, a=a, b=b, minutes=n, u=_w['now']['u'] if _w.get('now') else None, total=TOTAL, warn=_w['warn'])
        _save()
        return state()


def _auto(inst, now):
    """Switched on without a rectangle: always on while the market is open and minutes come; the range is taken in _check."""
    global _w
    if inst not in INSTRUMENTS: raise ValueError('instrument')
    if not market_open(now): return dict(state(), refused='Рынок закрыт')
    m = _minutes(inst)
    if (not m or now - max(m) - 60 > STALE) and market_open(now - STALE - 60):      # right after 18:00 there is no closed minute yet
        return dict(state(), refused='Минутные свечи не идут: проверь TradingView')
    _w = dict(id=f'{inst}-{int(now)}', on=True, instrument=inst, box='', ta=None, tb=None, a=None, b=None, after=max(m, default=0), auto=True, wait=True,
              pressed_at=now, total=TOTAL, call=None, why=None, stale=False, warn=False, again=0)
    _log('auto', instrument=inst)
    _check(); _save()
    return state()


def state():
    """What the page shows; times are unix seconds, words are ready."""
    with _lock:
        out = dict(ok=bool(_threads), on=False, total=TOTAL, draw=_draw)
        if not _w: return out
        w, r = _w, _w.get('now')
        out.update({k: w.get(k) for k in ('id', 'on', 'instrument', 'box', 'ta', 'tb', 'why', 'stale', 'warn', 'again', 'pressed_at', 'auto', 'wait')})
        if w.get('wait'): out['say'] = w.get('auto_say') or ''
        if r:
            u, s = r['u'], w['total']
            out.update(u=u, minutes=r['n'], k=r['k'], last=r['t'])
            out['say'] = (f"Рейндж {r['n']} мин, обычная минутка {_f(u)} п. Позову, когда три минутки подряд в сумме дадут {_f(s * u)} п.: "
                          f"одна мощная от {_f((s - 2) * u)}, две от {_f((s - 1) / 2 * u)} или три от {_f(s / 3 * u)}.")
        c = w.get('call')
        if c:
            out['call'] = dict(t=c['t'], at=c['at'], k=c['k'], strong=c['k'] >= STRONG, fvg=c['fvg'], late=c['late'],
                               text=f"{_clock(c['t'] + 60)} · {'сильно' if c['k'] >= STRONG else 'слабо'} · {_shape(c['parts'])}{', с разрывом' if c['fvg'] else ''}")
            out['can_again'] = not w['on'] and _now() - c['at'] <= AGAIN
        return out


# ---------- the watch ----------
def observe(inst, raw):
    """live.py, on every successful poll of the instrument (every 5 s, and 0.6 and 1.6 s after a minute's close)."""
    now = _now()
    with _lock:
        have = _m1.setdefault(inst, {})
        for b in raw.get('minute_bars') or []:
            if b[0] + 60 <= now: have[int(b[0])] = [float(x) for x in b[1:5]]       # a corrected minute replaces the first reading
        if len(have) > KEEP // 60 + 200:
            for t in [t for t in have if t < now - KEEP]: del have[t]
        _poll[inst] = now
        if _w and _w.get('on') and _w['instrument'] == inst: _check()


def _check():
    """Every minute after the press is read again: a minute that came late or was corrected still calls."""
    m = _m1.get(_w['instrument'], {})
    if _w.get('wait'):                                   # no rectangle and no range yet: the same answer however often it is asked
        p = auto_range.pick(m, _w['pressed_at'], _now())
        _w['auto_say'] = p['say']
        if not p['ready']: return
        _w.update(a=p['a'], b=p['b'], after=p['b'], wait=False)
        _log('auto_range', instrument=_w['instrument'], a=p['a'], b=p['b'], minutes=p['n'], u=p['u'], waited=max(0, round((p['b'] + 60 - _w['pressed_at']) / 60)))
        _save()
    call, last = scan(m, _w['a'], _w['b'], _w['after'], _w['total'])
    if last: _w['now'] = last
    if not call: return
    now = _now(); late = now - call['t'] - 60 > 180                                  # found after a restart or a hole
    _w.update(call=dict(call, at=now, late=late), on=False, off_at=now, why='позвала', now=call)
    _log('call', instrument=_w['instrument'], t=call['t'], k=round(call['k'], 2), u=call['u'], parts=call['parts'], fvg=call['fvg'],
         total=_w['total'], late=late, delay=round(now - call['t'] - 60, 1), waited=round((call['t'] - _w['after']) / 60))
    _save()
    _say.put((_w['instrument'], _phrase(call, late), 3))
    _notify(call, late)


def _notify(call, late):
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
        if not market_open(now): _off('рынок закрыт'); return False
        m = _m1.get(inst) or {}
        if now - _w.get('alive', 0) >= 60: _w['alive'] = now; _save()                # load() sees how long the server was off
        quiet = now - max(max(m, default=0) + 60, _w['pressed_at'], _w.get('woke_at', 0))
        if quiet > DEAD: _off('свечи не идут', 'dead'); return False
        if quiet > STALE and not _w['stale']:
            _w['stale'] = True; _save(); _log('stale', instrument=inst); _say.put((inst, 'Volatility, no candles', 2))
        elif quiet <= STALE and _w['stale']:
            _w['stale'] = False; _save(); _log('fresh', instrument=inst); _say.put((inst, 'Volatility, candles are back', 1))
        return True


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


def _beep():
    try:
        import winsound
        for f in (880, 1320): winsound.Beep(f, 220)
    except Exception: pass


def _say_loop():
    """Its own voice, apart from the queue of dr_voice: a call never waits for another phrase."""
    host = None
    while True:
        inst, phrase, times = _say.get()
        try:
            import dr_voice
            args = ['-Instrument', inst, '-Say', phrase, '-Raw']
            for i in range(times):
                _beep()
                try:
                    host = host or dr_voice._Host()
                    host.say(args)
                except Exception:
                    host = None
                    subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', str(ROOT / 'dr_speak.ps1'), *args],
                                   capture_output=True, timeout=30, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
                if i + 1 < times: time.sleep(1.2)
        except Exception as exc:
            _log('voice_error', error=str(exc)[:300])
        _say.task_done()


def load():
    """After a restart the button goes on from where it was: the minutes missed meanwhile are read on the first poll. A server
    that was off for longer (the night, a closed laptop) starts with the button off: that range is history."""
    global _w
    with _lock:
        try: _w = json.loads((HOME / 'state.json').read_text(encoding='utf-8'))
        except (OSError, ValueError): _w = None
        if _w and _w.get('on') and _now() - max(_w.get('alive', 0), _w['pressed_at']) > DEAD: _off('сервер был выключен')
        if _w and _w.get('on'):
            _w['woke_at'] = _now()
            _minutes(_w['instrument'])


def start():
    if _threads: return
    load()
    for f in (_watch_loop, _say_loop):
        t = threading.Thread(target=f, name='volatility' + f.__name__, daemon=True); t.start(); _threads.append(t)
