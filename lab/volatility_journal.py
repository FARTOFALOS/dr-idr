"""The journal of the button Volatility, counted (operator 28.12.2026: «пускай это будет вестись какие-то логи по такого рода срабатывания,
чтобы мы потом не на мой глаз, а чисто инструментально на датасете могли посмотреть в итоге статистику»).

Three journals are laid side by side by time; nothing is written here:
  volatility/log.jsonl      lab/volatility.py: `call` it called; `call90` a button with 90 % of the height would have called (a second, silent wait
                            on the same presses, with its own pause); presses, switching off, `deaf`: the laptop slept;
  nt-market/market.sqlite3  the minutes of NQ (lab/nt_market_archive.py), the last 30 hours from lab/hh1.py: what the market did afterwards;
  usage-23-5.sqlite3        his hand on 23.5 (lab/usage235.py). That journal holds no prices (his rule of 23.11), so the calls are not put into it.
All of lab/.runtime: local, never committed. The result stands in the report /23-5/usage/ and here:

    python lab/volatility_journal.py [--days 7 | --from 2026-12-28 --to 2027-01-05] [--json]

What is compared. `now`: the calls. `added`: the calls of the 90 % button that add something at their moment, because on that minute and in the
five before it the real one was silent. Some of them the real one makes itself within five minutes, there 90 % is only earlier; the rest it never
makes. What the market did afterwards is counted for `added` as a whole and never for that rest: «and it did not call later either» looks into the
future and throws out the very moments after which the market ran. That mistake was made on 28.12 (docs/VOLATILITY.md).
  after  points: the height of the ten minutes he still sees when he comes two minutes after the call;
  alive  that height, in ordinary minutes of the last days, is in the upper quarter for its hour of New York: a waiting minute taken at random gives 25 of 100;
  noise  a difference in `alive` between the two smaller than this is chance: two standard errors.
"""
import argparse
import json
import sqlite3
from bisect import bisect_left
from datetime import datetime, timezone
from functools import lru_cache

import volatility as V

ARCHIVE = V.ROOT / '.runtime' / 'nt-market' / 'market.sqlite3'
LOWER = f'call{100 * V.LOW:.0f}'
COME, SEEN, FAR = 2, 10, 30       # minutes: he comes, he looks; how far the market went, for the list
HAND = 5 * 60                     # seconds before and after a call in which his hand on 23.5 counts
SESSIONS = 3                      # fewer: «alive» is not said
WORKDAY = 13                      # hours: docs/VOLATILITY.md counts the calls of a day in 03:00-16:00 New York


# ---------- the three journals ----------
def log():
    """The rows of the button's journal, `at` in unix seconds. A line cut by a power-off is skipped."""
    out = []
    try: lines = (V.HOME / 'log.jsonl').read_text(encoding='utf-8').splitlines()
    except OSError: return out
    for x in lines:
        try: r = json.loads(x); out.append(dict(r, at=datetime.fromisoformat(r['at']).timestamp(), kind=r['kind']))
        except (ValueError, KeyError, TypeError): pass
    return sorted(out, key=lambda r: r['at'])


def waits(rows, end):
    """[(from, to)]: when the button waited and both thresholds were written down. Such a wait begins with a row that carries today's `low`: a press,
    or a start of the server that found the button on without it. What the laptop slept through is cut out."""
    out, since = [], None
    for r in rows:
        if since is not None and (r['kind'] in ('off', 'deaf') or 'low' in r):
            out.append((since, min(r['at'], r.get('since', r['at'])))); since = r['at'] if r['kind'] == 'deaf' else None
        if r.get('low') == V.LOW: since = r['at']
    if since is not None: out.append((since, end))
    return [(a, b) for a, b in out if a < b]


def minutes(t0, t1):
    """The minutes of NQ that closed between two moments, {open: [o, h, l, c]}. Around a roll the archive holds two contracts: a session is taken from
    the one with more minutes, from the later one when they are equal. The last 30 hours are the very minutes the button saw."""
    by, out = {}, {}
    try:
        con = sqlite3.connect(ARCHIVE.as_uri() + '?mode=ro', uri=True, timeout=10)
        try:
            for name, t, *x in con.execute("select contract, close_utc - 60, o, h, l, c from bars where contract like ? and close_utc > ? and close_utc <= ?", (V.INST + ' %', t0, t1)):
                by.setdefault(V._session(t // 3600), {}).setdefault(name, {})[t] = x
        finally: con.close()
    except sqlite3.Error: pass
    for c in by.values(): out.update(c[max(c, key=lambda k: (len(c[k]), k[-2:], 'MAR JUN SEP DEC'.find(k[-5:-2])))])
    import hh1
    out.update({t: x[:4] for t, x in hh1._load(V.INST)[0].items() if t0 < t + 60 <= t1})
    return out


def hands(t0, t1, path=None):
    """The moments of his hand on 23.5, in order: every minute of every action, view and movement of the mouse. None: there is no such journal."""
    import usage235
    iso = lambda t: datetime.fromtimestamp(t, timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z'); out = []
    try:
        con = sqlite3.connect((path or usage235.DB_PATH).resolve().as_uri() + '?mode=ro', uri=True, timeout=10)
        try: rows = con.execute("select started_at_utc, duration_ms, kind from events where kind in ('action', 'dead_click', 'hover_view', 'open_view', 'trace', 'away') and started_at_utc >= ? and started_at_utc < ?", (iso(t0), iso(t1))).fetchall()
        finally: con.close()
    except sqlite3.Error: return None
    for s, ms, kind in rows:
        a = datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp(); d = 0 if kind == 'away' else (ms or 0) / 1000      # away: the mouse left the page
        out += [a + k for k in range(0, int(d) + 1, 60)] + [a + d]
    return sorted(out)


# ---------- the measures ----------
def after(m, t):
    """The height of the minutes he still sees after a call on the close of minute t; None over a hole and at the end of a session."""
    x = [m.get(t + 60 * k) for k in range(COME + 1, COME + SEEN + 1)]
    return max(r[1] for r in x) - min(r[2] for r in x) if all(x) else None


def far(m, t):
    """How far up and down the market went from the close of minute t in FAR minutes."""
    x = [m[s] for s in range(t + 60, t + 60 * FAR + 60, 60) if s in m]
    return (max(0., max(r[1] for r in x) - m[t][3]), max(0., m[t][3] - min(r[2] for r in x))) if t in m and len(x) >= .8 * FAR else (None, None)


def place(h, e):
    """Where he was at a call: `here` his hand was on 23.5 in the five minutes before it, `came` only in the five after it, `away` neither."""
    i, j = bisect_left(h, e - HAND), bisect_left(h, e)
    return 'here' if i < j else 'came' if j < len(h) and h[j] < e + HAND else 'away'


@lru_cache(maxsize=4096)
def _hour(h): return datetime.fromtimestamp(h * 3600, V.NY).hour


def _ny(t): return datetime.fromtimestamp(t, V.NY).strftime('%Y-%m-%d %H:%M')


# ---------- the statistics ----------
def count(t0, t1, usage=None):
    """The statistics of a period (unix seconds) and the list of the added calls. usage: another file of the usage journal (a test stand)."""
    end, rows = V._now(), log(); first = next((r['at'] for r in rows if r.get('low') == V.LOW), None)
    out = dict(low=V.LOW, since=_ny(first) if first else None, hours=None)
    spans = [(max(a, t0), min(b, t1)) for a, b in waits(rows, end)]; spans = [(a, b) for a, b in spans if a < b]
    if not spans: return dict(out, words=words(out))
    mine = lambda kind: [r for r in rows if r['kind'] == kind and not r.get('late') and any(a < r['at'] <= b for a, b in spans)]
    now, low = mine('call'), mine(LOWER); C, L = {r['t'] for r in now}, {r['t'] for r in low}
    near = lambda other, t, way: next((k for k in range(1, V.PAUSE + 1) if t + way * 60 * k in other), None)       # minutes to a call of the other button about the same move
    added = [r for r in low if r['t'] not in C and not near(C, r['t'], -1)]; lead = sorted(filter(None, (near(L, t, -1) for t in C - L)))

    m = minutes(spans[0][0] - 60, min(end, spans[-1][1] + 60 * (FAR + 5)))
    loud = {V._session(r['t'] // 3600): r['day'] for r in now + low if r.get('day')}                                # the ordinary minute of the five sessions before
    seen, pool = {}, {}                                                                                             # every minute that closed while it waited
    for a, b in spans:
        for t in range(int(a) // 60 * 60, int(b) // 60 * 60, 60):
            if t not in m or not a < t + 60 <= b: continue
            x, day = after(m, t), loud.get(V._session(t // 3600)); y = x / day if x is not None and day else None; seen[t] = x, y
            if y is not None: pool.setdefault(_hour(t // 3600), []).append(y)
    cut = {k: sorted(v)[len(v) * 3 // 4] for k, v in pool.items()} if len(loud) >= SESSIONS else {}

    h = hands(spans[0][0] - HAND, spans[-1][1] + HAND, usage)
    rate = lambda t: round(sum(x in seen for x in t) * WORKDAY * 60 / len(seen), 1) if len(seen) >= WORKDAY * 60 else None        # a rate of less than a day would be a guess

    def group(t):
        x = [seen[q][0] for q in t if q in seen and seen[q][0] is not None]; y = [seen[q][1] > cut[_hour(q // 3600)] for q in t if q in seen and seen[q][1] is not None] if cut else []
        w = [place(h, q + 60) for q in t] if h is not None and t is not seen else []
        return dict(n=len(t), day=rate(t) if t is not seen else None, after=V._median(x) if x else None, alive=round(100 * sum(y) / len(y)) if y else None, judged=len(y), **{k: w.count(k) if w else None for k in ('here', 'came', 'away')})
    A, B, any_ = group([r['t'] for r in now]), group([r['t'] for r in added]), group(seen)
    p = (A['alive'] * A['judged'] + B['alive'] * B['judged']) / (A['judged'] + B['judged']) / 100 if A['judged'] and B['judged'] else None
    show = []
    for r in reversed(added):
        up, down = far(m, r['t'])                                                                                   # k: a full height would have called, 1.0 is 0.9996 rounded
        show.append(dict(at=_ny(r['t']), k=.999 if r['k'] == 1 else r['k'], **{k: r.get(k) for k in ('n', 'size', 'dir', 'gaps', 'record')}, own=near(C, r['t'], 1), up=up, down=down, place=place(h, r['t'] + 60) if h is not None else None))
    out.update(hours=round(len(seen) / 60, 1 if len(seen) >= 60 else 2), sessions=len({V._session(t // 3600) for t in seen}), now=A, lower=dict(n=len(low), day=rate(L)), same=len(C & L), earlier=len(lead),
               lead=lead[len(lead) // 2] if lead else None, added=B, soon=sum(r['own'] is not None for r in show), any=any_, noise=round(200 * (p * (1 - p) * (1 / A['judged'] + 1 / B['judged'])) ** .5) if p else None,
               unknown=sum(t not in m for t in C | L), late=sum(1 for r in rows if r['kind'] in ('call', LOWER) and r.get('late') and any(a < r['at'] <= b for a, b in spans)), list=show)
    return dict(out, words=words(out))


# ---------- words ----------
def _n(v): return '—' if v is None else f'{v:g}'.replace('.', ',')


def words(s):
    """The same in plain words, for the report page and for the console."""
    p = f"{100 * s['low']:.0f} %"
    if not s['since']: return [f'Журнал порога {p} ещё не начат.']
    if s['hours'] is None: return ['За этот период кнопка не ждала.']
    if not s['hours']: return ['Минуток за это ожидание в архиве пока нет: он дополняется при запуске 23.5.']
    now, add, out = s['now'], s['added'], []
    out.append(f"Кнопка ждала {_n(s['hours'])} ч. Звонков {now['n']}, при пороге {p} было бы {s['lower']['n']}." + (f" На {WORKDAY} часов ожидания это {_n(now['day'])} и {_n(s['lower']['day'])}." if now['day'] is not None else ''))
    if now['n']: out.append(f"Из нынешних звонков порог {p} дал бы в ту же минуту {s['same']}, раньше {s['earlier']}" + (f" (обычно на {s['lead']} мин)." if s['lead'] else '.'))
    if add['n']: out.append(f"Добавочных звонков {add['n']}; нынешняя позвала сама в следующие пять минут: {s['soon']}, промолчала: {add['n'] - s['soon']}.")
    if now['after'] is not None and add['after'] is not None:
        out.append(f"С третьей по двенадцатую минуту рынок обычно проходил {_n(now['after'])} п. после нынешних звонков, {_n(add['after'])} п. после добавочных и {_n(s['any']['after'])} п. после любой минуты ожидания.")
    if s['noise'] is not None:
        out.append(f"Ожил, то есть размах этих минут попал в верхнюю четверть для своего часа: после нынешних {now['alive']} из ста, после добавочных {add['alive']}, после любой минуты {s['any']['alive']}. На таком числе звонков разница меньше {s['noise']} ничего не значит.")
    elif now['n'] and add['n']: out.append('Ожил ли рынок после звонков, видно с третьей сессии.')
    if s['unknown']: out.append(f"Для {s['unknown']} звонков минуток в архиве пока нет: он дополняется при запуске 23.5.")
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--days', type=float, default=7); ap.add_argument('--from', dest='a'); ap.add_argument('--to', dest='b'); ap.add_argument('--json', action='store_true')
    q = ap.parse_args(); day = lambda x: datetime.fromisoformat(x).replace(tzinfo=V.NY).timestamp()
    t1 = day(q.b) if q.b else V._now(); s = count(day(q.a) if q.a else t1 - 86400 * q.days, t1)
    if q.json: print(json.dumps(s, ensure_ascii=False, indent=1)); return
    print('\n'.join(s['words']))
    if not s['hours']: return
    p = f"{100 * s['low']:.0f} %"; cols = (('n', 'раз', 7), ('day', 'за 13 ч', 9), ('after', 'потом, п.', 11), ('alive', 'ожил из 100', 13), ('here', 'был у 23.5', 12), ('came', 'подошёл', 9), ('away', 'не было', 9))
    print('\n' + ' ' * 26 + ''.join(f'{t:>{w}}' for _, t, w in cols))
    for name, g in (('нынешние', s['now']), (f'добавочные при {p}', s['added']), ('любая минута ожидания', s['any'])): print(f'{name:26}' + ''.join(f'{_n(g[k]):>{w}}' for k, _, w in cols))
    print(f'\nДобавочные (Нью-Йорк, открытие минутки; последние {min(40, len(s["list"]))}):')
    for r in s['list'][:40]:
        print(f"  {r['at']}  {100 * r['k']:3.0f} %  {_n(r['size'])} п. за {r['n']} мин, {V.WAY.get(r['dir'], '')}; " + (f"сама позвала через {r['own']} мин" if r['own'] else 'промолчала') + f"; за {FAR} мин вверх {_n(r['up'])}, вниз {_n(r['down'])}")


if __name__ == '__main__':
    main()
