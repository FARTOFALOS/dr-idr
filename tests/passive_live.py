"""A source failure must preserve cache bytes/timestamp; concurrent readers see complete JSON."""
import json
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lab'))
import live
import dr_voice
import hh1
import hh1_tv
import knots235
import pandas as pd

m1=[[t,1,2,0,1] for t in range(0,600,60)]
assert len(live.aggregate_m1(m1,600))==2
assert [b[0] for b in live.aggregate_m1(m1[1:],600)]==[300]
assert [b[0] for b in live.aggregate_m1([b for b in m1 if b[0]!=120],600)]==[0,300]  # a minute without trades (YM at night) keeps its M5 (operator 04.12)
assert len(live.aggregate_m1(m1[:7],370))==2  # forming M5 is kept only from its true start
print('PASS: M1 fallback: a group cut by the read window is not published, a minute without trades keeps its M5')

with tempfile.TemporaryDirectory() as folder:
    dest=Path(folder)
    old={'fetched_at':'2020-01-01T00:00:00Z','bars':[[1,1,1,1,1]]}
    cache=dest/'nq.json';cache.write_text(json.dumps(old),encoding='utf-8');before=cache.read_bytes()
    with patch.object(live,'LIVE',dest), patch.object(live,'_tv',return_value=SimpleNamespace(stdout='{"success":false,"error":"missing pane"}',stderr='')):
        try: live.fetch('NQ')
        except RuntimeError: pass
        else: raise AssertionError('missing source accepted')
    assert cache.read_bytes()==before
    now = pd.Timestamp('2026-12-02T16:00:03Z').timestamp()
    end = int(now // 300) * 300
    good={'success':True,'interval':'5','feed':'CME_MINI:NQ1!','switched':False,'bars':[[end-(299-i)*300,1,2,0,1] for i in range(300)]}
    stale = dict(good, bars=good['bars'][:-2])
    with patch.object(live,'LIVE',dest), patch.object(live.time,'time',return_value=now), \
         patch.object(live,'_tv',return_value=SimpleNamespace(stdout=json.dumps(stale),stderr='')):
        try: live.fetch('NQ')
        except RuntimeError: pass
        else: raise AssertionError('stale candles were re-stamped as fresh')
    assert cache.read_bytes()==before
    with patch.object(live,'LIVE',dest), patch.object(hh1,'LIVE',dest), patch.object(live.time,'time',return_value=now), \
         patch.object(live,'_tv',return_value=SimpleNamespace(stdout=json.dumps(good),stderr='')):
        value=live.fetch('NQ')     # audit 13.12: hh1.feed writes nq_hh1.json into the temporary folder, not lab/.runtime
    assert json.loads(cache.read_text())==value and not value['switched']
    assert not (dest/'nq.tmp').exists()
print('PASS: failed source preserves prior cache, successful M5 refresh publishes complete JSON')

# One broken source must not block the other two or make their timestamps stale.
class StopAfterRecovery:
    def __init__(self, path):
        self.path=path
        self.samples=[]
    def is_set(self): return len(self.samples)>=2
    def clear(self): self.samples.clear()
    def wait(self, seconds):
        assert 0.2 <= seconds <= 5.6   # operator 08.12: a read 0.6 s after each 5-second mark (lab/live.py run); was 1..63
        self.samples.append(json.loads(self.path.read_text(encoding='utf-8')))
# audit 13.12: the minute work (knots235.observe -> lab/.runtime/levels-23-5.sqlite3, hh1_tv.update -> TradingView) runs
# on its own executor thread, possibly after the patches below are lifted: stubbed for the rest of this process
knots235.observe = lambda *a, **k: None
hh1_tv.update = lambda *a, **k: None
calls=[]
def source(inst):
    calls.append(inst)
    if inst=='ES' and calls.count(inst)==1: raise RuntimeError('source missing')
    return {'fetched_at':'2026-11-06T16:00:03Z'}
with tempfile.TemporaryDirectory() as folder:
    stop=StopAfterRecovery(Path(folder)/'refresh_status.json')
    with patch.object(live,'LIVE',Path(folder)), patch.object(live,'_minute_thread',None), \
         patch.object(live,'_minute_stop',stop), \
         patch.object(live,'fetch',side_effect=source), patch.object(dr_voice,'start'), patch.object(dr_voice,'observe'):
        live.start_minute_refresh()
        live._minute_thread.join(timeout=5)
        assert not live._minute_thread.is_alive()
        status,recovered=stop.samples
        assert sorted(calls)==['ES','ES','NQ','NQ','YM','YM']
        assert status['NQ']['ok'] and status['YM']['ok'] and not status['ES']['ok']
        assert 'fetched_at' not in status['ES']
        assert all(result['ok'] for result in recovered.values())
print('PASS: minute worker isolates a failing feed and resumes it on the next poll')
