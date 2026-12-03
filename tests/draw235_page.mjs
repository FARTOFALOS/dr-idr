// Drawing tools of 23.5 behave as TradingView's (operator 03.12: «полностью как в TradingView»): a circle is drawn by
// click → move → click; its centre handle carries the whole circle, its edge handle changes the radius with the centre
// fixed; a rectangle has eight handles and a side handle moves that side only; the cursor names what a press will do;
// Backspace removes the selected drawing. Runs in its own browser profile (the operator's drawings are not touched).
// node tests/draw235_page.mjs [http://127.0.0.1:8735]
import {startChrome,evaluate} from './trace_page.mjs';
const base=(process.argv[2]||'http://127.0.0.1:8735').replace(/\/$/,''),b=await startChrome(),pause=ms=>new Promise(r=>setTimeout(r,ms));
const checks=[],ck=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);console.log('PASS '+name);};
const KEY='drlab.d235.drawings.v1';
async function mouse(type,x,y,mods={}){await b.cdp.send('Input.dispatchMouseEvent',Object.assign({type,x,y,button:'left',clickCount:1,buttons:type==='mouseReleased'?0:type==='mouseMoved'?(mods.down?1:0):1},mods.down?{button:'left'}:{}));}
async function click(x,y){await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);await pause(60);}
async function drag(x0,y0,x1,y1){await mouse('mousePressed',x0,y0);for(let i=1;i<=8;i++){await mouse('mouseMoved',x0+(x1-x0)*i/8,y0+(y1-y0)*i/8,{down:1});await pause(10);}await mouse('mouseReleased',x1,y1);await pause(80);}
const list=()=>evaluate(b.cdp,k=>{const s=JSON.parse(localStorage.getItem(k)||'{}');return Object.values(s).flat();},KEY);
const cursor=()=>evaluate(b.cdp,()=>document.getElementById('cv').style.cursor);
try{
 await b.cdp.send('Emulation.setDeviceMetricsOverride',{width:1500,height:900,deviceScaleFactor:1,mobile:false});
 await b.cdp.send('Page.navigate',{url:base+'/23-5/#date=2025-12-17&inst=NQ&session=RDR&at=13:30'});
 for(let i=0;i<200;i++){if(await evaluate(b.cdp,()=>{const d=window.__d24,F=d?.V?.ctx?.F;return !!(d?.V?.ctx?.D?.iso&&F&&d.V.projBars?.length);}))break;await pause(150);}
 await pause(1500);
 await evaluate(b.cdp,k=>localStorage.removeItem(k),KEY);
 const r=await evaluate(b.cdp,()=>{const r=document.getElementById('cv').getBoundingClientRect();return {x:r.left,y:r.top,w:window.__d24.V.plot.w,h:window.__d24.V.plot.h};});
 const P=(fx,fy)=>[Math.round(r.x+r.w*fx),Math.round(r.y+r.h*fy)];
 const px=async (t,p)=>evaluate(b.cdp,([t,p])=>[window.__d24.V.X(t),window.__d24.V.Y(p)],[t,p]);
 // circle: click, move, click
 await evaluate(b.cdp,()=>document.querySelector('[data-draw=circle]').click());
 const [cx,cy]=P(.4,.5),[ex,ey]=P(.4,.5);await click(cx,cy);await mouse('mouseMoved',cx+40,cy,{});await mouse('mouseMoved',cx+60,cy,{});await click(cx+60,cy);
 let L=await list();ck(L.length===1&&L[0].type==='circle','circle drawn by click → move → click');
 const c0=L[0];const [ax,ay]=await px(c0.a.t,c0.a.p),[bx,by]=await px(c0.b.t,c0.b.p);
 ck(Math.abs(Math.hypot(bx-ax,by-ay)-60)<3,'its radius is the distance to the second click (60 px)');
 // hover a handle → a cursor of its own; the centre carries the whole circle
 await mouse('mouseMoved',r.x+ax,r.y+ay,{});await pause(60);ck(await cursor()==='move','the centre handle shows the move cursor');
 await drag(r.x+ax,r.y+ay,r.x+ax+50,r.y+ay+30);
 L=await list();const c1=L[0];const [ax1,ay1]=await px(c1.a.t,c1.a.p),[bx1,by1]=await px(c1.b.t,c1.b.p);
 ck(Math.abs(ax1-ax-50)<3&&Math.abs(ay1-ay-30)<3&&Math.abs(Math.hypot(bx1-ax1,by1-ay1)-60)<3,'dragging the centre moves the whole circle, radius kept');
 // the edge handle: radius changes, the centre stays
 await drag(r.x+bx1,r.y+by1,r.x+bx1+30,r.y+by1);
 L=await list();const c2=L[0];const [ax2,ay2]=await px(c2.a.t,c2.a.p),[bx2,by2]=await px(c2.b.t,c2.b.p);
 ck(Math.abs(ax2-ax1)<2&&Math.abs(ay2-ay1)<2&&Math.abs(Math.hypot(bx2-ax2,by2-ay2)-90)<3,'dragging the edge point changes the radius, the centre stays');
 // Backspace removes the selected drawing
 await b.cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await b.cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});await pause(80);
 ck((await list()).length===0,'Backspace removes the selected drawing');
 // rectangle: drag-create, then the right side's middle handle moves the right side only
 await evaluate(b.cdp,()=>document.querySelector('[data-draw=box]').click());
 const [qx,qy]=P(.3,.3);await drag(qx,qy,qx+120,qy+80);
 L=await list();ck(L.length===1&&L[0].type==='box','rectangle drawn by a drag');
 const q0=L[0],[x0,y0]=await px(q0.a.t,q0.a.p),[x1,y1]=await px(q0.b.t,q0.b.p);
 const xr=Math.max(x0,x1),ym=(y0+y1)/2;
 await mouse('mouseMoved',r.x+xr,r.y+ym,{});await pause(60);ck(await cursor()==='ew-resize','the middle of a side shows a resize cursor');
 await drag(r.x+xr,r.y+ym,r.x+xr+40,r.y+ym+25);
 L=await list();const q1=L[0],[u0,v0]=await px(q1.a.t,q1.a.p),[u1,v1]=await px(q1.b.t,q1.b.p);
 ck(Math.abs(Math.max(u0,u1)-xr-40)<6&&Math.abs(Math.min(v0,v1)-Math.min(y0,y1))<2&&Math.abs(Math.max(v0,v1)-Math.max(y0,y1))<2&&Math.abs(Math.min(u0,u1)-Math.min(x0,x1))<2,'the side handle moves that side only');
 // a corner moves its two sides
 const xl=Math.min(u0,u1),yt=Math.min(v0,v1);
 await drag(r.x+xl,r.y+yt,r.x+xl-20,r.y+yt-15);
 L=await list();const q2=L[0],[w0,z0]=await px(q2.a.t,q2.a.p),[w1,z1]=await px(q2.b.t,q2.b.p);
 ck(Math.abs(Math.min(w0,w1)-(xl-20))<6&&Math.abs(Math.min(z0,z1)-(yt-15))<2&&Math.abs(Math.max(w0,w1)-Math.max(u0,u1))<2,'a corner moves its two sides');
 await evaluate(b.cdp,k=>localStorage.removeItem(k),KEY);
 console.log('ALL GOOD · '+checks.length+' checks');
}catch(e){console.error('FAIL '+e.message);process.exitCode=1;}
finally{await b.close();}
