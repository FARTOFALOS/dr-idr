// Drawing tools of 23.5 behave as TradingView's (operator 03.12: «полностью как в TradingView»; 18.12: «логика нажимания
// кнопки мышью и управления этими рисунками … точно как в TradingView»). Checked on the real page in a throw-away browser
// profile (the operator's drawings are not touched):
//   03.12: a circle by click → move → click; its centre carries it, its edge changes the radius; a rectangle by a drag,
//          a side handle moves that side, a corner two; the cursor names what a press does; Backspace removes;
//   18.12: after drawing the tool falls back to the cursor and the floating toolbar shows; its colour palette, opacity,
//          background, width and line style change the drawing; the tool remembers the last style for its next drawing;
//          a right click gives the drawing's menu; a double click opens Settings (Style · Text · Coordinates), «Отмена»
//          undoes, «Ок» keeps; Ctrl + drag clones; Ctrl+Z / Ctrl+Y; a locked drawing does not move; hide / show from the
//          list; the arrow tool; drawings of v1 (per day) move into v2 and stand at their own date on the next day.
// node tests/draw235_page.mjs [http://127.0.0.1:8735] [--synthetic] [--shots=DIR]
//   --synthetic: the page gets a made-up history day instead of /api/d24/day (for a machine without the market base;
//   the drawing does not need the family, only a day on screen); --shots=DIR: pictures of the toolbar, the menu, the
//   settings and the arrow for a review
import fs from 'node:fs';
import {startChrome,evaluate} from './trace_page.mjs';
const args=process.argv.slice(2),SYN=args.includes('--synthetic'),SHOTS=(args.find(a=>a.startsWith('--shots='))||'').slice(8),base=(args.find(a=>!a.startsWith('--'))||'http://127.0.0.1:8735').replace(/\/$/,'');
const b=await startChrome(),pause=ms=>new Promise(r=>setTimeout(r,ms));
const checks=[],ck=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);console.log('PASS '+name);};
const KEY='drlab.d235.drawings.v2',KEY1='drlab.d235.drawings.v1',STYLE='drlab.d235.drawstyle.v1';
function fakeDay(date){
  const bars=[];let p=21000,seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const add=(t0,t1)=>{for(let t=t0;t<t1;t+=5){const o=p,c=p+(rnd()-.5)*30,h=Math.max(o,c)+rnd()*8,l=Math.min(o,c)-rnd()*8;bars.push([t,+o.toFixed(2),+h.toFixed(2),+l.toFixed(2),+c.toFixed(2)]);p=c;}};
  add(-1440+570,-1440+960);add(-270,120);add(510,960);
  return {status:'ok',source:'history',instrument:'NQ',tick:0.25,date,weekday:3,now:1020.0,fetched_at:null,feed:'история',switched:false,source_interval:5,bars,prev:null,base:true};
}
if(SYN){
  await b.cdp.send('Fetch.enable',{patterns:[{urlPattern:'*/api/d24/day*'}]});
  b.cdp.on('Fetch.requestPaused',async p=>{const u=new URL(p.request.url),body=JSON.stringify(fakeDay(u.searchParams.get('date')||'2025-12-17'));
    await b.cdp.send('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(body).toString('base64')});});
}
async function mouse(type,x,y,o={}){await b.cdp.send('Input.dispatchMouseEvent',{type,x,y,button:o.button||'left',clickCount:o.count||1,modifiers:o.mod||0,
  buttons:type==='mouseReleased'?0:type==='mouseMoved'?(o.down?1:0):(o.button==='right'?2:1)});}
async function click(x,y,o={}){await mouse('mousePressed',x,y,o);await mouse('mouseReleased',x,y,o);await pause(60);}
async function dbl(x,y){await click(x,y);await mouse('mousePressed',x,y,{count:2});await mouse('mouseReleased',x,y,{count:2});await pause(120);}
async function drag(x0,y0,x1,y1,mod=0){await mouse('mousePressed',x0,y0,{mod});for(let i=1;i<=8;i++){await mouse('mouseMoved',x0+(x1-x0)*i/8,y0+(y1-y0)*i/8,{down:1,mod});await pause(10);}await mouse('mouseReleased',x1,y1,{mod});await pause(80);}
async function key(k,code,vk,mod=0){await b.cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code,windowsVirtualKeyCode:vk,modifiers:mod});await b.cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code,windowsVirtualKeyCode:vk,modifiers:mod});await pause(80);}
const list=()=>evaluate(b.cdp,k=>{const s=JSON.parse(localStorage.getItem(k)||'{}');return Object.values(s.byInst||{}).flat();},KEY);
const cursor=()=>evaluate(b.cdp,()=>document.getElementById('cv').style.cursor);
const q$=(sel)=>evaluate(b.cdp,s=>{const e=document.querySelector(s);if(!e||e.hidden||!e.offsetParent&&getComputedStyle(e).position!=='fixed')return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,text:e.textContent};},sel);
const clickEl=async sel=>{const e=await q$(sel);if(!e)throw Error('no element '+sel);await click(e.x,e.y);};
async function shot(name){if(!SHOTS)return;await pause(150);const r=await b.cdp.send('Page.captureScreenshot',{format:'png'});fs.mkdirSync(SHOTS,{recursive:true});fs.writeFileSync(SHOTS+'/'+name+'.png',Buffer.from(r.data,'base64'));}
async function open(hash){
  await b.cdp.send('Page.navigate',{url:'about:blank'});await pause(200);   // a change of the hash alone does not reload the page
  await b.cdp.send('Page.navigate',{url:base+'/23-5/'+hash});
  for(let i=0;i<200;i++){if(await evaluate(b.cdp,()=>{const d=window.__d24;return !!(d?.V?.ctx?.D?.iso&&d.V.plot?.w>100);}))break;await pause(150);}
  await pause(1200);
}
try{
 await b.cdp.send('Emulation.setDeviceMetricsOverride',{width:1500,height:900,deviceScaleFactor:1,mobile:false});
 await open('#date=2025-12-17&inst=NQ&session=RDR&at=13:30');
 await evaluate(b.cdp,ks=>{for(const k of ks)localStorage.removeItem(k);},[KEY,KEY1,STYLE,'drlab.d235.drawbar.v1']);
 await open('#date=2025-12-17&inst=NQ&session=RDR&at=13:30');
 const r=await evaluate(b.cdp,()=>{const r=document.getElementById('cv').getBoundingClientRect();return {x:r.left,y:r.top,w:window.__d24.V.plot.w,h:window.__d24.V.plot.h};});
 const P=(fx,fy)=>[Math.round(r.x+r.w*fx),Math.round(r.y+r.h*fy)];
 const px=async (t,p)=>evaluate(b.cdp,([t,p])=>[window.__d24.V.X(t),window.__d24.V.Y(p)],[t,p]);
 // the stored minutes are absolute (day × 1440 + minute of the day): the day on screen starts at this offset
 const OFF=Date.UTC(2025,11,17)/60000;
 const loc=pt=>({t:pt.t-OFF,p:pt.p});
 // ── 03.12: circle and rectangle ──
 await evaluate(b.cdp,()=>document.querySelector('[data-draw=circle]').click());
 const [cx,cy]=P(.4,.5);await click(cx,cy);await mouse('mouseMoved',cx+40,cy,{});await mouse('mouseMoved',cx+60,cy,{});await click(cx+60,cy);
 let L=await list();ck(L.length===1&&L[0].type==='circle','circle drawn by click → move → click');
 const c0=L[0];const [ax,ay]=await px(loc(c0.a).t,c0.a.p),[bx,by]=await px(loc(c0.b).t,c0.b.p);
 ck(Math.abs(Math.hypot(bx-ax,by-ay)-60)<3,'its radius is the distance to the second click (60 px)');
 ck(await evaluate(b.cdp,()=>!document.querySelector('[data-draw=circle]').matches('[aria-pressed=true]')),'after drawing the tool falls back to the cursor');
 ck(!!(await q$('#draw235-bar')),'the selected drawing shows the floating toolbar');
 await mouse('mouseMoved',r.x+ax,r.y+ay,{});await pause(60);ck(await cursor()==='move','the centre handle shows the move cursor');
 await drag(r.x+ax,r.y+ay,r.x+ax+50,r.y+ay+30);
 L=await list();const c1=L[0];const [ax1,ay1]=await px(loc(c1.a).t,c1.a.p),[bx1,by1]=await px(loc(c1.b).t,c1.b.p);
 ck(Math.abs(ax1-ax-50)<3&&Math.abs(ay1-ay-30)<3&&Math.abs(Math.hypot(bx1-ax1,by1-ay1)-60)<3,'dragging the centre moves the whole circle, radius kept');
 await drag(r.x+bx1,r.y+by1,r.x+bx1+30,r.y+by1);
 L=await list();const c2=L[0];const [ax2,ay2]=await px(loc(c2.a).t,c2.a.p),[bx2,by2]=await px(loc(c2.b).t,c2.b.p);
 ck(Math.abs(ax2-ax1)<2&&Math.abs(ay2-ay1)<2&&Math.abs(Math.hypot(bx2-ax2,by2-ay2)-90)<3,'dragging the edge point changes the radius, the centre stays');
 await key('Backspace','Backspace',8);
 ck((await list()).length===0,'Backspace removes the selected drawing');
 await evaluate(b.cdp,()=>document.querySelector('[data-draw=box]').click());
 const [qx,qy]=P(.3,.3);await drag(qx,qy,qx+120,qy+80);
 L=await list();ck(L.length===1&&L[0].type==='box','rectangle drawn by a drag');
 const q0=L[0],[x0,y0]=await px(loc(q0.a).t,q0.a.p),[x1,y1]=await px(loc(q0.b).t,q0.b.p);
 const xr=Math.max(x0,x1),ym=(y0+y1)/2;
 await mouse('mouseMoved',r.x+xr,r.y+ym,{});await pause(60);ck(await cursor()==='ew-resize','the middle of a side shows a resize cursor');
 await drag(r.x+xr,r.y+ym,r.x+xr+40,r.y+ym+25);
 L=await list();const q1=L[0],[u0,v0]=await px(loc(q1.a).t,q1.a.p),[u1,v1]=await px(loc(q1.b).t,q1.b.p);
 ck(Math.abs(Math.max(u0,u1)-xr-40)<6&&Math.abs(Math.min(v0,v1)-Math.min(y0,y1))<2&&Math.abs(Math.max(v0,v1)-Math.max(y0,y1))<2&&Math.abs(Math.min(u0,u1)-Math.min(x0,x1))<2,'the side handle moves that side only');
 const xl=Math.min(u0,u1),yt=Math.min(v0,v1);
 await drag(r.x+xl,r.y+yt,r.x+xl-20,r.y+yt-15);
 L=await list();const q2=L[0],[w0,z0]=await px(loc(q2.a).t,q2.a.p),[w1,z1]=await px(loc(q2.b).t,q2.b.p);
 ck(Math.abs(Math.min(w0,w1)-(xl-20))<6&&Math.abs(Math.min(z0,z1)-(yt-15))<2&&Math.abs(Math.max(w0,w1)-Math.max(u0,u1))<2,'a corner moves its two sides');
 // the box as it stands now (screen pixels) for the rest
 const box=async()=>{const q=(await list()).find(d=>d.type==='box');const [a,c]=[await px(loc(q.a).t,q.a.p),await px(loc(q.b).t,q.b.p)];return {q,x0:Math.min(a[0],c[0]),x1:Math.max(a[0],c[0]),y0:Math.min(a[1],c[1]),y1:Math.max(a[1],c[1])};};
 let B=await box();
 // ── 18.12: the floating toolbar ──
 await clickEl('#draw235-bar [data-b=line]');
 ck(!!(await q$('#draw235-pop .d235-pal')),'the line colour button opens the palette');
 await clickEl('#draw235-pop [data-c="#2962FF"]');
 ck((await box()).q.style.color==='#2962FF','a palette colour changes the border colour at once');
 await evaluate(b.cdp,()=>{const s=document.querySelector('#draw235-pop input[type=range]');s.value='60';s.dispatchEvent(new Event('input',{bubbles:true}));});
 await pause(60);
 ck(Math.abs((await box()).q.style.alpha-.6)<1e-6,'the opacity slider changes the line opacity');
 await key('Escape','Escape',27);
 await clickEl('#draw235-bar [data-b=fill]');
 await clickEl('#draw235-pop [data-c="#4CAF50"]');
 B=await box();ck(B.q.style.fill.on&&B.q.style.fill.color==='#4CAF50','the background button sets the background colour');
 await key('Escape','Escape',27);
 await clickEl('#draw235-bar [data-b=width]');
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-pop .d235-opt')].find(e=>e.textContent==='3px').click());await pause(60);
 await clickEl('#draw235-bar [data-b=dash]');
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-pop .d235-opt')].find(e=>e.textContent==='Пунктир').click());await pause(60);
 B=await box();ck(B.q.style.width===3&&B.q.style.dash==='dash','width 3 px and a dashed border from the toolbar');
 await shot('draw235-toolbar');
 // the next rectangle takes the last style (TradingView remembers it per tool)
 await evaluate(b.cdp,()=>document.querySelector('[data-draw=box]').click());
 const [nx,ny]=P(.55,.25);await drag(nx,ny,nx+60,ny+50);
 L=await list();const nb=L[L.length-1];
 ck(L.length===2&&nb.style.color==='#2962FF'&&nb.style.width===3&&nb.style.dash==='dash'&&nb.style.fill.color==='#4CAF50','a new rectangle takes the last style chosen for the tool');
 await key('Delete','Delete',46);ck((await list()).length===1,'Delete removes the selected drawing');
 // ── the menu (right click) ──
 B=await box();
 await click((B.x0+B.x1)/2+r.x,(B.y0+B.y1)/2+r.y,{button:'right'});
 const items=await evaluate(b.cdp,()=>document.getElementById('draw235-menu').hidden?null:[...document.querySelectorAll('#draw235-menu button span')].map(s=>s.textContent));
 ck(items&&['Настройки…','Клонировать','Копировать','Закрепить','Скрыть','Удалить'].every(t=>items.includes(t)),'a right click on the rectangle (inside its background) opens its menu: '+(items||[]).join(', '));
 await shot('draw235-menu');
 await key('Escape','Escape',27);
 // ── the settings dialog (double click) ──
 await dbl((B.x0+B.x1)/2+r.x,(B.y0+B.y1)/2+r.y);
 const tabs=await evaluate(b.cdp,()=>document.getElementById('draw235-dlg').hidden?null:[...document.querySelectorAll('#draw235-dlg [role=tab]')].map(t=>t.textContent));
 ck(tabs&&tabs.join()==='Стиль,Текст,Координаты','a double click opens Settings with Style, Text, Coordinates');
 await shot('draw235-settings');
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-dlg [role=tab]')].find(t=>t.textContent==='Текст').click());
 await evaluate(b.cdp,()=>{const t=document.querySelector('#draw235-dlg textarea');t.value='Зона';t.dispatchEvent(new Event('input',{bubbles:true}));});
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-dlg [role=tab]')].find(t=>t.textContent==='Координаты').click());
 const p1=B.q.a.p,pNew=+(p1+10).toFixed(2);
 await evaluate(b.cdp,v=>{const i=document.querySelector('#draw235-dlg input[type=number]');i.value=String(v);i.dispatchEvent(new Event('change',{bubbles:true}));},pNew);
 ck(Math.abs((await box()).q.a.p-pNew)<1e-6&&(await box()).q.label==='Зона','the text and price 1 change the drawing while the dialog is open');
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-dlg .d235-foot button')].find(t=>t.textContent==='Отмена').click());await pause(80);
 B=await box();ck(Math.abs(B.q.a.p-p1)<1e-6&&!B.q.label,'«Отмена» puts the drawing back as it was');
 await dbl((B.x0+B.x1)/2+r.x,(B.y0+B.y1)/2+r.y);
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-dlg [role=tab]')].find(t=>t.textContent==='Текст').click());
 await evaluate(b.cdp,()=>{const t=document.querySelector('#draw235-dlg textarea');t.value='Зона';t.dispatchEvent(new Event('input',{bubbles:true}));});
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-dlg [role=tab]')].find(t=>t.textContent==='Стиль').click());
 await evaluate(b.cdp,()=>{const c=[...document.querySelectorAll('#draw235-dlg .d235-chk')].find(l=>l.textContent.includes('Продлить вправо')).querySelector('input');c.click();});
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-dlg .d235-foot button')].find(t=>t.textContent==='Ок').click());await pause(80);
 B=await box();ck(B.q.label==='Зона'&&B.q.style.extR===true&&await evaluate(b.cdp,()=>document.getElementById('draw235-dlg').hidden),'«Ок» keeps the text and «Продлить вправо»');
 // ── Ctrl + drag clones; Ctrl+Z / Ctrl+Y ──
 const before=B.q.a;
 await drag((B.x0+B.x1)/2+r.x,(B.y0+B.y1)/2+r.y,(B.x0+B.x1)/2+r.x+30,(B.y0+B.y1)/2+r.y+60,2);
 L=await list();ck(L.length===2&&L.some(q=>q.a.t===before.t&&q.a.p===before.p),'Ctrl + drag makes a copy and leaves the original where it was');
 await key('z','KeyZ',90,2);ck((await list()).length===1,'Ctrl+Z takes the copy back');
 await key('y','KeyY',89,2);ck((await list()).length===2,'Ctrl+Y brings it again');
 await key('z','KeyZ',90,2);
 // ── lock ──
 B=await box();
 await click((B.x0+B.x1)/2+r.x,(B.y0+B.y1)/2+r.y);
 await clickEl('#draw235-bar [data-b=lock]');
 ck((await box()).q.locked===true,'the lock button locks the drawing');
 await drag((B.x0+B.x1)/2+r.x,(B.y0+B.y1)/2+r.y,(B.x0+B.x1)/2+r.x+40,(B.y0+B.y1)/2+r.y+40);
 const B2=await box();ck(B2.q.a.t===B.q.a.t&&B2.q.a.p===B.q.a.p,'a locked drawing does not move');
 await clickEl('#draw235-bar [data-b=lock]');
 // ── hide from the menu, show from the list ──
 await click((B.x0+B.x1)/2+r.x,(B.y0+B.y1)/2+r.y,{button:'right'});
 await evaluate(b.cdp,()=>[...document.querySelectorAll('#draw235-menu button')].find(e=>e.textContent.startsWith('Скрыть')).click());await pause(60);
 ck((await box()).q.hidden===true&&!(await q$('#draw235-bar')),'«Скрыть» hides the drawing and its toolbar');
 await evaluate(b.cdp,()=>document.getElementById('draw235-objects').click());await pause(60);
 await evaluate(b.cdp,()=>document.querySelector('#draw235-list [data-eye]').click());await pause(60);
 ck(!(await box()).q.hidden,'the eye in «Объекты» shows it again');
 await evaluate(b.cdp,()=>document.getElementById('draw235-objects').click());
 // ── the arrow ──
 await evaluate(b.cdp,()=>document.querySelector('[data-draw=arrow]').click());
 const [sx,sy]=P(.2,.7);await drag(sx,sy,sx+150,sy-60);
 L=await list();const ar=L.find(q=>q.type==='arrow');
 ck(ar&&ar.style.ends.r==='arrow'&&ar.style.ends.l==='none','the arrow tool draws a line with an arrow head at its end');
 await shot('draw235-arrow');
 // ── a drawing belongs to the instrument, at its own date: on 18.12 the 17.12 box stands one day (1440 min) to the left ──
 const boxAbs=(await box()).q.a.t;
 await open('#date=2025-12-18&inst=NQ&session=RDR&at=13:30');
 ck(await evaluate(b.cdp,()=>window.__d24.V.ctx.D.iso)==='2025-12-18','the next day opens');
 ck((await list()).some(q=>q.type==='box'&&q.a.t===boxAbs),'the drawing is kept with its absolute time when another day is open');
 // ── v1 → v2 ──
 await evaluate(b.cdp,([k1,k2])=>{localStorage.removeItem(k2);localStorage.setItem(k1,JSON.stringify({'NQ|2025-12-17':[{id:'old1',type:'box',a:{t:600,p:21000},b:{t:660,p:21050},color:'#ff0000'}],'ES|2025-12-16':[{id:'old2',type:'text',a:{t:-100,p:6000},b:{t:-100,p:6000},text:'старый',color:'#00ff00'}]}));},[KEY1,KEY]);
 await open('#date=2025-12-17&inst=NQ&session=RDR&at=13:30');
 const v2=await evaluate(b.cdp,k=>JSON.parse(localStorage.getItem(k)),KEY);
 const o1=v2?.byInst?.NQ?.find(q=>q.id==='old1'),o2=v2?.byInst?.ES?.find(q=>q.id==='old2');
 ck(v2?.v===2&&o1&&o1.a.t===OFF+600&&o1.style.color==='#ff0000'&&o1.style.width===1.5&&o2&&o2.a.t===Date.UTC(2025,11,16)/60000-100&&o2.text==='старый','v1 drawings move into v2 with their day, colour and width');
 ck(await evaluate(b.cdp,k=>!!localStorage.getItem(k),KEY1),'the v1 record is kept as it was');
 // a drawing made later on a screen still built with v1 comes in on the next opening; a moved one deleted here stays deleted
 await evaluate(b.cdp,([k1,k2])=>{const v1=JSON.parse(localStorage.getItem(k1));v1['NQ|2025-12-17'].push({id:'old3',type:'line',a:{t:700,p:21010},b:{t:720,p:21020},color:'#0000ff'});localStorage.setItem(k1,JSON.stringify(v1));
   const v2=JSON.parse(localStorage.getItem(k2));v2.byInst.NQ=v2.byInst.NQ.filter(q=>q.id!=='old1');localStorage.setItem(k2,JSON.stringify(v2));},[KEY1,KEY]);
 await open('#date=2025-12-17&inst=NQ&session=RDR&at=13:30');
 const v2b=await evaluate(b.cdp,k=>JSON.parse(localStorage.getItem(k)),KEY);
 ck(v2b.byInst.NQ.some(q=>q.id==='old3'&&q.a.t===OFF+700)&&!v2b.byInst.NQ.some(q=>q.id==='old1'),'a later v1 drawing is added, a deleted one does not come back');
 await evaluate(b.cdp,ks=>{for(const k of ks)localStorage.removeItem(k);},[KEY,KEY1,STYLE,'drlab.d235.drawbar.v1']);
 console.log('ALL GOOD · '+checks.length+' checks');
}catch(e){console.error('FAIL '+e.message);process.exitCode=1;}
finally{await b.close();}
