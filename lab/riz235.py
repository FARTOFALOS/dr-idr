"""The yellow RIZ of TradingView on screen 23.5 (operator 18.12.2026).

Operator 18.12: «когда на TradingView есть валидные жёлтые боксы с жёлтыми цифрами, это означает, что там 3х или 4х,
либо больше … мощные ризы … самые важные валидные ризы. И чтобы они отрисовывались … тянулись в бесконечность …
показывались цифры, и также на 23.5. Я хочу имплементировать именно вот эти только ризы, только жёлтые … неважно, это
8 минут, 26 минут, 46 минут, чтобы оно в точности дублировалось на 23.5 и постоянно там в активном дне висело … те,
какие я вижу на TradingView».

So 23.5 does not compute RIZ: it copies what the RIZ scripts have drawn on his TradingView. lab/tv_riz.mjs only READS
the primitives of every visible study named «RIZ…» on the NQ / ES / YM panes; here (pure functions, tests/riz235.py)
the yellow ones are picked and merged:

- a ZONE is a box of a RIZ study whose border or fill is yellow and visible (a fully transparent box is a text holder);
- its DIGITS are the text RIZ writes in yellow (a text box or a label) whose middle lies in the zone's price range;
- the same zone seen on several panes (1m, 5m, another window) is one zone: same instrument, same top and bottom
  within half a tick; its start is the earliest seen; its digits are the union of what the panes write (RIZ never writes
  a pane's own timeframe in its box, so each pane misses one: «5/15» on 1m and «1/15» on 5m are one zone «1/5/15»);
- continuous panes (NQ1!, MNQ1!) are preferred: a contract pane (NQZ2026) counts only when no continuous pane of that
  instrument has a RIZ study (its prices can differ from the 1! that 23.5 draws).

«Valid» is TradingView's: RIZ removes a broken zone or turns it grey; what is no longer yellow there is no longer on
23.5 at the next read. Nothing is counted or stored: the zones live in memory only (market data never enters the
repository or lab/.runtime).

A colour TradingView keeps as a number is read as in lab/tv_circles90.mjs (alpha in the top byte, red in the low byte)
and, if that reading is not yellow, in the other byte order; the field names of the primitives were not seen on a live
chart when this was written (cloud session, 18.12): `node lab/tv_riz.mjs --dump` prints them.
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
STALE = 120.0         # s: zones older than this are not shown (TradingView closed, or the reader failed)
GEOM = {'x', 'y', 'x1', 'x2', 'y1', 'y2', 'id', '_t', '_t1', '_t2'}
_lock = threading.Lock()
_busy = threading.Lock()
_state: dict = dict(ok=False, read_at=None, error='ещё не читали', panes=[])


# ---------- colours ----------
def _rgba_of_int(n: int, low_red: bool):
    n &= 0xFFFFFFFF
    a = (n >> 24) & 255 if n > 0xFFFFFF else 255
    if low_red:
        r, g, b = n & 255, (n >> 8) & 255, (n >> 16) & 255
    else:
        r, g, b = (n >> 16) & 255, (n >> 8) & 255, n & 255
    return r, g, b, a / 255


def _rgba_of_str(s: str):
    s = s.strip()
    m = re.fullmatch(r'#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?', s)
    if m:
        h = m.group(1)
        return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(m.group(2), 16) / 255 if m.group(2) else 1.0
    m = re.fullmatch(r'rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)', s)
    if m:
        return int(float(m.group(1))), int(float(m.group(2))), int(float(m.group(3))), float(m.group(4)) if m.group(4) else 1.0
    return None


def is_yellow(r: int, g: int, b: int) -> bool:
    """Yellow to the eye: hue 38–68°, saturated, bright (#FFEB3B, #FFD600, #F5C518, #FFFF00 yes; white, orange #FF9800,
    green, grey no)."""
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 38 / 360 <= h <= 68 / 360 and s >= 0.45 and v >= 0.55


def colour(v):
    """(r, g, b, alpha, yellow) of a primitive's colour field, or None when it is not a colour."""
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)) and float(v).is_integer():
        a = _rgba_of_int(int(v), True)
        if is_yellow(*a[:3]):
            return a + (True,)
        b = _rgba_of_int(int(v), False)
        if is_yellow(*b[:3]):
            return b + (True,)
        return a + (False,)
    if isinstance(v, str):
        c = _rgba_of_str(v)
        return c + (is_yellow(*c[:3]),) if c else None
    return None


def css(c) -> str | None:
    return None if c is None else 'rgba(%d,%d,%d,%.3f)' % (c[0], c[1], c[2], c[3])


def _role(key: str) -> str | None:
    """Which colour a field holds, by its name: text, background or line/border."""
    k = key.lower()
    if k in GEOM or 'c' not in k:
        return None
    if k.startswith('t'):
        return 'text'
    if k.startswith('bg') or (k.startswith('b') and not k.startswith(('br', 'bd', 'bo'))):
        return 'fill'
    return 'line'


def colours(p: dict) -> dict:
    out: dict = {}
    for k, v in p.items():
        role = _role(k)
        if role is None:
            continue
        c = colour(v)
        if c is None:
            continue
        # the most visible yellow of a role wins; otherwise the first colour seen
        if role not in out or (c[4] and (not out[role][4] or c[3] > out[role][3])):
            out[role] = c
    return out


def _vis_yellow(c) -> bool:
    return bool(c and c[4] and c[3] >= 0.1)


# ---------- zones ----------
def _text(p: dict) -> str:
    t = p.get('t', p.get('text'))
    return t.strip() if isinstance(t, str) else ''


TF_RANK = re.compile(r'^(\d*)([mhHчдДDWНMМ]?)$')


def _tf_key(tok: str):
    m = TF_RANK.match(tok)
    if not m or not (m.group(1) or m.group(2)):
        return None
    n, u = int(m.group(1) or 1), m.group(2)
    return n * {'': 1, 'm': 1, 'h': 60, 'H': 60, 'ч': 60, 'D': 1440, 'д': 1440, 'Д': 1440, 'W': 10080, 'Н': 10080, 'M': 43200, 'М': 43200}.get(u, 1)


def merge_digits(texts: list[str]) -> str:
    """The union of RIZ's digits («5/15» + «1/15» → «1/5/15»), in RIZ's own way: «/» without spaces, timeframes in
    order, then what is not a timeframe («3X») as written, once."""
    toks: list[str] = []
    for t in texts:
        for x in t.replace(' ', '').split('/'):
            if x and x not in toks:
                toks.append(x)
    tfs = sorted((x for x in toks if _tf_key(x) is not None), key=_tf_key)
    return '/'.join(tfs + [x for x in toks if _tf_key(x) is None])


def yellow_zones(panes: list[dict]) -> dict[str, list[dict]]:
    """Pure: the panes read by tv_riz.mjs → {instrument: [zone]}; zone = {hi, lo, t1 (epoch s or None), text, line,
    fill, textc (css colours as TradingView draws them), tf (the pane timeframes it was seen on)}."""
    cont = {p['instrument'] for p in panes if p.get('continuous') and (p.get('boxes') or p.get('labels'))}
    out: dict[str, list[dict]] = {}
    for p in panes:
        inst = p.get('instrument')
        if inst not in TICK or (inst in cont and not p.get('continuous')):
            continue
        tol = TICK[inst] / 2
        zones, texts = [], []
        for b in p.get('boxes') or []:
            y1, y2 = b.get('y1'), b.get('y2')
            if not (isinstance(y1, (int, float)) and isinstance(y2, (int, float))):
                continue
            cs = colours(b)
            hi, lo = max(y1, y2), min(y1, y2)
            if hi - lo > tol / 4 and (_vis_yellow(cs.get('line')) or _vis_yellow(cs.get('fill'))):
                zones.append(dict(hi=hi, lo=lo, t1=b.get('_t1'), line=css(cs.get('line')), fill=css(cs.get('fill')), texts=[], textc=None))
            if _text(b) and _vis_yellow(cs.get('text')):
                texts.append(((hi + lo) / 2, _text(b), css(cs.get('text'))))
        for lb in p.get('labels') or []:
            y = lb.get('y')
            if not isinstance(y, (int, float)) or not _text(lb):
                continue
            cs = colours(lb)
            c = cs.get('text') if _vis_yellow(cs.get('text')) else cs.get('line') if _vis_yellow(cs.get('line')) else None
            if c:
                texts.append((y, _text(lb), css(c)))
        for y, t, c in texts:
            near = [z for z in zones if z['lo'] - tol <= y <= z['hi'] + tol]
            if near:
                z = min(near, key=lambda z: abs((z['hi'] + z['lo']) / 2 - y))
                z['texts'].append(t)
                z['textc'] = z['textc'] or c
        L = out.setdefault(inst, [])
        for z in zones:
            same = next((q for q in L if abs(q['hi'] - z['hi']) <= tol and abs(q['lo'] - z['lo']) <= tol), None)
            if same is None:
                L.append(dict(z, tf=[str(p.get('interval'))]))
                continue
            if z['t1'] is not None and (same['t1'] is None or z['t1'] < same['t1']):
                same['t1'] = z['t1']
            same['texts'] += z['texts']
            same['textc'] = same['textc'] or z['textc']
            same['fill'] = same['fill'] or z['fill']
            same['line'] = same['line'] or z['line']
            if str(p.get('interval')) not in same['tf']:
                same['tf'].append(str(p.get('interval')))
    for inst, L in out.items():
        for z in L:
            z['text'] = merge_digits(z.pop('texts'))
        L.sort(key=lambda z: -z['hi'])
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
_TF_WORD = {'S': 'с', 'D': 'D', 'W': 'W', 'M': 'M'}


def tf_name(interval) -> str:
    """TradingView's interval as he reads it: '5' → '5м', '60' → '1ч', '240' → '4ч', 'D' → 'D', '1D' → 'D'."""
    s = str(interval or '').strip()
    if s.isdigit():
        n = int(s)
        return '%dч' % (n // 60) if n >= 60 and n % 60 == 0 else '%dм' % n
    m = re.fullmatch(r'(\d*)([SDWM])', s)
    if m:
        return ('' if m.group(1) in ('', '1') else m.group(1)) + _TF_WORD[m.group(2)]
    return s or '?'


def digit_tfs(text: str) -> list[str]:
    """The timeframes written in RIZ's digits («5/15/4X» → ['5', '15']); what is not a timeframe («4X») is left out."""
    return [x for x in (text or '').replace(' ', '').split('/') if x and _tf_key(x) is not None]


def price(v, inst: str) -> str:
    return ('%.0f' if TICK.get(inst, 0.25) >= 1 else '%.2f') % v


def kyiv_time(t) -> str:
    if t is None:
        return 'время первой свечи TradingView не отдал'
    if KYIV is None:
        return datetime.fromtimestamp(t, timezone.utc).strftime('%d.%m %H:%M') + ' UTC'
    return datetime.fromtimestamp(t, KYIV).strftime('%d.%m %H:%M') + ' Киев'


def describe(z: dict, inst: str) -> str:
    """One yellow zone in his words: price range, digits, timeframes, the time of its first candle in Kyiv time."""
    tfs = digit_tfs(z.get('text', ''))
    return '%s–%s · цифры «%s» · ТФ в цифрах: %s · на графиках TV: %s · первая свеча: %s' % (
        price(z['hi'], inst), price(z['lo'], inst), z.get('text') or 'нет',
        '/'.join(tfs) or 'нет', ', '.join(tf_name(t) for t in sorted(z.get('tf') or [], key=lambda t: _tf_key(str(t)) or 0)) or '?',
        kyiv_time(z.get('t1')))


def listing(panes: list[dict]) -> list[str]:
    """What was read and which yellow RIZ it holds, per instrument NQ / ES / YM: the lines tools/list-riz.cmd prints."""
    zones = yellow_zones(panes)
    cont = {p['instrument'] for p in panes if p.get('continuous') and (p.get('boxes') or p.get('labels'))}
    lines = []
    for inst in ('NQ', 'ES', 'YM'):
        mine = [p for p in panes if p.get('instrument') == inst]
        Z = zones.get(inst, [])
        lines.append('%s · жёлтых ризов: %d' % (inst, len(Z)) if mine else '%s · на TradingView нет панели %s со скриптом RIZ' % (inst, inst))
        for p in mine:
            yb = sum(1 for b in p.get('boxes') or [] if _vis_yellow(colours(b).get('line')) or _vis_yellow(colours(b).get('fill')))
            lines.append('    прочитано: %s %s · %s · боксов %d, подписей %d, из них жёлтых боксов %d%s' % (
                p.get('feed'), tf_name(p.get('interval')), p.get('study'), len(p.get('boxes') or []), len(p.get('labels') or []), yb,
                '' if p.get('continuous') or inst not in cont else ' (контракт, не считается: есть 1!)'))
        for i, z in enumerate(Z, 1):
            lines.append('  %d) %s' % (i, describe(z, inst)))
    return lines


# ---------- reading ----------
def _read() -> dict:
    r = subprocess.run(['node', str(ROOT / 'tv_riz.mjs')], capture_output=True, text=True, timeout=60, encoding='utf-8',
                       creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    return json.loads(r.stdout.strip().splitlines()[-1])


def _refresh() -> None:
    if not _busy.acquire(blocking=False):
        return
    try:
        try:
            data = _read()
            new = dict(ok=bool(data.get('success')), read_at=time.time(), error=data.get('error'), panes=data.get('panes') or [])
        except Exception as exc:          # TradingView closed, node missing, a broken line: say so, keep nothing stale
            new = dict(ok=False, read_at=time.time(), error=str(exc), panes=[])
        with _lock:
            _state.clear(); _state.update(new)
    finally:
        _busy.release()


def state(inst: str | None, day: str | None = None, now: float | None = None) -> dict:
    """The yellow RIZ of one instrument as TradingView shows them now. Asks TradingView again in the background when the
    last read is older than FRESH (only while 23.5 asks: nothing is read when no page is open). With `day` (the page's
    trading day, YYYY-MM-DD) each zone also has m1 = its start in minutes from 00:00 New York of that day."""
    now = time.time() if now is None else now
    with _lock:
        snap = dict(_state)
    if snap.get('read_at') is None or now - snap['read_at'] > FRESH:
        threading.Thread(target=_refresh, name='riz235', daemon=True).start()
    fresh = snap.get('read_at') is not None and now - snap['read_at'] <= STALE
    zones = yellow_zones(snap.get('panes') or []).get(inst or '', []) if fresh else []
    if day and re.fullmatch(r'\d{4}-\d\d-\d\d', day):
        base = datetime.strptime(day, '%Y-%m-%d').replace(tzinfo=NY).timestamp()
        for z in zones:
            z['m1'] = None if z['t1'] is None else (z['t1'] - base) / 60.0
    studies = sorted({p['study'] for p in snap.get('panes') or [] if p.get('instrument') == inst})
    return dict(ok=bool(snap.get('ok')) and fresh, instrument=inst, read_at=snap.get('read_at'), error=snap.get('error'),
                studies=studies, zones=zones)
