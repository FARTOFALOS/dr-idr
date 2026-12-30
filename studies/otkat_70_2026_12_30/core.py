"""Что экран 23.5 показывал в каждый момент истории: семья, окна W1 / W2 / late, уровни отката и расширения.

Правила берутся из самого инструмента, не переписываются: `lab/scene24.py` (семья, R до вершины, X, исход DR),
`lab/tp11.py` (окна, места). Уровни повторяют `design/sozvezdiya-23-5/src/tp235.js`: синие — `tpLevels`, янтарные ½ и
70-й R — `tpDrawRDepth`, действующее окно — `tpToday` / `tpView` (история: по закрытым M5).

Данные читаются из lab/.runtime и никуда не пишутся. Протокол: README.md рядом.
"""
from __future__ import annotations

import sys
import types
from collections import defaultdict
from pathlib import Path

for _n in ("zonemap24", "cluster24", "contract"):        # не нужны здесь; тянут scipy и контракт
    sys.modules.setdefault(_n, types.ModuleType(_n))

HERE = Path(__file__).resolve().parent


def attach(root):
    """root — рабочая копия, в lab/.runtime которой лежит история (только чтение)."""
    sys.path.insert(0, str(Path(root) / "lab"))
    global sc, tp11
    import scene24 as sc  # noqa: F811
    import tp11  # noqa: F811
    return sc, tp11


INSTS, SESSIONS = ("NQ", "ES", "YM"), ("ADR", "ODR", "RDR")
WINDOWS = ("BEFORE", "W1", "W2", "LATE")
MIN_POINTS = 5                 # tpDrawRDepth: меньше пяти известных откатов — отметки нет


def sessions(inst, S):
    """Подтверждённые сессии по датам: ключ семьи, итог (R до вершины, X, DR) и путь в направленных тиках."""
    import numpy as np
    B = sc._base(inst)
    start, formed, end = sc.SESS[S]
    shift, miss = sc.SHIFT[S], sc._missing(inst, B, S)
    out = []
    for i, m in enumerate(B["boxes"]):
        if m["session"] != S or m["conf"] is None: continue
        act, gaps = int(m["conf"]) - shift, miss.get(i, [])
        if any(T < act for T in gaps): continue                     # подтверждение не установлено
        d = m["side"]; e = m["idr_high"] if d == 1 else m["idr_low"]; w = int(m["idr_high"] - m["idr_low"])
        opp = int(d * ((m["dr_low"] if d == 1 else m["dr_high"]) - e))
        own = int(d * ((m["dr_high"] if d == 1 else m["dr_low"]) - e))
        rows = sc._rows(B, i, shift)
        ev = sc.measure(rows, act, end, d, e, opp, True)
        T = [t for t in range(formed + 5, end + 1, 5)]
        full = not any(t > act for t in gaps)
        a = np.array([[rows[t][1], rows[t][2], rows[t][3], rows[t][4]] if t in rows else [0, 0, 0, 0] for t in T], dtype=np.int64)
        o, h, l, c = a.T
        if d == 1: O, H, L, C = o - e, h - e, l - e, c - e
        else: O, H, L, C = e - o, e - l, e - h, e - c
        out.append(dict(i=i, date=m["date"], key=(m["weekday"], d, sc.window_of(act, formed)), act=act, d=d, e=int(e), w=w,
                        opp=opp, own=own, full=full, T=np.array(T), O=O, H=H, L=L, C=C, have=np.array([t in rows for t in T]),
                        outcome=ev["outcome"], brk=ev["break"], R=ev["R"], X=ev["X"],
                        kR=sc.cell(ev["R"]["v"], w) if ev["R"]["s"] == "known" else None,
                        bR=(ev["R"]["t"] - formed) // 15 if ev["R"]["s"] == "known" else None,
                        kX=sc.cell(ev["X"]["v"], w) if ev["X"]["s"] == "known" else None,
                        bX=(ev["X"]["t"] - formed) // 15 if ev["X"]["s"] == "known" else None))
    out.sort(key=lambda r: r["date"])
    return out, formed, end


def need(n): return tp11.need(n)


def levels(pack):
    """Уровни одного окна: цена в десятых долях SD (линия стоит на k/10). pack — сессии окна (T_W)."""
    R = sorted((m["kR"] for m in pack if m["kR"] is not None), reverse=True)
    X = sorted((m["kX"] for m in pack if m["kX"] is not None), reverse=True)
    n, K = len(pack), len(R)
    out = {}
    if K >= MIN_POINTS:
        out["A50"] = R[-(-K // 2) - 1]                               # tpDrawRDepth: ks[ceil(K/2) - 1]
        out["A70"] = R[-(-7 * K // 10) - 1]                          # tpDrawRDepth: ks[ceil(0.7 K) - 1]
        asc = R[::-1]                                                # зеркало синей: до этой глубины дошли 70 % / 50 %
        out["M70"] = asc[-(-7 * K // 10) - 1] + 1                    # ближний (верхний) край полосы
        out["M50"] = asc[-(-K // 2) - 1] + 1
    for q in (70, 50):
        k = -(-q * n // 100)
        if n and len(X) >= k: out["B%d" % q] = X[k - 1]              # tpLevels
    return out


def view(past, formed, win, end):
    """Окна и уровни, которые экран строит из семьи past (все даты раньше сегодняшней)."""
    N = len(past)
    T = [m for m in past if m["outcome"] == "held"]
    tp = tp11.windows([dict(R=m["R"]) for m in T], formed, win, end, N)
    W = tp["windows"]
    out = {}
    for w in WINDOWS:
        if not W[w]: continue
        b0, b1 = W[w]
        pack = [m for m in T if m["bR"] is not None and b0 <= m["bR"] < b1]
        if not pack: continue                                        # окно без сессий на экран не ставится
        z = tp11.bands([(m["kR"], m["bR"], n) for n, m in enumerate(pack)], N, b0, b1 - 1)["zones"]
        out[w] = dict(b=(b0, b1), n=len(pack), lv=levels(pack), zones=[(q["price"][0], q["price"][1], q["n"]) for q in z],
                      kR=sorted(m["kR"] for m in pack))
    return dict(N=N, nT=len(T), windows=W, view=out)


def families(ss):
    fam = defaultdict(list)
    for s in ss: fam[s["key"]].append(s)
    return fam


def shown(s, V, formed):
    """Какое окно стояло на экране на каждом закрытии M5 от подтверждения до слома DR или конца блока (tpToday, tpView):
    окно сегодняшней самой глубокой точки после подтверждения, если в нём есть сессии; иначе W1; иначе первое непустое.
    Возвращает список (индекс закрытой свечи или -1 на самом подтверждении, окно)."""
    has, W = V["view"], V["windows"]
    rest = "W1" if "W1" in has else next((w for w in WINDOWS if w in has), None)
    if rest is None: return []
    j0 = int((s["act"] - formed) // 5)                                # первая свеча после подтверждения
    out, lo, wd = [(j0 - 1, rest)], None, None
    for j in range(j0, len(s["T"])):
        if lo is None or s["L"][j] < lo:
            lo = s["L"][j]; b = (int(s["T"][j]) - 5 - formed) // 15
            wd = next((w for w in WINDOWS if W[w] and W[w][0] <= b < W[w][1]), None)
        if s["brk"] is not None and s["T"][j] >= s["brk"]: break      # на закрытии слома экран уходит к семье слома
        out.append((j, wd if wd in has else rest))
    return out
