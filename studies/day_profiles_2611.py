"""Day profiles of the DR/IDR author, recounted from scratch on NQ / ES / YM 2006-2025 (operator 25.11.2026).

Independent of studies/m7_claims.py: only the minute loader (lab/build_market.load_minutes) is shared.
Aggregates only are printed and written (lab/.runtime/day_profiles_2611.json); no bars leave the machine.

Boxes (ET): ADR 19:30-20:30 of the previous calendar day, ODR 03:00-04:00, RDR 09:30-10:30; 12 clock M5 buckets.
DR = wick extremes, IDR = body extremes, width w = IDR high - IDR low (ticks), mid = IDR mid, SD step = w of the
session that is traded (RDR). "Violate a level" = an M5 close beyond it (docs/STRATEGY.md §2).

Profiles, judged at 10:30 (RDR box closed), nothing after 10:30 enters a profile:
  up        every M5 close from 03:00 to 09:30 >= ADR DR low and from 09:30 to 10:30 >= ODR DR low
  dn        mirror (<= previous DR high)
  up_strong up + closes also >= the previous session's IDR mid + all three boxes green
  up_exp    up + ADR w < ODR w < RDR w + ODR (03:00-09:30) traded above the ADR DR high
  rexp      ADR w < ODR w < RDR w (range expansion, the operator's "Asia < London < NY")
  trumpet   rexp + ODR (03:00-09:30) traded beyond both ADR DR sides
  contr     ADR DR inside the previous trade day's RDR DR
Outcomes, RDR session after the box (10:30, 16:00]:
  conf      first M5 close beyond the RDR DR (long +1 / short -1 / none 0)
  r1_up/dn  price reached +1.0 SD above the IDR high / below the IDR low (1 RDR IDR width)
  r1_conf   +1.0 reached in the confirmation direction (unconfirmed days count as not reached)
  r1_any / r1_both  +1.0 on either / both sides
  take_ohi / take_olo  the RDR session (09:30-16:00) traded beyond the ODR DR high / low
Baselines: all days; and "same width" = the rate on non-profile days of the same year and the same RDR-width
decile (within year), averaged over the profile days. The second answers: does the profile add anything beyond the
size of today's RDR box.

Run from the repository root: py -3 -B studies/day_profiles_2611.py
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "lab"))
from build_market import TICKS, load_minutes  # noqa: E402

INST = ("NQ", "ES", "YM")
EPOCHS = (("2006-12", 2006, 2012), ("2013-19", 2013, 2019), ("2020-25", 2020, 2025))


class Tape:
    def __init__(self, inst):
        df = load_minutes(inst)
        tick = TICKS[inst]
        day = pd.to_datetime(df["date"].astype(str)).to_numpy().astype("datetime64[D]").astype(np.int64)
        self.t = day * 1440 + df["mod"].to_numpy().astype(np.int64)            # M1 open minute, ET absolute
        self.h = np.rint(df["h"].to_numpy() / tick).astype(np.int64)
        self.l = np.rint(df["l"].to_numpy() / tick).astype(np.int64)
        o = np.rint(df["o"].to_numpy() / tick).astype(np.int64)
        c = np.rint(df["c"].to_numpy() / tick).astype(np.int64)
        k = self.t // 5
        first = np.r_[0, np.flatnonzero(k[1:] != k[:-1]) + 1]
        last = np.r_[first[1:], len(k)] - 1
        self.s5 = k[first] * 5                                                 # M5 bucket start
        self.o5, self.c5 = o[first], c[last]
        self.h5, self.l5 = np.maximum.reduceat(self.h, first), np.minimum.reduceat(self.l, first)
        self.days = np.unique(day)

    def b5(self, a, b):
        """M5 buckets starting in [a, b)."""
        return slice(np.searchsorted(self.s5, a), np.searchsorted(self.s5, b))

    def b1(self, a, b):
        """M1 bars starting in [a, b)."""
        return slice(np.searchsorted(self.t, a), np.searchsorted(self.t, b))

    def box(self, a):
        s = self.b5(a, a + 60)
        if s.stop - s.start != 12 or self.s5[s.start] != a:
            return None
        o, c, h, l = self.o5[s], self.c5[s], self.h5[s], self.l5[s]
        ih, il = int(np.maximum(o, c).max()), int(np.minimum(o, c).min())
        if ih <= il:
            return None
        return dict(dh=int(h.max()), dl=int(l.min()), ih=ih, il=il, w=ih - il, mid=(ih + il) / 2,
                    green=bool(c[-1] > o[0]), open=int(o[0]))


def days_table(T):
    rows, prev_rdr = [], None
    for d in T.days:
        if pd.Timestamp(np.datetime64(int(d), "D")).weekday() > 4:
            continue
        base = int(d) * 1440
        A, O, R = T.box(base - 1440 + 1170), T.box(base + 180), T.box(base + 570)
        P = prev_rdr
        if R is not None:
            prev_rdr = R
        if A is None or O is None or R is None:
            continue
        s_o = T.b5(base + 180, base + 570)                     # ODR start -> RDR start
        s_r = T.b5(base + 570, base + 630)                     # RDR box
        co, cr = T.c5[s_o], T.c5[s_r]
        if not len(co) or not len(cr):
            continue
        up = bool(co.min() >= A["dl"] and cr.min() >= O["dl"] and O["open"] >= A["dl"] and R["open"] >= O["dl"])
        dn = bool(co.max() <= A["dh"] and cr.max() <= O["dh"] and O["open"] <= A["dh"] and R["open"] <= O["dh"])
        up_mid = bool(co.min() >= A["mid"] and cr.min() >= O["mid"])
        dn_mid = bool(co.max() <= A["mid"] and cr.max() <= O["mid"])
        greens = A["green"] and O["green"] and R["green"]
        reds = not A["green"] and not O["green"] and not R["green"]
        m_o = T.b1(base + 180, base + 570)
        o_hi, o_lo = int(T.h[m_o].max()), int(T.l[m_o].min())
        rexp = A["w"] < O["w"] < R["w"]
        # outcomes after 10:30
        s_after = T.b5(base + 630, base + 960)
        if s_after.stop - s_after.start < 60:                  # early close / holes: skip the day
            continue
        ca = T.c5[s_after]
        upi, dni = np.flatnonzero(ca > R["dh"]), np.flatnonzero(ca < R["dl"])
        conf = 0
        if len(upi) or len(dni):
            conf = 1 if (len(upi) and (not len(dni) or upi[0] < dni[0])) else -1
        m_a = T.b1(base + 630, base + 960)
        hi_a, lo_a = int(T.h[m_a].max()), int(T.l[m_a].min())
        ext_up, ext_dn = (hi_a - R["ih"]) / R["w"], (R["il"] - lo_a) / R["w"]
        m_rs = T.b1(base + 570, base + 960)
        rs_hi, rs_lo = int(T.h[m_rs].max()), int(T.l[m_rs].min())
        m_mid = T.b1(base + 240, base + 570)                   # 04:00 -> 09:30, after the ODR box
        pre_hi = max(O["dh"], int(T.h[m_mid].max())) if m_mid.stop > m_mid.start else O["dh"]
        pre_lo = min(O["dl"], int(T.l[m_mid].min())) if m_mid.stop > m_mid.start else O["dl"]
        m_nx = T.b1(base + 630, base + 1440 + 510)             # 10:30 -> next day 08:30 (the RDR grid's life)
        nx_hi, nx_lo = int(T.h[m_nx].max()), int(T.l[m_nx].min())
        row = dict(day=int(d), year=int(str(np.datetime64(int(d), "D"))[:4]), wR=R["w"],
                   up=up, dn=dn, up_strong=up and up_mid and greens, dn_strong=dn and dn_mid and reds,
                   up_exp=up and rexp and o_hi > A["dh"], dn_exp=dn and rexp and o_lo < A["dl"],
                   rexp=rexp, trumpet=rexp and o_hi > A["dh"] and o_lo < A["dl"],
                   conf=conf, r1_up=ext_up >= 1, r1_dn=ext_dn >= 1,
                   take_ohi=rs_hi > O["dh"], take_olo=rs_lo < O["dl"],
                   new_hi=rs_hi > pre_hi, new_lo=rs_lo < pre_lo, above_ohi_0930=bool(T.c5[s_o][-1] > O["dh"]),
                   below_olo_0930=bool(T.c5[s_o][-1] < O["dl"]),
                   n1_any=(nx_hi - R["ih"]) / R["w"] >= 1 or (R["il"] - nx_lo) / R["w"] >= 1)
        row["r1_conf"] = (conf == 1 and row["r1_up"]) or (conf == -1 and row["r1_dn"])
        row["r1_any"] = row["r1_up"] or row["r1_dn"]
        row["r1_both"] = row["r1_up"] and row["r1_dn"]
        row["r1_confd"] = row["r1_conf"] if conf != 0 else None
        if P is not None and P is not R:
            row["contr"] = A["dh"] <= P["dh"] and A["dl"] >= P["dl"]
            m_pre = T.b1(base - 1440 + 960, base + 570)        # previous RDR end -> 09:30
            if m_pre.stop > m_pre.start:
                th, tl = bool(T.h[m_pre].max() > P["dh"]), bool(T.l[m_pre].min() < P["dl"])
                row["sq"] = 1 if (th and not tl) else (-1 if (tl and not th) else 0)
                row["reach_other"] = (rs_lo < P["dl"]) if th and not tl else ((rs_hi > P["dh"]) if tl and not th else None)
        rows.append(row)
    D = pd.DataFrame(rows)
    D["wdec"] = D.groupby("year")["wR"].transform(lambda s: pd.qcut(s.rank(method="first"), 10, labels=False))
    for c in ("long", "short"):
        D[c] = D.conf == (1 if c == "long" else -1)
    return D


def wilson(k, n):
    if not n:
        return None
    z = 1.96; p = k / n; den = 1 + z * z / n
    c = (p + z * z / (2 * n)) / den; h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return [round(100 * (c - h), 1), round(100 * (c + h), 1)]


def ztest(k1, n1, k2, n2):
    if not n1 or not n2:
        return None
    p = (k1 + k2) / (n1 + n2); se = math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2))
    return round((k1 / n1 - k2 / n2) / se, 1) if se > 0 else None


def measure(D, mask, out):
    ok = D[out].notna()
    D = D[ok].copy(); mask = mask[ok]
    D[out] = D[out].astype(float)
    m = D[mask]; rest = D[~mask]
    k, n = int(m[out].sum()), len(m)
    kb, nb = int(rest[out].sum()), len(rest)
    # same-width expectation: rate of non-profile days in the same (year, width decile) cell
    cell = rest.groupby(["year", "wdec"])[out].mean()
    exp = m.apply(lambda r: cell.get((r.year, r.wdec), np.nan), axis=1).mean() if n else np.nan
    res = dict(n=n, share_days=round(100 * n / len(D), 1), pct=round(100 * k / n, 1) if n else None, ci=wilson(k, n),
               other_pct=round(100 * kb / nb, 1) if nb else None, z=ztest(k, n, kb, nb),
               same_width_pct=None if np.isnan(exp) else round(100 * exp, 1))
    res["epochs"] = {}
    for name, y0, y1 in EPOCHS:
        e = (D.year >= y0) & (D.year <= y1)
        me, re_ = D[mask & e], D[~mask & e]
        res["epochs"][name] = (round(100 * me[out].mean(), 1) if len(me) else None,
                               round(100 * re_[out].mean(), 1) if len(re_) else None, len(me))
    return res


TESTS = [
    # (label, profile column, outcome, what the author says)
    ("Range expansion -> +1 SD по подтверждению", "rexp", "r1_conf", "+1 SD typical target"),
    ("Range expansion -> +1 SD в любую сторону", "rexp", "r1_any", ""),
    ("Range expansion -> +1 SD вверх И вниз", "rexp", "r1_both", ""),
    ("Range expansion -> +1 SD по подтверждению, только дни с подтверждением", "rexp", "r1_confd", ""),
    ("Range expansion -> +1 SD в любую сторону до 08:30 след. дня", "rexp", "n1_any", ""),
    ("Trumpet -> +1 SD по подтверждению", "trumpet", "r1_conf", "plays both sides, +1 SD"),
    ("Trumpet -> +1 SD обе стороны", "trumpet", "r1_both", ""),
    ("Upside -> RDR подтверждает лонг", "up_only", "long", "longs high probability"),
    ("Upside -> RDR берёт high ODR", "up_only", "take_ohi", "each session takes the previous high"),
    ("Upside -> RDR новый high выше всего до 09:30", "up_only", "new_hi", ""),
    ("Upside -> цена уже выше ODR high на 09:30", "up_only", "above_ohi_0930", ""),
    ("Upside -> +1 SD вверх", "up_only", "r1_up", "+1.0 next"),
    ("Upside strong -> лонг", "up_strong", "long", ""),
    ("Upside strong -> +1 SD вверх", "up_strong", "r1_up", ""),
    ("Upside expansion -> лонг", "up_exp", "long", ""),
    ("Upside expansion -> +1 SD вверх", "up_exp", "r1_up", "+1 SD minimum"),
    ("Downside -> RDR подтверждает шорт", "dn_only", "short", "mirror"),
    ("Downside -> RDR берёт low ODR", "dn_only", "take_olo", ""),
    ("Downside -> RDR новый low ниже всего до 09:30", "dn_only", "new_lo", ""),
    ("Downside -> цена уже ниже ODR low на 09:30", "dn_only", "below_olo_0930", ""),
    ("Downside -> +1 SD вниз", "dn_only", "r1_dn", ""),
    ("Downside strong -> шорт", "dn_strong", "short", ""),
    ("Downside strong -> +1 SD вниз", "dn_strong", "r1_dn", ""),
    ("Downside expansion -> шорт", "dn_exp", "short", ""),
    ("Downside expansion -> +1 SD вниз", "dn_exp", "r1_dn", "+1 SD minimum"),
]


def main():
    out, ALL = {}, {}
    for inst in INST:
        T = Tape(inst)
        D = days_table(T)
        D["up_only"] = D.up & ~D.dn
        D["dn_only"] = D.dn & ~D.up
        res = {"n_days": len(D)}
        for label, prof, oc, _ in TESTS:
            res[label] = measure(D, D[prof].astype(bool), oc)
        Z = D[D.get("sq", pd.Series(0, index=D.index)).fillna(0) != 0].copy()
        Z["reach_other"] = Z.reach_other.astype(float)
        Z["contr"] = Z.contr.astype(bool)
        res["Contraction: снят один экстремум prev-RDR -> RDR берёт другой"] = measure(Z, Z.contr, "reach_other")
        res["share_contraction_days"] = round(100 * D.contr.dropna().astype(bool).mean(), 1)
        out[inst] = res
        ALL[inst] = D
        print(inst, len(D), "days", flush=True)
    out["cross"] = cross(ALL)
    p = ROOT / "lab" / ".runtime" / "day_profiles_2611.json"
    p.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    labels = [t[0] for t in TESTS] + ["Contraction: снят один экстремум prev-RDR -> RDR берёт другой"]
    for lab in labels:
        print("\n" + lab)
        for inst in INST:
            r = out[inst][lab]
            print(f"  {inst}: {r['pct']}% (n={r['n']}, {r['share_days']}% дней, CI {r['ci']}) | прочие дни {r['other_pct']}% "
                  f"z={r['z']} | при той же ширине {r['same_width_pct']}% | эпохи "
                  + " ".join(f"{k}:{v[0]}/{v[1]}" for k, v in r["epochs"].items()))
    print_cross(out["cross"])


CROSS_PROFILES = ("rexp", "trumpet", "up_only", "dn_only", "up_exp", "dn_exp")


def cross(ALL):
    """Days common to NQ, ES, YM: does at least one instrument reach +1 SD when a profile holds on k instruments."""
    cols = list(CROSS_PROFILES) + ["r1_any", "r1_conf", "r1_up", "r1_dn"]
    J = None
    for inst, D in ALL.items():
        X = D.set_index("day")[cols + ["year"]].astype({c: bool for c in cols})
        X.columns = [f"{c}_{inst}" if c != "year" else "year" for c in X.columns]
        J = X if J is None else J.join(X.drop(columns="year"), how="inner")
    res = {"n_common_days": len(J)}
    for prof in CROSS_PROFILES:
        k = sum(J[f"{prof}_{i}"].astype(int) for i in INST)
        nqes = J[f"{prof}_NQ"] & J[f"{prof}_ES"]
        r = {}
        for oc in ("r1_any", "r1_conf"):
            any3 = J[[f"{oc}_{i}" for i in INST]].any(axis=1)
            any_nqes = J[[f"{oc}_NQ", f"{oc}_ES"]].any(axis=1)
            groups = {f"профиль на {n} инстр.": k == n for n in (0, 1, 2, 3)}
            groups["профиль на NQ и ES"] = nqes
            groups["профиль не на NQ и ES (остальные дни)"] = ~nqes
            r[oc] = {g: dict(n=int(m.sum()),
                             хотя_бы_один_из_трёх=round(100 * any3[m].mean(), 1) if m.sum() else None,
                             хотя_бы_один_из_NQ_ES=round(100 * any_nqes[m].mean(), 1) if m.sum() else None,
                             epochs={name: round(100 * any3[m & (J.year >= y0) & (J.year <= y1)].mean(), 1)
                                     for name, y0, y1 in EPOCHS})
                     for g, m in groups.items()}
        res[prof] = r
    return res


def print_cross(c):
    print(f"\n=== Кросс-инструменты, общих дней {c['n_common_days']} ===")
    for prof in CROSS_PROFILES:
        for oc, name in (("r1_any", "+1 SD в любую сторону"), ("r1_conf", "+1 SD по подтверждению")):
            print(f"\n{prof} -> {name}")
            for g, v in c[prof][oc].items():
                print(f"  {g}: n={v['n']} | хоть один из 3: {v['хотя_бы_один_из_трёх']}% | хоть один из NQ/ES: "
                      f"{v['хотя_бы_один_из_NQ_ES']}% | эпохи {v['epochs']}")


if __name__ == "__main__":
    main()
