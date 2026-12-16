// Only read: never activate, switch or modify a TradingView chart. CDP attachment does not activate a tab.
const REFS_JS = `(w)=>{const refs={};
    try{for(const s of w.model().model().dataSources()){const m=s.metaInfo&&s.metaInfo(),nm=m&&(m.description||m.shortDescription)||'';
     if(nm.indexOf('90min')<0)continue;const pc=s._graphics&&s._graphics._primitivesCollection,o=pc&&pc.dwglabels&&pc.dwglabels.get('labels'),cl=o&&o.get(false);
     if(cl&&cl._primitivesDataById)cl._primitivesDataById.forEach(v=>{if(['PDH','PDL','PWH','PWL','PMH','PML','8:30','9:30'].includes(v.t)&&Number.isFinite(v.y))refs[v.t]=v.y;});
     if(Object.keys(refs).length)break;}}catch(_){}
    return refs;}`;
export function paneExpression(symbol, count, need5 = false) {
 return `(() => {
  const out=[], skip=[], wanted=${JSON.stringify(symbol)}, bare=wanted.split(':').pop(), refsOf=${REFS_JS};
  try { const ws=window.TradingViewApi._chartWidgetCollection.getAll();
   for(let k=0;k<ws.length;k++)try {
    const ms=ws[k].model().mainSeries(), si=ms.symbolInfo(), b=ms.bars(), interval=String(ms.interval());
    const feed=si&&String(si.pro_name||si.full_name||si.ticker||si.name||'');
    const mine=feed===wanted||feed===bare;
    // why a pane of the wanted symbol is not taken (operator 03.12: «почему оно не отдаёт?») — told in the error; the
    // levels script «90» draws on it are still read (a pane on the hour chart has them too)
    if(mine&&(!${JSON.stringify(need5 ? ['5'] : ['5','1'])}.includes(interval)||ms.isLoading()||!b||b.size()<50)){skip.push({why:interval+(ms.isLoading()?' грузится':'')+(!b||b.size()<50?' свечей '+(b?b.size():0):''),refs:refsOf(ws[k])});continue;}
    if(!si||!mine)continue;
    const bars=[],end=b.lastIndex();
    for(let i=Math.max(b.firstIndex(),end-${count}+1);i<=end;i++){const v=b.valueAt(i);if(v)bars.push([v[0],v[1],v[2],v[3],v[4]]);}
    // operator 02.12: the reference levels script «90» draws on this pane (PDH … PML, 8:30, 9:30), read as they are
    if(bars.length)out.push({feed,interval,pane:k,bars,refs:refsOf(ws[k])});
   }catch(_){}
  }catch(_){} return out.length?out:skip.length?[{skip}]:[];
 })()`;
}
// operator 03.12: «TradingView не отдал ES (60)» — the operator looks at ES on the hour chart, and no ES M1/M5 pane is
// open anywhere. TradingView's own data channel (the one its charts use) gives the candles of any symbol and timeframe
// without a chart: a session of our own, two series (M5 and, unless only M5 is wanted, M1), read once, then removed.
// No chart is opened, switched or changed.
export function apiExpression(symbol, count, need5 = false, only1 = false) {
 return `(async () => {
  const ca=window.TradingViewApi&&window.TradingViewApi._chartApiInstance; if(!ca)return {error:'нет канала данных'};
  const got={}, done={}, sids=[];
  const want=${JSON.stringify(only1 ? [['m1', '1']] : need5 ? [['m5', '5']] : [['m5', '5'], ['m1', '1']])};
  try{
   // one chart session per timeframe: a session carries one main series, as a chart does
   for(const [key,res] of want){
    const sid='drlab_'+key+'_'+Math.random().toString(36).slice(2,10); sids.push(sid);
    ca.createSession(sid,{onMessage:()=>{}});
    await ca.chartCreateSession(sid,'');
    ca.resolveSymbol(sid,'sds_sym_1','='+JSON.stringify({symbol:${JSON.stringify(symbol)},adjustment:'splits',session:'extended'}),()=>{});
    got[key]=new Map();
    ca.createSeries(sid,'sds_1','s1','sds_sym_1',res,${Math.min(count, 3000)},null,m=>{
     const x=m&&(m.method?m:m.m)||m;
     if(x&&x.method==='data_update'){const d=Array.isArray(x.params)?(x.params[1]||x.params[0]):x.params;const plots=d&&(d.plots||(d.sds_1&&d.sds_1.s));
      if(Array.isArray(plots))for(const p of plots){const v=p.value||p.v;if(v)got[key].set(v[0],[v[0],v[1],v[2],v[3],v[4]]);}}
     else if(x&&x.method==='series_completed')done[key]=true;
     else if(x&&x.method==='series_error')done[key]='error';
    });
   }
   const t0=Date.now();
   while(Date.now()-t0<7000&&!want.every(([k])=>done[k]))await new Promise(r=>setTimeout(r,100));
  }finally{for(const sid of sids){try{ca.chartDeleteSession(sid);}catch(_){} try{ca.removeSession(sid);}catch(_){}}}
  const arr=k=>[...(got[k]||new Map()).values()].sort((a,b)=>a[0]-b[0]);
  return {bars:arr('m5'),minute:arr('m1'),done};
 })()`;
}
async function readAll(conn, targets, symbol, count, need5, why, refsSeen) {
 const candidates=[];
 for(const t of targets){
  if(t.type!=='page'||!/tradingview\.com\/chart/i.test(t.url||''))continue;
  try{await conn.reconnectTo(t.id);
   for(const p of await conn.evaluate(paneExpression(symbol,count,need5))||[]){
    if(p.skip){for(const s of p.skip){why.push(s.why);if(s.refs&&Object.keys(s.refs).length)Object.assign(refsSeen,s.refs);}continue;}
    if(p.bars.every(b=>b.length===5&&b.every(Number.isFinite)))candidates.push({...p,target:t.id});}
  }catch(e){why.push('окно '+String(t.id).slice(0,4)+': '+String(e&&e.message||e).slice(0,60));}
 }
 return candidates;
}
export async function collectPassive(conn, targets, symbol, count, need5=false) {
 // operator 03.12: «TradingView не отдал ES» came and went — a pane loading for a moment (new data, a script recalculated)
 // or a window that did not answer once. One more read after 1.5 s before saying so, and the cause is told.
 const why=[], refsSeen={};
 let candidates=await readAll(conn,targets,symbol,count,need5,why,refsSeen);
 if(!candidates.length){await new Promise(r=>setTimeout(r,1500));why.length=0;candidates=await readAll(conn,targets,symbol,count,need5,why,refsSeen);}
 if(!candidates.length){
  // no ready pane (the symbol is on another timeframe or not open): TradingView's data channel, no chart touched
  for(const t of targets){
   if(t.type!=='page'||!/tradingview\.com\/chart/i.test(t.url||''))continue;
   try{await conn.reconnectTo(t.id);
    const r=await conn.evaluate(apiExpression(symbol,count,need5),{awaitPromise:true});
    const ok=a=>Array.isArray(a)&&a.length>=50&&a.every(b=>b.length===5&&b.every(Number.isFinite));
    if(r&&ok(r.bars))return {success:true,symbol,feed:symbol,interval:'5',pane:null,source:'tv-data-channel',bars:r.bars.slice(-count),
     ...(ok(r.minute)?{minute_bars:r.minute.slice(-count)}:{}),refs:refsSeen,switched:false,note:'без графика: '+why.slice(0,2).join('; ')};
    why.push('канал данных: '+(r&&r.error||'нет свечей'));
   }catch(e){why.push('канал данных: '+String(e&&e.message||e).slice(0,60));}
   break;
  }
 }
 const last = q => q.bars.at(-1)[0];
 const bucket = q => Math.floor(last(q)/300);
 candidates.sort((a,b)=>bucket(b)-bucket(a)||Number(b.interval)-Number(a.interval)||last(b)-last(a)||b.bars.length-a.bars.length);
 if(!candidates.length)return {success:false,switched:false,error:`Нет готовой панели ${symbol} ${need5?'M5':'M5/M1'} в открытых окнах TradingView${why.length?' ('+why.slice(0,3).join('; ')+')':''}. Графики не изменены.`};
 const m1=candidates.find(q=>q.interval==='1'&&bucket(q)>=bucket(candidates[0])-1);
 const withRefs=candidates.find(q=>q.refs&&Object.keys(q.refs).length);
 const out={success:true,symbol,...candidates[0],...(m1?{minute_bars:m1.bars}:{}),refs:(withRefs&&withRefs.refs)||refsSeen,switched:false};
 // operator 09.12 («голосовые к 1HH я сегодня не слышал», ES 1H): with the symbol on 5m (or an hour chart) and no 1m pane
 // open, the minutes were missing; the voice (1HH A / B, touches on the minute) saw them only once a 1m pane came back,
 // too late to be said. The minutes then come from TradingView's data channel, no chart touched.
 if(!m1&&!need5){
  const t=candidates[0].target&&targets.find(x=>x.id===candidates[0].target);
  try{await conn.reconnectTo(t?t.id:targets.find(x=>x.type==='page'&&/tradingview\.com\/chart/i.test(x.url||'')).id);
   const r=await conn.evaluate(apiExpression(symbol,Math.min(count,240),false,true),{awaitPromise:true});
   if(r&&Array.isArray(r.minute)&&r.minute.length>=10&&r.minute.every(b=>b.length===5&&b.every(Number.isFinite))){
    out.minute_bars=r.minute; out.minute_source='tv-data-channel';}
  }catch(_){}
 }
 return out;
}
