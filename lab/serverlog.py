"""Persistent journal of the local server (operator 09.12: 23.5 «часто перестаёт отвечать», and nothing kept why).

lab/.runtime/logs/server-<port>.log, appended across restarts, rotated at 5 MB x 5, every line with local time:
start / stop with pid and revisions, every request that failed or took longer than SLOW seconds, tracebacks,
uncaught errors of background threads, and a stack dump of any request still running after HUNG seconds (the
evidence of a hang). Hard crashes of the interpreter go to server-<port>.fault.log (faulthandler). No market data,
no request bodies: only paths, statuses and durations.
"""
import faulthandler
import logging
import logging.handlers
import os
import sys
import threading
import time
import traceback
from pathlib import Path

SLOW = 3.0       # seconds: a request this long is written down
HUNG = 20.0      # seconds: a request this long gets its stack dumped once
LOG = logging.getLogger('drlab.server')
_active = {}     # thread id -> [path, started, dumped]
_lock = threading.Lock()
_fault_file = None
_stats = {}     # path -> [requests, seconds] since the last load line
DISCONNECT = (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)


def setup(port, runtime):
    global _fault_file
    logs = Path(runtime) / 'logs'
    logs.mkdir(parents=True, exist_ok=True)
    h = logging.handlers.RotatingFileHandler(logs / f'server-{port}.log', maxBytes=5_000_000, backupCount=5, encoding='utf-8')
    h.setFormatter(logging.Formatter('%(asctime)s %(levelname)s %(message)s'))
    LOG.addHandler(h)
    LOG.setLevel(logging.INFO)
    _fault_file = open(logs / f'server-{port}.fault.log', 'a', encoding='utf-8')
    _fault_file.write(f'--- {time.strftime("%Y-%m-%d %H:%M:%S")} pid {os.getpid()}\n'); _fault_file.flush()
    faulthandler.enable(_fault_file, all_threads=True)

    def thread_hook(args):
        if args.exc_type in DISCONNECT: return
        LOG.error('thread %s died: %s', getattr(args.thread, 'name', '?'),
                  ''.join(traceback.format_exception(args.exc_type, args.exc_value, args.exc_traceback)).rstrip())
    threading.excepthook = thread_hook
    sys.excepthook = lambda t, v, tb: LOG.critical('uncaught: %s', ''.join(traceback.format_exception(t, v, tb)).rstrip())
    threading.Thread(target=_watch, name='serverlog-watch', daemon=True).start()


def begin(path):
    with _lock: _active[threading.get_ident()] = [path, time.monotonic(), False]


def end(path, status, method='GET'):
    with _lock: item = _active.pop(threading.get_ident(), None)
    took = time.monotonic() - item[1] if item else 0.0
    with _lock:
        s = _stats.setdefault(path, [0, 0.0]); s[0] += 1; s[1] += took
    if took >= SLOW or (status and status >= 500):
        LOG.warning('%s %s -> %s in %.1f s', method, path, status, took)


def error(path, exc):
    if isinstance(exc, DISCONNECT):
        LOG.info('client left before the answer: %s (%s)', path, type(exc).__name__)
    else:
        LOG.error('%s failed:\n%s', path, ''.join(traceback.format_exception(exc)).rstrip())


def _watch():
    beat = last = time.monotonic()
    while True:
        time.sleep(5)
        now = time.monotonic()
        if now - beat > 60:   # the process was frozen (sleep of the laptop or a stall of the whole interpreter)
            LOG.info('woke after %.0f s without a beat (sleep or a stall)', now - beat)
        beat = now
        if now - last >= 60:
            # one line a minute: how many requests and how many request-seconds each route took (the load behind slowness)
            with _lock:
                stats = sorted(_stats.items(), key=lambda kv: -kv[1][1]); _stats.clear()
            if stats:
                LOG.info('load %.0f s: %d requests, %.0f request-s, threads %d; %s', now - last, sum(v[0] for _, v in stats),
                         sum(v[1] for _, v in stats), threading.active_count(),
                         ', '.join(f'{p} {n}x{s / n:.1f}s' for p, (n, s) in stats[:6]))
            last = now
        frames = sys._current_frames()
        with _lock:
            items = [(tid, v) for tid, v in _active.items() if not v[2] and now - v[1] >= HUNG]
            for _, v in items: v[2] = True
            busy = len(_active)
        for tid, (path, started, _) in items:
            stack = ''.join(traceback.format_stack(frames[tid])) if tid in frames else '(thread gone)'
            LOG.warning('request %s running %.0f s (%d active); its stack:\n%s', path, now - started, busy, stack.rstrip())
