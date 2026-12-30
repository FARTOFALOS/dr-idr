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
        self.L = np.concatenate(L).reshape(-1, 11, len(LINE_COLS)); self.P = np.concatenate(P).reshape(-1, 11, len(PLACE_COLS))
        self.D, self.H, self.S = np.concatenate(D), np.concatenate(H), np.concatenate(S)
        self.dates = np.unique(self.D[:, DC["date"]])
        rng = np.random.default_rng(SEED)
        self.W = rng.multinomial(len(self.dates), np.full(len(self.dates), 1 / len(self.dates)), REPS).astype(float)
        self.lineof = self.L[:, 0, LC["line"]].astype(int)
        self.dl = self.D[self.L[:, 0, 0].astype(int)]                       # показ каждой линии
        self.dp = self.D[self.P[:, 0, 0].astype(int)]

    def by_date(self, date, cols):
        """Суммы столбцов по датам: (дат, столбцов)."""
        ix = np.searchsorted(self.dates, date)
        return np.stack([np.bincount(ix, c, len(self.dates)) for c in cols], axis=1)

    def ci(self, sums, f):
        """f(суммы) -> число; интервал по пересэмплированным датам."""
        v = f(sums.sum(0)); b = f((self.W @ sums).T)
        b = b[np.isfinite(b)]
        return [round(float(100 * v), 1), *(round(float(100 * x), 1) for x in np.percentile(b, [2.5, 97.5]))] if len(b) else [None] * 3

    def pick(self, lines, win=None, inst=None, sess=None, where=None, place=False):
        d = self.dp if place else self.dl
        m = np.ones(len(d), bool) if place else np.isin(self.lineof, [LINES.index(k) for k in lines])
        if win is not None: m &= d[:, DC["win"]] == win
        if inst is not None: m &= d[:, -2] == inst
        if sess is not None: m &= d[:, -1] == sess
        if where is not None: m &= where
        return m


def share(X, m, num, den):
    s = X.by_date(X.dl[m, DC["date"]], [num, den])
    return X.ci(s, lambda q: q[0] / q[1]) + [int(den.sum())]


def turn(X, m, col="o50", table=None, dates=None):
    """«Развернула»: доля у линии, у сдвинутых и разница; то же у монетки на тех же показах (поправка на устройство счёта, 0,5 SD).
    Берутся показы, где линия и обе сдвинутые впереди; среднее по сдвигам 0,2–0,5 SD."""
    T = X.L[m] if table is None else table
    c = LC if table is None else PC
    date = X.dl[m, DC["date"]] if dates is None else dates
    ah, o = T[:, :, c["ahead"]] == 1, T[:, :, c[col]]
    ok = ah & np.isfinite(o)
    fair = table is None and col == "o50"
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
        out = dict(share=X.ci(raw, lambda q: q[0] / q[1]), n=int(g.sum()), touched=int((ah[:, 5] & (T[:, 5, c["touch" if table is None else "enter"]] == 1)).sum()),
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


def main():
    X = Data(sys.argv[1]); short = "--short" in sys.argv
    out = dict(displays=len(X.D), dates=len(X.dates), lines={})
    cells = [("всё", {})] + [(WIN[w], dict(win=w)) for w in range(4)]
    if not short:
        cells += [(INST[i], dict(inst=i)) for i in range(3)] + [(SESS[s], dict(sess=s)) for s in range(3)]
        cells += [(f"{INST[i]} {SESS[s]}", dict(inst=i, sess=s)) for i in range(3) for s in range(3)]
        cells += [(f"{INST[i]} {SESS[s]} {WIN[w]}", dict(inst=i, sess=s, win=w)) for i in range(3) for s in range(3) for w in (1, 2, 3)]
        cells += [(f"{SESS[s]} {WIN[w]}", dict(sess=s, win=w)) for s in range(3) for w in (1, 2, 3)]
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
                a = X.L[m][:, 5]; t = (a[:, LC["touch"]] == 1) & (a[:, LC["ahead"]] == 1)
                c = a[t]
                R[cell]["undecided"] = round(float(100 * np.isnan(c[:, LC["o50"]]).mean()), 1) if len(c) else None
    # разница между янтарной и синими по «развернула»
    json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    f = lambda d: "%+5.1f [%+5.1f; %+5.1f]" % tuple(d) if d[0] is not None else "—"
    for name, R in out["lines"].items():
        print("==", name)
        for cell, r in R.items():
            t, q = r["turn"], r["reach"]
            print(f"{cell:14s} показов {q['n']:6d} впереди {q['ahead']:5.1f}% до цены {q['dist']:4.2f} | дошла {q['reach'][0]:5.1f} монетка {q['coin']:5.1f} разн {f(q['diff'])} зеркало {q['mirror']:5.1f} | развернула {t['share'][0]} n={t['n']} монетка {t['coin']} | линия {t['line']} сдвиг {t['shifted']} разн {f(t['diff'])} у монетки {t['coin_diff']:+.1f} честно {f(t['fair'])}")


if __name__ == "__main__":
    main()
