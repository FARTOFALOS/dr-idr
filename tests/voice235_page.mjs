// DR Lab 23.5 · the button «Запись» of the voice journal (design/sozvezdiya-23-5/src/voice235.js, operator 23.12.2026).
//
//     node tests/voice235_page.mjs [http://127.0.0.1:8735] [shot.png]
//
// The page files are those of this working copy, everything else comes from the server. The journal itself is played here:
// its address is answered by the test, so the microphone is never touched. Runs in a browser profile of its own, with the
// usage journal off. Exit code 0 = every check passed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startChrome, evaluate } from './trace_page.mjs';

const base = (process.argv[2] || 'http://127.0.0.1:8735').replace(/\/$/, ''), shot = process.argv[3];
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lab', 'dist', '23-5');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ck = (ok, what) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + what); };
const J = { up: true, state: 'off', asked: [], heads: [] };   // the journal
const cors = [{ name: 'Access-Control-Allow-Origin', value: base }, { name: 'Access-Control-Allow-Headers', value: 'X-Voice, Content-Type' }, { name: 'Access-Control-Allow-Methods', value: 'GET, POST' }];
const B = await startChrome();
try {
  const { cdp } = B, send = (id, code, body, heads = []) => cdp.send('Fetch.fulfillRequest', { requestId: id, responseCode: code, responseHeaders: heads, body: Buffer.from(body).toString('base64') });
  cdp.on('Fetch.requestPaused', async p => {
    const u = new URL(p.request.url), m = p.request.method;
    try {
      if (u.port === '8751') {
        if (!J.up) return await cdp.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'ConnectionRefused' });
        if (m === 'POST') { J.asked.push(u.pathname); J.heads.push(p.request.headers['X-Voice']); J.state = { '/api/record': 'recording', '/api/pause': 'paused', '/api/stop': 'off' }[u.pathname]; }
        const s = { state: J.state, since_ms: Date.now() - 60000, phrases: 12, keys: 'Ctrl+Ё', problem: J.state === 'trouble' ? 'микрофон молчит' : null };
        return await send(p.requestId, m === 'OPTIONS' ? 204 : 200, m === 'OPTIONS' ? '' : JSON.stringify(s), [...cors, { name: 'Content-Type', value: 'application/json' }]);
      }
      const f = u.pathname.endsWith('/23-5/') ? 'index.html' : 'd24.js';
      await send(p.requestId, 200, fs.readFileSync(path.join(dist, f)), [{ name: 'Content-Type', value: f.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8' }]);
    } catch (e) { console.log('  test journal: ' + e.message); }
  });
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: base + '/23-5/' }, { urlPattern: base + '/23-5/?*' }, { urlPattern: base + '/23-5/d24.js*' }, { urlPattern: 'http://127.0.0.1:8751/*' }] });
  const look = () => evaluate(cdp, () => { const b = document.getElementById('vjb'), p = document.getElementById('vjp'), r = b && b.getBoundingClientRect(); return b && { cls: b.className, txt: b.innerText.trim(), on: b.getAttribute('aria-pressed'), title: b.title, pause: !p.hidden, w: r.width, right: r.right, y: r.top }; });
  const until = async f => { for (let i = 0; i < 80; i++) { const s = await look().catch(() => null); if (s && f(s)) return s; await sleep(100); } return look(); };
  const press = id => evaluate(cdp, i => document.getElementById(i).click(), id);
  const open = async (w, n) => { await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 960, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: base + '/23-5/?' + Date.now() + '#usage=0' }); await sleep(600);
    await evaluate(cdp, k => { localStorage.setItem('drlab.d235.layout', JSON.stringify({ n: k, v: 2 })); location.reload(); }, n); await sleep(900); };

  await open(1920, 1);
  let s = await until(x => x.cls === 'off');
  ck(s.cls === 'off' && s.txt === 'Запись' && s.on === 'false' && !s.pause, 'at rest: «Запись», no pause button');
  ck(J.asked.length === 0, 'opening the page switches nothing on');
  await press('vjb'); s = await until(x => x.cls === 'recording');
  ck(s.cls === 'recording' && s.on === 'true' && s.pause && /пишет с .* фраз сегодня 12/.test(s.title), 'a press records, the hint says since when and how many phrases');
  if (shot) fs.writeFileSync(shot, Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1920, height: 44, scale: 1 } })).data, 'base64'));
  await press('vjp'); s = await until(x => x.cls === 'paused');
  ck(s.txt === 'Пауза' && s.pause, 'the pause');
  await press('vjp'); s = await until(x => x.cls === 'recording');
  await press('vjb'); s = await until(x => x.cls === 'off');
  ck(J.asked.join() === '/api/record,/api/pause,/api/record,/api/stop' && J.heads.every(h => h === '1'), 'four presses, four orders to the journal: ' + J.asked.map(a => a.slice(5)).join(', '));
  J.state = 'recording'; s = await until(x => x.cls === 'recording');
  ck(s.cls === 'recording', 'switched on by the keys: the button follows by itself');
  J.state = 'trouble'; s = await until(x => x.cls === 'trouble');
  ck(s.txt === 'Нет звука' && /микрофон молчит/.test(s.title), 'no sound is said on the button');
  J.up = false; s = await until(x => x.cls === 'none');
  ck(s.cls === 'none' && s.txt === 'Запись' && /не запущен/.test(s.title), 'the journal is not running: the button is dim');
  J.up = true; J.state = 'off'; J.asked.length = 0; await press('vjb'); s = await until(x => x.cls === 'recording');
  ck(s.cls === 'recording' && J.asked.join() === '/api/record', 'the journal is back: the first press records');
  // nothing on the bar runs into the next thing or off the screen
  for (const w of [1920, 1600, 1366]) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 960, deviceScaleFactor: 1, mobile: false }); await sleep(700);
    const over = await evaluate(cdp, () => { const v = [...document.querySelectorAll('#tb > *')].filter(e => e.offsetWidth && getComputedStyle(e).display !== 'none').map(e => [e.id || e.className, e.getBoundingClientRect()]).sort((a, b) => a[1].left - b[1].left);
      const out = []; v.forEach(([n, r], i) => { if (r.right > innerWidth + 1) out.push(n + ' leaves the window by ' + Math.round(r.right - innerWidth)); if (i && r.left < v[i - 1][1].right - 5) out.push(v[i - 1][0] + ' × ' + n); }); return out; });
    ck(!over.length, w + ' px: the bar holds' + (over.length ? ': ' + over.join('; ') : ''));
  }
  await open(1920, 3); await sleep(2500);
  const W = await evaluate(cdp, () => [...document.querySelectorAll('#wins235 iframe')].map(f => { const b = f.contentDocument.getElementById('vjb'); return Boolean(b && b.offsetWidth); }));
  ck(W.length === 3 && W[0] && !W[1] && !W[2], 'three windows: one button, in the first (' + W.join(', ') + ')');
} finally { await B.close(); }
console.log(bad ? bad + ' check(s) failed' : 'all checks passed');
process.exit(bad ? 1 : 0);
