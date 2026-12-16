// The hidden voice page (operator 04.12.2026: «даже если 23.5 закрыто было … важно, чтобы эта озвучка всегда была»).
// The blue 70 % / 50 % are counted by the page 23.5 itself (tp235.js::tpLevels, the family's window clock) and handed to
// the server (POST /api/voice/levels); the server's minute poll says when the price reaches them (lab/dr_voice.py).
// So that the voice never depends on the operator's own browser, this keeper holds one headless Microsoft Edge with
// 23.5 in three windows (YM · ES · NQ) on its own profile (lab/.runtime/voice_page): the same code as the operator's
// screen, so the same levels; nobody hovers or pins there, so it hands over the window at rest. Its usage journal is off
// (drlab.usage235.off), it plays no sound. Every 30 s it checks that the page is alive and the three charts are drawn;
// otherwise it reloads it, and restarts Edge if Edge is gone. One instance: it holds 127.0.0.1:8748. Started by
// start-dr-lab-23-5.ps1. Log: lab/.runtime/voice_page.log.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RT = path.join(HERE, '.runtime');
const LOG = path.join(RT, 'voice_page.log');
const URL_ = 'http://127.0.0.1:8735/23-5/';
const PORT = 9334;
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
const log = m => { try { fs.mkdirSync(RT, { recursive: true }); fs.appendFileSync(LOG, new Date().toISOString() + ' ' + m + '\n'); } catch {} };
const sleep = ms => new Promise(r => setTimeout(r, ms));

let edge = null;
function startEdge() {
  edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--mute-audio', '--hide-scrollbars', '--window-size=1900,1000',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + path.join(RT, 'voice_page'), '--no-first-run',
    // a fresh profile must not sign in to the Windows account nor sync anything (Edge does both by itself otherwise)
    '--disable-sync', '--no-default-browser-check', '--disable-features=msImplicitSignin,msEdgeSyncConsent,msSyncConsentDialog,EdgeSync', URL_], { stdio: 'ignore', windowsHide: true });
  edge.on('exit', () => { edge = null; });
  log('edge started');
}
async function target() {
  try { const L = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`, { signal: AbortSignal.timeout(3000) })).json()).filter(x => x.type === 'page' && !/^edge:|^chrome:/.test(x.url));
    return L.find(x => x.url.startsWith(URL_)) || L[0]; }
  catch { return null; }
}
async function evaluate(t, expression) {
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
  const r = await new Promise(ok => {
    const timer = setTimeout(() => ok(null), 10000);
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id === 1) { clearTimeout(timer); ok(d.result?.result?.value ?? null); } };
    ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
  });
  ws.close();
  return r;
}
// the page's state: 'ok' when the three windows have their day drawn, else what is missing
const CHECK = `(() => {
  if (!location.href.startsWith(${JSON.stringify(URL_)})) return 'away';
  if (localStorage.getItem('drlab.voice235') !== '1') { localStorage.setItem('drlab.voice235', '1'); location.reload(); return 'voice mark set'; }
  const fr = [...document.querySelectorAll('iframe')];
  if (fr.length !== 3) return 'frames ' + fr.length;
  for (const f of fr) { const d = f.contentWindow && f.contentWindow.__d24; if (!d || !d.A || !d.A.day || d.A.day.status !== 'ok') return 'loading ' + (d && d.A && d.A.inst); }
  return 'ok';
})()`;
// operator 16.12: drlab.voice235 marks this profile as the one page whose levels the voice and TradingView take
// (tp235.js::tpVoice, lab/server.py); the operator's own tabs never carry it
const OPEN = `(() => { localStorage.setItem('drlab.d235.layout', '{"n":3,"v":2}'); localStorage.setItem('drlab.usage235.off', '1'); localStorage.setItem('drlab.voice235', '1');
  location.href = ${JSON.stringify(URL_)}; return 1; })()`;

let bad = 0, last = '';
async function tick() {
  // an Edge already answering on the port (left by an earlier keeper) is used as it is, never started twice
  let t = await target();
  if (!t) {
    if (!edge) { startEdge(); await sleep(4000); }
    t = await target();
    if (!t) { bad++; if (bad > 3 && edge) { edge.kill(); edge = null; bad = 0; } return; }
  }
  let s = null;
  try { s = await evaluate(t, CHECK); } catch {}
  if (s !== last) { log('page: ' + s); last = s; }
  if (s === 'ok') { bad = 0; return; }
  bad++;
  // a fresh profile, a page elsewhere or one that does not come up within ~2 minutes is opened again
  if (s === 'away' || s == null || /^frames/.test(s) && bad > 2 || bad > 4) {
    try { await evaluate(t, t.url.startsWith('http://127.0.0.1:8735') ? OPEN : `location.href = ${JSON.stringify(URL_)}`); } catch {}
    if (!t.url.startsWith('http://127.0.0.1:8735')) { await sleep(4000); const t2 = await target(); if (t2) try { await evaluate(t2, OPEN); } catch {} }
    log('page opened again (' + s + ')'); bad = 0;
  }
}

if (!EDGE) { log('no Microsoft Edge: the hidden voice page is not run'); process.exit(0); }
const guard = net.createServer();
guard.once('error', () => process.exit(0));                    // another keeper already runs
guard.listen(8748, '127.0.0.1', () => {
  log('started');
  const loop = async () => { try { await tick(); } catch (e) { log('tick: ' + e.message); } setTimeout(loop, 30000); };
  loop();
});
process.on('exit', () => { try { edge && edge.kill(); } catch {} });
