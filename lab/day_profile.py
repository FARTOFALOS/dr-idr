"""The author's day profile (docs/STRATEGY.md §2) on the live minute poll: for the panel «Сводка» of 23.5 and the voice.

Operator 25.11.2026: «добавь в сводку снизу daily profile; когда на одноминутной свече понятно, что он активировался,
оповещение: какой инструмент, какой профиль, что ожидается». Definitions are the 2025-26 ones of STRATEGY §2:
  contraction  ADR DR inside the previous trade day's RDR DR (known at the ADR box close)
  upside       every M5 close since 03:00 >= ADR DR low; since 09:30 also >= ODR DR low (opening below = excluded);
               broken by an M5 close below. Downside mirrors it. Said at the ODR box close (04:00) and at 10:30.
  strong       upside + the previous session's IDR mid not even touched (ODR lows >= ADR mid, RDR lows to 10:30 >=
               ODR mid) + all three boxes green (mirror for downside)
  expansion    upside + ADR w < ODR w < RDR w (mirror)
  (26.11, operator: «сделай так, чтобы всё как у автора»: checked against the author's transcripts trans/; expansion
  no longer needs «ODR took the ADR high», the strong form is lost by a touch of the mid, and trumpet also stands when
  RDR trades beyond the ODR side against a model alive at 09:30: «trumpet style price action only becomes a higher
  probability if the regular DR trades above the overnight session high»)
  range exp.   IDR widths ADR < ODR < RDR; «on the table» once ODR > ADR. The RDR width so far counts the forming M5
               (its open and the minute's close): the box can only get wider, so it is said on that minute.
  trumpet      ODR > ADR and since 03:00 price traded beyond both ADR DR sides; or RDR beyond both ODR sides; or RDR
               beyond the ODR high while downside was alive at 09:30 (mirror) — by the extreme, on the minute
  no model     ODR w < ADR w and neither upside nor downside alive at 04:00 (panel only)
What is expected: the author's words, and the tape's verdict in words (studies/day_profiles_2611.py, NQ/ES/YM
2006-2025). No numbers: on 23.5 a number exists only with a registered passport (AGENTS.md rule 7).
"""
import pandas as pd

_FIRST = {}   # profile id -> the clock it was first seen active (a minute activation keeps its minute)

P = {   # key: (name, author's expectation, tape verdict)
    'contraction': ('Contraction · ADR внутри вчерашней RDR',
                    'автор: выжимание в одну сторону, затем ход к противоположной стороне вчерашней RDR',
                    'лента: подтверждается: когда до 09:30 снят один край, другой RDR берёт заметно чаще обычного'),
    'upside': ('Upside', 'автор: лонги; цель — high предыдущей сессии, затем +1 SD',
               'лента: подтверждается: RDR чаще обычного подтверждает лонг и почти всегда обновляет high; +1 SD — лишь немного чаще'),
    'upside_strong': ('Upside · сильная форма', 'автор: лонги с высокой вероятностью',
                      'лента: подтверждается сильнее всего, но бывает редко'),
    'upside_exp': ('Upside expansion', 'автор: +1 SD минимум', 'лента: лонг чаще обычного; +1 SD — не чаще обычного'),
    'downside': ('Downside', 'автор: шорты; цель — low предыдущей сессии, затем −1 SD',
                 'лента: подтверждается: RDR чаще обычного подтверждает шорт и почти всегда обновляет low; −1 SD — лишь немного чаще'),
    'downside_strong': ('Downside · сильная форма', 'автор: шорты с высокой вероятностью',
                        'лента: подтверждается сильнее всего, но бывает редко'),
    'downside_exp': ('Downside expansion', 'автор: −1 SD минимум', 'лента: шорт чаще обычного; −1 SD — не чаще обычного'),
    'rexp_table': ('Range expansion на столе · ODR > ADR', 'автор: если RDR будет больше ODR — цель ±1 SD',
                   'ждём, станет ли RDR шире ODR'),
    'rexp': ('Range expansion · ADR < ODR < RDR', 'автор: цель 1 SD по подтверждению',
             'лента: не подтверждается: 1 SD реже обычного (коробка шире, шаг SD больше)'),
    'trumpet': ('Trumpet · сняты обе стороны ADR', 'автор: день играет обе стороны; 1 SD, потом сессия сделана',
                'лента: 1 SD не чаще обычного'),
    'none': ('Нет модели · ODR меньше ADR', 'автор: торговать только цвет коробки и подтверждение', ''),
}


GOAL = {'contraction': 'ход к другой стороне вчерашней RDR', 'upside': 'лонги · high предыдущей, затем +1 SD',
        'upside_strong': 'лонги', 'upside_exp': '+1 SD минимум', 'downside': 'шорты · low предыдущей, затем −1 SD',
        'downside_strong': 'шорты', 'downside_exp': '−1 SD минимум', 'rexp_table': 'если RDR шире ODR — 1 SD',
        'rexp': 'цель 1 SD по подтверждению', 'trumpet': 'обе стороны · 1 SD, потом всё', 'none': 'только цвет коробки и подтверждение'}


def _frame(raw):
    stamp = pd.Timestamp(raw['fetched_at']).tz_convert('America/New_York')
    day = (stamp + pd.Timedelta(hours=6)).normalize()
    now = (stamp - day).total_seconds() / 60
    # 24.12: a pandas time per candle cost ~0.08 s per instrument on every ask of «Сводка» under the evening load; the
    # minutes from the day's start are the same difference of unix seconds
    d0 = day.timestamp()
    bars = [[(x[0] - d0) / 60, *x[1:5]] for x in raw['bars']]
    closed = [b for b in bars if b[0] + 5 <= now]
    forming = bars[-1] if bars and bars[-1][0] <= now < bars[-1][0] + 5 else None
    return stamp, day, now, closed, forming


def _day_back(day, k):
    """Audit 13.12: minutes from today's 00:00 ET back to 00:00 ET k calendar days earlier (-1440·k, one hour less or
    more across a DST change), so «09:30 that day» stays 09:30 New York time on the Monday after the clocks moved."""
    return ((day - pd.DateOffset(days=k)) - day).total_seconds() / 60


def _box(closed, forming, a):
    rows = [b for b in closed if a <= b[0] < a + 60]
    allb = rows + ([forming] if forming is not None and a <= forming[0] < a + 60 else [])
    if not allb: return None
    ih, il = max(max(b[1], b[4]) for b in allb), min(min(b[1], b[4]) for b in allb)
    return dict(dh=max(b[2] for b in allb), dl=min(b[3] for b in allb), ih=ih, il=il, w=ih - il, mid=(ih + il) / 2,
                open=allb[0][1], green=allb[-1][4] > allb[0][1], complete=len(rows) == 12)


def _first_both(bars, B):
    """The M5 (start) in which price had traded beyond both DR sides of box B."""
    hi = lo = False
    for b in bars:
        hi, lo = hi or b[2] > B['dh'], lo or b[3] < B['dl']
        if hi and lo: return b[0]
    return bars[-1][0]


def _first_beyond(bars, lvl, s):
    """The M5 (start) in which price first traded beyond lvl on side s (s=1 above, -1 below)."""
    for b in bars:
        if (b[2] > lvl if s == 1 else b[3] < lvl): return b[0]
    return bars[-1][0]


def _first_wider(bars, w):
    """The M5 (start) in which the box's body range so far became wider than w."""
    ih, il = -1e18, 1e18
    for b in bars:
        if b[0] >= 630: break
        ih, il = max(ih, b[1], b[4]), min(il, b[1], b[4])
        if ih - il > w: return b[0]
    return bars[-1][0]


def state(inst, raw):
    """Profiles of today so far: [{key, name, expect, tape, status, at}], and the voice events."""
    stamp, day, now, closed, forming = _frame(raw)
    clk = lambda m: (day + pd.Timedelta(minutes=m)).strftime('%H:%M')
    at = lambda m: (day + pd.Timedelta(minutes=m)).timestamp()
    seen = stamp.timestamp()
    key0 = f'{inst}:{day.date()}:prof'
    out, ev = [], []

    def add(k, status, when, voice=None, t=None):
        name, expect, tape = P[k]
        if t is None and status == 'active': when = _FIRST.setdefault(f'{key0}:{k}', when)
        out.append(dict(key=k, name=name, goal=GOAL[k], expect=expect, tape=tape, status=status, at=clk(when)))
        if voice: ev.append(dict(instrument=inst, kind='profile', profile=voice, name=name, id=f'{key0}:{voice}',
                                 closed_at=t if t is not None else seen, live=t is None))

    A = _box(closed, forming, -270)
    if A is None or not A['complete'] or now < -210:
        return dict(instrument=inst, now=clk(now), profiles=out), ev
    prev = None
    for k in range(1, 5):
        Pb = _box(closed, None, 570 + _day_back(day, k))
        if Pb and Pb['complete']: prev = Pb; break
    if prev and A['dh'] <= prev['dh'] and A['dl'] >= prev['dl']:
        add('contraction', 'active', -210, 'contraction', at(-210))
    if now < 180:
        return dict(instrument=inst, now=clk(now), profiles=out), ev
    O = _box(closed, forming, 180)
    if O is None:   # audit 13.12 (B6): 03:00:0x, the first ODR M5 not in the file yet: the picture of 02:59, not a crash
        return dict(instrument=inst, now=clk(now), profiles=out), ev
    c_o = [b for b in closed if 180 <= b[0] < 570]
    up_o = O['open'] >= A['dl'] and all(b[4] >= A['dl'] for b in c_o)
    dn_o = O['open'] <= A['dh'] and all(b[4] <= A['dh'] for b in c_o)
    brk = lambda bars, lvl, s: next((b[0] + 5 for b in bars if s * (b[4] - lvl) < 0), None)
    # trumpet / range expansion on the table: by the ODR width so far and the extremes since 03:00 (the minute)
    live_b = [forming] if forming is not None else []
    odr_s = [b for b in closed + live_b if 180 <= b[0] < 570]
    rdr_s = [b for b in closed + live_b if 570 <= b[0] < 960]
    took_hi, took_lo = max(b[2] for b in odr_s) > A['dh'], min(b[3] for b in odr_s) < A['dl']
    o_gt_a = O['w'] > A['w']
    # the author: an ODR that took both ADR sides excludes upside and downside; an RDR that took both ODR sides too
    if took_hi and took_lo: up_o = dn_o = False
    r_both = bool(rdr_s) and max(b[2] for b in rdr_s) > O['dh'] and min(b[3] for b in rdr_s) < O['dl']
    if O['complete'] and O['w'] < A['w'] and not up_o and not dn_o:
        add('none', 'active', 240)
    r_hi = bool(rdr_s) and O['complete'] and max(b[2] for b in rdr_s) > O['dh']
    r_lo = bool(rdr_s) and O['complete'] and min(b[3] for b in rdr_s) < O['dl']
    side_tr = (dn_o and not up_o and r_hi) or (up_o and not dn_o and r_lo)
    if (o_gt_a and took_hi and took_lo) or r_both or side_tr:
        when = (_first_both(odr_s, A) if o_gt_a and took_hi and took_lo else _first_both(rdr_s, O) if r_both
                else _first_beyond(rdr_s, O['dh'], 1) if dn_o else _first_beyond(rdr_s, O['dl'], -1))
        add('trumpet', 'active', when, 'trumpet')
    R = _box(closed, forming, 570)
    if now < 570 or R is None:   # audit 13.12 (B6): 09:30:0x before the first RDR M5 arrives: the picture of 09:29
        if o_gt_a: add('rexp_table', 'active' if O['complete'] else 'forming', now)
        for s, alive, k in ((1, up_o, 'upside'), (-1, dn_o, 'downside')):
            other = dn_o if s == 1 else up_o
            if not O['complete']:
                if alive and not other: add(k, 'forming', now)
            elif alive and not other:
                add(k, 'active', 240, k, at(240))
        # a model announced at 04:00 and broken by a close before 09:30
        for s, k in ((1, 'upside'), (-1, 'downside')):
            b = brk(c_o, A['dl'] if s == 1 else A['dh'], s)
            alive_at4 = all(s * (x[4] - (A['dl'] if s == 1 else A['dh'])) >= 0 for x in c_o if x[0] < 240)
            other4 = all(-s * (x[4] - (A['dh'] if s == 1 else A['dl'])) >= 0 for x in c_o if x[0] < 240)
            if b and b > 240 and O['complete'] and alive_at4 and not other4:
                out.append(dict(key=k, name=P[k][0], goal=GOAL[k], expect=P[k][1], tape=P[k][2], status='broken', at=clk(b)))
                ev.append(dict(instrument=inst, kind='profile', profile=k + '_broken', id=f'{key0}:{k}:broken', closed_at=at(b), live=False))
        return dict(instrument=inst, now=clk(now), profiles=out), ev
    c_r = [b for b in closed if 570 <= b[0] < 960]
    if r_both:
        # the author: an RDR that took both ODR sides excludes upside and downside; a model alive until then is passed (red)
        for k, alive, other in (('upside', up_o, dn_o), ('downside', dn_o, up_o)):
            if alive and not other:
                b = _first_both(rdr_s, O)
                out.append(dict(key=k, name=P[k][0], goal=GOAL[k], expect=P[k][1], tape=P[k][2], status='broken', at=clk(b + 5)))
        up_o = dn_o = False
    up_r = up_o and R['open'] >= O['dl'] and all(b[4] >= O['dl'] for b in c_r)
    dn_r = dn_o and R['open'] <= O['dh'] and all(b[4] <= O['dh'] for b in c_r)
    up_r0 = up_o and R['open'] >= O['dl'] and all(b[4] >= O['dl'] for b in c_r if b[0] < 630)   # at 10:30
    dn_r0 = dn_o and R['open'] <= O['dh'] and all(b[4] <= O['dh'] for b in c_r if b[0] < 630)
    rexp = o_gt_a and R['w'] > O['w']
    if rexp:
        add('rexp', 'active', _first_wider(rdr_s, O['w']), 'rexp')
    elif o_gt_a:
        add('rexp_table', 'active' if not R['complete'] else 'broken', now)
    for s, alive0, alive, k in ((1, up_r0, up_r, 'upside'), (-1, dn_r0, dn_r, 'downside')):
        other0 = dn_r0 if s == 1 else up_r0
        alive_o, other_o = (up_o, dn_o) if s == 1 else (dn_o, up_o)
        if not alive0 and alive_o and not other_o:
            # the model of 04:00 broken in the RDR hour (its open beyond the ODR side, or an M5 close beyond it): red (26.11)
            lvl = O['dl'] if s == 1 else O['dh']
            b = 570 if s * (R['open'] - lvl) < 0 else brk([x for x in c_r if x[0] < 630], lvl, s)
            if b is not None:
                out.append(dict(key=k, name=P[k][0], goal=GOAL[k], expect=P[k][1], tape=P[k][2], status='broken', at=clk(b)))
                ev.append(dict(instrument=inst, kind='profile', profile=k + '_broken', id=f'{key0}:{k}:broken:r0', closed_at=at(b), live=False))
        if not alive0 or other0: continue
        if not R['complete']:
            add(k, 'active', 240); continue
        # the author: the mid «has not even been touched» (by the wick), not only no close beyond it
        wick = (lambda b: b[3]) if s == 1 else (lambda b: b[2])
        mid_ok = all(s * (wick(b) - A['mid']) >= 0 for b in c_o) and all(s * (wick(b) - O['mid']) >= 0 for b in c_r if b[0] < 630)
        color = all(x['green'] == (s == 1) for x in (A, O, R))
        kk = k + '_exp' if rexp else (k + '_strong' if mid_ok and color else k)
        if alive:
            add(kk, 'active', 630, kk, at(630))
        else:
            b = brk([x for x in c_r if x[0] >= 630], O['dl'] if s == 1 else O['dh'], s)
            out.append(dict(key=kk, name=P[kk][0], goal=GOAL[kk], expect=P[kk][1], tape=P[kk][2], status='broken', at=clk(b or now)))
            if b: ev.append(dict(instrument=inst, kind='profile', profile=k + '_broken', id=f'{key0}:{k}:broken:r', closed_at=at(b), live=False))
    return dict(instrument=inst, now=clk(now), profiles=out), ev


def for_page(inst=None):
    """All three instruments (the panel's box lists a profile wherever it formed)."""
    import live
    out = []
    for i in ('NQ', 'ES', 'YM'):
        raw = live._load(i)
        if not raw: continue
        st, _ = state(i, raw)
        out += [dict(p, instrument=i) for p in st['profiles']]   # active green, forming yellow, broken red (26.11)
    return dict(status='ok', profiles=out)
