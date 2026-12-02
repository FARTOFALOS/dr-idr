"""Script 90's 3-6-9 circles on the 23.5 server (operator 27.11.2026).

Operator 27.11: only the GREEN circle matters (when it appears; the rest he judges himself). Only after a minute whose
root of HH:MM is 3 / 6 / 9 (the only minutes a green sits on), 3 s after its close, tv_circles90.mjs reads, passively, the green circles the TradingView script «90» draws on the NQ / ES / YM
panes (1m or 5m). The page 23.5 draws the same green circles (GET /api/circles90); a NEW active green is said aloud: «Green circle N Q». A green that only moves to a new extreme of the same setup is not said again
(a green is said when the instrument had no active green on the previous read). The first read after start only primes.
Needs TradingView Desktop started with the CDP port (as for the live minute data).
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
_said = set()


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


def _wait_for_circle_minute():
    """Operator 27.11: read only when a circle can have appeared. A circle sits on a minute whose root is 3 / 6 / 9; a
    green appears during that minute, a red is confirmed one minute later (90's swing: 1 bar right). So TradingView is
    read 3 s after the close of a 3/6/9 minute and of the minute after it; the other minutes are skipped."""
    while True:
        now = pd.Timestamp.now(tz='America/New_York')
        nxt = now.floor('min') + pd.Timedelta(minutes=1, seconds=3)
        time.sleep(max(0.5, (nxt - now).total_seconds()))
        closed = nxt.floor('min') - pd.Timedelta(minutes=1)
        if _root(closed) in (3, 6, 9):
            return


def _loop():
    primed = False
    prev_green = {}
    while True:
        if primed: _wait_for_circle_minute()
        try:
            data = _read()
            circles = [c for c in data.get('circles', []) if c['color'] == 'green']
            with _lock:
                _state.update(ok=bool(data.get('success')), circles=circles, read_at=time.time(), error=data.get('error'))
            green_now = {}
            for c in circles:
                if c['active'] and c['color'] == 'green':
                    green_now[c['instrument']] = True
            news = []
            for c in circles:
                if not c['active']: continue
                key = (c['instrument'], c['color'], c['price'], c['time'])
                if key in _said: continue
                _said.add(key)
                if not primed: continue
                if c['color'] == 'green' and prev_green.get(c['instrument']): continue   # the same setup's green moved
                news.append(c)
            prev_green = green_now
            primed = True
            for c in news:
                _say('Green circle ' + ' '.join(c['instrument']))
        except Exception as exc:
            with _lock:
                _state.update(ok=False, error=str(exc), read_at=time.time())
            primed = True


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
