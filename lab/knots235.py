"""The STD knots of screen 23.5 in Python (operator 03.12.2026): one definition for the 20-year backtest
(lab/knots_backtest.py) and the live level tracker (the profile «Отработка уровней» of the usage tracker).

A knot, as design/sozvezdiya-23-5/src/app.js::stdKnots draws it: the STD grids of yesterday's RDR and today's ADR, ODR,
RDR (each from its IDR edge, steps 0.5 … 4 and 10 IDR widths, both sides) sorted by price; neighbours within the
tolerance (ES 0.25, NQ 1, YM 2 points), the whole group within twice the tolerance, from two or more sessions = a knot.
It is formed when its latest session's formation hour closes; it is reached when a later bar trades through its price.

Differences from the page, kept on purpose and named in every output:
  * both sides of every grid. The page keeps only the side in play of the session on screen once it is confirmed; the
    tracker and the backtest do not know which session is on screen, so they take the superset.
  * «reached» is a touch of the knot's middle price (the page: any price of its band lo … hi), so a knot is judged on the
    same footing as a single level in the backtest's control.

The live tracker keeps its rows in lab/.runtime/levels-23-5.sqlite3 (git-ignored: prices of the market). The usage
journal of 23.5 stays free of prices by its own contract (spec/DR-LAB-23-5-USAGE-TRACKER.md); its export carries this
profile next to it under «levels».
"""
import json
import sqlite3
import threading
import time
from contextlib import closing
from pathlib import Path

STEPS = (1, 2, 3, 4, 5, 6, 7, 8, 20)               # half IDR widths: 0.5 … 4 and 10
TOL = {'NQ': 1.0, 'ES': 0.25, 'YM': 2.0}
SESS = {'ADR': (-270, -210, 120), 'ODR': (180, 240, 510), 'RDR': (570, 630, 960)}   # day minutes (0 = midnight ET)
KNOT_ORD = {'PREV': 0, 'ADR': 1, 'ODR': 2, 'RDR': 3}   # operator 07.12 evening: names in the order of time, left to right
DB = Path(__file__).resolve().parent / '.runtime' / 'levels-23-5.sqlite3'


def step_name(j, up):
    x = j * 0.5
    t = ('%g' % x).replace('.', ',')
    return ('+' if up else '−') + t


def grid(k, box, sides=(1, -1)):
    """The STD levels of one session: [(k, side, j, price)]; box has idrH, idrL."""
    w = box['idrH'] - box['idrL']
    if not w > 0: return []
    out = []
    for side in sides:
        edge = box['idrH'] if side > 0 else box['idrL']
        out += [(k, side, j, edge + side * j * w / 2) for j in STEPS]
    return out


def knots(levels, tol):
    """Group levels as stdKnots does; returns [dict(p, lo, hi, n, members)] for groups of two or more sessions."""
    lv = sorted(levels, key=lambda q: q[3])
    out, i = [], 0
    while i < len(lv):
        j = i + 1
        while j < len(lv) and lv[j][3] - lv[j - 1][3] <= tol + 1e-9 and lv[j][3] - lv[i][3] <= 2 * tol + 1e-9: j += 1
        g = lv[i:j]
        ks = {q[0] for q in g}
        if len(ks) >= 2:
            ps = [q[3] for q in g]
            out.append(dict(p=sum(ps) / len(ps), lo=min(ps), hi=max(ps), n=len(ks), members=g))
        i = j
    return out


def knot_name(K):
    seen, out = set(), []
    for q in sorted(K['members'], key=lambda q: KNOT_ORD.get(q[0], 9)):
        if q[0] in seen: continue
        seen.add(q[0])
        out.append(('RDR вчера' if q[0] == 'PREV' else q[0]) + ' ' + step_name(q[2], q[1] > 0))
    return ' · '.join(out)


# ---------------------------------------------------------------- the live tracker (profile «Отработка уровней»)
_lock = threading.Lock()


def _db():
    DB.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(str(DB), timeout=10)
    con.execute('''CREATE TABLE IF NOT EXISTS knots (
        id TEXT PRIMARY KEY, instrument TEXT, day TEXT, formed_min REAL, formed_session TEXT, n INTEGER,
        name TEXT, price REAL, lo REAL, hi REAL, price_at_formed REAL, side TEXT,
        hit_min REAL, hit_seen_utc TEXT, first_seen_utc TEXT, rec TEXT)''')
    return con


def _sessions_today(bars, prev):
    """bars: [[day minute (bar open), o, h, l, c]] of the live M5; prev: yesterday's RDR box or None."""
    import scene21
    out = {}
    if prev and prev.get('idrH', prev.get('idr_high')) is not None:
        out['PREV'] = dict(idrH=prev['idrH'], idrL=prev['idrL'], formed=-360)
    for k, (start, formed, _end) in SESS.items():
        bx = scene21._box([x for x in bars if start <= x[0] < formed], start, formed)
        if bx: out[k] = dict(bx, formed=formed)
    return out


def observe(inst, day):
    """One poll of the live day (scene21.day_view): record each knot when it forms and when the price first reaches it."""
    if day.get('status') != 'ok' or inst not in TOL: return
    bars = [x for x in day['bars'] if x[0] >= -360]
    now = day['now']
    S = _sessions_today(bars, day.get('prev'))
    closed = [x for x in bars if x[0] + 5 <= now]
    with _lock, closing(_db()) as con, con:
        known = {r[0]: r[1] for r in con.execute('SELECT id, hit_min FROM knots WHERE instrument = ? AND day = ?', (inst, day['date']))}
        lv = []
        for k, s in S.items():
            if s['formed'] <= now: lv += grid(k, s)
        for K in knots(lv, TOL[inst]):
            formed = max(S[q[0]]['formed'] for q in K['members'])
            fs = max((q[0] for q in K['members']), key=lambda k: S[k]['formed'])
            kid = f"{inst}:{day['date']}:{round(K['p'], 2)}:{K['n']}:{fs}"
            before = [x for x in bars if x[0] < formed]
            px = before[-1][4] if before else None
            hit = next((x[0] for x in closed if x[0] >= formed and x[3] <= K['p'] <= x[2]), None)
            stamp = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
            if kid not in known:
                con.execute('INSERT OR IGNORE INTO knots VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', (
                    kid, inst, day['date'], formed, 'PREV' if fs == 'PREV' else fs, K['n'], knot_name(K), K['p'], K['lo'], K['hi'], px,
                    None if px is None else ('выше' if K['p'] > px else 'ниже'), hit, stamp if hit is not None else None, stamp,
                    json.dumps(dict(members=[[q[0], q[1], q[2], q[3]] for q in K['members']]))))
            elif known[kid] is None and hit is not None:
                con.execute('UPDATE knots SET hit_min = ?, hit_seen_utc = ? WHERE id = ?', (hit, stamp, kid))


def export(days=30):
    """The rows of the last `days` trading days, for the usage tracker's export (profile «levels»)."""
    if not DB.exists(): return dict(what='Отработка уровней (узлы STD)', rows=[])
    with closing(_db()) as con:
        con.row_factory = sqlite3.Row
        rows = [dict(r) for r in con.execute('SELECT * FROM knots WHERE day >= date("now", ?) ORDER BY day, formed_min, price', (f'-{int(days)} days',))]
    for r in rows: r.pop('rec', None)
    per = {}
    for r in rows:
        q = per.setdefault(r['instrument'], dict(knots=0, reached=0))
        q['knots'] += 1; q['reached'] += r['hit_min'] is not None
    return dict(what='Отработка уровней: узлы STD 23.5 (обе стороны каждой сетки; касание средней цены узла)',
                by_instrument=per, rows=rows)
