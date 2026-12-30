"""Второй способ: те же показы, но исход считает другой код по минутной ленте (market_*), без core.py и run.py.

usage: python -B check.py <рабочая копия с lab/.runtime> <папка с *.npz> <INST> <out.npz>
       python -B check.py --sum <папка с out> <папка с *.npz>

Берутся только место линии (десятые SD) и минута показа. Дорога цены — минутные свечи после подтверждения. Свеча касания здесь
минутная, поэтому вопрос «что было раньше внутри M5» почти исчезает: это и есть проверка главного вывода.
"""
import glob
import json
import os
import sys

import numpy as np

COLS = ("sid", "date", "win", "N", "n", "places", "place_a70", "green", "green_span", "sd_a70", "sd_b70", "A70", "A50", "B70", "B50",
        "low", "low_dr", "broken", "left", "held", "kR", "close", "active_end")
C = {k: i for i, k in enumerate(COLS)}
LINE = ("B70", "B50", "A70", "A50")
OFF = (-5, -4, -3, -2, 0, 2, 3, 4, 5)
SHIFT = {"ADR": 1440, "ODR": 0, "RDR": 0}


def episodes(root, inst):
    base = os.path.join(root, "lab", ".runtime", "market_%s" % inst.lower())
    meta = json.load(open(base + "_meta.json", encoding="utf-8"))["episodes"]
    z = np.load(base + ".npz")
    return meta, z["bars"], z["offsets"]


def outcome(low, high, close, level, step):
    """Линия ниже цены. (минута первого касания или -1, 1 назад на step / 0 за линию на step / 0.5 обе в одной минуте / nan)."""
    hit = np.flatnonzero(low <= level)
    if not len(hit): return -1, np.nan
    t = hit[0]
    if low[t] <= level - step: return t, 0.5 if close[t] >= level + step else 0.0
    if close[t] >= level + step: return t, 1.0
    down, up = low[t + 1:] <= level - step, high[t + 1:] >= level + step
    d = np.argmax(down) if down.any() else 10 ** 9
    u = np.argmax(up) if up.any() else 10 ** 9
    if d == u: return t, np.nan if d == 10 ** 9 else 0.5
    return t, 1.0 if u < d else 0.0


def run(root, folder, inst, out):
    meta, bars, off = episodes(root, inst)
    where = {(e["session"], int(e["date"].replace("-", ""))): i for i, e in enumerate(meta)}
    rows = []
    for S in ("ADR", "ODR", "RDR"):
        disp = np.load(os.path.join(folder, "%s_%s.npz" % (inst, S)))["disp"]
        for did, q in enumerate(disp):
            i = where.get((S, int(q[C["date"]])))
            if i is None: continue
            e = meta[i]; b = bars[off[i]:off[i + 1]]
            sign = 1 if e["direction"] == "long" else -1
            b = b[b[:, 0] <= e["end"]]
            w, edge, seen = e["width"], e["edge"], e["end"] - q[C["left"]]
            hi, lo = (b[:, 2] - edge, b[:, 3] - edge) if sign == 1 else (edge - b[:, 3], edge - b[:, 2])
            cl = sign * (b[:, 4] - edge)
            new = b[:, 0] > seen
            low0 = lo[~new].min() if (~new).any() else 10 ** 9
            now = cl[~new][-1] if (~new).any() else None
            for li, name in enumerate(LINE):
                k = q[C[name]]
                if k != k: continue
                for o in OFF:
                    level, step = (k + o) / 10 * w, w / 2
                    if name[0] == "A":
                        t, r = outcome(lo[new], hi[new], cl[new], level, step); ahead = np.nan if now is None else float(low0 > level and now > level)   # на самом подтверждении минут ещё нет
                    else:
                        t, r = outcome(-hi[new], -lo[new], -cl[new], -level, step); ahead = np.nan
                    rows.append((did, "ADR ODR RDR".split().index(S), li, o, ahead, t >= 0, r))
    np.savez_compressed(out, rows=np.array(rows, float))
    print(inst, len(rows), flush=True)


def total(outs, folder):
    names, lcol = ("B70", "B50", "A70", "A50"), None
    tot = {}
    for p in sorted(glob.glob(os.path.join(outs, "*.npz"))):
        inst = os.path.basename(p)[:-4]
        R = np.load(p)["rows"]
        for si, S in enumerate(("ADR", "ODR", "RDR")):
            L = np.load(os.path.join(folder, "%s_%s.npz" % (inst, S)))["lines"]
            key = {(int(a), int(b), int(c)): j for j, (a, b, c) in enumerate(L[:, :3])}
            A = R[R[:, 1] == si]
            j = np.array([key[(int(a), int(l), int(o))] for a, _, l, o in A[:, :4]])
            m5 = L[j]
            for li, name in enumerate(names):
                g = A[:, 2] == li
                tot.setdefault(name, []).append(np.c_[A[g], m5[g][:, [3, 4, 8]]])
    for name, q in tot.items():
        a = np.concatenate(q)
        zero = a[:, 3] == 0; ah = a[:, 7] == 1
        g = zero & np.isfinite(a[:, 4])
        if name[0] == "A": print(name, "«впереди» совпало у", round(100 * float((a[g, 4] == a[g, 7]).mean()), 2), "% линий из", int(g.sum()))
        z = zero & ah
        print(name, "касание совпало у", round(100 * float((a[z, 5] == a[z, 8]).mean()), 2), "% | дошла: M5", round(100 * float(a[z, 8].mean()), 1), " минуты", round(100 * float(a[z, 5].mean()), 1))
        both = z & (a[:, 8] == 1) & np.isfinite(a[:, 9]) & np.isfinite(a[:, 6])
        print(name, "исход совпал у", round(100 * float((a[both, 6] == a[both, 9]).mean()), 1), "% из", int(both.sum()), "| развернула: M5", round(100 * float(a[both, 9].mean()), 1), " минуты", round(100 * float(a[both, 6].mean()), 1))
        # линия против сдвинутых, как в report.py, но по минутам (без поправки монетки: здесь её почти нечему исправлять)
        n = len(OFF); T = a.reshape(-1, n, a.shape[1]); d = []
        for s in (2, 3, 4, 5):
            c, l, r = OFF.index(0), OFF.index(-s), OFF.index(s)
            S = (T[:, c, 7] == 1) & (T[:, l, 7] == 1) & (T[:, r, 7] == 1)
            v = lambda x: np.nanmean(T[S, x, 6])
            d.append(v(c) - (v(l) + v(r)) / 2)
        print(name, "линия минус сдвинутая, минуты: %+.1f п." % (100 * float(np.mean(d))))


if __name__ == "__main__":
    if sys.argv[1] == "--sum": total(*sys.argv[2:4])
    else: run(*sys.argv[1:5])
