// «Кластеры DR» for 23.5 (operator 09.12.2026: a switch with an eye on 23.5 that, as the TradingView script of the same
// name, hides the rest and shows the clusters in the same colours). This reader only READS from TradingView:
//   - the inputs of the «Кластеры DR» instance on his layout (days back, which sessions, colour, extend), through the
//     public study API (getInputValues), on a pane of this instrument when there is one;
//   - M5 candles through TradingView's data channel (one private series session, read once and deleted — the same door
//     the live candles of 23.5 come through when no pane is on M5, lab/tv_passive.mjs).
// 28.12: the candles are asked contract-adjusted, as his charts show them (docs/STACK-23-5.md §6.1). Without it every band
// older than the last roll stood off his TradingView by the roll gap (NQ 271.5, ES 62.5, YM 396 points on 14.12.2026).
// The bands themselves are counted by lab/clusters235.py with the script's own rules.
// 09.12 (later): the first version ran the script itself in a private session (createStudy); afterwards the left NQ pane
// of BASE was found rebuilt with a duplicate hidden «Кластеры DR». The cause was not proven, but no study is created in
// TradingView any more: only series and input reads. Usage: node tv_clusters.mjs <TV symbol>; prints one JSON line.
import {pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import {join} from 'node:path';

const INPUTS = symbol => `(() => {
  const a=window.TradingViewApi; if(!a||!a.chartsCount)return null;
  let best=null;
  for(let p=0;p<a.chartsCount();p++){ let ch; try{ch=a.chart(p);}catch(e){continue;}
   for(const s of ch.getAllStudies()){ if(!/^Кластеры DR/.test(s.name))continue;
    const x=ch.getStudyById(s.id), info=x.getInputsInfo(), vals=x.getInputValues(), v={};
    for(const i of info){const q=vals.find(w=>w.id===i.id); if(q)v[i.name]=q.value;}
    const same=ch.symbol()===${JSON.stringify(symbol)};
    if(!best||(same&&!best.same))best={same,v};
   } }
  return best;
})()`;

const BARS = (symbol, n) => `(async () => {
  const ca=window.TradingViewApi&&window.TradingViewApi._chartApiInstance; if(!ca)return {error:'нет канала данных'};
  const sid='drlab_cl_'+Math.random().toString(36).slice(2,10), got=new Map(); let done=false;
  try{
   ca.createSession(sid,{onMessage:()=>{}});
   await ca.chartCreateSession(sid,'');
   ca.resolveSymbol(sid,'sds_sym_1','='+JSON.stringify({symbol:${JSON.stringify(symbol)},adjustment:'splits',session:'extended',backadjustment:'default'}),()=>{});
   ca.createSeries(sid,'sds_1','s1','sds_sym_1','5',${n},null,m=>{
    const x=m&&(m.method?m:m.m)||m;
    if(x&&x.method==='data_update'){const d=Array.isArray(x.params)?(x.params[1]||x.params[0]):x.params;const plots=d&&(d.plots||(d.sds_1&&d.sds_1.s));
     if(Array.isArray(plots))for(const p of plots){const v=p.value||p.v;if(v)got.set(v[0],[v[0],v[1],v[2],v[3],v[4]]);}}
    else if(x&&(x.method==='series_completed'||x.method==='series_error'))done=true;
   });
   const t0=Date.now(); while(!done&&Date.now()-t0<15000)await new Promise(r=>setTimeout(r,100));
  } finally { try{ca.chartDeleteSession(sid);}catch(_){} try{ca.removeSession(sid);}catch(_){} }
  return {bars:[...got.values()].sort((a,b)=>a[0]-b[0])};
})()`;

const main = async () => {
 let conn;
 try {
  const symbol = process.argv[2];
  if (!symbol) throw new Error('symbol required');
  conn = await import(pathToFileURL(join(process.env.TV_MCP_DIR || join(homedir(), 'Claude', 'tradingview-mcp'), 'src', 'connection.js')).href);
  const targets = await (await fetch(`http://${conn.CDP_HOST}:${conn.CDP_PORT}/json/list`, {signal: AbortSignal.timeout(3000)})).json();
  const pages = targets.filter(t => t.type === 'page' && /tradingview\.com\/chart/i.test(t.url || ''));
  let inp = null, page = null;
  for (const t of pages) {          // reads only: the inputs of the instance, a pane of this symbol first
   try { await conn.reconnectTo(t.id); const r = await conn.evaluate(INPUTS(symbol)); if (r && (!inp || (r.same && !inp.same))) { inp = r; page = t.id; } } catch (_) { /* next window */ }
   if (inp && inp.same) break;
  }
  if (!inp) { console.log(JSON.stringify({success: false, error: 'на графиках TradingView нет скрипта «Кластеры DR»'})); return; }
  const v = inp.v, days = +v['Сколько торговых дней назад'] || 15;
  const n = Math.min(20000, Math.max(9000, Math.round((days * 1.45 + 6) * 288)));   // 9000 M5 ≈ 6 weeks: 23.5 groups up to 3 weeks back (operator 10.12)
  await conn.reconnectTo(page);
  const r = await conn.evaluate(BARS(symbol, n), {awaitPromise: true});
  if (!r || r.error || !Array.isArray(r.bars) || r.bars.length < 50) { console.log(JSON.stringify({success: false, error: (r && r.error) || 'TradingView не отдал свечи M5'})); return; }
  console.log(JSON.stringify({success: true, symbol, from_pane: inp.same ? 'этот инструмент' : 'другой инструмент',
   inputs: {days, rdr: v['RDR 09:30'] !== false, odr: v['ODR 03:00'] !== false, adr: v['ADR 19:30'] !== false,
    today: v['Сегодняшние законченные сессии тоже'] !== false, color: String(v['Цвет полосы'] || 'rgba(61, 123, 255, 0.14)'),
    infinite: v['Тянуть через весь график (влево и вправо)'] !== false},
   bars: r.bars}));
 } catch (e) {
  console.log(JSON.stringify({success: false, error: String(e.message || e)}));
 } finally { if (conn) await conn.disconnect().catch(() => {}); }
};
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
