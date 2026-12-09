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
  // operator 09.12 (afternoon, NQ, two thick blue lines at the bottom): «чтобы он их подписал … что это за линии … previous
  // day high не нужно делать синим … синие цвета на графике это только либо 50-70 уровней, либо вот эти вот сессии …
  // не таким жирным, чуть-чуть послабее». Every line is named where it ends («LONDON low», «NY AM high»): an untouched one
  // above its line near the right edge (clear of the tags at the axis), a taken one after the candle that took it; the
  // untouched blue is 2 px at 55 % (was 3 px at 75 %); a level equal to PDH … PML (yesterday's NY AM high is often the PDH)
  // is not drawn, so that level keeps its own colour and tag.
  const S90_UP = '#2962FF', S90_TAKEN = '#C2185B', S90_NAME = '#898989';
  function sess90Lines(ctx) {
    if (A.src !== 'live' || !A.day || !Array.isArray(A.day.sess90)) return [];
    const by = ctx.live ? NOW + 5 : ctx.obs;   // a replay minute: only what had happened by then
    const R = A.day.refs || {}, tk = (A.day.tick || 0.25) / 2;
    const refs = ['PDH', 'PDL', 'PWH', 'PWL', 'PMH', 'PML'].map(k => R[k]).filter(v => v != null);
    const out = [];
    // operator 09.12 (later): «шрифт меньше … просто High, либо London High, когда это сегодняшний. Вчерашний всегда
    // добавляется previous. А если еще дальше, то уже непосредственно дата, с которого линия тянется»: the trading day of a
    // session runs 18:00–18:00 New York (Asia 19–24 belongs to the next day); today's — «London High», the previous trading
    // day's — «Previous London High», older — «London High 05.12», the calendar date its line starts on
    // (lab/sess90.py gives each line its trading day td and start date d0)
    const today = String(A.day.date || ''), prevDay = A.day.sess90.map(L => L.td).filter(d => d && d < today).sort().pop();
    const title = n => n === 'NY AM' || n === 'NY PM' ? n : n.charAt(0) + n.slice(1).toLowerCase();
    for (const L of A.day.sess90) {
      if (L.end > by) continue;                  // the session had not ended yet
      for (const [p, t, hi] of [[L.hi, L.hiT, true], [L.lo, L.loT, false]]) {
        if (refs.some(r => Math.abs(r - p) < tk)) continue;
        const hit = t != null && t < by ? t : null;
        const base = title(L.name) + (hi ? ' High' : ' Low');
        const name = !L.td || L.td >= today ? base : L.td === prevDay ? 'Previous ' + base : base + ' ' + L.d0;
        out.push({ name, p, x0: L.start, hit, hi, end: L.end });
      }
    }
    return out;
  }
  // the names of the untouched lines for drawTags: at the right edge, on the line's level, in the blue of the line
  function sess90Tags(ctx) {
    if (!st.L.s90) return [];
    return sess90Lines(ctx).filter(z => z.hit == null).map(z => ({ y: V.Y(z.p), text: z.name, col: '#6F93FF', pr: 2, font: '500 9.5px ' + FONT }));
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
        if (z.hit == null) { c.strokeStyle = rgba(S90_UP, LA(0.55)); c.lineWidth = LW(2); c.setLineDash([]); }
        else { c.strokeStyle = rgba(S90_TAKEN, LA(0.95)); c.lineWidth = LW(1); c.setLineDash([6, 4]); }
        c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke(); c.restore();
        // operator 09.12 (later): «не сверху или не снизу, а именно справа, так как и подписывают RDR … синим»: an untouched
        // line is named at the right edge on its own level among the other names (drawTags, sess90Tags); a taken one here
        if (z.hit != null) nm.push({ x: xb + 4, y, text: z.name, al: 'left', col: rgba(S90_NAME, LA(0.78)) });
      }
    }
    c.save(); c.font = '500 9.5px ' + FONT; c.textBaseline = 'middle';
    for (const q of nm) if (q.x > 0 && q.x < V.plot.w) { c.textAlign = q.al; c.fillStyle = q.col; c.fillText(q.text, q.x, q.y); }
    c.restore();
  }
