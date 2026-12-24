"""1HH — the operator's setup of 07.12.2026, counted on the live candles of 23.5 for YM, ES, NQ.

His words (07.12, two messages, confirmed on the schema «да, ты правильно понял»):
- Two bars of one timeframe of the same colour; the second closes its body beyond the first one's extreme (short: two
  bearish bars, the second closes below the first one's low; long: mirror, above its high). The level = that extreme.
- The third bar «запускает алгоритм»: only inside it, on M1. Price may first trade beyond the level («заходить глубже …
  проторговка»); what counts is the first M1 that closes its body back beyond the level in the trade's direction, its
  colour = the direction (A, «мониторинг»). The next M1 closing its body beyond A's wick is the trigger (B, «алерт»).
  Checked on 07.12: NQ 1H A 10:13 B 10:14; ES 1H 10:07 (green) not A, A 10:08 B 10:09; YM 1H 04:00 (red) not A, no trade.
- Stop: behind the M1 swing before A (not behind A itself). If the swing does not hold, a new A / B may come again.
- The setup ends with its third bar («когда закончился бар … тогда это удаляется»); on the page the operator also
  closes it by hand (✕).
- Timeframes: 1H, 2H, 4H, 7H, D — each on its own bars («на нативном считать таймфрейм»), the M1 rule inside the third.

Bars: New York time, the CME day 18:00–17:00; multi-hour bars counted from 18:00 (2H 18, 20 … 16; 4H 18, 22, 02, 06,
10, 14; 7H 18, 01, 08, 15), as TradingView builds them for these futures. They are built from the M5 of the candle file;
the M1 inside the third bar from the minute bars of TradingView. live.py hands both over on every poll (`feed`), before
the candle file trims the minutes to two hours; this module keeps its own store (lab/.runtime/live/<inst>_hh1.json,
private like the candle files).
"""
import json
import os
import threading
import time
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
LIVE = ROOT / '.runtime' / 'live'
NY = ZoneInfo('America/New_York')
INSTRUMENTS = ('YM', 'ES', 'NQ')
TFS = (('1H', 60), ('2H', 120), ('4H', 240), ('7H', 420), ('D', 1380))
SAY_TF = {'1H': 'one hour', '2H': 'two hours', '4H': 'four hours', '7H': 'seven hours', 'D': 'daily'}
KEEP_M1, KEEP_M5 = 30 * 3600, 8 * 86400
_lock = threading.Lock()


def _path(inst):
    return LIVE / f'{inst.lower()}_hh1.json'


def _load(inst):
    try:
        d = json.loads(_path(inst).read_text(encoding='utf-8'))
        return {int(k): v for k, v in d.get('m1', {}).items()}, {int(k): v for k, v in d.get('m5', {}).items()}
    except Exception:
        return {}, {}


def feed(inst, minute_bars, m5_bars, now=None):
    """Keep the minutes and the M5 of the instrument ([t, o, h, l, c], t = bar open, unix s)."""
    now = now or time.time()
    with _lock:
        m1, m5 = _load(inst)
        for b in minute_bars or []:
            if b[0] + 60 <= now + 1: m1[int(b[0])] = [float(x) for x in b[1:5]]
        for b in m5_bars or []:
            m5[int(b[0])] = [float(x) for x in b[1:5]]
        m1 = {t: v for t, v in m1.items() if t >= now - KEEP_M1}
        m5 = {t: v for t, v in m5.items() if t >= now - KEEP_M5}
        LIVE.mkdir(parents=True, exist_ok=True)
        tmp = LIVE / f'{inst.lower()}_hh1.{os.getpid()}.tmp'
        tmp.write_text(json.dumps(dict(m1={str(k): v for k, v in sorted(m1.items())}, m5={str(k): v for k, v in sorted(m5.items())})), encoding='utf-8')
        try: os.replace(tmp, _path(inst))
        except OSError:
            try: tmp.unlink()
            except OSError: pass


# 24.12: the pages ask for the 1HH every 2 s and each answer put ~24 000 bar times through the time zone; under the
# evening load this one route held the interpreter ~30 s a minute and every other answer of 23.5 waited behind it
# («локальный сервер не отвечает» on the second screen). The two pure functions keep what they already computed.
@lru_cache(maxsize=20000)
def session_day(t):
    """The CME trading day of a moment: 18:00 ET opens the next day's session."""
    return (datetime.fromtimestamp(t, NY) + timedelta(hours=6)).date()


@lru_cache(maxsize=64)
def _day_start(day):
    return datetime(day.year, day.month, day.day, tzinfo=NY) - timedelta(hours=6)


@lru_cache(maxsize=50000)
def bar_key(t, minutes):
    """(session day, index of the bar inside the session) of the bar of `minutes` that holds moment t."""
    day = session_day(t)
    into = (t - _day_start(day).timestamp()) / 60
    return day, (0 if minutes >= 1380 else int(into // minutes))


def bar_span(key, minutes):
    day, i = key
    s = _day_start(day) + timedelta(minutes=i * minutes)
    end = min(s + timedelta(minutes=minutes), _day_start(day) + timedelta(minutes=1380))
    return s.timestamp(), end.timestamp()


def tf_bars(m5, minutes):
    """Bars of one timeframe from the M5: [(key, start, end, o, h, l, c)], oldest first."""
    groups = {}
    for t in sorted(m5):
        groups.setdefault(bar_key(t, minutes), []).append(m5[t])
    out = []
    for k in sorted(groups):
        r = groups[k]; s, e = bar_span(k, minutes)
        out.append((k, s, e, r[0][0], max(x[1] for x in r), min(x[2] for x in r), r[-1][3], len(r) * 300 / max(300, e - s)))
    return out


def _swing_stop(rows, ia, side):
    """The stop behind the M1 swing before A: the last swing high (short) / low (long) before A, a bar beyond both
    neighbours, and the extreme from it through A."""
    hi = (lambda r: r[2]) if side < 0 else (lambda r: -r[3])
    j = None
    for k in range(ia - 1, 0, -1):
        if hi(rows[k]) > hi(rows[k - 1]) and hi(rows[k]) >= hi(rows[k + 1]): j = k; break
    seg = rows[j if j is not None else 0: ia + 1]
    return max(r[2] for r in seg) if side < 0 else min(r[3] for r in seg)


def third_bar(rows, start, level, side):
    """The M1 rule inside the third bar. rows: closed M1 [t, o, h, l, c] (they may begin before `start`, for the swing).
    Returns (stage, signals, a, a0): stage 'wait' | 'A' | 'signal'; signals = [{a, b, entry, stop}], a = the pending A,
    a0 = the first A of the bar (operator 08.12: from it the setup is «in play» — voice, the line on TradingView and 23.5)."""
    sig, pend, a0 = [], None, None
    beyond = (lambda p: p < level) if side < 0 else (lambda p: p > level)
    for i, r in enumerate(rows):
        t, o, h, l, c = r
        if t < start: continue
        if pend is not None:
            a = rows[pend]
            if (c < a[3]) if side < 0 else (c > a[2]):
                sig.append(dict(a=a[0], b=t, entry=c, stop=_swing_stop(rows, pend, side), a_bar=a[1:], b_bar=r[1:]))
                pend = None
                continue
            pend = None
        # A: reached the level (or traded beyond it) and closed its body back beyond it, coloured as the trade
        reach = h >= level if side < 0 else l <= level
        coloured = c < o if side < 0 else c > o
        if reach and coloured and beyond(c):
            pend = i
            if a0 is None: a0 = t
    stage = 'A' if pend is not None else 'signal' if sig else 'wait'
    return stage, sig, (rows[pend][0] if pend is not None else None), a0


def state(inst, now=None):
    """The 1HH of every timeframe for one instrument at `now`."""
    now = now or time.time()
    m1, m5 = _load(inst)
    closed1 = [[t, *m1[t]] for t in sorted(m1) if t + 60 <= now]
    last = closed1[-1][4] if closed1 else None
    out = {}
    for tf, minutes in TFS:
        cur = bar_key(now, minutes)
        s3, e3 = bar_span(cur, minutes)
        cell = dict(tf=tf, stage='none')
        out[tf] = cell
        if not s3 <= now < e3: continue                           # the daily break / the weekend: no third bar
        bars = [b for b in tf_bars({t: v for t, v in m5.items() if t < s3}, minutes)]
        if len(bars) < 2: cell['stage'] = 'nodata'; continue
        p1, p2 = bars[-2], bars[-1]
        # a bar the store knows only in part (the candle file keeps four days; a server started mid-bar) is not a bar
        if p2[2] < s3 - 3 * 86400 or p1[7] < 0.8 or p2[7] < 0.8: cell['stage'] = 'nodata'; continue
        bear = p1[6] < p1[3] and p2[6] < p2[3] and p2[6] < p1[5]
        bull = p1[6] > p1[3] and p2[6] > p2[3] and p2[6] > p1[4]
        if not (bear or bull): continue
        side = -1 if bear else 1
        level = p1[5] if bear else p1[4]
        have = [r for r in closed1 if r[0] >= s3]
        complete = bool(have) and have[0][0] <= s3 + 120         # the minutes of the third bar from its start
        rows = [r for r in closed1 if s3 - 3600 <= r[0]]
        stage, sig, a, a0 = third_bar(rows, s3, level, side)
        cell.update(stage=stage if complete or sig or a else 'wait', side=side, level=level, start=s3, end=e3,
                    p1=dict(start=p1[1], end=p1[2], o=p1[3], h=p1[4], l=p1[5], c=p1[6]),
                    p2=dict(start=p2[1], end=p2[2], o=p2[3], h=p2[4], l=p2[5], c=p2[6]),
                    a=a, a0=a0, signals=sig, price=last, minutes_ok=complete,
                    id=f'{inst}:{tf}:{int(s3)}')
        if sig:
            s = sig[-1]
            after = [r for r in closed1 if r[0] > s['b']]
            cell['stop_hit'] = any((r[2] >= s['stop']) if side < 0 else (r[3] <= s['stop']) for r in after)
    return out


_page = {}
_cells = {}


def for_page(now=None):
    # operator 08.12 «максимально быстро»: the pages ask every 2 s; the answer changes only when a poll wrote the store
    # (every 5 s) or a minute turns, so it is kept until then. 24.12: kept per instrument — the three stores are written
    # at different moments, so one key for all three recomputed all three on almost every ask
    if now is None:
        now = time.time()
        minute = int(now // 60)
        cells = {}
        for inst in INSTRUMENTS:
            key = (_path(inst).stat().st_mtime if _path(inst).exists() else 0, minute)
            c = _cells.get(inst)
            if not c or c[0] != key: c = _cells[inst] = (key, state(inst, now))
            cells[inst] = c[1]
        key = tuple(_cells[i][0] for i in INSTRUMENTS)
        if _page.get('key') != key: _page.update(key=key, value=_wrap(now, cells))
        return _page['value']
    return _for_page(now)


def _wrap(now, cells):
    day = session_day(now)
    # day0 = midnight ET of the session's date: the page's minutes are counted from it (as the voice journal's)
    return dict(now=now, day=str(day), day0=datetime(day.year, day.month, day.day, tzinfo=NY).timestamp(), tfs=[tf for tf, _ in TFS],
                cells=cells)


def _for_page(now):
    return _wrap(now, {inst: state(inst, now) for inst in INSTRUMENTS})


COLOUR = {-1: 'red', 1: 'green'}
SAY_TF = {'1H': '1 hour', '2H': '2 hour', '4H': '4 hour', '7H': '7 hour', 'D': 'daily'}


def say_tfs(tfs):
    """The timeframes as spoken: «7 hour», «4 hour and 7 hour»."""
    words = [SAY_TF.get(tf, tf) for tf in tfs]
    return ' and '.join(words) if len(words) < 3 else ', '.join(words[:-1]) + ' and ' + words[-1]


def events(inst, now=None):
    """Voice and notification events (dr_voice says each once).
    Operator 08.12: the voice and the lines come at the first A of the third bar — «YM, one H H, red, start looking»
    (red = short, green = long). Operator 08.12 evening: the timeframe IS said, before the instrument — «OneHH 7 hour, YM»
    («чтобы добавлял туда, на каком часу это все разворачивается»; replaces the earlier «timeframe not said»). Several
    timeframes lit by the same minute on one side are one event. The signal B stays a notification and says «… signal»."""
    out, lit, sig = [], {}, {}
    for tf, cell in state(inst, now).items():
        if cell.get('a0'):
            lit.setdefault((cell['a0'], cell['side']), []).append((tf, cell))
        for s in cell.get('signals') or []:
            sig.setdefault((s['b'], cell['side']), []).append((tf, cell, s))
    word = lambda side: 'шорт' if side < 0 else 'лонг'
    for (t, side), cells in sorted(lit.items()):
        tfs = [tf for tf, _ in cells]
        out.append(dict(instrument=inst, session=None, id=f"{inst}:hh1a:{int(t)}:{side}", kind='hh1a', closed_at=t + 60,
                        live=False, side=side, price=cells[0][1]['level'], tf=' '.join(tfs), raw=True,
                        say=f"one H H, {say_tfs(tfs)}, {' '.join(inst)}, {COLOUR[side]}, start looking.",
                        text=f"1HH {' · '.join(tfs)} · {word(side)} · A — смотрим"))
    for (t, side), cells in sorted(sig.items()):
        tfs = [tf for tf, _, _ in cells]
        out.append(dict(instrument=inst, session=None, id=f"{inst}:hh1:{int(t)}:{side}", kind='hh1', closed_at=t + 60,
                        # operator 08.12: «мне не нужна цена входа … мне нужно … эта линия» — the level, not the entry
                        live=False, side=side, price=cells[0][1]['level'], tf=' '.join(tfs), raw=True,
                        say=f"one H H, {say_tfs(tfs)}, {' '.join(inst)}, {COLOUR[side]}, signal.",
                        text=f"1HH {' · '.join(tfs)} · {word(side)} · сигнал B"))
    return out


def tv_lines(inst, now=None):
    """The lines for TradingView (lab/hh1_tv.py): every setup in play (its first A seen) while its third bar lasts —
    from the first bar to the current minute + 15 min (operator 08.12: «до торгующегося момента … плюс … минут 15 …
    динамически … пока она валидна»)."""
    now = now or time.time()
    edge = (int(now) // 60) * 60 + 15 * 60
    return [dict(tf=tf, side=c['side'], level=c['level'], start=int(c['p1']['start']), end=edge, text=f'1HH {tf}')
            for tf, c in state(inst, now).items() if c.get('a0') and c['start'] <= now < c['end']]
