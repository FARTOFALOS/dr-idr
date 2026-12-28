  // ---------- «Кластеры DR» (operator 09.12) ----------
  // «в 23.5 … переключатель с глазом "Кластеры ADR" … как одноимённый скрипт в TradingView: скрывает остальное и показывает
  // кластеры в тех же цветах». The bands are TradingView's own: its script «Кластеры DR» with the source and inputs of the
  // instance on his layout, run by TradingView in a private session (GET /api/clusters, lab/clusters235.py, read only) —
  // every finished ADR / ODR / RDR of the last N trading days gives a band IDR high → DR high and DR low → IDR low, in the
  // script's own colour and transparency, across the whole chart, so the bands of different days darken where they lie on
  // each other. The eye on hides what the eye of TradingView hides (lab/tv_solo.mjs + «90» «Только DR/IDR, SD и узлы»):
  // the family's places, windows, columns and band, PDH … PML, the 8:30 / 9:30 opens, 00:00, script 90's circles, VI; the
  // candles, today's DR / IDR and STD, the past sessions' DR / IDR and STD, the SD10 rays and the knots stay. One eye for
  // every 23.5 window and tab (kept in this browser). Live day only: TradingView has no 2006–2025 minutes.
  const CL = { d: {}, busy: {}, err: {}, at: {} };
  const CL_KEY = 'drlab.d235.clusters';
  let CL_ON = false;
  try { CL_ON = localStorage.getItem(CL_KEY) === '1'; } catch (e) { CL_ON = false; }
  // «Кластеры VI» (operator 28.12: «кластеры volume imbalance, тоже так по неделям») — a second eye with its own weeks; the
  // two may be on together (the author reads them together). Either one hides the rest, as the eye «Кластеры DR» does.
  const VC_KEY = 'drlab.d235.clusters.vi', VC_WKEY = 'drlab.d235.clusters.vi.weeks', VC_BODIES = 3;
  let VC_ON = false, VC_W = [true, true, true, true, true];       // weeks 0–3, then the previous (touched) ones
  try {
    VC_ON = localStorage.getItem(VC_KEY) === '1';
    const w = localStorage.getItem(VC_WKEY); if (w && /^[01]{5}$/.test(w) && w.slice(0, 4) !== '0000') VC_W = [...w].map(x => x === '1');
  } catch (e) { VC_ON = false; }
  const dcOn = () => CL_ON && A.src === 'live', vcOn = () => VC_ON && A.src === 'live', clOn = () => dcOn() || vcOn();
  // 10.12 (operator, after the author's videos): «тянутся сначала … сессии» — a band starts at its own session's start and
  // goes only to the right; and, as the author groups them («Current Week / Week 1 / 2 / 3 Prior DR Levels» in the object
  // tree, Ahi_DVIVNN8 1:06), the weeks are switched on and off: this trading week (from Sunday 18:00) and 1, 2, 3 back
  const CL_WKEY = 'drlab.d235.clusters.weeks', CL_WN = ['Эта неделя', '1 неделя назад', '2 недели назад', '3 недели назад'];
  let CL_W = [true, true, true, true];
  try { const w = localStorage.getItem(CL_WKEY); if (w && /^[01]{4}$/.test(w)) CL_W = [...w].map(x => x === '1'); } catch (e) { /* all on */ }
  // operator 17.12: «нажимаю кластеры, а оно вообще не показывает … показывает с нулём … минимальное хотя бы одна»:
  // with every week unticked the eye showed nothing and stayed so at the next start. At least one week is always on:
  // all off at the start → this week (0); the last ticked week cannot be unticked.
  if (!CL_W.some(Boolean)) { CL_W[0] = true; try { localStorage.setItem(CL_WKEY, '1000'); } catch (e) { /* not kept */ } }
  function clWeek(i) {
    if (CL_W[i] && CL_W.filter(Boolean).length === 1) return;
    CL_W[i] = !CL_W[i];
    try { localStorage.setItem(CL_WKEY, CL_W.map(x => x ? '1' : '0').join('')); } catch (x) { /* not kept */ }
    st.hover = null; render(true);
  }
  function vcToggle() {
    VC_ON = !VC_ON;
    try { localStorage.setItem(VC_KEY, VC_ON ? '1' : '0'); } catch (x) { /* not kept */ }
    if (VC_ON) clPoll(true);
    st.hover = null; render(true);
  }
  function vcWeek(i) {
    if (i < 4 && VC_W[i] && VC_W.slice(0, 4).filter(Boolean).length === 1) return;      // at least one week, as above
    VC_W[i] = !VC_W[i];
    try { localStorage.setItem(VC_WKEY, VC_W.map(x => x ? '1' : '0').join('')); } catch (x) { /* not kept */ }
    st.hover = null; render(true);
  }
  addEventListener('storage', e => {
    if (e.key === VC_KEY) { VC_ON = e.newValue === '1'; if (VC_ON) clPoll(); render(true); }
    if (e.key === VC_WKEY && e.newValue && /^[01]{5}$/.test(e.newValue) && e.newValue.slice(0, 4) !== '0000') { VC_W = [...e.newValue].map(x => x === '1'); render(true); }
    if (e.key === CL_KEY) { CL_ON = e.newValue === '1'; if (CL_ON) clPoll(); render(true); }
    if (e.key === CL_WKEY && e.newValue && /^[01]{4}$/.test(e.newValue)) { CL_W = [...e.newValue].map(x => x === '1'); if (!CL_W.some(Boolean)) CL_W[0] = true; render(true); }
  });
  function clToggle() {
    CL_ON = !CL_ON;
    try { localStorage.setItem(CL_KEY, CL_ON ? '1' : '0'); } catch (x) { /* not kept */ }
    if (CL_ON) clPoll(true);
    st.hover = null; render(true);
  }
  async function clPoll(now) {
    const inst = A.inst;
    if (!clOn() || CL.busy[inst]) return;
    if (!now && CL.at[inst] && Date.now() - CL.at[inst] < 60000) return;
    CL.busy[inst] = true;
    try {
      const r = await (await fetch('/api/clusters?instrument=' + inst, { cache: 'no-store' })).json();
      if (r && r.status === 'ok') { CL.d[inst] = r; CL.err[inst] = r.stale || null; }
      else CL.err[inst] = (r && (r.message || r.error)) || 'нет ответа';
    } catch (e) { CL.err[inst] = 'сервер 23.5 не ответил'; }
    CL.busy[inst] = false; CL.at[inst] = Date.now();
    if (clOn()) render(true);
  }
  setInterval(() => { if (document.visibilityState === 'visible') clPoll(); }, 15000);
  // a band's minute on this chart's time axis (00:00 New York of the shown day = 0), for a script that does not extend
  // its bands to the left
  // the chart puts the previous trading day's RDR on the day before today whatever the calendar says (scene21.day_view), so
  // after a weekend or a holiday its band starts at its candles, not days to the left (28.12)
  const clDay = (days, D) => { const p = A.day && A.day.prev && A.day.prev.date; return p && days === Math.round((Date.parse(p + 'T00:00Z') - Date.parse(D.iso + 'T00:00Z')) / 86400000) ? -1 : days; };
  const clMinute = (b, D) => b.m1 + (D.iso ? clDay(Math.round((Date.parse(b.date + 'T00:00Z') - Date.parse(D.iso + 'T00:00Z')) / 86400000), D) : 0) * 1440;
  // behind everything (the script is behind_chart): each band filled on its own, so overlaps darken as on TradingView
  function clDraw(c, ctx) {
    const r = CL.d[A.inst];
    if (vcOn()) vcDraw(c, ctx);
    if (!dcOn() || !r || !r.bands) return;
    const col = (r.inputs && r.inputs.color) || 'rgba(61, 123, 255, 0.14)';
    c.save(); c.fillStyle = col;
    for (const b of r.bands) {
      if (b.week != null && !CL_W[b.week]) continue;
      const ya = pxY(V.Y(b.hi)), yb = pxY(V.Y(b.lo));
      if (Math.max(ya, yb) < 0 || Math.min(ya, yb) > V.plot.h) continue;
      const xa = Math.max(0, pxX(V.X(clMinute(b, ctx.D))));          // from its session's start, to the right only
      if (xa >= V.plot.w) continue;
      c.fillRect(xa, Math.min(ya, yb), V.plot.w - xa, Math.max(1, Math.abs(yb - ya)));
    }
    c.restore();
  }
  // ---------- «Кластеры VI» ----------
  // The author (meaning/klastery-vi-kak-u-avtora-2026-12-28.md) keeps two kinds of volume imbalances: the open ones (his
  // magnets, no wick has come back) and the «Older VIBs», already touched but still levels; where those lie on each other
  // is his cluster. An older one is spent after three M5 bodies through the whole zone, and leaves the chart. The weeks are
  // the operator's wish: the author groups only the DR levels by week.
  // The server (clusters235.py::vis_of) sends the zones of four weeks as of its last read; the candles closed since then
  // are added here by the same rule, so a zone touched this minute changes at the close of its candle, without a new read.
  // zones: {t, lo, hi, dir, fill, bodies, week} in minutes of the chart; bars in the same minutes; to = the last bar read
  function vcAdvance(zones, bars, to, by) {
    const E = 1e-9, out = zones.filter(z => z.t + 5 <= by).map(z => Object.assign({}, z, { fill: z.fill != null && z.fill + 5 <= by ? z.fill : null, bodies: z.bodies.filter(x => x + 5 <= by) }));
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i], a = bars[i - 1];
      if (b.t <= to) continue;
      if (b.t + 5 > by) break;
      const top = Math.max(b.o, b.c), bot = Math.min(b.o, b.c);
      for (const z of out) if (z.t < b.t && b.l <= z.hi + E && b.h >= z.lo - E) {
        if (z.fill == null) z.fill = b.t;
        if (bot <= z.lo + E && top >= z.hi - E) z.bodies.push(b.t);
      }
      if (!a || b.t - a.t !== 5) continue;
      const aT = Math.max(a.o, a.c), aB = Math.min(a.o, a.c);
      if (bot > aT + E && b.l <= a.h + E) out.push({ t: b.t, lo: aT, hi: bot, dir: 1, fill: null, bodies: [], week: 0 });
      else if (top < aB - E && b.h >= a.l - E) out.push({ t: b.t, lo: top, hi: aB, dir: -1, fill: null, bodies: [], week: 0 });
    }
    return out.filter(z => z.bodies.length < VC_BODIES);
  }
  const VCM = { key: '', v: [] };
  function vcKnown(ctx) {
    const r = CL.d[A.inst];
    if (!r || !r.vi || !ctx.D.iso) return [];
    const by = ctx.live ? NOW : ctx.obs, key = [A.inst, r.computed_at, ctx.D.d, Math.floor(by / 5)].join('|');
    if (VCM.key === key) return VCM.v;
    const d0 = Math.round(Date.parse(ctx.D.iso + 'T00:00Z') / 86400000) + 719163;         // Python's day ordinal
    const M = w => { const d = Math.floor(w / 1440); return clDay(d - d0, ctx.D) * 1440 + w - d * 1440; };
    const zones = r.vi.map(z => ({ t: M(z[0]), lo: z[1], hi: z[2], dir: z[3], fill: z[4] == null ? null : M(z[4]), bodies: z[5].map(M), week: z[6], day: Math.floor(z[0] / 1440) - 719163 }));
    VCM.key = key; VCM.v = vcAdvance(zones, ctx.D.bars, M(r.vi_to), by);
    return VCM.v;
  }
  const vcShown = ctx => vcKnown(ctx).filter(z => VC_W[z.week] && (z.fill == null || VC_W[4]));
  const vcBox = z => { const y0 = pxY(V.Y(z.hi)), y1 = pxY(V.Y(z.lo)), h = Math.max(2, y1 - y0); return [Math.max(0, pxX(V.X(z.t))), Math.round((y0 + y1 - h) / 2), h]; };
  // the previous ones first, pale, each on its own so overlaps darken; the open ones over them, bright
  function vcDraw(c, ctx) {
    const h = hv(), Z = vcShown(ctx);
    c.save();
    for (const open of [false, true]) for (const z of Z) {
      if ((z.fill == null) !== open) continue;
      const [x, y, hh] = vcBox(z);
      if (y > V.plot.h || y + hh < 0 || x >= V.plot.w) continue;
      const on = h && h.k === 'vib' && h.v.week != null && h.t === z.t && h.v.lo === z.lo;
      c.fillStyle = rgba(C.vib, on ? 0.9 : open ? 0.62 : 0.22);
      c.fillRect(x, y, V.plot.w - x, hh);
    }
    c.restore();
  }
  function vcHit(ctx, x, y) {
    if (!vcOn()) return null;
    let best = null, bd = 4;
    for (const z of vcShown(ctx)) {
      const [x0, y0, hh] = vcBox(z), d = y < y0 ? y0 - y : y > y0 + hh ? y - y0 - hh : 0;
      if (x >= x0 && (d < bd || d === bd && best && best.fill != null && z.fill == null)) { best = z; bd = d; }
    }
    return best && { k: 'vib', t: best.t, v: best };
  }
  function vcTip(z) {
    const d = z.day != null ? new Date(z.day * 86400000) : null, when = (d ? d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' : '') + clk(z.t);
    return '<b>VI ' + (z.dir === 1 ? '↑' : '↓') + '</b> · ' + px(z.lo) + '–' + px(z.hi) + ' · ' + when + '<br><span class="k">' +
      (z.fill == null ? 'открыт: цена ещё не заходила' : 'прежний: цена уже была, тел сквозь него ' + z.bodies.length + ' из ' + VC_BODIES) + '</span>';
  }
  // the button: an eye, open when the clusters are on; its title says what is shown or why nothing is
  const EYE = on => on ? '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/></svg>'
    : '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".7"/><path d="M2.5 13.5l11-11" stroke="currentColor" stroke-width="1.3"/></svg>';
  // what of the clusters and of Volatility's word decides whether the toolbar fits its window (app.js::toolbarFit, classes slim and tight)
  const clBarKey = () => [dcOn(), vcOn(), dom('volw') && !dom('volw').hidden ? dom('volw').textContent : ''].join();
  function vcToolbar(ctx) {
    const b = dom('vcb'), w = dom('vcw');
    if (!b || !w) return;
    const on = vcOn(), r = CL.d[A.inst], err = CL.err[A.inst];
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.disabled = A.src !== 'live';
    b.innerHTML = EYE(on) + '<span>VI</span>';
    w.hidden = !on;
    if (on) {
      const Z = vcKnown(ctx), n = [0, 1, 2, 3].map(i => Z.filter(z => z.week === i && z.fill == null).length), old = Z.filter(z => z.fill != null).length;
      const T = CL_WN.map((x, i) => x + ': открытых VI ' + n[i]).concat('Прежние VI отмеченных недель: цена их уже касалась, но прошла телом свечи меньше трёх раз. Всего ' + old);
      w.innerHTML = VC_W.map((x, i) => '<button type="button" data-w="' + i + '" class="' + (x ? 'on' : '') + '" aria-pressed="' + x + '" title="' + T[i] + '"><i>' + (x ? '✓' : '') + '</i>' + (i < 4 ? i : 'пр<em>ежние</em>') + '</button>').join('');
    }
    b.title = A.src !== 'live' ? 'Кластеры VI — только на живом дне: у TradingView нет минут 2006–2025'
      : 'Кластеры VI (volume imbalance) этой недели и трёх недель до неё, от своей свечи вправо. Ярко — открытые: цена ещё не возвращалась. ' +
        'Бледно — прежние: цена касалась, но уровень жив; чем темнее, тем больше их легло друг на друга. После трёх тел свечей сквозь зону VI убирается сам. ' +
        'Недели и прежние включаются галочками справа. Можно включить вместе с кластерами DR.' +
        (on && CL.busy[A.inst] && !r ? '\nСчитается…' : '') + (on && err ? '\nTradingView: ' + err : '');
  }
  function clToolbar(ctx) {
    vcToolbar(ctx);
    const b = dom('clb');
    if (!b) return;
    const on = dcOn(), r = CL.d[A.inst], err = CL.err[A.inst];
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.disabled = A.src !== 'live';
    b.innerHTML = EYE(on) + '<span><em>Кластеры </em>DR</span>';
    const w = dom('clw');
    if (w) {
      w.hidden = !on;
      if (on) {
        const n = [0, 1, 2, 3].map(i => r && r.bands ? new Set(r.bands.filter(q => q.week === i).map(q => q.t1)).size : 0);
        w.innerHTML = CL_W.map((x, i) => '<button type="button" data-w="' + i + '" class="' + (x ? 'on' : '') + '" aria-pressed="' + x +
          '" title="' + CL_WN[i] + ': ' + n[i] + ' сессий ADR / ODR / RDR' + (i ? '' : ' (неделя открывается в воскресенье в 18:00 Нью-Йорка)') + '">' +
          '<i>' + (x ? '✓' : '') + '</i>' + i + '</button>').join('');
      }
    }
    const inp = r && r.inputs, kinds = inp ? [inp.adr && 'ADR', inp.odr && 'ODR', inp.rdr && 'RDR'].filter(Boolean).join(', ') : '';
    b.title = A.src !== 'live' ? 'Кластеры DR — только на живом дне: у TradingView нет минут 2006–2025'
      : 'Кластеры DR — как скрипт «Кластеры DR» на TradingView: полосы IDR → DR законченных сессий' +
        (inp ? ' (' + kinds + ')' : '') + ' этой недели и трёх недель до неё, каждая от начала своей сессии вправо; ' +
        'тем темнее, чем больше сессий легло друг на друга. Недели включаются галочками справа. ' +
        'Остальное скрыто, как глазом на TradingView. Нажмите ещё раз — 23.5 как было.' +
        (on && CL.busy[A.inst] && !r ? '\nСчитается на TradingView…' : '') + (on && err ? '\nTradingView: ' + err : '');
  }
