// Operator 03.12: «Сводка» keeps only the DR outcome (its share, «день недели / все дни»), the «так же глубоко … устоял»
// line and the turn after a break; the descriptive rows (pullback time, W1, R1, places, continuation) are gone. In their
// place the notifications of the day of YM · ES · NQ (the voice journal, GET /api/voice/events), without the day
// profile (it has its own box). A click shows the event on the chart (its instrument and session) and mutes it; Esc
// takes the highlight off. Runs in its own browser profile against the live server.
// node tests/notify235_page.mjs [http://127.0.0.1:8735]
import {startChrome,evaluate} from './trace_page.mjs';
const base=(process.argv[2]||'http://127.0.0.1:8735').replace(/\/$/,''),b=await startChrome(),pause=ms=>new Promise(r=>setTimeout(r,ms));
const checks=[],ck=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);console.log('PASS '+name);};
try{
 await b.cdp.send('Emulation.setDeviceMetricsOverride',{width:1800,height:1000,deviceScaleFactor:1,mobile:false});
 await b.cdp.send('Page.navigate',{url:base+'/23-5/#inst=NQ'});await pause(800);
 await evaluate(b.cdp,()=>{localStorage.setItem('drlab.d235.layout',JSON.stringify({n:1,v:2}));localStorage.removeItem('drlab.d235.ntseen');location.reload();});
 for(let i=0;i<160;i++){if(await evaluate(b.cdp,()=>!!window.__d24?.V?.ctx?.F&&!!document.querySelector('#panel .p21-h')).catch(()=>false))break;await pause(250);}
 await pause(2500);
 const api=await evaluate(b.cdp,async()=>await (await fetch('/api/voice/events')).json());
 ck(api&&Array.isArray(api.events),'the server gives the day\'s voice journal');
 const P=await evaluate(b.cdp,()=>{const p=document.getElementById('panel');return {txt:p.innerText,scope:p.querySelectorAll('[data-scope]').length,rows:[...p.querySelectorAll('[data-nt]')].map(r=>r.innerText.replace(/\n/g,' '))};});
 if(P.txt.includes('В семье нет сессий')||!/DR до/.test(P.txt))console.log('note: no family on screen now, the outcome checks are skipped');
 else{
  ck(/удержался/.test(P.txt)&&/сломан/.test(P.txt),'the DR outcome stays');
  ck(P.scope===2,'«день недели / все дни» stays');
 }
 ck(!/Время отката|Места отката|Продолжение ·|Откат в других окнах|медиана/.test(P.txt),'no descriptive rows of pullback time, places, continuation');
 ck(/Уведомления · YM · ES · NQ/.test(P.txt),'the notifications of three instruments in «Сводка»');
 ck(!P.rows.some(r=>/профиль дня/.test(r)),'the day profile is not repeated in the feed');
 const want=api.events.filter(q=>q.kind!=='profile').length;
 // operator 07.12 (night): only the three newest; «ещё N ▾» (or the title) opens all, «свернуть ▴» folds them
 ck(P.rows.length===Math.min(3,want),'the three newest only ('+P.rows.length+' of '+want+')');
 if(want>3){
  const O=await evaluate(b.cdp,async()=>{const p=document.getElementById('panel'),m=p.querySelector('[data-nttoggle].nt-more');if(!m)return null;const t=m.textContent;m.click();
   for(let i=0;i<20&&p.querySelectorAll('[data-nt]').length<=3;i++)await new Promise(z=>setTimeout(z,150));
   const n=p.querySelectorAll('[data-nt]').length,t2=(p.querySelector('.nt-more')||{}).textContent;p.querySelector('.nt-more').click();
   for(let i=0;i<20&&p.querySelectorAll('[data-nt]').length>3;i++)await new Promise(z=>setTimeout(z,150));
   return {t,n,t2,back:p.querySelectorAll('[data-nt]').length};});
  ck(O&&O.t==='ещё '+(want-3)+' ▾','the fold says how many more ('+(O&&O.t)+')');
  ck(O.n===want&&O.t2==='свернуть ▴','a click opens every event of the journal ('+want+')');
  ck(O.back===3,'and folds them back to three');
 }
 if(want){
  const R=await evaluate(b.cdp,async()=>{const d=window.__d24,rows=[...document.querySelectorAll('#panel [data-nt]')];const r=rows.find(x=>!x.innerText.includes(d.A.inst))||rows[0];const id=r.dataset.nt;r.click();
   for(let i=0;i<40;i++){await new Promise(z=>setTimeout(z,250));if(d.st.nt&&d.A.day&&d.V&&d.V.ctx)break;}
   const row=()=>document.querySelector('#panel [data-nt="'+CSS.escape(id)+'"]');
   // a poll may bring newer events meanwhile and fold the clicked row away: then it is read in the whole feed
   if(!row()){const m=document.querySelector('#panel .nt-more');if(m){m.click();for(let i=0;i<20&&!row();i++)await new Promise(z=>setTimeout(z,150));}}
   const el=row();return {id,inst:d.A.inst,sess:d.st.session,nt:d.st.nt&&d.st.nt.id,cls:el&&el.className,seen:JSON.parse(localStorage.getItem('drlab.d235.ntseen')||'{}')[id]};});
  const q=api.events.find(x=>x.id===R.id);
  ck(R.nt===R.id&&R.inst===q.instrument,'a click shows it on its instrument ('+q.instrument+')');
  ck(!q.session||R.sess===q.session,'and on its session');
  // three conditions in one check; a failure names the ones not met and the kind of the event (never its id: it may hold a price)
  const miss=[[/seen/.test(R.cls),'the row has no class seen (not muted)'],[/\bon\b/.test(R.cls),'the row has no class on (not marked)'],[R.seen===1,'no mark in localStorage drlab.d235.ntseen']].filter(x=>!x[0]).map(x=>x[1]);
  ck(!miss.length,'the clicked notification is muted and marked'+(miss.length?': '+miss.join('; ')+' · kind '+q.kind+', the day '+(q.id.includes(api.day)?'is':'is not')+' in its id, row class «'+R.cls+'»':''));
  await evaluate(b.cdp,()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));await pause(300);
  ck(await evaluate(b.cdp,()=>!window.__d24.st.nt),'Esc takes the highlight off');
  // 23.12: which event is the newest is chance, so every kind of the day's journal is tried: «новых N» marks them all
  // (operator 03.12). A 1HH event, whose id has no date, lost its mark at once from 07.12 to 23.12
  const M=await evaluate(b.cdp,async()=>{const p=document.getElementById('panel'),rows=()=>[...p.querySelectorAll('[data-nt]')],wait=async f=>{for(let i=0;i<40&&!f();i++)await new Promise(z=>setTimeout(z,150));};
   const more=p.querySelector('.nt-more');if(more&&rows().length<=3){more.click();await wait(()=>rows().length>3);}
   const ids=rows().map(r=>r.dataset.nt),left=()=>{const S=JSON.parse(localStorage.getItem('drlab.d235.ntseen')||'{}'),by=new Map(rows().map(r=>[r.dataset.nt,r]));return ids.filter(i=>S[i]!==1||(by.has(i)&&!by.get(i).classList.contains('seen')));};
   const all=p.querySelector('[data-ntall]');if(all)all.click();await wait(()=>!left().length);return {n:ids.length,left:left()};});
  const kinds=[...new Set(M.left.map(i=>(api.events.find(x=>x.id===i)||{}).kind||'newer'))].join(', ');
  ck(M.n>0&&!M.left.length,'«новых N» mutes every event of the journal ('+M.n+')'+(M.left.length?': '+M.left.length+' stay unmarked, kinds '+kinds:''));
 }
 await evaluate(b.cdp,()=>localStorage.removeItem('drlab.d235.ntseen'));
 console.log('ALL GOOD · '+checks.length+' checks');
}catch(e){console.error('FAIL '+e.message);process.exitCode=1;}
finally{await b.close();}
