  // ---------- the strong RIZ of TradingView: yellow and white (operator 18.12.2026, the white ones 23.12) ----------
  // «когда на TradingView есть валидные жёлтые боксы с жёлтыми цифрами … 3х или 4х, либо больше … самые важные валидные
  // ризы … чтобы они … тянулись в бесконечность … показывались цифры, и также на 23.5 … только жёлтые … неважно, это
  // 8 минут, 26 минут, 46 минут, чтобы оно в точности дублировалось на 23.5 и постоянно там в активном дне висело»;
  // 19.12: «он их должен в точности так рисовать, как в TradingView отрисовываются»; 23.12: «которые белые буквы и желтые
  // буквы, чтобы они фактически дублировались на 23,5 экран».
  // 23.5 computes nothing here: the server reads, only reads, what the RIZ scripts have drawn on his TradingView and keeps
  // the strong boxes, yellow (×4 and more) and white (×3) (lab/tv_riz.mjs → lab/riz235.py, GET /api/riz). Each is drawn by the rules of TradingView's own box
  // renderer (read in its script on 23.12; compared with that renderer on made-up yellow zones, and with the picture of his
  // chart on the blue RIZ that stood there: fill and digits within a pixel; no yellow one was on his charts that day):
  // - the frame: its colour, width and style; centred on the zone's top and bottom; its left side in the middle of the
  //   zone's first candle; no left side when the zone began before the candles his chart holds; never a right side: it
  //   runs to the edge («в бесконечность»); the fill reaches the outer edge of the frame;
  // - the digits: his font, size, weight and colour; on the middle of the zone, to the right of the last candle, as many
  //   candles after it as there.
  // One pixel of TradingView is z.dpr screen pixels (Windows scale × the zoom of its window), so a line and a digit are as
  // big on the glass as in TradingView; all is snapped to whole screen pixels as the candles are (PX). Frame and digits lie
  // under the candles, as RIZ (behind_chart); the digits after the family's haze, so it does not cover them.
  // Today only: not in a replayed slice (a RIZ valid now says nothing of that hour) nor on a day of the history. A zone gone
  // from TradingView (broken, grey) is gone here at the next read (every 10 s). The layer «RIZ жёлтые и белые» in ⚙ → Слои, on by
  // default; hidden by the eye of «Кластеры DR».
  const RIZ = { key: '', at: 0, zones: [], names: [] }, RIZ_FONT = "'Trebuchet MS', Roboto, Ubuntu, sans-serif";
  function rizZones(ctx) {
    const day = ctx.D && (ctx.D.iso || ctx.D.d);
    if (!st.L.riz || A.src !== 'live' || !ctx.live || !day || !/^\d{4}-\d\d-\d\d$/.test(day)) return [];
    // the previous trading day stands right before today, also after a weekend: the server counts a start on it from its date
    const prev = (A.day && A.day.prev && A.day.prev.date) || '', key = A.inst + '|' + day + '|' + prev;
    if (key !== RIZ.key || Date.now() - RIZ.at > 10000) {
      if (key !== RIZ.key) RIZ.zones = [];
      RIZ.key = key; RIZ.at = Date.now();
      fetch('/api/riz?instrument=' + A.inst + '&day=' + day + (prev && '&prev=' + prev)).then(r => r.json())
        .then(x => { if (RIZ.key !== key) return; const was = JSON.stringify(RIZ.zones); RIZ.zones = x.zones || []; if (JSON.stringify(RIZ.zones) !== was) render(); }).catch(() => {});
    }
    return RIZ.zones;
  }
  function drawRiz(c, ctx) {
    const rx = PX.x, ry = PX.y, W = Math.round(V.plot.w * rx), H = Math.round(V.plot.h * ry);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (const z of rizZones(ctx)) {
      const lw = Math.max(1, z.dpr < 1 ? Math.round(z.lw * z.dpr) : Math.floor(z.lw * z.dpr)), half = Math.floor(lw / 2), mid = (lw % 2) / 2;
      const top = Math.round(V.Y(z.hi) * ry), h = Math.round(V.Y(z.lo) * ry) - top;
      const x0 = Number.isFinite(z.m1) ? Math.round(V.X(Math.floor(z.m1 / 5) * 5 + 2.5) * rx) : -Infinity, x = Math.max(x0, -lw), w = W + lw - x;
      if (top + h + lw < 0 || top - lw > H || x >= W) continue;
      if (z.fill) { c.fillStyle = z.fill; c.fillRect(x - half, top - half, w + lw, h + lw); }
      if (!z.line) continue;
      c.strokeStyle = z.line; c.lineWidth = lw; c.setLineDash((z.ls === 'dsh' ? [5, 6] : z.ls === 'dot' ? [1, 2] : []).map(v => v * lw));
      c.strokeRect(x + mid, top + mid, w, h);        // the right side (and the left one of an older zone) lies outside the plot
    }
    c.restore();
  }
  // the digits. TradingView's place is k candles after the last one. The candles of 23.5 can be much narrower, so what
  // stands apart there could fall together here; three things keep it readable, the order from left to right stays as there:
  // digits RIZ writes after the last candle never lie on it, digits of one height never lie on each other, and at the right
  // edge they stand before the name of a line of that height (RIZ.names, laid out by drawTags in the frame before)
  function drawRizDigits(c, ctx) {
    const last = ctx.D.bars.length ? ctx.D.bars[ctx.D.bars.length - 1].t + 2.5 : NaN;
    const rx = PX.x, ry = PX.y, W = V.plot.w * rx, H = V.plot.h * ry, xl = Number.isFinite(last) ? V.X(last) * rx : W;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.textAlign = 'right'; c.textBaseline = 'middle';
    const L = rizZones(ctx).flatMap(z => z.caps.map(q => Object.assign({ y: V.Y((z.hi + z.lo) / 2) * ry, h: q.px * z.dpr, off: (1 + q.px / 3) * z.dpr }, q)))
      .filter(q => q.y >= 0 && q.y <= H).sort((a, b) => a.k - b.k);
    const near = (a, b) => Math.abs(a.y - b.y) < (a.h + b.h) * 0.4;
    L.forEach((q, i) => {
      q.font = (q.bold ? '700 ' : '400 ') + q.h + 'px ' + RIZ_FONT; c.font = q.font;
      q.w = c.measureText(q.t).width; q.gap = q.h / 4;
      q.x = xl + V.bs * rx * q.k - q.off;
      if (q.k > 0) q.x = Math.max(q.x, xl + V.bs * rx / 2 + q.w);
      for (const p of L.slice(0, i)) if (near(p, q)) q.x = Math.max(q.x, p.x + q.gap + q.w);
    });
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i];
      q.x = Math.min(q.x, W - 2);
      for (const n of RIZ.names) if (Math.abs(n.y * ry - q.y) < n.h * ry / 2 + q.h * 0.35) q.x = Math.min(q.x, n.x * rx - q.gap);
      for (const p of L.slice(i + 1)) if (near(p, q)) q.x = Math.min(q.x, p.x - p.w - q.gap);
      c.font = q.font; c.fillStyle = q.col; c.fillText(q.t, Math.max(q.x, q.w), q.y + 0.05 * q.h);
    }
    c.restore();
  }
