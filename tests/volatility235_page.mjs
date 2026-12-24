// DR Lab 23.5 · the button Volatility in windows of different instruments (volatility235.js, operator 24.12.2026).
//
//     node tests/volatility235_page.mjs [http://127.0.0.1:8735]
//
// 24.12 at 05:55 a press in the window of YM switched off the watch of NQ. The page files are those of this working copy;
// /api/volatility is played here, so the operator's own watch is never touched. Exit code 0 = every check passed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startChrome, evaluate } from './trace_page.mjs';

const base = (process.argv[2] || 'http://127.0.0.1:8735').replace(/\/$/, '');
const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lab', 'dist', '23-5');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ck = (ok, what) => { if (!ok) bad++; console.log((ok ? '  ok   ' : '  FAIL ') + what); };
const on = { NQ: true, ES: false, YM: false }, asked = [];
const state = i => ({ ok: true, on: on[i], draw: 0, id: i + '-1', instrument: i, box: '', say: 'Позову, когда ход станет самым большим за 45 минут.' });
const B = await startChrome();
try {
  const { cdp } = B, send = (id, body, type) => cdp.send('Fetch.fulfillRequest', { requestId: id, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') });
  cdp.on('Fetch.requestPaused', async p => {
    const u = new URL(p.request.url);
    try {
      if (u.pathname === '/api/volatility') {
        let i = u.searchParams.get('instrument') || 'NQ';
        if (p.request.method === 'POST') { const q = JSON.parse(p.request.postData); i = q.instrument || 'NQ'; asked.push(q.cmd + ' ' + q.instrument); on[i] = q.cmd !== 'off'; }
        return await send(p.requestId, JSON.stringify(state(i)), 'application/json');
      }
      const f = u.pathname.endsWith('/23-5/') ? 'index.html' : 'd24.js';
      await send(p.requestId, fs.readFileSync(path.join(dist, f)), f.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8');
    } catch (e) { console.log('  test server: ' + e.message); }
  });
  await cdp.send('Fetch.enable', { patterns: ['/23-5/', '/23-5/?*', '/23-5/d24.js*', '/api/volatility*'].map(x => ({ urlPattern: base + x })) });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 960, deviceScaleFactor: 1, mobile: false });
  const look = () => evaluate(cdp, () => { const b = document.getElementById('volb'); return b && { on: b.getAttribute('aria-pressed') === 'true', title: b.title }; });
  const until = async f => { for (let i = 0; i < 80; i++) { const s = await look().catch(() => null); if (s && f(s)) return s; await sleep(100); } return look(); };
  const open = async i => { await cdp.send('Page.navigate', { url: base + '/23-5/?' + Date.now() + '#usage=0&inst=' + i }); await sleep(2500); };
  const press = () => evaluate(cdp, () => document.getElementById('volb').click());

  await open('NQ'); let s = await until(x => x.on);
  ck(s.on && s.title.startsWith('NQ'), 'NQ waits: green in the window of NQ');
  await open('YM'); await sleep(2500); s = await look();
  ck(!s.on, 'the window of YM shows its own button: grey, although NQ waits');
  await press(); s = await until(x => x.on);
  ck(s.on && s.title.startsWith('YM') && on.NQ && on.YM && asked.join() === 'auto YM', 'one press there switches YM on and leaves NQ waiting: ' + asked.join(', '));
  await press(); s = await until(x => !x.on);
  ck(!s.on && on.NQ && asked.join() === 'auto YM,off YM', 'the second press switches off YM only');
} finally { await B.close(); }
console.log(bad ? bad + ' check(s) failed' : 'all checks passed');
process.exit(bad ? 1 : 0);
