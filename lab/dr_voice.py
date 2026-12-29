"""Local speech of a session's DR on the minute data (operator 24.11: «мгновенно, каждую минуту»).

The minute poll (live.py) brings the closed M5 and the forming one. What the method fixes on an M5 close stays on the
close: the activation (the first M5 close beyond the DR) and the break (an M5 close beyond the opposite DR) are said
when that M5 has closed, i.e. on the first poll after its close. Before that the forming M5 may already trade beyond
the level; the minute then says so as «not confirmed, wait for the close» — never as an activation or a break.
Reaches are by the extreme, not the close: 0.5 and 1 SD from the IDR edge (0.7 SD removed 04.12: the operator meant the
blue 70 % line, not a 0.7 SD step),
and the levels 70 % / 50 % of the window's sessions that the page 23.5 shows (tp235.js::tpLevels, handed over by
POST /api/voice/levels). Each event is said once (lab/.runtime/live/dr_voice_seen.sqlite3).

Operator 04.12 (voice additions, all agreed but the cluster break: «кластер мы только сегодня сделали, мне нужно его
опробовать»), docs/STRATEGY.md §1.3-1.6, 1.8 — `more_events`, each said once, in English like the rest:
  boxsoon   five minutes before the box closes (10:25 / 03:55 / 20:25);
  box       the box colour on its close: green = close > open, red = below, grey = equal;
  early     early indication: the first M5 close beyond the IDR inside the DR, before the confirmation;
  back      after the confirmation, the first touch back of the DR edge, then of the IDR edge (0), before a break;
  retire    the retirement setup zone: the first touch of −0.7 after the confirmation, before a break;
  level     price comes to ADR mid (IDR mid of today's ADR) or yesterday's RDR DR / IDR high / low — once per part of
            the day (to 03:00, 03:00–09:30, from 09:30), and only when it comes to it (the M5 before did not trade there);
  window    the pullback window W1 of the family begins / ends (the page's clock, handed over with the 70 / 50 levels).
Operator 15.12: «boxsoon» is one phrase for all three instruments (no instrument named), and
  invalid   the active pullback window is overtaken: price goes beyond the deepest pullback it held in another window —
            «London D R, window W 2 invalidated, late active.» Operator 29.12: said at once, inside the forming M5 (until then on
            its close).
"""
import json
import queue
import sqlite3
import subprocess
import threading
import time
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RUNTIME = ROOT / '.runtime' / 'live'
_started = None
_queue = queue.Queue()
_thread = None
_primed = set()          # instruments polled since start: the first poll's minute conditions are not news
_last_poll = {}          # instrument -> the previous poll's time (a page level counts only once a poll saw it unreached)
_levels = {}             # (instrument, session) -> the page's 70 / 50 levels with the DR they were measured on
_levels_lock = threading.Lock()
# operator 04.12: «голосовое включено на 0,7 standard deviation … я имел в виду не 0,7, а 70 % и 50 %, где синие линии»: the
# 0.7 SD step is not said; the blue 70 % / 50 % are said through the page's levels (kind 'tp' below)
SD_LEVELS = (0.5, 1)


def touch_time(bar, when, is_live, minutes, side, price, seen_at):
    """Use the first crossed minute when its parent M5 has a complete minute prefix."""
    for minute in range(int(bar[0]), int(bar[0]) + 5):
        row = minutes.get(minute)
        if row is None:
            break
        if side * ((row[0][2] if side == 1 else row[0][3]) - price) >= 0:
            return min(row[1], seen_at), row[1] > seen_at, 60
    if side * ((bar[2] if side == 1 else bar[3]) - price) >= 0:
        return when, is_live, 300
    return None


def set_levels(req):
    """The levels 70 % / 50 % the page shows for the running session (prices, measured from the IDR edge of its side)."""
    inst, session = req.get('instrument'), req.get('session')
    if inst not in ('NQ', 'ES', 'YM') or session not in ('ADR', 'ODR', 'RDR'): raise ValueError('instrument / session')
    side, edge, width = int(req.get('side')), float(req.get('edge')), float(req.get('width'))
    if side not in (1, -1) or not width > 0: raise ValueError('side / width')
    now = time.time()
    with _levels_lock:
        old = _levels.get((inst, session))
        keep = {} if old is None or (old['side'], old['edge'], old['width']) != (side, edge, width) else {
            (q, p): t for q, p, t in old['levels']}
        levels = []
        hits = {}    # operator 07.12: touched (the page's tpLvlHit) — only the TradingView bridge draws it (dashed)
        # the family's pullback window W1 in day minutes [start, end) (operator 04.12: «W1 начинается / закончилось»)
        w1 = req.get('w1')
        w1 = (float(w1[0]), float(w1[1])) if isinstance(w1, (list, tuple)) and len(w1) == 2 and float(w1[0]) < float(w1[1]) else None
        for x in (req.get('levels') or [])[:4]:
            q, p = int(x['q']), float(x['price'])
            if q not in (70, 50): raise ValueError('level q')
            levels.append((q, p, keep.get((q, p), now)))
            hits[(q, p)] = x.get('hit')     # None: a page built before 07.12 does not say
        # operator 15.12: the windows' clock (day minutes) for the «window invalidated» phrase
        wins = {}
        for k, v in (req.get('wins') or {}).items():
            if k in SAY_WIN and isinstance(v, (list, tuple)) and len(v) == 2: wins[k] = (float(v[0]), float(v[1]))
        _levels[(inst, session)] = dict(side=side, edge=edge, width=width, levels=levels, w1=w1, wins=wins)
        # operator 07.12 (night): the 70 % / 50 % of an EARLIER pullback window that price already reached (tp235.js::tpPrior)
        # — only for TradingView (dim, named by the window); the voice never says them: they are reached already
        # a page built before that (no field) says nothing about them: None keeps what TradingView has
        prior = None if 'prior' not in req else []
        for x in (req.get('prior') or [])[:6]:
            w, q, p = x.get('w'), int(x['q']), float(x['price'])
            if w not in ('BEFORE', 'W1', 'W2') or q not in (70, 50): raise ValueError('prior level')
            prior.append((w, q, p))
    try:   # prototype 02.12.2026: the same levels to TradingView «Dark» (lab/tv_bridge.py; off unless configured)
        import tv_bridge
        tv_bridge.on_levels(inst, session, side, edge, width, levels, hits, prior)
    except Exception:
        pass
    return dict(ok=True, levels=len(levels))


def session_events(inst, raw, levels=None):
    """Every event of the running sessions known on this poll; `live` = seen on the forming M5 (at the poll's time)."""
    import scene21
    import pandas as pd
    stamp = pd.Timestamp(raw['fetched_at']).tz_convert('America/New_York')
    seen_at = stamp.timestamp()
    day = (stamp + pd.Timedelta(hours=6)).normalize()
    now = (stamp-day).total_seconds()/60
    bars = [[(pd.Timestamp(x[0], unit='s', tz='UTC').tz_convert('America/New_York')-day).total_seconds()/60, *x[1:5]] for x in raw['bars']]
    closed = {b[0]: b for b in bars if b[0] + 5 <= now}
    forming = bars[-1] if bars and bars[-1][0] + 5 > now and bars[-1][0] <= now else None
    at = lambda minute: (day + pd.Timedelta(minutes=minute)).timestamp()
    minutes = {}
    for row in raw.get('minute_bars') or []:
        t = int(round((row[0] - day.timestamp())/60))
        if row[0] <= seen_at:
            minutes[t] = ([t, *row[1:5]], row[0]+60)
    events = []
    for session, (start, formed, end) in scene21.SESS.items():
        # The M5 closing at block end can be fetched on the next minute poll.
        if not formed <= now <= end + 3: continue
        state = scene21._state(bars, session, int(now), now, True)
        if not state.get('complete'): continue
        key = f'{inst}:{day.date()}:{session}'
        base = dict(instrument=inst, session=session)
        live_bar = forming if forming is not None and formed <= forming[0] < end else None
        close = state.get('conf')
        if close is None:
            # the forming M5 is beyond the DR: an activation if it closes there, not yet one
            if live_bar is not None:
                side = 1 if live_bar[4] > state['drH'] else (-1 if live_bar[4] < state['drL'] else 0)
                if side:
                    events.append(dict(base, id=f'{key}:pre:{side}', kind='pre', closed_at=seen_at, live=True, side=side,
                                       price=state['drH'] if side == 1 else state['drL']))
                # operator 25.11: a touch of 0.5 / 1 SD is said on the minute it happens, also inside the M5 that is
                # still to confirm (it used to wait for that M5's close); by the extreme, either side
                w = state['idrH'] - state['idrL']
                for s, edge in ((1, state['idrH']), (-1, state['idrL'])):
                    for level in SD_LEVELS:
                        hit = touch_time(live_bar, seen_at, True, minutes, s, edge + s*level*w, seen_at) if w > 0 else None
                        if hit is not None:
                            when, live, period = hit
                            events.append(dict(base, kind='sd', sd=level, id=f'{key}:sd:{level}:pre{s}', side=s,
                                               closed_at=when, live=live, period=period, price=edge + s*level*w))
            continue
        if not all(t in closed for t in range(start, int(close), 5)): continue
        side = state['side']
        events.append(dict(base, id=f'{key}:{close}', kind='activation', closed_at=at(close), side=side,
                           price=state['drH'] if side == 1 else state['drL']))
        edge = state['idrH'] if side == 1 else state['idrL']
        width = state['idrH'] - state['idrL']
        failed = state['failed']
        if failed is not None:
            events.append(dict(base, id=f'{key}:broken:{failed}', kind='broken', closed_at=at(failed), side=side,
                               price=state['drL'] if side == 1 else state['drH']))
        elif live_bar is not None and live_bar[0] >= close:
            opp = state['drL'] if side == 1 else state['drH']
            if side * (live_bar[4] - opp) < 0:
                events.append(dict(base, id=f'{key}:prebreak', kind='prebreak', closed_at=seen_at, live=True, side=side,
                                   price=opp))
        targets = [(f'{key}:sd:{level}', dict(kind='sd', sd=level), edge + side * level * width, None) for level in SD_LEVELS]
        reg = (levels or {}).get((inst, session))
        if reg and (reg['side'], reg['edge'], reg['width']) == (side, edge, width):
            targets += [(f'{key}:tp:{q}:{p}', dict(kind='tp', q=q), p, since) for q, p, since in reg['levels']]
        # the bars that count: from the confirming M5 (a target reached on it is known when it closes) up to the break
        rows = []
        for minute in range(int(close) - 5, end, 5):
            if failed is not None and minute + 5 >= failed: break
            if minute in closed: rows.append((closed[minute], at(minute + 5), False))
            elif live_bar is not None and live_bar[0] == minute: rows.append((live_bar, seen_at, True)); break
            else: break
        for tid, extra, price, since in targets:
            for bar, when, live in rows:
                hit = touch_time(bar, when, live, minutes, side, price, seen_at)
                if hit is not None:
                    when, live, period = hit
                    events.append(dict(base, **extra, id=tid, closed_at=when, live=live, period=period, since=since, side=side, price=price,
                                       said_as=f'{tid}:pre{side}' if extra['kind'] == 'sd' else None))
                    break
    return events


# operator 29.12: «вместо сокращения R, O и A DR было regular, Asia и Лондон … я немного не различаю, когда она говорит» —
# only the spoken words; ids, notifications and labels keep ADR / ODR / RDR (the same names in dr_speak.ps1)
SAY_NAME = {'ADR': 'Asia', 'ODR': 'London', 'RDR': 'Regular'}
SAY_SESSION = {k: f'{v} D R' for k, v in SAY_NAME.items()}
SAY_WIN = {'BEFORE': 'before', 'W1': 'W 1', 'W2': 'W 2', 'LATE': 'late'}    # the pullback windows (tp235.js TP_NAME)
TEXT_WIN = {'BEFORE': 'до окна', 'W1': 'W1', 'W2': 'W2', 'LATE': 'late'}
LEVEL_NAME = {'adr_mid': ('Asia D R mid', 'ADR mid'), 'rdr_dh': ('yesterday Regular D R high', 'вчерашняя RDR · DR high'),
              'rdr_dl': ('yesterday Regular D R low', 'вчерашняя RDR · DR low'),
              'rdr_ih': ('yesterday Regular I D R high', 'вчерашняя RDR · IDR high'),
              'rdr_il': ('yesterday Regular I D R low', 'вчерашняя RDR · IDR low')}
DAY_PARTS = ((-360, 180), (180, 570), (570, 1020))     # to 03:00, 03:00-09:30, from 09:30 (day minutes)


def more_events(inst, raw, levels=None):
    """The voice additions of 04.12 (see the module text). Every event carries `say` (the spoken words after the
    instrument) and `text` (its Russian line in the notifications)."""
    import scene21
    import day_profile
    import pandas as pd
    stamp, day, now, closed_rows, forming = day_profile._frame(raw)
    seen_at = stamp.timestamp()
    at = lambda minute: (day + pd.Timedelta(minutes=minute)).timestamp()
    bars = closed_rows + ([forming] if forming is not None else [])
    closed = {b[0]: b for b in closed_rows}
    minutes = {}
    for row in raw.get('minute_bars') or []:
        t = int(round((row[0] - day.timestamp())/60))
        if row[0] <= seen_at: minutes[t] = ([t, *row[1:5]], row[0]+60)
    events = []
    dkey = f'{inst}:{day.date()}'

    def first_touch(rows, side, price):
        """rows: (bar, when, live); side: the direction price moves to reach the level."""
        for bar, when, live in rows:
            hit = touch_time(bar, when, live, minutes, side, price, seen_at)
            if hit is not None: return hit
        return None

    def rows_from(m0, m1):
        rows = []
        for minute in range(int(m0), int(m1), 5):
            if minute in closed: rows.append((closed[minute], at(minute + 5), False))
            elif forming is not None and forming[0] == minute: rows.append((forming, seen_at, True)); break
            else: break
        return rows

    for session, (start, formed, end) in scene21.SESS.items():
        if not start - 10 <= now <= end + 3: continue
        key = f'{dkey}:{session}'
        S = SAY_SESSION[session]
        base = dict(instrument=inst, session=session)
        # operator 15.12: «пять минут до DR-бокса» was said three times, once per instrument — the sessions' clock is the same
        # for YM, ES and NQ, so it is one phrase per session and day, no instrument (the id has none: said once)
        if formed - 5 <= now < formed:
            events.append(dict(base, id=f'{day.date()}:{session}:boxsoon', kind='boxsoon', closed_at=at(formed - 5), live=False,
                               raw=True, say=f'Five minutes to {S} box.', text='5 минут до закрытия коробки'))
        if now < formed: continue
        state = scene21._state(bars, session, int(now), now, True)
        if not state.get('complete'): continue
        color = {'up': 'green', 'down': 'red'}.get(state['box'], 'grey')
        events.append(dict(base, id=f'{key}:box', kind='box', closed_at=at(formed), live=False, box=color,
                           say=f'{S} box {color}.', text='коробка ' + {'green': 'зелёная', 'red': 'красная', 'grey': 'серая'}[color]))
        close = state.get('conf')
        # early indication: the first M5 close beyond the IDR, still inside the DR, before the confirmation
        for minute in range(formed, int(close) - 5 if close is not None else end, 5):
            x = closed.get(minute)
            if x is None: break
            if x[4] > state['idrH'] or x[4] < state['idrL']:
                if state['drL'] <= x[4] <= state['drH']:
                    side = 1 if x[4] > state['idrH'] else -1
                    events.append(dict(base, id=f'{key}:early', kind='early', closed_at=at(minute + 5), live=False, side=side,
                                       price=state['idrH'] if side == 1 else state['idrL'],
                                       say=f'{S}, early indication {"long" if side == 1 else "short"}.',
                                       text='раннее указание · ' + ('лонг' if side == 1 else 'шорт')))
                break
        if close is not None:
            side, w, failed = state['side'], state['width'], state['failed']
            edge = state['idrH'] if side == 1 else state['idrL']
            dr = state['drH'] if side == 1 else state['drL']
            # the bars after the confirming M5, up to the break (the confirming M5 itself is not a pullback)
            rows = [r for r in rows_from(close, end) if failed is None or r[0][0] + 5 < failed]
            for tag, price, say, text in (('back:dr', dr, f'pullback into {S}.', 'откат в DR'),
                                          ('back:idr', edge, f'pullback into {SAY_NAME[session]} I D R.', 'откат в IDR'),
                                          ('retire', edge - side * 0.7 * w, 'retirement zone, minus zero point seven.',
                                           'зона retirement · −0,7')):
                hit = first_touch(rows, -side, price)
                if hit is not None:
                    when, live, period = hit
                    events.append(dict(base, id=f'{key}:{tag}', kind=tag.split(':')[0], closed_at=when, live=live, period=period,
                                       side=side, price=price, say=say if tag != 'retire' else f'{S}, {say}', text=text))
            reg = (levels or {}).get((inst, session))
            if failed is None and reg and reg.get('w1') and (reg['side'], reg['edge'], reg['width']) == (side, edge, w):
                for tag, m, say, text in (('w1:start', reg['w1'][0], 'pullback window W 1 begins.', 'окно отката W1 началось'),
                                          ('w1:end', reg['w1'][1], 'window W 1 is over.', 'окно W1 закончилось')):
                    if m <= now:
                        events.append(dict(base, id=f'{key}:{tag}:{int(m)}', kind='window', closed_at=at(m), live=False,
                                           say=f'{S}, {say}', text=text))
            # operator 15.12: «если мы инвалидируем V2 … голосом … на всех инструментах»; 29.12: «нужно сразу в моменте это
            # фиксировать» — the window holding the session's deepest pullback is overtaken when price goes beyond that
            # pullback in another window, on the forming M5 too. The page's rule (tp235.js::tpToday) on the server's own
            # candles; the page only gives the windows' clock, so a page a few seconds behind can neither delay the phrase
            # nor cause a false one. A deeper M5 in the same window only moves the hold; a new window without a new extreme
            # is nothing. The windows follow one another in time, so each is overtaken once: the id carries no price.
            wins = reg.get('wins') if reg else None
            if wins and (reg['side'], reg['edge'], reg['width']) == (side, edge, w):
                win_of = lambda m: next((k for k, (a, b) in wins.items() if a <= m < b), None)
                hold = None                                      # (window, price of its deepest pullback)
                for bar, when, live in rows:
                    deep = bar[3] if side == 1 else bar[2]
                    if hold is not None and side * (deep - hold[1]) >= 0: continue
                    nw = win_of(bar[0])
                    if hold is not None and hold[0] is not None and nw != hold[0]:
                        hw, hp = hold
                        # the first minute strictly beyond the hold (a touch of the same price is not beyond)
                        hit = touch_time(bar, when, live, minutes, -side, hp - side*1e-6, seen_at) or (when, live, 300)
                        events.append(dict(base, id=f'{key}:inv:{hw}', kind='invalid', closed_at=hit[0], live=hit[1], period=hit[2],
                                           side=side, price=hp,
                                           say=f'{S}, window {SAY_WIN[hw]} invalidated' + (f', {SAY_WIN[nw]} active.' if nw else '.'),
                                           text=f'окно {TEXT_WIN[hw]} перебито' + (f' · действует {TEXT_WIN[nw]}' if nw else '')))
                    hold = (nw, deep)
    # the cycle's levels: ADR mid, yesterday's RDR
    lv = {}
    A = day_profile._box(closed_rows, None, -270)
    if A and A['complete']: lv['adr_mid'] = (A['mid'], -210)
    for k in range(1, 5):
        Pb = day_profile._box(closed_rows, None, 570 + day_profile._day_back(day, k))
        if Pb and Pb['complete']:
            lv.update(rdr_dh=(Pb['dh'], -360), rdr_dl=(Pb['dl'], -360), rdr_ih=(Pb['ih'], -360), rdr_il=(Pb['il'], -360))
            break
    part = next(((a, b) for a, b in DAY_PARTS if a <= now < b), None)
    if part:
        for name, (price, known) in lv.items():
            m0 = max(part[0], known)
            prev = next((b for b in reversed(closed_rows) if b[0] < m0), None)
            inside = lambda b: b[3] <= price <= b[2]
            for bar, when, live in rows_from(m0, part[1]):
                # an arrival: this M5 trades at the level, the one before did not (price sitting there is not news)
                if inside(bar) and (prev is None or not inside(prev)):
                    side = 1 if prev is None or prev[2] < price else -1
                    hit = touch_time(bar, when, live, minutes, side, price, seen_at) or (when, live, 300)
                    say, text = LEVEL_NAME[name]
                    events.append(dict(instrument=inst, session=None, id=f'{dkey}:lvl:{name}:{part[0]}', kind='level', name=name,
                                       closed_at=hit[0], live=hit[1], period=hit[2], side=side, price=price, say=say + '.', text=text))
                    break
                prev = bar
    return events


def _seen(event_id):
    RUNTIME.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(RUNTIME/'dr_voice_seen.sqlite3', timeout=5)) as db:
        with db:
            db.execute('CREATE TABLE IF NOT EXISTS spoken (id TEXT PRIMARY KEY)')
            return db.execute('INSERT OR IGNORE INTO spoken VALUES (?)', (event_id,)).rowcount == 0


def _was_seen(event_id):
    with closing(sqlite3.connect(RUNTIME/'dr_voice_seen.sqlite3', timeout=5)) as db:
        db.execute('CREATE TABLE IF NOT EXISTS spoken (id TEXT PRIMARY KEY)')
        return db.execute('SELECT 1 FROM spoken WHERE id = ?', (event_id,)).fetchone() is not None


# operator 03.12: «полностью история голосовых о 3 инструментах … продублировано в тексте»: every event of the day is kept
# with its time, session, level and price (said = it was spoken; an event of the running session found after a restart
# is kept too, unsaid). The page 23.5 shows them as notifications (GET /api/voice/events).
def _journal(event, raw, said):
    import pandas as pd
    day = (pd.Timestamp(raw['fetched_at']).tz_convert('America/New_York') + pd.Timedelta(hours=6)).normalize()
    rec = {k: event[k] for k in ('id', 'instrument', 'session', 'kind', 'sd', 'q', 'profile', 'name', 'side', 'price', 'live', 'tf',
                                  'box', 'text')
           if event.get(k) is not None}
    rec.update(at=event['closed_at'], minute=round((event['closed_at'] - day.timestamp())/60, 2), day=str(day.date()), said=bool(said))
    RUNTIME.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(RUNTIME/'dr_voice_seen.sqlite3', timeout=5)) as db:
        with db:
            db.execute('CREATE TABLE IF NOT EXISTS journal (id TEXT PRIMARY KEY, day TEXT, at REAL, rec TEXT)')
            # a touch said on the minute and confirmed on the M5 close is one notification, the first
            if event.get('said_as') and db.execute('SELECT 1 FROM journal WHERE id = ?', (event['said_as'],)).fetchone(): return
            if said: db.execute('DELETE FROM journal WHERE id = ?', (rec['id'],))
            db.execute('INSERT OR IGNORE INTO journal VALUES (?, ?, ?, ?)', (rec['id'], rec['day'], rec['at'], json.dumps(rec)))


def journal(day=None):
    """The notifications of one trading day (the latest by default), oldest first."""
    if not (RUNTIME/'dr_voice_seen.sqlite3').exists(): return dict(day=day, events=[])
    with closing(sqlite3.connect(RUNTIME/'dr_voice_seen.sqlite3', timeout=5)) as db:
        db.execute('CREATE TABLE IF NOT EXISTS journal (id TEXT PRIMARY KEY, day TEXT, at REAL, rec TEXT)')
        if day is None:
            row = db.execute('SELECT max(day) FROM journal').fetchone()
            day = row[0] if row else None
        rows = db.execute('SELECT rec FROM journal WHERE day = ? ORDER BY at, id', (day,)).fetchall()
    return dict(day=day, events=[json.loads(r[0]) for r in rows])


def _keep(event, raw, said):
    # the «not confirmed yet» moments are notifications only when they were said
    if not said and event['kind'] in ('pre', 'prebreak'): return
    try: _journal(event, raw, said)
    except Exception as exc:
        RUNTIME.mkdir(parents=True, exist_ok=True)
        (RUNTIME/'dr_voice_journal_error.txt').write_text(str(exc), encoding='utf-8')


def observe(inst, raw):
    if _started is None: return
    first = inst not in _primed
    with _levels_lock:
        levels = {k: dict(v, levels=list(v['levels'])) for k, v in _levels.items() if k[0] == inst}
    events = session_events(inst, raw, levels)
    try:
        events += more_events(inst, raw, levels)
    except Exception as exc:
        RUNTIME.mkdir(parents=True, exist_ok=True)
        (RUNTIME/'dr_voice_more_error.txt').write_text(str(exc), encoding='utf-8')
    try:
        import day_profile                                   # the author's day profile (operator 25.11)
        events += day_profile.state(inst, raw)[1]
    except Exception as exc:
        (RUNTIME/'day_profile_error.txt').write_text(str(exc), encoding='utf-8')
    try:
        import hh1                                           # operator 07.12: the 1HH trigger B (lab/hh1.py)
        events += hh1.events(inst)
    except Exception as exc:
        RUNTIME.mkdir(parents=True, exist_ok=True)
        (RUNTIME/'hh1_voice_error.txt').write_text(str(exc), encoding='utf-8')
    prev = _last_poll.get(inst)
    _last_poll[inst] = time.time()
    _primed.add(inst)
    for event in events:
        # Ignore past events at launch/reconnect; never narrate replay or stale cached candles.
        if event['closed_at'] <= _started or not 0 <= time.time()-event['closed_at'] <= 180: _keep(event, raw, False); continue
        # already said on the minute, before the confirming M5 closed on that side
        if event.get('said_as') and _was_seen(event['said_as']): _seen(event['id']); _keep(event, raw, False); continue
        if event['kind'] == 'sd' and not event.get('live') and event['closed_at'] - event.get('period', 300) < _started: _keep(event, raw, False); continue
        if event['kind'] == 'tp':
            # a page level is news only once a poll after it was handed over saw it unreached
            since = event.get('since') or 0
            if event.get('live') and (prev is None or since >= prev): _seen(event['id']); _keep(event, raw, False); continue
            if not event.get('live') and event['closed_at'] - event.get('period', 300) < since: _seen(event['id']); _keep(event, raw, False); continue
        if event.get('live') and first:
            _seen(event['id'])        # already so on the first poll after launch: it may have happened before
            _keep(event, raw, False)
            continue
        if not _seen(event['id']): _queue.put(event); _keep(event, raw, True)
        else: _keep(event, raw, False)


class _Host:
    """Operator 08.12 («с большим запозданием»): one PowerShell kept open with System.Speech loaded, so a phrase starts
    without launching powershell.exe and loading the speech assembly each time (≈1 s). Each phrase is one line of script
    on its stdin: dr_speak.ps1 with the same arguments, then a marker line. If the host is gone, it is started again; if
    it fails, the phrase falls back to a separate powershell.exe as before."""
    def __init__(self): self.p = None
    def _start(self):
        self.p = subprocess.Popen(['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', '-'],
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True,
                                  encoding='utf-8', creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        self.p.stdin.write("[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Speech; '##READY'\n"); self.p.stdin.flush()
        while True:
            line = self.p.stdout.readline()
            if not line: raise RuntimeError('speech host did not start')
            if line.startswith('##READY'): return
    def say(self, args):
        if self.p is None or self.p.poll() is not None: self._start()
        q = lambda a: "'" + str(a).replace("'", "''") + "'"
        cmd = "try { & " + q(ROOT/'dr_speak.ps1') + ' ' + ' '.join(a if a.startswith('-') else q(a) for a in args) + " *> $null; '##OK' } catch { '##ERR ' + ($_ | Out-String).Replace(\"`n\",' ') }\n"
        self.p.stdin.write(cmd); self.p.stdin.flush()
        while True:
            line = self.p.stdout.readline()
            if not line: self.p = None; raise RuntimeError('speech host closed')
            if line.startswith('##OK'): return
            if line.startswith('##ERR'): raise RuntimeError(line[6:].strip()[:500])
_host = _Host()


def _speak():
    try: _host._start()                                  # warm: the first phrase starts at once too
    except Exception: _host.p = None
    while True:
        event = _queue.get()
        try:
            args = ['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
                    '-File', str(ROOT/'dr_speak.ps1'), '-Instrument', event['instrument']]
            if event.get('say'):
                args.extend(['-Say', event['say']])
                if event.get('raw'): args.append('-Raw')       # 1HH (operator 08.12): his own word order, no prefix
            elif event['kind'] == 'sd':
                args.extend(['-StandardDeviation', str(event['sd'])])
            elif event['kind'] == 'profile':
                args.extend(['-Profile', event['profile']])
            elif event['kind'] == 'tp':
                args.extend(['-Percent', str(event['q'])])
            elif event['kind'] != 'activation':
                args.extend(['-Kind', event['kind']])
            if event.get('session') and not event.get('say'): args.extend(['-Session', event['session']])
            try:
                _host.say(args[7:])                       # the arguments after «-File dr_speak.ps1»
                status = dict(ok=True, event=event, via='host', said_at=time.time())
            except Exception as host_exc:
                try:
                    if _host.p: _host.p.kill()
                except Exception: pass
                _host.p = None
                result = subprocess.run(args,
                                        capture_output=True, timeout=30,
                                        creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
                if result.returncode: raise RuntimeError(result.stderr.decode('utf-8', errors='replace')[-500:])
                status = dict(ok=True, event=event, via='process', host_error=str(host_exc)[:300], said_at=time.time())
        except Exception as exc:
            status = dict(ok=False, event=event, error=str(exc))
        RUNTIME.mkdir(parents=True, exist_ok=True)
        (RUNTIME/'dr_voice_status.json').write_text(json.dumps(status), encoding='utf-8')
        _queue.task_done()


def start():
    global _started, _thread
    if _thread and _thread.is_alive(): return
    _started = time.time()
    _primed.clear()
    _thread = threading.Thread(target=_speak, name='female-dr-voice', daemon=True)
    _thread.start()
