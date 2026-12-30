"""Сводка строк run.py: доли, сравнения и 95 % интервалы пересэмплированием торговых дат. Протокол: README.md.

usage: python -B report.py <папка с *.npz> <summary.json> [--short]
Файлы вида <INST>_<SESSION>.npz. В summary.json — только доли и счёт, без дат и цен.
"""
import glob
import json
import os
import sys

import numpy as np

from run import DISP_COLS, HIND_COLS, LINE_COLS, LINES, PLACE_COLS, SEEN_COLS

WIN = ("до окна", "W1", "W2", "late")
INST, SESS = ("NQ", "ES", "YM"), ("ADR", "ODR", "RDR")
REPS, SEED = 2000, 20261230
LC, DC, HC, PC, SC = ({k: i for i, k in enumerate(c)} for c in (LINE_COLS, DISP_COLS, HIND_COLS, PLACE_COLS, SEEN_COLS))


class Data:
    def __init__(self, folder):
        L, D, H, P, S = [], [], [], [], []
        off = 0
        for p in sorted(glob.glob(os.path.join(folder, "*_*.npz"))):
            i, s = os.path.basename(p)[:-4].split("_")
            z = np.load(p)
            tag = lambda a: np.c_[a, np.full(len(a), INST.index(i)), np.full(len(a), SESS.index(s))]
            l = z["lines"].copy(); l[:, 0] += off
            q = z["place"].copy(); q[:, 0] += off
            L.append(l); P.append(q); D.append(tag(z["disp"])); H.append(tag(z["hind"])); S.append(tag(z["seen"]))
            off += len(z["disp"])
        self.L = np.concatenate(L).reshape(-1, 11, len(LINE_COLS)); self.P = np.concatenate(P)
        self.D, self.H, self.S = np.concatenate(D), np.concatenate(H), np.concatenate(S)
        self.dates = np.unique(self.D[:, DC["date"]])
        rng = np.random.default_rng(SEED)
        self.W = rng.multinomial(len(self.dates), np.full(len(self.dates), 1 / len(self.dates)), REPS).astype(float)
        self.lineof = self.L[:, 0, LC["line"]].astype(int)
        self.dl = self.D[self.L[:, 0, 0].astype(int)]                       # показ каждой линии

    def by_date(self, date, cols):
        """Суммы столбцов по датам: (дат, столбцов)."""
        ix = np.searchsorted(self.dates, date)
        return np.stack([np.bincount(ix, c, len(self.dates)) for c in cols], axis=1)

    def ci(self, sums, f):
        """f(суммы) -> число; интервал по пересэмплированным датам."""
        v = f(sums.sum(0)); b = f((self.W @ sums).T)
        b = b[np.isfinite(b)]
        return [round(float(100 * v), 1), *(round(float(100 * x), 1) for x in np.percentile(b, [2.5, 97.5]))] if len(b) else [None] * 3

    def pick(self, lines, win=None, inst=None, sess=None, where=None):
        d = self.dl
        m = np.isin(self.lineof, [LINES.index(k) for k in lines])
        if win is not None: m &= d[:, DC["win"]] == win
        if inst is not None: m &= d[:, -2] == inst
        if sess is not None: m &= d[:, -1] == sess
        if where is not None: m &= where
        return m


def turn(X, m, col="o50", T=None, date=None):
    """«Развернула»: доля у линии, у сдвинутых и разница; то же у монетки на тех же показах (поправка на устройство счёта, 0,5 SD).
    Берутся показы, где линия и обе сдвинутые впереди; среднее по сдвигам 0,2–0,5 SD. T, date — блоки вместо линий."""
    block = T is not None
    if not block: T, date = X.L[m], X.dl[m, DC["date"]]
    c = PC if block else LC
    if block: col = "held"
    ah, o = T[:, :, c["ahead"]] == 1, T[:, :, c[col]]
    ok = ah & np.isfinite(o)
    fair = col in ("o50", "held")
    cols = []
    for q in (2, 3, 4, 5):
        S = ah[:, 5] & ah[:, 5 - q] & ah[:, 5 + q]
        for j in (5, 5 - q, 5 + q):
            g = S & ok[:, j]
            cols += [np.where(g, np.nan_to_num(o[:, j]), 0), g.astype(float)]
            if fair: cols += [np.where(S, np.nan_to_num(T[:, j, c["coin_back"]]), 0), np.where(S, np.nan_to_num(T[:, j, c["coin_done"]]), 0)]
    s, z = X.by_date(date, cols), 4 if fair else 2
    r = lambda q, i, e: q[z * i + e] / q[z * i + e + 1]
    line = lambda q, e=0: sum(r(q, 3 * i, e) for i in range(4)) / 4
    side = lambda q, e=0: sum((r(q, 3 * i + 1, e) + r(q, 3 * i + 2, e)) / 2 for i in range(4)) / 4
    g = ah[:, 5] & ok[:, 5]
    raw = X.by_date(date, [np.where(g, np.nan_to_num(o[:, 5]), 0), g.astype(float)] +
                    ([np.where(ah[:, 5], np.nan_to_num(T[:, 5, c["coin_back"]]), 0), np.where(ah[:, 5], np.nan_to_num(T[:, 5, c["coin_done"]]), 0)] if fair else []))
    with np.errstate(all="ignore"):
        t = s.sum(0)
        out = dict(share=X.ci(raw, lambda q: q[0] / q[1]), n=int(g.sum()), touched=int((ah[:, 5] & (T[:, 5, c["enter" if block else "touch"]] == 1)).sum()),
                   line=round(float(100 * line(t)), 1), shifted=round(float(100 * side(t)), 1), diff=X.ci(s, lambda q: line(q) - side(q)))
        if fair:
            out.update(coin=round(float(100 * raw.sum(0)[2] / raw.sum(0)[3]), 1), vs_coin=X.ci(raw, lambda q: q[0] / q[1] - q[2] / q[3]),
                       coin_diff=round(float(100 * (line(t, 2) - side(t, 2))), 1), fair=X.ci(s, lambda q: line(q) - side(q) - line(q, 2) + side(q, 2)))
        return out


def curve(X, m, col="o50"):
    T = X.L[m]; ah, o = T[:, :, LC["ahead"]] == 1, T[:, :, LC[col]]
    ok = ah & np.isfinite(o)
    out = []
    for j in range(11):
        a, k = ah[:, j], ok[:, j]
        if not k.any(): out.append(None); continue
        q = T[a, j]
        out.append(dict(turn=round(float(100 * o[k, j].mean()), 1), n=int(k.sum()), coin=round(float(100 * q[:, LC["coin_back"]].sum() / q[:, LC["coin_done"]].sum()), 1),
                        reach=round(float(100 * q[:, LC["touch"]].mean()), 1), coin_reach=round(float(100 * q[:, LC["coin_touch"]].mean()), 1)))
    return out


def reach(X, m):
    """«Дошла»: доля, монетка, разница; зеркальная точка, разница."""
    T = X.L[m][:, 5]; a = T[:, LC["ahead"]] == 1
    T, date = T[a], X.dl[m][a, DC["date"]]
    one = np.ones(len(T))
    s = X.by_date(date, [T[:, LC["touch"]], T[:, LC["coin_touch"]], T[:, LC["mirror"]], T[:, LC["touch_dr"]], one])
    g = np.isfinite(T[:, LC["touch_live"]])
    return dict(n=int(a.sum()), ahead=round(100 * float(a.mean()), 1) if len(a) else None, reach=X.ci(s, lambda q: q[0] / q[4]), coin=round(float(100 * s[:, 1].sum() / s[:, 4].sum()), 1),
                diff=X.ci(s, lambda q: (q[0] - q[1]) / q[4]), mirror=round(float(100 * s[:, 2].sum() / s[:, 4].sum()), 1), diff_mirror=X.ci(s, lambda q: (q[0] - q[2]) / q[4]),
                before_dr=round(float(100 * s[:, 3].sum() / s[:, 4].sum()), 1), live=round(float(100 * T[g, LC["touch_live"]].mean()), 1) if g.any() else None,
                dist=round(float(np.median(T[:, LC["dist"]])), 2))


def pct(X, date, num, den=None, n=True):
    den = np.ones(len(num)) if den is None else den
    r = X.ci(X.by_date(date, [np.asarray(num, float), np.asarray(den, float)]), lambda q: q[0] / q[1])
    return r + [int(np.sum(den))] if n else r


def describe(X):
    """Описание без решения: держит ли подпись слово, что бывает после касания, сколько линий видно и сколько сбылось, шум отметки."""
    D, H, S, L = X.D, X.H, X.S, X.L
    out = {}
    d = lambda a, k: a[:, DC[k]]
    line = {k: L[X.lineof == i][:, 5] for i, k in enumerate(LINES)}
    disp = {k: X.dl[X.lineof == i] for i, k in enumerate(LINES)}
    cells = [("всё", lambda q: np.ones(len(q), bool))] + [(WIN[w], lambda q, w=w: q[:, DC["win"]] == w) for w in (1, 2, 3)]

    # 1. подпись. Свои: DR устоял, откат в этом окне. Живьём: все показы, где линия впереди
    P = out["promise"] = {}
    for w in (None, 1, 2, 3):
        h = H if w is None else H[H[:, HC["win"]] == w]
        r = P["всё" if w is None else WIN[w]] = {}
        for k, c in (("B70", "b70"), ("B50", "b50"), ("A70", "a70"), ("A50", "a50")):
            g = np.isfinite(h[:, HC[c]])
            r[k + "_own"] = pct(X, h[g, 0], h[g, HC[c]])
            q, t = disp[k], line[k]
            g = (t[:, LC["ahead"]] == 1) & (np.ones(len(q), bool) if w is None else q[:, DC["win"]] == w)
            q, t = q[g], t[g]
            r[k + "_live"] = pct(X, d(q, "date"), t[:, LC["touch"]] if k[0] == "B" else d(q, "low") >= d(q, k))
            if k[0] == "A":
                g2 = np.isfinite(d(q, "kR"))
                r[k + "_live_R"] = pct(X, d(q, "date")[g2], d(q, "kR")[g2] >= d(q, k)[g2])      # по определению R экрана: до вершины сессии
            for name, v in (("held", 1), ("broken", 0)):
                g2 = d(q, "held") == v
                r[k + "_live_" + name] = pct(X, d(q, "date")[g2], t[g2, LC["touch"]] if k[0] == "B" else d(q, "low")[g2] >= d(q, k)[g2])

    # 2. A70 внутри места и вне мест; сколько сессий за отметкой; эпохи
    m = X.lineof == LINES.index("A70")
    zp, n = X.dl[:, DC["place_a70"]], X.dl[:, DC["n"]]
    yr = X.dl[:, DC["date"]] // 10000
    split = [("A70 в самом населённом месте", zp == 1), ("A70 в другом месте", zp > 1), ("A70 вне мест", zp == 0), ("за окном 5–9 сессий", n < 10),
             ("за окном 10–19", (n >= 10) & (n < 20)), ("за окном 20 и больше", n >= 20), ("2016–2020", yr <= 2020), ("2021–2025", yr >= 2021)]
    out["split"] = {name: dict(A70=dict(turn=turn(X, m & w), reach=reach(X, m & w)),
                               **({"B70+B50": dict(turn=turn(X, np.isin(X.lineof, (0, 1)) & w), reach=reach(X, np.isin(X.lineof, (0, 1)) & w))} if "A70" not in name else {}))
                    for name, w in split}

    # 3. после касания янтарной: новая вершина раньше слома DR, синие 50 и 70 окна; те же доли у сдвинутых на ±0,2…0,5 SD
    A = out["after"] = {}
    for k in ("A70", "A50"):
        for cell, f in cells:
            g = (X.lineof == LINES.index(k)) & f(X.dl)
            T, date = L[g], X.dl[g, DC["date"]]
            t0 = (T[:, 5, LC["ahead"]] == 1) & (T[:, 5, LC["touch"]] == 1)
            r = A.setdefault(k, {})[cell] = {}
            for c in ("top", "to_b50", "to_b70"):
                a = np.isfinite(T[:, 5, LC[c]]) & t0
                r[c] = pct(X, date[a], T[a, 5, LC[c]])
            r["top_shifted"] = [round(float(100 * np.nanmean(np.where((T[:, j, LC["ahead"]] == 1) & (T[:, j, LC["touch"]] == 1), T[:, j, LC["top"]], np.nan))), 1) for j in range(11)]

    # 4. блоки: самое населённое место и ½…70-й R
    B = out["blocks"] = {}
    for kind, name in ((0, "самое населённое место"), (1, "блок ½…70-й R")):
        T = X.P[X.P[:, PC["kind"]] == kind].reshape(-1, 11, len(PLACE_COLS))
        q = D[T[:, 0, 0].astype(int)]
        for cell, f in cells:
            g = f(q); r = turn(X, None, T=T[g], date=q[g, DC["date"]])
            a = T[g][:, 5]; a = a[a[:, PC["ahead"]] == 1]
            B.setdefault(name, {})[cell] = dict(turn=r, displays=int(g.sum()), ahead=round(100 * len(a) / max(1, int(g.sum())), 1), enter=round(100 * float(a[:, PC["enter"]].mean()), 1),
                                                width=round(float(np.median(T[g][:, 5, PC["size"]])) / 10, 1))

    # 5. DR: чем кончился, если цена после показа не ушла за 70-й R / ушла
    R = out["dr"] = {}
    q, t = disp["A70"], line["A70"]
    for cell, f in cells:
        g = (t[:, LC["ahead"]] == 1) & f(q); a = q[g]
        beyond = d(a, "low") < d(a, "A70")
        first = d(a, "low_dr") < d(a, "A70")
        R[cell] = dict(not_deeper=pct(X, d(a, "date")[~beyond], d(a, "held")[~beyond]), deeper=pct(X, d(a, "date")[beyond], d(a, "held")[beyond]), all=pct(X, d(a, "date"), d(a, "held")),
                       broken_among_deeper=pct(X, d(a, "date")[first], d(a, "broken")[first]))

    # 6. что видно к концу сессии: линии взяты / не взяты; стоявшие впереди в момент показа
    V = out["seen"] = {}
    for name, ks in (("B70", (0,)), ("B50", (1,)), ("обе", (0, 1))):
        a = S[np.isin(S[:, SC["line"]], ks)]
        V[name] = dict(visible_taken=pct(X, a[a[:, SC["kind"]] == 1][:, 0], a[a[:, SC["kind"]] == 1][:, SC["hit"]]),
                       ahead_reached=pct(X, a[a[:, SC["kind"]] == 0][:, 0], a[a[:, SC["kind"]] == 0][:, SC["hit"]]))

    # 7. сама отметка: сколько сессий, шум от их выбора, прыжок при смене окна, места, зелёные строки
    N = out["mark"] = {}
    for cell, f in cells:
        a = D[f(D)]; med = lambda k: [round(float(v), 2) for v in np.percentile(d(a, k), [25, 50, 75])]
        N[cell] = dict(displays=len(a), n=med("n"), N=med("N"), sd_a70=med("sd_a70"), sd_b70=med("sd_b70"), a70=[v / 10 for v in med("A70")], a50=[v / 10 for v in med("A50")],
                       green=med("green"), green_span=[round(v / 10, 2) for v in med("green_span")], in_biggest=round(100 * float((d(a, "place_a70") == 1).mean()), 1),
                       in_other=round(100 * float((d(a, "place_a70") > 1).mean()), 1), outside=round(100 * float((d(a, "place_a70") == 0).mean()), 1),
                       width=[round(float(v), 2) for v in np.percentile((d(a, "A50") - d(a, "A70")) / 10, [25, 50, 75])])
    key = D[:, -2] * 1e6 + D[:, -1] * 1e5 + d(D, "sid")
    j = np.nonzero(key[1:] == key[:-1])[0]
    step = np.abs(D[j + 1, DC["A70"]] - D[j, DC["A70"]]) / 10
    N["смена окна"] = dict(n=len(j), jump=[round(float(v), 2) for v in np.percentile(step, [25, 50, 75])], share_ge_03=round(100 * float((step >= 0.3 - 1e-9).mean()), 1),
                           b70=[round(float(v), 2) for v in np.nanpercentile(np.abs(D[j + 1, DC["B70"]] - D[j, DC["B70"]]) / 10, [25, 50, 75])])
    return out


def main():
    X = Data(sys.argv[1]); short = "--short" in sys.argv
    out = dict(displays=len(X.D), dates=len(X.dates), lines={})
    cells = [("всё", {})] + [(WIN[w], dict(win=w)) for w in range(4)]
    if not short:
        cells += [(INST[i], dict(inst=i)) for i in range(3)] + [(SESS[s], dict(sess=s)) for s in range(3)]
        cells += [(f"{SESS[s]} {WIN[w]}", dict(sess=s, win=w)) for s in range(3) for w in (1, 2, 3)]
        cells += [(f"{INST[i]} {SESS[s]} {WIN[w]}", dict(inst=i, sess=s, win=w)) for i in range(3) for s in range(3) for w in (1, 2, 3)]
    groups = [("A70", ("A70",)), ("B70+B50", ("B70", "B50")), ("B70", ("B70",)), ("B50", ("B50",)), ("A50", ("A50",)), ("M70", ("M70",)), ("M50", ("M50",))]
    for name, ks in groups:
        R = out["lines"][name] = {}
        for cell, f in cells:
            m = X.pick(ks, **f)
            if m.sum() < 20: continue
            R[cell] = dict(turn=turn(X, m), reach=reach(X, m))
            if cell in ("всё",) + WIN:
                R[cell]["curve"] = curve(X, m)
                for col in ("o25", "o100"): R[cell]["turn_" + col] = turn(X, m, col)
                a = X.L[m][:, 5]; c = a[(a[:, LC["touch"]] == 1) & (a[:, LC["ahead"]] == 1)]
                R[cell]["undecided"] = round(float(100 * np.isnan(c[:, LC["o50"]]).mean()), 1) if len(c) else None
    if not short: out["describe"] = describe(X)
    json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    f = lambda d: "%+5.1f [%+5.1f; %+5.1f]" % tuple(d) if d[0] is not None else "—"
    for name, R in out["lines"].items():
        print("==", name)
        for cell, r in R.items():
            t, q = r["turn"], r["reach"]
            print(f"{cell:14s} показов {q['n']:6d} впереди {q['ahead']:5.1f}% до цены {q['dist']:4.2f} | дошла {q['reach'][0]:5.1f} монетка {q['coin']:5.1f} разн {f(q['diff'])} | "
                  f"развернула {t['share'][0]} n={t['n']} монетка {t['coin']} | линия {t['line']} сдвиг {t['shifted']} разн {f(t['diff'])} честно {f(t['fair'])}")


if __name__ == "__main__":
    main()
