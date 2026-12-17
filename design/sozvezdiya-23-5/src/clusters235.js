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
  const clOn = () => CL_ON && A.src === 'live';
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
  addEventListener('storage', e => {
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
  const clMinute = (b, D) => b.m1 + Math.round((Date.parse(b.date + 'T00:00Z') - Date.parse((D.iso || b.date) + 'T00:00Z')) / 86400000) * 1440;
  // behind everything (the script is behind_chart): each band filled on its own, so overlaps darken as on TradingView
  function clDraw(c, ctx) {
    const r = CL.d[A.inst];
    if (!r || !r.bands) return;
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
  // the button: an eye, open when the clusters are on; its title says what is shown or why nothing is
  function clToolbar() {
    const b = dom('clb');
    if (!b) return;
    const on = clOn(), r = CL.d[A.inst], err = CL.err[A.inst];
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.disabled = A.src !== 'live';
    const eye = on ? '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M1 8s2.6-4.6 7-4.6S15 8 15 8s-2.6 4.6-7 4.6S1 8 1 8z" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".7"/><path d="M2.5 13.5l11-11" stroke="currentColor" stroke-width="1.3"/></svg>';
    b.innerHTML = eye + '<span>Кластеры DR</span>';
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
