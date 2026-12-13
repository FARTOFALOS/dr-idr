"""Proposed meta-test (audit 13.12): the offline tests leave lab/.runtime alone. lab/.runtime holds the operator's live state
(live candles, the voice journal, the 1HH store, the levels tracker); a test that writes synthetic rows there changes what
23.5, the voice and TradingView show on the next start.

Hermetic itself: lab/ (without .runtime and dist) and tests/ are copied into a temporary folder and the tests run there,
with the TradingView bridge forced off (DR_TV_BRIDGE unset, no tv_bridge.json in the copy).

Expected on 13.12.2026: FAIL — tests/passive_live.py writes live/nq_hh1.json (300 synthetic M5 through live._fetch →
hh1.feed), tests/dr_voice.py writes live/dr_voice_seen.sqlite3 (10 synthetic journal rows of 06.11.2026).

Run: python runtime_hermetic.py [test.py ...]      (repo root from DR_IDR_ROOT, else the parent of this file's folder)
"""
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
TESTS = sys.argv[1:] or ['passive_live.py', 'dr_voice.py', 'hh1_rule.py', 'usage235.py', 'trades.py', 'sweeps235.py']
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


env = {k: v for k, v in os.environ.items() if not k.startswith('DR_')}
env.update(PYTHONDONTWRITEBYTECODE='1', PYTHONUTF8='1')
for name in TESTS:
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        shutil.copytree(ROOT / 'lab', t / 'lab', ignore=shutil.ignore_patterns('.runtime', 'dist', '__pycache__'))
        shutil.copytree(ROOT / 'tests', t / 'tests', ignore=shutil.ignore_patterns('__pycache__'))
        r = subprocess.run([sys.executable, '-B', str(t / 'tests' / name)], cwd=t, env=env, capture_output=True, text=True, timeout=600)
        made = sorted(str(p.relative_to(t / 'lab' / '.runtime')) for p in (t / 'lab' / '.runtime').rglob('*') if p.is_file()) \
            if (t / 'lab' / '.runtime').exists() else []
        check(f'{name} passes', r.returncode == 0, (r.stdout + r.stderr).strip().splitlines()[-1:] if r.returncode else '')
        check(f'{name} leaves lab/.runtime alone', not made, made)

for x in bad: print(x)
print(f'runtime_hermetic: ALL GOOD · {ok} checks' if not bad else f'runtime_hermetic: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
