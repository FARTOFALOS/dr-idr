"""The strong RIZ of TradingView on screen 23.5: yellow (×4 and more) and white (×3). Operator 18.12.2026; drawn as on
TradingView since 23.12.2026, the white ones since that evening.

Operator 18.12: «когда на TradingView есть валидные жёлтые боксы с жёлтыми цифрами, это означает, что там 3х или 4х,
либо больше … мощные ризы … самые важные валидные ризы. И чтобы они отрисовывались … тянулись в бесконечность …
показывались цифры, и также на 23.5. Я хочу имплементировать именно вот эти только ризы, только жёлтые … неважно, это
8 минут, 26 минут, 46 минут, чтобы оно в точности дублировалось на 23.5 и постоянно там в активном дне висело … те,
какие я вижу на TradingView». 19.12: «он их должен в точности так рисовать, как в TradingView отрисовываются».
23.12: «чтобы желтые и белые ризы, ну, то есть которые белые буквы и желтые буквы, чтобы они фактически дублировались на
23,5 экран».

So 23.5 does not compute RIZ: it copies what the RIZ scripts have drawn on his TradingView. lab/tv_riz.mjs only READS
the boxes of every visible study named «RIZ…» on the NQ / ES / YM panes; here (pure functions, tests/riz235.py) the
strong ones are picked, by the letters he knows them by:

- the CAPTIONS are the texts RIZ writes in yellow or in white: a second, transparent box of the zone's top and bottom
  holds them (the zone's timeframe: «20», «2ч46м», «D»), with their size, weight and place (k candles after the last one);
- a ZONE is the box under such letters, or a box whose frame or fill is yellow, with everything needed to draw it the same
  way: prices, first candle, colours, width and style of the frame, the scale of his TradingView window (dpr). A white
  frame alone is not enough: RIZ also gives one to an ordinary RIZ of the chart's own timeframe while its candle is open;
- one chart gives its zones exactly as they lie there, one over another. The 5-minute chart goes first (23.5 is M5),
  then the finer ones, then the coarser; another chart only adds a zone the ones before it do not have (each chart has its
  own scripts and settings). A zone yellow on one chart and white on another is yellow;
- continuous panes (NQ1!, MNQ1!) are preferred: a contract pane (NQZ2026) counts only when no continuous pane of that
  instrument has a RIZ study (its prices can differ from the 1! that 23.5 draws).

Which RIZ are strong is TradingView's: in both scripts (seen live and in their sources on 23.12.2026) the yellow frame
and digits start at ×4, a ×3 is white, a ×2 stays blue. «Valid» is TradingView's too: RIZ removes a broken zone or turns
it grey; what is no longer there is no longer on 23.5 at the next read. Nothing is counted or stored: the zones live in
memory only (market data never enters the repository or lab/.runtime).
"""
from __future__ import annotations

import colorsys
import json
import re
import subprocess
import threading
import time
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
NY = ZoneInfo('America/New_York')
TICK = {'NQ': 0.25, 'ES': 0.25, 'YM': 1.0}
FRESH = 8.0           # s: RIZ redraws a zone when a bar closes; the page asks every 10 s
WAIT = 1.5            # s: how long an answer to the page waits for a new read (a read takes about a second)
STALE = 120.0         # s: zones older than this are not shown (TradingView closed, or the reader failed)
HOLD = 60.0           # s: a chart that is loading or did not answer keeps what it showed, no longer than this
# TradingView's text sizes in pixels of its own canvas (its box renderer, 23.12.2026); a number is itself
SIZE = {'auto': 14, 'tiny': 8, 'small': 10, 'normal': 14, 'large': 20, 'huge': 36}
_lock = threading.Lock()
_busy = threading.Lock()
_state: dict = dict(ok=False, read_at=None, good_at=None, error='ещё не читали', panes=[])


# ---------- colours ----------
def rgba(n):
    """(r, g, b, alpha 0..1) of a colour as TradingView keeps it: a 32-bit number, alpha in the top byte, red in the low
    one (its own reading of colours; the blue RIZ of his charts agree, 23.12.2026). None when it is not a colour."""
    if isinstance(n, bool) or not isinstance(n, (int, float)):
        return None
    n = int(n) & 0xFFFFFFFF
    return n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) / 255


def is_yellow(r: int, g: int, b: int) -> bool:
    """Yellow to the eye: hue 38–68°, saturated, bright (#FFFF00, #FFEB3B, #FFD600, #F5C518 yes; white, orange #FF9800,
    green, grey no)."""
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 38 / 360 <= h <= 68 / 360 and s >= 0.45 and v >= 0.55


def strong(c) -> str | None:
    """The two colours RIZ gives a strong zone: 'yellow' (×4 and more) or 'white' (×3); None for any other colour and for
    one nobody sees."""
    if not c or c[3] < 0.1:
        return None
    return 'yellow' if is_yellow(*c[:3]) else 'white' if min(c[:3]) >= 225 else None


def css(c) -> str | None:
    """The colour for the page; None = nothing to draw (RIZ hides a frame or a fill by full transparency)."""
    return 'rgba(%d,%d,%d,%.3f)' % c if c and c[3] > 0 else None


# ---------- zones ----------
def minutes(interval) -> float:
    """TradingView's interval in minutes: '5' → 5, '240' → 240, 'D' / '1D' → 1440."""
    m = re.fullmatch(r'(\d*)([SDWM]?)', str(interval or '').strip())
    if not m or not (m.group(1) or m.group(2)):
        return 1e9
    return int(m.group(1) or 1) * {'': 1, 'S': 1 / 60, 'D': 1440, 'W': 10080, 'M': 43200}[m.group(2)]


def study_zones(p: dict) -> list[dict]:
    """The strong zones one RIZ study draws on one chart, in its own order (a later one lies over an earlier one)."""
    tol = TICK[p['instrument']] / 2
    boxes, caps = [], []
    for b in p.get('boxes') or []:
        y1, y2 = b.get('y1'), b.get('y2')
        if not (isinstance(y1, (int, float)) and isinstance(y2, (int, float))):
            continue
        hi, lo, line, fill, ink = max(y1, y2), min(y1, y2), rgba(b.get('c')), rgba(b.get('bc')), rgba(b.get('tc'))
        if hi > lo and (css(line) or css(fill)) and strong(fill) != 'white':     # a white fill = an ordinary RIZ
            boxes.append(dict(hi=hi, lo=lo, t1=b.get('_t1'), line=css(line), lw=b.get('w') or 1, ls=b.get('st') or 'sol', fill=css(fill),
                              dpr=p.get('dpr') or 1, tf=[str(p.get('interval'))], caps=[], ink='yellow' if strong(fill) else strong(line)))
        text = str(b.get('t') or '').strip()
        if text and strong(ink):
            size = b.get('ts')
            caps.append((hi, lo, strong(ink), dict(t=text, px=size if isinstance(size, (int, float)) else SIZE.get(size, 14),
                                                   bold=bool(int(b.get('tfrm') or 0) & 1), col=css(ink), k=b.get('_k', 0))))
    for hi, lo, ink, cap in caps:        # letters without a box of their top and bottom are not shown
        own = [z for z in boxes if abs(z['hi'] - hi) <= tol and abs(z['lo'] - lo) <= tol]
        if own:                          # several timeframes can share one place: the box of the letters' own colour first
            z = min(own, key=lambda z: (z['ink'] != ink, z['ink'] is None))
            z['caps'].append(cap)
            z['ink'] = 'yellow' if 'yellow' in (z['ink'], ink) else ink
    return [z for z in boxes if z['caps'] or z['ink'] == 'yellow']


def text_of(z: dict) -> str:
    return '/'.join(c['t'] for c in z['caps'])


def _has_riz(p: dict) -> bool:
    return bool(p.get('continuous') and p.get('boxes'))


def strong_zones(panes: list[dict]) -> dict[str, list[dict]]:
    """Pure: the panes read by tv_riz.mjs → {instrument: [zone]}; zone = {hi, lo, t1 (epoch s; None = before the candles
    his chart has loaded), line, lw, ls, fill, dpr, caps: [{t, px, bold, col, k}], ink ('yellow' / 'white'), tf (the
    charts it is seen on)}."""
    out: dict[str, list[dict]] = {}
    for inst in TICK:
        mine = [p for p in panes if p.get('instrument') == inst]
        if any(_has_riz(p) for p in mine):
            mine = [p for p in mine if p.get('continuous')]
        charts: dict = {}
        for p in mine:
            charts.setdefault((p.get('target'), p.get('pane')), []).append(p)
        tol, L = TICK[inst] / 2, []

        def order(studies):
            m, micro = minutes(studies[0].get('interval')), str(studies[0].get('feed')).split(':')[-1].startswith('M')
            return m > 5, abs(m - 5), micro       # 5, then the finer, then the coarser

        for studies in sorted(charts.values(), key=order):
            new = []
            for z in (z for p in studies for z in study_zones(p)):
                same = [q for q in L if abs(q['hi'] - z['hi']) <= tol and abs(q['lo'] - z['lo']) <= tol
                        and (text_of(q) == text_of(z) or not q['caps'] or not z['caps'])]
                if not same:
                    new.append(z)
                for q in same:
                    if (z['ink'], q['ink']) == ('yellow', 'white'):       # the stronger look wins
                        q.update({k: z[k] for k in ('line', 'lw', 'ls', 'fill', 'dpr', 'ink')}, caps=z['caps'] or q['caps'])
                    q['caps'] = q['caps'] or z['caps']
                    q['t1'] = z['t1'] if q['t1'] is None else q['t1']
                    q['tf'] += [t for t in z['tf'] if t not in q['tf']]
            L += new
        if L:
            out[inst] = L
    return out


# ---------- the list for the operator (tools/list-riz.cmd, the preview's window) ----------
def _kyiv():
    for name in ('Europe/Kyiv', 'Europe/Kiev'):
        try:
            return ZoneInfo(name)
        except Exception:
            pass
    return None


KYIV = _kyiv()


def tf_name(interval) -> str:
    """TradingView's interval as he reads it: '5' → '5м', '60' → '1ч', '240' → '4ч', 'D' → 'D', '1D' → 'D'."""
    s = str(interval or '').strip()
    if s.isdigit():
        n = int(s)
        return '%dч' % (n // 60) if n >= 60 and n % 60 == 0 else '%dм' % n
    m = re.fullmatch(r'(\d*)([SDWM])', s)
    if m:
        return ('' if m.group(1) in ('', '1') else m.group(1)) + {'S': 'с'}.get(m.group(2), m.group(2))
    return s or '?'


def price(v, inst: str) -> str:
    return ('%.0f' if TICK.get(inst, 0.25) >= 1 else '%.2f') % v


def kyiv_time(t) -> str:
    if t is None:
        return 'раньше свечей, загруженных на графике'
    if KYIV is None:
        return datetime.fromtimestamp(t, timezone.utc).strftime('%d.%m %H:%M') + ' UTC'
    return datetime.fromtimestamp(t, KYIV).strftime('%d.%m %H:%M') + ' Киев'


INK = {'yellow': 'жёлтый', 'white': 'белый'}


def count(zones: list[dict]) -> str:
    return 'жёлтых %d, белых %d' % tuple(sum(z['ink'] == k for z in zones) for k in INK)


def describe(z: dict, inst: str) -> str:
    """One strong zone in his words: colour, price range, digits (the zone's timeframe), the charts it is on, its first
    candle."""
    return '%s · %s–%s · цифры «%s» · на графиках TV: %s · первая свеча: %s' % (
        INK[z['ink']], price(z['hi'], inst), price(z['lo'], inst), text_of(z) or 'нет',
        ', '.join(tf_name(t) for t in sorted(z['tf'], key=minutes)), kyiv_time(z.get('t1')))


def listing(panes: list[dict]) -> list[str]:
    """What was read and which strong RIZ it holds, per instrument NQ / ES / YM: the lines tools/list-riz.cmd prints."""
    zones, lines = strong_zones(panes), []
    for inst in TICK:
        mine = [p for p in panes if p.get('instrument') == inst]
        Z = sorted(zones.get(inst, []), key=lambda z: -z['hi'])
        lines.append('%s · ризов: %s' % (inst, count(Z)) if mine else '%s · на TradingView нет панели %s со скриптом RIZ' % (inst, inst))
        for p in mine:
            lines.append('    прочитано: %s %s · %s · боксов %d, из них %s%s' % (
                p.get('feed'), tf_name(p.get('interval')), p.get('study'), len(p.get('boxes') or []), count(study_zones(p)),
                '' if p.get('continuous') or not any(_has_riz(q) for q in mine) else ' (контракт, не считается: есть 1!)'))
        for i, z in enumerate(Z, 1):
            lines.append('  %d) %s' % (i, describe(z, inst)))
    return lines


# ---------- reading ----------
def _read() -> dict:
    r = subprocess.run(['node', str(ROOT / 'tv_riz.mjs')], capture_output=True, text=True, timeout=20, encoding='utf-8',
                       creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    return json.loads(r.stdout.strip().splitlines()[-1])


def held(new: list[dict], missed: list[str], old: list[dict], now: float) -> list[dict]:
    """The operator wants them to stay on the screen all the time («постоянно … висело»). When he changes the timeframe of
    a chart its RIZ is empty for some seconds, and a busy window can miss one read: such a chart keeps what it showed at
    the last read, for HOLD seconds at most. `seen` = when a pane was really read."""
    at = lambda p: (p.get('target'), p.get('pane'), p.get('study'), p.get('instrument'))  # noqa: E731
    was = {at(p): p for p in old if now - p['seen'] <= HOLD}
    out = [was.get(at(p)) if not p.get('ready', True) and not p.get('boxes') and at(p) in was else dict(p, seen=now) for p in new]
    return out + [p for p in was.values() if p.get('target') in missed]


def _refresh() -> None:
    with _busy:                            # one reader at a time; the others wait and use what it has read
        with _lock:
            old = dict(_state)
        if old['read_at'] is not None and time.time() - old['read_at'] <= FRESH:
            return
        try:
            data = _read()
            now = time.time()
            if not data.get('success'):
                raise RuntimeError(data.get('error') or 'TradingView не ответил')
            new = dict(ok=True, read_at=now, good_at=now, error=None, panes=held(data.get('panes') or [], data.get('missed') or [], old['panes'], now))
        except Exception as exc:          # TradingView closed, node missing: say so; the zones stay until STALE
            new = dict(old, ok=False, read_at=time.time(), error=str(exc))
        with _lock:
            _state.update(new)


def start_minute(t1: float | None, day: str, prev: str | None = None) -> float | None:
    """A zone's first candle on the time axis of 23.5: minutes from 00:00 New York of its trading day `day`. The page puts
    the candles of the previous trading day right before it, one day back, and leaves out the closed days between them
    (lab/scene21.py::day_view), so after a weekend or a holiday an earlier start is counted from that day, `prev`."""
    if t1 is None:
        return None
    since = lambda d: (t1 - datetime.strptime(d, '%Y-%m-%d').replace(tzinfo=NY).timestamp()) / 60.0  # noqa: E731
    m = since(day)
    return m if m >= -360 or not prev else since(prev) - 1440


def state(inst: str | None, day: str | None = None, prev: str | None = None, now: float | None = None) -> dict:
    """The strong RIZ of one instrument as TradingView shows them now. Reads TradingView again when the last read is older
    than FRESH (only while 23.5 asks: nothing is read when no page is open) and waits for it WAIT seconds at most. With
    `day` and `prev` (the page's trading day and the one before it, YYYY-MM-DD) each zone also has m1 = start_minute."""
    now = time.time() if now is None else now
    if _state['read_at'] is None or now - _state['read_at'] > FRESH:
        t = threading.Thread(target=_refresh, name='riz235', daemon=True)
        t.start()
        t.join(WAIT)
    with _lock:
        snap = dict(_state)
    fresh = snap['good_at'] is not None and now - snap['good_at'] <= STALE
    zones = strong_zones(snap['panes']).get(inst or '', []) if fresh else []
    is_day = lambda d: bool(d and re.fullmatch(r'\d{4}-\d\d-\d\d', d))  # noqa: E731
    if is_day(day):
        for z in zones:
            z['m1'] = start_minute(z['t1'], day, prev if is_day(prev) else None)
    studies = sorted({p['study'] for p in snap['panes'] if p.get('instrument') == inst})
    return dict(ok=snap['ok'] and fresh, instrument=inst, read_at=snap['read_at'], error=snap['error'], studies=studies, zones=zones)
