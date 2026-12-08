// «Кластеры DR» solo (operator 04.12.2026: «если я включаю на глаз эти кластеры, то автоматически отключаются все другие
// скрипты … чтобы видеть кластеры»). A background watcher of TradingView Desktop through its debug port 9222 (the same
// door the live candles of 23.5 come through). Once a second, on every chart page, for every pane that holds the study
// «Кластеры DR …»:
//   its eye turned on  -> the other indicators of that pane that are visible now get their eye off; their ids are kept
//                         (in the page and in its localStorage, so a restart of this watcher loses nothing);
//   its eye turned off -> exactly those indicators get their eye back; the ones the operator had hidden stay hidden.
// Operator 07.12: «оставь только ту часть 90, которая рисует уровни DR/IDR с их логикой, все SD и зелёные узлы» — a visible
// «90» that has the input «Только DR/IDR, SD и узлы …» (v123 on) is not hidden: that one input is turned on, and off
// again with the eye (only if it was off before). A 90 without it is hidden as any other study.
// Otherwise only the eye (the study's visibility) is touched — never other inputs, never the study list. The state seen
// first is taken as it is (nothing is done at start). Single instance: it holds 127.0.0.1:8749. Started by start-dr-lab-23-5.ps1.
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
    // kept: an array of hidden ids (before 07.12) or { hidden, solo: [{ id, in }] }
    const load = () => { const v = JSON.parse(localStorage.getItem(ls) || '[]'); return Array.isArray(v) ? { hidden: v, solo: [] } : { hidden: v.hidden || [], solo: v.solo || [] }; };
    const st = S[key] || (S[key] = Object.assign({ prev: vis }, load()));
    if (!st.solo) st.solo = [];
    if (vis && !st.prev) {
      const hidden = [], solo = [];
      for (const s of studies) {
        if (s.id === cl.id) continue;
        const x = ch.getStudyById(s.id);
        if (!x.isVisible()) continue;
        const sw = /^90min/.test(s.name) ? x.getInputsInfo().find(i => /^Только DR\\/IDR, SD и узлы/.test(i.name)) : null;
        if (sw) {
          const now = x.getInputValues().find(v => v.id === sw.id);
          if (!now || now.value !== true) { x.setInputValues([{ id: sw.id, value: true }]); solo.push({ id: s.id, in: sw.id }); }
          continue;
        }
        x.setVisible(false); hidden.push(s.id);
      }
      st.hidden = hidden; st.solo = solo; localStorage.setItem(ls, JSON.stringify({ hidden, solo }));
      did.push(ch.symbol() + ': кластеры включены, скрыто ' + hidden.length + ' (' + studies.filter(s => hidden.includes(s.id)).map(s => s.name.slice(0, 24)).join(' · ') + ')' +
        (solo.length ? ', 90: только DR/IDR, SD и узлы' : ''));
    } else if (!vis && st.prev) {
      let n = 0; for (const id of st.hidden) { try { ch.getStudyById(id).setVisible(true); n++; } catch (e) {} }
      let m = 0; for (const o of st.solo) { try { ch.getStudyById(o.id).setInputValues([{ id: o.in, value: false }]); m++; } catch (e) {} }
      did.push(ch.symbol() + ': кластеры выключены, возвращено ' + n + (m ? ', 90 снова целиком' : ''));
      st.hidden = []; st.solo = []; localStorage.removeItem(ls);
    }
    // operator 08.12 («на ЕС и ВАЕМ … не показываются 90-минутные циклы, хотя … включен»): the switch stayed on after the
    // eye went off — «90» had been swapped to a new version (new id, its inputs carried) while the eye was on, and a
    // switch already on when the eye came on was never recorded. The switch belongs to the eye alone, so while the eye is
    // off every «90» of the pane with the switch on gets it off (each second, whatever the history)
    if (!vis) for (const s of studies) {
      if (!/^90min/.test(s.name)) continue;
      try {
        const x = ch.getStudyById(s.id), sw = x.getInputsInfo().find(i => /^Только DR\\/IDR, SD и узлы/.test(i.name));
        const now = sw && x.getInputValues().find(v => v.id === sw.id);
        if (now && now.value === true) { x.setInputValues([{ id: sw.id, value: false }]); did.push(ch.symbol() + ': кластеры выключены, а 90 был «только DR/IDR» — 90 снова целиком'); }
      } catch (e) {}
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
