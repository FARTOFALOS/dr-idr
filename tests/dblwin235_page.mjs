// Operator 03.12: a double click on an empty place of the chart goes between the windows and one chart, as ⤢ / ⤡:
// in three windows the window opens on the whole page, a second double click brings all three back; on the single
// screen a double click opens the three windows YM · ES · NQ. In the windows any place counts, a line or a zone too; on the single screen only an empty place.
// Runs in its own browser profile. node tests/dblwin235_page.mjs [http://127.0.0.1:8735]
import {startChrome,evaluate} from './trace_page.mjs';
const base=(process.argv[2]||'http://127.0.0.1:8735').replace(/\/$/,''),b=await startChrome(),pause=ms=>new Promise(r=>setTimeout(r,ms));
const checks=[],ck=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);console.log('PASS '+name);};
// a double click inside window i (1-based) of the top page at the first empty point of its chart (or the given point)
const dbl=(i,pt)=>evaluate(b.cdp,([i,pt])=>{
 const f=document.querySelectorAll('#wins235 iframe')[i-1],w=f?f.contentWindow:window,d=w.__d24,cv=w.document.getElementById('cv'),r=cv.getBoundingClientRect();
 let p=pt;if(!p)for(let y=40;y<d.V.plot.h-140&&!p;y+=17)for(let x=40;x<d.V.plot.w-40;x+=23)if(!d.hit(x,y)){p=[x,y];break;}
 if(!p)return null;cv.dispatchEvent(new w.MouseEvent('dblclick',{bubbles:true,clientX:r.left+p[0],clientY:r.top+p[1],button:0}));return p;},[i,pt]);
// ready = each window has its session on screen (not the family: while the box is forming there is none yet)
const ready=async(n)=>{for(let i=0;i<240;i++){if(await evaluate(b.cdp,n=>{const fs=[...document.querySelectorAll('#wins235 iframe')];if(n===1)return !!window.__d24?.V?.ctx?.s;return fs.length===n&&fs.every(f=>f.contentWindow.__d24?.V?.ctx?.s);},n))return true;await pause(250);}return false;};
try{
 await b.cdp.send('Emulation.setDeviceMetricsOverride',{width:1800,height:900,deviceScaleFactor:1,mobile:false});
 await b.cdp.send('Page.navigate',{url:base+'/23-5/#inst=ES'});await pause(800);
 await evaluate(b.cdp,()=>{localStorage.setItem('drlab.d235.layout',JSON.stringify({n:3,v:2}));location.reload();});await pause(1500);
 ck(await ready(3),'three windows open');
 ck(await evaluate(b.cdp,()=>[...document.querySelectorAll('#wins235 iframe')].map(f=>new URLSearchParams(f.src.split('#')[1]).get('inst')).join(' '))==='YM ES NQ','in the order YM · ES · NQ');
 const p=await dbl(2);ck(!!p,'an empty place found in the ES window');await pause(600);
 ck(await evaluate(b.cdp,()=>{const fs=[...document.querySelectorAll('#wins235 iframe')];return document.getElementById('wins235').dataset.focus==='2'&&fs[0].hidden&&!fs[1].hidden&&fs[2].hidden;}),'double click on empty space: the ES window opens on the whole page');
 await pause(800);
 ck(await dbl(2),'an empty place in the opened window');await pause(600);
 ck(await evaluate(b.cdp,()=>{const fs=[...document.querySelectorAll('#wins235 iframe')];return !document.getElementById('wins235').dataset.focus&&fs.every(f=>!f.hidden);}),'a second double click brings the three windows back');
 // operator 03.12: one window open on the whole page, its instrument switched (ES → NQ); back to three windows they are
 // again YM · ES · NQ, never two NQ
 await dbl(2);await pause(600);
 await evaluate(b.cdp,()=>document.querySelectorAll('#wins235 iframe')[1].contentWindow.document.querySelector('#inst button[data-i="NQ"]').click());
 await pause(2500);
 ck(await evaluate(b.cdp,()=>document.querySelectorAll('#wins235 iframe')[1].contentWindow.__d24.A.inst)==='NQ','the opened window switched to NQ');
 await evaluate(b.cdp,()=>document.querySelectorAll('#wins235 iframe')[1].contentWindow.postMessage({drlab235:'focus',win:0},location.origin));
 await evaluate(b.cdp,()=>window.top.postMessage({drlab235:'focus',win:2},location.origin));await pause(2500);
 ck(await evaluate(b.cdp,()=>!document.getElementById('wins235').dataset.focus&&[...document.querySelectorAll('#wins235 iframe')].map(f=>f.contentWindow.__d24.A.inst).join(' '))==='YM ES NQ','back to three windows: YM · ES · NQ again, no two NQ');
  const onObj=await evaluate(b.cdp,()=>{const w=document.querySelectorAll('#wins235 iframe')[1].contentWindow,d=w.__d24;for(let y=20;y<d.V.plot.h-140;y+=3)for(let x=60;x<d.V.plot.w-60;x+=40){const h=d.hit(x,y);if(h&&h.k==='lvl')return [x,y];}return null;});
 // operator 03.12 (later): in the windows any place counts, a level line too («в рандомное место»)
 if(onObj){await dbl(2,onObj);await pause(600);ck(await evaluate(b.cdp,()=>document.getElementById('wins235').dataset.focus==='2'),'a double click on a level line also opens the window');
  await pause(800);await dbl(2,onObj);await pause(600);ck(await evaluate(b.cdp,()=>!document.getElementById('wins235').dataset.focus),'and on the line again brings the three windows back');}
 // the single screen: a double click on empty space opens three windows
 await evaluate(b.cdp,()=>{localStorage.setItem('drlab.d235.layout',JSON.stringify({n:1,v:2}));location.reload();});await pause(1500);
 ck(await ready(1),'the single screen open');await pause(1000);
 ck(await dbl(0),'an empty place on the single screen');
 for(let i=0;i<40;i++){if(await evaluate(b.cdp,()=>document.querySelectorAll('#wins235 iframe').length===3).catch(()=>false))break;await pause(250);}
 ck(await evaluate(b.cdp,()=>document.querySelectorAll('#wins235 iframe').length===3&&JSON.parse(localStorage.getItem('drlab.d235.layout')).n===3),'double click on the single screen opens the three windows');
 await evaluate(b.cdp,()=>localStorage.setItem('drlab.d235.layout',JSON.stringify({n:1,v:2})));
 console.log('ALL GOOD · '+checks.length+' checks');
}catch(e){console.error('FAIL '+e.message);process.exitCode=1;}
finally{await b.close();}
