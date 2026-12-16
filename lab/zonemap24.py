"""DR Lab design 24 — the zone map of R and X, `zone-map-3`: DR-LAB-ZONE-MAP-2.0 with the corrections of its audit
(meaning/lens/2026-10-01-zone-map-2/otvet-auditora.md), adopted by the operator on 01.10.2026. Meaning: meaning/12.

One rule makes the zones; it replaces V2's watershed, merge and floor:
  D(cell) = the number of the family's known events of one kind (R or X) in the 3 x 3 cells around a cell of the grid
  0.1 width x 15 minutes, at every cell, empty ones included. A zone is a connected region of cells (8-neighbourhood)
  whose D is at least half of the region's own maximum and which holds no cell above that maximum: the half-height
  region of its own apex.
Consequences, each a property of superlevel sets rather than a convention:
  - a region is continuous: a cell where history had no event but its neighbours did belongs to it when its D does;
  - two concentrations are separate zones when the valley between them falls below half of each of them; a valley
    above half of the higher one makes them one ridge; a bump whose valley lies between the two halves is a shoulder
    of the higher one and stays outside its half-height region;
  - regions never overlap, and no step needs a tie-break: a component of a superlevel set is a set.
A region is a zone only with at least max(4, ceil(0.05 N)) sessions; every other known event is the residual. The share
of a zone is its sessions / N; unknown and no-event stay in N and never receive a place.

Diagnostics are properties of a zone, never a permission to exist: the same zone on three shifted grids and on
resampled sessions (Jaccard of member sets), and a path-null measured on sessions that did not shape the zone (the
older half finds the region, the newer half is compared with sign-flipped copies of its own paths).
Today's status of a zone (HOLDS / POSSIBLE / IMPOSSIBLE) follows the reachable set of the final event (§23-24 of V2).

Screen 23.5 (operator 30.10.2026, «прикрути бэкэнд к фронтенду», the drawing unchanged): a family asked with the flag
':tcells' takes its constellations from the joint table itself, `table-cells-1`: a star cell is a cell of the table holding
at least 2 known sessions (one session is not a place); star cells at most 2 cells apart in both price and time (one cell
between them at most) are one constellation; it needs the same support, max(4, ceil(0.05 N)) sessions. Nothing is smoothed:
a constellation holds only cells where sessions really are, its peak anchor is its strongest cell. The same record as a
zone, so the same diagnostics, statuses and drawing follow; the research table of zone-map-3 does not apply to it.

Screen 23.5, the semantic core DR-LAB-TP-1.1 (operator 03.11.2026): a window family (':held:tw=W1' …, lab/tp11.py) takes
its R constellations from the price bands of the window's sessions and, since 04.11, its X constellations from the price
bands of all their tops over 0.2-SD cells (`tp-bands-3`, key.zone_rule TP_BANDS); a top in the last 15 minutes of the
block never forms a place. The family T itself (TP_NONE) has none.
"""
from __future__ import annotations

import hashlib
import math

import numpy as np
from scipy import ndimage

import tp11

VERSION = "zone-map-3"
TABLE_RULE, TABLE_VERSION = "TABLE_CELLS", "table-cells-1"    # key.zone_rule of a family with ':tcells' and its algorithm
TABLE_MIN_CELL, TABLE_GAP = 2, 2                              # sessions of a star cell; the farthest star cell of one constellation
NULL_MODEL = "sign-flip-1"           # each M5 after the session's own activation reflected about the previous close
RATIO = 0.5                          # the half height
MIN_ABS, MIN_FRAC = 4, 0.05          # the minimum support
SHIFTS = ((1, 0), (0, 5), (0, 10))   # half price cell, minutes (V2 §30)
BOOT, NULL_REPS, YEAR_BOOT = 50, 200, 200
EIGHT = np.ones((3, 3), dtype=int)
# Research figures (studies/zone_map_3_2026_10_01, targets 2018-2025, weekday maps; exploratory, the corpus was seen):
# how often a zone of each status was realised, 30 / 60 / 120 minutes after the confirmation. Shown only in the research
# details of a zone (meaning/12 §4), never as today's chance.
STUDY = {"ADR R": ((29.1, 42.7, 63.5), (4.1, 4.2, 4.8)), "ADR X": ((34.5, 48.8, 66.7), (3.3, 3.5, 3.9)),
         "ODR R": ((27.9, 40.5, 60.8), (5.4, 5.7, 6.0)), "ODR X": ((32.9, 47.8, 65.9), (4.0, 4.1, 4.4)),
         "RDR R": ((31.7, 46.1, 62.9), (5.4, 5.5, 5.6)), "RDR X": ((26.6, 40.7, 56.5), (5.9, 6.5, 7.2))}


def study_refs(session, e):
    h, p = STUDY.get(f"{session} {e}", (None, None))
    if h is None: return None
    f = lambda v: " / ".join(f"{x:g}".replace(".", ",") for x in v)
    return dict(study_id="zone_map_3_2026_10_01", period="2018-2025",
                text=f"исследование 2018–2025 (разведка, не шанс на сегодня; карты по дню недели): «держится» сбывалась в {f(h)} %, "
                     f"«возможна» — в {f(p)} %, «невозможна» — ни разу (через 30 / 60 / 120 минут после подтверждения)")


def seed(*parts):
    """§23: every random procedure is seeded from the version, the family, the snapshot, the event and the test."""
    return int(hashlib.sha256("|".join(map(str, (VERSION,) + parts)).encode()).hexdigest()[:15], 16)


def cell_of(v, w, t, formed, dk=0, dt=0):
    """The price and time cell of an event (directed ticks v on width w, open minute t) on a grid shifted by dk half
    price cells and dt minutes."""
    return (20 * v - dk * w) // (2 * w), (t - formed - dt) // 15


def regions(pts, b_lo, b_hi):
    """The zone regions of a set of event cells (with multiplicity) on the time cells b_lo..b_hi. Returns a list of
    (cells, apex D, apex cells); no minimum support yet."""
    if not pts: return []
    ks = [p[0] for p in pts]
    k_lo, k_hi = min(ks) - 1, max(ks) + 1
    A = np.zeros((k_hi - k_lo + 1, b_hi - b_lo + 1), dtype=np.int64)
    for k, b in pts:
        if b_lo <= b <= b_hi: A[k - k_lo, b - b_lo] += 1
    D = ndimage.correlate(A, EIGHT, mode="constant", cval=0)
    peak = (D == ndimage.maximum_filter(D, size=3, mode="constant", cval=0)) & (D > 0)
    out, seen = [], set()
    for lam in sorted({D[i, j] / 2 for i, j in zip(*np.nonzero(peak))}, reverse=True):
        lab, _ = ndimage.label(D >= lam, structure=EIGHT)
        for i, j in zip(*np.nonzero(peak & (D == 2 * lam))):
            L = lab[i, j]
            if (lam, L) in seen: continue
            seen.add((lam, L))
            mask = lab == L
            if D[mask].max() != D[i, j]: continue                      # a higher cell inside: not its own apex
            cells = [(int(a) + k_lo, int(b) + b_lo) for a, b in zip(*np.nonzero(mask))]
            apex = [(int(a) + k_lo, int(b) + b_lo) for a, b in zip(*np.nonzero(mask & (D == D[i, j])))]
            out.append((cells, int(D[i, j]), apex))
    return out


def zone_map(points, N, b_lo, b_hi):
    """points: [(k, b, session_id)] the known events (one per session); N: the whole family. Zones ordered by start
    time, then share, then nearness to u = 0 (V2 §21); the residual is every known session outside them."""
    need = max(MIN_ABS, math.ceil(MIN_FRAC * N))
    where = {}
    for k, b, sid in points: where.setdefault((k, b), []).append(sid)
    zones, used = [], set()
    for cells, top, apex in regions([(k, b) for k, b, _ in points], b_lo, b_hi):
        members = sorted({s for c in cells for s in where.get(c, ())})
        if len(members) < need: continue
        cs = set(cells)
        anchor = min(apex, key=lambda c: (c[1], abs(2 * c[0] + 1), c[0]))      # V2 §11: the canonical peak anchor
        k0, k1 = min(c[0] for c in cells), max(c[0] for c in cells) + 1
        zones.append(dict(cells=sorted(cs), members=members, n=len(members), apex_D=top, anchor=anchor,
                          price=[k0, k1], time=[min(c[1] for c in cells), max(c[1] for c in cells) + 1]))
        used.update(members)
    near0 = lambda z: 0 if z["price"][0] <= 0 < z["price"][1] else z["price"][0] if z["price"][0] > 0 else -z["price"][1]
    zones.sort(key=lambda z: (z["time"][0], -z["n"], near0(z)))
    return dict(zones=zones, residual=sorted({s for _, _, s in points} - used), need=need)


def table_map(points, N, b_lo, b_hi):
    """The constellations of the joint table (module note): the same result as zone_map. points: [(k, b, session_id)]."""
    need = max(MIN_ABS, math.ceil(MIN_FRAC * N))
    where = {}
    for k, b, sid in points:
        if b_lo <= b <= b_hi: where.setdefault((k, b), []).append(sid)
    stars = {c for c, v in where.items() if len(v) >= TABLE_MIN_CELL}
    zones, seen = [], set()
    for c0 in sorted(stars):
        if c0 in seen: continue
        comp, stack = [c0], [c0]
        seen.add(c0)
        while stack:
            q = stack.pop()
            for o in stars - seen:
                if abs(o[0] - q[0]) <= TABLE_GAP and abs(o[1] - q[1]) <= TABLE_GAP:
                    seen.add(o); comp.append(o); stack.append(o)
        members = sorted({s for c in comp for s in where[c]})
        if len(members) < need: continue
        top = max(len(where[c]) for c in comp)
        anchor = min((c for c in comp if len(where[c]) == top), key=lambda c: (c[1], abs(2 * c[0] + 1), c[0]))
        zones.append(dict(cells=sorted(comp), members=members, n=len(members), apex_D=top, anchor=anchor,
                          price=[min(c[0] for c in comp), max(c[0] for c in comp) + 1], time=[min(c[1] for c in comp), max(c[1] for c in comp) + 1]))
    near0 = lambda z: 0 if z["price"][0] <= 0 < z["price"][1] else z["price"][0] if z["price"][0] > 0 else -z["price"][1]
    zones.sort(key=lambda z: (z["time"][0], -z["n"], near0(z)))
    used = {s for z in zones for s in z["members"]}
    return dict(zones=zones, residual=sorted({s for _, _, s in points} - used), need=need)


def _jaccard(a, b):
    a, b = set(a), set(b)
    return len(a & b) / len(a | b) if a | b else 0.0


def _match(zone, other):
    """The zone of another map that shares most members (Jaccard of member sets); ties: the earlier, then nearer 0."""
    best = 0.0
    for z in other["zones"]:
        best = max(best, _jaccard(zone["members"], z["members"]))
    return best


def _flip(path, act_i, rng, reps, e, r_before_x=False):
    """Sign-flip copies of one session (the null of the synthesis §11): every M5 after the activation reflected with
    p = 1/2 about the previous synthetic close. Returns (values, indices) of the R (min low) or X (max high) per copy;
    r_before_x: R over the M5 before the copy's first M5 of its high (inf: no M5 before it, no period)."""
    seg = path[act_i + 1:]
    c0 = path[act_i, 2]
    prev = np.concatenate([[c0], seg[:-1, 2]])
    dL, dH, dC = seg[:, 0] - prev, seg[:, 1] - prev, seg[:, 2] - prev
    eps = rng.choice((-1.0, 1.0), size=(reps, len(seg)))
    cl = c0 + np.cumsum(eps * dC, axis=1)
    pv = np.concatenate([np.full((reps, 1), c0), cl[:, :-1]], axis=1)
    lo = pv + np.where(eps > 0, dL, -dH)
    hi = pv + np.where(eps > 0, dH, -dL)
    if e == "R" and r_before_x:
        lo = np.where(np.arange(lo.shape[1])[None, :] < hi.argmax(1)[:, None], lo, np.inf)
    return (lo.min(1), lo.argmin(1)) if e == "R" else (hi.max(1), hi.argmax(1))


def map_of(members, e, formed, end, win, ids, dk=0, dt=0, weights=None, rule=None, n_need=None):
    """The zone map of event e for snapshot members (scene24 records), optionally on a shifted grid or with resampling
    weights (a session counted w times); rule TABLE_RULE: the constellations of the joint table; tp11.BANDS_RULE: the
    price bands of a window family (R) and the price bands of its tops over 0.2-SD cells (X); tp11.NONE_RULE: none."""
    pts = []
    for i, m in enumerate(members):
        x = m[e]
        if x["s"] != "known": continue
        k, b = cell_of(x["v"], m["w"], x["t"], formed, dk, dt)
        for _ in range(1 if weights is None else int(weights[i])): pts.append((k, b, ids[i]))
    t_first, t_last = formed + 15 * win + 5, end - 5
    n = len(members) if weights is None else int(sum(weights))
    if n_need is not None and rule in (tp11.BANDS_RULE, tp11.NONE_RULE): n = int(n_need)    # TP-2.0: support from N of F
    lo, hi = (t_first - formed - dt) // 15, (t_last - formed - dt) // 15
    if rule == tp11.NONE_RULE:
        return dict(zones=[], residual=sorted({s for _, _, s in pts}), need=tp11.need(n))
    if rule == tp11.BANDS_RULE: return (tp11.xbands if e == "X" else tp11.bands)(pts, n, lo, hi)
    return (table_map if rule == TABLE_RULE else zone_map)(pts, n, lo, hi)


def evaluate(snap, e):
    """The zone map of one event of a snapshot of lab/scene24.py, with every zone's passport and diagnostics."""
    mem, sch = snap["members"], snap["schedule"]
    formed, end = sch["formed"], sch["end"]
    win = (snap["key"]["window"][0] - formed) // 15
    ids = [m["id"] for m in mem]
    N = len(mem)
    rule = snap["key"].get("zone_rule")
    version = TABLE_VERSION if rule == TABLE_RULE else tp11.BANDS_VERSION if rule in (tp11.BANDS_RULE, tp11.NONE_RULE) else VERSION
    nb = (snap.get("tp") or {}).get("n_base")     # TP-2.0: a TP map takes its support from N of the whole family F
    zm = map_of(mem, e, formed, end, win, ids, rule=rule, n_need=nb)
    unknown = sum(1 for m in mem if m[e]["s"] == "unknown")
    none = sum(1 for m in mem if m[e]["s"] == "none")
    base = dict(algorithm_version=version, family_scope=snap["key"].get("scope", "weekday"), family_id=snap["family_id"],
                snapshot_id=snap["snapshot_id"], event_id=e, N_family=N, n_residual_total=len(zm["residual"]),
                unknown_count=unknown, no_event_count=none, min_support=zm["need"], study_refs=None if rule is not None else study_refs(snap["key"]["session"], e))
    # diagnostics on the whole map (once per event)
    shifted = [map_of(mem, e, formed, end, win, ids, dk, dt, rule=rule, n_need=nb) for dk, dt in SHIFTS]
    rng = np.random.default_rng(seed(snap["family_id"], snap["snapshot_id"], e, "bootstrap"))
    boots = [map_of(mem, e, formed, end, win, ids, weights=rng.multinomial(N, np.full(N, 1 / N)), rule=rule, n_need=nb) for _ in range(BOOT)] if N else []
    older = mem[:N // 2]
    disc = map_of(older, e, formed, end, win, ids[:N // 2], rule=rule, n_need=None if nb is None else nb // 2) if len(older) else dict(zones=[])
    newer = [m for m in mem[N // 2:] if m[e]["s"] == "known"]
    grid = np.array(snap["grid"])
    zones = []
    for z_i, z in enumerate(zm["zones"]):
        label = f"{e}{z_i + 1}"
        zid = hashlib.sha1("|".join(map(str, (snap["snapshot_id"], e, z["anchor"], version))).encode()).hexdigest()[:12]
        jac = [round(_match(z, s), 3) for s in shifted]
        rec = [_match(z, b) for b in boots]
        out = dict(base, zone_id=zid, label=label, peak_anchor=list(z["anchor"]), cell_mask=[list(c) for c in z["cells"]],
                   price_low=z["price"][0], price_high=z["price"][1], time_start=formed + 15 * z["time"][0], time_end=formed + 15 * z["time"][1],
                   member_session_ids=z["members"], n_zone=z["n"], p_snapshot=z["n"] / N if N else None,
                   grid_member_jaccard=dict(price_half=jac[0], time_5=jac[1], time_10=jac[2], min=min(jac)),
                   bootstrap_recovery=dict(mean=round(float(np.mean(rec)), 3) if rec else None,
                                           share_ge_half=round(float(np.mean([r >= 0.5 for r in rec])), 3) if rec else None, of=len(rec)))
        out.update(_null(z, disc, newer, grid, formed, e, snap, z_i))
        zones.append(out)
    return dict(base, zones=zones, residual_ids=zm["residual"],
                residual_share=len(zm["residual"]) / N if N else None)


def _null(z, disc, newer, grid, formed, e, snap, z_i):
    """§33.1 on held-out sessions: the older half's zone overlapping this one most (cells) is frozen; the newer half's
    known events are compared with sign-flipped copies of their own paths in that frozen region."""
    out = dict(null_model_id=NULL_MODEL)
    cs = set(map(tuple, z["cells"]))
    best, frozen = 0.0, None
    for d in disc["zones"]:
        j = _jaccard(cs, set(map(tuple, d["cells"])))
        if j > best: best, frozen = j, set(map(tuple, d["cells"]))
    if frozen is None:
        return dict(out, null_status="not_applicable: the older half has no zone at this place")
    if len(newer) < 10:
        return dict(out, null_status="not_applicable: fewer than 10 known events in the newer half")
    rng = np.random.default_rng(seed(snap["family_id"], snap["snapshot_id"], e, z_i, "null"))
    real, H = [], []
    for m in newer:
        x = m[e]
        real.append(cell_of(x["v"], m["w"], x["t"], formed) in frozen)
        P = np.array([q if q is not None else [np.nan] * 3 for q in m["path"]], dtype=float)
        ai = int(np.searchsorted(grid, m["act"]))
        vals, idx = _flip(P, ai, rng, NULL_REPS, e, snap["key"].get("r_event") == "R_BEFORE_X")
        ok = np.isfinite(vals)
        t = grid[ai + 1 + idx] - 5
        k = np.floor_divide(10 * np.where(ok, vals, 0).astype(np.int64), m["w"])
        b = (t - formed) // 15
        H.append(np.array([bool(o) and (int(kk), int(bb)) in frozen for o, kk, bb in zip(ok, k, b)]))
    real = np.array(real, dtype=float); H = np.array(H, dtype=float)
    q_null = H.mean(0)
    p_real, p_null = float(real.mean()), float(np.median(q_null))
    yrs = np.array([int(m["date"][:4]) for m in newer]); uy = np.unique(yrs)
    yr = np.random.default_rng(seed(snap["family_id"], snap["snapshot_id"], e, z_i, "null-years"))
    ex = []
    for _ in range(YEAR_BOOT):
        wts = np.zeros(len(newer))
        for y in yr.choice(uy, len(uy)): wts += yrs == y
        ex.append((wts @ real) / wts.sum() - np.median((wts @ H) / wts.sum()))
    return dict(out, null_status="measured", null_frozen_overlap=round(best, 3), null_validation_n=len(newer),
                p_real_mask=round(p_real, 4), p_null_mask=round(p_null, 4), null_excess=round(p_real - p_null, 4),
                null_interval=[round(float(x), 4) for x in np.percentile(ex, [5, 95])],
                minimum_detectable_excess=round(float(np.percentile(q_null, 95) - p_null), 4))


def status(cells, e, q, v10, w, t_next, formed, last_open):
    """Today's status of one zone (V2 §23-24, the slice convention of zone-map-3: t_next = the close of the last closed
    M5, the earliest open of a new extreme). q = the cell of today's provisional pair, v10 = 10 x its directed value;
    q = None before the first M5 after the activation has closed."""
    cs = set(map(tuple, cells))
    if q is not None and q in cs: return "HOLDS"
    if t_next > last_open: return "IMPOSSIBLE"
    for k, b in cs:
        if q is not None and not (k * w < v10 if e == "R" else (k + 1) * w > v10): continue      # no extreme yet: any price
        if formed + 15 * b + 10 >= t_next and formed + 15 * b <= last_open: return "POSSIBLE"
    return "IMPOSSIBLE"


def pre_today(rows):
    """Today's R before the extreme (lab/scene24.py, module note) from closed M5 [(close, low, high)] after the
    activation, directed ticks. Returns (candidate, past, low): candidate = (close, low) of the lowest low before the
    first M5 of the running high (None when that high is on the first M5); past = the lowest M5 from the running high on
    that undercuts the candidate (the only one that becomes R if a new high follows; 16.12); low = the lowest of these, which a later M5 must undercut to become R (None before any M5)."""
    if not rows: return None, [], None
    jh = 0
    for i, r in enumerate(rows):
        if r[2] > rows[jh][2]: jh = i
    cand = None
    for r in rows[:jh]:
        if cand is None or r[1] < cand[1]: cand = (r[0], r[1])
    past, low = [], None if cand is None else cand[1]
    # operator 16.12 (NQ, window late: «зелёные светятся на откате 9,1 % выше, чем сейчас цена — это же невозможно»): R before X is the lowest low of ALL the M5 before the new high: of the successive lower lows after the
    # running high only the lowest (the last) can still become R
    for r in rows[jh:]:
        if low is None or r[1] < low: past = [(r[0], r[1])]; low = r[1]
    return cand, past, low


def status_pre(cells, q, past, v10, w, t_next, formed, last_open):
    """Today's status of one zone of R before the extreme: HOLDS when today's candidate cell q lies in it; POSSIBLE when
    a new high on a later M5 can still make a past cell R in it, or a strictly lower low (cell k with k w < v10, any
    price before the first M5) on a later M5 that leaves one more M5 for the new high; else IMPOSSIBLE."""
    cs = set(map(tuple, cells))
    if q is not None and tuple(q) in cs: return "HOLDS"
    if t_next > last_open: return "IMPOSSIBLE"
    if any(tuple(c) in cs for c in past): return "POSSIBLE"
    for k, b in cs:
        if v10 is not None and not k * w < v10: continue
        if max(t_next, formed + 15 * b) <= min(formed + 15 * b + 10, last_open - 5): return "POSSIBLE"
    return "IMPOSSIBLE"


def history_clock(cells, times, t_next, formed, last_open):
    """DR-LAB-NOW-1.0 F2: the history clock of a zone — a property of the family's history, independent of today's
    reachability (status above). times: the open minutes of the zone's family events; t_next: the slice (close of the
    last closed M5). FUTURE_PRESENT = some event closes after the slice; FUTURE_EMPTY = none, but a cell of the zone is
    still open in time; PAST_ONLY = none, and the zone's window is over."""
    if any(t + 5 > t_next for t in times): return "FUTURE_PRESENT"
    if any(formed + 15 * b + 10 >= t_next and formed + 15 * b <= last_open for _, b in cells): return "FUTURE_EMPTY"
    return "PAST_ONLY"
