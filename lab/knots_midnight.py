"""The STD knots of the day from midnight ET: how many are NOT reached by the end of New York (operator 03.12.2026:
«возьмёшь 0:0 по Нью-Йорку … если были … такие уровни, минимум 2 … в какой процентности они не отрабатывали»).

No control here: the plain count. Every trading day 2006–2025 (2026 hidden), NQ ES YM, the rule of lab/knots235.py.
  * at 00:00 ET the knots of yesterday's RDR and today's ADR (ADR formed at 20:30) — already reached between 20:30 and
    00:00, or open at 00:00; an open one: reached by 08:30 / by 16:00, or not reached by 16:00.
  * the knots that form later that day: at ODR's formation (04:00, holding ODR) and at RDR's (10:30, holding RDR),
    reached from their formation by 16:00 or not.
  * per day: the nearest open knot above and below the price at 00:00, and «every open knot of 00:00 reached».
Distance = |knot − price at 00:00| / yesterday's full range (18:00–17:00), as in lab/knots_backtest.py.

Run: python -B lab/knots_midnight.py [NQ ES YM]  → lab/.runtime/knots_backtest/midnight.json (aggregates only)
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))
import knots235 as KN  # noqa: E402
from knots_backtest import OUT, box, day_arrays, first_touch  # noqa: E402

BANDS = ((0, .1), (.1, .25), (.25, .5), (.5, 1), (1, 1.5), (1.5, 99))


def run(inst):
    days, tick = day_arrays(inst)
    tol = KN.TOL[inst]
    rows, dayrows = [], []          # rows: group, n, dist, pts, pre (touched before 00:00), t_hit (from 00:00 / formation)
    prev_rdr, prev_range = None, None
    for dk in sorted(days):
        D = days[dk]
        t, o, h, l, c = D
        wd = pd.Timestamp(np.datetime64(dk, 'D')).weekday()
        full = len(t) and t.min() <= -300 and t.max() >= 900
        if wd <= 4 and full and prev_rdr is not None and prev_range:
            adr = box(D, -270, -210)
            if adr is not None and (t < 0).any():
                p0 = float(c[t < 0][-1])                                  # the price at 00:00 ET
                S = {'PREV': prev_rdr, 'ADR': adr}
                lv = KN.grid('PREV', prev_rdr) + KN.grid('ADR', adr)
                K = KN.knots(lv, tol)
                ps = np.array([k['p'] for k in K], float)
                if len(ps):
                    pre = first_touch(t, h, l, float(c[t < -210][-1]), ps, -210, 0)
                    hit = first_touch(t, h, l, p0, ps, 0, 960)
                    for i, k in enumerate(K):
                        rows.append(('00:00', k['n'], abs(ps[i] - p0) / prev_range, abs(ps[i] - p0), not np.isnan(pre[i]), hit[i], ps[i] > p0))
                    op = np.isnan(pre)
                    up, dn = op & (ps > p0), op & (ps < p0)
                    near_up = np.flatnonzero(up)[np.argmin(ps[up])] if up.any() else None
                    near_dn = np.flatnonzero(dn)[np.argmax(ps[dn])] if dn.any() else None
                    dayrows.append(dict(open=int(op.sum()), all_reached=bool(op.any() and not np.isnan(hit[op]).any()),
                                        up=None if near_up is None else (abs(ps[near_up] - p0) / prev_range, not np.isnan(hit[near_up])),
                                        dn=None if near_dn is None else (abs(ps[near_dn] - p0) / prev_range, not np.isnan(hit[near_dn]))))
                # knots that form later in the day, each with the session formed then
                for name, (start, formed, _end) in (('ODR', KN.SESS['ODR']), ('RDR', KN.SESS['RDR'])):
                    bx = box(D, start, formed)
                    if bx is None: break
                    S[name] = bx
                    lv = sum((KN.grid(k, s) for k, s in S.items()), [])
                    new = [k for k in KN.knots(lv, tol) if any(q[0] == name for q in k['members'])]
                    if not new: continue
                    pf = float(c[t < formed][-1])
                    qs = np.array([k['p'] for k in new], float)
                    hh = first_touch(t, h, l, pf, qs, formed, 960)
                    for i, k in enumerate(new):
                        rows.append((name, k['n'], abs(qs[i] - pf) / prev_range, abs(qs[i] - pf), False, hh[i], qs[i] > pf))
        r = box(D, 570, 630)
        if r is not None: prev_rdr = r
        if full: prev_range = float(h.max() - l.min())
    return rows, dayrows


def pct(x):
    return round(100 * float(np.mean(x)), 1) if len(x) else None


def summarize(rows, dayrows):
    g = np.array([r[0] for r in rows]); n = np.array([r[1] for r in rows]); dist = np.array([r[2] for r in rows])
    pts = np.array([r[3] for r in rows]); pre = np.array([r[4] for r in rows]); hit = np.array([r[5] for r in rows], float)
    reached = ~np.isnan(hit)
    out = {}
    m0 = g == '00:00'
    out['узлы на 00:00 (RDR вчера + ADR)'] = dict(
        всего=int(m0.sum()), дней=len(dayrows),
        достигнуты_до_00_00=pct(pre[m0]),
        открыты_на_00_00=int((m0 & ~pre).sum()),
        из_открытых_достигнуты_до_08_30=pct(reached[m0 & ~pre] & (hit[m0 & ~pre] < 510)),
        из_открытых_достигнуты_до_16_00=pct(reached[m0 & ~pre]),
        из_открытых_НЕ_достигнуты_до_16_00=pct(~reached[m0 & ~pre]))
    for nm in ('ODR', 'RDR'):
        m = g == nm
        out[f'узлы, образованные на {nm}'] = dict(всего=int(m.sum()), достигнуты_до_16_00=pct(reached[m]), НЕ_достигнуты_до_16_00=pct(~reached[m]))
    allm = (m0 & ~pre) | (g != '00:00')
    out['все узлы дня (открытые на 00:00 + новые)'] = dict(всего=int(allm.sum()), НЕ_достигнуты_до_16_00=pct(~reached[allm]))
    # by distance and by the number of sessions (the open knots of 00:00 and the new ones together)
    out['не достигнуты до 16:00 · по расстоянию'] = [
        dict(расстояние=f'{a}–{b if b < 99 else "…"} дн. диапазона', узлов=int((allm & (dist >= a) & (dist < b)).sum()),
             медиана_пунктов=round(float(np.median(pts[allm & (dist >= a) & (dist < b)])), 2) if (allm & (dist >= a) & (dist < b)).any() else None,
             НЕ_достигнуты=pct(~reached[allm & (dist >= a) & (dist < b)])) for a, b in BANDS]
    out['не достигнуты до 16:00 · по числу сессий'] = {f'{k} сессии': pct(~reached[allm & (n == k)]) for k in (2, 3, 4) if (allm & (n == k)).any()}
    # per day
    dd = [d for d in dayrows if d['open']]
    out['по дням'] = dict(
        дней_с_открытым_узлом_на_00_00=len(dd),
        все_открытые_узлы_достигнуты=pct([d['all_reached'] for d in dd]),
        хотя_бы_один_НЕ_достигнут=pct([not d['all_reached'] for d in dd]))
    for side, nm in (('up', 'ближайший узел выше цены'), ('dn', 'ближайший узел ниже цены')):
        xs = [d[side] for d in dayrows if d[side] is not None]
        ds = np.array([x[0] for x in xs]); ok = np.array([x[1] for x in xs])
        out['по дням'][nm] = dict(дней=len(xs), достигнут_до_16_00=pct(ok), НЕ_достигнут=pct(~ok),
                                  по_расстоянию=[dict(расстояние=f'{a}–{b if b < 99 else "…"}', дней=int(((ds >= a) & (ds < b)).sum()),
                                                      НЕ_достигнут=pct(~ok[(ds >= a) & (ds < b)])) for a, b in BANDS if ((ds >= a) & (ds < b)).any()])
    both = [d for d in dayrows if d['up'] and d['dn']]
    out['по дням']['хотя бы один из двух ближайших достигнут'] = pct([d['up'][1] or d['dn'][1] for d in both])
    return out


if __name__ == '__main__' and '--screen' not in sys.argv:
    insts = [a for a in sys.argv[1:] if not a.startswith('--')] or ['NQ', 'ES', 'YM']
    rep = {}
    for inst in insts:
        rep[inst] = summarize(*run(inst))
        print(inst, json.dumps(rep[inst], ensure_ascii=False), flush=True)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'midnight.json').write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')


# ---------------------------------------------------------------- the lines as the screen shows them (operator 03.12)
# «я тебе имею в виду те линии … зелёными кругами … если они образуются, в этом дне цена должна их проторговать».
# The screen keeps both sides of yesterday's RDR and of ADR; a session of today (ODR, RDR), once confirmed, keeps only
# its confirmed side (app.js::stdKnots, playSide). Every green line of the day: formed when its latest session formed;
# reached = traded through from then until 16:00 (ADR lines: from 20:30, so a touch before midnight counts).
def run_screen(inst):
    from knots_backtest import confirm
    days, tick = day_arrays(inst)
    tol = KN.TOL[inst]
    lines, perday = [], []
    prev_rdr = prev_range = None
    for dk in sorted(days):
        D = days[dk]
        t, o, h, l, c = D
        wd = pd.Timestamp(np.datetime64(dk, 'D')).weekday()
        full = len(t) and t.min() <= -300 and t.max() >= 900
        if wd <= 4 and full and prev_rdr is not None and prev_range:
            S, side, seen, day_l = {'PREV': prev_rdr}, {}, set(), []
            for name, (start, formed, end) in (('ADR', KN.SESS['ADR']), ('ODR', KN.SESS['ODR']), ('RDR', KN.SESS['RDR'])):
                bx = box(D, start, formed)
                if bx is None: break
                S[name] = bx
                if name != 'ADR':
                    cf = confirm(D, bx, formed, end)
                    side[name] = (cf[1],) if cf else (1, -1)
                lv = []
                for k, s in S.items(): lv += KN.grid(k, s, side.get(k, (1, -1)))
                for K in KN.knots(lv, tol):
                    key = round(K['p'], 3)
                    if key in seen or not any(q[0] == name for q in K['members']): continue
                    seen.add(key)
                    pf = float(c[t < formed][-1])
                    hit = first_touch(t, h, l, pf, np.array([K['p']]), formed, 960)[0]
                    day_l.append((name, K['n'], abs(K['p'] - pf) / prev_range, not np.isnan(hit)))
            lines += day_l
            if day_l: perday.append(day_l)
        r = box(D, 570, 630)
        if r is not None: prev_rdr = r
        if full: prev_range = float(h.max() - l.min())
    return lines, perday


def summarize_screen(lines, perday, ndays):
    ok = np.array([x[3] for x in lines]); g = np.array([x[0] for x in lines]); dist = np.array([x[2] for x in lines]); n = np.array([x[1] for x in lines])
    out = dict(торговых_дней=ndays, дней_с_зелёными_линиями=len(perday), линий=len(lines),
               НЕ_достигнуты_до_16_00=pct(~ok),
               по_сессии={nm: dict(линий=int((g == nm).sum()), НЕ_достигнуты=pct(~ok[g == nm])) for nm in ('ADR', 'ODR', 'RDR')},
               по_числу_сессий={f'{k}': dict(линий=int((n == k).sum()), НЕ_достигнуты=pct(~ok[n == k])) for k in (2, 3, 4) if (n == k).any()},
               по_расстоянию=[dict(расстояние=f'{a}–{b if b < 99 else "…"}', линий=int(((dist >= a) & (dist < b)).sum()), НЕ_достигнуты=pct(~ok[(dist >= a) & (dist < b)]))
                              for a, b in BANDS if ((dist >= a) & (dist < b)).any()],
               дни=dict(все_линии_дня_достигнуты=pct([all(x[3] for x in d) for d in perday]),
                        хотя_бы_одна_НЕ_достигнута=pct([not all(x[3] for x in d) for d in perday]),
                        ни_одна_не_достигнута=pct([not any(x[3] for x in d) for d in perday])))
    for kk in (1, 2, 3):
        dd = [d for d in perday if len(d) == kk] if kk < 3 else [d for d in perday if len(d) >= 3]
        out['дни'][f'{kk}{"+" if kk == 3 else ""} линии в дне: все достигнуты'] = dict(дней=len(dd), доля=pct([all(x[3] for x in d) for d in dd]))
    return out


def main_screen(insts):
    rep = {}
    for inst in insts:
        lines, perday = run_screen(inst)
        days, _ = day_arrays(inst)
        nd = sum(1 for k in days if pd.Timestamp(np.datetime64(k, 'D')).weekday() <= 4)
        rep[inst] = summarize_screen(lines, perday, nd)
        print(inst, json.dumps(rep[inst], ensure_ascii=False), flush=True)
    (OUT / 'screen_lines.json').write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')


if __name__ == '__main__' and '--screen' in sys.argv:
    main_screen([a for a in sys.argv[1:] if not a.startswith('--')] or ['NQ', 'ES', 'YM'])
