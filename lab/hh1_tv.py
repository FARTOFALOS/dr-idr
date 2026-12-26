"""1HH → TradingView Desktop (operator 08.12.2026).

«чтобы эта линия … шла … не в бесконечность … до торгующегося момента … плюс … минут 15 … динамически … пока она
валидна … жирной, и соответствующего цвета … сразу же автоматически». lab/hh1.py::tv_lines gives the setups in play (the
first A of the third bar seen, the third bar not over); live.py calls `update(inst)` on the first poll of every minute
(and so right after the minute that made A has closed). A change of the set, or of its right end (the next minute), is
pushed to tv-palette/tools/push-hh1.mjs — the same switch and layouts as the 70 / 50 bridge (lab/tv_bridge.py config:
lab/.runtime/tv_bridge.json «enabled», «layout_ids», «node»). An empty set after a non-empty one removes the lines.
Errors go to lab/.runtime/live/tv_bridge.log only; 23.5 and the voice never depend on it.
"""
import json
import queue
import subprocess
import threading
import time
from pathlib import Path

import hh1
import tv_bridge

SCRIPT = Path(r'C:\Users\Admin\Claude\tv-palette\tools\push-hh1.mjs')
_lock = threading.Lock()
_sent = {}          # instrument -> last delivered signature
_queue = queue.Queue()
_worker = None
last = {}           # instrument -> {at, ms, status} of the last push (speed, operator 08.12)


def update(inst, now=None):
    try:
        c = tv_bridge._cfg()
        if not c['enabled']: return
        lines = hh1.tv_lines(inst, now)
        sig = tuple((x['text'], x['level'], x['start'], x['end'], x['side']) for x in lines)
        with _lock:
            if _sent.get(inst, ()) == sig: return
            _sent[inst] = sig
        _queue.put((inst, dict(layout_ids=c['layout_ids'], instrument=inst, lines=lines), c, time.time()))
        _ensure_worker()
    except Exception as e:
        tv_bridge._log(f'hh1 update error: {e!r}')


def _ensure_worker():
    global _worker
    with _lock:
        if _worker is None or not _worker.is_alive():
            _worker = threading.Thread(target=_work, daemon=True, name='tv-hh1')
            _worker.start()


def _work():
    while True:
        inst, payload, c, queued = _queue.get()
        try:
            t0 = time.time()
            r = subprocess.run([c['node'], str(SCRIPT)], input=json.dumps(payload), capture_output=True, text=True, encoding='utf-8',
                               timeout=60, cwd=str(SCRIPT.parent.parent), creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            line = (r.stdout.strip().splitlines() or [''])[-1]
            status = json.loads(line).get('status') if line.startswith('{') else None
            last[inst] = dict(at=time.time(), ms=round((time.time() - t0) * 1000), wait_ms=round((t0 - queued) * 1000), status=status)
            tv_bridge._log(f"hh1 {inst} {[(x['text'], x['level']) for x in payload['lines']]} -> rc {r.returncode} {line[:300]}"
                           + (f' stderr: {r.stderr.strip()[-300:]}' if r.returncode else ''))
            if status not in ('ok', 'no-target'):
                # audit 13.12: «not known what TradingView shows» (None), not «nothing sent» (no key): the next set is
                # pushed whatever it is, an empty one too, so the lines of the last good push do not stay on the chart
                with _lock: _sent[inst] = None
        except Exception as e:
            tv_bridge._log(f'hh1 {inst} push error: {e!r}')
            with _lock: _sent[inst] = None
