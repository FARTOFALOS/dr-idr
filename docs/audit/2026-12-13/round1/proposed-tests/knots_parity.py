"""Proposed test (audit 13.12): the STD knots of the live tracker / backtest (lab/knots235.py::knots) group levels exactly as
the page draws them (design/sozvezdiya-23-5/src/app.js::stdKnots), on random tick-aligned boxes of NQ, ES and YM.

No server, no browser, no market data: stdKnots, CF_TOL, STD_STEPS, KNOT_ORD, knotOrder, stepName and num are cut out
of app.js and run in node:vm with stdLv / closedBars stubbed (the levels are given; reaching is not compared, it differs
on purpose: the page takes the band lo … hi, the tracker the middle price — knots235 docstring).

Asserts: the same tolerances and steps on both sides; the same groups (price, band, number of sessions, members).
Reports as WARN (exit code unaffected): knot names that differ between the page and the tracker.

Run: python knots_parity.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder; needs node)
"""
import json
import os
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
sys.path.insert(0, str(ROOT / 'lab'))
import knots235  # noqa: E402

bad, warn, ok = [], [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


NODE = r"""
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(process.argv[1], 'utf8');
const line = head => { const i = src.indexOf(head); if (i < 0) throw new Error(head); return src.slice(i, src.indexOf('\n', i)); };
const block = head => { const i = src.indexOf(head); if (i < 0) throw new Error(head); let d = 0;
  for (let j = src.indexOf('{', i); ; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); } };
const code = [line('const CF_TOL ='), line('const STD_STEPS ='), line('const NUMF ='), block('const num = (v, d) =>') + ';',
  line('const stepName ='), line('const KNOT_ORD ='), line('const knotOrder ='), block('function stdKnots(ctx)'),
  'const stdLv = ctx => ctx.lv, closedBars = ctx => [];',
  'this.out = { CF_TOL, STD_STEPS, KNOT_ORD, run: (inst, levels) => { A.inst = inst;',
  "  const lv = levels.map(([k, side, j, p]) => ({ k, j, side, start: 0, from: 0, p, name: (k === 'PREV' ? 'RDR вчера' : k) + ' ' + stepName(j, side > 0) })).sort((a, b) => a.p - b.p);",
  '  return stdKnots({ lv }).map(K => ({ p: K.p, lo: K.lo, hi: K.hi, n: K.n, mem: K.mem, name: K.name })); } };'].join('\n');
const ctx = vm.createContext({ A: {}, Intl, Map, Set, Math, Number, String });
vm.runInContext(code, ctx);
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const res = input.map(([inst, levels]) => ctx.out.run(inst, levels));
process.stdout.write(JSON.stringify({ CF_TOL: ctx.out.CF_TOL, STD_STEPS: ctx.out.STD_STEPS, KNOT_ORD: ctx.out.KNOT_ORD, res }));
"""

rnd = random.Random(1312)
BASE = {'NQ': (21000, 0.25), 'ES': (6000, 0.25), 'YM': (44000, 1.0)}
cases = []
for inst, (base, tick) in BASE.items():
    for _ in range(150):
        levels = []
        for k in ('PREV', 'ADR', 'ODR', 'RDR'):
            lo = base + tick * rnd.randint(-400, 400)
            w = tick * rnd.randint(4, 240)
            levels += [list(q) for q in knots235.grid(k, dict(idrL=lo, idrH=lo + w))]
        cases.append((inst, levels))

r = subprocess.run(['node', '-e', NODE, str(ROOT / 'design/sozvezdiya-23-5/src/app.js')], input=json.dumps(cases),
                   capture_output=True, text=True, encoding='utf-8', timeout=120)
if r.returncode:
    print(r.stderr[-2000:]); sys.exit('FAIL node')
js = json.loads(r.stdout)
check('tolerances equal (CF_TOL == TOL)', {k: float(v) for k, v in js['CF_TOL'].items()} == knots235.TOL, js['CF_TOL'])
check('steps equal (STD_STEPS == STEPS)', tuple(js['STD_STEPS']) == knots235.STEPS, js['STD_STEPS'])
check('name order equal (KNOT_ORD)', js['KNOT_ORD'] == knots235.KNOT_ORD, js['KNOT_ORD'])

n_knots, names_diff, example = 0, 0, None
for (inst, levels), jk in zip(cases, js['res']):
    pk = knots235.knots([tuple(q) for q in levels], knots235.TOL[inst])
    n_knots += len(pk)
    a = [(round(K['p'], 9), K['lo'], K['hi'], K['n'], sorted(f'{q[0]}|{q[1]}|{q[2]}' for q in K['members'])) for K in pk]
    b = [(round(K['p'], 9), K['lo'], K['hi'], K['n'], sorted(K['mem'])) for K in jk]
    if a != b:
        check(f'{inst}: same knots', False, (a[:2], b[:2])); break
    for K, J in zip(pk, jk):
        if knots235.knot_name(K) != J['name']:
            names_diff += 1
            example = example or (knots235.knot_name(K), J['name'])
check(f'same knots on {len(cases)} random days ({n_knots} knots)', not bad and n_knots > 100, n_knots)
if names_diff:
    warn.append(f'WARN knot names differ page vs tracker in {names_diff} of {n_knots} knots, e.g. tracker {example[0]!r} / page {example[1]!r}')

for x in bad + warn: print(x)
print(f'knots_parity: ALL GOOD · {ok} checks' if not bad else f'knots_parity: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
