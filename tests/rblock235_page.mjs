// DR Lab 23.5 · the pullback as one strip, ½ R … 70 R (design/sozvezdiya-23-5/src/rblock235.js, operator 30.12.2026).
//
//     node tests/rblock235_page.mjs [http://127.0.0.1:8735]          (a running 23.5 server with --integration; ≈ 1 min)
//
// 1. A past day through W1, W2 and late: the strip is on without asking, its two edges are the half and the 70 % mark of
//    the pullbacks of the window on screen, both proven by the server; the frame of one cell and the second amber scale are
//    not drawn; a row's number shows only under the mouse.
//    Few sessions: five to nine, a hollow strip with the caption «W2 мало / сессий: N»; under five, the caption alone; from
//    ten, a solid strip and no caption even where the window has no place of its own.
// 2. The one checkbox brings the former view back and is remembered over a reload, his own (F5) and the page's (fresh235.js).
// 3. A past day played as if live, inside the forming M5: at W1 → W2 → late no painted frame shows a strip of another
//    window or none; what the page hands to the voice and TradingView and the blue 70 % / 50 % are the same with the layer
//    on and off.
// Nothing is written: the played day, the voice levels and every other POST but the check of numbers are answered here.
import { startChrome, evaluate } from './trace_page.mjs';

const base = (process.argv[2] || 'http://127.0.0.1:8735').replace(/\/$/, '');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let n = 0;
const ck = (ok, what, more) => { if (!ok) throw new Error(what + (more === undefined ? '' : ' · ' + JSON.stringify(more))); n++; console.log('PASS ' + what); };

const B = await startChrome(), { cdp } = B, thrown = [];
cdp.on('Runtime.exceptionThrown', p => thrown.push(p.exceptionDetails.exception?.description?.slice(0, 300) || p.exceptionDetails.text));
// the played day: { date, day, now, posts }; null = the server's own answers
let play = null, build = null;                                      // build: the id build.txt names instead of the server's
cdp.on('Fetch.requestPaused', async p => {
  const u = new URL(p.request.url), P = u.pathname, requestId = p.requestId, post = p.request.method === 'POST';
  const say = o => cdp.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(o)).toString('base64') });
  if (P.endsWith('/build.txt')) return build ? cdp.send('Fetch.fulfillRequest', { requestId, responseCode: 200, body: Buffer.from(build + '\n').toString('base64') }) : cdp.send('Fetch.continueRequest', { requestId });
  if (P === '/api/voice/levels') { if (play) play.posts.push(p.request.postData); return say({ status: 'ok' }); }
  if (post && P !== '/api/d24/verify') return say({ status: 'off' });
  if (!play) return cdp.send('Fetch.continueRequest', { requestId });
  if (post) return cdp.send('Fetch.continueRequest', { requestId, postData: Buffer.from(JSON.stringify(Object.assign(JSON.parse(p.request.postData), { date: play.date }))).toString('base64') });
  if (P === '/api/d24/day') return say(playedDay());
  if (/^\/api\/(d24|integration)\//.test(P)) { u.searchParams.set('date', play.date); return cdp.send('Fetch.continueRequest', { requestId, url: u.href }); }
  return cdp.send('Fetch.continueRequest', { requestId });
});
await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/*' }, { urlPattern: '*/build.txt*' }] });
// the M5 closed by the minute, and the running one: its first minute flat, then its whole range (the low only deepens)
function playedDay() {
  const m = play.now, t = Math.floor(m / 5) * 5, f = m > t && play.day.bars.find(b => b[0] === t), bars = play.day.bars.filter(b => b[0] + 5 <= m);
  if (f) bars.push(m - t === 1 ? [t, f[1], f[1], f[1], f[1]] : [t, f[1], f[2], f[3], f[1]]);
  return Object.assign({}, play.day, { bars, now: m + 0.05, source: 'live', fetched_at: new Date().toISOString() });
}
// before the page's own code: the drawing calls of one forced render, and the strip of every painted frame
await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  const P = CanvasRenderingContext2D.prototype, D = window.__draw = { on: false, text: [], line: [], move: [], rect: [] };
  let path = [];
  const wrap = (m, f) => { const g = P[m]; P[m] = function (...a) { if (D.on) f(this, a); return g.apply(this, a); }; };
  wrap('fillText', (c, a) => D.text.push([a[0], a[1], a[2]]));
  wrap('fillRect', (c, a) => D.rect.push([a[0], a[1], a[2], c.fillStyle]));
  wrap('beginPath', () => { path = []; });
  wrap('moveTo', (c, a) => { path.push(a); D.move.push(a); });
  wrap('lineTo', (c, a) => path.push(a));
  wrap('stroke', c => { if (path.length === 2) D.line.push([path[0][0], path[0][1], path[1][0], c.strokeStyle, c.lineWidth, c.getLineDash().join()]); });
  const fr = window.__frames = [];
  (function tick() {
    try {
      const V = window.__d24 && window.__d24.V, F = V && V.ctx && V.ctx.F, T = F && F._tp, R = V && V.rb;
      const q = T ? [T.w, R ? R.w : null, R && R.k0 != null ? R.k0 + '…' + R.k1 : null, V.ctx.obs].join('|') : null;
      if (q && fr[fr.length - 1] !== q) fr.push(q);
    } catch (e) { /* the page is still starting */ }
    requestAnimationFrame(tick);
  })();
})();` });

const settled = () => evaluate(cdp, () => {
  const d = window.__d24, V = d && d.V;
  if (!V || !V.ctx || !V.ctx.F || !V.ctx.F._tp || !V.ctx.F._tp.w || !d.passports().length) return false;
  d.verify();
  return !d.contract().unchecked;
});
async function open(fragment, wait = true) {
  await cdp.send('Page.navigate', { url: 'about:blank' });
  await cdp.send('Page.navigate', { url: base + '/23-5/#usage=0&' + fragment });
  for (let i = 0; wait && i < 160; i++) { await sleep(150); if (await settled()) { await sleep(150); return; } }
  if (wait) throw new Error('the screen is not ready: ' + fragment);
}
// one forced render with every drawing call written down
const view = () => evaluate(cdp, () => {
  const d = window.__d24, D = window.__draw;
  D.text = []; D.line = []; D.move = []; D.rect = []; D.on = true; d.render(true); D.on = false;
  const V = d.V, F = V.ctx.F, w = F._tp.w, A = V.proj, ks = F.ev.R.pts.map(q => q.k).sort((a, b) => b - a), R = V.rb, need = q => ks[Math.ceil(q * ks.length) - 1];
  const own = d.passports().filter(p => p.estimand === 'EST:B-RX-BAND-R' && p.snapshot_id === F.r.snapshot_id && p.params.k0 === -100000);
  const price = y => { const a = V.Y(F.u2p(0)), b = V.Y(F.u2p(1)); return F.u2p(0) + (y - a) / (b - a) * (F.u2p(1) - F.u2p(0)); };
  // how bright each row of R is painted: the opacity of its longest rectangle
  const paint = V.projBars.filter(q => q.ev === 'R').map(q => [q.k, Math.max(0, ...D.rect.filter(r => Math.abs(r[0] - q.x0) < 0.01 && Math.abs(r[1] - q.top - 0.5) < 0.01 && r[2] > 2).map(r => +(/,\s*([\d.]+)\)$/.exec(r[3]) || [0, 1])[1]))]);
  const inside = k => R && R.k0 != null && k >= R.k0 && k < R.k1;
  return { bright: Math.min(1, ...paint.filter(q => inside(q[0])).map(q => q[1])), dim: Math.max(0, ...paint.filter(q => !inside(q[0])).map(q => q[1])), w, n: ks.length, want: [need(0.7), need(0.5) + 1], rb: R && { w: R.w, k: R.k0 != null ? [R.k0, R.k1] : null, state: R.state, few: !!R.few }, places: F.zones.R.zones.length,
    caption: D.text.filter(q => / мало$|^сессий: /.test(q[0])).map(q => q[0]).join(', '),
    proven: R && R.k0 != null && [R.k0, R.k1 - 1].every(k => own.some(p => p.params.k1 === k && p.checked && !p.violation)),
    frame: !!V.tpFocus, scale: D.move.some(a => a[0] === V.plot.w - 24),
    // the numbers of R's rows stand at the left of the narrow column
    rows: D.text.filter(([t, x, y]) => /^\d+(,\d)?$/.test(t) && x >= A.x && x < A.x + 12 && y > 40 && y < A.h - 16).map(q => q[0]),
    word: D.text.some(q => q[0] === '70% мельче'), old: D.text.some(q => /^(½·)?70 R|^½ R$/.test(q[0])),
    blue: D.line.filter(q => q[0] === 0 && q[2] === V.plot.w && /47, ?140, ?255/.test(q[3])).map(q => [Math.round(price(q[1]) * 4) / 4, q[3], q[4], q[5]]),
    px: Math.abs(price(1) - price(0)), box: document.getElementById('cv').getBoundingClientRect().toJSON(), viol: d.contract().violations, saved: localStorage.getItem('drlab.d235.rb'), ticked: d.st.L.rb,
    bars: V.projBars.filter(q => q.ev === 'R' && q.bot - q.top > 3 && q.top > 45 && q.bot < A.h - 20).map(q => ({ k: q.k, x: (q.x0 + q.x1) / 2, y: (q.top + q.bot) / 2, n: q.n })), N: F.N };
});
const tick = on => evaluate(cdp, new Function(`const b = document.querySelector('#menu input[data-l=rb]'); if (b.checked !== ${on}) b.click(); return b.checked;`));

try {
  // ── 1. a past day ──
  const DAY = 'date=2025-12-22&inst=NQ&session=RDR&at=';
  for (const [at, w] of [['10:40', 'W1'], ['11:10', 'W2'], ['13:00', 'LATE']]) {
    await open(DAY + at);
    const v = await view(), t = `NQ RDR 22.12.2025 ${at}, ${w}: `;
    ck(v.w === w && v.ticked === true && v.saved === null, t + 'the window is on screen and the strip is on by itself', v);
    ck(v.rb.w === w && JSON.stringify(v.rb.k) === JSON.stringify(v.want) && v.proven, t + 'the strip stands from the half to the 70 % mark of its ' + v.n + ' pullbacks, both proven', v);
    ck(v.word && !v.frame && !v.scale && !v.old && !v.rows.length, t + 'no frame of one cell, no second amber scale, no numbers beside the rows', v);
    ck(v.bright > 2 * v.dim && v.dim < 0.4, t + 'the rows outside the strip are dim: ' + v.dim.toFixed(2) + ' against ' + v.bright.toFixed(2) + ' and more inside', v);
    ck(!v.viol.length, t + 'no contract violation', v.viol);
  }
  { const q = await view(); ck(q.n >= 10 && !q.places && !q.rb.few && !q.caption, 'the same late: ' + q.n + ' sessions and no place of its own: a solid strip, no caption «мало»', q); }
  const at = await view(), row = at.bars.filter(q => at.rb.k && (q.k < at.rb.k[0] || q.k >= at.rb.k[1]))[0];
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Math.round(at.box.x + row.x), y: Math.round(at.box.y + row.y) });
  await sleep(500);
  const hov = await view(), pct = (Math.round(1000 * row.n / at.N) / 10).toFixed(1).replace('.', ',');
  ck(hov.rows.length === 1 && hov.rows[0] === pct, 'a quiet row under the mouse says its number (' + pct + ' %)', { rows: hov.rows, row });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });

  await open('date=2025-10-08&inst=ES&session=ODR&at=04:50');
  let few = await view();
  ck(few.n === 8 && !few.places && few.rb.few && few.rb.k && few.proven && few.word && few.caption === 'W2 мало, сессий: 8', 'ES ODR 08.10.2025 04:50, W2 with 8 sessions: a hollow strip and the caption', few);
  await open('date=2025-04-25&inst=NQ&session=RDR&at=12:35'); few = await view();
  ck(few.n === 2 && !few.rb.k && !few.word && !few.old && few.caption === 'W2 мало, сессий: 2', 'NQ RDR 25.04.2025 12:35, W2 with 2 sessions: no strip, the caption alone', few);

  // ── 2. the checkbox ──
  await open(DAY + '11:10');
  ck(await tick(false) === false, 'the layer has its checkbox in ⚙ → Слои');
  await sleep(300); await settled(); await sleep(600);
  let v = await view();
  ck(!v.rb && !v.word && v.old && v.scale && v.rows.length > 0 && v.saved === '0', 'unticked: the former view (the marks ½ and 70 R, the second scale, the numbers of the rows)', v);
  await open(DAY + '11:10'); v = await view();
  ck(!v.rb && v.ticked === false && v.old && v.scale, 'after a reload the former view stays', v);
  await evaluate(cdp, () => dispatchEvent(new StorageEvent('storage', { key: 'drlab.d235.rb', newValue: '1' })));
  await sleep(300); v = await view();
  ck(v.rb && v.word && v.ticked === true, 'a choice made in another window of the split screen comes here too', v);
  await open(DAY + '11:10'); await tick(true); v = await view();
  ck(v.rb && v.saved === '1', 'ticked again: the strip is back and remembered', v);

  // ── 3. the same as live ──
  const date = '2025-12-16', minutes = [268, 276, 277, 278, 284, 285, 286, 287, 288, 291], seen = {};
  const day = await (await fetch(`${base}/api/d24/day?instrument=NQ&date=${date}`)).json();
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.setItem('drlab.voice235', '1'); } catch (e) { /* about:blank */ }" });   // this browser only: hand the levels over, as the hidden voice page
  for (const on of [1, 0]) {
    play = { date, day, now: minutes[0], posts: [] };
    await open('inst=NQ&rb=' + on);
    const blue = [];
    for (const m of minutes) {
      play.now = m;
      await evaluate(cdp, () => document.dispatchEvent(new Event('visibilitychange')));
      for (let i = 0; i < 40; i++) { await sleep(100); if (await evaluate(cdp, new Function(`return window.__d24.V.ctx.obs === ${m}`)) && await settled()) break; }
      const q = await view();
      if (!q.blue.length || q.viol.length) throw new Error('minute ' + m + ' · ' + JSON.stringify(q));
      blue.push(q);
    }
    seen[on] = { posts: [...play.posts], blue, frames: await evaluate(cdp, () => window.__frames) };
  }
  // the page takes a new build by itself: the choice stays, off and on
  await open('inst=NQ');
  for (const [on, id] of [[false, 'aaaaaaaaaaaa'], [true, 'bbbbbbbbbbbb']]) {
    await tick(on); await evaluate(cdp, () => { window.__before = 1; }); build = id;
    let back = false;
    for (let i = 0; i < 80 && !back; i++) {
      if (i < 12) await evaluate(cdp, () => document.dispatchEvent(new Event('visibilitychange'))).catch(() => {});
      await sleep(250); back = await evaluate(cdp, () => !window.__before && !!window.__d24).catch(() => false);
    }
    for (let i = 0; back && i < 80; i++) { await sleep(150); if (await settled().catch(() => false)) break; }
    const q = back ? await view() : null;
    ck(q && q.ticked === on && !!q.rb === on && q.saved === (on ? '1' : '0'), 'a new build taken by the page itself: the strip stays ' + (on ? 'on' : 'off'), q);
  }
  play = null; build = null;
  const fr = seen[1].frames.map(q => q.split('|')), first = fr.findIndex(q => q[2] !== ''), after = fr.slice(first), at0 = w => (after.find(q => q[0] === w) || [])[3];
  ck(first >= 0 && after.every(q => q[1] === q[0] && q[2] !== ''), 'NQ ODR 16.12.2025 as live: in no painted frame a strip of another window or none', after);
  ck(['W1', 'W2', 'LATE'].every(w => after.some(q => q[0] === w)) && at0('W2') % 5 && at0('LATE') % 5, `W1 → W2 at minute ${at0('W2')} and → late at ${at0('LATE')}, inside the running M5`, after);
  ck(seen[1].posts.length > 2 && JSON.stringify(seen[1].posts) === JSON.stringify(seen[0].posts), 'the levels for the voice and TradingView are the same with the strip on and off (' + seen[1].posts.length + ')', seen);
  ck(seen[1].blue.every((q, i) => { const o = seen[0].blue[i]; return q.blue.length === o.blue.length && q.blue.every((b, j) => Math.abs(b[0] - o.blue[j][0]) <= q.px + o.px + 0.5 && b.slice(1).join() === o.blue[j].slice(1).join()); }),
    'the blue 70 % / 50 % stand at the same prices, in the same colour, width and dash', seen[1].blue.map((q, i) => [q.blue, seen[0].blue[i].blue]));
  ck(!thrown.length, 'no error on the page', thrown);
  console.log('ALL GOOD · ' + n + ' checks');
} catch (e) { console.log('FAIL ' + String(e.message || e).slice(0, 1500)); process.exitCode = 1; } finally { await B.close(); }
