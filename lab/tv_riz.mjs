// RIZ boxes for screen 23.5 (operator 18.12.2026: «когда на TradingView есть валидные жёлтые боксы с жёлтыми цифрами …
// 3х или 4х … чтобы оно в точности дублировалось на 23.5 и постоянно там в активном дне висело»; 19.12: «он их должен в
// точности так рисовать, как в TradingView отрисовываются»).
// ONLY READS TradingView Desktop over CDP (as lab/tv_circles90.mjs): never activates, switches or changes a chart, a
// layout or a study; the RIZ scripts and the layout RIZ are never touched (docs/STACK-23-5.md §6.2, §6.8).
// What it reads: on every pane that shows NQ / ES / YM (continuous 1! or a contract, full or micro), every VISIBLE study
// whose name starts with «RIZ» (RIZ v9.x, RIZ BLUE, RIZ … dark): the boxes it has drawn, as the plain fields TradingView
// keeps for them (numbers, strings, booleans; nothing else). Which of them are the strong RIZ, yellow and white, is decided by
// lab/riz235.py (testable without TradingView). The fields, seen on his live charts on 23.12.2026:
//   y1 / y2 the prices · x1 / x2 numbers of entries in the study's _indexes (the bar; −2000000 = before the loaded
//   candles) · c / bc / tc colours of the frame, the fill, the text (32 bits: alpha, blue, green, red) · w / st width and
//   style of the frame ('sol' 'dsh' 'dot') · ex extend ('r' …) · t / ts / tfrm text, its size, 1 = bold.
// RIZ writes the digits as the text of a second, transparent box of the same top and bottom; it has no labels.
// Added here: _t1 = epoch s of the box's first candle (null: before the loaded candles, TradingView draws it from the
// left edge); _k (text boxes) = where the digits end, in candles from the last one.
// Prints one JSON line: {success, missed:[window], panes:[{target, pane, instrument, continuous, feed, interval, study,
// ready, dpr, boxes:[…]}]}.
// node tv_riz.mjs [--dump]   (--dump also prints the first boxes of each study, to check the field names on a live chart)
import {pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import {join} from 'node:path';

export const EXPR = `(() => {
 const out=[], inst=f=>{const m=/(?:^|:)M?(NQ|ES|YM)(1!|[FGHJKMNQUVXZ]\\d{2,4})$/.exec(f||'');return m?{inst:m[1],cont:m[2]==='1!'}:null;};
 const plain=v=>{const o={};for(const k of Object.keys(v)){const x=v[k];if(typeof x==='number'||typeof x==='string'||typeof x==='boolean')o[k]=x;}return o;};
 try { const ws=window.TradingViewApi._chartWidgetCollection.getAll();
  for(let k=0;k<ws.length;k++) try {
   const m=ws[k].model().model(), ms=m.mainSeries(), si=ms.symbolInfo(), interval=String(ms.interval());
   const feed=si&&String(si.pro_name||si.full_name||si.ticker||''), I=inst(feed); if(!I) continue;
   const b=ms.bars();
   for(const s of m.dataSources()) try {
    const mi=s.metaInfo&&s.metaInfo(), name=String(mi&&(mi.description||mi.shortDescription)||'');
    if(!/^RIZ/i.test(name)||!s._graphics) continue;
    let vis=true; try{ if(s.properties&&s.properties().visible) vis=!!s.properties().visible.value(); }catch(_){}
    if(!vis) continue;                                     // a hidden study: the operator does not see its boxes
    const pc=s._graphics._primitivesCollection, ix=s._graphics._indexes, boxes=[];
    const barOf=x=>{const i=ix&&ix[x];return Number.isFinite(i)&&i>-1e6?i:null;};
    const tOf=x=>{const i=barOf(x),v=i===null?null:b.valueAt(i);return v?v[0]:null;};
    // RIZ writes the digits margin + 2 candles after the last one and a neighbour's 6 candles further left; the margin is
    // an input and differs between his charts (7 and 10 on 23.12). Scrolled back, and for a second or two after every new
    // candle, it stands them elsewhere: so the place is taken from the script's own reference point (the names of its
    // lines end 2 candles before it, the digits of the first zone at it in RIZ BLUE, 3 candles before it in RIZ v9.x).
    let margin=7; try{const q=(mi.inputs||[]).find(i=>/^Смещение текста/i.test(i.name||'')),v=q&&s.properties().inputs[q.id].value();if(Number.isFinite(v))margin=v;}catch(_){}
    const kOf=(P)=>{const at=(f,d)=>P.filter(p=>p.t&&f(p)).map(p=>barOf(p.x2)).filter(i=>i!==null).map(i=>i+d);
     const L=at(p=>p.y1===p.y2,2), Z=at(p=>p.y1!==p.y2,/BLUE/i.test(name)?0:3), edge=Math.max(...(L.length?L:Z));
     for(const p of P)if(p.t){const i=barOf(p.x2);p._k=margin+2-(i===null?0:Math.max(0,edge-i));}};
    try{const o=pc&&pc.dwgboxes&&pc.dwgboxes.get('boxes'),cl=o&&o.get(false);if(cl&&cl._primitivesDataById)cl._primitivesDataById.forEach(v=>{const p=plain(v);p._t1=tOf(v.x1);boxes.push(p);});kOf(boxes);}catch(_){}
    let ready=true; try{ready=s.status().type===2;}catch(_){}      // 2 = completed; while a chart loads its RIZ is empty
    out.push({pane:k, instrument:I.inst, continuous:I.cont, feed, interval, study:name, ready, dpr:devicePixelRatio, boxes});
   } catch(_){}
  } catch(_){}
 } catch(_){}
 return out; })()`;

const main = async () => {
 const dump = process.argv.includes('--dump');
 let conn;
 try {
  conn = await import(pathToFileURL(join(process.env.TV_MCP_DIR || join(homedir(), 'Claude', 'tradingview-mcp'), 'src', 'connection.js')).href);
  const targets = await (await fetch(`http://${conn.CDP_HOST}:${conn.CDP_PORT}/json/list`, {signal: AbortSignal.timeout(3000)})).json();
  const panes = [], missed = [];
  for (const t of targets) {
   if (t.type !== 'page' || !/tradingview\.com\/chart/i.test(t.url || '')) continue;
   try { await conn.reconnectTo(t.id); for (const p of await conn.evaluate(EXPR) || []) panes.push(Object.assign({target: t.id}, p)); } catch (_) { missed.push(t.id); /* next window */ }
  }
  const res = {success: true, read_at: Math.round(Date.now() / 1000), missed, panes};
  if (dump) res.sample = panes.map(p => ({instrument: p.instrument, interval: p.interval, study: p.study, box: p.boxes.slice(0, 3), digits: p.boxes.filter(b => b.t).slice(0, 3)}));
  console.log(JSON.stringify(res));
 } catch (e) {
  console.log(JSON.stringify({success: false, error: String(e.message || e), missed: [], panes: []}));
 } finally { if (conn) await conn.disconnect().catch(() => {}); }
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
