"""«Кластеры DR» on screen 23.5 (operator 09.12.2026): the bands of TradingView's script «Кластеры DR» for the eye of
23.5. lab/tv_clusters.mjs reads (never changes) the inputs of the script's instance on his layout and M5 candles of
TradingView's data channel; the bands are counted here by the script's own rules (bands_of). The first version (09.12
morning) had TradingView run the script in a private session; it was dropped the same day after the BASE NQ pane was
found rebuilt (cause not proven): nothing is created in TradingView now. Market data stays
in memory (never written to the repository or lab/.runtime).

Each band: t1 / t2 = the session's hour (epoch s), hi / lo = its price edges; m1 = t1 in minutes from 00:00 New York of
the band's own date, `date` = that date (the page places it on its own time axis when the script does not extend the
bands across the chart)."""
from __future__ import annotations

import json
import subprocess
import threading
import time
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
NY = ZoneInfo('America/New_York')
SYMBOLS = {'NQ': 'CME_MINI:NQ1!', 'ES': 'CME_MINI:ES1!', 'YM': 'CBOT_MINI:YM1!'}
FRESH = 90            # s: a new band can appear only when a session's hour closes; the page asks once a minute at most
WEEKS = 3             # 23.5 (operator 10.12): the current trading week and 1, 2, 3 weeks back, each switched on its own
_cache: dict[str, tuple[float, dict]] = {}
_locks = {k: threading.Lock() for k in SYMBOLS}


def bands_of(bars, inputs, now=None):
    """The script's own rules (tv-sd10/clusters/dr-clusters.pine v2.0), on closed M5 bars [t, o, h, l, c]: a window
    ADR 19:30 / ODR 03:00 / RDR 09:30 New York of one hour; DR by wicks, IDR by bodies; a window is finished by its last
    M5 or by the first bar outside it; the newest `days` of each kind; a band IDR high → DR high when DR high > IDR high
    and DR low → IDR low when IDR low > DR low."""
    now = time.time() if now is None else now
    out, ws = [], None
    for t, o, h, l, c in bars:
        if t + 300 > now:                       # the forming bar is not read (the script reads time[1])
            break
        d = datetime.fromtimestamp(t, NY); m = d.hour * 60 + d.minute
        code = 1 if 1170 <= m < 1230 else 2 if 180 <= m < 240 else 3 if 570 <= m < 630 else 0
        start = None if code == 0 else t - (m - (1170 if code == 1 else 180 if code == 2 else 570)) * 60
        if ws is not None and (code == 0 or start != ws[0]):
            out.append(ws); ws = None
        if code:
            bh, bl = max(o, c), min(o, c)
            ws = [start, code, h, l, bh, bl] if ws is None else [ws[0], ws[1], max(ws[2], h), min(ws[3], l), max(ws[4], bh), min(ws[5], bl)]
            if t + 300 >= ws[0] + 3600:
                out.append(ws); ws = None
    nd = datetime.fromtimestamp(now, NY)
    today = int(datetime(nd.year, nd.month, nd.day, 18, 0, tzinfo=NY).timestamp()) - (86400 if nd.hour < 18 else 0)
    use = {1: inputs.get('adr', True), 2: inputs.get('odr', True), 3: inputs.get('rdr', True)}
    cnt, bands = {1: 0, 2: 0, 3: 0}, []
    for st, cd, dh, dl, ih, il in reversed(out):
        if not use[cd] or (not inputs.get('today', True) and st >= today) or cnt[cd] >= inputs.get('days', 15):
            continue
        cnt[cd] += 1
        tt = datetime.fromtimestamp(st, NY)
        base = dict(t1=st, t2=st + 3600, kind={1: 'ADR', 2: 'ODR', 3: 'RDR'}[cd], date=tt.strftime('%Y-%m-%d'), m1=tt.hour * 60 + tt.minute)
        if dh > ih: bands.append(dict(base, hi=dh, lo=ih))
        if il > dl: bands.append(dict(base, hi=il, lo=dl))
    return bands, cnt


def week_back(t: float, now: float) -> int:
    """How many trading weeks before the current one the moment t lies: 0 = this week. A trading week opens on Sunday
    18:00 New York (the author's groups «Current Week / Week 1 / 2 / 3 Prior DR Levels», Ahi_DVIVNN8 1:06)."""
    def monday(x):
        d = (datetime.fromtimestamp(x, NY).replace(tzinfo=None) + timedelta(hours=6)).date()
        return d - timedelta(days=d.weekday())
    return (monday(now) - monday(t)).days // 7


def wall(t: float) -> int:
    """The New York wall clock of a moment as one number, minutes: the page subtracts its own day's midnight."""
    d = datetime.fromtimestamp(t, NY)
    return d.toordinal() * 1440 + d.hour * 60 + d.minute


BODIES = 3            # «rule of thumb is three body fills» (the author, live of 21.12.2022, cCKyP7QUm9o)


def vis_of(bars, now=None, weeks=WEEKS):
    """«Кластеры VI» (operator 28.12.2026): the volume imbalances of this trading week and the `weeks` before it that still
    live, on closed M5 bars [t, o, h, l, c]. The rule of the page's own VI (app.js::vibsOf): two candles exactly 5 minutes
    apart whose bodies do not overlap while their wicks do; the zone is between the bodies, any size.
      open      no later candle has touched the zone, not even with a wick (operator 06.10);
      previous  touched, but fewer than three later M5 bodies went through the whole zone (the author's «Older VIBs»);
      gone      the third such body has closed.
    Rows [w, lo, hi, dir, fill, [bodies], week]: w = the wall minute of the second candle, fill = that of the first touching
    candle or None, bodies = those of the candles whose body covered the zone. A zone gone since 18:00 of the current
    trading day is still sent, so a replay of today sees it as it was."""
    now = time.time() if now is None else now
    nd = datetime.fromtimestamp(now, NY)
    today = int(datetime(nd.year, nd.month, nd.day, 18, 0, tzinfo=NY).timestamp()) - (86400 if nd.hour < 18 else 0)
    live, gone, a, E = [], [], None, 1e-9
    for b in bars:
        t, o, h, l, c = b[:5]
        if t + 300 > now:
            break
        top, bot, dead = max(o, c), min(o, c), False
        for z in live:                          # z = [t, lo, hi, dir, fill, bodies]
            if l <= z[2] + E and h >= z[1] - E:
                if z[4] is None: z[4] = t
                if bot <= z[1] + E and top >= z[2] - E:
                    z[5].append(t)
                    dead = dead or len(z[5]) >= BODIES
        if dead:
            gone += [z for z in live if len(z[5]) >= BODIES and t >= today]
            live = [z for z in live if len(z[5]) < BODIES]
        if a is not None and t - a[0] == 300:
            at, ab = max(a[1], a[4]), min(a[1], a[4])
            if bot > at + E and l <= a[2] + E: live.append([t, at, bot, 1, None, []])
            elif top < ab - E and h >= a[3] - E: live.append([t, top, ab, -1, None, []])
        a = b
    out = []
    for t, lo, hi, dr, fill, bodies in sorted(live + gone, key=lambda z: z[0]):
        w = week_back(t, now)
        if w <= weeks:
            out.append([wall(t), lo, hi, dr, None if fill is None else wall(fill), [wall(x) for x in bodies], w])
    return out


def _fetch(inst: str) -> dict:
    try:
        r = subprocess.run(['node', str(ROOT / 'tv_clusters.mjs'), SYMBOLS[inst]], capture_output=True, text=True,
                           timeout=45, encoding='utf-8')
    except subprocess.TimeoutExpired:
        return dict(status='error', message='TradingView: истекло время ожидания свечей')
    try:
        d = json.loads(r.stdout.strip().splitlines()[-1])
    except (json.JSONDecodeError, IndexError):
        return dict(status='error', message='TradingView не ответил: ' + (r.stderr or r.stdout).strip()[:200])
    if not d.get('success'):
        return dict(status='error', message=str(d.get('error'))[:200])
    bars = d.get('bars') or []
    # 23.5 (operator 10.12): instead of the script's N days, every finished session of this trading week and the three
    # before it; the page switches the weeks on and off and draws each band from its session's start to the right
    now = time.time()
    bands, _ = bands_of(bars, dict(d['inputs'], days=60), now)
    for b in bands:
        b['week'] = week_back(b['t1'], now)
    bands = [b for b in bands if b['week'] <= WEEKS]
    cnt = {k: len({b['t1'] for b in bands if b['kind'] == n}) for k, n in ((1, 'ADR'), (2, 'ODR'), (3, 'RDR'))}
    return dict(status='ok', instrument=inst, symbol=d.get('symbol'), inputs=d.get('inputs'), from_pane=d.get('from_pane'),
                bars=len(bars), first_bar=bars[0][0] if bars else None, last_bar=bars[-1][0] if bars else None,
                sessions={'ADR': cnt[1], 'ODR': cnt[2], 'RDR': cnt[3]}, computed_at=time.time(), bands=bands,
                vi=vis_of(bars, now), vi_to=wall(max((b[0] for b in bars if b[0] + 300 <= now), default=0)))


def _due(computed: float, now: float) -> bool:
    """Operator 17.12: «кластеры … очень долго … я нажал и ждал». A band changes only when an ADR / ODR / RDR hour has
    closed (20:30, 04:00, 10:30 New York); the inputs on TradingView may change any time, so at most hourly as well.
    Before, the bands were read again after 90 s, i.e. every press of the eye after a pause waited for TradingView
    (1.3 s, up to 45 s when it was busy) and every read took 9000 M5 from TradingView, a load on its own speed."""
    if now - computed > 3600:
        return True
    nd = datetime.fromtimestamp(now, NY)
    for back in (0, 1):
        d = nd - timedelta(days=back)
        for m in (240, 630, 1230):
            edge = datetime(d.year, d.month, d.day, m // 60, m % 60, tzinfo=NY).timestamp() + 20   # the closing M5 read
            if computed < edge <= now:
                return True
    return False


_refreshing: set[str] = set()


def _refresh(inst: str) -> None:
    try:
        with _locks[inst]:
            hit = _cache.get(inst)
            value = _fetch(inst)
            if value['status'] == 'ok' or not hit:
                _cache[inst] = (time.time(), value)
    finally:
        _refreshing.discard(inst)


def state(inst: str, force: bool = False) -> dict:
    if inst not in SYMBOLS:
        raise ValueError('instrument: NQ, ES or YM')
    hit = _cache.get(inst)
    if hit and not force:
        # the last bands at once; a new read, when one is due, runs in the background for the next ask
        if _due(hit[0], time.time()) and inst not in _refreshing:
            _refreshing.add(inst)
            threading.Thread(target=_refresh, args=(inst,), daemon=True).start()
        return hit[1]
    with _locks[inst]:
        hit = _cache.get(inst)
        if hit and not force and time.time() - hit[0] < FRESH:
            return hit[1]
        value = _fetch(inst)
        if value['status'] == 'ok' or not hit:
            _cache[inst] = (time.time(), value)
            return value
        # a failed read keeps the last good bands, saying they are old
        old = dict(hit[1]); old['stale'] = value.get('message')
        return old
