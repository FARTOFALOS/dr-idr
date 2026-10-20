"""`zone-tree-1`: the conditional candidate R4 of studies/r_pre_x_2026_10_21, exactly as its README declared it before
counting. Research only; zone-map-3 (lab/zonemap24.py) is not changed.

The same grid (0.1 SD x 15 minutes), the same density D (the 3 x 3 sum of zone-map-3), the same 8-neighbourhood and the
same minimum support max(4, ceil(0.05 N)):
- levels lambda = 1 .. max D; a component of {D >= lambda} is alive when it holds at least the support in sessions;
- a node goes on up the levels while it holds one alive component; when it holds two or more, it ends and each alive
  component is a new node born at that level; with none it ends;
- the stability of a node (its excess of mass) = the sum of its sessions over the levels of its life;
- selection as HDBSCAN's `eom`: bottom up, a node is taken when its stability is at least the sum of the stabilities
  taken below it; the root is never taken;
- the zone of a taken node = its component at its birth level.
Deviation from the README's wording, recorded there: the README called «the roots» the alive components at lambda = 1.
HDBSCAN's root is the whole set; read literally, two islands already apart at lambda = 1 would both be roots and give no
zone, against «как eom у HDBSCAN». Here the root is the whole grid at lambda = 0: one alive component at lambda = 1
continues it (not taken), two or more are its children (taken by eom). A family whose density never splits into two
alive parts gets no zone - a consequence of the declared rule.

    python -B studies/r_pre_x_2026_10_21/tree.py      # synthetic checks
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "lab"))
import zonemap24 as Z  # noqa: E402

VERSION = "zone-tree-1"


def tree_map(points, N, b_lo, b_hi, literal=False):
    """points: [(k, b, session_id)], with multiplicity for resampled maps; N: the family. Same output shape as
    zonemap24.zone_map (zones with cells, members, n, price, time; the residual). literal=True reads the README's
    wording to the letter (the alive components at lambda = 1 are roots, never taken): only to show the deviation."""
    need = max(Z.MIN_ABS, math.ceil(Z.MIN_FRAC * N))
    pts = [(k, b, s) for k, b, s in points if b_lo <= b <= b_hi]
    if not pts: return dict(zones=[], residual=sorted({s for _, _, s in points}), need=need)
    k_lo = min(p[0] for p in pts) - 1
    A = np.zeros((max(p[0] for p in pts) + 1 - k_lo + 1, b_hi - b_lo + 1), dtype=np.int64)
    where = {}
    for k, b, s in pts:
        A[k - k_lo, b - b_lo] += 1
        where.setdefault((k - k_lo, b - b_lo), set()).add(s)
    D = ndimage.correlate(A, Z.EIGHT, mode="constant", cval=0)

    def members(mask):
        return set().union(*(where.get((int(i), int(j)), set()) for i, j in zip(*np.nonzero(mask & (A > 0)))))

    whole = np.ones_like(D, dtype=bool)
    nodes = [dict(birth=0, mask=whole, members=members(whole), stab=0, children=[], root=True)]   # the root: never taken
    active = [(0, whole)] if len(nodes[0]["members"]) >= need else []
    for lam in range(1, int(D.max()) + 1):
        lab, n_lab = ndimage.label(D >= lam, structure=Z.EIGHT)
        comps = {}
        for L in range(1, n_lab + 1):
            mask = lab == L
            ms = members(mask)
            if len(ms) >= need: comps[L] = (mask, ms)
        nxt = []
        for nid, prev in active:
            inside = [L for L in comps if (comps[L][0] & prev).any()]
            if len(inside) == 1:
                mask, ms = comps[inside[0]]
                nodes[nid]["stab"] += len(ms)
                nxt.append((nid, mask))
            elif len(inside) >= 2:
                for L in inside:
                    mask, ms = comps[L]
                    nodes.append(dict(birth=lam, mask=mask, members=ms, stab=len(ms), children=[], root=literal and lam == 1))
                    nodes[nid]["children"].append(len(nodes) - 1)
                    nxt.append((len(nodes) - 1, mask))
        active = nxt
    taken, best = set(), {}

    def below(i):
        out = set()
        for c in nodes[i]["children"]: out |= {c} | below(c)
        return out

    for i in range(len(nodes) - 1, -1, -1):                       # children are created after their parents
        nd = nodes[i]
        s_below = sum(best[c] for c in nd["children"])
        if nd["root"]:
            best[i] = s_below
        elif not nd["children"] or nd["stab"] >= s_below:
            taken -= below(i)
            taken.add(i)
            best[i] = nd["stab"]
        else:
            best[i] = s_below
    zones, used = [], set()
    for i in sorted(taken):
        nd = nodes[i]
        cells = [(int(a) + k_lo, int(b) + b_lo) for a, b in zip(*np.nonzero(nd["mask"]))]
        zones.append(dict(cells=sorted(cells), members=sorted(nd["members"]), n=len(nd["members"]), birth=nd["birth"],
                          price=[min(c[0] for c in cells), max(c[0] for c in cells) + 1], time=[min(c[1] for c in cells), max(c[1] for c in cells) + 1]))
        used |= nd["members"]
    zones.sort(key=lambda z: (z["time"][0], -z["n"]))
    return dict(zones=zones, residual=sorted({s for _, _, s in points} - used), need=need)


def tree_map_of(members, e, formed, end, win, ids, dk=0, dt=0, weights=None, literal=False):
    """zonemap24.map_of with the tree in place of the half-height rule."""
    pts = []
    for i, m in enumerate(members):
        x = m[e]
        if x["s"] != "known": continue
        k, b = Z.cell_of(x["v"], m["w"], x["t"], formed, dk, dt)
        for _ in range(1 if weights is None else int(weights[i])): pts.append((k, b, ids[i]))
    t_first, t_last = formed + 15 * win + 5, end - 5
    return tree_map(pts, len(members) if weights is None else int(sum(weights)), (t_first - formed - dt) // 15, (t_last - formed - dt) // 15, literal)


def _selftest():
    ok = []

    def blob(k0, b0, n, sid, spread=((0, 0),)):
        return [(k0 + spread[i % len(spread)][0], b0 + spread[i % len(spread)][1], f"{sid}{i}") for i in range(n)]

    # two separated blobs of 20 sessions each (N = 40, support 4): two zones, every session in one of them
    two = blob(0, 0, 20, "a", ((0, 0), (1, 0), (0, 1))) + blob(-12, 12, 20, "b", ((0, 0), (1, 0), (0, 1)))
    m = tree_map(two, 40, 0, 20)
    ok.append(("two blobs -> two zones", len(m["zones"]) == 2 and sum(z["n"] for z in m["zones"]) == 40))
    # one blob: the root never splits, so no zone (the declared rule)
    m = tree_map(blob(0, 0, 30, "a", ((0, 0), (1, 0), (0, 1))), 30, 0, 20)
    ok.append(("one blob -> no zone (the root is never taken)", m["zones"] == []))
    # the YM pathology: a tall narrow apex of 3 sessions (below the support 4 of N = 40) on a broad shoulder, beside an
    # early blob. zone-map-3 loses the shoulder (its own region holds a higher cell); the tree keeps it
    early = blob(0, 0, 20, "e", ((0, 0), (1, 0), (0, 1), (1, 1)))
    late = blob(-8, 14, 3, "t") + blob(-8, 13, 3, "s", ((-1, 0), (1, 0), (0, -1))) + blob(-8, 15, 3, "u", ((-1, 0), (1, 0), (0, 1)))
    pts = early + late + [(-20, 6, "x1"), (5, 18, "x2")]
    zt, zh = tree_map(pts, 40, 0, 20), Z.zone_map(pts, 40, 0, 20)
    late_t = [z for z in zt["zones"] if z["time"][0] >= 10]
    ok.append(("shoulder kept by the tree, a zone of >= 4 sessions late", len(late_t) == 1 and late_t[0]["n"] >= 4))
    ok.append(("literal reading: two islands apart at lambda = 1 give no zone", tree_map(two, 40, 0, 20, literal=True)["zones"] == []))
    ok.append(("order of points does not change the zones", tree_map(list(reversed(pts)), 40, 0, 20)["zones"] == zt["zones"]))
    print("  zone-map-3 on the pathology:", [(z["n"], z["time"]) for z in zh["zones"]], " tree:", [(z["n"], z["time"]) for z in zt["zones"]])
    for name, good in ok: print(("  ok  " if good else "  FAIL ") + name)
    return all(g for _, g in ok)


if __name__ == "__main__":
    raise SystemExit(0 if _selftest() else 1)
