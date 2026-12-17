"""Proposed test (audit 13.12): /api/health keeps the fields watchdog-dr-lab-23-5.ps1 decides on (every 2 min it restarts
the server 8735 when it does not answer, or runs outdated code / history): workspace, source_revision,
current_source_revision, data_revision, current_data_revision. A refactor of the health answer would otherwise make the
watchdog restart a healthy server every 2 minutes, or never restart an outdated one — and no test would see it.

Hermetic: lab/ (without .runtime and dist) and contract/ are copied into a temporary folder; its lab/server.py starts
with --data demo (no market data; the demo base and the server log go to the copy's lab/.runtime) on a free port of
127.0.0.1; /api/health is read once; the server is stopped. No other route is read (/api/clusters would start
lab/tv_clusters.mjs → TradingView).

Run: python health_watchdog.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder)
"""
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


TMP = tempfile.TemporaryDirectory()
COPY = Path(TMP.name)
shutil.copytree(ROOT / 'lab', COPY / 'lab', ignore=shutil.ignore_patterns('.runtime', 'dist', '__pycache__'))
shutil.copytree(ROOT / 'contract', COPY / 'contract', ignore=shutil.ignore_patterns('__pycache__'))
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]
env = {k: v for k, v in os.environ.items() if not k.startswith('DR_')}
env.update(PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1')
p = subprocess.Popen([sys.executable, '-B', 'server.py', '--data', 'demo', '--port', str(port)], cwd=COPY / 'lab', env=env,
                     stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True)
try:
    h, hdr = None, ''
    for _ in range(120):
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{port}/api/health', timeout=5) as r:
                h, hdr = json.loads(r.read()), r.headers.get('X-DR-Lab-Contract', '')
            break
        except OSError:
            if p.poll() is not None: break
            time.sleep(0.5)
    check('the demo server answers /api/health', h is not None, (p.stderr.read()[-400:] if p.poll() is not None else 'no answer'))
    h = h or {}
    for k in ('workspace', 'source_revision', 'current_source_revision', 'data_revision', 'current_data_revision'):
        check(f'health has {k}', k in h, sorted(h))
    check('a fresh server runs its current code', h.get('source_revision') == h.get('current_source_revision'))
    check('a fresh server runs its current data', h.get('data_revision') == h.get('current_data_revision'))
    check('workspace is the working copy the server runs from (the watchdog leaves another copy alone)',
          Path(h.get('workspace', '/nonexistent')).resolve() == COPY.resolve(), h.get('workspace'))
    check('health is a declared SERVICE surface', 'profile=SERVICE' in hdr, hdr)
finally:
    p.terminate()
    try: p.wait(10)
    except subprocess.TimeoutExpired: p.kill(); p.wait()
check('the server stopped', p.poll() is not None)
TMP.cleanup()

for x in bad: print(x)
print(f'health_watchdog: ALL GOOD · {ok} checks' if not bad else f'health_watchdog: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
