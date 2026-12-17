"""Proposed test (audit 13.12): the current base of 23.5, TP-2.0 (lab/tp11.py), equals its reference twins written from the
definition in the machine contract (lab/contract.py::ref_tp_regions / ref_tp_clock / ref_tp_bands / ref_tp_xbands) on
random synthetic families — offline, without the session base. Today the two are compared only on real data
(contract.py at runtime, tests/ant235.py on one family), so a change of either one is not caught on a clean checkout.

Asserts: need(N) = max(4, ceil(0.05 N)); the bunch / band rule (regions) on random counts; the clock of T (cells, bunches,
median, 70 %, windows BEFORE / W1 / W2 / LATE) for random families and family sizes N ≥ |T|; the price places of the
pullback (bands, 0.1 SD) and of the tops X (xbands, 0.2 SD, without the last cell).

Run: python tp11_parity.py            (repo root from DR_IDR_ROOT, else the parent of this file's folder)
"""
import math
import os
import random
import sys
from pathlib import Path

ROOT = Path(os.environ.get('DR_IDR_ROOT') or Path(__file__).resolve().parents[1])
sys.path.insert(0, str(ROOT / 'lab'))
import contract as C  # noqa: E402
import tp11  # noqa: E402

bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


rnd = random.Random(2312)
check('version tp-2.0', tp11.VERSION == 'tp-2.0', tp11.VERSION)
check('need(N) = max(4, ceil(0.05 N)) for N = 0 … 2000', all(tp11.need(n) == C.ref_tp_need(n) == max(4, math.ceil(0.05 * n)) for n in range(2001)))

diff = next((c for c in ([rnd.choice([0, 0, 1, 2, 3, 5, 8]) for _ in range(rnd.randint(0, 30))] for _ in range(20000))
             if tp11.regions(c) != C.ref_tp_regions(c)), None)
check('regions = reference on 20 000 random count rows', diff is None, diff)


def family(n_t):
    """T: n_t members with R known (clustered in time), unknown or none; RDR: formed 630, end 960."""
    centres = [rnd.uniform(645, 950) for _ in range(rnd.randint(1, 3))]
    out = []
    for _ in range(n_t):
        s = rnd.choices(['known', 'unknown', 'none'], [8, 1, 1])[0]
        t = int(min(954, max(645, rnd.gauss(rnd.choice(centres), rnd.uniform(5, 60))))) if s == 'known' else None
        out.append(dict(R=dict(s=s, t=t)))
    return out


keys = ('N', 'known', 'unknown', 'none', 'cells', 'bunches', 'median', 'p70', 'windows', 'need', 'n_base')
first = None
for i in range(3000):
    T_ = family(rnd.randint(0, 160))
    n_base = len(T_) + rnd.randint(0, 200)
    a = tp11.windows(T_, 630, 1, 960, n_base)
    b = C.ref_tp_clock([m['R'] for m in T_], 630, 1, 960, n_base)
    if any(a[k] != b[k] for k in keys):
        first = (i, [k for k in keys if a[k] != b[k]]); break
check('clock of T (windows) = reference on 3 000 random families', first is None, first)


def points(n_s, b_hi, most=4):
    """[(k, b, session)]: a pullback session may occupy several cells; a session has one top X (most=1)."""
    pts = []
    for s in range(n_s):
        for _ in range(rnd.randint(1, most)):
            pts.append((int(rnd.gauss(rnd.choice([-8, 3, 15]), 4)), rnd.randint(0, b_hi), f's{s}'))
    return pts


strip = lambda r: dict(zones=[{k: v for k, v in z.items() if k != 'apex_D'} for z in r['zones']], residual=r['residual'], need=r['need'])
first = None
for i in range(3000):
    n_s, b_hi = rnd.randint(0, 120), rnd.randint(1, 20)
    n_f, lo = n_s + rnd.randint(0, 100), rnd.randint(0, 3)
    for name, f, g, most in (('bands', tp11.bands, C.ref_tp_bands, 4), ('xbands', tp11.xbands, C.ref_tp_xbands, 1)):
        pts = points(n_s, b_hi, most)
        if strip(f(pts, n_f, lo, b_hi)) != strip(g(pts, n_f, lo, b_hi)):
            first = (name, i); break
    if first: break
check('bands and xbands = reference on 3 000 random window families', first is None, first)

for x in bad: print(x)
print(f'tp11_parity: ALL GOOD · {ok} checks' if not bad else f'tp11_parity: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
