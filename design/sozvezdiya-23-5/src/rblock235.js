  // ---------- the strip of the pullback, ½ R … 70 R (operator 30.12.2026; ⚙ → Слои, on; unticked = the former view) ----------
  // The operator 30.12: «очень много зелёных … я не понимаю, на каком мне сфокусироваться», «как-то выделять этот блок …
  // где 70»; after the audit and its mock-up: «сделай на 23.5 … то, что ты предлагаешь». One thing to look at instead of
  // every green row: the strip from the half to the 70 % mark of the pullbacks of the window in force. These are the same
  // two cells tpDrawRDepth marks in the former view; nothing is counted anew, no new number.
  // Reading (studies/otkat_70_2026_12_30/OTCHET.md): 70 % of the window's pullbacks were not deeper than its far edge. The
  // price does not turn there more often than elsewhere, so the strip is a ruler of depth, never a place of entry.
  // While the layer is on, at rest: green stays bright only inside the strip, the other rows of R step back; the numbers
  // of single rows are under the mouse; the frame of one cell (tpFocusOf, 27.11: in W2 and late mostly ONE session) and
  // the second amber scale at the price axis (drawNowMarks, the trial of 08.10) are not drawn. X, the blue 70 % / 50 %, the
  // voice and TradingView do not know about it.
  // It is built anew at every drawing from the window on screen (F._tp.w, which follows the forming M5: tpToday), so nothing
  // of the former window stays. After a DR break there are no windows and no strip: the rows of the break family stand as
  // before. «Слой от Anthropic», «От этой свечи» (full), the continuations and the table view (#tp=0) keep their own look whole.
  // Few sessions: from ten the strip is solid; five to nine, hollow and dashed; under five there is none, and the few rows of
  // those sessions keep their green. The caption «W2 мало / сессий: N» of a window without places of its own (app.js, 30.12)
  // stands with the last two only: a solid strip already shows the window, and «мало» beside it would contradict it.
  const RB_COL = '#F6C9A6', RB_MIN = 5, RB_FEW = 10, RB_KEY = 'drlab.d235.rb';
  const rbSaved = () => { try { return localStorage.getItem(RB_KEY) !== '0'; } catch (e) { return true; } };
  const rbKeep = on => { try { localStorage.setItem(RB_KEY, on ? '1' : '0'); } catch (e) { /* this visit only */ } };
  addEventListener('storage', e => { if (e.key === RB_KEY) { st.L.rb = e.newValue !== '0'; render(true); } });   // the other windows of the split screen
  const rbOn = () => !!st.L.rb && tpOn() && st.mode === 'bounds' && !continuationMode() && !ancOn() && !antOn();
  // the two marks of the window's pullbacks: their half and their 70th of a hundred, from the shallow to the deep
  function rbMarks(F) {
    const ks = F.ev.R.pts.map(q => q.k).sort((a, b) => b - a);
    return ks.length < RB_MIN ? null : { n: ks.length, k50: ks[Math.ceil(ks.length / 2) - 1], k70: ks[Math.ceil(0.7 * ks.length) - 1] };
  }
  function rbOf(ctx) {
    const F = ctx.F, w = F && F._tp && F._tp.w, W = w ? tpWinT(F, w) : null;
    if (!rbOn() || !W || !F.rbx) return null;
    // the two shares of every window are proven beforehand, so when the window changes its strip stands in the same drawing
    // (the check of a number takes a second and more; the operator 30.12: «они должны сразу переключаться»)
    for (const G of Object.values(F._tp.byW)) { const g = G && rbMarks(G); if (g) for (const k of [g.k50, g.k70]) tpDepthPass(G, k); }
    const m = rbMarks(F), none = { F, w, W, n: F.ev.R.pts.length, state: 'none', live: false };   // no strip: too few, or its two shares not proven yet
    if (!m) return none;
    const p50 = tpDepthPass(F, m.k50), p70 = tpDepthPass(F, m.k70);
    if ([p50, p70].some(p => !p.checked && !p.violation)) V.tpRDepthPending = true;
    if ([p50, p70].some(p => !p.checked || p.violation)) return none;
    // what today's pullback can still reach, by the closed M5 and, live, by the forming one too (as the column's rows, 16.12)
    const reach = reachOf(F, ctx), sl = reach.sl, ahead = [];
    const fm = ctx.live && sl < F.end && ctx.D.bars.some(b => b.t === sl && b.t + 5 > F.act0) ? reachOf(F, ctx, true) : null;
    for (let k = m.k70; k <= m.k50; k++) if (reach.okK0('R', k) && (!fm || fm.okK0('R', k))) ahead.push(k);
    // over: the window's hours are behind; passed: today's pullback is already deeper than the whole strip
    const state = sl >= W[1] ? 'over' : ahead.length ? 'ahead' : 'passed';
    return { F, w, W, k0: m.k70, k1: m.k50 + 1, k50: m.k50, k70: m.k70, p50, p70, n: m.n, few: m.n < RB_FEW, sl, state, live: state === 'ahead' };
  }
  // the strip in the frame, as the blue 70 % / 50 % (operator 04.12), while its window lasts
  function rbFit(ctx) {
    const F = ctx.F, W = F && F._tp && F._tp.w ? tpWinT(F, F._tp.w) : null;
    if (!rbOn() || !W || !F.rbx || sliceOf(ctx) >= W[1]) return [];
    const m = rbMarks(F);
    return m ? [m.k70, m.k50 + 1] : [];
  }
  const rbIn = (B, k) => B.k0 != null && k >= B.k0 && k < B.k1;
  const rbY = B => cellY(B.F, B.k0, B.k1);                         // [top, bottom] of the strip
  // the far edge (70 %) is the deeper one: below for a long family, above for a short one
  const rbFar = (B, top, bot) => B.F.d0 > 0 ? bot : top;
  // on the chart, under the candles: the strip over what is left of the window's hours
  function rbPlot(c) {
    const B = V.rb;
    if (!B || !B.live) return;
    const [top, bot] = rbY(B), x0 = Math.max(0, V.X(Math.max(B.W[0], B.sl))), x1 = Math.min(V.plot.w, V.X(B.W[1]));
    if (x1 - x0 < 2 || bot < 0 || top > V.plot.h) return;
    const far = Math.round(rbFar(B, top, bot)), near = Math.round(far === Math.round(bot) ? top : bot);
    c.save();
    if (!B.few) { c.fillStyle = rgba(cfg.R, LA(0.13)); c.fillRect(x0, top, x1 - x0, bot - top); }
    c.setLineDash(B.few ? [5, 4] : []);
    c.strokeStyle = rgba(RB_COL, LA(0.4)); c.lineWidth = 1; c.beginPath(); c.moveTo(x0, near + 0.5); c.lineTo(x1, near + 0.5); c.stroke();
    c.strokeStyle = rgba(RB_COL, LA(0.95)); c.lineWidth = LW(2); c.beginPath(); c.moveTo(x0, far); c.lineTo(x1, far); c.stroke();
    c.restore();
  }
  // in the price column (58 px wide in this view): the same strip as one frame and the words of its far edge
  function rbColumn(c, A_, top0, bot0, free, used) {
    const B = V.rb;
    V.tpRDepth = [];
    if (!B || B.k0 == null) return;
    const [ta, ba] = rbY(B), top = Math.max(top0, ta), bot = Math.min(bot0, ba), far = rbFar(B, ta, ba), op = B.live ? 1 : 0.42;
    if (bot - top < 2) return;
    const x0 = A_.x + 1.5, x1 = A_.x + A_.w - 11.5, fy = Math.round(far), down = B.F.d0 > 0;   // x1: clear of the places' brackets
    c.save();
    if (B.live && !B.few) { c.fillStyle = rgba(cfg.R, 0.13); c.fillRect(x0, top, x1 - x0, bot - top); }
    c.setLineDash(B.few || !B.live ? [4, 3] : []);
    c.strokeStyle = rgba(RB_COL, 0.55 * op); c.lineWidth = 1; c.strokeRect(x0, Math.round(top) + 0.5, x1 - x0, Math.round(bot - top) - 1);
    if (fy >= top0 && fy <= bot0) { c.strokeStyle = rgba(RB_COL, op); c.lineWidth = 2; c.beginPath(); c.moveTo(x0, fy); c.lineTo(x1, fy); c.stroke(); }
    c.setLineDash([]);
    // the near edge: the half of the pullbacks (was «½ R»)
    if (bot - top >= 14) { c.font = '600 9px ' + FONT; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = rgba(RB_COL, 0.7 * op); c.fillText('½', x1 - 3, down ? top + 7 : bot - 7); c.textAlign = 'left'; }
    // «70% / не глубже» (the operator's word, 30.12, instead of «мельче»), so it is not read as the blue «70 % дошли»; two lines,
    // for the column is 58 px wide; beyond the
    // far edge, or inside the strip from that edge inwards when other words stand there (a blue level, «W2 мало», the heads)
    const fs = 9, lh = 10, bh = fs + lh, t = ['70%', 'не глубже'], dir = down ? 1 : -1, off = bh / 2 + 3, edge = clamp(fy, Math.round(top0), Math.round(bot0)), near = down ? top : bot;
    c.font = '700 ' + fs + 'px ' + FONT; c.textBaseline = 'middle';
    const tw = Math.max(...t.map(q => c.measureText(q).width)), x = A_.x + 3, ys = [fy + dir * off];
    for (let v = edge - dir * off; (v - near) * dir >= 13 + bh / 2; v -= dir * (fs + 2)) ys.push(v);   // clear of «½» at the near edge
    for (let i = 1; i < 4; i++) ys.push(fy + dir * (off + i * 8));                                       // or a little farther out
    const y = ys.find(v => v > top0 + bh / 2 && v < bot0 - bh / 2 && free(v, bh, x, x + tw));
    if (y != null) {
      used.push([y, bh, x, x + tw]);
      c.fillStyle = 'rgba(11,12,16,.88)'; c.fillRect(x - 2, y - bh / 2 - 1, tw + 4, bh + 2);
      c.fillStyle = rgba(RB_COL, op); t.forEach((q, i) => c.fillText(q, x, y + (i - 0.5) * lh + 0.5));
      V.tpRDepth.push({ k: B.k70, median: B.k50, text: t.join(' '), p: B.p70, w: B.w, opacity: op, box: [x - 2, y - bh / 2 - 2, x + tw + 2, y + bh / 2 + 2] });
    }
    c.restore();
  }
