"""Proposed test (audit 13.12): every /api route of lab/server.py is declared in the machine contract, and every /api route
the pages call is declared (AGENTS.md hard rule 9: a route change updates contract/registry/60-surfaces.yaml).

Offline, read-only: reads lab/server.py, contract/build/registry.json and design/*/src/*.js; asks lab/contract.py which
header each server route would get. Needs no market data, no server, no browser.

Run: python routes_declared.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder)
Expected on 13.12.2026: FAIL — /api/clusters, /api/hh1, /api/voice/events are served but not declared.
"""
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
sys.path.insert(0, str(ROOT / 'lab'))
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


src = (ROOT / 'lab' / 'server.py').read_text(encoding='utf-8')
served = set(re.findall(r"'(/api/[A-Za-z0-9/_-]+)'", src)) - {'/api/'}
reg = json.loads((ROOT / 'contract' / 'build' / 'registry.json').read_text(encoding='utf-8'))['registry']
declared = {s['route'] for s in reg['surfaces']}
check('server answers at least one /api route', len(served) > 0)
check('every served route is declared', not served - declared, sorted(served - declared))
check('every declared route is served', not declared - served, sorted(declared - served))

called = {}
for f in sorted(ROOT.glob('design/*/src/*.js')):
    for r in re.findall(r"['\"`](/api/[A-Za-z0-9/_-]+)", f.read_text(encoding='utf-8')):
        called.setdefault(r.rstrip('/'), set()).add(f'{f.parent.parent.name}/{f.name}')
for r, files in sorted(called.items()):
    check(f'page call {r} ({", ".join(sorted(files))}) is declared', r in declared)
    check(f'page call {r} is served', r in served)

import contract  # noqa: E402  (the server's own header function)
for r in sorted(served):
    h = contract.header_for(r)
    check(f'header of {r} is not UNDECLARED', 'UNDECLARED' not in h, h)

print(f'routes_declared: served {len(served)} · declared {len(declared)} · page calls {len(called)}')
for b in bad: print(b)
print(f'ALL GOOD · {ok} checks' if not bad else f'{len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
