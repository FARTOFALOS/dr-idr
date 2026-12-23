"""Volatility — the operator's button of 23.12.2026: «кнопочка простая, я её включаю … мне нужно подойти на рынок».

He presses Volatility when the market has gone quiet and walks away. The server watches the closed minutes and calls once,
right after the close of the minute on which the market has made a strong move; then the button switches itself off (his
decision, 23.12 00:54).

The rule, rewritten on 23.12 in the evening: «звук срабатывает … не в сильно адекватных ситуациях, а в моменты, когда была
волатильность, он молчал … полностью пересмотрели его алгоритм». The first rule compared the last three minutes with the
ordinary minute of the range and with nothing else: in a dead market it called on nothing, after a busy hour its measure stayed
too coarse, and a run of nine minutes passed in silence. Now:
  move    the height of the last n closed minutes, n = 1..SPAN, all of them after the press (the gap from the previous
          close counts): one very long candle, two or three wide ones, or a run of up to ten minutes. Direction does not count;
  u       the ordinary minute before that move: the median range of the BACK minutes that stand right before it, held between
          FLOOR and CEIL of the market's ordinary minute of the last DAYS sessions: a stir in a dead market is not a move,
          and a move that is big for these days calls even in the middle of a loud hour;
  call    the move is at least SHORT ordinary minutes, and at least LONG * sqrt(n) of them when it took longer: moves of
          different length are then equally rare;
  strong  the move is at least STRONG ordinary minutes of the last days: after such a move the market usually stays alive.
His own rectangle only cuts the measure on the left: the minutes before its edge (the jerk before the range) do not count in u.
An FVG on the call is only named by the voice: as a condition it made the calls worse in every form tried.
What was measured and what was not: docs/VOLATILITY.md; the study itself: FARTOFALOS/volatility-indicator, research/2026-12-23-reaudit.

Rules not to break (audit of 23.12, section 5): only closed minutes; every minute after the press is read again on every poll
(a late or a corrected minute is not lost); a missing minute is never glued; the state is on disk, so a restart goes on
and says what it missed; the voice does not wait in the queue of lab/dr_voice.py and has no 180-second filter; silence of
the source is said aloud. Market data stays in lab/.runtime (never committed).

live.py calls start() once and observe(inst, data) on every poll; server.py: GET / POST /api/volatility.
"""
import json
import os
import queue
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
TICK = dict(NQ=.25, ES=.25, YM=1.)

SHORT, LONG = 3.6, 1.8   # a move that calls, in ordinary minutes: 3.6 for 1-4 minutes, 1.8 * sqrt(n) for longer ones
SPAN = 10                # minutes: the longest move looked at
BACK = 30                # minutes right before the move whose median is the ordinary minute
FLOOR, CEIL = .9, 1.5    # ... held between these shares of the ordinary minute of the last days: a dead market does not call, a loud hour does not make it deaf
DAYS, WORK = 5, (4, 16)  # sessions behind (three at least), hours of New York (11:00-23:00 Kyiv: the hours he works)
M5 = 2.35                # an ordinary five-minute candle in ordinary minutes (2015-2018: NQ 2.38, YM 2.40, ES 2.17)
STRONG = 5.              # ordinary minutes of the last days: from here the voice says «strong»
MIN_N = 10               # fewer closed minutes in the measure or in the rectangle: no reading
TOUCH = 15 * 60          # the rectangle ended up to 15 min ago: it is taken «to now»; older: draw it again
STALE = 150              # seconds after the end of the last closed minute without a new one: «no candles»
DEAD = 20 * 60           # no candles for so long: the button switches off (a short trading day, a closed TradingView)
AGAIN = 60 * 60          # «пусто, жду дальше» is offered for an hour after the call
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


def scan(m1, after, day, left=None, tick=.25):
    """(call, now, peak). m1 {minute open: [o, h, l, c]}, closed minutes; after: the last minute before the press;
    day(t): the ordinary minute of the last days for minute t, 0 = unknown; left: the left edge of his rectangle.
    call  the first minute after the press that ends a move big enough, by the fewest minutes that suffice, or None;
    now   what the next move has to beat (u) and how near the last minute was (k = 1 calls);
    peak  the nearest miss of the wait: the journal keeps it, so that a silence can be judged afterwards."""
    ts = sorted(t for t in m1 if left is None or t >= left)
    first = bisect_right(ts, after); top, bot, size = {}, {}, []
    for i in range(max(0, first - BACK), len(ts)):
        o, h, l, c = m1[ts[i]]; p = m1.get(ts[i] - 60)          # over a missing minute there is no gap to add
        top[i], bot[i] = (max(h, p[3]), min(l, p[3])) if p else (h, l)
        size.append(max(top[i] - bot[i], tick))
    back = max(0, first - BACK); base = {}

    def unit(j, t):
        """The ordinary minute before minute number j."""
        if j not in base: v = size[max(0, j - BACK - back):j - back]; base[j] = _median(v) if len(v) >= MIN_N else 0.
        v, x = base[j], day(t)
        return min(max(v, FLOOR * x), CEIL * x) if v and x else v

    peak = last = None
    for i in range(first, len(ts)):
        t = ts[i]; hi, lo, last = float('-inf'), float('inf'), None
        for n in range(1, SPAN + 1):
            j = i - n + 1
            if j < first or ts[j] != t - 60 * (n - 1): break     # only minutes after the press, never over a hole
            hi, lo, u = max(hi, top[j]), min(lo, bot[j]), unit(j, t)
            if not u: continue
            k = (hi - lo) / (u * max(SHORT, LONG * n ** .5)); x = dict(t=t, n=n, size=hi - lo, u=u, k=k)
            if k >= 1: return dict(x, day=day(t), strong=bool(day(t)) and hi - lo >= STRONG * day(t), fvg=fvg(m1, t)), x, peak
            if last is None or k > last['k']: last = x
        if last and (peak is None or last['k'] > peak['k']): peak = last
    u = unit(len(ts), ts[-1]) if ts else 0.
    return None, (dict(t=ts[-1], u=u, k=last['k'] if last else 0.) if u else None), peak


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


def _words(u):
    return f'Позову, когда цена пройдёт около {_f(SHORT * u)} п. за 1–4 минуты или {_f(LONG * SPAN ** .5 * u)} п. за {SPAN}. Обычная минутка сейчас {_f(u)} п.'


def _phrase(call, late):
    s = 'Volatility' + (', strong' if call['strong'] else '') + (', with a gap' if call['fvg'] else '')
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
    """The journal of presses and calls: the measure, the call, the nearest miss of a wait, whether he pressed «пусто»."""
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


def _scan(w, after):
    inst = w['instrument']
    return scan(_m1.get(inst, {}), after, lambda t: _day(inst, t), w.get('a'), TICK[inst])


def _off(why, kind='off'):
    global _w
    if _w and _w.get('on'):
        _w.update(on=False, off_at=_now(), why=why)
        _log(kind, instrument=_w['instrument'], why=why, waited=round((_now() - _w['pressed_at']) / 60), peak=_short(_w.get('peak')))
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
            if not _w or _w.get('on') or not _w.get('call') or now - _w['call']['at'] > AGAIN: return dict(state(), refused='Звонок был давно: нажмите Volatility заново')
            if not market_open(now): return dict(state(), refused='Рынок закрыт')
            m = _minutes(_w['instrument'])
            if not m or now - max(m) - 60 > STALE: return dict(state(), refused=SILENT)
            _log('again', instrument=_w['instrument'], call=_w['call']['t'], seconds=round(now - _w['call']['at']))
            _w.update(on=True, after=_closed(now, max(m)), pressed_at=now, call=None, why=None, stale=False, peak=None, again=_w.get('again', 0) + 1)
            _check(); _save(); return state()
        if cmd not in ('on', 'auto'): raise ValueError('cmd: on, auto, draw, again, off')
        inst = req.get('instrument')
        if inst not in TICK: raise ValueError('instrument')
        ta, tb = (float(req['ta']), float(req['tb'])) if cmd == 'on' else (None, None)
        if not market_open(now): return dict(state(), refused='Рынок закрыт')
        m = _minutes(inst)
        # right after 18:00 there is no closed minute yet: the automatic measure waits for it, a rectangle has nothing to hold
        if (not m or now - max(m) - 60 > STALE) and (cmd == 'on' or market_open(now - STALE - 60)): return dict(state(), refused=SILENT)
        last = max(m, default=0); a = b = None; box = ''; moved = False
        if cmd == 'on':
            box = str(req.get('box') or '')[:64]
            moved = bool(_w and _w.get('on') and box and _w.get('box') == box and _w['instrument'] == inst)   # he moved the same rectangle
            a, b = edges(ta, tb)
            if last - b > TOUCH and not moved: return dict(state(), refused='Рейндж уже старый: обведи последние свечи')
            b = min(b, last) if moved else last                    # «to now»
            n = sum(1 for t in m if a <= t <= b)
            if n < MIN_N: return dict(state(), refused='Мало свечей: обведи хотя бы три пятиминутки')
            if n < .6 * ((b - a) / 60 + 1): return dict(state(), refused='За это время нет минутных свечей: обведи рейндж поновее')
        _w = dict(id=f'{inst}-{int(now)}', on=True, instrument=inst, box=box, ta=min(ta, tb) if a else None, tb=max(ta, tb) if a else None, a=a, b=b,
                  after=_closed(now, last), auto=a is None, pressed_at=now, call=None, why=None, stale=False, again=0)
        _w['warn'] = bool(last) and _scan(_w, last - 300)[0] is not None    # a move of the last five minutes: he sees it himself, the call waits for the next
        _check()
        _log('auto' if a is None else 'move' if moved else 'on', instrument=inst, a=a, u=round(_w['now']['u'], 3) if _w.get('now') else None, day=round(_day(inst, last), 3), warn=_w['warn'])
        _save()
        return state()


def state():
    """What the page shows; times are unix seconds, words are ready."""
    with _lock:
        out = dict(ok=bool(_threads), on=False, draw=_draw)
        if not _w: return out
        w, r = _w, _w.get('now')
        out.update({k: w.get(k) for k in ('id', 'on', 'instrument', 'box', 'ta', 'tb', 'why', 'stale', 'warn', 'again', 'pressed_at', 'auto')})
        out['say'] = _words(r['u']) if r else 'Минуток пока мало: жду, пока их наберётся.'
        if w.get('a'): out['say'] = f"Ваш рейндж с {_clock(w['a'])}. " + out['say']
        if r: out.update(u=r['u'], k=r['k'], last=r['t'])
        c = w.get('call')
        if c and 'size' in c:
            out['call'] = dict({k: c[k] for k in ('t', 'at', 'n', 'size', 'k', 'strong', 'fvg', 'late')},
                               text=f"{_clock(c['t'] + 60)} · {'сильно' if c['strong'] else 'слабо'} · {_f(c['size'])} п. за {c['n']} мин{', с разрывом' if c['fvg'] else ''}")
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
        if _w and _w.get('on') and _w['instrument'] == inst: _check()


def _check():
    """Every minute after the press is read again: a minute that came late or was corrected still calls."""
    call, reading, peak = _scan(_w, _w['after'])
    _w['peak'] = peak
    if reading: _w['now'] = reading
    if not call: return
    now = _now(); old = lambda c: now - c['t'] - 60 > 180                            # found after a restart or a hole
    while old(call):                                                                 # several moves passed meanwhile: the last one is said, so a move of now is never lost behind them
        later = _scan(_w, call['t'])[0]
        if not later: break
        call = later
    late = old(call)
    _w.update(call=dict(call, at=now, late=late), on=False, off_at=now, why='позвала')
    _log('call', instrument=_w['instrument'], **_short(call), late=late, delay=round(now - call['t'] - 60, 1), waited=round((call['t'] - _w['after']) / 60))
    _save()
    _say.put((_w['instrument'], _phrase(call, late), 3, _w['id']))
    _notify(call)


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
        if not market_open(now): _off('рынок закрыт'); return False
        m = _m1.get(inst) or {}
        if now - _w.get('alive', 0) >= 60: _w['alive'] = now; _save()                # load() sees how long the server was off
        quiet = now - max(max(m, default=0) + 60, _w['pressed_at'], _w.get('woke_at', 0))
        if quiet > DEAD: _off('свечи не идут', 'dead'); return False
        if quiet > STALE and not _w['stale']:
            _w['stale'] = True; _save(); _log('stale', instrument=inst); _say.put((inst, 'Volatility, no candles', 2, None))
        elif quiet <= STALE and _w['stale']:
            _w['stale'] = False; _save(); _log('fresh', instrument=inst); _say.put((inst, 'Volatility, candles are back', 1, None))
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


def _heard(id):
    """The call was said aloud at least once: a restart does not repeat it."""
    with _lock:
        if _w and _w.get('id') == id and _w.get('call'): _w['call']['said'] = True; _save()


def _say_loop():
    """Its own voice, apart from the queue of dr_voice: a call never waits for another phrase."""
    host = None
    while True:
        inst, phrase, times, call = _say.get()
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
                if call: _heard(call); call = None
                if i + 1 < times: time.sleep(1.2)
        except Exception as exc:
            _log('voice_error', error=str(exc)[:300])
        _say.task_done()


def load():
    """After a restart the button goes on from where it was: the minutes missed meanwhile are read on the first poll. A server
    that was off for longer (the night, a closed laptop) starts with the button off: that wait is history."""
    global _w
    with _lock:
        try: _w = json.loads((HOME / 'state.json').read_text(encoding='utf-8'))
        except (OSError, ValueError): _w = None
        if _w and _w.get('auto'): _w.update(a=None, b=None)          # a wait begun under the first rule carried an automatic range
        if _w and _w.get('on') and _now() - max(_w.get('alive', 0), _w['pressed_at']) > DEAD: _off('сервер был выключен')
        if _w and _w.get('on'):
            _w['woke_at'] = _now()
            _minutes(_w['instrument'])
        c = _w and _w.get('call')
        if c and 'size' in c and not c.get('said') and _now() - c['at'] < 300:       # the server went down between the call and the voice
            _say.put((_w['instrument'], _phrase(c, True), 3, _w['id']))


def start():
    if _threads: return
    load()
    for f in (_watch_loop, _say_loop):
        t = threading.Thread(target=f, name='volatility' + f.__name__, daemon=True); t.start(); _threads.append(t)
