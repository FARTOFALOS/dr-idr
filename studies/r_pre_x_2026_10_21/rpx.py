"""R→X, «откат до окончательной вершины»: the research object of studies/r_pre_x_2026_10_21 (README there).

The author's «откат до экстремума сессии» (docs/STRATEGY.md §1.6: the deepest retracement before the session's extreme
in the direction of the confirmation is made), measured on the M5 of one historical session of a screen-24 family.
Research only: the screen, the contract SC-1.1 and zone-map-3 do not use it.

On one session, with the directed M5 of lab/scene24.py after its own activation (the activating M5 excluded) to its
block end:
- the final X = the highest directed high; its M5 = the FIRST M5 reaching it (scene24's X time);
- R→X = the lowest directed low strictly after the activation and strictly before that M5. That M5 itself is not used:
  inside one M5 the order of its low and its high is unknown. Its time = the open minute of the first M5 of the minimum.
Statuses; every one stays in the family's N:
- KNOWN;
- NO_PRE_X_PERIOD: the final X is on the first M5 after the activation, there is no M5 before it;
- SAME_M5_UNRESOLVED: the low of the final-X M5 is strictly deeper than every low before it (an equal low leaves the
  value and its first M5 known);
- UNKNOWN: the final X is unknown (an M5 missing on the horizon: scene24's rule, the missing M5 could hold a higher
  high), so its M5 is unknown too;
- NONE: no M5 on the horizon at all (scene24 «none»).

    python -B studies/r_pre_x_2026_10_21/rpx.py      # the synthetic cases A-H of the Deep Research report no. 17
"""
from __future__ import annotations

import numpy as np

KNOWN, NO_PRE_X, SAME_M5, UNKNOWN, NONE = "KNOWN", "NO_PRE_X_PERIOD", "SAME_M5_UNRESOLVED", "UNKNOWN", "NONE"
STATUSES = (KNOWN, NO_PRE_X, SAME_M5, UNKNOWN, NONE)


def directed(row, d, e):
    """(low, high, close) of an M5 row (close minute, o, h, l, c; ticks) in directed ticks from the edge e; a short
    takes its directed low from the physical high (the formula of lab/scene24.py, written out again here)."""
    _, _, h, l, c = row
    return (l - e, h - e, c - e) if d == 1 else (e - h, e - l, e - c)


def from_rows(rows, start, end, d, e):
    """The reference: a plain loop over raw M5 rows {close minute: (close, o, h, l, c)} in ticks; start = the close of
    the activating M5 (excluded), end = the block end (the M5 closing at it included)."""
    expected = list(range(start + 5, end + 1, 5))
    if not expected: return dict(s=NONE)
    if any(T not in rows for T in expected): return dict(s=UNKNOWN)
    obs = [(T, directed(rows[T], d, e)) for T in expected]
    x = max(q[1] for _, q in obs)
    j = next(i for i, (_, q) in enumerate(obs) if q[1] == x)
    out = dict(x=x, xt=obs[j][0] - 5)
    if j == 0: return dict(out, s=NO_PRE_X, first_low=obs[0][1][0])
    lows = [q[0] for _, q in obs[:j]]
    v = min(lows)
    if obs[j][1][0] < v: return dict(out, s=SAME_M5)
    return dict(out, s=KNOWN, v=v, t=obs[lows.index(v)][0] - 5)


def from_path(lo, hi):
    """The same on arrays of the directed lows and highs of the M5 after the activation, in order, none missing.
    Returns (status, value, index of its first M5, index of the final-X M5)."""
    if not len(hi): return NONE, None, None, None
    j = int(np.argmax(hi))                       # numpy's argmax / argmin return the first extreme
    if j == 0: return NO_PRE_X, None, None, 0
    i = int(np.argmin(lo[:j]))
    if lo[j] < lo[i]: return SAME_M5, None, None, j
    return KNOWN, lo[i], i, j


def of_member(m, grid):
    """R→X of a member record of lab/scene24.py::_snapshot (its directed path on the family grid, act = the close of its
    activating M5). Also the low of the first M5 after the activation (for NO_PRE_X_PERIOD: is the report's case C)."""
    s = m["X"]["s"]
    if s != "known": return dict(s=UNKNOWN if s == "unknown" else NONE)
    ai = grid.index(m["act"])
    seg = np.array(m["path"][ai + 1:], dtype=np.int64)
    st, v, i, j = from_path(seg[:, 0], seg[:, 1])
    out = dict(s=st, xt=grid[ai + 1 + j] - 5, first_low=int(seg[0, 0]))
    if st == KNOWN: out.update(v=int(v), t=grid[ai + 1 + i] - 5)
    return out


# ---------- the synthetic cases of the report (no. 17, «Воспроизводимая проверка») and the edges of this definition ----------
def _selftest():
    W = 10                                                   # width 10 ticks: u = ticks / 10, long, edge 0

    def rows(spec):
        return {T: (T, c, h, l, c) for T, l, h, c in spec}

    def both(spec, act=0, end=None, d=1, e=0):
        end = max(T for T, *_ in spec) if end is None else end
        ref = from_rows(rows(spec), act, end, d, e)
        if ref["s"] in (UNKNOWN, NONE): return ref
        obs = [directed(rows(spec)[T], d, e) for T in range(act + 5, end + 1, 5)]
        st, v, i, _ = from_path(np.array([q[0] for q in obs]), np.array([q[1] for q in obs]))
        assert st == ref["s"] and (st != KNOWN or (v == ref["v"] and act + 5 * i == ref["t"])), (spec, ref, st, v, i)
        return ref

    cases = []
    # A. normal_pre_x: -0.2, then -0.6, then the final X +1.2 -> KNOWN -0.6 at the open of its M5
    a = both([(5, -2, 1, 0), (10, -6, 0, -3), (15, -1, 12, 10)])
    cases.append(("A normal_pre_x", a["s"] == KNOWN and a["v"] == -6 and a["t"] == 5))
    # B. x_first_then_deep_selloff: the final X on the first M5, later -1.0 -> NO_PRE_X_PERIOD, the late low gets no place
    b = both([(5, 0, 12, 10), (10, -5, 8, -3), (15, -10, -2, -8)])
    cases.append(("B x_first_then_deep_selloff", b["s"] == NO_PRE_X and "v" not in b))
    # C. the report's same_m5 on the FIRST M5 (low -0.5 and the final X in one M5): by this study's definition there is
    #    no M5 before the top, so NO_PRE_X_PERIOD; its first-M5 low (-0.5) is kept apart for the report's reading
    c = both([(5, -5, 12, 10), (10, 2, 9, 5)])
    cases.append(("C same_m5 on the first M5 -> NO_PRE_X_PERIOD, first low kept", c["s"] == NO_PRE_X and c["first_low"] == -5))
    # C'. the same on a later M5: -0.2 before, then one M5 with low -0.5 and the final X -> SAME_M5_UNRESOLVED
    c2 = both([(5, -2, 3, 0), (10, -5, 12, 10)])
    cases.append(("C' same_m5 after a pre-X M5", c2["s"] == SAME_M5))
    # D. missing_before_x: an M5 missing before the final X -> UNKNOWN
    d = from_rows(rows([(5, -2, 1, 0), (15, -1, 12, 10)]), 0, 15, 1, 0)
    cases.append(("D missing_before_x", d["s"] == UNKNOWN))
    # E. missing_after_x: the pre-X part complete, a gap after the top. With scene24's rule the final X itself is then
    #    unknown (the missing M5 could be higher), so the whole object is UNKNOWN (the report's own second branch of E)
    e = from_rows(rows([(5, -2, 1, 0), (10, -1, 12, 10), (20, -9, 0, -5)]), 0, 20, 1, 0)
    cases.append(("E missing_after_x -> UNKNOWN (final X unknown)", e["s"] == UNKNOWN))
    # F. ties: the same pre-X minimum on two M5 -> one value, the time of the first
    f = both([(5, -4, 1, 0), (10, 0, 3, 2), (15, -4, 2, 0), (20, 1, 12, 10)])
    cases.append(("F ties: one value, the first M5", f["s"] == KNOWN and f["v"] == -4 and f["t"] == 0))
    # G. short reflection: the mirrored short has the same directed R→X (edge = IDR low, prices mirrored)
    lng = [(5, -2, 1, 0), (10, -6, 0, -3), (15, -1, 12, 10)]
    sht = [(T, 100 - h, 100 - l, 100 - c) for T, l, h, c in lng]          # physical prices of the mirror, IDR low at 100
    g1, g2 = both(lng), both(sht, d=-1, e=100)
    cases.append(("G short reflection", g1 == g2))
    # H. the denominator is a property of the family, checked on the base by run.py (every status stays in N)
    # I. the final-X M5's low equal to the pre-X minimum -> KNOWN (its value and first M5 are known)
    i = both([(5, -4, 1, 0), (10, -4, 12, 10)])
    cases.append(("I equal low on the top's M5 -> KNOWN", i["s"] == KNOWN and i["v"] == -4 and i["t"] == 0))
    # J. the final X reached again later after a deeper low: only the M5 before its FIRST M5 count
    j = both([(5, -2, 3, 0), (10, -1, 12, 10), (15, -9, 0, -5), (20, -3, 12, 8)])
    cases.append(("J repeated final X: before its first M5 only", j["s"] == KNOWN and j["v"] == -2 and j["xt"] == 5))
    # K. no M5 on the horizon -> NONE
    cases.append(("K empty horizon -> NONE", from_rows({}, 0, 0, 1, 0)["s"] == NONE))
    for name, ok in cases: print(("  ok  " if ok else "  FAIL ") + name)
    return all(ok for _, ok in cases)


if __name__ == "__main__":
    raise SystemExit(0 if _selftest() else 1)
