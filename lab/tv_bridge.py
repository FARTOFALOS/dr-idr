"""Bridge 23.5 → TradingView Desktop (operator 02.12.2026: the layout «Dark» JQAY3Tb6; 07.12: BASE kUwtVNuo too).

The page 23.5 is the initiator, TradingView is passive. dr_voice.set_levels (POST /api/voice/levels from
tp235.js::tpVoice) calls on_levels; the levels 70 % / 50 % are sent to TradingView only when they appeared, changed, or
the instrument's session changed, or price touched one (then the whole line turns dashed, as on 23.5). At the session end (SESS end of app.js) one timer removes them; nothing else does — a DR break
and an empty list within the session leave them (operator 07.12). Nothing polls TV.
The receiver is tv-palette/tools/push-levels.mjs (node, CDP 9222): it writes only into windows of the configured layouts.

Off unless lab/.runtime/tv_bridge.json has "enabled": true or DR_TV_BRIDGE=1. Config keys: enabled, node, script,
layout_ids, color. Errors go to lab/.runtime/live/tv_bridge.log only: 23.5 and the voice never depend on the bridge.
"""
import datetime as dt
import json
import os
import queue
import subprocess
import threading
import time
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / '.runtime' / 'tv_bridge.json'
LOG = ROOT / '.runtime' / 'live' / 'tv_bridge.log'
ET = ZoneInfo('America/New_York')
DEFAULTS = dict(enabled=False, node='node', script=r'C:\Users\Admin\Claude\tv-palette\tools\push-levels.mjs',
                layout_ids=['JQAY3Tb6'], color='#2F8CFF')       # color = TP_BLUE of design/sozvezdiya-23-5/src/tp235.js
# app.js SESS, minutes of the ET day (ADR starts the evening before)
SESS = dict(ADR=(-270, 120), ODR=(180, 510), RDR=(570, 960))
NO_TARGET_RETRY = 300    # «Dark» not open: an identical page push retries at most every 5 min

_lock = threading.Lock()
_sent = {}       # instrument -> signature last delivered
_session = {}    # instrument -> session key last delivered
_no_target = {}  # instrument -> time of the last 'no-target'
_timers = {}     # instrument -> session-end timer
_touched = set() # (instrument, session, q, price): a touch is never undone within the session, whatever page says less
_prior = {}      # instrument -> (session, earlier windows' reached levels last told by a page that knows them)
_queue = queue.Queue()
_worker = None


def _cfg():
    c = dict(DEFAULTS)
    try:
        c.update(json.loads(CONFIG.read_text(encoding='utf-8')))
    except FileNotFoundError:
        pass
    except Exception as e:
        _log(f'config unreadable: {e}')
    if os.environ.get('DR_TV_BRIDGE') == '1':
        c['enabled'] = True
    return c


def _log(msg):
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with LOG.open('a', encoding='utf-8') as f:
            f.write(time.strftime('%Y-%m-%d %H:%M:%S ') + msg + '\n')
    except Exception:
        pass


def _session_bounds(session, now=None):
    """Start and end (unix s) of the latest occurrence of the session that has started by now."""
    a, b = SESS[session]
    now = now or dt.datetime.now(ET)
    for back in range(-1, 4):       # -1: the ADR that started this evening belongs to tomorrow's ET day
        day = (now - dt.timedelta(days=back)).replace(hour=0, minute=0, second=0, microsecond=0)
        start = day + dt.timedelta(minutes=a)
        if start <= now:
            return int(start.timestamp()), int((day + dt.timedelta(minutes=b)).timestamp())
    raise ValueError('session start')


def _sd(price, side, edge, width):
    v = round(side * (price - edge) / width, 2)
    return '0' if abs(v) < 1e-9 else ('+' if v > 0 else '−') + (f'{abs(v):.1f}' if abs(v * 10 - round(v * 10)) < 1e-6 else f'{abs(v):.2f}')


def on_levels(inst, session, side, edge, width, levels, hits=None, prior=None):
    """levels: [(q, price, since)] as dr_voice keeps them; hits: {(q, price): touched}; prior: [(window, q, price)] — the
    levels of an earlier pullback window price already reached (operator 07.12 night: «пускай тускло, но … светятся»),
    drawn dim and named by the window. Never raises."""
    hits = hits or {}
    # prior None: a page built before 07.12 night (no field) — keep the session's last known ones, so an old open tab and a
    # new one never take turns removing and drawing them
    with _lock:
        if prior is None:
            last = _prior.get(inst)
            prior = list(last[1]) if last and last[0] == session else []
        else:
            prior = [(str(w), int(q), round(float(p), 2)) for w, q, p in prior]
            _prior[inst] = (session, tuple(prior))
    with _lock:
        for q, p, _ in levels:
            if hits.get((q, p)):
                _touched.add((inst, session, int(q), round(float(p), 2)))
    hit = lambda q, p: (inst, session, int(q), round(float(p), 2)) in _touched
    try:
        c = _cfg()
        if not c['enabled']:
            return
        start, end = _session_bounds(session)
        if time.time() >= end:
            levels, prior = [], []     # operator 02.12: after the session's end its lines go, even if the page still shows them
        elif not levels:
            # operator 07.12 (later): «50-70 не удаляется, даже если DR сломан … остаются до конца временного окна» — within
            # the session an empty list never takes lines down (a page built before that day still sends one after the
            # break); only the session end does (_session_ended)
            with _lock:
                prev = _sent.get(inst)
            if prev and prev[0] == session and prev[1]:
                _log(f'{inst} {session}: empty list within the session, lines stay to its end')
                return
        sig = (session, tuple(sorted((int(q), round(float(p), 2), hit(q, p)) for q, p, _ in levels)), tuple(sorted(prior)))
        with _lock:
            if _sent.get(inst) == sig:
                if not (inst in _no_target and time.time() - _no_target[inst] > NO_TARGET_RETRY):
                    _log(f'{inst} {session}: same levels, nothing sent')
                    return
            _sent[inst] = sig
        payload = dict(layout_ids=c['layout_ids'], instrument=inst, session=session, start=start, color=c['color'],
                       levels=[dict(q=int(q), price=round(float(p), 2), sd=_sd(float(p), side, edge, width),
                                    hit=hit(q, p)) for q, p, _ in levels]
                       + [dict(q=q, price=p, sd=_sd(p, side, edge, width), hit=True, w=w) for w, q, p in prior])
        _enqueue(inst, payload, c)
        _arm_end_timer(inst, session, end)
    except Exception as e:
        _log(f'on_levels error: {e!r}')


def _arm_end_timer(inst, session, end):
    with _lock:
        old = _timers.pop(inst, None)
        if old: old.cancel()
        delay = end - time.time()
        if delay <= 0: return
        t = threading.Timer(delay, _session_ended, args=(inst, session))
        t.daemon = True
        _timers[inst] = t
        t.start()


def _session_ended(inst, session):
    c = _cfg()
    with _lock:
        if (_sent.get(inst) or (None,))[0] != session:
            return                                  # a newer session already replaced the lines
        _sent[inst] = (session, ())
    _log(f'{inst} {session}: session ended, removing lines')
    _enqueue(inst, dict(layout_ids=c['layout_ids'], instrument=inst, session=session, start=0, color=c['color'], levels=[]), c)


def _enqueue(inst, payload, c):
    global _worker
    _queue.put((inst, payload, c))
    with _lock:
        if _worker is None or not _worker.is_alive():
            _worker = threading.Thread(target=_work, daemon=True, name='tv-bridge')
            _worker.start()


def _work():
    """One push at a time (the receiver keeps its line ids in one file); the HTTP request never waits for it."""
    while True:
        inst, payload, c = _queue.get()
        try:
            r = subprocess.run([c['node'], c['script']], input=json.dumps(payload), capture_output=True, text=True,
                               encoding='utf-8', timeout=60, cwd=str(Path(c['script']).parent.parent),
                               creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            line = (r.stdout.strip().splitlines() or [''])[-1]
            _log(f"{inst} {payload['session']} {[(x['q'], x['price'], 'hit' if x['hit'] else '') for x in payload['levels']]} -> rc {r.returncode} {line}"
                 + (f' stderr: {r.stderr.strip()[-300:]}' if r.returncode else ''))
            status = json.loads(line).get('status') if line.startswith('{') else None
            with _lock:
                if status == 'ok':
                    _session[inst] = payload['session']
                    _no_target.pop(inst, None)
                elif status == 'no-target':
                    _no_target[inst] = time.time()
                else:
                    _sent.pop(inst, None)          # failed: the next page push retries
        except Exception as e:
            _log(f'{inst} push error: {e!r}')
            with _lock:
                _sent.pop(inst, None)
