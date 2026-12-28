"""«Кластеры VI» of 23.5 (operator 28.12.2026) on synthetic M5 candles. No TradingView, no market data.

1. The rule of lab/clusters235.py::vis_of: two candles exactly 5 minutes apart, bodies apart, wicks overlapping; open until
   any later candle touches the zone; previous until the third M5 body through the whole zone; the forming candle not read;
   weeks counted from Sunday 18:00 New York; a zone gone today is still sent for a replay.
2. The page (clusters235.js::vcAdvance, run by node): the server's zones of a part of the candles plus the rest of them on the
   page give the same zones as the server on all of them, at any moment; its open zones are those of app.js::vibsOf.

Run: python -B tests/clusters_vi.py   (node needed for part 2)
"""
import json
import random
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'lab'))
import clusters235 as C  # noqa: E402

NY = ZoneInfo('America/New_York')
T = lambda s: int(datetime.fromisoformat(s).replace(tzinfo=NY).timestamp())
bad, ok = [], 0


def check(name, cond, detail=''):
    global ok
    if cond: ok += 1
    else: bad.append(f'FAIL {name}' + (f': {detail}' if detail != '' else ''))


# ---------- 1. the rule ----------
t0 = T('2026-01-06T10:00')
UP = [[t0, 100, 106, 99, 104], [t0 + 300, 105, 110, 103, 109]]                    # bodies 100–104 and 105–109, wicks overlap
row = lambda rows, now=T('2026-01-06T15:00'): C.vis_of(rows, now)
at = lambda k: C.wall(t0 + 300 * k)
v = row(UP)
check('up: the zone between the bodies, open', len(v) == 1 and v[0] == [at(1), 104, 105, 1, None, [], 0], v)
v = row([[t0, 110, 111, 104, 106], [t0 + 300, 105, 107, 100, 101]])
check('down', len(v) == 1 and v[0][1:4] == [105, 106, -1], v)
check('wicks apart = a gap, not a VI', row([[t0, 100, 104, 99, 104], [t0 + 300, 106, 110, 105, 109]]) == [])
check('candles not 5 minutes apart make none', row([UP[0], [t0 + 600] + UP[1][1:]]) == [])
check('the forming candle is not read', C.vis_of(UP, t0 + 599) == [] and len(C.vis_of(UP, t0 + 600)) == 1)
far = [t0 + 600, 109, 112, 107, 110]
touch = lambda k: [t0 + 300 * k, 109, 111, 105, 108]                               # the wick at the edge
body = lambda k: [t0 + 300 * k, 109, 110, 102, 103]                                # the body through the whole zone
rise = lambda k: [t0 + 300 * k, 103, 110, 102, 109]
one = lambda rows: next(z for z in row(rows) if z[0] == at(1))
check('a far candle leaves it open', one(UP + [far])[4] is None)
z = one(UP + [far, touch(3)])
check('a wick at the edge: previous, no body', z[4] == at(3) and z[5] == [], z)
part = [t0 + 900, 109, 110, 104, 104.5]
check('a body into a part of the zone does not count', one(UP + [far, part])[5] == [])
z = one(UP + [body(2), rise(3)])
check('two bodies: still a level', z[4] == at(2) and z[5] == [at(2), at(3)], z)
three = UP + [body(2), rise(3), body(4)]
z = one(three)
check('gone today: sent with its three bodies', len(z[5]) == 3, z)
check('gone before today: not sent', not [z for z in row(three, T('2026-01-07T12:00')) if z[0] == at(1)])
check('weeks: Friday is last week, Sunday 18:00 opens this one',
      [C.vis_of(UP, T(s))[0][6] for s in ('2026-01-09T16:00', '2026-01-11T17:59', '2026-01-11T18:01', '2026-02-01T17:59')] == [0, 0, 1, 3])
check('older than three weeks: not sent', C.vis_of(UP, T('2026-02-01T18:01')) == [])
check('wall minutes', C.wall(t0) == datetime(2026, 1, 6).toordinal() * 1440 + 600)

# ---------- 2. the page adds the later candles by the same rule ----------
src = ROOT / 'design' / 'sozvezdiya-23-5' / 'src'
cl, app = ((src / n).read_text(encoding='utf-8') for n in ('clusters235.js', 'app.js'))
fn = re.search(r'\n  function vcAdvance\(.*?\n  }\n', cl, re.S).group(0)
vibs = re.search(r'\n  function vibsOf\(.*?\n  }\n', app, re.S).group(0)
bodies = re.search(r'VC_BODIES = (\d+)', cl).group(1)
check('the same number of bodies on both sides', int(bodies) == C.BODIES)
rnd, bars, p = random.Random(28), [], 400
for k in range(260):                                                               # 18:00 → 15:40 of one trading day
    if k == 120: continue                                                          # a missing candle
    o = p + rnd.choice([-2, -1, 0, 0, 0, 1, 2]); c = o + rnd.randint(-6, 6)
    bars.append([T('2026-01-05T18:00') + 300 * k, o, max(o, c) + rnd.randint(0, 3), min(o, c) - rnd.randint(0, 3), c]); p = c
base = datetime(2026, 1, 6).toordinal() * 1440
Z = lambda rows: [dict(t=z[0] - base, lo=z[1], hi=z[2], dir=z[3], fill=None if z[4] is None else z[4] - base,
                       bodies=[x - base for x in z[5]], week=z[6]) for z in rows]
cases = []
for cut in (1, 60, 121, 200, 259):
    for upto in (60, 130, 230, 259):
        read, now = bars[:cut], bars[upto - 1][0] + 300                             # the server read `cut`, the page shows `upto`
        want = [z for z in Z(C.vis_of(bars[:upto], now)) if len(z['bodies']) < C.BODIES]
        cases.append(dict(zones=Z(C.vis_of(read, read[-1][0] + 300)), to=C.wall(read[-1][0]) - base, by=C.wall(now) - base, want=want))
js = 'const VC_BODIES=' + bodies + ';' + fn + vibs + '''
const I=JSON.parse(require('fs').readFileSync(0,'utf8')),B=I.bars.map(b=>({t:b[0],o:b[1],h:b[2],l:b[3],c:b[4]}));
const S=z=>[z.t,z.lo,z.hi,z.dir,z.fill,z.bodies.join()].join('|'),srt=a=>a.map(S).sort().join('\\n');
console.log(JSON.stringify(I.cases.map(k=>{const v=vcAdvance(k.zones,B,k.to,k.by);
 const shown=vibsOf(B.filter(b=>b.t+5<=k.by)).filter(z=>z.fill==null).map(z=>[z.t,z.lo,z.hi].join('|')).sort().join();
 return [srt(v)===srt(k.want),v.length,v.filter(z=>z.fill==null).map(z=>[z.t,z.lo,z.hi].join('|')).sort().join()===shown];})));'''
r = subprocess.run(['node', '-e', js], input=json.dumps(dict(bars=[[C.wall(b[0]) - base] + b[1:] for b in bars], cases=cases)),
                   capture_output=True, text=True, encoding='utf-8', timeout=60)
res = json.loads(r.stdout) if r.returncode == 0 else []
check('node ran', bool(res), r.stderr[-400:])
check('page = server at every cut and moment (a replay earlier than the read too)', all(x[0] for x in res), [i for i, x in enumerate(res) if not x[0]])
check('the open ones = the VI of the main map (vibsOf)', all(x[2] for x in res), [i for i, x in enumerate(res) if not x[2]])
check('the tape is not empty', res and max(x[1] for x in res) > 5, [x[1] for x in res])

for x in bad: print(x)
print(f'clusters_vi: ALL GOOD · {ok} checks' if not bad else f'clusters_vi: {len(bad)} FAILED · {ok} ok')
sys.exit(1 if bad else 0)
