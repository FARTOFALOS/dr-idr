// Screen 23.5 and the time x SD map (DR-LAB-TIME-SD-1.0).
//
// History. 22.10 the operator approved a time-first plan: the map of 23.5 drew time x SD cores of local pullbacks, and
// this file verified that page in detail (joint cells, TS passports, hovers, pins, areas). 26.10 the operator turned
// that map off: the main map of 23.5 is again the final R / X of every session; local pullbacks became the separate
// overlay «Съёмы лоу» (sweeps235.js); pullbacks.js has `pullbackMode = () => false`. 27.10 the map became one table
// time x SD (matrix235.js). The detailed checks of the retired page are in git history (tests/time_sd235_page.mjs at
// 7bb533e). The server-side release is still checked by tests/time_sd235.py and tests/time_sd235_routes.py.
//
// What this file checks now (test audit 02.12): the retired layer stays off on the real page, the main map is the
// table of final R / X, every number on it has its own verified passport, and the page throws nothing.
// node tests/time_sd235_page.mjs [http://127.0.0.1:8735]
import {startChrome,evaluate} from './trace_page.mjs';
const base=(process.argv[2]||'http://127.0.0.1:8735').replace(/\/$/,''),b=await startChrome(),checks=[],errors=[];
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const ck=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);console.log('PASS '+name);};
b.cdp.on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.exception?.description||e.exceptionDetails.text));
async function open(fragment){
 await b.cdp.send('Page.navigate',{url:'about:blank'});await b.cdp.send('Page.navigate',{url:base+'/23-5/'+fragment});
 for(let i=0;i<300;i++){
  const ok=await evaluate(b.cdp,()=>{const d=window.__d24,F=d?.V?.ctx?.F;return !!(F&&(F._mx||F._tp)&&d.V.projBars?.length&&!d.contract().unchecked);});
  if(ok)return;await pause(150);
 }
 throw Error('screen did not settle: '+fragment);
}
try{
 // tp=0: the whole family, drawn as the table; without it, after today's pullback the family of that pullback (TP-2.0)
 for(const [fragment,want] of [['#date=2025-12-17&inst=NQ&session=RDR&at=11:10&tp=0','mx'],['#date=2025-12-17&inst=NQ&session=RDR&at=13:30','tp']]){
  await open(fragment);
  const s=await evaluate(b.cdp,()=>{
   const d=window.__d24,F=d.V.ctx.F,lab=d.V.projLbl||[];
   return {ts:d.timeSd().data,trace:d.timeSd().trace.length,_ts:!!F._ts,_pb:!!F._pb,mx:!!F._mx,tp:!!F._tp,mode:d.st.mode,
    pb:d.pullbacks().packet!=null,
    own:(F._tp&&!F._mx)?d.passports().length>0&&d.passports().every(p=>p.checked&&!p.violation):lab.length>0&&lab.every(l=>l.est==='EST:B-RX-REGION-'+l.ev&&l.N===F.N&&d.passports().some(p=>p.estimand===l.est&&p.params.k0===l.k&&p.params.b0===l.b&&p.yes_count===l.n&&!p.violation)),
    tsNumbers:d.passports().filter(p=>/^EST:(TS|PB)-/.test(p.estimand)).length,violations:d.contract().violations};
  });
  ck(s.ts===null&&s.trace===0&&!s._ts&&!s._pb&&!s.pb,fragment+': the time x SD / PB map stays off (operator 26.10)');
  ck(s.mode==='bounds'&&(want==='mx'?s.mx:s.tp&&!s.mx),fragment+(want==='mx'?': the main map is the table of final R / X (reset 27.10)':': after the pullback the map is its TP-2.0 family'));
  ck(s.own&&s.tsNumbers===0,fragment+': every number has its own verified passport; no TS/PB passport on the page');
  ck(!s.violations.length,fragment+': no contract violations');
 }
 ck(!errors.length,'no page exceptions');
 console.log('ALL GOOD · '+checks.length+' checks');
}catch(e){console.error('FAIL '+e.message);if(errors.length)console.error(errors.join('\n'));process.exitCode=1;}
finally{await b.close();}
