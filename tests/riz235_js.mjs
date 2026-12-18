// The page side of the yellow RIZ (design/sozvezdiya-23-5/src/riz235.js, operator 18.12.2026), without a browser: the
// module runs with stand-ins for the page's helpers and a fake canvas. Checks: live day only, the layer switch, a zone
// from its first candle to the right edge in TradingView's own colours, a zone that began before the chart from the left
// edge, its digits at the right on the middle of the zone, a zone outside the price range not drawn, the read every 10 s.
// node tests/riz235_js.mjs
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const src = fs.readFileSync(fileURLToPath(new URL('../design/sozvezdiya-23-5/src/riz235.js', import.meta.url)), 'utf8');
const checks = []; const ck = (ok, name) => { if (!ok) { console.log('FAIL ' + name); process.exit(1); } checks.push(name); console.log('PASS ' + name); };
const ZONES = [
  { hi: 21010, lo: 21000, m1: 480, text: '1/5/15', line: 'rgba(255,235,59,1.000)', fill: 'rgba(255,235,59,0.235)', textc: 'rgba(255,235,59,1.000)' },
  { hi: 20800, lo: 20790, m1: -300, text: '', line: 'rgba(255,214,0,1.000)', fill: null, textc: null },
  { hi: 25000, lo: 24990, m1: 600, text: '3X', line: 'rgba(255,235,59,1.000)', fill: null, textc: null },     // above the chart
];
function env(over = {}) {
  const calls = [], asked = [];
  const E = Object.assign({
    st: { L: { riz: true } }, A: { src: 'live', inst: 'NQ' }, FONT: 'sans', RENDERS: 0,
    V: { plot: { w: 1000, h: 600 }, X: m => (m - 420) * 2, Y: p => (21100 - p) * 2 },
    rgba: (h, a) => h + '/' + a, LW: w => w, pxX: x => x, pxY: y => y,
    fetch: u => { asked.push(u); return Promise.resolve({ json: () => Promise.resolve({ zones: ZONES }) }); },
  }, over);
  const f = new Function(...Object.keys(E), 'render', src + '\nreturn {drawRiz, rizTags, rizZones, RIZ};');
  const M = f(...Object.values(E), () => { E.RENDERS++; });
  const c = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => calls.push([k, ...a]), set: (t, k, v) => { t[k] = v; calls.push(['set ' + k, v]); return true; } });
  return { E, M, calls, asked, c };
}
const ctx = { D: { iso: '2026-12-18' } }, tick = () => new Promise(r => setTimeout(r, 0));

let T = env();
T.M.drawRiz(T.c, ctx);
ck(T.asked.length === 1 && T.asked[0] === '/api/riz?instrument=NQ&day=2026-12-18', 'asks the server for the instrument and the live day');
await tick(); await tick();
ck(T.E.RENDERS === 1, 'redraws once the zones arrive');
T.calls.length = 0; T.M.drawRiz(T.c, ctx);
const rects = T.calls.filter(q => q[0] === 'strokeRect'), fills = T.calls.filter(q => q[0] === 'fillRect');
ck(rects.length === 2, 'two zones in the price range drawn, the one above the chart not');
ck(rects[0][1] === 120 && rects[0][1] + rects[0][3] === 1000, 'a zone runs from its first candle to the right edge');
ck(rects[0][2] === 180 && rects[0][4] === 20, 'its top and bottom on its prices');
ck(rects[1][1] === 0 && rects[1][3] === 1000, 'a zone begun before the chart runs from the left edge');
ck(fills.length === 1 && T.calls.some(q => q[0] === 'set fillStyle' && q[1] === ZONES[0].fill), 'the fill is TradingView\'s own, only where it has one');
ck(T.calls.some(q => q[0] === 'set strokeStyle' && q[1] === ZONES[1].line), 'the border is TradingView\'s own colour');
const tags = T.M.rizTags(ctx);
ck(tags.length === 2 && tags[0].text === '1/5/15' && tags[0].y === 190 && tags[0].col === ZONES[0].textc, 'the digits at the middle of the zone in their yellow');
ck(tags[1].text === '3X' && tags[1].col === ZONES[2].line, 'digits without their own colour take the zone\'s');
T.M.drawRiz(T.c, ctx);
ck(T.asked.length === 1, 'no new read within 10 s');
T.M.RIZ.at -= 11000; T.M.drawRiz(T.c, ctx);
ck(T.asked.length === 2, 'a new read after 10 s');
await tick(); await tick();
ck(T.E.RENDERS === 1, 'the same zones do not redraw the page');

T = env({ A: { src: 'history', inst: 'NQ' } }); T.M.drawRiz(T.c, ctx);
ck(T.asked.length === 0 && T.M.rizTags(ctx).length === 0, 'a history day: nothing asked, nothing drawn');
T = env({ st: { L: { riz: false } } }); T.M.drawRiz(T.c, ctx);
ck(T.asked.length === 0, 'the layer switched off: nothing asked, nothing drawn');
T = env(); T.M.drawRiz(T.c, ctx); await tick(); await tick();
T.M.drawRiz(T.c, { D: { iso: '2026-12-19' } });
ck(T.M.RIZ.zones.length === 0 && T.asked.length === 2, 'a new day starts empty and asks again');

// the TradingView reader's in-page expression (lab/tv_riz.mjs) on a fake chart model: what it takes and what it leaves
{
  const R = await import(new URL('../lab/tv_riz.mjs', import.meta.url).href);
  const prim = arr => ({ get: () => ({ get: () => ({ _primitivesDataById: new Map(arr.map((v, i) => [i, v])) }) }) });
  const bars = { valueAt: i => [1766066400 + i * 60, 1, 1, 1, 1] };
  const riz = { metaInfo: () => ({ description: 'RIZ v9.7 v183' }), properties: () => ({ visible: { value: () => true } }),
    _graphics: { _indexes: { 5: 10 }, _primitivesCollection: { dwgboxes: prim([{ x1: 5, x2: 1766070000000, y1: 2, y2: 1, c: -5, t: '5/15', obj: {} }]), dwglabels: prim([{ x: 5, y: 1.5, t: '4X', tci: 7 }]) } } };
  const hidden = { metaInfo: () => ({ description: 'RIZ BLUE v16' }), properties: () => ({ visible: { value: () => false } }), _graphics: {} };
  const ninety = { metaInfo: () => ({ description: '90min Cycle Extremes' }), _graphics: {} };
  const pane = (feed, src) => ({ model: () => ({ model: () => ({ mainSeries: () => ({ symbolInfo: () => ({ pro_name: feed }), interval: () => '1', bars: () => bars }), dataSources: () => src }) }) });
  globalThis.window = { TradingViewApi: { _chartWidgetCollection: { getAll: () => [pane('CME_MINI:MNQ1!', [riz, hidden, ninety]), pane('NYMEX:CL1!', [riz]), pane('CME_MINI:NQZ2026', [riz])] } } };
  const out = (0, eval)(R.EXPR);
  ck(out.length === 2 && out[0].instrument === 'NQ' && out[0].continuous && out[1].instrument === 'NQ' && !out[1].continuous, 'reader: NQ panes (micro and contract) taken, CL left');
  ck(out.every(p => p.study === 'RIZ v9.7 v183'), 'reader: a hidden RIZ study and other scripts are not read');
  const b = out[0].boxes[0];
  ck(b._t1 === 1766067000 && b._t2 === 1766070000 && !('obj' in b) && b.t === '5/15' && b.c === -5, 'reader: a bar-index x and a time x resolved, only plain fields copied');
  ck(out[0].labels[0]._t === 1766067000 && out[0].labels[0].t === '4X', 'reader: labels with their text');
}
console.log('ALL GOOD', checks.length);
