import sys
import queue
import tempfile
from pathlib import Path
from unittest.mock import patch
import pandas as pd
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'lab'))
import dr_voice as voice

day=pd.Timestamp('2026-11-06',tz='America/New_York')
def raw(now=645, missing=None, close=111, high=111, low=89, extra=()):
    rows=[[t,92,110,90,108] for t in range(570,630,5)]
    rows += [[630,108,120,99,110],[635,110,125,99,109],[640,109,high,low,close]]
    rows += list(extra)
    return dict(fetched_at=(day+pd.Timedelta(minutes=now)).isoformat(),
                bars=[[(day+pd.Timedelta(minutes=b[0])).timestamp(),*b[1:]] for b in rows if b[0]!=missing])

assert not any(e['kind']=='activation' for e in voice.session_events('NQ',raw(644.99)))  # a forming bar can warn, never confirm
events=voice.session_events('NQ',raw())
assert len(events)==1 and events[0]['session']=='RDR'
assert events[0]['closed_at']==(day+pd.Timedelta(minutes=645)).timestamp()
assert len(voice.session_events('YM',raw(close=89)))==1
assert voice.session_events('NQ',raw(missing=635))==[]  # cannot know the FIRST close through a gap
assert voice.session_events('NQ',raw(missing=625))==[]
assert voice.session_events('NQ',raw(now=964))==[]  # no late-session/replay narration

def sd_events(inst, sample):
    return [event for event in voice.session_events(inst, sample) if 'sd' in event]

# IDR = [92,108]. The first extension is 116/124 for longs and 84/76 for shorts.
assert [e['sd'] for e in sd_events('NQ',raw(649.99,extra=[[645,111,124,108,112]]))]==[0.5,1]
sample=raw(655,extra=[[645,111,116,108,112],[650,112,124,111,114]])
reaches=sd_events('NQ',sample)
assert [(e['sd'],e['closed_at']) for e in reaches]==[
    (0.5,(day+pd.Timedelta(minutes=650)).timestamp()),
    (1,(day+pd.Timedelta(minutes=655)).timestamp())]
assert [e['sd'] for e in sd_events('ES',raw(high=124))]==[0.5,1]
assert [e['sd'] for e in sd_events('YM',raw(close=89,low=76))]==[0.5,1]
assert sd_events('NQ',raw(655,extra=[[650,112,124,111,114]]))==[]  # gap after confirmation
assert sd_events('NQ',raw(650,extra=[[645,111,124,89,89]]))==[]  # no claim on the break candle
late_bars=[[t,111,112,108,111] for t in range(645,955,5)]+[[955,111,116,108,112]]
assert [e['sd'] for e in sd_events('NQ',raw(960.05,extra=late_bars))]==[0.5]

def ts(minute):
    return (day+pd.Timedelta(minutes=minute)).timestamp()

# The M5 snapshot has not reflected the last M1 yet. Detect a real touch of 0.5 from the minute high (0.7 SD is not said: 04.12).
minute_sample = raw(647.05,extra=[[645,111,116,109,111]])
minute_sample['minute_bars']=[[ts(645),111,116,109,116],[ts(646),116,120,115,118]]
for inst in ('NQ','ES','YM'):
    assert [(e['sd'],e['closed_at'],e['period']) for e in sd_events(inst,minute_sample)]==[(0.5,ts(646),60)]
assert [e['closed_at'] for e in voice.session_events('NQ',minute_sample) if e['kind']=='activation']==[ts(645)]
minute_sample['minute_bars'].pop(0)
assert [e['sd'] for e in sd_events('NQ',minute_sample)]==[0.5]  # unresolved M1 prefix, use the observed M5

event=events[0]; stamp=event['closed_at']
with tempfile.TemporaryDirectory() as folder:
    q=queue.Queue()
    with patch.object(voice,'RUNTIME',Path(folder)), patch.object(voice,'_queue',q), \
         patch.object(voice,'_started',stamp-60), patch.object(voice.time,'time',return_value=stamp+4):
        voice.observe('NQ',raw());voice.observe('NQ',raw())
        assert q.qsize()==1
        voice.observe('ES',raw());voice.observe('YM',raw())
        assert q.qsize()==3
    with patch.object(voice,'RUNTIME',Path(folder)), patch.object(voice,'_queue',q), patch.object(voice,'_started',stamp+1):
        voice.observe('NQ',raw())       # audit 13.12: RUNTIME patched here too, the journal stays in the temporary folder
        assert q.qsize()==3
    level_queue=queue.Queue()
    with patch.object(voice,'RUNTIME',Path(folder)), patch.object(voice,'_queue',level_queue), \
         patch.object(voice,'_started',stamp+1), patch.object(voice.time,'time',return_value=reaches[-1]['closed_at']+4):
        voice.observe('NQ',sample)
        voice.observe('NQ',sample)
        assert level_queue.qsize()==1  # 1 SD was reached on a full M5 after startup (0.7 SD is not said: 04.12)
        assert [level_queue.get_nowait()['sd'] for _ in range(1)]==[1]
    with patch.object(voice,'RUNTIME',Path(folder)), patch.object(voice,'_queue',level_queue), \
         patch.object(voice,'_started',stamp-301), patch.object(voice.time,'time',return_value=reaches[-1]['closed_at']+181):
        voice.observe('YM',sample)
        assert level_queue.empty()  # old observations cannot turn into fresh announcements
# The voice additions of 04.12 (dr_voice.more_events). Box 09:30-10:30: open 92, close 108 (green), IDR 92-108, DR 90-110.
def more(sample, levels=None):
    return {e['id'].split(':', 2)[2]: e for e in voice.more_events('NQ', sample, levels)}
# «boxsoon» is one phrase for YM, ES and NQ since 15.12 (490749a): its id names no instrument, so it is day:session:boxsoon
soon = more(raw(626))
assert list(soon) == ['boxsoon'] and soon['boxsoon']['closed_at'] == ts(625) and soon['boxsoon']['session'] == 'RDR'
assert soon['boxsoon']['raw'] and soon['boxsoon']['say'] == 'Five minutes to Regular D R box.'     # said as it is, no instrument before it
assert soon['boxsoon']['id'] == voice.more_events('ES', raw(626))[0]['id']      # the same id for ES: said once
box = more(raw(631))
assert box['RDR:box']['box'] == 'green' and box['RDR:box']['closed_at'] == ts(630) and 'boxsoon' not in box
# 10:30 M5 closes 110: beyond the IDR high, inside the DR -> early indication long at 10:35, said once
early = more(raw(660))
assert early['RDR:early']['side'] == 1 and early['RDR:early']['closed_at'] == ts(635)
# after the confirmation (10:45): DR edge 110, IDR edge 108, -0.7 = 108 - 0.7*16 = 96.8
back = more(raw(665, extra=[[645,111,112,109,110],[650,110,111,107,109],[655,109,110,96,100],[660,100,101,99,100]]))
assert [(k, back[k]['closed_at']) for k in ('RDR:back:dr', 'RDR:back:idr', 'RDR:retire')] == [
    ('RDR:back:dr', ts(650)), ('RDR:back:idr', ts(655)), ('RDR:retire', ts(660))]
assert 'RDR:back:dr' not in more(raw(650))          # the confirming M5's own low is not a pullback
# a break first: nothing after it
broke = more(raw(660, extra=[[645,111,112,85,86],[650,86,111,85,100]]))
assert not any(k.startswith('RDR:back') or k == 'RDR:retire' for k in broke)
# W1 of the page's clock: begins 10:45, ends 11:30
reg = {('NQ', 'RDR'): dict(side=1, edge=108, width=16, levels=[], w1=(645.0, 690.0))}
w = more(raw(660, extra=[[645,111,115,111,114],[650,114,116,113,115],[655,115,116,113,115]]), reg)
assert [k for k in w if k.startswith('RDR:w1')] == ['RDR:w1:start:645'] and w['RDR:w1:start:645']['closed_at'] == ts(645)
# yesterday's RDR (DR 113-125, IDR 115-118): price comes to it from below on today's 10:30 M5 (high 120), to 125 at 10:35
yday = [[m - 1440, 115, 125, 113, 118] for m in range(570, 630, 5)]
lv = {k.split(':')[1]: e for k, e in more(raw(650, extra=yday)).items() if k.startswith('lvl')}
assert {k: e['closed_at'] for k, e in lv.items()} == {'rdr_dl': ts(635), 'rdr_il': ts(635), 'rdr_ih': ts(635), 'rdr_dh': ts(640)}
assert all(e['side'] == 1 for e in lv.values())
# 29.12: a pullback window is overtaken inside the forming M5, once. Long, windows W1 10:45-11:00, W2 11:00-11:15, late after.
W = {('NQ', 'RDR'): dict(side=1, edge=108, width=16, levels=[], w1=None, wins={'W1': (645.0, 660.0), 'W2': (660.0, 675.0), 'LATE': (675.0, 960.0)})}
base_ = [[645,111,112,109,110],[650,110,111,107,109],[655,109,110,108,109]]           # W1 holds 107 (10:50)
inv = lambda now, extra, mins=None: {k: e for k, e in more(dict(raw(now, extra=base_+extra), **({'minute_bars': mins} if mins else {})), W).items() if ':inv:' in k}
assert inv(661.5, [[660,109,110,108,109]]) == {}                                     # W2 began, no new low: nothing
assert inv(661.5, [[660,109,110,107,108]]) == {}                                     # the same low is not beyond it
got = inv(662.1, [[660,109,110,106,108]], [[ts(660),109,110,108,109],[ts(661),109,109,106,108]])
assert list(got) == ['RDR:inv:W1'] and got['RDR:inv:W1']['closed_at'] == ts(662) and got['RDR:inv:W1']['say'] == 'Regular D R, window W 1 invalidated, W 2 active.'
assert got['RDR:inv:W1']['price'] == 107 and got['RDR:inv:W1']['period'] == 60
assert inv(660.5, [[660,109,110,106,108]])['RDR:inv:W1']['live'] is True              # seen inside the minute itself
assert list(inv(666, [[660,109,110,106,108],[665,108,109,105,107]])) == ['RDR:inv:W1']   # deeper inside W2: the hold moves, no phrase
assert list(inv(676, [[660,109,110,106,108],[665,108,109,105,107],[670,107,108,106,107],[675,107,108,104,106]])) == ['RDR:inv:W1', 'RDR:inv:W2']
q = queue.Queue()                                                                    # polled every few seconds and after the close: said once
with tempfile.TemporaryDirectory() as folder, patch.object(voice,'RUNTIME',Path(folder)), patch.object(voice,'_queue',q), \
     patch.object(voice,'_started',ts(600)), patch.object(voice,'_levels',W), patch.object(voice,'_primed',{'NQ'}):
    for now, low, close in ((660.2,108,109),(661.3,106,108),(661.4,105.5,107),(663,105,109),(664.9,105,108),(665.05,105,108),(666,105,108)):
        with patch.object(voice.time,'time',return_value=ts(now)+1):
            voice.observe('NQ', raw(now, extra=base_+[[660,109,110,low,close]]))
    said = [q.get_nowait() for _ in range(q.qsize())]
assert [e['id'] for e in said if e['kind'] == 'invalid'] == ['NQ:2026-11-06:RDR:inv:W1'] and [e for e in said if e['kind'] == 'invalid'][0]['live']
# 29.12: the session is spoken by its name everywhere, ids and notifications keep the abbreviation
import re
assert box['RDR:box']['say'] == 'Regular D R box green.' and back['RDR:back:dr']['say'] == 'pullback into Regular D R.'
assert back['RDR:back:idr']['say'] == 'pullback into Regular I D R.' and back['RDR:retire']['say'].startswith('Regular D R, retirement')
assert not re.search(r'\b[RAO] D R\b', ' '.join([*voice.SAY_SESSION.values(), *(s for s, _ in voice.LEVEL_NAME.values()), (Path(voice.ROOT)/'dr_speak.ps1').read_text('utf-8').split("$ErrorActionPreference",1)[1].replace('(R D R / O D R / A D R)','')]))
print('PASS: window overtaken inside the forming M5, once, never by the clock alone')
print('PASS: voice additions 04.12: box soon / colour, early indication, pullback DR / IDR, retirement -0.7, W1, levels')
print('PASS: closed-M5 activation and SD reaches, long/short, all instruments, gaps, break, startup, dedup')
