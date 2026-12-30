"""Показы линий на истории и что было после них. Протокол: README.md (записан до первого счёта).

usage: python -B run.py <рабочая копия с lab/.runtime> <INST> <SESSION> <out.npz> [--placebo] [--memory] [--reps N]

--placebo: вместо настоящего пути после показа берётся один путь монетки (проверка самого счёта);
--memory: в плацебо каждое десятое касание A70 / B70 / B50, ушедшее за линию, отражается назад (счёт обязан увидеть).
В таблицах нет цен, но есть даты: они остаются на компьютере владельца, в репозиторий идут только доли из report.py.
"""
import hashlib
import sys

import numpy as np
from numba import njit

import core

LINES = ("B70", "B50", "A70", "A50", "M70", "M50")
SHIFTS = range(-5, 6)                  # десятые SD вдоль цены: минус — глубже для отката, ближе к коробке для расширения
D20 = np.array([5, 10, 20])            # 0,25 / 0,5 / 1,0 SD в двадцатых долях
TEST_FROM = "2016-01-01"

LINE_COLS = ("disp", "line", "shift", "ahead", "touch", "touch_dr", "touch_live", "o25", "o50", "o100", "top", "to_b50", "to_b70",
             "mirror", "coin_touch", "coin_back", "coin_done", "dist")
DISP_COLS = ("sid", "date", "win", "N", "n", "places", "place_a70", "green", "green_span", "sd_a70", "sd_b70", "A70", "A50", "B70", "B50",
             "low", "low_dr", "broken", "left", "held", "kR", "close", "active_end")
HIND_COLS = ("date", "win", "n", "a70", "a50", "b70", "b50")
PLACE_COLS = ("disp", "kind", "shift", "ahead", "enter", "held", "coin_back", "coin_done", "size")   # kind 0: самое населённое место, 1: блок ½…70-й R
SEEN_COLS = ("date", "line", "kind", "hit")   # kind 1: видна к концу сессии, 0: стояла впереди в момент показа


@njit(cache=False)
def after(lo, hi, cl, j0, w, K, up, dn):
    """Линия K (двадцатые SD) ниже цены, свечи с номера j0: (номер первого касания или -1, исход).
    Исход: 1 — назад на up, 0 — за линию на dn, 0.5 — обе цены в одной свече, nan — не решено до конца блока.
    В свече касания «за линию» — по её краю, «назад» — только по закрытию (порядок внутри свечи неизвестен)."""
    n, t = len(lo), -1
    for j in range(j0, n):
        if 20 * lo[j] <= K * w: t = j; break
    if t < 0: return t, np.nan
    U, L = (K + up) * w, (K - dn) * w
    b, a = 20 * lo[t] <= L, 20 * cl[t] >= U
    if a or b: return t, 0.5 if (a and b) else (1.0 if a else 0.0)
    for j in range(t + 1, n):
        b, a = 20 * lo[j] <= L, 20 * hi[j] >= U
        if a or b: return t, 0.5 if (a and b) else (1.0 if a else 0.0)
    return t, np.nan


@njit(cache=False)
def coin(O, H, L, C, j0, sg, lo, hi, cl):
    """Те же свечи с номера j0, каждая со знаком sg, от закрытия свечи j0 - 1; пишет путь в lo, hi, cl."""
    p, pn = C[j0 - 1], C[j0 - 1]
    for j in range(j0, len(O)):
        s = sg[j]
        on = pn + s * (O[j] - p)
        if s == 1: hi[j] = on + H[j] - O[j]; lo[j] = on - (O[j] - L[j])
        else: hi[j] = on + O[j] - L[j]; lo[j] = on - (H[j] - O[j])
        p, pn = C[j], on + s * (C[j] - O[j])
        cl[j] = pn


@njit(cache=False)
def coins(O, H, L, C, j0, w, Ks, side, ok, reps, seed):
    """Монетка на каждую линию и каждый её сдвиг: доли «дошла», «назад» и «решено» (0,5 SD). Ks, ok: (линий, сдвигов)."""
    np.random.seed(seed)
    n, m, z = len(O), Ks.shape[0], Ks.shape[1]
    r, num, den = np.zeros((m, z)), np.zeros((m, z)), np.zeros((m, z))
    lo, hi, cl = np.zeros(n, np.int64), np.zeros(n, np.int64), np.zeros(n, np.int64)
    sg = np.ones(n, np.int64)
    for _ in range(reps):
        for j in range(j0, n): sg[j] = 1 if np.random.random() < 0.5 else -1
        coin(O, H, L, C, j0, sg, lo, hi, cl)
        nlo, nhi, ncl = -hi, -lo, -cl
        for i in range(m):
            for x in range(z):
                if not ok[i, x]: continue
                t, o = after(lo, hi, cl, j0, w, Ks[i, x], 10, 10) if side[i] < 0 else after(nlo, nhi, ncl, j0, w, -Ks[i, x], 10, 10)
                if t >= 0:
                    r[i, x] += 1
                    if o == o: num[i, x] += o; den[i, x] += 1
    return r / reps, num / reps, den / reps


@njit(cache=False)
def blocks(O, H, L, C, j0, w, Ks, ok, dn, reps, seed):
    """Монетка для блока: вход в ближний край Ks, назад на 0,5 SD раньше, чем за дальний край (dn двадцатых)."""
    np.random.seed(seed)
    n, z = len(O), len(Ks)
    r, num, den = np.zeros(z), np.zeros(z), np.zeros(z)
    lo, hi, cl = np.zeros(n, np.int64), np.zeros(n, np.int64), np.zeros(n, np.int64)
    sg = np.ones(n, np.int64)
    for _ in range(reps):
        for j in range(j0, n): sg[j] = 1 if np.random.random() < 0.5 else -1
        coin(O, H, L, C, j0, sg, lo, hi, cl)
        for x in range(z):
            if not ok[x]: continue
            t, o = after(lo, hi, cl, j0, w, Ks[x], 10, dn)
            if t >= 0:
                r[x] += 1
                if o == o: num[x] += o; den[x] += 1
    return r / reps, num / reps, den / reps


def seed(*a): return int(hashlib.sha256("|".join(map(str, a)).encode()).hexdigest()[:8], 16)


def kth(sorted_desc, q):                 # ceil(q K)-й сверху, q в сотых
    return sorted_desc[..., -(-q * sorted_desc.shape[-1] // 100) - 1]


def main():
    root, inst, S, out = sys.argv[1:5]
    placebo, memory = "--placebo" in sys.argv, "--memory" in sys.argv
    reps = int(sys.argv[sys.argv.index("--reps") + 1]) if "--reps" in sys.argv else 200
    core.attach(root)
    ss, formed, end = core.sessions(inst, S)
    line_rows, disp_rows, hind_rows, place_rows, seen_rows = [], [], [], [], []
    boot, sid = np.random.default_rng(seed("boot", inst, S)), 0
    for key, g in core.families(ss).items():
        for n, s in enumerate(g):
            if s["date"] < TEST_FROM or not s["full"] or s["act"] >= end: continue
            past = [m for m in g[:n] if m["date"] < s["date"]]
            V = core.view(past, formed, key[2], end) if past else None
            if not V or not V["view"]: continue
            sid += 1
            date, w, opp = int(s["date"].replace("-", "")), s["w"], s["opp"]
            O, H, L, C = s["O"], s["H"], s["L"], s["C"]
            nb, a0 = len(O), int((s["act"] - formed) // 5)              # a0: первая свеча после подтверждения

            # «сдержала слово» для своих: DR устоял, откат в этом окне (как отбирает сама отметка), уровни — из прошлого
            if s["outcome"] == "held" and s["bR"] is not None and not placebo:
                for name, v in V["view"].items():
                    if v["b"][0] <= s["bR"] < v["b"][1] and len(v["kR"]) >= core.MIN_POINTS:
                        lv = v["lv"]
                        hind_rows.append((date, core.WINDOWS.index(name), v["n"], s["kR"] >= lv["A70"], s["kR"] >= lv["A50"],
                                          s["kX"] >= lv["B70"] if "B70" in lv else np.nan, s["kX"] >= lv["B50"] if "B50" in lv else np.nan))

            sh = core.shown(s, V, formed)
            first, at = {}, dict(sh)
            for j, name in sh: first.setdefault(name, j)
            for name, j in first.items():
                v, j1 = V["view"][name], j + 1
                if len(v["kR"]) < core.MIN_POINTS or j1 >= nb: continue
                lv, c = v["lv"], int(C[j])
                hiB = int(H[:j1].max())                                 # синяя: касания считаются от конца часа коробки
                loA = int(L[a0:j1].min()) if j >= a0 else None          # янтарная: откат считается от подтверждения
                lo, hi, cl = L.copy(), H.copy(), C.copy()
                if placebo:
                    rng = np.random.default_rng(seed("placebo", inst, S, s["date"], name))
                    coin(O, H, L, C, j1, np.where(rng.random(nb) < 0.5, 1, -1).astype(np.int64), lo, hi, cl)
                bj = next((x for x in range(j1, nb) if cl[x] < opp), None)   # свеча, закрывшаяся за противоположным DR
                stop = nb if bj is None else bj + 1

                R = np.array(v["kR"])
                kx = np.array([m["kX"] for m in past if m["outcome"] == "held" and m["bR"] is not None and v["b"][0] <= m["bR"] < v["b"][1]])
                sdA, sdB = (kth(-np.sort(-boot.choice(a, (100, len(a))), axis=1), 70).std() / 10 for a in (R, kx))
                kc = None if loA is None else (10 * loA) // w
                green = [k for k in set(v["kR"]) if kc is None or k <= kc]
                zs = sorted(v["zones"], key=lambda z: -z[2])
                did = len(disp_rows)
                disp_rows.append((sid, date, core.WINDOWS.index(name), V["N"], v["n"], len(zs),
                                  next((i + 1 for i, z in enumerate(zs) if z[0] <= lv["A70"] < z[1]), 0), len(green),
                                  max(green) - min(green) + 1 if green else 0, sdA, sdB, lv["A70"], lv["A50"], lv.get("B70", np.nan), lv.get("B50", np.nan),
                                  10 * int(lo[j1:].min()) / w, 10 * int(lo[j1:stop].min()) / w, bj is not None, end - int(s["T"][j]),
                                  {"held": 1, "broken": 0}[s["outcome"]], np.nan if s["kR"] is None else s["kR"], 10 * c / w, sh[-1][1] == name))

                names = [k for k in LINES if k in lv]
                Ks = np.array([[2 * (lv[k] + d) for d in SHIFTS] for k in names])
                side = np.array([1 if k[0] == "B" else -1 for k in names])
                top0, bot0 = 20 * max(hiB, c), 20 * min(c, c if loA is None else loA)
                ok = np.where(side[:, None] > 0, Ks * w > top0, Ks * w < bot0)          # впереди в момент показа
                cr, cn, cd = coins(O, H, L, C, j1, w, Ks, side, ok, reps, seed("coin", inst, S, s["date"], name, placebo))
                for i, k in enumerate(names):
                    up, sg = side[i] > 0, -int(side[i])
                    P = (lo, hi, cl)
                    if memory and k in ("A70", "B70", "B50"):
                        P = remember(P, up, j1, w, lv[k], np.random.default_rng(seed("mem", inst, S, s["date"], name, k)).random() < 0.1)
                    Q = (-P[1], -P[0], -P[2]) if up else P
                    for x, dlt in enumerate(SHIFTS):
                        K = int(Ks[i, x])
                        if not ok[i, x]: line_rows.append((did, LINES.index(k), dlt, 0) + (np.nan,) * 14); continue
                        o = [after(*Q, j1, w, sg * K, int(d), int(d)) for d in D20]
                        t = o[0][0]
                        top = b50 = b70 = mir = np.nan
                        if t >= 0 and not up:                            # после касания, до слома DR: новая вершина; синие 50 и 70 окна
                            hs = P[1][t + 1:stop]
                            top = float(len(hs) and hs.max() > P[1][a0:t + 1].max())
                            b50, b70 = (float(len(hs) and 10 * hs.max() >= lv[q] * w) if q in lv else np.nan for q in ("B50", "B70"))
                        if dlt == 0:                                     # столько же от закрытия показа в другую сторону
                            mir = float(20 * P[0][j1:].min() <= 40 * c - K * w) if up else float(20 * P[1][j1:].max() >= 40 * c - K * w)
                        line_rows.append((did, LINES.index(k), dlt, 1, t >= 0, 0 <= t < stop, at.get(t) == name if not placebo else np.nan, *(q[1] for q in o),
                                          top, b50, b70, mir, cr[i, x], cn[i, x], cd[i, x], abs(K * w - 20 * c) / 20 / w))

                # блок: вошла в ближний край — ушла на 0,5 SD назад раньше, чем за дальний край (самое населённое место; ½…70-й R)
                for kind, z in ((0, zs[0] if zs else None), (1, (lv["A70"], lv["A50"] + 1))):
                    if z is None: continue
                    Kz = np.array([[2 * (z[1] + d) for d in SHIFTS]]); okz = Kz * w < bot0
                    zr, zn, zd = blocks(O, H, L, C, j1, w, Kz[0], okz[0], 2 * (z[1] - z[0]), reps, seed("block", inst, S, s["date"], name, kind, placebo))
                    for x, dlt in enumerate(SHIFTS):
                        if not okz[0, x]: place_rows.append((did, kind, dlt, 0) + (np.nan,) * 4 + (z[1] - z[0],)); continue
                        t, o = after(lo, hi, cl, j1, w, int(Kz[0, x]), 10, 2 * (z[1] - z[0]))
                        place_rows.append((did, kind, dlt, 1, t >= 0, o, zn[x], zd[x], z[1] - z[0]))

            # что видно к концу сессии: линии действующего окна и взятые линии прежних окон (tpPrior; после слома — tpKeep)
            if not placebo and sh:
                hit = lambda k, a, b: b > a and 10 * int(H[a:b].max()) >= k * w
                cur = sh[-1][1]
                drawn = set()
                for q in ("B70", "B50"):
                    k = V["view"][cur]["lv"].get(q)
                    if k is not None: drawn.add(k); seen_rows.append((date, LINES.index(q), 1, hit(k, 0, nb)))
                for name in core.WINDOWS[:core.WINDOWS.index(cur)]:
                    for q in ("B70", "B50"):
                        k = V["view"][name]["lv"].get(q) if name in V["view"] else None
                        if k is not None and k not in drawn and hit(k, 0, nb): drawn.add(k); seen_rows.append((date, LINES.index(q), 1, 1))
                for name, j in first.items():                            # линии, стоявшие впереди в момент показа своего окна
                    for q in ("B70", "B50"):
                        k = V["view"][name]["lv"].get(q)
                        if k is not None and not hit(k, 0, j + 1): seen_rows.append((date, LINES.index(q), 0, hit(k, j + 1, nb)))

    tab = lambda r, cols: np.array(r, float).reshape(-1, len(cols))
    np.savez_compressed(out, lines=tab(line_rows, LINE_COLS), disp=tab(disp_rows, DISP_COLS), hind=tab(hind_rows, HIND_COLS),
                        place=tab(place_rows, PLACE_COLS), seen=tab(seen_rows, SEEN_COLS))
    print(inst, S, "sessions", sid, "displays", len(disp_rows), flush=True)


def remember(P, up, j1, w, k, hit):
    """Подсаженная память: если линия после касания ушла за себя (не в самой свече касания), путь после касания отражается от линии."""
    if not hit: return P
    lo, hi, cl = P
    Q, sg = ((-hi, -lo, -cl), -1) if up else (P, 1)
    t, o = after(*Q, j1, w, sg * 2 * k, 10, 10)
    if t < 0 or o != 0.0 or 20 * Q[0][t] <= (sg * 2 * k - 10) * w: return P
    lo, hi, cl, m = lo.copy(), hi.copy(), cl.copy(), int(round(2 * k * w / 10))
    a, b, c = lo[t + 1:].copy(), hi[t + 1:].copy(), cl[t + 1:].copy()
    lo[t + 1:], hi[t + 1:], cl[t + 1:] = m - b, m - a, m - c
    return lo, hi, cl


if __name__ == "__main__":
    main()
