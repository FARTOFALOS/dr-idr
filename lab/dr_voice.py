"""Local speech of a session's DR on the minute data (operator 24.11: «мгновенно, каждую минуту»).

The minute poll (live.py) brings the closed M5 and the forming one. What the method fixes on an M5 close stays on the
close: the activation (the first M5 close beyond the DR) and the break (an M5 close beyond the opposite DR) are said
when that M5 has closed, i.e. on the first poll after its close. Before that the forming M5 may already trade beyond
the level; the minute then says so as «not confirmed, wait for the close» — never as an activation or a break.
Reaches are by the extreme, not the close: 0.5 and 1 SD from the IDR edge (0.7 SD removed 04.12: the operator meant the
blue 70 % line, not a 0.7 SD step),
and the levels 70 % / 50 % of the window's sessions that the page 23.5 shows (tp235.js::tpLevels, handed over by
POST /api/voice/levels). Each event is said once (lab/.runtime/live/dr_voice_seen.sqlite3).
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
        for x in (req.get('levels') or [])[:4]:
            q, p = int(x['q']), float(x['price'])
            if q not in (70, 50): raise ValueError('level q')
            levels.append((q, p, keep.get((q, p), now)))
        _levels[(inst, session)] = dict(side=side, edge=edge, width=width, levels=levels)
    try:   # prototype 02.12.2026: the same levels to TradingView «Dark» (lab/tv_bridge.py; off unless configured)
        import tv_bridge
        tv_bridge.on_levels(inst, session, side, edge, width, levels)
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
    rec = {k: event[k] for k in ('id', 'instrument', 'session', 'kind', 'sd', 'q', 'profile', 'name', 'side', 'price', 'live')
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
        import day_profile                                   # the author's day profile (operator 25.11)
        events += day_profile.state(inst, raw)[1]
    except Exception as exc:
        (RUNTIME/'day_profile_error.txt').write_text(str(exc), encoding='utf-8')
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


def _speak():
    while True:
        event = _queue.get()
        try:
            args = ['powershell.exe', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
                    '-File', str(ROOT/'dr_speak.ps1'), '-Instrument', event['instrument']]
            if event['kind'] == 'sd':
                args.extend(['-StandardDeviation', str(event['sd'])])
            elif event['kind'] == 'profile':
                args.extend(['-Profile', event['profile']])
            elif event['kind'] == 'tp':
                args.extend(['-Percent', str(event['q'])])
            elif event['kind'] != 'activation':
                args.extend(['-Kind', event['kind']])
            result = subprocess.run(args,
                                    capture_output=True, timeout=30,
                                    creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            if result.returncode: raise RuntimeError(result.stderr.decode('utf-8', errors='replace')[-500:])
            status = dict(ok=True, event=event)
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
