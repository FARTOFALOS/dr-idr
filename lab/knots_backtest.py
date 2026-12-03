"""Backtest of the STD knots of 23.5 on the whole tape (operator 03.12.2026: «проделай все standard deviation … за 20 лет
… на всех инструментах … реальное подтверждение … коэффициент отработки»).

Question: when the STD grids of two or more sessions meet (a knot, lab/knots235.py), does the price come to that place
more often than to an ordinary STD step of the same day at the same distance? A knot is a target only if it beats the
single levels; a high raw share alone says nothing (near levels are reached anyway).

Events. Every trading day 2006–2025 (2026 hidden), NQ ES YM, at the three moments a grid appears: ADR formed (20:30 the
evening before: grids of yesterday's RDR and ADR), ODR formed (04:00: + ODR), RDR formed (10:30: + RDR). A knot is NEW
at a moment if it holds the session formed then. Its price = the knot's middle. The price at the moment = the close of
the last minute before it.

Reached = some later minute bar trades through the price: «в сессии» = before the end of the session just formed
(ADR 02:00, ODR 08:30, RDR 16:00), «до 16:00» = before 16:00 of the trading day. Minute tape, continuous (the hours
between sessions count).

Control. The single levels (in no knot) of all grids present at that moment, both sides, pooled over all days. Knot and
control are compared inside the same moment and distance band: distance = |level − price| / yesterday's full range (18:00–17:00 high −
low), bands of 0.05 up to 2.0, and the same direction (above / below the price). Expected = the control's share in the
knot's band; lift = observed − expected, in percentage points; intervals = 95 % by resampling whole days (1000 times).

Also: the share by the number of sessions in the knot, by its distance, by its side against the formed session's box
colour (green box = close > open), and after a confirmation: knots ahead in the confirmed direction, not touched between
the formation and the confirmation, reached by the end of the session / 16:00 from the confirmation on.
And «реакция»: after the first touch, did the price turn back from the level by 10 % of yesterday's range before it went
10 % beyond it (within the rest of the day)?

Run: python -B lab/knots_backtest.py [NQ ES YM] [--fresh]   → lab/.runtime/knots_backtest/<inst>.npz + report.json (git-ignored)
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import knots235 as KN  # noqa: E402
from build_market import load_minutes, TICKS  # noqa: E402

OUT = Path(__file__).resolve().parent / '.runtime' / 'knots_backtest'
MOMENTS = [('ADR', -210, 120), ('ODR', 240, 510), ('RDR', 630, 960)]   # (session formed, minute formed, its end)
DAY_END = 960
BANDS = np.arange(0, 2.0001, 0.05)


def day_arrays(inst):
    df = load_minutes(inst)
    tick = TICKS[inst]
    d = pd.to_datetime(df['date'].astype(str)).to_numpy().astype('datetime64[D]').astype(np.int64)
    mod = df['mod'].to_numpy()
    tday = np.where(mod >= 18 * 60, d + 1, d)                          # 18:00 ET starts the next trading day
    tmin = np.where(mod >= 18 * 60, mod - 1440, mod)                   # day minute of the bar's open
    o, h, l, c = (df[k].to_numpy() for k in ('o', 'h', 'l', 'c'))
    order = np.lexsort((tmin, tday))
    tday, tmin, o, h, l, c = (a[order] for a in (tday, tmin, o, h, l, c))
    cut = np.r_[0, np.flatnonzero(np.diff(tday)) + 1, len(tday)]
    days = {}
    for a, z in zip(cut[:-1], cut[1:]):
        days[int(tday[a])] = (tmin[a:z], o[a:z], h[a:z], l[a:z], c[a:z])
    return days, tick


def box(D, start, formed):
    t, o, h, l, c = D
    m = (t >= start) & (t < formed)
    if m.sum() < (formed - start) * 0.9: return None                     # the formation hour must be there (minutes)
    # M5 bodies by the clock, as the page: IDR = highest / lowest body of the M5 candles of the hour
    b = (t[m] - start) // 5
    oo, cc = o[m], c[m]
    idx = np.unique(b)
    if len(idx) != (formed - start) // 5: return None
    first = np.r_[0, np.flatnonzero(np.diff(b)) + 1]
    last = np.r_[first[1:] - 1, len(b) - 1]
    mo, mc = oo[first], cc[last]
    idrH, idrL = float(np.maximum(mo, mc).max()), float(np.minimum(mo, mc).min())
    if idrH <= idrL: return None
    return dict(idrH=idrH, idrL=idrL, drH=float(h[m].max()), drL=float(l[m].min()), open=float(mo[0]), close=float(mc[-1]))


def confirm(D, bx, formed, end):
    """First M5 close beyond the DR after the formation (minute, side) or None — as build_boxes / the page."""
    t, o, h, l, c = D
    m = (t >= formed) & (t < end)
    if not m.any(): return None
    b = (t[m] - formed) // 5
    last = np.r_[np.flatnonzero(np.diff(b)), len(b) - 1]
    for i in last:
        cl, at = c[m][i], formed + (b[i] + 1) * 5
        if cl > bx['drH']: return at, 1
        if cl < bx['drL']: return at, -1
    return None


def first_touch(t, h, l, p0, ps, t_from, t_to):
    """For each level ps: the first minute in [t_from, t_to) whose bar trades through it (nan if none)."""
    m = (t >= t_from) & (t < t_to)
    if not m.any(): return np.full(len(ps), np.nan)
    tt, hh, ll = t[m], np.maximum.accumulate(h[m]), np.minimum.accumulate(l[m])
    out = np.full(len(ps), np.nan)
    up = ps >= p0
    iu = np.searchsorted(hh, ps[up], side='left')
    out[np.flatnonzero(up)] = np.where(iu < len(tt), tt[np.minimum(iu, len(tt) - 1)], np.nan)
    idn = np.searchsorted(-ll, -ps[~up], side='left')
    out[np.flatnonzero(~up)] = np.where(idn < len(tt), tt[np.minimum(idn, len(tt) - 1)], np.nan)
    return out


def reaction(t, h, l, p, up, t_hit, k, t_to):
    """After the first touch at t_hit: 1 = back by k before k beyond, 0 = beyond first, nan = neither (or the same bar)."""
    m = (t >= t_hit) & (t < t_to)
    hh, ll = h[m], l[m]
    if up:   # came from below: beyond = higher, back = lower
        a = np.flatnonzero(hh >= p + k); b = np.flatnonzero(ll <= p - k)
    else:
        a = np.flatnonzero(ll <= p - k); b = np.flatnonzero(hh >= p + k)
    ia = a[0] if len(a) else 10**9; ib = b[0] if len(b) else 10**9
    if ia == ib: return np.nan
    return 1.0 if ib < ia else 0.0


def run(inst):
    days, tick = day_arrays(inst)
    tol = KN.TOL[inst]
    keys = sorted(days)
    rows = []           # one row per level per moment
    prev_rdr, prev_range = None, None
    for di, dk in enumerate(keys):
        D = days[dk]
        t, o, h, l, c = D
        wd = pd.Timestamp(np.datetime64(dk, 'D')).weekday()
        rng_today = float(h[(t >= -360) & (t < 1020)].max() - l[(t >= -360) & (t < 1020)].min()) if len(t) else None
        rdr_today = box(D, 570, 630)
        if wd <= 4 and prev_rdr is not None and prev_range and prev_range > 0 and (t.min() <= -300):
            S = {'PREV': prev_rdr}
            for name, formed, end in MOMENTS:
                start = KN.SESS[name][0]
                bx = box(D, start, formed)
                if bx is None: break
                S[name] = bx
                lv = []
                for k, s in S.items(): lv += KN.grid(k, s)
                K = KN.knots(lv, tol)
                inK = {(q[0], q[1], q[2]) for Kq in K for q in Kq['members']}
                before = t < formed
                if not before.any(): break
                p0 = float(c[before][-1])
                new = [Kq for Kq in K if any(q[0] == name for q in Kq['members'])]
                ctrl = [q for q in lv if (q[0], q[1], q[2]) not in inK]
                ps = np.array([Kq['p'] for Kq in new] + [q[3] for q in ctrl], float)
                if not len(ps): continue
                kind = np.r_[np.ones(len(new)), np.zeros(len(ctrl))]
                nses = np.r_[[Kq['n'] for Kq in new], np.ones(len(ctrl))]
                hit_s = first_touch(t, h, l, p0, ps, formed, end)
                hit_d = first_touch(t, h, l, p0, ps, formed, DAY_END)
                dist = np.abs(ps - p0) / prev_range
                up = ps >= p0
                box_dir = 1 if bx['close'] > bx['open'] else (-1 if bx['close'] < bx['open'] else 0)
                cf = confirm(D, bx, formed, end)
                # after a confirmation: from its minute, levels ahead in its direction not touched since the formation
                hit_c = np.full(len(ps), np.nan); hit_cd = np.full(len(ps), np.nan); elig = np.zeros(len(ps), bool)
                if cf:
                    cm, cs = cf
                    seen = first_touch(t, h, l, p0, ps, formed, cm)
                    pc = float(c[t < cm][-1])
                    ahead = (ps - pc) * cs > 0
                    elig = ahead & np.isnan(seen)
                    if elig.any():
                        hit_c[elig] = first_touch(t, h, l, pc, ps[elig], cm, end)
                        hit_cd[elig] = first_touch(t, h, l, pc, ps[elig], cm, DAY_END)
                kk = 0.1 * prev_range
                rea = np.full(len(ps), np.nan)
                for i in np.flatnonzero(~np.isnan(hit_d) & (dist <= 1.5)):
                    rea[i] = reaction(t, h, l, ps[i], bool(up[i]), hit_d[i], kk, DAY_END)
                for i in range(len(ps)):
                    rows.append((dk, ['ADR', 'ODR', 'RDR'].index(name), kind[i], nses[i], dist[i], up[i], box_dir,
                                 0 if not cf else cf[1], elig[i], hit_s[i], hit_d[i], hit_c[i], hit_cd[i], rea[i]))
        if rdr_today is not None: prev_rdr = rdr_today
        if rng_today and (t.min() <= -300) and (t.max() >= 900): prev_range = rng_today
    cols = ['day', 'moment', 'knot', 'n', 'dist', 'up', 'box_dir', 'conf', 'elig', 'hit_s', 'hit_d', 'hit_c', 'hit_cd', 'react']
    A = np.array(rows, float)
    OUT.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(OUT / f'{inst.lower()}.npz', A=A, cols=np.array(cols))
    return A, cols


def lift(A, C, hitcol, mask_k, mask_c, rng):
    """Observed share of knots, expected from the control in the same moment × direction × distance band, and a day
    bootstrap of the difference."""
    k, c = A[mask_k], A[mask_c]
    def cell(X):
        return (X[:, C['moment']] * 2 + X[:, C['up']]) * 100 + np.minimum(np.digitize(X[:, C['dist']], BANDS), 99)
    ck, cc = cell(k), cell(c)
    hk, hc = ~np.isnan(k[:, C[hitcol]]), ~np.isnan(c[:, C[hitcol]])
    cells = np.unique(ck)
    rate = {}
    for z in cells:
        m = cc == z
        rate[z] = hc[m].mean() if m.sum() >= 30 else np.nan
    exp = np.array([rate[z] for z in ck])
    ok = ~np.isnan(exp)
    obs_s, exp_s, n = hk[ok].mean() if ok.any() else np.nan, exp[ok].mean() if ok.any() else np.nan, int(ok.sum())
    # bootstrap by day (knots of a resampled day set; control rates held fixed — their sampling error is much smaller)
    dk = k[ok, C['day']]; d = hk[ok].astype(float) - exp[ok]
    ud, inv = np.unique(dk, return_inverse=True)
    sd = np.bincount(inv, d); sn = np.bincount(inv)
    bs = []
    for _ in range(1000):
        pick = rng.integers(0, len(ud), len(ud))
        bs.append(sd[pick].sum() / max(1, sn[pick].sum()))
    lo, hi = np.percentile(bs, [2.5, 97.5]) if len(ud) else (np.nan, np.nan)
    return dict(n=n, days=int(len(ud)), reached=round(100 * obs_s, 1), expected=round(100 * exp_s, 1),
                lift_pp=round(100 * (obs_s - exp_s), 1), ci95_pp=[round(100 * lo, 1), round(100 * hi, 1)])


def report(results):
    rng = np.random.default_rng(3)
    out = {}
    for inst, (A, cols) in results.items():
        C = {k: i for i, k in enumerate(cols)}
        K, Ct = A[:, C['knot']] == 1, A[:, C['knot']] == 0
        near = A[:, C['dist']] <= 1.5
        yr = (A[:, C['day']].astype('datetime64[D]').astype('datetime64[Y]').astype(int) + 1970)
        R = dict(knots=int(K.sum()), control_levels=int(Ct.sum()))
        for hc, nm in (('hit_s', 'в сессии'), ('hit_d', 'до 16:00')):
            R[nm] = lift(A, C, hc, K & near, Ct & near, rng)
            R[nm + ' · по моменту'] = {m: lift(A, C, hc, K & near & (A[:, C['moment']] == i), Ct & near & (A[:, C['moment']] == i), rng) for i, m in enumerate(['ADR', 'ODR', 'RDR'])}
            R[nm + ' · 2 сессии'] = lift(A, C, hc, K & near & (A[:, C['n']] == 2), Ct & near, rng)
            R[nm + ' · 3+ сессии'] = lift(A, C, hc, K & near & (A[:, C['n']] >= 3), Ct & near, rng)
            R[nm + ' · 2006–2015'] = lift(A, C, hc, K & near & (yr <= 2015), Ct & near & (yr <= 2015), rng)
            R[nm + ' · 2016–2025'] = lift(A, C, hc, K & near & (yr >= 2016), Ct & near & (yr >= 2016), rng)
            bd = A[:, C['box_dir']]; side = np.where(A[:, C['up']] == 1, 1, -1)
            R[nm + ' · по цвету коробки'] = lift(A, C, hc, K & near & (bd != 0) & (side == bd), Ct & near & (bd != 0) & (side == bd), rng)
            R[nm + ' · против цвета коробки'] = lift(A, C, hc, K & near & (bd != 0) & (side == -bd), Ct & near & (bd != 0) & (side == -bd), rng)
        el = A[:, C['elig']] == 1
        R['после подтверждения, впереди · в сессии'] = lift(A, C, 'hit_c', K & near & el, Ct & near & el, rng)
        R['после подтверждения, впереди · до 16:00'] = lift(A, C, 'hit_cd', K & near & el, Ct & near & el, rng)
        # the raw share by distance (no control), the part a trader reads off the chart
        dist_rows = []
        for a, b in ((0, .1), (.1, .25), (.25, .5), (.5, 1), (1, 1.5)):
            m = K & (A[:, C['dist']] >= a) & (A[:, C['dist']] < b)
            mc = Ct & (A[:, C['dist']] >= a) & (A[:, C['dist']] < b)
            if m.sum():
                dist_rows.append(dict(dist=f'{a}–{b} дн. диапазона', knots=int(m.sum()),
                                      knot_reached_day=round(100 * np.mean(~np.isnan(A[m, C['hit_d']])), 1),
                                      single_reached_day=round(100 * np.mean(~np.isnan(A[mc, C['hit_d']])), 1)))
        R['доля по расстоянию (сырые)'] = dist_rows
        rk, rc = A[K & near, C['react']], A[Ct & near, C['react']]
        R['реакция после касания'] = dict(knots_n=int((~np.isnan(rk)).sum()), knots_turned=round(100 * np.nanmean(rk), 1),
                                         single_n=int((~np.isnan(rc)).sum()), single_turned=round(100 * np.nanmean(rc), 1))
        out[inst] = R
    return out


if __name__ == '__main__':
    insts = [a for a in sys.argv[1:] if not a.startswith('--')] or ['NQ', 'ES', 'YM']
    res = {}
    for inst in insts:
        p = OUT / f'{inst.lower()}.npz'
        if p.exists() and '--fresh' not in sys.argv:
            z = np.load(p); res[inst] = (z['A'], list(z['cols']))
        else:
            res[inst] = run(inst)
        print(inst, 'rows', len(res[inst][0]), flush=True)
    rep = report(res)
    (OUT / 'report.json').write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps(rep, ensure_ascii=False, indent=1))
