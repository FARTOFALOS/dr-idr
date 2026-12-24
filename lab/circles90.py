"""Script 90's 3-6-9 circles on the 23.5 server (operator 27.11.2026).

Operator 27.11: only the GREEN circle matters (when it appears; the rest he judges himself). tv_circles90.mjs reads,
passively, the green circles the TradingView script «90» draws on the NQ / ES / YM panes (1m or 5m). The page 23.5 draws
the same green circles (GET /api/circles90); a NEW active green is said aloud: «Green circle N Q».

When it reads (17.12.2026, operator: «должен говорить всегда на закрытие этой же минуты, на которой он создаётся»):
3 s after the close of every minute where a green can have become visible —
  * a minute whose root of HH:MM is 3 / 6 / 9: the only minutes a green sits on (on a 1m pane it appears during it);
  * the last minute of a 5-min candle (:04, :09, …): on a 5m pane (YM has only an M5 pane of «90» on BASE) the green
    can become visible at the 5-min close; before 17.12 that pane was read only at the next 3/6/9 minute, up to
    3 min later.
If a pane of «90» was still recalculating (TradingView `isCompleted()` false), it is read again 2 s later (up to 4
times) instead of waiting for the next scheduled read.

Which green is new (17.12.2026): per pane, a green is the same setup moved to a new extreme when a green of that pane
present on the previous read disappeared; otherwise it is new and said. Before 17.12 any active green of the instrument
on the previous read (an older locked setup, or the copy of the same green on the other NQ pane) silenced a new green
for good. The same green on two panes of one instrument (NQ M1 and NQ M5: same price, its minute inside that 5-min
candle) is said once. The first read after start only primes. Needs TradingView Desktop started with the CDP port.

1m against 5m (17.12.2026, operator: «путаница между минуткой и 5-минуткой»): on a 5m pane «90» decides the
reversal sync on the close of the 5-min candle (the last minute's close of all three) and recomputes the candle on
every tick until it closes, so a green there can show mid-candle and vanish, and can stand where the 1m pane already
locked or invalidated the setup. So the voice takes a 5m pane only for an instrument with no 1m pane of «90» (YM and ES
on BASE), and only from the read after a 5-min close, when that candle is final; NQ is said from its 1m pane alone.
The page still draws every pane's greens.
"""
import json
import subprocess
import threading
import time
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent
_lock = threading.Lock()
_state = dict(ok=False, circles=[], read_at=None, error='not started')
_thread = None

RETRY_S = 2.0
RETRIES = 4


def _read():
    r = subprocess.run(['node', str(ROOT / 'tv_circles90.mjs')], capture_output=True, text=True, timeout=60,
                       encoding='utf-8', creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    return json.loads(r.stdout.strip().splitlines()[-1])


def _say(text):
    ps = ("Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; "
          "$v=@($s.GetInstalledVoices()|?{$_.Enabled -and $_.VoiceInfo.Gender -eq 'Female' -and $_.VoiceInfo.Culture.Name -eq 'en-US'}); "
          "if($v.Count){$s.SelectVoice($v[0].VoiceInfo.Name)}; $s.Rate=3; $s.Volume=100; $s.Speak('" + text.replace("'", "") + "')")
    subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', ps], capture_output=True, timeout=30,
                   creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))


def _root(ts):
    """Script 90's gemDigitRoot: the digits of HH:MM (New York) summed down to one digit."""
    s = sum(int(d) for d in ts.strftime('%H%M'))
    return 0 if s == 0 else 1 + (s - 1) % 9


def should_read(closed):
    """True when, after the close of minute `closed` (its open time, New York), a green can have become visible:
    a 3/6/9 minute (1m pane) or the last minute of a 5-min candle (5m pane)."""
    return _root(closed) in (3, 6, 9) or closed.minute % 5 == 4


def m5_final(closed):
    """True when minute `closed` ends a 5-min candle: a 5m pane read after it shows that candle final."""
    return closed.minute % 5 == 4


def _wait_for_read_minute():
    """Sleeps until 3 s after the next minute worth reading; returns that minute (its open time, New York)."""
    while True:
        now = pd.Timestamp.now(tz='America/New_York')
        nxt = now.floor('min') + pd.Timedelta(minutes=1, seconds=3)
        time.sleep(max(0.5, (nxt - now).total_seconds()))
        closed = nxt.floor('min') - pd.Timedelta(minutes=1)
        if should_read(closed):
            return closed


def _pane_id(c):
    return (c.get('target'), c.get('pane'))


class Speaker:
    """Decides which green circles are new. Pure: takes reads, returns instruments to say (testable without
    TradingView)."""

    def __init__(self):
        self.primed = False
        self.said = set()        # (instrument, price, time, pane) of every active green already considered
        self.said_bucket = set() # (instrument, price, 5-min bucket): the same green on another pane of the instrument
        self.prev = {}           # pane -> set of active green keys on the last read where that pane was complete

    def feed(self, circles, skipped=(), panes=(), m5_final=True):
        """`panes`: every pane of «90» ({instrument, interval, target, pane}); `m5_final`: this read follows a 5-min
        close. A 5m pane speaks only for an instrument with no 1m pane, and only when `m5_final`; on any other read
        it is left out as if skipped, so its state is judged at the candle's close."""
        has1m = {p['instrument'] for p in panes if str(p.get('interval')) == '1'}
        has1m |= {c['instrument'] for c in circles if str(c.get('interval', '1')) == '1'}
        skipped = list(skipped)

        def voiced(c):
            if str(c.get('interval', '1')) != '5':
                return True
            return c['instrument'] not in has1m and m5_final

        for c in circles:
            if not voiced(c):
                skipped.append(_pane_id(c))
        for p in panes:
            if str(p.get('interval')) == '5' and not voiced(p):
                skipped.append(_pane_id(p))
        greens = [c for c in circles if c.get('active') and c.get('color') == 'green' and voiced(c)]
        cur = {}
        for c in greens:
            cur.setdefault(_pane_id(c), set()).add((round(float(c['price']), 6), int(c['time'])))
        skipped = {tuple(p) for p in skipped}
        news = []
        for c in greens:
            pid = _pane_id(c)
            pk = (round(float(c['price']), 6), int(c['time']))
            key = (c['instrument'], pk, pid)
            bucket = (c['instrument'], pk[0], pk[1] - pk[1] % 300)
            if key in self.said:
                continue
            self.said.add(key)
            dup = bucket in self.said_bucket
            self.said_bucket.add(bucket)
            if not self.primed or dup:
                continue
            gone = self.prev.get(pid, set()) - cur.get(pid, set())
            if gone:                      # a green of this pane disappeared: the same setup moved to a new extreme
                continue
            if c['instrument'] not in news:
                news.append(c['instrument'])
        for pid in set(self.prev) | set(cur):
            if pid not in skipped:
                self.prev[pid] = cur.get(pid, set())
        self.primed = True
        return news


def _one_per_place(circles):
    """For the page: the same circle shown in two TradingView windows is drawn once (as before 17.12)."""
    seen, out = set(), []
    for c in circles:
        k = (c['instrument'], c['color'], c['active'], c['price'], c['time'], c.get('interval'))
        if k not in seen:
            seen.add(k); out.append(c)
    return out


def _loop():
    sp = Speaker()
    while True:
        final = m5_final(_wait_for_read_minute()) if sp.primed else True
        try:
            data = _read()
            for _ in range(RETRIES):
                if not data.get('skipped'): break
                time.sleep(RETRY_S)
                data = _read()
            circles = [c for c in data.get('circles', []) if c['color'] == 'green']
            with _lock:
                _state.update(ok=bool(data.get('success')), circles=_one_per_place(circles), read_at=time.time(), error=data.get('error'),
                              skipped=data.get('skipped', []))
            for inst in sp.feed(circles, [(p.get('target'), p.get('pane')) for p in data.get('skipped', [])],
                                data.get('panes', []), final):
                _say('Green circle ' + ' '.join(inst))
        except Exception as exc:
            with _lock:
                _state.update(ok=False, error=str(exc), read_at=time.time())
            sp.primed = True


def start():
    global _thread
    if _thread and _thread.is_alive(): return
    _thread = threading.Thread(target=_loop, name='circles90', daemon=True)
    _thread.start()


def state(inst=None, day=None):
    """Circles of one instrument; with `day` (YYYY-MM-DD, the page's trading day) also `t` = minutes since that New York
    midnight, the page's own time coordinate."""
    with _lock:
        out = dict(_state, circles=[dict(c) for c in _state['circles'] if inst is None or c['instrument'] == inst])
    if day:
        base = pd.Timestamp(day).tz_localize('America/New_York')
        for c in out['circles']:
            c['t'] = (pd.Timestamp(c['time'], unit='s', tz='UTC') - base).total_seconds() / 60.0
    return out
