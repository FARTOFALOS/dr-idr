"""Proposed test (audit 13.12): the committed page of 23.5 (lab/dist/23-5) is exactly what its sources build, hermetically: the
sources (design/sozvezdiya-23-5/src) and the compiled page registry (contract/build/page_registry.json) are copied into
a temporary tree and built there by their own build.py — lab/dist in the repository is not written.

Asserts: index.html, d24.js and usage/index.html equal the committed ones byte for byte; every module of src is in the
build; no template mark is left; the page embeds the registry hash of contract/build; the built script parses (node).

Run: python page235_build.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder; node optional)
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


SRC = ROOT / 'design' / 'sozvezdiya-23-5' / 'src'
with tempfile.TemporaryDirectory() as tmp:
    t = Path(tmp)
    shutil.copytree(SRC, t / 'design' / 'sozvezdiya-23-5' / 'src')
    (t / 'contract' / 'build').mkdir(parents=True)
    shutil.copy2(ROOT / 'contract' / 'build' / 'page_registry.json', t / 'contract' / 'build')
    r = subprocess.run([sys.executable, '-B', str(t / 'design' / 'sozvezdiya-23-5' / 'src' / 'build.py')], capture_output=True, text=True, timeout=120)
    check('build.py runs', r.returncode == 0, r.stderr[-500:])
    out = t / 'lab' / 'dist' / '23-5'
    for name in ('index.html', 'd24.js', 'usage/index.html'):
        a, b = (out / name), (ROOT / 'lab' / 'dist' / '23-5' / name)
        check(f'{name} equals the committed build', a.exists() and a.read_bytes() == b.read_bytes())
    js = (out / 'd24.js').read_text(encoding='utf-8')
    page = (out / 'index.html').read_text(encoding='utf-8')
    for f in sorted(SRC.glob('*.js')):
        if f.name == 'app.js': continue
        first = next(x for x in f.read_text(encoding='utf-8').splitlines() if x.strip())
        check(f'module {f.name} is in the build', first in js)
    left = sorted(set(re.findall(r'/\*__[A-Z0-9]+__\*/', js + page)))
    check('no template mark left', not left, left)
    h = json.loads((ROOT / 'contract' / 'build' / 'page_registry.json').read_text(encoding='utf-8'))['registry_hash']
    check(f'the page embeds registry hash {h}', f'"registry_hash":"{h}"' in js.replace(' ', ''))
    node = shutil.which('node')
    if node:
        r = subprocess.run([node, '--check', str(out / 'd24.js')], capture_output=True, text=True, timeout=60)
        check('d24.js parses (node --check)', r.returncode == 0, r.stderr[-300:])

for x in bad: print(x)
print(f'page235_build: ALL GOOD · {ok} checks' if not bad else f'page235_build: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
