// The page side of the strong RIZ, yellow and white (design/sozvezdiya-23-5/src/riz235.js, operator 18–19.12.2026; rewritten 23.12.2026), without
// a browser: the module runs with stand-ins for the page's helpers and a fake canvas, and its marks are compared with the
// rules of TradingView's own box renderer. Then the reader's in-page expression (lab/tv_riz.mjs) on a fake chart model.
// node tests/riz235_js.mjs
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const src = fs.readFileSync(fileURLToPath(new URL('../design/sozvezdiya-23-5/src/riz235.js', import.meta.url)), 'utf8');
const checks = []; const ck = (ok, name) => { if (!ok) { console.log('FAIL ' + name); process.exit(1); } checks.push(name); console.log('PASS ' + name); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
const Y = 'rgba(255,255,0,1.000)', FILL = 'rgba(41,98,255,0.200)';
const cap = (t, k, over = {}) => Object.assign({ t, px: 36, bold: true, col: Y, k }, over);
const zone = (hi, lo, m1, caps = [], over = {}) => Object.assign({ hi, lo, t1: null, m1, line: Y, lw: 3, ls: 'sol', fill: FILL, dpr: 0.763, tf: ['5'], caps }, over);
const R0 = 1.2;                                            // the screen pixels of one CSS pixel on 23.5
// the plot 1000 × 600; 2 px per minute (a candle 10 px), 420 at the left edge; 2 px per point, 21100 at the top
function env(zones, over = {}) {
  const calls = [], asked = [], pen = {};
  const E = Object.assign({
    st: { L: { riz: true } }, A: { src: 'live', inst: 'NQ', day: { prev: { date: '2026-12-17' } } }, PX: { x: R0, y: R0 },
    V: { plot: { w: 1000, h: 600 }, bs: 10, X: m => (m - 420) * 2, Y: p => (21100 - p) * 2 }, ANSWER: zones,
  }, over);
  E.fetch = u => { asked.push(u); return Promise.resolve({ json: () => Promise.resolve({ zones: JSON.parse(JSON.stringify(E.ANSWER)) }) }); };
  let renders = 0;
  const names = Object.keys(E).filter(k => k !== 'ANSWER');
  const M = new Function(...names, 'render', src + '\nreturn {drawRiz, drawRizDigits, rizZones, RIZ};')(...names.map(k => E[k]), () => { renders++; });
  const c = new Proxy(pen, { get: (t, k) => k in t ? t[k] : k === 'measureText' ? s => ({ width: s.length * parseFloat(t.font.split(' ')[1]) * 0.6 }) : (...a) => calls.push(Object.assign({ f: k, a }, { stroke: t.strokeStyle, fill: t.fillStyle, lw: t.lineWidth, font: t.font, align: t.textAlign })), set: (t, k, v) => { t[k] = v; return true; } });
  const all = f => calls.filter(q => q.f === f);
  return { E, M, c, calls, asked, all, renders: () => renders };
}
const bars = t => [{ t: t - 5 }, { t }];
const ctxOf = (over = {}) => Object.assign({ live: true, D: { iso: '2026-12-18', bars: bars(600) } }, over), ctx = ctxOf();
const tick = () => new Promise(r => setTimeout(r, 0));
const drawn = async (zones, over, cx = ctx) => { const T = env(zones, over); T.M.drawRiz(T.c, cx); await tick(); await tick(); T.calls.length = 0; T.M.drawRiz(T.c, cx); T.M.drawRizDigits(T.c, cx); return T; };

// ---------- the read ----------
let T = env([zone(21010, 21000, 480)]);
T.M.drawRiz(T.c, ctx);
ck(T.asked.length === 1 && T.asked[0] === '/api/riz?instrument=NQ&day=2026-12-18&prev=2026-12-17', 'asks for the instrument, the live day and the trading day before it');
await tick(); await tick();
ck(T.renders() === 1, 'redraws once the zones arrive');
T.M.drawRiz(T.c, ctx); ck(T.asked.length === 1, 'no new read within 10 s');
T.M.RIZ.at -= 11000; T.M.drawRiz(T.c, ctx); ck(T.asked.length === 2, 'a new read after 10 s');
await tick(); await tick(); ck(T.renders() === 1, 'the same zones do not redraw the page');
T.E.ANSWER = []; T.M.RIZ.at -= 11000; T.M.drawRiz(T.c, ctx); await tick(); await tick();
ck(T.renders() === 2 && T.M.RIZ.zones.length === 0, 'a zone gone from TradingView is gone here at the next read');
T = await drawn([zone(21010, 21000, 480)]);
T.M.drawRiz(T.c, ctxOf({ D: { iso: '2026-12-19', bars: bars(600) } }));
ck(T.M.RIZ.zones.length === 0 && T.asked.length === 2, 'a new day starts empty and asks again');

// ---------- the frame, by TradingView's rules ----------
T = await drawn([zone(21010, 21000, 482), zone(20900, 20890, -300), zone(20880, 20870, null, [], { fill: null }), zone(25000, 24990, 500)]);
let S = T.all('strokeRect'), F = T.all('fillRect');
ck(S.length === 3 && F.length === 2, 'the zones in the price range drawn, the one above the chart not; a fill only where there is one');
ck(S.every(q => q.lw === 2 && q.stroke === Y), 'the frame: 3 px of TradingView × 0.763 = 2 screen pixels, in its colour');
const [x, y, w, h] = S[0].a;
ck(x === Math.round((482.5 - 420) * 2 * R0) && x + w > 1200, 'the left side in the middle of the first candle (its M5), the right side outside the plot');
ck(y === 216 && y + h === 240, 'centred on the zone\'s top and bottom');
ck(F[0].fill === FILL && F[0].a[0] === x - 1 && F[0].a[1] === y - 1 && F[0].a[2] === w + 2 && F[0].a[3] === h + 2, 'the fill, in its own colour, reaches the outer edge of the frame');
ck(S[1].a[0] <= -2 && S[1].a[0] + S[1].a[2] > 1200 && S[2].a[0] <= -2, 'a zone begun before the chart, or before the candles of TradingView, has no sides at all');
const WL = 'rgba(255,255,255,0.549)', WD = 'rgba(255,255,255,1.000)';
T = await drawn([zone(21010, 21000, 482, [cap('46', 6, { col: WD, px: 20 })], { line: WL, lw: 1 })]);
ck(T.all('strokeRect')[0].stroke === WL && T.all('strokeRect')[0].lw === 1 && T.all('fillText')[0].fill === WD, 'a white one: its white frame, one pixel, and white digits');
T = await drawn([zone(21010, 21000, 480, [], { dpr: 1.25 }), zone(20900, 20890, 480, [], { dpr: 1.25, lw: 1, ls: 'dsh' })]); S = T.all('strokeRect');
ck(S[0].lw === 3 && S[0].a[1] === 216.5 && S[1].lw === 1, 'on a window scaled up the width is rounded down, an odd one stands on half pixels');
ck(JSON.stringify(T.all('setLineDash').map(q => q.a[0])) === '[[],[5,6]]', 'solid and dashed as there');
ck(T.all('setTransform').every(q => q.a.join() === '1,0,0,1,0,0') && T.all('save').length === T.all('restore').length, 'drawn in screen pixels, the page\'s own state given back');

// ---------- the digits ----------
const D = T2 => T2.all('fillText').map(q => ({ t: q.a[0], x: q.a[1], y: q.a[2], w: q.a[0].length * parseFloat(q.font.split(' ')[1]) * 0.6, font: q.font, col: q.fill, align: q.align }));
const last = (602.5 - 420) * 2 * R0, h36 = 36 * 0.763, at = k => last + 10 * R0 * k - (1 + 12) * 0.763;
T = await drawn([zone(21010, 21000, 480, [cap('20', 6)]), zone(20950, 20940, 480, [cap('2ч46м', 12, { bold: false })])]);
let d = D(T);
const g = t => d.find(q => q.t === t), left = q => q.x - q.w;
ck(d.length === 2 && near(g('20').x, at(6)) && near(g('2ч46м').x, at(12)) && d.every(q => q.align === 'right'), 'they end as many candles after the last one as on TradingView, less its margin');
ck(near(g('20').y, 228 + 0.05 * h36) && near(g('2ч46м').y, 372 + 0.05 * h36), 'on the middle of the zone');
ck(g('20').font === `700 ${h36}px 'Trebuchet MS', Roboto, Ubuntu, sans-serif` && g('2ч46м').font.startsWith('400 ') && d.every(q => q.col === Y), 'TradingView\'s font, size, weight and colour');
T = await drawn([zone(21010, 21000, 480, [cap('46', -6)])]);
ck(near(D(T)[0].x, at(-6)), 'digits RIZ writes before the last candle stay there');
const narrow = { V: { plot: { w: 1000, h: 600 }, bs: 1.2, X: m => (m - 420) * 0.24, Y: p => (21100 - p) * 2 } }, ln = (602.5 - 420) * 0.24 * R0;
T = await drawn([zone(21010, 21000, 480, [cap('A1', 12), cap('B2', 6), cap('C3', 0)]), zone(20900, 20890, 480, [cap('E5', 6)])], narrow);
d = D(T);
ck(left(g('E5')) >= ln + 1.2 * R0 / 2 - 1e-9 && left(g('B2')) > ln, 'candles narrower than there: the digits still stand after the last one');
ck(g('C3').x < left(g('B2')) && g('B2').x < left(g('A1')), 'digits of one height side by side, in the order of TradingView');
T = await drawn([zone(21010, 21000, 480, [cap('20', 6)]), zone(20950, 20940, 480, [cap('46', 6)])], {}, ctxOf({ D: { iso: '2026-12-18', bars: bars(900) } }));
d = D(T); ck(d.every(q => q.x === 1000 * R0 - 2), 'the last candle at the right edge or beyond it: the digits stay in sight');
T.M.RIZ.names = [{ y: (21100 - 21006) * 2, h: 12, x: 900 }]; T.calls.length = 0; T.M.drawRizDigits(T.c, ctxOf({ D: { iso: '2026-12-18', bars: bars(900) } })); d = D(T);
ck(near(g('20').x, 900 * R0 - h36 / 4) && g('46').x === 1000 * R0 - 2, 'and before the name of a line at the same height; another height does not move them');
T.M.RIZ.names = [{ y: (21100 - 21006) * 2, h: 12, x: 900 }]; T.calls.length = 0; T.M.drawRizDigits(T.c, ctx); d = D(T);
ck(near(g('20').x, at(6)), 'a name to their right leaves them in their place');
T = await drawn([zone(21110, 21101, 480, [cap('20', 6)])]);
ck(D(T).length === 0, 'the middle of the zone outside the chart: no digits');

// ---------- when nothing is shown ----------
for (const [over, cx, name] of [
  [{ A: { src: 'hist', inst: 'NQ', day: {} } }, ctx, 'a day of the history'],
  [{}, ctxOf({ live: false }), 'a replayed slice of today'],
  [{ st: { L: { riz: false } } }, ctx, 'the layer switched off'],
]) { T = env([zone(21010, 21000, 480, [cap('20', 6)])], over); T.M.drawRiz(T.c, cx); T.M.drawRizDigits(T.c, cx); await tick(); ck(T.asked.length === 0 && !T.all('strokeRect').length && !T.all('fillText').length, name + ': nothing asked, nothing drawn'); }

// ---------- the reader's in-page expression ----------
{
  const { EXPR } = await import(new URL('../lab/tv_riz.mjs', import.meta.url).href);
  const LAST = 500, val = v => ({ value: () => v });
  // a RIZ study: [y1, y2, x1 as a candle, x2 as a candle, more fields]
  const study = (name, boxes, { visible = true, status = 2, margin = 7 } = {}) => {
    const ix = [], put = i => ix.push(i) - 1;
    return { metaInfo: () => ({ description: name, inputs: [{ id: 'in_9', name: 'Смещение текста на живом крае (баров)' }] }), status: () => ({ type: status }),
      properties: () => ({ visible: val(visible), inputs: { in_9: val(margin) } }),
      _graphics: { _primitivesCollection: { dwgboxes: new Map([['boxes', new Map([[false, { _primitivesDataById: new Map(boxes.map(([y1, y2, a, b, o], i) => [i, Object.assign({ id: i, y1, y2, x1: put(a), x2: put(b), t: '', c: -5, extra: {} }, o)])) }]])]]) }, _indexes: ix } };
  };
  const chart = (feed, sources, interval = '5') => ({ model: () => ({ model: () => ({ mainSeries: () => ({ symbolInfo: () => ({ pro_name: feed }), interval: () => interval, bars: () => ({ valueAt: i => i >= 0 && i <= LAST ? [1766066400 + i * 300, 1, 1, 1, 1] : null }) }), dataSources: () => sources }) }) });
  const read = (...charts) => { globalThis.devicePixelRatio = 0.763; globalThis.window = { TradingViewApi: { _chartWidgetCollection: { getAll: () => charts } } }; return (0, eval)(EXPR); };
  const v97 = edge => study('RIZ v9.7 MTF', [[2, 1, 400, 401], [2, 1, 397, edge - 3, { t: '20' }], [2.5, 1.5, 397, edge - 9, { t: '46' }], [3, 3, 397, edge - 2, { t: 'PDH' }], [9, 8, -2000000, -2000000]]);
  const other = { metaInfo: () => ({ description: '90min Cycle Extremes' }), _graphics: {} };
  let out = read(chart('CME_MINI:MNQ1!', [v97(LAST + 9), study('RIZ BLUE v1.0', [], { visible: false }), other]), chart('NYMEX:CL1!', [v97(LAST + 9)]), chart('CME_MINI:NQZ2026', [v97(LAST + 9)]));
  ck(out.length === 2 && out[0].instrument === 'NQ' && out[0].continuous && !out[1].continuous && out[1].pane === 2, 'reader: NQ charts, micro and contract, taken; CL left');
  ck(out.every(p => p.study === 'RIZ v9.7 MTF' && p.dpr === 0.763 && p.interval === '5' && p.ready), 'reader: a hidden RIZ and other scripts are not read; the window\'s scale comes along');
  const b = out[0].boxes;
  ck(b[0]._t1 === 1766066400 + 400 * 300 && b[4]._t1 === null && !('extra' in b[0]) && b[0].c === -5, 'reader: the first candle\'s time, none before the loaded candles; only plain fields copied');
  ck(b[1]._k === 6 && b[2]._k === 0, 'reader: the digits\' place in candles after the last one');
  const only = (edge, ...l) => read(chart('CME_MINI:NQ1!', [study('RIZ v9.7 MTF', l.map(([d, o]) => [2, o ? 2 : 1, 397, edge - d, { t: o || '20' }]))]))[0].boxes.map(q => q._k).join();
  ck(only(LAST + 9, [3], [9]) === '6,0' && only(LAST + 9, [9], [2, 'PDH']) === '0,7', 'reader: without names of lines the first digits are the reference, with them the names');
  const later = read(chart('CME_MINI:NQ1!', [v97(LAST - 4)]))[0].boxes;
  ck(later[1]._k === 6 && later[2]._k === 0, 'reader: the same while the script still holds them elsewhere (just after a new candle, scrolled back)');
  const blue = (edge, margin) => read(chart('CME_MINI:NQ1!', [study('RIZ BLUE v1.0', [[2, 1, 397, edge, { t: '38' }], [2, 1.5, 397, edge - 6, { t: '40' }]], { margin })]))[0].boxes.map(q => q._k);
  ck(blue(LAST + 12, 10).join() === '12,6' && blue(LAST - 1, 10).join() === '12,6' && blue(LAST + 9, 7).join() === '9,3', 'reader: RIZ BLUE by its own margin on each chart');
  ck(read(chart('CME_MINI:NQ1!', [study('RIZ v9.7 MTF', [], { status: 1 })]))[0].ready === false, 'reader: a chart that is still loading says so');
  ck(read({ model: () => { throw new Error('gone'); } }, chart('CME_MINI:ES1!', [v97(LAST + 9)])).length === 1, 'reader: one broken chart does not hide the others');
}
console.log('ALL GOOD', checks.length);
