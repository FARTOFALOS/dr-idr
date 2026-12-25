"""The 1HH push to TradingView (lab/hh1_tv.py::update / _work, operator 08.12.2026), hermetic:
the bridge switch, the 1HH lines, the node call and the log are replaced; nothing is started, nothing reaches TradingView,
lab/.runtime is not touched.

Asserts the module docstring: nothing while the bridge is off; a change of the set (or of its right end) is pushed
once; the same set is not pushed again; an empty set after a non-empty one removes the lines; a failed push is retried;
an error never raises; after a failed push an empty set is still pushed, so the lines of the last successful push do
not stay on TradingView (audit 13.12.2026: that last check failed before lab/hh1_tv.py marked a failed push as None).

Run: python -B tests/hh1_tv_push.py
"""
import json
import os
import queue
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'lab'))
import hh1_tv  # noqa: E402

bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail else ''))


class Drained(Exception):
    pass


class Q:
    def __init__(self): self.q = queue.Queue()
    def put(self, x): self.q.put(x)
    def get(self):
        try: return self.q.get_nowait()
        except queue.Empty: raise Drained


state = dict(cfg=dict(enabled=False, layout_ids=['L1'], node='node'), lines=[], status=['ok'], calls=[], log=[])


def fake_run(args, input=None, **kw):
    state['calls'].append(json.loads(input)['lines'])
    st = state['status'].pop(0) if len(state['status']) > 1 else state['status'][0]
    if st == 'timeout': raise hh1_tv.subprocess.TimeoutExpired(args, 60)
    return SimpleNamespace(returncode=0, stdout=json.dumps(dict(status=st)), stderr='')


def tv_lines(inst, now=None):
    if state['lines'] == 'boom': raise RuntimeError('boom')
    return state['lines']


def step(lines, status='ok'):
    """One minute: the set of lines; returns the sets pushed to TradingView in that minute."""
    state['lines'], state['status'], state['calls'] = lines, [status], []
    hh1_tv.update('NQ')
    try: hh1_tv._work()
    except Drained: pass
    return state['calls']


line = lambda lvl, end: dict(text='1HH 1H', level=lvl, start=100, end=end, side=-1, tf='1H')
with patch.object(hh1_tv.tv_bridge, '_cfg', lambda: dict(state['cfg'])), \
     patch.object(hh1_tv.tv_bridge, '_log', lambda msg: state['log'].append(msg)), \
     patch.object(hh1_tv.hh1, 'tv_lines', tv_lines), patch.object(hh1_tv.subprocess, 'run', fake_run), \
     patch.object(hh1_tv, '_queue', Q()), patch.object(hh1_tv, '_ensure_worker', lambda: None), \
     patch.dict(hh1_tv._sent, clear=True), patch.dict(hh1_tv.last, clear=True):
    check('bridge off: nothing pushed', step([line(97.5, 200)]) == [])
    state['cfg']['enabled'] = True
    check('a new set is pushed once', step([line(97.5, 200)]) == [[line(97.5, 200)]])
    check('the same set is not pushed again', step([line(97.5, 200)]) == [])
    check('its right end moved: pushed', step([line(97.5, 260)]) == [[line(97.5, 260)]])
    check('an empty set after a non-empty one removes the lines', step([]) == [[]])
    check('empty again: nothing', step([]) == [])
    check('an error in the lines is logged, never raised', step('boom') == [] and any('boom' in m for m in state['log']))
    check('a set pushed ok', step([line(99.0, 300)]) == [[line(99.0, 300)]])
    check('a failed push is retried next minute', step([line(98.0, 300)], status='error') == [[line(98.0, 300)]]
          and step([line(98.0, 300)], status='error') == [[line(98.0, 300)]])
    # TradingView still shows 99.0 (the last push that succeeded); the empty set must remove it
    check('after a failed push an empty set still removes the lines', step([]) == [[]])
    step([line(97.0, 300)])
    check('the same after a push that hung', step([line(96.0, 300)], status='timeout') == [[line(96.0, 300)]] and step([]) == [[]])

for x in bad: print(x)
print(f'hh1_tv_push: ALL GOOD · {ok} checks' if not bad else f'hh1_tv_push: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
