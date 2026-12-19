"""The yellow RIZ of TradingView for 23.5 (lab/riz235.py, operator 18.12.2026): which boxes count, how one zone seen on
several panes is merged, what reaches the page. Synthetic primitives only (no TradingView, no market data).
python -B tests/riz235.py"""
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


def argb(hexrgb, a=255, low_red=True):
    """A colour as TradingView may keep it as a number (alpha top byte); low_red = red in the low byte (tv_circles90)."""
    r, g, b = int(hexrgb[1:3], 16), int(hexrgb[3:5], 16), int(hexrgb[5:7], 16)
    return (a << 24) | ((b << 16) | (g << 8) | r if low_red else (r << 16) | (g << 8) | b)


Y, W, BLUE, GREY, PUR = '#FFEB3B', '#FFFFFF', '#2962FF', '#787B86', '#D000FF'
T0 = 1766066400  # 2025-12-18 09:00 New York, epoch s

# colours
for c in ('#FFEB3B', '#FFD600', '#F5C518', '#FFFF00', '#FBC02D'):
    check(R.is_yellow(*R._rgba_of_str(c)[:3]), 'yellow ' + c)
for c in ('#FFFFFF', '#FF9800', '#4CAF50', '#787B86', '#2962FF', '#D000FF', '#000000', '#F23645'):
    check(not R.is_yellow(*R._rgba_of_str(c)[:3]), 'not yellow ' + c)
check(R.colour(argb(Y))[4] and R.colour(argb(Y, low_red=False))[4], 'a number colour is read in either byte order')
check(not R.colour(argb(BLUE))[4] and not R.colour(argb(BLUE, low_red=False))[4], 'RIZ blue is never yellow, either order')
check(not R.colour(argb(PUR))[4] and not R.colour(argb(PUR, low_red=False))[4], 'RIZ purple is never yellow, either order')
check(R.colour('rgba(255, 235, 59, 0.2)')[4] and abs(R.colour('rgba(255,235,59,0.2)')[3] - 0.2) < 1e-9, 'rgba string')
check(R._role('tci') == 'text' and R._role('bci') == 'fill' and R._role('bc') == 'fill' and R._role('ci') == 'line'
      and R._role('c') == 'line' and R._role('border_color') == 'line' and R._role('y1') is None and R._role('xl') is None, 'field roles')

# one pane: a yellow zone with yellow digits, a white zone, a grey (broken) zone, a transparent text holder of the white
box = lambda y1, y2, **k: dict(dict(y1=y1, y2=y2, x1=1, x2=2, _t1=T0, _t2=None), **k)
p1 = dict(instrument='NQ', continuous=True, feed='CME_MINI:NQ1!', interval='1', study='RIZ v9.7', boxes=[
    box(21010, 21000, c=argb(Y), bc=argb(Y, 60)),                      # the yellow zone
    box(21010, 21000, c=0, bc=0, t='5/15', tc=argb(Y)),                 # its digits, in a fully transparent box
    box(20950, 20940, c=argb(W), bc=argb(W, 40)),                       # white zone: not shown
    box(20950, 20940, c=0, bc=0, t='3', tc=argb('#000000')),            # its black digits: not shown
    box(20900, 20890, c=argb(GREY), bc=argb(GREY, 40)),                 # grey (breaker): not shown
    box(20800, 20790, c=0, bc=0, t='8/26', tc=argb(Y)),                 # yellow text with no yellow zone: not a zone
], labels=[dict(x=5, y=21004, t='4X', tci=argb(Y), ci=0, _t=T0)])
Z = R.yellow_zones([p1])['NQ']
check(len(Z) == 1, 'only the yellow zone of the pane')
z = Z[0]
check(z['hi'] == 21010 and z['lo'] == 21000 and z['t1'] == T0, 'its edges and its start')
check(z['text'] == '5/15/4X', 'its digits (box text and label in it): ' + z['text'])
check(z['line'].startswith('rgba(255,235,59') and z['fill'].startswith('rgba(255,235,59') and z['textc'].startswith('rgba(255,235,59'),
      'TradingView colours passed as they are')

# the same zone on the 5m pane (digits without 5, with 1), a little earlier start, and in a contract pane
p2 = dict(instrument='NQ', continuous=True, feed='CME_MINI:NQ1!', interval='5', study='RIZ BLUE v16', boxes=[
    box(21010, 21000.1, c=argb(Y, low_red=False), _t1=T0 - 3600),
    box(21010, 21000, c=0, t='1/15', tc=argb(Y, low_red=False)),
    box(20500, 20490, c=argb(Y)),                                       # a second yellow zone, no digits
])
p3 = dict(instrument='NQ', continuous=False, feed='CME_MINI:NQZ2026', interval='1', study='RIZ v9.8 dark', boxes=[box(30000, 29990, c=argb(Y))])
Z = R.yellow_zones([p1, p2, p3])['NQ']
check(len(Z) == 2, 'one zone per place across panes; the contract pane ignored while a 1! pane has RIZ')
z = Z[0]
check(z['text'] == '1/5/15/4X', 'digits are the union, timeframes in order: ' + z['text'])
check(z['t1'] == T0 - 3600 and sorted(z['tf']) == ['1', '5'], 'earliest start, both panes named')
check(Z[1]['text'] == '' and Z[1]['hi'] == 20500, 'a yellow zone without digits is still a zone')
check(R.merge_digits(['3X', '3X']) == '3X' and R.merge_digits(['1ч/D', '15']) == '15/1ч/D', 'digits merge')
check(list(R.yellow_zones([p3])) == ['NQ'], 'a contract pane counts when no 1! pane has RIZ')
check(R.yellow_zones([dict(p1, instrument='CL')]) == {}, 'other instruments ignored')

# state(): zones of the requested instrument with m1 on the page's day; stale reads show nothing
R._state.clear(); R._state.update(ok=True, read_at=time.time(), error=None, panes=[p1, p2])
R.FRESH = 1e9
s = R.state('NQ', '2025-12-18')
check(s['ok'] and len(s['zones']) == 2 and abs(s['zones'][0]['m1'] - 480) < 1e-9, 'state: m1 in minutes from New York midnight')
check(R.state('ES', '2025-12-18')['zones'] == [], 'state: another instrument has none')
R._state.update(read_at=time.time() - 10 * R.STALE)
check(R.state('NQ')['zones'] == [] and not R.state('NQ')['ok'], 'a stale read shows nothing')
# the list for the operator (tools/list-riz.cmd, 19.12): timeframes, Kyiv time, prices as on the chart
check([R.tf_name(x) for x in ('1', '5', '60', '240', 'D', '1D', 'W')] == ['1м', '5м', '1ч', '4ч', 'D', 'D', 'W'], 'timeframe names')
check(R.digit_tfs('1/5/15/4X') == ['1', '5', '15'] and R.digit_tfs('') == [], 'timeframes written in the digits')
check(R.price(21000.25, 'NQ') == '21000.25' and R.price(44000.0, 'YM') == '44000', 'prices as on the chart')
check(R.kyiv_time(1766070000) == '18.12 17:00 Киев' and 'не отдал' in R.kyiv_time(None), 'the first candle in Kyiv time')
L = R.listing([p1, p2, p3])
txt = '\n'.join(L)
check(L[0] == 'NQ · жёлтых ризов: 2' and 'ES · на TradingView нет панели ES' in txt and 'YM · на TradingView нет' in txt, 'one head per instrument')
check('21010.00–21000.00 · цифры «1/5/15/4X» · ТФ в цифрах: 1/5/15 · на графиках TV: 1м, 5м · первая свеча: ' in txt, 'a zone line: ' + L[4])
check('(контракт, не считается: есть 1!)' in txt and 'из них жёлтых боксов 1' in txt, 'what was read is listed, the ignored contract pane marked')
check('цифры «нет» · ТФ в цифрах: нет' in txt, 'a yellow zone without digits says so')
print('ALL GOOD', ok)
