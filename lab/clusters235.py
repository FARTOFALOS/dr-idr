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
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
NY = ZoneInfo('America/New_York')
SYMBOLS = {'NQ': 'CME_MINI:NQ1!', 'ES': 'CME_MINI:ES1!', 'YM': 'CBOT_MINI:YM1!'}
FRESH = 90            # s: a new band can appear only when a session's hour closes; the page asks once a minute at most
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
    bands, cnt = bands_of(bars, d['inputs'])
    return dict(status='ok', instrument=inst, symbol=d.get('symbol'), inputs=d.get('inputs'), from_pane=d.get('from_pane'),
                bars=len(bars), first_bar=bars[0][0] if bars else None, last_bar=bars[-1][0] if bars else None,
                sessions={'ADR': cnt[1], 'ODR': cnt[2], 'RDR': cnt[3]}, computed_at=time.time(), bands=bands)


def state(inst: str, force: bool = False) -> dict:
    if inst not in SYMBOLS:
        raise ValueError('instrument: NQ, ES or YM')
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
