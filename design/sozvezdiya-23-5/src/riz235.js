  // ---------- the yellow RIZ of TradingView (operator 18.12.2026) ----------
  // «когда на TradingView есть валидные жёлтые боксы с жёлтыми цифрами … 3х или 4х, либо больше … самые важные валидные
  // ризы … чтобы они … тянулись в бесконечность … показывались цифры, и также на 23.5 … только жёлтые … неважно, это
  // 8 минут, 26 минут, 46 минут, чтобы оно в точности дублировалось на 23.5 и постоянно там в активном дне висело».
  // 23.5 computes nothing here: the server reads, only reads, what the RIZ scripts have drawn on his TradingView and keeps
  // the yellow boxes (lab/tv_riz.mjs → lab/riz235.py, GET /api/riz). Each zone is drawn as TradingView draws it — its own
  // border and fill colours — from its first candle (the left edge when it began before the chart) to the right edge;
  // its digits in their yellow at the right, on the middle of the zone, among the other names (drawTags). Under the
  // candles, as RIZ (behind_chart). Live day only; a zone gone from TradingView (broken, grey) is gone here at the next
  // read (every 10 s). The layer «RIZ жёлтые» in ⚙ → Слои, on by default; hidden by the eye of «Кластеры DR».
  const RIZ = { key: '', at: 0, zones: [] }, RIZ_Y = '#FFEB3B';
  function rizZones(ctx) {
    const day = ctx.D && (ctx.D.iso || ctx.D.d);
    if (!st.L.riz || A.src !== 'live' || !day || !/^\d{4}-\d\d-\d\d$/.test(day)) return [];
    const key = A.inst + '|' + day;
    if (key !== RIZ.key || Date.now() - RIZ.at > 10000) {
      if (key !== RIZ.key) RIZ.zones = [];
      RIZ.key = key; RIZ.at = Date.now();
      fetch('/api/riz?instrument=' + A.inst + '&day=' + day).then(r => r.json())
        .then(x => { if (RIZ.key !== key) return; const was = JSON.stringify(RIZ.zones); RIZ.zones = x.zones || []; if (JSON.stringify(RIZ.zones) !== was) render(); }).catch(() => {});
    }
    return RIZ.zones.filter(z => Number.isFinite(z.hi) && Number.isFinite(z.lo));
  }
  function drawRiz(c, ctx) {
    for (const z of rizZones(ctx)) {
      const ya = V.Y(z.hi), yb = V.Y(z.lo);
      if (yb < 0 || ya > V.plot.h) continue;
      const xa = Number.isFinite(z.m1) ? Math.max(0, V.X(z.m1)) : 0, xb = V.plot.w;
      if (xa >= xb) continue;
      c.save();
      if (z.fill) { c.fillStyle = z.fill; c.fillRect(xa, ya, xb - xa, Math.max(1, yb - ya)); }
      c.strokeStyle = z.line || rgba(RIZ_Y, 0.9); c.lineWidth = LW(1);
      c.strokeRect(pxX(xa), pxY(ya), xb - xa, Math.max(1, pxY(yb) - pxY(ya)));
      c.restore();
    }
  }
  // the digits for drawTags: at the right edge, on the middle of the zone, in their own yellow (no plate, as RIZ writes them)
  function rizTags(ctx) {
    return rizZones(ctx).filter(z => z.text).map(z => ({ y: V.Y((z.hi + z.lo) / 2), text: z.text, col: z.textc || z.line || RIZ_Y, pr: 3, font: '700 11px ' + FONT }));
  }
