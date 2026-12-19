// RIZ boxes for screen 23.5 (operator 18.12.2026: «когда на TradingView есть валидные жёлтые боксы с жёлтыми цифрами …
// 3х или 4х … чтобы оно в точности дублировалось на 23.5 и постоянно там в активном дне висело»).
// ONLY READS TradingView Desktop over CDP (as lab/tv_circles90.mjs): never activates, switches or changes a chart, a
// layout or a study; the RIZ scripts and the layout RIZ are never touched (docs/STACK-23-5.md §6.2, §6.8).
// What it reads: on every pane that shows NQ / ES / YM (continuous 1! or a contract, full or micro), every VISIBLE study
// whose name starts with «RIZ» (RIZ v9.x, RIZ BLUE, RIZ … dark): the primitives it has drawn — boxes, labels — as the
// plain fields TradingView keeps for them (numbers, strings, booleans; nothing else), with the box's time edges
// resolved to epoch seconds. Which of them are the yellow RIZ is decided by lab/riz235.py (testable without TradingView).
// Prints one JSON line: {success, panes:[{instrument, feed, interval, pane, study, boxes:[…], labels:[…]}]}.
// node tv_riz.mjs [--dump]   (--dump also prints the first fields of each kind, to check the field names on a live chart)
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
   // a pine x is a bar index of the script (xloc.bar_index) mapped through _indexes, or a time in ms (xloc.bar_time)
   const tOf=(x,ix)=>{if(!Number.isFinite(x))return null;if(x>1e11)return Math.round(x/1000);const bi=ix&&ix[x];if(bi===undefined||bi===null||bi<-1e6)return null;const v=b.valueAt(bi);return v?v[0]:null;};
   for(const s of m.dataSources()) try {
    const mi=s.metaInfo&&s.metaInfo(), name=String(mi&&(mi.description||mi.shortDescription)||'');
    if(!/^RIZ/i.test(name)||!s._graphics) continue;
    let vis=true; try{ if(s.properties&&s.properties().visible) vis=!!s.properties().visible.value(); }catch(_){}
    if(!vis) continue;                                     // a hidden study: the operator does not see its boxes
    const pc=s._graphics._primitivesCollection, ix=s._graphics._indexes, boxes=[], labels=[];
    const each=(grp,key,fn)=>{try{const o=pc&&pc[grp]&&pc[grp].get(key),cl=o&&o.get(false);if(cl&&cl._primitivesDataById)cl._primitivesDataById.forEach(v=>fn(v));}catch(_){}};
    each('dwgboxes','boxes',v=>{const p=plain(v);p._t1=tOf(v.x1,ix);p._t2=tOf(v.x2,ix);boxes.push(p);});
    each('dwglabels','labels',v=>{const p=plain(v);p._t=tOf(v.x,ix);labels.push(p);});
    out.push({instrument:I.inst, continuous:I.cont, feed, interval, pane:k, study:name, boxes, labels});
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
  const panes = [];
  for (const t of targets) {
   if (t.type !== 'page' || !/tradingview\.com\/chart/i.test(t.url || '')) continue;
   try { await conn.reconnectTo(t.id); for (const p of await conn.evaluate(EXPR) || []) panes.push(Object.assign({target: t.id}, p)); } catch (_) { /* next window */ }
  }
  const res = {success: true, read_at: Math.round(Date.now() / 1000), panes};
  if (dump) res.sample = panes.map(p => ({instrument: p.instrument, interval: p.interval, study: p.study, box: p.boxes.slice(0, 3), label: p.labels.slice(0, 3)}));
  console.log(JSON.stringify(res));
 } catch (e) {
  console.log(JSON.stringify({success: false, error: String(e.message || e), panes: []}));
 } finally { if (conn) await conn.disconnect().catch(() => {}); }
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
