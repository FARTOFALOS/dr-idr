// 23.5 recovers by itself from a hung or failed request (operator 03.12: ES ADR «не прогружало минут 5»).
// The first family / scene request is held without an answer, the second one is failed; the page must give up on the
// hung one after 20 s, ask again, survive the failure and show the family, without a reload.
// node tests/net_recover235_page.mjs [http://127.0.0.1:8735]
import {startChrome,evaluate} from './trace_page.mjs';
const base=(process.argv[2]||'http://127.0.0.1:8735').replace(/\/$/,''),b=await startChrome(),pause=ms=>new Promise(r=>setTimeout(r,ms));
let seen=0;const log=[];
await b.cdp.send('Fetch.enable',{patterns:[{urlPattern:'*/api/d24/family*'},{urlPattern:'*/api/integration/scene*'}]});
b.cdp.on('Fetch.requestPaused',async e=>{
 seen++;const kind=e.request.url.includes('scene')?'scene':'family';
 if(seen===1){log.push('hold '+kind);return;}                                    // never answered
 if(seen===2){log.push('fail '+kind);await b.cdp.send('Fetch.failRequest',{requestId:e.requestId,errorReason:'ConnectionReset'});return;}
 await b.cdp.send('Fetch.continueRequest',{requestId:e.requestId});
});
try{
 const t0=Date.now();
 await b.cdp.send('Page.navigate',{url:base+'/23-5/#date=2025-12-17&inst=ES&session=ADR&at=21:00'});
 let ok=false;
 for(let i=0;i<300&&!ok;i++){await pause(200);ok=await evaluate(b.cdp,()=>{const d=window.__d24,F=d?.V?.ctx?.F;return !!(F&&F.N&&d.V.projBars?.length);});}
 const s=((Date.now()-t0)/1000).toFixed(1);
 console.log(log.join(', ')+'; family on screen: '+ok+' after '+s+' s');
 if(!ok)throw Error('the page did not recover from a hung and a failed request');
 if(Date.now()-t0>40000)throw Error('recovery took longer than 40 s');
 console.log('ALL GOOD');
}catch(e){console.error('FAIL '+e.message);process.exitCode=1;}
finally{await b.close();}
