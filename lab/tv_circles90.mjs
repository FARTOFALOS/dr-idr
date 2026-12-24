// Passive read of script 90's 3-6-9 circles (green entry / red exit / grey) from TradingView Desktop (operator 27.11.2026:
// «кружки как на TradingView, голосом»). Never activates or modifies a chart. Prints JSON:
// {success, circles:[{instrument, color:'green'|'red'|'grey', active, price, time, target, pane, interval}],
//  skipped:[{target, pane, instrument, interval}], panes:[{target, pane, instrument, interval}]}
// skipped (17.12.2026): a pane of «90» still recalculating, read again by circles90.py instead of being silently absent
// until the next scheduled read. panes (17.12.2026): every pane carrying «90», read or skipped, so circles90.py knows
// that an instrument has a 1m pane even when that pane shows no green.
// A pane counts when it shows NQ1!/ES1!/YM1! (CME_MINI / CBOT_MINI) on 1m or 5m and has the study «90min Cycle Extremes…».
import {pathToFileURL} from 'node:url';
import {homedir} from 'node:os';
import {join} from 'node:path';
const EXPR = `(() => {
 const want={'CME_MINI:NQ1!':'NQ','CME_MINI:ES1!':'ES','CBOT_MINI:YM1!':'YM'}, out=[], skipped=[], panes=[];
 try { const ws=window.TradingViewApi._chartWidgetCollection.getAll();
  for(let k=0;k<ws.length;k++) try {
   const m=ws[k].model().model(), ms=m.mainSeries(), si=ms.symbolInfo(), interval=String(ms.interval());
   const feed=si&&String(si.pro_name||si.full_name||''); const inst=want[feed];
   if(!inst||!['1','5'].includes(interval)) continue;
   const s=m.dataSources().find(x=>{try{return String(x.metaInfo().description).startsWith('90min Cycle Extremes')}catch(e){return false}});
   if(!s) continue;
   panes.push({pane:k, instrument:inst, interval});
   if(!s._graphics||!s.isCompleted()){ skipped.push({pane:k, instrument:inst, interval}); continue; }
   const ix=s._graphics._indexes, b=ms.bars();
   s._graphics._primitivesCollection.dwglabels.get('labels').get(false)._primitivesDataById.forEach(v=>{
    if(v.st!=='cir') return; const bi=ix[v.x]; if(bi===undefined||bi<-1000000) return; const bar=b.valueAt(bi); if(!bar) return;
    const ci=v.ci>>>0, a=ci>>>24, bl=(ci>>>16)&255, g=(ci>>>8)&255, r=ci&255;
    const grey=Math.abs(r-g)<24&&Math.abs(g-bl)<24, color=grey?'grey':(g>r?'green':'red');
    out.push({instrument:inst, color, active:a>=250&&!grey, price:v.y, time:bar[0], pane:k, interval});
   });
  } catch(_){}
 } catch(_){}
 return {out, skipped, panes}; })()`;
let conn;
try {
 conn=await import(pathToFileURL(join(process.env.TV_MCP_DIR||join(homedir(),'Claude','tradingview-mcp'),'src','connection.js')).href);
 const targets=await(await fetch(`http://${conn.CDP_HOST}:${conn.CDP_PORT}/json/list`)).json();
 const circles=[], skipped=[], panes=[], seen=new Set();
 for(const t of targets){
  if(t.type!=='page'||!/tradingview\.com\/chart/i.test(t.url||'')) continue;
  try { await conn.reconnectTo(t.id);
   const r=await conn.evaluate(EXPR)||{out:[],skipped:[],panes:[]};
   for(const p of r.skipped||[]) skipped.push({...p, target:t.id});
   for(const p of r.panes||[]) panes.push({...p, target:t.id});
   for(const c of r.out||[]){ c.target=t.id; const key=[c.instrument,c.color,c.active,c.price,c.time,c.target,c.pane].join('|'); if(!seen.has(key)){seen.add(key); circles.push(c);} }
  } catch(_){}
 }
 console.log(JSON.stringify({success:true, circles, skipped, panes}));
} catch(e){ console.log(JSON.stringify({success:false, error:String(e.message||e), circles:[]})); }
finally { if(conn) await conn.disconnect().catch(()=>{}); }
