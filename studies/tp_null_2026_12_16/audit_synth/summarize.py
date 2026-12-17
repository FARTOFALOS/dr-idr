"""Parse report.py outputs of the synthetic worlds, apply the rule of studies/tp_null_2026_12_16/README.md (51deb55):
«есть»: against both nulls the CI excludes 0, |excess| >= 2, sign agrees on >= 2 of 3 instruments;
«не видно»: against at least one null the whole CI is inside ±2; otherwise «не определено».
usage: python3 -I summarize.py <dir>"""
import sys, re, json, glob, os
d = sys.argv[1]
line = re.compile(r"^(\w+)\s+(coin|nbr)\s+real\s+([\d.]+)\s+null\s+([\d.]+)\s+excess\s+([+-][\d.]+)\s+\[\s*([+-][\d.]+);\s*([+-][\d.]+)\]\s+n=\s*(\d+)\s+NQ([+-][\d.]+) ES([+-][\d.]+) YM([+-][\d.]+)")
def verdict(rows):
    c, n = rows["coin"], rows["nbr"]
    def yes(r): return (r["lo"] > 0 or r["hi"] < 0) and abs(r["ex"]) >= 2 and sum((s > 0) == (r["ex"] > 0) for s in r["inst"]) >= 2
    if yes(c) and yes(n) and (c["ex"] > 0) == (n["ex"] > 0): return "есть"
    if any(-2 <= r["lo"] and r["hi"] <= 2 for r in (c, n)): return "не видно"
    return "не опр."
out = []
for f in sorted(glob.glob(os.path.join(d, "rep_q*_s*.txt"))):
    q, s = re.match(r".*rep_q([\d.]+)_s(\d+)\.txt", f).groups()
    R = {}
    for L in open(f):
        m = line.match(L.strip())
        if not m: continue
        met, null = m.group(1), m.group(2)
        R.setdefault(met, {})[null] = dict(real=float(m.group(3)), null=float(m.group(4)), ex=float(m.group(5)), lo=float(m.group(6)),
                                         hi=float(m.group(7)), inst=[float(m.group(k)) for k in (9, 10, 11)])
    T = json.load(open(os.path.join(d, f"truth_q{q}_s{s}.json")))["by_world"]
    t0, t1 = T["H0"], T["H1"]
    out.append(dict(q=float(q), seed=s,
                    truth=dict(held=round(t1["held_pct"] - t0["held_pct"], 1), Rmass_edge=round(t1["rk_m1_0_pct"] - t0["rk_m1_0_pct"], 1),
                               hold60_after_touch=round(t1["touch_hold60_pct"] - t0["touch_hold60_pct"], 1),
                               reach1_after_touch=round(t1["touch_reach1_pct"] - t0["touch_reach1_pct"], 1)),
                    pipe={m: dict(coin=f"{R[m]['coin']['ex']:+.1f} [{R[m]['coin']['lo']:+.1f}; {R[m]['coin']['hi']:+.1f}]",
                                  nbr=f"{R[m]['nbr']['ex']:+.1f} [{R[m]['nbr']['lo']:+.1f}; {R[m]['nbr']['hi']:+.1f}]",
                                  verdict=verdict(R[m])) for m in ("place_mass", "place_in_window", "reach70", "reach50")},
                    held=dict(coin=f"{R['held']['coin']['ex']:+.1f} [{R['held']['coin']['lo']:+.1f}; {R['held']['coin']['hi']:+.1f}]")))
out.sort(key=lambda r: (r["q"], r["seed"]))
print("q     seed      | truth: held  R@edge  hold60|touch reach1|touch || place_mass coin (verdict) | nbr | in_window coin (verdict) | reach70 coin (v) | reach50 coin (v)")
for r in out:
    t, p = r["truth"], r["pipe"]
    print(f"{r['q']:<5} {r['seed']:<9} | {t['held']:+5.1f} {t['Rmass_edge']:+6.1f} {t['hold60_after_touch']:+8.1f} {t['reach1_after_touch']:+8.1f}  || "
          f"{p['place_mass']['coin']} ({p['place_mass']['verdict']}) | {p['place_mass']['nbr']} | "
          f"{p['place_in_window']['coin']} ({p['place_in_window']['verdict']}) | {p['reach70']['coin']} ({p['reach70']['verdict']}) | {p['reach50']['coin']} ({p['reach50']['verdict']})")
json.dump(out, open(os.path.join(d, "summary.json"), "w"), ensure_ascii=False, indent=1)
