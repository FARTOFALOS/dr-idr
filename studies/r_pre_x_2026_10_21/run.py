"""R→X against final R on 2006-2025, exploratory: the study of README.md in this folder. Its protocol and decision
rule were committed (af9c66f) before this script counted anything.

Per-session records live in memory only. Written: results.json (aggregates) and a cache of weekly sums (aggregates)
in lab/.runtime/ of the working folder (git-ignored). The session base is read from --runtime, read only.

    python -B studies/r_pre_x_2026_10_21/run.py --runtime <main folder>/lab/.runtime --out studies/r_pre_x_2026_10_21/results.json
"""
from __future__ import annotations

import argparse
import bisect
import datetime as dt
import gzip
import json
import math
import sys
import time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "lab"))
sys.path.insert(0, str(HERE))
import rpx as R  # noqa: E402
import scene21  # noqa: E402
import tree as T  # noqa: E402
import scene24 as S  # noqa: E402
import zonemap24 as Z  # noqa: E402

EVENTS = ("FR", "PX", "FX")                    # FINAL-R, R→X, FINAL-X
LEV = {"FR": (0, -5, -7, -10), "PX": (0, -5, -7, -10), "FX": (5, 10, 15, 20)}   # levels, tenths of SD
CUTS = (30, 60, 120, 180)                      # minutes after the start of the family's window
CLASSES = ("early", "middle", "late")
K_NULL, STAB_BOOT, NULL_MAP_REPS, BOOT = 20, 50, 20, 2000
FROM, INSTS, SESSIONS = "2018-01-01", ("NQ", "ES", "YM"), ("ADR", "ODR", "RDR")


def setup(runtime):
    scene21.RUNTIME = S.RUNTIME = Path(runtime)


def base_of(inst):
    B = S._base(inst)
    assert B is not None, f"no session base for {inst} in {scene21.RUNTIME}"
    assert B["info"]["stop_exclusive"] == "2026-01-01" and max(b["date"] for b in B["boxes"]) <= "2025-12-31", "2026 stays closed"
    return B


def week(d):
    y, w, _ = dt.date.fromisoformat(d).isocalendar()
    return f"{y}-W{w:02d}"


def ncls(N):
    return None if N < 20 else "N20-59" if N < 60 else "N60+"


# ---------- one member: R→X twice (path, raw M5) and against scene24's final R / X ----------
def member(B, session, shift, end, formed, grid, m, side, win):
    px = R.of_member(m, grid)
    i = B["idx"][(m["date"], session)]
    box = B["boxes"][i]
    ref = R.from_rows(S._rows(B, i, shift), m["act"], end, side, box["idr_high"] if side == 1 else box["idr_low"])
    assert px["s"] == ref["s"], (m["id"], px, ref)
    if px["s"] not in (R.UNKNOWN, R.NONE): assert px["xt"] == ref["xt"] == m["X"]["t"] and ref["x"] == m["X"]["v"], m["id"]
    if px["s"] == R.KNOWN: assert (px["v"], px["t"]) == (ref["v"], ref["t"]), m["id"]
    if px["s"] == R.NO_PRE_X: assert px["first_low"] == ref["first_low"], m["id"]
    assert (px["s"] == R.UNKNOWN) == (m["X"]["s"] == "unknown") and (px["s"] == R.NONE) == (m["X"]["s"] == "none"), m["id"]
    if m["R"]["s"] == "known" and m["R"]["t"] < m["X"]["t"]:            # R before X: R→X is the final R itself
        assert px["s"] == R.KNOWN and (px["v"], px["t"]) == (m["R"]["v"], m["R"]["t"]), m["id"]
    ev = {"FR": (m["R"]["s"] == "known", m["R"].get("v"), m["R"].get("t")),
          "FX": (m["X"]["s"] == "known", m["X"].get("v"), m["X"].get("t")),
          "PX": (px["s"] == R.KNOWN, px.get("v"), px.get("t"))}
    w, w_start = m["w"], formed + 15 * win
    return dict(id=m["id"], date=m["date"], week=week(m["date"]), w=w, act=m["act"], ai=grid.index(m["act"]),
                path=np.array([q if q is not None else [np.nan] * 3 for q in m["path"]], dtype=float),
                hs=m["R"]["s"], px=px["s"], first_low=px.get("first_low"), ev=ev,
                cell={e: Z.cell_of(v, w, t, formed) if k else None for e, (k, v, t) in ev.items()},
                lev={e: tuple(int(bool(k) and (10 * v >= a * w if e == "FX" else 10 * v <= a * w)) for a in LEV[e]) for e, (k, v, t) in ev.items()},
                cut={e: tuple(int(bool(k) and t + 5 <= w_start + c) for c in CUTS) for e, (k, v, t) in ev.items()},
                zm={"w": w, **{e: dict(s="known" if k else "no", v=v, t=t) for e, (k, v, t) in ev.items()}})


# ---------- paths without direction: zonemap24's sign-flip-1, keeping every reflected low and high ----------
def flip(path, ai, rng, reps):
    seg = path[ai + 1:]
    c0 = path[ai, 2]
    prev = np.concatenate([[c0], seg[:-1, 2]])
    dL, dH, dC = seg[:, 0] - prev, seg[:, 1] - prev, seg[:, 2] - prev
    eps = rng.choice((-1.0, 1.0), size=(reps, len(seg)))
    cl = c0 + np.cumsum(eps * dC, axis=1)
    pv = np.concatenate([np.full((reps, 1), c0), cl[:, :-1]], axis=1)
    return pv + np.where(eps > 0, dL, -dH), pv + np.where(eps > 0, dH, -dL)


def copy_events(lo, hi, grid, ai):
    """FINAL-R, FINAL-X and R→X of one reflected copy: {event: (known, v, t)} and the R→X status."""
    T = lambda k: grid[ai + 1 + k] - 5
    i_r, i_x = int(np.argmin(lo)), int(np.argmax(hi))
    st, v, i, _ = R.from_path(lo, hi)
    return {"FR": (True, int(round(lo[i_r])), T(i_r)), "FX": (True, int(round(hi[i_x])), T(i_x)),
            "PX": (st == R.KNOWN, int(round(v)) if st == R.KNOWN else None, T(i) if st == R.KNOWN else None)}, st


def flags(ev, st, w, mid):
    """The mixing mechanism of one session (or copy): late = open in the second half of the trading window, deep <= -0.5."""
    out = {}
    kf, vf, tf = ev["FR"]
    _, _, tx = ev["FX"]
    kp, vp, tp = ev["PX"]
    if kf:
        late, post = tf >= mid, tf > tx
        out.update({"FR.known": 1, "FR.late": int(late), "FR.post": int(post), "FR.late.deep": int(late and 10 * vf <= -5 * w),
                    "FR.late.post": int(late and post), "FR.late.same": int(late and tf == tx), "FR.late.pre": int(late and tf < tx)})
        if late and post:
            out["lp." + (st if st != R.KNOWN else "KNOWN." + ("late" if tp >= mid else "early") + "." + ("deep" if 10 * vp <= -5 * w else "shallow"))] = 1
    out["PX." + st] = 1
    out["PX.late.deep"] = int(bool(kp) and tp >= mid and 10 * vp <= -5 * w)
    return out


# ---------- a map and its equal-area comparator ----------
def construct(pts, N, b_lo, b_hi, win, nb, mapper=Z.zone_map):
    """zone-map-3 zones of the points (class: early / middle / late, audit 18.10), their cells, and the region of the same
    area chosen from the product of the price and time histograms alone (studies/zone_map_3_2026_10_01/check.py).
    mapper: zonemap24.zone_map, or tree.tree_map for R4."""
    zs = []
    for z in mapper(pts, N, b_lo, b_hi)["zones"]:
        zs.append((set(map(tuple, z["cells"])), z["n"], "early" if z["time"][0] <= win + 1 else "late" if z["time"][1] >= nb else "middle"))
    inz = set().union(*(c for c, _, _ in zs)) if zs else set()
    top, top_n = set(), 0
    if pts and inz:
        kc, tcn = Counter(p[0] for p in pts), Counter(p[1] for p in pts)
        cand = [(kc[k] * tcn[b], k, b) for k in range(min(kc) - 1, max(kc) + 2) for b in range(b_lo, b_hi + 1) if kc[k] * tcn[b] > 0]
        cand.sort(key=lambda x: (-x[0], x[2], abs(2 * x[1] + 1), x[1]))
        top = {(k, b) for _, k, b in cand[:len(inz)]}
        top_n = sum(1 for p in pts if (p[0], p[1]) in top)
    return zs, inz, top, top_n


def scope_vec(m, L, p, cum, nulls, formed, end, win, nb, b_lo, b_hi):
    """One target against one family (the first p members of L, all earlier): every construction's numbers."""
    N, out = p, defaultdict(float)
    out["n"] = 1
    for e in EVENTS:
        pts = [(*x["cell"][e], x["id"]) for x in L[:p] if x["cell"][e] is not None]
        zs, inz, top, top_n = construct(pts, N, b_lo, b_hi, win, nb)
        tgt, cps = m["cell"][e], nulls[e]
        hit = int(tgt is not None and tgt in inz)
        out[e + ".known"] = int(tgt is not None)
        out[e + ".zones"] = len(zs)
        out[e + ".z" + str(min(len(zs), 3))] = 1
        out[e + ".mass"] = sum(n for _, n, _ in zs) / N
        out[e + ".landed"] = hit
        out[e + ".null"] = sum(1 for c in cps if c is not None and c in inz) / len(cps)
        for c in CLASSES:
            sel = [z for z in zs if z[2] == c]
            out[f"{e}.has.{c}"] = int(bool(sel))
            out[f"{e}.mass.{c}"] = sum(n for _, n, _ in sel) / N
            out[f"{e}.landed.{c}"] = int(tgt is not None and any(tgt in cs for cs, _, _ in sel))
        out[e + ".area"] = len(inz)
        if inz:
            out[e + ".apos"] = 1
            out[e + ".landed.apos"] = hit
            out[e + ".null.apos"] = out[e + ".null"]
            out[e + ".marg.landed"] = int(tgt is not None and tgt in top)
            out[e + ".marg.mass"] = top_n / N
            out[e + ".null.marg"] = sum(1 for c in cps if c is not None and c in top) / len(cps)
        for i, a in enumerate(LEV[e]):
            out[f"{e}.lev{a}.decl"] = cum[e]["lev"][p, i] / N
            out[f"{e}.lev{a}.real"] = m["lev"][e][i]
        for i, c in enumerate(CUTS):
            if formed + 15 * win + c > end: continue                 # the cut lies past the block end
            out[f"{e}.cut{c}.n"] = 1
            out[f"{e}.cut{c}.decl"] = cum[e]["cut"][p, i] / N
            out[f"{e}.cut{c}.real"] = m["cut"][e][i]
    return out


def cumul(L):
    return {e: dict(lev=np.vstack([np.zeros(len(LEV[e]))] + [x["lev"][e] for x in L]).cumsum(0),
                    cut=np.vstack([np.zeros(len(CUTS))] + [x["cut"][e] for x in L]).cumsum(0)) for e in EVENTS}


# ---------- the whole map: stability on shifted grids and resampled sessions ----------
def stability(L, e, formed, end, win, seed_parts, map_of=Z.map_of):
    mem, ids, N = [x["zm"] for x in L], [x["id"] for x in L], len(L)
    base = map_of(mem, e, formed, end, win, ids)
    shifted = [map_of(mem, e, formed, end, win, ids, dk, dtm) for dk, dtm in Z.SHIFTS]
    rng = np.random.default_rng(Z.seed("rpx-stability", *seed_parts, e))
    boots = [map_of(mem, e, formed, end, win, ids, weights=rng.multinomial(N, np.full(N, 1 / N))) for _ in range(STAB_BOOT)]
    zb = base["zones"]
    return dict(families=1, zones=len(zb),
                surv_shift_all=sum(all(Z._match(z, s) >= 0.5 for s in shifted) for z in zb),
                surv_boot=float(sum(np.mean([Z._match(z, b) >= 0.5 for b in boots]) for z in zb)),
                births_shift=sum(1 for s in shifted for zz in s["zones"] if Z._match(zz, base) < 0.5),
                births_boot=sum(1 for b in boots for zz in b["zones"] if Z._match(zz, base) < 0.5),
                same_count_shift=sum(len(s["zones"]) == len(zb) for s in shifted),
                same_count_boot=sum(len(b["zones"]) == len(zb) for b in boots),
                zones_shift=sum(len(s["zones"]) for s in shifted), zones_boot=sum(len(b["zones"]) for b in boots))


def half_clock(L, e):
    """The earliest common-clock M5 close by which half of N had their event (the operator's phase rule, 08.10)."""
    need = math.ceil(len(L) / 2)
    ts = sorted(x["ev"][e][2] + 5 for x in L if x["ev"][e][0])
    return ts[need - 1] if len(ts) >= need else None


# ---------- one instrument x session ----------
def families(inst, session):
    """Every confirmation family of the session (weekday keys, the whole base) with its checked members, the
    all-weekdays families (side x window), the common grid and the R→X statuses of every member."""
    B = base_of(inst)
    _, formed, end = S.SESS[session]
    shift = S.SHIFT[session]
    miss = S._missing(inst, B, session)
    keys = set()
    for i, m in enumerate(B["boxes"]):
        if m["session"] != session or m["conf"] is None: continue
        conf = int(m["conf"]) - shift
        if any(T < conf for T in miss.get(i, [])): continue
        keys.add((m["weekday"], m["side"], S.window_of(conf, formed)))
    fam, grid, checked = {}, None, Counter()
    for key in sorted(keys):
        snap = S._snapshot(inst, B, session, key[0], key[1], "conf", key[2], "9999-12-31")
        S._SNAP.clear()
        grid = snap["grid"]
        fam[key] = [member(B, session, shift, end, formed, grid, m, key[1], key[2]) for m in snap["members"]]
        checked.update(x["px"] for x in fam[key])
    allw = defaultdict(list)
    for (wd, side, win), ms in fam.items(): allw[(side, win)] += ms
    for k in allw: allw[k].sort(key=lambda x: x["date"])
    return fam, allw, grid, checked


def job(args):
    inst, session, runtime = args
    setup(runtime)
    t0 = time.time()
    fam, allw, grid, checked = families(inst, session)
    _, formed, end = S.SESS[session]
    nb, mid = (end - formed) // 15, formed + (end - formed) // 2
    acc = defaultdict(lambda: defaultdict(float))         # (scope, N class, week) -> sums
    mech = defaultdict(lambda: defaultdict(float))        # week -> sums of the mixing mechanism over targets
    cum_w = {key: cumul(ms) for key, ms in fam.items()}
    cum_a = {k: cumul(L) for k, L in allw.items()}
    dates_a = {k: [x["date"] for x in L] for k, L in allw.items()}
    for (wd, side, win), ms in fam.items():
        b_lo, b_hi = (15 * win + 5) // 15, (end - 5 - formed) // 15
        for j, m in enumerate(ms):
            if m["date"] < FROM or j == 0 or m["hs"] == "unknown": continue
            ev_null = []
            if m["hs"] == "known":
                rng = np.random.default_rng(Z.seed("rpx-null-target", m["id"]))
                lo, hi = flip(m["path"], m["ai"], rng, K_NULL)
                ev_null = [copy_events(lo[r], hi[r], grid, m["ai"]) for r in range(K_NULL)]
            nulls = {e: [Z.cell_of(v, m["w"], t, formed) if k else None for k, v, t in (ev[e] for ev, _ in ev_null)] or [None] for e in EVENTS}
            mv = mech[m["week"]]
            mv["n"] += 1
            for k, v in flags(m["ev"], m["px"], m["w"], mid).items(): mv[k] += v
            if m["px"] == R.NO_PRE_X and m["first_low"] < 0: mv["PX.NO_PRE_X.first_low_below_edge"] += 1
            for ev, st in ev_null:
                for k, v in flags(ev, st, m["w"], mid).items(): mv["null." + k] += v / K_NULL
            pa = bisect.bisect_left(dates_a[(side, win)], m["date"])
            for scope, L, p, cum in (("weekday", ms, j, cum_w[(wd, side, win)]), ("all", allw[(side, win)], pa, cum_a[(side, win)])):
                c = ncls(p)
                if c is None: continue
                a = acc[(scope, c, m["week"])]
                for k, v in scope_vec(m, L, p, cum, nulls, formed, end, win, nb, b_lo, b_hi).items(): a[k] += v
    t1 = time.time()
    # the whole map at the end of the base: stability, paths without direction, the phase clock, where events lie
    stab = defaultdict(lambda: defaultdict(float))
    fams = [("weekday", key, ms) for key, ms in fam.items()] + [("all", k, L) for k, L in allw.items()]
    for scope, key, L in fams:
        c = ncls(len(L))
        if c is None: continue
        win = key[-1]
        for e in ("FR", "PX", "FX"):
            for k, v in stability(L, e, formed, end, win, (inst, session, scope, key)).items(): stab[(scope, c, e)][k] += v
    nullmap = defaultdict(float)
    vals = defaultdict(list)
    phase = []
    for key, L in fam.items():
        win = key[2]
        b_lo, b_hi = (15 * win + 5) // 15, (end - 5 - formed) // 15
        if len(L) >= 20:
            cf, cp = half_clock(L, "FR"), half_clock(L, "PX")
            N = len(L)
            phase.append((cf, cp, N, sum(x["lev"]["FR"][2] for x in L) / N, sum(x["lev"]["PX"][2] for x in L) / N))
        if len(L) < 60: continue
        N = len(L)
        rng = np.random.default_rng(Z.seed("rpx-null-map", inst, session, key))
        nullmap["families"] += 1
        for e in EVENTS:
            pts = [(*x["cell"][e], x["id"]) for x in L if x["cell"][e] is not None]
            zz = Z.zone_map(pts, N, b_lo, b_hi)["zones"]
            nullmap[f"real.{e}.zones"] += len(zz)
            nullmap[f"real.{e}.mass"] += sum(z["n"] for z in zz) / N
            nullmap[f"real.{e}.zlate"] += sum(1 for z in zz if z["time"][1] >= nb)
        for x in L:
            nullmap["real.n"] += 1
            for k, v in flags(x["ev"], x["px"], x["w"], mid).items(): nullmap["real." + k] += v
        for _ in range(NULL_MAP_REPS):
            pts = {e: [] for e in EVENTS}
            for x in L:
                if x["hs"] != "known": continue
                lo, hi = flip(x["path"], x["ai"], rng, 1)
                ev, st = copy_events(lo[0], hi[0], grid, x["ai"])
                nullmap["null.n"] += 1 / NULL_MAP_REPS
                for k, v in flags(ev, st, x["w"], mid).items(): nullmap["null." + k] += v / NULL_MAP_REPS
                for e in EVENTS:
                    k, v, t = ev[e]
                    if k:
                        pts[e].append((*Z.cell_of(v, x["w"], t, formed), x["id"]))
                        vals[f"null.{e}.u"].append(v / x["w"])
                        vals[f"null.{e}.t"].append(t)
            for e in EVENTS:
                zz = Z.zone_map(pts[e], N, b_lo, b_hi)["zones"]
                nullmap[f"null.{e}.zones"] += len(zz) / NULL_MAP_REPS
                nullmap[f"null.{e}.mass"] += sum(z["n"] for z in zz) / N / NULL_MAP_REPS
                nullmap[f"null.{e}.zlate"] += sum(1 for z in zz if z["time"][1] >= nb) / NULL_MAP_REPS
        for x in L:
            for e in EVENTS:
                k, v, t = x["ev"][e]
                if k: vals[f"real60.{e}.u"].append(v / x["w"]); vals[f"real60.{e}.t"].append(t)
    for L in fam.values():                                   # where events lie: every session once (weekday families)
        for x in L:
            if x["hs"] != "known": continue
            for e in EVENTS:
                k, v, t = x["ev"][e]
                if k: vals[f"all.{e}.u"].append(v / x["w"]); vals[f"all.{e}.t"].append(t)
    print(f"{inst} {session}: {sum(len(L) for L in fam.values())} sessions, walk-forward {t1 - t0:.0f}s, maps {time.time() - t1:.0f}s", flush=True)
    return dict(inst=inst, session=session, checked=dict(checked),
                acc={"|".join(k): dict(v) for k, v in acc.items()}, mech={k: dict(v) for k, v in mech.items()},
                stab={"|".join(k): dict(v) for k, v in stab.items()}, nullmap=dict(nullmap), phase=phase,
                vals={k: np.asarray(v, dtype=np.float32) for k, v in vals.items()})


# ---------- R4: zone-tree-1 on R→X against zone-map-3 (README «R4»), only for the sessions where the condition held ----------
def r4_job(args):
    """Metrics 3, 4 and 6 of R4 and of R3 on the same targets, families and resamples; and the README's wording read to the
    letter (the deviation recorded there): zones and transfer only."""
    inst, session, runtime = args
    setup(runtime)
    t0 = time.time()
    fam, allw, grid, _ = families(inst, session)
    _, formed, end = S.SESS[session]
    nb = (end - formed) // 15
    literal = lambda pts, N, lo, hi: T.tree_map(pts, N, lo, hi, literal=True)
    acc = defaultdict(lambda: defaultdict(float))
    dates_a = {k: [x["date"] for x in L] for k, L in allw.items()}
    for (wd, side, win), ms in fam.items():
        b_lo, b_hi = (15 * win + 5) // 15, (end - 5 - formed) // 15
        for j, m in enumerate(ms):
            if m["date"] < FROM or j == 0 or m["hs"] == "unknown": continue
            pa = bisect.bisect_left(dates_a[(side, win)], m["date"])
            for scope, L, p in (("weekday", ms, j), ("all", allw[(side, win)], pa)):
                c = ncls(p)
                if c is None: continue
                a = acc[(scope, c, m["week"])]
                a["n"] += 1
                pts = [(*x["cell"]["PX"], x["id"]) for x in L[:p] if x["cell"]["PX"] is not None]
                tgt = m["cell"]["PX"]
                for lab, mapper in (("R3", Z.zone_map), ("R4", T.tree_map), ("R4lit", literal)):
                    zs, inz, top, _ = construct(pts, p, b_lo, b_hi, win, nb, mapper)
                    hit = int(tgt is not None and tgt in inz)
                    a[lab + ".zones"] += len(zs)
                    a[lab + ".mass"] += sum(n for _, n, _ in zs) / p
                    a[lab + ".landed"] += hit
                    if inz:
                        a[lab + ".apos"] += 1
                        a[lab + ".landed.apos"] += hit
                        a[lab + ".marg.landed"] += int(tgt is not None and tgt in top)
    t1 = time.time()
    stab = defaultdict(lambda: defaultdict(float))
    for scope, key, L in [("weekday", key, ms) for key, ms in fam.items()] + [("all", k, L) for k, L in allw.items()]:
        c = ncls(len(L))
        if c is None: continue
        for lab, mof in (("R3", Z.map_of), ("R4", T.tree_map_of)):
            for k, v in stability(L, "PX", formed, end, key[-1], (inst, session, scope, key), mof).items(): stab[(scope, c, lab)][k] += v
    print(f"R4 {inst} {session}: walk-forward {t1 - t0:.0f}s, stability {time.time() - t1:.0f}s", flush=True)
    return dict(inst=inst, session=session, acc={"|".join(k): dict(v) for k, v in acc.items()}, stab={"|".join(k): dict(v) for k, v in stab.items()})


def r4_stats():
    st = {"targets": lambda g: g("n")}
    for lab in ("R3", "R4", "R4lit"):
        st[f"{lab} zones per family"] = lambda g, lab=lab: g(f"{lab}.zones") / g("n")
        st[f"{lab} mass"] = lambda g, lab=lab: g(f"{lab}.mass") / g("n")
        st[f"{lab} landed"] = lambda g, lab=lab: g(f"{lab}.landed") / g("n")
        st[f"{lab} transfer"] = lambda g, lab=lab: g(f"{lab}.landed") / g(f"{lab}.mass")
        st[f"{lab} equal area: targets"] = lambda g, lab=lab: g(f"{lab}.apos")
        st[f"{lab} A3 zones minus histograms"] = lambda g, lab=lab: (g(f"{lab}.landed.apos") - g(f"{lab}.marg.landed")) / g(f"{lab}.apos")
    st["R4-R3 transfer"] = lambda g: g("R4.landed") / g("R4.mass") - g("R3.landed") / g("R3.mass")
    return st


def aggregate_r4(res4, trig):
    by = {(r["inst"], r["session"]): r for r in res4}
    o = dict(sessions=trig, algorithm=T.VERSION, slices={}, stability={}, verdicts={})
    ST = r4_stats()
    for s in trig:
        for inst_set, lab in [(INSTS, "all")] + [((i,), i) for i in INSTS]:
            rs = [by[(i, s)] for i in inst_set if (i, s) in by]
            if not rs: continue
            for scope in ("weekday", "all"):
                for c in ("N20-59", "N60+"):
                    ww = defaultdict(lambda: defaultdict(float))
                    for r in rs:
                        for key, v in r["acc"].items():
                            sc, cc, wk = key.split("|")
                            if sc == scope and cc == c:
                                for k, x in v.items(): ww[wk][k] += x
                    stats, nw = booted(ww, ST, ("r4", s, scope, c, lab))
                    if stats: o["slices"][f"{s} {scope} {c} {lab}"] = dict(weeks=nw, **stats)
        for scope in ("weekday", "all"):
            for c in ("N20-59", "N60+"):
                for lab in ("R3", "R4"):
                    t = defaultdict(float)
                    for i in INSTS:
                        r = by.get((i, s))
                        for k, v in (r["stab"].get(f"{scope}|{c}|{lab}", {}) if r else {}).items(): t[k] += v
                    if not t: continue
                    f, z = t["families"], t["zones"]
                    o["stability"][f"{s} {scope} {c} {lab}"] = dict(
                        families=int(f), zones_per_family=round(z / f, 3),
                        zones_surviving_all_three_shifts=round(t["surv_shift_all"] / z, 3) if z else None,
                        zones_recovered_on_resamples=round(t["surv_boot"] / z, 3) if z else None,
                        births_per_shifted_map=round(t["births_shift"] / (3 * f), 3), births_per_resampled_map=round(t["births_boot"] / (STAB_BOOT * f), 3),
                        maps_with_the_same_number_of_zones_shifts=round(t["same_count_shift"] / (3 * f), 3))
        for c in ("N20-59", "N60+"):
            sl = o["slices"].get(f"{s} weekday {c} all")
            s3, s4 = o["stability"].get(f"{s} weekday {c} R3"), o["stability"].get(f"{s} weekday {c} R4")
            if not sl or not s3 or not s4: continue
            a3 = three(sl["R4 A3 zones minus histograms"][1]) if "R4 A3 zones minus histograms" in sl else None
            tr = three(sl["R4-R3 transfer"][1]) if "R4-R3 transfer" in sl else None
            surv = (s4["zones_surviving_all_three_shifts"] or 0) > (s3["zones_surviving_all_three_shifts"] or 0)
            o["verdicts"][f"{s} {c}"] = {"A3 R4 против распределений": a3, "перенос R4 против R3": tr,
                                         "выживание на сдвигах выше, чем у R3": surv,
                                         "R4 лучший кандидат 2D": a3 == "лучше" and tr not in (None, "хуже") and surv}
    return o


# ---------- the regression example and the flip check (before the study) ----------
def regression():
    B = base_of("YM")
    _, formed, end = S.SESS["RDR"]
    snap = S._snapshot("YM", B, "RDR", 1, 1, "conf", 0, "2026-10-20")
    S._SNAP.clear()
    assert snap["family_id"] == "94ff135d851522ab" and snap["N"] == 157, "another YM family"
    grid = snap["grid"]
    P = [R.of_member(m, grid) for m in snap["members"]]
    st = Counter(p["s"] for p in P)
    late = lambda t: t >= 810
    deep = lambda v, w: 10 * v <= -4 * w
    fr = [m for m in snap["members"] if m["R"]["s"] == "known" and late(m["R"]["t"]) and deep(m["R"]["v"], m["w"])]
    q50 = lambda xs: sorted(xs)[min(len(xs) - 1, int(0.5 * len(xs)))]
    pts = [(*Z.cell_of(p["v"], m["w"], p["t"], formed), m["id"]) for m, p in zip(snap["members"], P) if p["s"] == R.KNOWN]
    zm = Z.zone_map(pts, snap["N"], 0, (end - 5 - formed) // 15)
    snap2 = dict(snap, members=[dict(m, R=dict(s="known", v=p["v"], t=p["t"]) if p["s"] == R.KNOWN else dict(s="unknown")) for m, p in zip(snap["members"], P)])
    ev = Z.evaluate(snap2, "R")                       # its zones on R→X; the grid and resampling diagnostics only
    out = dict(family="YM · RDR · вт · лонг · 10:30–10:45", family_id=snap["family_id"], N=snap["N"],
               statuses=dict(st), late_deep_final_R=len(fr), of_them_after_final_X=sum(1 for m in fr if m["R"]["t"] > m["X"]["t"]),
               late_deep_R_to_X=sum(1 for m, p in zip(snap["members"], P) if p["s"] == R.KNOWN and late(p["t"]) and deep(p["v"], m["w"])),
               median_u_R_to_X=round(q50([p["v"] / m["w"] for m, p in zip(snap["members"], P) if p["s"] == R.KNOWN]), 2),
               median_u_final_R=round(q50([m["R"]["v"] / m["w"] for m in snap["members"] if m["R"]["s"] == "known"]), 2),
               zones_R_to_X=[dict(n=z["n"], price_sd=[z["price"][0] / 10, z["price"][1] / 10], time_et=[S.clk(formed + 15 * z["time"][0]), S.clk(formed + 15 * z["time"][1])]) for z in zm["zones"]],
               zone_diagnostics=[dict(grid_member_jaccard=z["grid_member_jaccard"], bootstrap_recovery=z["bootstrap_recovery"]) for z in ev["zones"]])
    expect = dict(statuses={R.KNOWN: 137, R.NO_PRE_X: 18, R.SAME_M5: 1, R.UNKNOWN: 1}, late_deep_final_R=60, of_them_after_final_X=56,
                  late_deep_R_to_X=4, median_u_R_to_X=-0.06, median_u_final_R=-0.55,
                  zones_R_to_X=[dict(n=60, price_sd=[-0.2, 0.3], time_et=["10:30", "11:15"])])
    for k, v in expect.items(): assert out[k] == v, ("regression", k, out[k], v)
    # the copies: flip() is zonemap24._flip with every low and high kept
    m = snap["members"][5]
    path = np.array([q if q is not None else [np.nan] * 3 for q in m["path"]], dtype=float)
    ai = grid.index(m["act"])
    lo, hi = flip(path, ai, np.random.default_rng(7), 9)
    vr, ir = Z._flip(path, ai, np.random.default_rng(7), 9, "R")
    vx, ix = Z._flip(path, ai, np.random.default_rng(7), 9, "X")
    assert np.array_equal(lo.min(1), vr) and np.array_equal(lo.argmin(1), ir) and np.array_equal(hi.max(1), vx) and np.array_equal(hi.argmax(1), ix)
    return out


# ---------- aggregation with week-block intervals ----------
def three(iv):
    return "лучше" if iv[0] > 0 else "хуже" if iv[1] < 0 else "неразличимо"


def booted(weeks, stats, seed_parts):
    """weeks: {week: {name: sum}}; stats: {label: f(g)}, g(name) -> the summed column. Value and 5-95 % over BOOT
    resamples of whole weeks (paired: every statistic on the same resamples)."""
    W = sorted(weeks)
    names = sorted(set().union(*(weeks[w].keys() for w in W))) if W else []
    col = {n: i for i, n in enumerate(names)}
    M = np.array([[weeks[w].get(n, 0.0) for n in names] for w in W]) if W else np.zeros((0, 0))
    rng = np.random.default_rng(Z.seed("rpx-boot", *seed_parts))
    SR = rng.multinomial(len(W), np.full(len(W), 1 / len(W)), size=BOOT) @ M if W else None
    full = M.sum(0) if W else None
    out = {}
    with np.errstate(divide="ignore", invalid="ignore"):
        for lab, f in stats.items():
            try:
                v = float(f(lambda n: full[col[n]] if n in col else 0.0))
                bs = np.asarray(f(lambda n: SR[:, col[n]] if n in col else np.zeros(BOOT)), dtype=float)
            except ZeroDivisionError:
                continue
            if not np.isfinite(v): continue
            lo, hi = np.nanpercentile(bs, [5, 95])
            out[lab] = [round(v, 4), [round(float(lo), 4), round(float(hi), 4)]]
    return out, len(W)


def slice_stats():
    st = {"targets": lambda g: g("n")}
    for e in EVENTS:
        st[f"{e} zones per family"] = lambda g, e=e: g(f"{e}.zones") / g("n")
        for z in range(4): st[f"{e} families with {z}{'+' if z == 3 else ''} zones"] = lambda g, e=e, z=z: g(f"{e}.z{z}") / g("n")
        st[f"{e} mass"] = lambda g, e=e: g(f"{e}.mass") / g("n")
        st[f"{e} landed"] = lambda g, e=e: g(f"{e}.landed") / g("n")
        st[f"{e} transfer"] = lambda g, e=e: g(f"{e}.landed") / g(f"{e}.mass")
        st[f"{e} null landed"] = lambda g, e=e: g(f"{e}.null") / g("n")
        st[f"{e} excess over null"] = lambda g, e=e: (g(f"{e}.landed") - g(f"{e}.null")) / g("n")
        for c in CLASSES:
            st[f"{e} {c}: families with such a zone"] = lambda g, e=e, c=c: g(f"{e}.has.{c}") / g("n")
            st[f"{e} {c}: mass"] = lambda g, e=e, c=c: g(f"{e}.mass.{c}") / g("n")
            st[f"{e} {c}: transfer"] = lambda g, e=e, c=c: g(f"{e}.landed.{c}") / g(f"{e}.mass.{c}")
        st[f"{e} equal area: targets"] = lambda g, e=e: g(f"{e}.apos")
        st[f"{e} equal area: zones landed"] = lambda g, e=e: g(f"{e}.landed.apos") / g(f"{e}.apos")
        st[f"{e} equal area: histograms landed"] = lambda g, e=e: g(f"{e}.marg.landed") / g(f"{e}.apos")
        st[f"{e} A3 zones minus histograms"] = lambda g, e=e: (g(f"{e}.landed.apos") - g(f"{e}.marg.landed")) / g(f"{e}.apos")
        # not in the protocol (README «Отступления и дополнения»): the same A3 on the target's directionless copies
        st[f"{e} A3 on paths without direction (diagnostic)"] = lambda g, e=e: (g(f"{e}.null.apos") - g(f"{e}.null.marg")) / g(f"{e}.apos")
        st[f"{e} A3 real minus paths without direction (diagnostic)"] = lambda g, e=e: (g(f"{e}.landed.apos") - g(f"{e}.marg.landed") - g(f"{e}.null.apos") + g(f"{e}.null.marg")) / g(f"{e}.apos")
        st[f"{e} histograms: mass"] = lambda g, e=e: g(f"{e}.marg.mass") / g("n")
        st[f"{e} histograms: transfer"] = lambda g, e=e: g(f"{e}.marg.landed") / g(f"{e}.marg.mass")
        st[f"{e} histograms: excess over null"] = lambda g, e=e: (g(f"{e}.marg.landed") - g(f"{e}.null.marg")) / g(f"{e}.apos")
        for a in LEV[e]:
            st[f"{e} level {a / 10:+.1f}: declared"] = lambda g, e=e, a=a: g(f"{e}.lev{a}.decl") / g("n")
            st[f"{e} level {a / 10:+.1f}: reached / declared"] = lambda g, e=e, a=a: g(f"{e}.lev{a}.real") / g(f"{e}.lev{a}.decl")
        for c in CUTS:
            st[f"{e} by window+{c}: declared"] = lambda g, e=e, c=c: g(f"{e}.cut{c}.decl") / g(f"{e}.cut{c}.n")
            st[f"{e} by window+{c}: happened / declared"] = lambda g, e=e, c=c: g(f"{e}.cut{c}.real") / g(f"{e}.cut{c}.decl")
    st["R3-R1 transfer"] = lambda g: g("PX.landed") / g("PX.mass") - g("FR.landed") / g("FR.mass")
    st["R2-R1 transfer"] = lambda g: g("PX.marg.landed") / g("PX.marg.mass") - g("FR.landed") / g("FR.mass")
    st["R3-R1 excess over null"] = lambda g: (g("PX.landed") - g("PX.null") - g("FR.landed") + g("FR.null")) / g("n")
    return st


def mech_stats():
    st = {"targets": lambda g: g("n"),
          "final R late, of known": lambda g: g("FR.late") / g("FR.known"),
          "late final R after final X, of known final R": lambda g: g("FR.late.post") / g("FR.known"),
          "of late final R: after final X": lambda g: g("FR.late.post") / g("FR.late"),
          "of late final R: on the final-X M5": lambda g: g("FR.late.same") / g("FR.late"),
          "of late final R: before final X": lambda g: g("FR.late.pre") / g("FR.late"),
          "final R after final X (any time), of known": lambda g: g("FR.post") / g("FR.known"),
          "late deep, of targets: final R": lambda g: g("FR.late.deep") / g("n"),
          "late deep, of targets: R→X": lambda g: g("PX.late.deep") / g("n"),
          "null: late final R after final X, of known": lambda g: g("null.FR.late.post") / g("null.FR.known"),
          "null: of late final R: after final X": lambda g: g("null.FR.late.post") / g("null.FR.late"),
          "null: late deep, of targets: final R": lambda g: g("null.FR.late.deep") / g("n"),
          "null: late deep, of targets: R→X": lambda g: g("null.PX.late.deep") / g("n")}
    for s in R.STATUSES:
        st[f"R→X {s}, of targets"] = lambda g, s=s: g("PX." + s) / g("n")
        st[f"null: R→X {s}, of targets"] = lambda g, s=s: g("null.PX." + s) / g("n")
    st["R→X NO_PRE_X with the first M5's low below the IDR edge, of targets"] = lambda g: g("PX.NO_PRE_X.first_low_below_edge") / g("n")
    for k in ("KNOWN.early.shallow", "KNOWN.early.deep", "KNOWN.late.shallow", "KNOWN.late.deep", R.NO_PRE_X, R.SAME_M5):
        st[f"late final R after X becomes: {k}"] = lambda g, k=k: g("lp." + k) / g("FR.late.post")
    return st


def quant(v):
    v = np.sort(np.asarray(v, dtype=float))
    n = len(v)
    return {f"q{int(p * 100)}": round(float(v[min(n - 1, int(p * n))]), 2) for p in (.1, .3, .5, .7, .9)} if n else {}


def dump(o, ind=0):
    """JSON with one key per line and every list on one line (a value with its interval reads as one row)."""
    if isinstance(o, dict) and o:
        pad = " " * (ind + 1)
        return "{\n" + ",\n".join(f"{pad}{json.dumps(k, ensure_ascii=False)}: {dump(v, ind + 1)}" for k, v in o.items()) + "\n" + " " * ind + "}"
    return json.dumps(o, ensure_ascii=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--runtime", default=str(ROOT / "lab/.runtime"))
    ap.add_argument("--out", required=True)
    ap.add_argument("--cache", default=str(ROOT / "lab/.runtime/r-pre-x-2026-10-21"))
    ap.add_argument("--workers", type=int, default=9)
    ap.add_argument("--only", default="", help="INST:SESSION,... for a partial run (no results.json verdicts)")
    a = ap.parse_args()
    setup(a.runtime)
    t0 = time.time()
    assert R._selftest(), "synthetic cases"
    for inst in INSTS: base_of(inst)
    reg = regression()
    print("regression ok", json.dumps(reg, ensure_ascii=False), flush=True)
    jobs = [(i, s, a.runtime) for i in INSTS for s in SESSIONS if not a.only or f"{i}:{s}" in a.only.split(",")]
    with ProcessPoolExecutor(max_workers=min(a.workers, len(jobs))) as ex:
        res = list(ex.map(job, jobs))
    print(f"jobs done {time.time() - t0:.0f}s", flush=True)
    cache = Path(a.cache)
    cache.mkdir(parents=True, exist_ok=True)
    with gzip.open(cache / "weekly_sums.json.gz", "wt", encoding="utf-8") as f:   # aggregates (weekly sums), local only
        json.dump([{k: v for k, v in r.items() if k != "vals"} for r in res], f)
    out = aggregate(res, reg)
    trig = sorted({k.split()[0] for k, v in out["verdicts"].items() if v["R4 нужен"]}, key=SESSIONS.index)
    jobs4 = [j for j in jobs if j[1] in trig]
    if jobs4:
        with ProcessPoolExecutor(max_workers=min(a.workers, len(jobs4))) as ex:
            res4 = list(ex.map(r4_job, jobs4))
        with gzip.open(cache / "weekly_sums_r4.json.gz", "wt", encoding="utf-8") as f:   # aggregates, local only
            json.dump(res4, f)
        out["r4"] = aggregate_r4(res4, trig)
    else:
        out["r4"] = "не запускался: условие (в-R «лучше») не сработало ни в одной сессии"
    out["runtime_s"] = round(time.time() - t0)
    Path(a.out).write_text(dump(out) + "\n", encoding="utf-8")
    print(f"written {a.out} in {time.time() - t0:.0f}s")


def aggregate(res, reg):
    by = {(r["inst"], r["session"]): r for r in res}
    sessions = sorted({r["session"] for r in res}, key=SESSIONS.index)
    out = dict(study="r_pre_x_2026_10_21", protocol="README.md, committed af9c66f before counting", algorithm=Z.VERSION,
               targets_from=FROM, history="2006-2025 (2026 closed)", null_model=Z.NULL_MODEL, k_null_per_target=K_NULL,
               interval=f"5-95 %, whole trading weeks resampled, {BOOT} repetitions, paired", regression_ym=reg,
               members_checked={f"{r['inst']} {r['session']}": r["checked"] for r in res})
    SST, MST = slice_stats(), mech_stats()
    out["slices"], out["mechanism"] = {}, {}
    for s in sessions:
        for inst_set, lab in [(INSTS, "all")] + [((i,), i) for i in INSTS]:
            rs = [by[(i, s)] for i in inst_set if (i, s) in by]
            if not rs: continue
            mw = defaultdict(lambda: defaultdict(float))
            for r in rs:
                for wk, v in r["mech"].items():
                    for k, x in v.items(): mw[wk][k] += x
            out["mechanism"][f"{s} {lab}"], _ = booted(mw, MST, ("mech", s, lab))
            for scope in ("weekday", "all"):
                for c in ("N20-59", "N60+"):
                    ww = defaultdict(lambda: defaultdict(float))
                    for r in rs:
                        for key, v in r["acc"].items():
                            sc, cc, wk = key.split("|")
                            if sc == scope and cc == c:
                                for k, x in v.items(): ww[wk][k] += x
                    stats, nw = booted(ww, SST, (s, scope, c, lab))
                    if stats: out["slices"][f"{s} {scope} {c} {lab}"] = dict(weeks=nw, **stats)
    # stability of the whole map (families at the end of the base)
    out["stability"] = {}
    for s in sessions:
        for scope in ("weekday", "all"):
            for c in ("N20-59", "N60+"):
                for e in EVENTS:
                    t = defaultdict(float)
                    for i in INSTS:
                        r = by.get((i, s))
                        for k, v in (r["stab"].get(f"{scope}|{c}|{e}", {}) if r else {}).items(): t[k] += v
                    if not t: continue
                    f, z = t["families"], t["zones"]
                    out["stability"][f"{s} {scope} {c} {e}"] = dict(
                        families=int(f), zones_per_family=round(z / f, 3),
                        zones_per_family_on_shifts=round(t["zones_shift"] / (3 * f), 3), zones_per_family_on_resamples=round(t["zones_boot"] / (STAB_BOOT * f), 3),
                        zones_surviving_all_three_shifts=round(t["surv_shift_all"] / z, 3) if z else None,
                        zones_recovered_on_resamples=round(t["surv_boot"] / z, 3) if z else None,
                        births_per_shifted_map=round(t["births_shift"] / (3 * f), 3), births_per_resampled_map=round(t["births_boot"] / (STAB_BOOT * f), 3),
                        maps_with_the_same_number_of_zones_shifts=round(t["same_count_shift"] / (3 * f), 3),
                        maps_with_the_same_number_of_zones_resamples=round(t["same_count_boot"] / (STAB_BOOT * f), 3))
    # the map on paths without direction (weekday families N >= 60 at the end of the base)
    out["null_map"] = {}
    for s in sessions:
        t = defaultdict(float)
        for i in INSTS:
            r = by.get((i, s))
            for k, v in (r["nullmap"] if r else {}).items(): t[k] += v
        f = t["families"]
        if not f: continue
        o = dict(families=int(f))
        for e in EVENTS:
            for side in ("real", "null"):
                o[f"{e} {side}: zones per family"] = round(t[f"{side}.{e}.zones"] / f, 3)
                o[f"{e} {side}: mass"] = round(t[f"{side}.{e}.mass"] / f, 4)
                o[f"{e} {side}: late zones per family"] = round(t[f"{side}.{e}.zlate"] / f, 3)
        for side in ("real", "null"):
            n = t[f"{side}.n"]
            o[f"{side}: late final R after final X, of known final R"] = round(t[f"{side}.FR.late.post"] / t[f"{side}.FR.known"], 4)
            o[f"{side}: of late final R, after final X"] = round(t[f"{side}.FR.late.post"] / t[f"{side}.FR.late"], 4)
            o[f"{side}: late deep final R, of sessions"] = round(t[f"{side}.FR.late.deep"] / n, 4)
            o[f"{side}: late deep R→X, of sessions"] = round(t[f"{side}.PX.late.deep"] / n, 4)
            for st_ in R.STATUSES: o[f"{side}: R→X {st_}"] = round(t[f"{side}.PX.{st_}"] / n, 4)
        vals = defaultdict(list)
        for i in INSTS:
            r = by.get((i, s))
            for k, v in (r["vals"] if r else {}).items(): vals[k].append(v)
        for e in EVENTS:
            for side in ("real60", "null"):
                u, tt = np.concatenate(vals.get(f"{side}.{e}.u", [np.zeros(0)])), np.concatenate(vals.get(f"{side}.{e}.t", [np.zeros(0)]))
                o[f"{e} {side.replace('60', '')}: price SD"] = quant(u)
                o[f"{e} {side.replace('60', '')}: time ET"] = {k: S.clk(int(v)) for k, v in quant(tt).items()}
        out["null_map"][s] = o
    # where the events lie (every session of the base with a known horizon) and the operator's phase clock
    out["where"], out["phase_clock"] = {}, {}
    for s in sessions:
        for inst_set, lab in [(INSTS, "all")] + [((i,), i) for i in INSTS]:
            rs = [by[(i, s)] for i in inst_set if (i, s) in by]
            if not rs: continue
            o = {}
            for e in EVENTS:
                u = np.concatenate([r["vals"].get(f"all.{e}.u", np.zeros(0)) for r in rs])
                tt = np.concatenate([r["vals"].get(f"all.{e}.t", np.zeros(0)) for r in rs])
                o[e] = dict(n=len(u), price_sd=quant(u), time_et={k: S.clk(int(v)) for k, v in quant(tt).items()})
            out["where"][f"{s} {lab}"] = o
        ph = [p for i in INSTS if (i, s) in by for p in by[(i, s)]["phase"]]
        if ph:
            both = [cf - cp for cf, cp, *_ in ph if cf is not None and cp is not None]
            out["phase_clock"][s] = dict(
                families=len(ph), final_R_never_half=sum(1 for cf, *_ in ph if cf is None), R_to_X_never_half=sum(1 for _, cp, *_ in ph if cp is None),
                clock_final_R_median=S.clk(int(np.median([cf for cf, *_ in ph if cf is not None]))) if any(cf is not None for cf, *_ in ph) else None,
                clock_R_to_X_median=S.clk(int(np.median([cp for _, cp, *_ in ph if cp is not None]))) if any(cp is not None for _, cp, *_ in ph) else None,
                earlier_by_minutes=quant(both) if both else None,
                share_deeper_than_minus_0_7_final_R=round(float(np.mean([p[3] for p in ph])), 4),
                share_deeper_than_minus_0_7_R_to_X=round(float(np.mean([p[4] for p in ph])), 4))
    out["reproduction_zone_map_3"] = reproduce(out)
    out["verdicts"] = verdicts(out, sessions)
    return out


def reproduce(out):
    """FINAL-R / FINAL-X, weekday, N >= 60 against studies/zone_map_3_2026_10_01/check_results.json (point values)."""
    ref = json.loads((ROOT / "studies/zone_map_3_2026_10_01/check_results.json").read_text(encoding="utf-8"))
    rows, ok = {}, True
    for s in ("ADR", "ODR", "RDR"):
        sl = out["slices"].get(f"{s} weekday N60+ all")
        if not sl: continue
        for e, ev in (("FR", "R"), ("FX", "X")):
            b, c = ref["by"][f"{s} {ev} wd N60+"], ref["comparators"][f"{s} {ev} N60+"]["equal_area_histograms"]
            mine = dict(mass=sl[f"{e} mass"][0], landed=sl[f"{e} landed"][0], transfer=sl[f"{e} transfer"][0], a3=sl[f"{e} A3 zones minus histograms"][0])
            theirs = dict(mass=b["mass"][0], landed=b["landed"][0], transfer=b["ratio"][0], a3=c["zones_minus_histograms"][0])
            same = all(abs(mine[k] - theirs[k]) < 1e-4 for k in mine)
            ok &= same
            rows[f"{s} {ev}"] = dict(this_study=mine, zone_map_3=theirs, equal=same)
    return dict(equal=ok, rows=rows)


def verdicts(out, sessions):
    v = {}
    for s in sessions:
        mech = out["mechanism"].get(f"{s} all", {})
        val = lambda k: mech[k][0] if k in mech else float("nan")
        a1 = val("late final R after final X, of known final R") >= 0.10
        a2 = val("late deep, of targets: R→X") <= 0.5 * val("late deep, of targets: final R")
        cc = val(f"R→X {R.SAME_M5}, of targets") < 0.05 and val(f"R→X {R.SAME_M5}, of targets") + val(f"R→X {R.NO_PRE_X}, of targets") < 0.30
        for c in ("N20-59", "N60+"):
            sl = out["slices"].get(f"{s} weekday {c} all")
            if not sl: continue
            b1, b2, b3 = (three(sl[k][1]) for k in ("R3-R1 transfer", "R2-R1 transfer", "R3-R1 excess over null"))
            vr, vx, vf = (three(sl[f"{e} A3 zones minus histograms"][1]) for e in ("PX", "FX", "FR"))
            flags_ = []
            for i in INSTS:
                si = out["slices"].get(f"{s} weekday {c} {i}")
                if not si: continue
                for k, pooled in (("R3-R1 transfer", b1), ("R2-R1 transfer", b2), ("R3-R1 excess over null", b3), ("PX A3 zones minus histograms", vr), ("FX A3 zones minus histograms", vx)):
                    iv = three(si[k][1]) if k in si else None          # a reversal: worse alone though not together, or better against worse
                    if (iv == "хуже" and pooled != "хуже") or (iv == "лучше" and pooled == "хуже"):
                        flags_.append(f"{i}: {k} {iv} (вместе: {pooled})")
            passed = a1 and a2 and cc and "хуже" not in (b1, b2, b3)
            v[f"{s} {c}"] = {"а1 смешение материально": a1, "а2 R→X его снимает": a2, "с статусы в пределах": cc,
                             "б1 перенос R3 против R1": b1, "б2 перенос R2 против R1": b2, "б3 избыток над null R3 против R1": b3,
                             "в-R A3 R→X": vr, "в-X A3 FINAL-X": vx, "A3 FINAL-R (повтор meaning/12)": vf,
                             "ветка": "пройдена" if passed else "не пройдена", "R4 нужен": vr == "лучше", "инструменты": flags_}
    return v


if __name__ == "__main__":
    main()
