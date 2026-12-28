"""Pools run.py outputs: excess = real - null in percentage points, 95 % CI by resampling trading dates.
usage: python3 -B report.py out1.json out2.json ..."""
import sys, json, numpy as np
R = [json.load(open(p)) for p in sys.argv[1:]]
M = ["held", "R_in_W1W2", "place_mass", "place_in_window", "reach70", "reach50"]
rng = np.random.default_rng(20261216)
def stat(rs, metric, null):
    dates = sorted({d for r in rs for d in r["dates"]}); ix = {d: n for n, d in enumerate(dates)}
    a = np.zeros((len(dates), 4))
    for r in rs:
        for d, ms in r["dates"].items():
            for j, arm in ((0, "real"), (2, null)):
                c = ms.get(metric, {}).get(arm)
                if c: a[ix[d], j:j+2] += c
    f = lambda s: 100 * (s[..., 0] / s[..., 1] - s[..., 2] / s[..., 3])
    s = a.sum(0)
    bs = [f(a[rng.integers(0, len(a), len(a))].sum(0)) for _ in range(4000)]
    return 100*s[0]/s[1], 100*s[2]/s[3], f(s), *np.percentile(bs, [2.5, 97.5]), int(s[1])
for S in ("RDR", "ODR"):
    rs = [r for r in R if r["session"] == S]
    if not rs: continue
    print(f"== {S}  families={sum(r['families'] for r in rs)}  train={sum(r['train'] for r in rs)}  test={sum(r['test'] for r in rs)}  places={sum(r['places'] for r in rs)}  excluded={sum(r['incomplete'] for r in rs)}")
    for m in M:
        for null in ("coin", "nbr"):
            re, nu, ex, lo, hi, n = stat(rs, m, null)
            per = " ".join(f"{r['inst']}{stat([r], m, null)[2]:+.1f}" for r in rs)
            print(f"{m:16s} {null:4s} real {re:5.1f}  null {nu:5.1f}  excess {ex:+5.1f} [{lo:+5.1f}; {hi:+5.1f}]  n={n:5d}  {per}")
