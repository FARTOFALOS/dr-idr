// Run against an integration server. Pass --ym-case while the 27 November YM replay is in its live cache.
import assert from 'node:assert/strict';
import { startChrome, evaluate } from './trace_page.mjs';

const base = (process.argv[2] || 'http://127.0.0.1:8735').replace(/\/$/, '');
const ym = process.argv.includes('--ym-case');
const nq = process.argv.includes('--nq-count');
// The frame of one cell belongs to the former view of the pullback: since 30.12.2026 the strip ½ R … 70 R stands instead of
// it by default (rblock235.js), so the scenes open with &rb=0.
// 17.12.2025 NQ RDR: today's pullback came at 10:40, inside window W1 (10:30–11:00). At 10:45 the window is open and
// the focus cell must be drawn; at 11:40 (the old scene) W1 has ended, so no cell is ahead and the screen rightly
// shows nothing. The default scene checks both.
const scene = ym ? 'inst=YM&session=ODR&at=04:45' : nq ? 'inst=NQ&session=ODR&at=06:40' : 'date=2025-12-17&inst=NQ&session=RDR&at=10:45';
const browser = await startChrome(), cdp = browser.cdp;
const query = () => evaluate(cdp, () => {
  const d = window.__d24, F = d?.V?.ctx?.F;
  if (!F?._tp) return null;
  const view = d.V, q = view.tpFocus, sl = d.reachOf(F,view.ctx).sl, W = F._tp.clock.windows[F._tp.w];
  const cells = new Map();
  for (const pt of F.ev.R.pts) {
    if (pt.b < W[0] || pt.b >= W[1]) continue;
    const key = pt.k + '|' + pt.b;
    cells.set(key,(cells.get(key) || 0) + 1);
  }
  const remaining = q && F.ev.R.pts.filter(pt => pt.k === q.k && pt.b === q.b && pt.t+5 > sl).length;
  return { q, remaining, countLabel: view.tpFocusCountLabel, label: view.tpFocusLabel, sl, cells: [...cells], N: F.N, w: F._tp.w, issues: d.contract().violations,
    known: d.reachOf(F,view.ctx).known, failed: view.ctx.s.failed, rbx: F.rbx };
});
try {
  await cdp.send('Page.navigate', { url: `${base}/23-5/#${scene}&rb=0` });
  const pause = () => new Promise(resolve => setTimeout(resolve,250));
  async function ready() {
    let r;
    for (let i=0; i<80; i++) {
      r = await query();
      if (r?.q?.count != null) return r;
      await pause();
    }
    throw new Error(JSON.stringify(r));
  }
  if (nq) {
    let box;
    for (let i=0; i<80 && !box; i++) {
      box = await evaluate(cdp, () => {
        const b = window.__d24?.V?.tpCaps?.find(q => q.id === 'LATE')?.box;
        const cv = document.getElementById('cv')?.getBoundingClientRect();
        return b && cv ? [cv.left+b[0]+b[2]/2,cv.top+b[1]+b[3]/2] : null;
      });
      if (!box) await pause();
    }
    assert.ok(box,'LATE capsule is available');
    const [x,y] = box;
    await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
    await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  }
  const r = await ready();
  assert.ok(r?.q?.shown, JSON.stringify(r));
  const { q } = r;
  assert.equal(q.pass.estimand, 'EST:B-RX-REGION-R');
  assert.equal(q.pass.case_set, 'CS:TP-WINDOW-1');
  assert.equal(q.pass.N,r.N);
  assert.equal(q.pass.yes_count,new Map(r.cells).get(q.k + '|' + q.b));
  assert.equal(q.count,r.remaining);
  assert.equal(q.t1-q.t0,15);
  assert.deepEqual(r.issues,[]);
  if (ym) {
    assert.deepEqual([r.w,r.N,q.k,q.n,q.t0,q.t1,q.active],['W2',22,-8,3,285,300,true]);
    assert.ok(r.label, 'the verified joint share is drawn beside its price row');
  }
  if (nq) {
    assert.deepEqual([r.w,r.N,q.n,q.count,q.t0,q.t1,r.countLabel],['LATE',1,1,1,450,465,'1/1']);
  }
  console.log(`verified focus ${r.w}, ${q.n}/${r.N}, SD ${q.k/10} to ${(q.k+1)/10}, ET minute ${q.t0}–${q.t1}`);
  if (ym) {
    await evaluate(cdp, () => { window.__d24.st.rp=290;window.__d24.render(true); });
    const mid = await ready();
    assert.ok(mid.q.clocks.length === 2 && mid.q.clocks.every(p => p.checked && !p.violation));
    assert.equal(mid.q.count,mid.remaining);
    assert.equal(mid.q.pass.N,r.N);
    console.log(`verified same-window clock count ${mid.q.count}/${mid.N} at 04:50`);
    const [x,y] = await evaluate(cdp, () => {
      const b = window.__d24.V.tpCaps.find(q => q.id === 'W2').box;
      const cv = document.getElementById('cv').getBoundingClientRect();
      return [cv.left+b[0]+b[2]/2,cv.top+b[1]+b[3]/2];
    });
    await cdp.send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
    await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
    await evaluate(cdp, () => { const d=window.__d24;d.st.hover=null;d.st.rp=300;d.render(true); });
    const expired = await query();
    assert.equal(expired.w,'W2');
    assert.equal(expired.q,null,'an exhausted window has no focus or zero label');
  }
  if (!ym && !nq) {
    await evaluate(cdp, () => { const d=window.__d24;d.st.hover=null;d.st.rp=700;d.render(true); });
    const over = await query();
    assert.equal(over.sl,700);
    assert.equal(over.q,null,'after the window W1 has ended there is no focus cell');
    console.log('verified: no focus at 11:40, after W1 ended');
  }
  const mode = await evaluate(cdp, () => { window.__d24.st.mode='path';window.__d24.render(true);return window.__d24.V.tpFocus; });
  assert.equal(mode,null);
} finally { await browser.close(); }
