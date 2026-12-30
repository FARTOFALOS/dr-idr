// An open page of 23.5 takes a new build by itself and stands as it stood (fresh235.js, operator 30.12).
// The page and build.txt are served from lab/dist of this tree, everything else by the running server; the live day is asked, nothing is written.
// node tests/fresh235_page.mjs [http://127.0.0.1:8735]     about 2 min
import fs from 'node:fs';
import { startChrome, evaluate } from './trace_page.mjs';
const base = (process.argv[2] || 'http://127.0.0.1:8735').replace(/\/$/, ''), dist = new URL('../lab/dist/23-5/', import.meta.url), sleep = ms => new Promise(r => setTimeout(r, ms));
const js = fs.readFileSync(new URL('d24.js', dist), 'utf8'), html = fs.readFileSync(new URL('index.html', dist)), own = fs.readFileSync(new URL('build.txt', dist), 'utf8').trim(), NEXT = 'abcdefabcdef';
let id = own, serveNew = false, loads = 0, n = 0, bad = 0;
const ok = (name, c, d) => { n++; if (!c) { bad++; console.log('FAIL ' + name + (d ? ': ' + JSON.stringify(d) : '')); } };
ok('build.txt names the build inside d24.js', js.includes("BUILD235 = '" + own + "'"));
const B = await startChrome();
try {
  const { cdp } = B;
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('drlab.usage235.off','1');if(!localStorage.getItem('drlab.d235.layout'))localStorage.setItem('drlab.d235.layout','{"n":1,"v":2}');` });
  cdp.on('Fetch.requestPaused', p => {
    const u = p.request.url, send = (b, t) => cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: t }], body: Buffer.from(b).toString('base64') });
    if (/\/23-5\/build\.txt/.test(u)) return send(id + '\n', 'text/plain');
    if (/\/23-5\/d24\.js/.test(u)) { loads++; return send(serveNew ? js.replace("BUILD235 = '" + own, "BUILD235 = '" + NEXT) : js, 'text/javascript; charset=utf-8'); }
    if (/\/23-5\/(\?|#|$)/.test(u)) return send(html, 'text/html; charset=utf-8');
    if (p.request.method !== 'GET' && !/verify/.test(u)) return send('{}', 'application/json');
    return cdp.send('Fetch.continueRequest', { requestId: p.requestId });
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const state = () => evaluate(cdp, () => { const d = window.__d24, s = d && d.st; return d && d.A.day && d.A.day.status === 'ok' && !d.A.busy ? { inst: d.A.inst, ses: s.session, v0: Math.round(s.v0), v1: Math.round(s.v1), auto: s.auto, riz: s.L.riz, pin: d.tp().pin, note: !!document.getElementById('fresh235'), src: d.A.src } : null; }).catch(() => null);
  const ready = async () => { for (let i = 0; i < 160; i++) { const s = await state(); if (s) return s; await sleep(250); } throw Error('the page did not load'); };
  const until = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return (Date.now() - t) / 1000; await sleep(300); } return null; };
  await cdp.send('Page.navigate', { url: base + '/23-5/#inst=ES' }); await ready();
  await sleep(26000);
  ok('the same build: no reload', loads === 1, loads);
  // his own view: another instrument and session, a zoom, a layer off, a pressed window
  await evaluate(cdp, () => { document.querySelector('#inst button[data-i="YM"]').click(); }); await sleep(1500); await ready();
  await evaluate(cdp, () => { document.querySelector('#sess button[data-s="ODR"]').click(); }); await sleep(1500);
  await evaluate(cdp, () => { const d = window.__d24, s = d.st; s.v0 = 190; s.v1 = 600; s.auto = true; s.sessionFrame = false; s.L.riz = false; d.render(true); });
  const w = await evaluate(cdp, () => { const c = (window.__d24.V.tpCaps || [])[0]; if (!c) return null; const r = document.getElementById('cv').getBoundingClientRect(); return { x: r.left + c.box[0] + c.box[2] / 2, y: r.top + c.box[1] + c.box[3] / 2, id: c.id }; });
  if (w) for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: w.x, y: w.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
  await sleep(500); const before = await state();
  if (w) ok('a window is pressed before the reload', before.pin === w.id, before);
  id = NEXT; serveNew = true;
  const t = await until(async () => loads === 2, 60000); ok('a new build: the page opens itself again', t != null);
  await sleep(1500); await ready(); await sleep(1500); const after = await state();
  ok('it stands as it stood', JSON.stringify(after) === JSON.stringify(before), { before, after });
  await sleep(45000); ok('no second reload', loads === 2, loads);
  // busy hands: no reload under the mouse, the button asks after 20 s
  id = '123456123456'; const t0 = Date.now(); let noted = null;
  while (Date.now() - t0 < 80000 && !noted) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 400 + (Date.now() / 50) % 90, y: 300 }); await sleep(400); const s = await state(); if (s && s.note) noted = s; }
  ok('busy hands: the button appears, no reload', !!noted && loads === 2, { noted, loads });
  await evaluate(cdp, () => document.getElementById('fresh235').click()); ok('the button opens the new build', await until(async () => loads === 3, 10000) != null);
  await sleep(1500); const s3 = await ready(); await sleep(70000);
  ok('a build that never matches does not loop', loads === 3 && s3.inst === 'YM', { loads, s3 });
  console.log((w ? '' : '(no family on YM ODR now: the pressed window not tried) ') + 'reload after ' + (t || 0).toFixed(0) + ' s');
} catch (e) { bad++; console.log('FAIL ' + e.message); } finally { await B.close(); }
console.log(bad ? `fresh235_page: ${bad} FAILED of ${n}` : `fresh235_page: ALL GOOD · ${n} checks`);
process.exit(bad ? 1 : 0);
