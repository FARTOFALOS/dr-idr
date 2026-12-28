// DR Lab 23.5 · the button Volatility listens to NQ in the window of any instrument (volatility235.js, operator 24.12.2026).
//
//     node tests/volatility235_page.mjs [http://127.0.0.1:8735]
//
// 24.12 at 05:55 a press in the window of YM left NQ without a watch. The page files are those of this working copy;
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
let on = true, call = null, near = null; const asked = [];
const state = () => ({ ok: true, on, draw: 0, id: 'NQ-1', instrument: 'NQ', box: '', say: 'Позову, когда ход станет самым большим за 45 минут.', ...(on && near ? { near } : {}), ...(call ? { call } : {}) });
const B = await startChrome();
try {
  const { cdp } = B, send = (id, body, type) => cdp.send('Fetch.fulfillRequest', { requestId: id, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') });
  cdp.on('Fetch.requestPaused', async p => {
    const u = new URL(p.request.url);
    try {
      if (u.pathname === '/api/volatility') {
        if (p.request.method === 'POST') { const q = JSON.parse(p.request.postData); asked.push(q.cmd); on = q.cmd !== 'off'; }
        return await send(p.requestId, JSON.stringify(state()), 'application/json');
      }
      const f = u.pathname.endsWith('/23-5/') ? 'index.html' : 'd24.js';
      await send(p.requestId, fs.readFileSync(path.join(dist, f)), f.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8');
    } catch (e) { console.log('  test server: ' + e.message); }
  });
  await cdp.send('Fetch.enable', { patterns: ['/23-5/', '/23-5/?*', '/23-5/d24.js*', '/api/volatility*'].map(x => ({ urlPattern: base + x })) });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 960, deviceScaleFactor: 1, mobile: false });
  const look = () => evaluate(cdp, () => { const b = document.getElementById('volb'); return b && { on: b.getAttribute('aria-pressed') === 'true', title: b.title, word: document.getElementById('volw').textContent, toast: (document.getElementById('volToast') || {}).textContent }; });
  const until = async f => { for (let i = 0; i < 80; i++) { const s = await look().catch(() => null); if (s && f(s)) return s; await sleep(100); } return look(); };
  const open = async i => { await cdp.send('Page.navigate', { url: base + '/23-5/?' + Date.now() + '#usage=0&inst=' + i }); await sleep(2500); };
  const press = () => evaluate(cdp, () => document.getElementById('volb').click());

  await open('NQ'); let s = await until(x => x.on);
  ck(s.on && s.title.startsWith('NQ'), 'NQ waits: green in the window of NQ');
  await open('YM'); s = await until(x => x.on);
  ck(s.on && s.title.startsWith('NQ'), 'green in the window of YM too, and the hint says NQ');
  await press(); s = await until(x => !x.on); const off = !s.on;
  await press(); s = await until(x => x.on);
  ck(off && s.on && s.title.startsWith('NQ') && asked.join() === 'off,auto', 'two presses there: off, and NQ again (' + asked.join(', ') + ')');
  // operator 28.12: «давай подписью кнопки» — while it is silent, how near the last hour came to a call
  const quiet = () => evaluate(cdp, () => { const w = document.getElementById('volw'); return { shows: w.innerText, cls: w.className, tip: w.title }; });
  let q = await quiet(); ck(q.shows === 'жду', 'nothing to measure yet: ' + q.shows);
  near = { t: 1798476540, k: .947, text: '11:49, 95 %', say: 'За последний час молчания ближе всего было в 11:49: 41,75 п. за 4 мин из нужных 44,25 (95 %).' };
  s = await until(x => x.word.startsWith('ближе')); q = await quiet();
  ck(q.shows === 'ближе всего 11:49, 95 %' && q.cls === '' && q.tip === near.say && s.title.includes(near.say), 'silent: «' + q.shows + '», quiet, the numbers are in the hint');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 700, deviceScaleFactor: 1, mobile: false }); await sleep(1500); q = await quiet();
  ck(q.shows === '11:49, 95 %' && q.tip === near.say, 'a narrow window: only the minute and the percent (' + q.shows + ')');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 960, deviceScaleFactor: 1, mobile: false }); await sleep(1500);
  ck((await quiet()).shows === 'ближе всего 11:49, 95 %', 'a wide one again: in full');
  const now = Math.floor(Date.now() / 1000); call = { t: now - 60, at: now, dir: 1, gaps: 1, text: '06:02 · long · крупнейший за 45 мин · 24 п. за 2 мин · BISI' };
  s = await until(x => x.word.startsWith('06:02'));
  ck(s.on && s.word.startsWith('06:02') && (s.toast || '').includes('24 п. за 2 мин') && s.title.includes('Последний раз: 06:02'), 'a call: still green, the call is shown (' + s.word + ')');
  ck((await quiet()).tip === '', 'the word of a call has no hint of a miss');
  const plate = () => evaluate(cdp, () => { const e = document.getElementById('volToast'), r = e.getBoundingClientRect(), m = document.getElementById('cv').getBoundingClientRect(); return { shown: !e.hidden && !e.classList.contains('out'), text: e.innerText, area: r.width * r.height, top: r.top - m.top, gap: m.right - r.right }; });
  let p = await plate();
  ck(p.shown && p.text.startsWith('Long · 24 п. за 2 мин') && p.text.includes('BISI'), 'the plate: ' + p.text.replace('\n', ' / '));
  ck(p.area < 6000 && p.top < 12 && p.gap < 200, 'small, in the top right corner of the chart (' + Math.round(p.area) + ' px², was 16000)');
  await evaluate(cdp, () => document.getElementById('volToast').click()); await sleep(2500);
  ck(!(await plate()).shown, 'a click closes it, the next poll does not bring it back');
  call = { ...call, gaps: 2, gap_at: Math.floor(Date.now() / 1000), text: call.text + ' ×2' }; await sleep(2500);
  ck((await plate()).shown && (await plate()).text.includes('BISI ×2'), 'the second FVG of the same move shows it again');
  await sleep(27000); const late = (await plate()).shown; await sleep(5500);
  ck(late && await evaluate(cdp, () => document.getElementById('volToast').hidden), 'goes out by itself after half a minute');
  ck((await look()).word.startsWith('06:02 · long'), 'the word next to the button stays');
  call = { t: now + 600, at: Math.floor(Date.now() / 1000), dir: -1, gaps: 0, text: '06:14 · short · сильно · 60 п. за 3 мин' }; s = await until(x => x.word.startsWith('06:14'));
  ck(s.on && (s.toast || '').includes('60 п.') && !(await evaluate(cdp, () => Boolean(document.getElementById('volm')))), 'the next call without a press: shown too, no button «Пусто, жду дальше»');
} finally { await B.close(); }
console.log(bad ? bad + ' check(s) failed' : 'all checks passed');
process.exit(bad ? 1 : 0);
