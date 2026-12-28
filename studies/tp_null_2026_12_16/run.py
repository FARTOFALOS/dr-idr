"""TP-2.0 places against paths without memory. Protocol: README.md (fixed before the first real count).
usage: python3 -B run.py <repo root> <INST> <SESSION> <out.json> [--placebo] [--reps N]
Uses lab/scene24.measure and lab/tp11 unmodified. Writes per-date aggregate counts only (no prices)."""
import sys, types, json, random, hashlib
for n in ("zonemap24", "cluster24", "contract"): sys.modules[n] = types.ModuleType(n)   # not used here; need scipy
root, INST, S, OUT = sys.argv[1:5]
sys.path.insert(0, root + "/lab")
import scene24 as sc, tp11
PLACEBO = "--placebo" in sys.argv
REPS = int(sys.argv[sys.argv.index("--reps") + 1]) if "--reps" in sys.argv else 100
SPLIT, MIN_N, NEAR = "2016-01-01", 25, 10

B = sc._base(INST)
start, formed, end = sc.SESS[S]
shift = sc.SHIFT[S]
miss = sc._missing(INST, B, S)
order = [i for i, m in enumerate(B["boxes"]) if m["session"] == S]
order.sort(key=lambda i: B["boxes"][i]["date"])
pos = {i: n for n, i in enumerate(order)}

fam = {}
for i in order:
    m = B["boxes"][i]
    if m["conf"] is None: continue
    conf = int(m["conf"]) - shift
    if any(T < conf for T in miss.get(i, [])): continue
    fam.setdefault((m["weekday"], m["side"], sc.window_of(conf, formed)), []).append(i)

def seed(*a): return int(hashlib.sha256("|".join(map(str, a)).encode()).hexdigest()[:16], 16)

def coin(rows, conf, rng):
    out, p, pn = {}, rows[conf][4], rows[conf][4]
    for T in range(conf + 5, end + 1, 5):
        _, o, h, l, c = rows[T]
        s = 1 if rng.random() < .5 else -1
        on = pn + s * (o - p)
        if s == 1: r = (T, on, on + h - o, on - (o - l), on + c - o)
        else:      r = (T, on, on + o - l, on - (h - o), on - (c - o))
        out[T] = r; p, pn = c, r[4]
    return out

def donors(i, conf, test):
    ds = []
    for j in order[max(0, pos[i] - NEAR):pos[i] + NEAR + 1]:
        if j == i or (B["boxes"][j]["date"] >= SPLIT) != test: continue
        if any(T >= conf for T in miss.get(j, [])): continue
        rj = sc._rows(B, j, shift)
        if conf in rj: ds.append(rj)
    return ds

def neighbour(rows, conf, ds, rng):
    rj = rng.choice(ds); k = rows[conf][4] - rj[conf][4]
    return {T: (T, *(x + k for x in rj[T][1:])) for T in range(conf + 5, end + 1, 5)}

def meas(rows, conf, m):
    d = m["side"]; e = m["idr_high"] if d == 1 else m["idr_low"]
    opp = d * ((m["dr_low"] if d == 1 else m["dr_high"]) - e)
    ev = sc.measure(rows, conf, end, d, e, opp, True)
    w = m["idr_high"] - m["idr_low"]
    R, X = ev["R"], ev["X"]
    return dict(held=ev["outcome"] == "held", R=R, X=X,
                k=sc.cell(R["v"], w) if R["s"] == "known" else None,
                b=(R["t"] - formed) // 15 if R["s"] == "known" else None,
                xu=X["v"] / w if X["s"] == "known" else None)

res = dict(inst=INST, session=S, placebo=PLACEBO, reps=REPS, families=0, train=0, test=0, incomplete=0,
           places=0, dates={})
def add(date, metric, arm, num, den):
    c = res["dates"].setdefault(date, {}).setdefault(metric, {}).setdefault(arm, [0.0, 0.0])
    c[0] += num; c[1] += den

for key, ids in fam.items():
    split = {False: [], True: []}
    for i in ids:
        m = B["boxes"][i]; conf = int(m["conf"]) - shift
        rows = sc._rows(B, i, shift)
        test = m["date"] >= SPLIT
        ds = donors(i, conf, test) if not any(T >= conf for T in miss.get(i, [])) and conf in rows else []
        if not ds or conf >= end: res["incomplete"] += 1; continue
        split[test].append((i, m, conf, rows, ds))
    if min(len(split[False]), len(split[True])) < MIN_N: continue
    res["families"] += 1; res["train"] += len(split[False]); res["test"] += len(split[True])
    def real(i, m, conf, rows):
        if PLACEBO: return meas(coin(rows, conf, random.Random(seed("placebo", INST, S, i))), conf, m)
        return meas(rows, conf, m)
    N = len(split[False])
    T = [real(i, m, c, r) for i, m, c, r, _ in split[False]]
    T = [x for x in T if x["held"]]
    wins = tp11.windows([dict(R=x["R"]) for x in T], formed, key[2], end, n_base=N)["windows"]
    W = {w: wins[w] for w in ("W1", "W2") if wins[w]}
    places, lev = [], {}
    for name, (b0, b1) in W.items():
        tw = [x for x in T if x["k"] is not None and b0 <= x["b"] < b1]
        for z in tp11.bands([(x["k"], x["b"], n) for n, x in enumerate(tw)], N, b0, b1 - 1)["zones"]:
            places.append((b0, b1, *z["price"]))
        xs = sorted((x["xu"] for x in tw if x["xu"] is not None), reverse=True)
        if len(xs) >= 5:
            lev[name] = {q: xs[-(-q * len(xs) // 100) - 1] for q in (70, 50)}
    res["places"] += len(places)
    def inwin(x, b0, b1): return x["held"] and x["k"] is not None and b0 <= x["b"] < b1
    def score(date, arm, x, wt):
        hit = any(inwin(x, b0, b1) and k0 <= x["k"] < k1 for b0, b1, k0, k1 in places)
        anyw = any(inwin(x, *v) for v in W.values())
        add(date, "held", arm, wt * x["held"], wt)
        add(date, "place_mass", arm, wt * hit, wt)
        add(date, "place_in_window", arm, wt * hit, wt * anyw)
        add(date, "R_in_W1W2", arm, wt * anyw, wt * (x["held"] and x["k"] is not None))
        for name, L in lev.items():
            ok = inwin(x, *W[name]) and x["xu"] is not None
            for q, v in L.items():
                add(date, f"reach{q}", arm, wt * (ok and x["xu"] >= v), wt * ok)
    for i, m, conf, rows, ds in split[True]:
        d = m["date"]
        score(d, "real", real(i, m, conf, rows), 1.0)
        rc, rn = random.Random(seed("coin", INST, S, i)), random.Random(seed("nbr", INST, S, i))
        for _ in range(REPS):
            score(d, "coin", meas(coin(rows, conf, rc), conf, m), 1 / REPS)
            score(d, "nbr", meas(neighbour(rows, conf, ds, rn), conf, m), 1 / REPS)

json.dump(res, open(OUT, "w"))
print({k: v for k, v in res.items() if k != "dates"})
