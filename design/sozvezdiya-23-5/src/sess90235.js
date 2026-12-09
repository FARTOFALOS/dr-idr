  // ---------- session highs / lows of TradingView's script «90» (operator 09.12) ----------
  // «в 90-м скрипте есть линии синие … лондонской сессии, нью-йоркской … всегда нью-йоркское время … когда они валидны,
  // и потом, когда их инвалидируют, они красными рисуются … перенести … единственный нюанс … красная становится
  // сплошной. Я же хочу, чтобы 23.5 эта линия оставалась пунктирной». The server counts them with the rules of script
  // 90 (lab/sess90.py, GET /api/day → sess90): LONDON 00–08, NY AM 08–13, NY PM 13–19, ASIA 19–24 New York time, the
  // last 25 completed sessions, a level taken by the first later candle that reaches it. Drawn as script 90 draws them:
  // an untouched level in its blue (#2962FF at 75 %), 3 px, from the session's first candle to the right edge; a taken
  // one in its crimson (#C2185B), 1 px, from the first candle to the candle that took it, here dashed over its whole
  // length (docs/COLORS-FON.md §6.3); the session's name in grey at the end of the high (the session's end, or the
  // candle that took the high). Under the candles, as script 90 (behind_chart). Live only; the layer «Сессии 90».
  const S90_UP = '#2962FF', S90_TAKEN = '#C2185B', S90_NAME = '#898989';
  function sess90Lines(ctx) {
    if (A.src !== 'live' || !A.day || !Array.isArray(A.day.sess90)) return [];
    const by = ctx.live ? NOW + 5 : ctx.obs;   // a replay minute: only what had happened by then
    const out = [];
    for (const L of A.day.sess90) {
      if (L.end > by) continue;                  // the session had not ended yet
      for (const [p, t, hi] of [[L.hi, L.hiT, true], [L.lo, L.loT, false]]) {
        const hit = t != null && t < by ? t : null;
        out.push({ name: L.name, p, x0: L.start, hit, hi, end: L.end });
      }
    }
    return out;
  }
  function drawSess90(c, ctx) {
    if (!st.L.s90) return;
    const nm = [];
    for (const z of sess90Lines(ctx)) {
      const y = pxY(V.Y(z.p)), xa = Math.max(0, V.X(z.x0));
      if (y < 0 || y > V.plot.h || xa >= V.plot.w) continue;
      const xb = z.hit == null ? V.plot.w : Math.min(V.plot.w, V.X(z.hit));
      if (xb > xa) {
        c.save();
        if (z.hit == null) { c.strokeStyle = rgba(S90_UP, LA(0.75)); c.lineWidth = LW(3); c.setLineDash([]); }
        else { c.strokeStyle = rgba(S90_TAKEN, LA(0.95)); c.lineWidth = LW(1); c.setLineDash([6, 4]); }
        c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke(); c.restore();
      }
      if (z.hi) nm.push({ x: z.hit == null ? V.X(z.end) : V.X(z.hit), y, text: z.name });
    }
    c.save(); c.font = '600 11px ' + FONT; c.textBaseline = 'middle'; c.fillStyle = rgba(S90_NAME, LA(0.78));
    for (const q of nm) if (q.x + 4 < V.plot.w && q.x > -60) c.fillText(q.text, q.x + 4, q.y);
    c.restore();
  }
