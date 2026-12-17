"""Synthetic RDR sessions in the format of lab/build_boxes.py (boxes_<inst>.npz + boxes_<inst>_meta.json),
for a sensitivity check of studies/tp_null_2026_12_16 (run.py / report.py, unmodified).

World H0: minute increments are symmetric Gaussian with a day volatility factor (AR(1) in log), an intraday U-profile
and a common factor across three instruments. A sign flip of each M5 increment is then an exact symmetry, so the coin
null of run.py is exactly right.
World H1(q): the same increments, plus a planted «memory»: after the confirmation, at the first minute the directed
price touches the IDR edge (u <= 0), with probability q the level turns into support for H minutes: any step that
would take the directed price below u = -0.05 is reflected. Before the touch both worlds are identical (same boxes,
same confirmations, same families).

usage: python3 -I gen.py <out_root> <q> [seed]
writes <out_root>/lab/.runtime/boxes_{nq,es,ym}{.npz,_meta.json} and <out_root>/truth.json (my own measures)."""
import sys, json
from pathlib import Path
import numpy as np
import pandas as pd

out_root, Q = Path(sys.argv[1]), float(sys.argv[2])
SEED = int(sys.argv[3]) if len(sys.argv) > 3 else 20261216
H, BAR = 60, -0.05                     # support lasts H minutes; barrier at u = -0.05
START, FORMED, END = 570, 630, 960     # RDR, day minutes; shift 0
NMIN = END - START                     # 390 minutes, 78 M5
INST = ("NQ", "ES", "YM")
RHO = 0.85                             # common factor share of minute variance across instruments
SIG = 12.0                             # ticks per minute in the box hour at unit day volatility

prof = np.empty(NMIN)
for a, b, v in ((0, 60, 1.0), (60, 120, 0.70), (120, 270, 0.45), (270, 330, 0.55), (330, 390, 0.75)):
    prof[a:b] = v

days = pd.bdate_range("2006-01-02", "2025-12-31")
D = len(days)
rng = np.random.default_rng(SEED)
a = np.empty(D); a[0] = rng.standard_normal()
for i in range(1, D): a[i] = 0.95 * a[i - 1] + np.sqrt(1 - 0.95 ** 2) * rng.standard_normal()
V = np.exp(0.35 * a - 0.35 ** 2 / 2)
common = rng.standard_normal((D, NMIN))
own = rng.standard_normal((len(INST), D, NMIN))
u_support = rng.random((len(INST), D))            # the coin of the planted support, fixed per session

def candles(p):
    """p: minute path of length NMIN+1 -> (close minute, o, h, l, c) int rows of 78 M5."""
    rows = []
    for j in range(NMIN // 5):
        seg = p[5 * j:5 * j + 6]
        rows.append((START + 5 * j + 5, int(np.rint(seg[0])), int(np.rint(seg.max())), int(np.rint(seg.min())), int(np.rint(seg[-1]))))
    return rows

def measure_mine(rows, conf, d, e, w, opp):
    """My own R-before-X measure on M5 rows after the confirming M5 (as scene24.measure, r_before_x=True)."""
    after = [r for r in rows if r[0] > conf]
    dl = [(r[0], (r[3] - e) if d == 1 else (e - r[2]), (r[2] - e) if d == 1 else (e - r[3]), d * (r[4] - e)) for r in after]
    if not dl: return None
    held = not any(c < opp for _, _, _, c in dl)
    xv = max(h for _, _, h, _ in dl); tx = next(T for T, _, h, _ in dl if h == xv)
    pre = [l for T, l, _, _ in dl if T < tx]
    R = min(pre) if pre else None
    return held, (None if R is None else (10 * R) // w), xv / w

truth = dict(q=Q, seed=SEED, sessions=0, confirmed=0, touched=0, supported=0, by_world={})
acc = {k: dict(n=0, held=0, rk_m1_0=0, touch_n=0, touch_hold60=0, touch_reach1=0) for k in ("H0", "H1")}
rt = out_root / "lab" / ".runtime"; rt.mkdir(parents=True, exist_ok=True)
for ii, inst in enumerate(INST):
    meta, chunks, offs = [], [], [0]
    for di, day in enumerate(days):
        inc = SIG * V[di] * prof * (np.sqrt(RHO) * common[di] + np.sqrt(1 - RHO) * own[ii, di])
        p0 = np.concatenate([[100000.0], 100000.0 + np.cumsum(inc)])
        rows0 = candles(p0)
        box = rows0[:12]
        dr_hi, dr_lo = max(r[2] for r in box), min(r[3] for r in box)
        idr_hi, idr_lo = max(max(r[1], r[4]) for r in box), min(min(r[1], r[4]) for r in box)
        if idr_hi <= idr_lo: continue
        conf = None
        for r in rows0[12:]:
            if r[4] > dr_hi: conf = (r[0], 1); break
            if r[4] < dr_lo: conf = (r[0], -1); break
        p1 = p0
        truth["sessions"] += 1
        if conf:
            truth["confirmed"] += 1
            d = conf[1]; e = idr_hi if d == 1 else idr_lo; w = idr_hi - idr_lo
            k0 = conf[0] - START                              # minute index of the confirming close
            x = d * (p0 - e)
            tch = np.flatnonzero(x[k0:] <= 0)
            tau = None if not len(tch) else k0 + int(tch[0])
            if tau is not None: truth["touched"] += 1
            if tau is not None and u_support[ii, di] < Q and tau < NMIN:
                truth["supported"] += 1
                xs = x.copy(); b = BAR * w
                for t in range(tau, NMIN):
                    step = x[t + 1] - x[t]
                    nx = xs[t] + step
                    if t < tau + H and nx < b: nx = 2 * b - nx
                    xs[t + 1] = nx
                p1 = e + d * xs
            opp = d * ((dr_lo if d == 1 else dr_hi) - e)
            for wname, pp in (("H0", p0), ("H1", p1)):
                rr = candles(pp)
                mm = measure_mine(rr, conf[0], d, e, w, opp)
                if mm is None: continue
                held, rk, xu = mm
                A = acc[wname]; A["n"] += 1; A["held"] += held
                A["rk_m1_0"] += bool(held and rk is not None and rk in (-1, 0))
                if tau is not None:
                    xx = d * (pp - e)
                    A["touch_n"] += 1
                    # after the first touch: the next 60 minutes stay above u = -0.25 (a trader's «level held»)
                    A["touch_hold60"] += bool(xx[tau:tau + 61].min() >= -0.25 * w)
                    # after the first touch: +1.0 SD reached before an M5 close beyond the opposite DR
                    seq = [(r[0], d * (r[4] - e), (r[2] - e) if d == 1 else (e - r[3])) for r in rr if r[0] > START + tau]
                    ok = False
                    for _, c, h in seq:
                        if h >= w: ok = True; break
                        if c < opp: break
                    A["touch_reach1"] += ok
        rows = candles(p1)
        meta.append(dict(date=f"{day:%Y-%m-%d}", weekday=int(day.weekday()), session="RDR", dr_high=dr_hi, dr_low=dr_lo,
                         idr_high=idr_hi, idr_low=idr_lo, open=rows[0][1], close=rows[11][4], box="up" if rows[11][4] > rows[0][1] else "down",
                         conf=conf[0] if conf else None, side=conf[1] if conf else 0, fail=None, complete=True))
        chunks.append(np.array(rows, dtype=np.int64).astype(np.int32)); offs.append(offs[-1] + len(rows))
    np.savez_compressed(rt / f"boxes_{inst.lower()}.npz", bars=np.concatenate(chunks), offsets=np.asarray(offs, np.int64))
    info = dict(version="synthetic", instrument=inst, tick=1, sessions={"RDR": [START, FORMED, END]}, boxes=len(meta))
    (rt / f"boxes_{inst.lower()}_meta.json").write_text(json.dumps(dict(info=info, boxes=meta)), encoding="utf-8")
for k, A in acc.items():
    truth["by_world"][k] = dict(A, held_pct=round(100 * A["held"] / A["n"], 2), rk_m1_0_pct=round(100 * A["rk_m1_0"] / A["n"], 2),
                                touch_hold60_pct=round(100 * A["touch_hold60"] / max(1, A["touch_n"]), 2),
                                touch_reach1_pct=round(100 * A["touch_reach1"] / max(1, A["touch_n"]), 2))
(out_root / "truth.json").write_text(json.dumps(truth, indent=1))
print(json.dumps(truth, indent=1))
