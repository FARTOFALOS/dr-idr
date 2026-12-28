"""The strong RIZ of TradingView, yellow and white, for 23.5 (lab/riz235.py, operator 18.12 and 23.12.2026; for the way they
are drawn on his TradingView): which boxes count, what of them reaches the page, how several charts are put together, what
happens while a chart loads or TradingView does not answer. Synthetic primitives with the fields seen on his live charts
(no TradingView, no market data). python -B tests/riz235.py"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'lab'))
import riz235 as R  # noqa: E402

ok = 0


def check(cond, name):
    global ok
    if not cond:
        raise SystemExit('FAIL ' + name)
    ok += 1
    print('PASS ' + name)


def num(hexrgb, a=1.0):
    """A colour as TradingView keeps it: a 32-bit number, alpha in the top byte, then blue, green, red."""
    r, g, b = (int(hexrgb[i:i + 2], 16) for i in (1, 3, 5))
    return round(a * 255) << 24 | b << 16 | g << 8 | r


Y, W, BLUE, NONE = num('#FFFF00'), num('#FFFFFF', .55), num('#2962FF', .2), num('#363A45', 0)
INK = num('#FFFFFF')
T0 = 1766066400  # 2025-12-18 09:00 New York, epoch s

# ---------- colours ----------
for c in ('#FFFF00', '#FFEB3B', '#FFD600', '#F5C518', '#FBC02D'):
    check(R.strong(R.rgba(num(c))) == 'yellow', 'yellow ' + c)
check(R.strong(R.rgba(INK)) == R.strong(R.rgba(W)) == 'white', 'white, also the half transparent white of a ×3 frame')
for c in ('#B2B5BE', '#FF9800', '#4CAF50', '#787B86', '#2962FF', '#D000FF', '#000000', '#F23645', '#00FFFF', '#00BCD4'):
    check(R.strong(R.rgba(num(c))) is None, 'neither yellow nor white ' + c)
check(R.rgba(num('#2962FF', .2))[:3] == (0x29, 0x62, 0xFF), 'a colour is read in TradingView\'s byte order')
check(R.rgba(num('#FFFF00') - 2 ** 32) == (255, 255, 0, 1.0), 'a negative 32-bit number is the same colour')
check(R.rgba(None) is None and R.rgba(True) is None and R.rgba('#FFFF00') is None, 'what is not a number is not a colour')
check(R.css(NONE and R.rgba(NONE)) is None and R.css(R.rgba(Y)) == 'rgba(255,255,0,1.000)', 'full transparency = nothing to draw')
check(not any(R.strong(R.rgba(num(c, a))) for c in ('#FFFF00', '#FFFFFF') for a in (0, .05)), 'a colour nobody sees is none')


# ---------- one study on one chart ----------
def frame(y1, y2, c=Y, bc=BLUE, t1=T0, **k):
    return dict(dict(y1=y1, y2=y2, x1=1, x2=2, c=c, bc=bc, tc=0, w=3, st='sol', ex='r', t='', ts='auto', _t1=t1), **k)


def digits(y1, y2, t, tc=Y, k=6, ts='huge', bold=1):
    return dict(y1=y1, y2=y2, x1=3, x2=4, c=NONE, bc=NONE, tc=tc, w=1, st='sol', ex='n', t=t, ts=ts, tfrm=bold, _t1=T0, _k=k)


def pane(boxes, inst='NQ', tf='5', study='RIZ v9.7 MTF', feed=None, cont=True, **k):
    return dict(dict(target='win-1', pane=0, instrument=inst, continuous=cont, feed=feed or 'CME_MINI:%s1!' % inst, interval=tf, study=study,
                     ready=True, dpr=0.763, boxes=boxes), **k)


p5 = pane([
    frame(21010, 21000), digits(21010, 21000, '20'),                               # the yellow zone and its digits
    frame(20950, 20940, c=W, w=1), digits(20950, 20940, '46', tc=INK, ts='large'),  # ×3: white frame, white digits
    frame(20900, 20890, c=num('#2962FF', .6), w=1),                                 # an ordinary blue one
    digits(20900, 20890, '12', tc=num('#2962FF', .68)),                             # and its blue digits
    digits(20800, 20790, '8'),                                                      # yellow digits of no zone at all
    frame(20700, 20690, c=num('#FFFFFF', .6), bc=num('#FFFFFF', .2), w=1),          # an ordinary RIZ about to light up
    frame(20600, 20590, c=NONE, bc=num('#FFFFFF', .2), w=1), digits(20600, 20590, '15/3', tc=num('#000000')),   # and one lit
    frame(20500, 20490, c=W, w=1),                                                  # a white frame nobody has put digits on
])
Z = R.strong_zones([p5])['NQ']
check([(R.text_of(q), q['ink']) for q in Z] == [('20', 'yellow'), ('46', 'white')],
      'the yellow and the white by their digits: not the blue one, not an ordinary RIZ, not digits without a zone or a white frame without digits')
q = Z[1]
check((q['line'], q['lw'], q['fill']) == ('rgba(255,255,255,0.549)', 1, 'rgba(41,98,255,0.200)'), 'the white one: its own frame and fill')
check(q['caps'] == [dict(t='46', px=20, bold=True, col='rgba(255,255,255,1.000)', k=6)], 'and its white digits')
z = Z[0]
check((z['hi'], z['lo'], z['t1']) == (21010, 21000, T0), 'its edges and its first candle')
check((z['line'], z['lw'], z['ls']) == ('rgba(255,255,0,1.000)', 3, 'sol'), 'the frame: TradingView\'s colour, width, style')
check(z['fill'] == 'rgba(41,98,255,0.200)' and z['dpr'] == 0.763, 'the fill as it is there (blue), the scale of his window')
check(z['caps'] == [dict(t='20', px=36, bold=True, col='rgba(255,255,0,1.000)', k=6)], 'the digits: text, size, weight, colour, place')
z = R.strong_zones([pane([frame(21000, 21010, bc=NONE), digits(21000, 21010, '2ч46м', ts=22, bold=0, k=12)])])['NQ'][0]
check((z['hi'], z['lo'], z['fill']) == (21010, 21000, None), 'edges in either order; no fill where there is none')
check(z['caps'][0]['px'] == 22 and not z['caps'][0]['bold'] and z['caps'][0]['k'] == 12, 'a size given as a number, regular weight, another place')
z = R.strong_zones([pane([frame(21010, 21000, c=NONE, bc=num('#FFFF00', .3))])])['NQ'][0]
check(z['line'] is None and z['fill'].startswith('rgba(255,255,0') and z['caps'] == [], 'a yellow fill without a frame and digits is a zone too')
Z = R.study_zones(pane([frame(21010, 21000), frame(21010, 20990), digits(21010, 20990, '46'), digits(21010, 21000, '20')]))
check([R.text_of(q) for q in Z] == ['20', '46'], 'zones that lie on one another each keep their own digits')
Z = R.study_zones(pane([frame(21020, 20980, c=W), digits(21020, 20980, '40', tc=INK), digits(21005, 21000, '7', tc=INK)]))
check([R.text_of(q) for q in Z] == ['40'], 'digits of a place inside a bigger zone are not the bigger zone\'s')
Z = R.study_zones(pane([frame(21010, 21000, c=W, w=1), frame(21010, 21000), digits(21010, 21000, '20'), digits(21010, 21000, '21', tc=INK)]))
check([(R.text_of(q), q['ink'], q['lw']) for q in Z] == [('21', 'white', 1), ('20', 'yellow', 3)], 'two timeframes at one place: each box its own digits, in the script\'s order')
Z = R.study_zones(pane([frame(21010, 21000), frame(21010, 21000), digits(21010, 21000, '21', tc=INK), digits(21010, 21000, '20')]))
check(len(Z) == 2 and all(q['ink'] == 'yellow' for q in Z) and sorted(c['t'] for q in Z for c in q['caps']) == ['20', '21'],
      'a ×3 and a ×4 at one place: RIZ frames both yellow, and both figures stay')
Z = R.study_zones(pane([frame(21010, 21000, c=num('#FFFFFF', .6), bc=num('#FFFFFF', .2), w=1), frame(21010, 21000, c=W, w=1), digits(21010, 21000, '15', tc=INK)]))
check([(R.text_of(q), q['fill']) for q in Z] == [('15', 'rgba(41,98,255,0.200)')], 'an ordinary RIZ that lies on a white one is not taken for it')
Z = R.study_zones(pane([frame(21010, 21000, c=NONE), digits(21010, 21000, '4', tc=INK)]))
check([(R.text_of(q), q['ink'], q['line']) for q in Z] == [('4', 'white', None)], 'white digits bring their box even when its frame is not white: the letters decide')

# ---------- several studies and charts ----------
blue = pane([frame(21010, 21000), digits(21010, 21000, '20', k=9, bold=0)], study='RIZ BLUE v1.0')
check([R.text_of(q) for q in R.strong_zones([p5, blue])['NQ']] == ['20', '46', '20'], 'one chart is copied as it is: what both scripts draw there lies there twice')
p1 = pane([frame(21010, 21000.1, t1=T0 + 60), digits(21010, 21000.1, '20'), frame(20500, 20490), digits(20500, 20490, '5')], tf='1', pane=1)
p60 = pane([frame(20500, 20490), digits(20500, 20490, '5'), frame(20200, 20100), digits(20200, 20100, 'D')], tf='60', pane=2)
Z = R.strong_zones([p60, p1, p5])['NQ']
check([R.text_of(q) for q in Z] == ['20', '46', '5', 'D'], 'another chart only adds what the ones before it do not have')
own = lambda tf, n: pane([frame(19000 - 10 * n, 18995 - 10 * n), digits(19000 - 10 * n, 18995 - 10 * n, tf)], tf=tf, pane=10 + n)  # noqa: E731
Q = R.strong_zones([own(tf, n) for n, tf in enumerate(('240', '6', 'D', '1', '5', '60', '3'))])['NQ']
check([R.text_of(q) for q in Q] == ['5', '3', '1', '6', '60', '240', 'D'], 'the 5-minute chart first, then the finer, then the coarser, the nearer first')
check(Z[0]['t1'] == T0 and Z[0]['tf'] == ['5', '1'] and Z[2]['tf'] == ['1', '60'], 'the first chart\'s zone stays as it lies there; the charts it is seen on')
Z = R.strong_zones([pane([frame(21010, 21000, c=W, w=1), digits(21010, 21000, '20', tc=INK)]), p1])['NQ']
check((Z[0]['ink'], Z[0]['lw'], Z[0]['line'], Z[0]['caps'][0]['col']) == ('yellow', 3, 'rgba(255,255,0,1.000)', 'rgba(255,255,0,1.000)') and Z[0]['tf'] == ['5', '1'],
      'white on one chart and yellow on another: yellow')
Z = R.strong_zones([p1, pane([frame(21010, 21000, c=W, w=1), digits(21010, 21000, '20', tc=INK)], tf='15', pane=6)])['NQ']
check(Z[0]['ink'] == 'yellow' and Z[0]['lw'] == 3, 'and the white one that comes later does not cover it')
Z = R.strong_zones([pane([frame(21010, 21000, t1=None)]), p1])['NQ']
check(R.text_of(Z[0]) == '20' and Z[0]['t1'] == T0 + 60, 'digits and a start the first chart does not have come from the next')
con = pane([frame(30000, 29990)], feed='CME_MINI:NQZ2026', cont=False, pane=3)
check(len(R.strong_zones([con, p5])['NQ']) == 2 and R.strong_zones([con])['NQ'][0]['hi'] == 30000, 'a contract chart counts only when no 1! chart has a RIZ')
check(len(R.strong_zones([con, pane([], pane=4)])['NQ']) == 1, 'a 1! chart whose RIZ is empty does not hide the contract chart')
mic = pane([frame(21010, 21000), digits(21010, 21000, 'micro')], feed='CME_MINI:MNQ1!', pane=5)
check(R.text_of(R.strong_zones([mic, p5])['NQ'][0]) == '20', 'the full contract before the micro')
check(R.strong_zones([dict(p5, instrument='CL')]) == {}, 'other instruments are not taken')
check([R.minutes(x) for x in ('1', '5', '240', 'D', '1D', 'W', '30S')] == [1, 5, 240, 1440, 1440, 10080, .5], 'TradingView\'s intervals in minutes')

# ---------- the start on the page's time axis ----------
ny = lambda s: R.datetime.strptime(s, '%Y-%m-%d %H:%M').replace(tzinfo=R.NY).timestamp()  # noqa: E731
check(R.start_minute(ny('2026-12-23 09:30'), '2026-12-23', '2026-12-22') == 570, 'today: minutes from midnight New York')
check(R.start_minute(ny('2026-12-22 18:00'), '2026-12-23', '2026-12-22') == -360, 'the evening the trading day opens')
check(R.start_minute(ny('2026-12-22 10:00'), '2026-12-23', '2026-12-22') == -840, 'yesterday, one day back')
check(R.start_minute(ny('2026-12-24 10:00'), '2026-12-28', '2026-12-24') == -840, 'Monday after a holiday: Thursday\'s candle where the page puts it')
check(R.start_minute(ny('2026-10-30 09:30'), '2026-11-02', '2026-10-30') == -870, 'the clock change of the weekend moves nothing')
check(R.start_minute(None, '2026-12-23') is None and R.start_minute(ny('2026-12-21 10:00'), '2026-12-23') == -2280, 'no first candle; no previous day given')

# ---------- a chart that loads, a window that does not answer ----------
now = 1000.0
old = R.held([p5, p1], [], [], now - 20)
load = dict(p5, ready=False, boxes=[])
check(R.held([load, p1], [], old, now)[0]['boxes'] == p5['boxes'], 'a loading chart keeps what it showed')
check(R.held([load], [], old, now + R.HOLD)[0]['boxes'] == [], 'but not longer than HOLD')
check(R.held([dict(p5, boxes=[])], [], old, now)[0]['boxes'] == [], 'a loaded chart without zones has none at once')
check(len(R.held([], ['win-1'], old, now)) == 2 and R.held([], [], old, now) == [], 'a window that missed one read keeps its zones; a closed one does not')
again = R.held([load], [], R.held([load], [], old, now), now + 30)
check(again[0]['boxes'] == p5['boxes'] and R.held([load], [], again, now + 50)[0]['boxes'] == [], 'HOLD counts from the last real read, not from the last held one')

# ---------- state(): what the page gets ----------
reads = []


def answer(**k):
    def f():
        time.sleep(.15)                  # a read of TradingView takes a moment
        reads.append(1)
        if 'exc' in k:
            raise RuntimeError(k['exc'])
        return k
    R._read = f


answer(success=True, panes=[p5], missed=[])
s = R.state('NQ', '2025-12-18', '2025-12-17')
check(s['ok'] and len(s['zones']) == 2 and s['zones'][0]['m1'] == 540 and len(reads) == 1, 'the first answer already waits for the first read')
check(R.state('ES', '2025-12-18')['zones'] == [] and len(reads) == 1, 'another instrument has none; a fresh read is not repeated')
check('m1' not in R.state('NQ')['zones'][0] and 'm1' not in R.state('NQ', 'today')['zones'][0], 'no day, no place on the page')
R._state['read_at'] -= R.FRESH + 1
answer(success=False, error='TradingView закрыт', panes=[])
s = R.state('NQ', '2025-12-18')
check(not s['ok'] and s['error'] == 'TradingView закрыт' and len(s['zones']) == 2, 'a failed read says so and keeps the zones')
R._state['good_at'] -= R.STALE + 1
check(R.state('NQ', '2025-12-18')['zones'] == [], 'after STALE seconds without a good read nothing is shown')
R._state['read_at'] -= R.FRESH + 1
answer(exc='нет node')
check(R.state('NQ')['error'] == 'нет node', 'a reader that cannot start is an error, not a crash')
R._state['read_at'] -= R.FRESH + 1
answer(success=True, panes=[p5], missed=[])
check(R.state('NQ', '2025-12-18')['ok'], 'and the next good read brings them back')


def slow():
    time.sleep(.4)
    return dict(success=True, panes=[], missed=[])


R._read, R.WAIT = slow, .05
R._state['read_at'] -= R.FRESH + 1
t = time.time()
check(len(R.state('NQ')['zones']) == 2 and time.time() - t < .3, 'a slow read does not hold the page: it gets the last zones')
time.sleep(.6)
check(R.state('NQ')['zones'] == [], 'and the new ones at its next question')

# ---------- the list for the operator (tools/list-riz.cmd) ----------
check([R.tf_name(x) for x in ('1', '5', '60', '240', 'D', '1D', 'W')] == ['1м', '5м', '1ч', '4ч', 'D', 'D', 'W'], 'timeframe names')
check(R.price(21000.25, 'NQ') == '21000.25' and R.price(44000.0, 'YM') == '44000', 'prices as on the chart')
check(R.kyiv_time(1766070000) == '18.12 17:00 Киев' and 'раньше' in R.kyiv_time(None), 'the first candle in Kyiv time')
L = R.listing([p5, p1, con])
txt = '\n'.join(L)
check(L[0] == 'NQ · ризов: жёлтых 2, белых 1' and 'ES · на TradingView нет панели ES' in txt and 'YM · на TradingView нет' in txt, 'one head per instrument')
check('жёлтый · 21010.00–21000.00 · цифры «20» · на графиках TV: 1м, 5м · первая свеча: ' in txt and 'белый · 20950.00–20940.00 · цифры «46»' in txt, 'a zone line: ' + L[4])
check('(контракт, не считается: есть 1!)' in txt and 'из них жёлтых 1, белых 1' in txt, 'what was read is listed, the ignored contract chart marked')
check('цифры «нет»' in '\n'.join(R.listing([con])), 'a yellow zone without digits says so')
print('ALL GOOD', ok)
