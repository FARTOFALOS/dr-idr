// Health of TradingView Desktop as the 23.5 bridges see it (operator 09.12, 21:13: «TradingView не отвечает», he had to
// restart it; nothing kept what was going on inside). One line per run appended to lab/.runtime/logs/tv-health.log:
// for every chart page on the CDP port 9222 — how long a trivial evaluate takes (the page's main thread latency, the
// thing the bridges wait on), its JS heap, its DOM node count and how many data-channel sessions are open; plus the
// memory and CPU seconds of the TradingView processes. Read only: one Runtime.evaluate per page, nothing is changed.
// Run by watchdog-dr-lab-23-5.ps1 every 2 min; by hand: node lab/tv_health.mjs [--print]
import { appendFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOG = join(dirname(fileURLToPath(import.meta.url)), '.runtime', 'logs', 'tv-health.log');
const PROBE = `(() => { const ca = window.TradingViewApi && window.TradingViewApi._chartApiInstance;
  let s = null; try { const v = ca && (ca._sessions || ca._chartSessions); s = v ? (v instanceof Map ? v.size : Object.keys(v).length) : null; } catch (e) {}
  const m = performance.memory || {};
  return { heap: Math.round((m.usedJSHeapSize || 0) / 1048576), nodes: document.getElementsByTagName('*').length, sessions: s }; })()`;

function evalOn(ws, timeout = 8000) {
  return new Promise(resolve => {
    const t0 = Date.now(); let sock;
    const done = v => { clearTimeout(timer); try { sock.close(); } catch {} resolve({ ms: Date.now() - t0, ...v }); };
    const timer = setTimeout(() => done({ error: 'no answer in ' + timeout + ' ms' }), timeout);
    try { sock = new WebSocket(ws); } catch (e) { return done({ error: String(e) }); }
    sock.onopen = () => sock.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: PROBE, returnByValue: true } }));
    sock.onmessage = e => { const r = JSON.parse(e.data); if (r.id === 1) done(r.result && r.result.result ? r.result.result.value || {} : { error: JSON.stringify(r.error || r).slice(0, 120) }); };
    sock.onerror = () => done({ error: 'socket error' });
  });
}

const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
let line;
try {
  const ctl = new AbortController(); setTimeout(() => ctl.abort(), 4000);
  const pages = (await (await fetch('http://127.0.0.1:9222/json/list', { signal: ctl.signal })).json())
    .filter(p => p.type === 'page' && /tradingview\.com\/chart/i.test(p.url || ''));
  const res = await Promise.all(pages.map(p => evalOn(p.webSocketDebuggerUrl)));
  line = pages.map((p, i) => { const r = res[i], lay = (p.url.match(/chart\/([^/?]+)/) || [])[1];
    return r.error ? `${lay}:${p.id.slice(0, 4)} ${r.ms}ms ERROR ${r.error}` : `${lay}:${p.id.slice(0, 4)} ${r.ms}ms heap ${r.heap}MB nodes ${r.nodes} sessions ${r.sessions ?? '?'}`; }).join(' | ') || 'no chart pages';
} catch (e) { line = 'CDP 9222 not answering: ' + (e.name === 'AbortError' ? 'timeout' : e.message); }
try {
  const ps = execFileSync('powershell.exe', ['-NoProfile', '-Command',
    "$p=@(Get-Process TradingView -ErrorAction SilentlyContinue); if($p.Count){'{0} procs {1} MB cpu {2} s' -f $p.Count,[int](($p|Measure-Object WS -Sum).Sum/1MB),[int](($p|Measure-Object CPU -Sum).Sum)}else{'not running'}"],
    { encoding: 'utf8', timeout: 15000, windowsHide: true }).trim();
  line += ' || TV ' + ps;
} catch {}
mkdirSync(dirname(LOG), { recursive: true });
appendFileSync(LOG, `${stamp()} ${line}\n`);
if (process.argv.includes('--print')) console.log(line);
