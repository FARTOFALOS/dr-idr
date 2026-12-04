// «Кластеры DR» solo (operator 04.12.2026: «если я включаю на глаз эти кластеры, то автоматически отключаются все другие
// скрипты … чтобы видеть кластеры»). A background watcher of TradingView Desktop through its debug port 9222 (the same
// door the live candles of 23.5 come through). Once a second, on every chart page, for every pane that holds the study
// «Кластеры DR …»:
//   its eye turned on  -> the other indicators of that pane that are visible now get their eye off; their ids are kept
//                         (in the page and in its localStorage, so a restart of this watcher loses nothing);
//   its eye turned off -> exactly those indicators get their eye back; the ones the operator had hidden stay hidden.
// Only the eye (the study's visibility) is touched — never inputs, never the study list. The state seen first is taken as
// it is (nothing is done at start). Single instance: it holds 127.0.0.1:8749. Started by start-dr-lab-23-5.ps1.
// Actions are written to lab/.runtime/tv_solo.log.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LOG = path.join(HERE, '.runtime', 'tv_solo.log');
const log = (m) => { try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, new Date().toISOString() + ' ' + m + '\n'); } catch {} };

// the page side: runs inside the TradingView chart page, returns what it did (or null)
export const PAGE = `(() => {
  const a = window.TradingViewApi; if (!a || !a.chartsCount) return null;
  const S = window.__drSolo || (window.__drSolo = {}), did = [];
  for (let p = 0; p < a.chartsCount(); p++) {
    let ch; try { ch = a.chart(p); } catch (e) { continue; }
    const studies = ch.getAllStudies(), cl = studies.find(s => /^Кластеры DR/.test(s.name));
    if (!cl) continue;
    const api = ch.getStudyById(cl.id), vis = api.isVisible();
    const key = a.layoutId() + '|' + p + '|' + cl.id, ls = 'drSolo|' + key;
    const st = S[key] || (S[key] = { prev: vis, hidden: JSON.parse(localStorage.getItem(ls) || '[]') });
    if (vis && !st.prev) {
      const hidden = [];
      for (const s of studies) { if (s.id === cl.id) continue; const x = ch.getStudyById(s.id); if (x.isVisible()) { x.setVisible(false); hidden.push(s.id); } }
      st.hidden = hidden; localStorage.setItem(ls, JSON.stringify(hidden));
      did.push(ch.symbol() + ': кластеры включены, скрыто ' + hidden.length + ' (' + studies.filter(s => hidden.includes(s.id)).map(s => s.name.slice(0, 24)).join(' · ') + ')');
    } else if (!vis && st.prev) {
      let n = 0; for (const id of st.hidden) { try { ch.getStudyById(id).setVisible(true); n++; } catch (e) {} }
      did.push(ch.symbol() + ': кластеры выключены, возвращено ' + n);
      st.hidden = []; localStorage.removeItem(ls);
    }
    st.prev = vis;
  }
  return did;
})()`;

const conns = new Map();   // target id -> { ws, seq, wait }
async function connect(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
  const c = { ws, seq: 0, wait: new Map() };
  ws.onmessage = (m) => { const d = JSON.parse(m.data); const f = c.wait.get(d.id); if (f) { c.wait.delete(d.id); f(d); } };
  ws.onclose = () => conns.delete(t.id);
  conns.set(t.id, c);
  return c;
}
function evaluate(c, expression) {
  const id = ++c.seq;
  return new Promise((ok) => {
    const timer = setTimeout(() => { c.wait.delete(id); ok(null); }, 3000);
    c.wait.set(id, (d) => { clearTimeout(timer); ok(d.result?.result?.value ?? null); });
    c.ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } }));
  });
}

async function tick() {
  let list;
  try { list = await (await fetch('http://127.0.0.1:9222/json/list', { signal: AbortSignal.timeout(2000) })).json(); }
  catch { return; }                                             // TradingView closed or without the channel: wait
  const pages = list.filter((x) => x.type === 'page' && /tradingview\.com\/chart/.test(x.url));
  for (const t of pages) {
    try {
      const c = conns.get(t.id) || await connect(t);
      const did = await evaluate(c, PAGE);
      if (Array.isArray(did)) for (const m of did) log(m);
    } catch { conns.delete(t.id); }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const guard = net.createServer();
  guard.once('error', () => process.exit(0));                  // another watcher already runs
  guard.listen(8749, '127.0.0.1', () => {
    log('started');
    const loop = async () => { await tick(); setTimeout(loop, 1000); };
    loop();
  });
}
