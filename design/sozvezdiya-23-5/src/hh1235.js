  // ---------- 1HH (operator 07.12) ----------
  // «таблица инструментов и таймфрейма … обзорный … динамически меняются. И когда я нажимаю, тогда … на графике …
  // подсвечиваются легко эти две свечи и один HH … где эта линия». The server counts the setup (lab/hh1.py, GET /api/hh1):
  // two bars of one colour, the level = the first one's extreme, inside the third bar on M1 A (the first M1 closing its
  // body back beyond the level, coloured as the trade) and B (the next closing beyond A's wick) = the signal, said by the
  // voice. The table YM · ES · NQ × 1H 2H 4H 7H D; a click shows the two bars and the level on the chart of that
  // instrument; ✕ marks it seen (kept in this browser), the next stage or setup lights it again. Live only.
  const HH = { d: null, sig: '' };
  const HH_KEY = 'drlab.d235.hhseen';
  let HH_SEEN = {};
  try { HH_SEEN = JSON.parse(localStorage.getItem(HH_KEY) || '{}') || {}; } catch (e) { HH_SEEN = {}; }
  addEventListener('storage', e => { if (e.key === HH_KEY) { try { HH_SEEN = JSON.parse(e.newValue || '{}') || {}; } catch (x) { HH_SEEN = {}; } redraw(true); } });
  const hhMark = c => c && c.id ? c.id + ':' + (c.signals && c.signals.length ? c.signals[c.signals.length - 1].b : c.stage) : '';
  async function hhPoll() {
    try {
      const r = await (await fetch('/api/hh1', { cache: 'no-store' })).json();
      if (!r || !r.cells) return;
      const sig = JSON.stringify(r.cells);
      HH.d = r;
      if (sig !== HH.sig) { HH.sig = sig; redraw(true); }
      hhKick();
    } catch (e) { /* the table waits for the next poll */ }
  }
  hhPoll();
  setInterval(() => { if (document.visibilityState === 'visible') hhPoll(); }, 2000);   // operator 08.12: «максимально быстро»
  const hhClk = t => { const d = new Date(t * 1000); return d.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' }); };
  const hhArrow = c => c.side < 0 ? '▼' : '▲';
  function hhCell(inst, c) {
    const on = st.hh && st.hh.inst === inst && st.hh.tf === c.tf ? ' on' : '';
    if (!c || !c.stage || c.stage === 'none') return '<td class="hh-0">—</td>';
    if (c.stage === 'nodata') return '<td class="hh-0" title="мало свечей этого таймфрейма в памяти сервера">·</td>';
    const seen = HH_SEEN[hhMark(c)] ? ' seen' : '', dir = c.side < 0 ? 'S' : 'L';
    const head = '<td class="hh-' + c.stage + ' hh' + dir + seen + on + '" data-hh="' + esc(inst) + '|' + esc(c.tf) + '">';
    if (c.stage === 'signal') { const s = c.signals[c.signals.length - 1]; return head + '<b>' + hhArrow(c) + ' ' + hhClk(s.b + 60) + '</b><i>' + px(s.entry) + '</i></td>'; }
    if (c.stage === 'A') return head + '<b>' + hhArrow(c) + ' A ' + hhClk(c.a + 60) + '</b><i>ждём B</i></td>';
    return head + '<b>' + hhArrow(c) + ' ждём A</b><i>' + px(c.level) + '</i></td>';
  }
  function hhDetail() {
    const q = st.hh, c = q && HH.d && HH.d.cells[q.inst] && HH.d.cells[q.inst][q.tf];
    if (!c || !c.side) return '';
    const s = c.signals && c.signals.length ? c.signals[c.signals.length - 1] : null, dir = c.side < 0 ? 'шорт' : 'лонг';
    const what = s ? 'сигнал ' + hhClk(s.b + 60) + (c.signals.length > 1 ? ' (' + c.signals.length + '-й)' : '') : c.stage === 'A' ? 'A ' + hhClk(c.a + 60) + ' · ждём B' : 'ждём A';
    return '<div class="hh-det' + (c.side < 0 ? ' S' : ' L') + '"><span class="x" data-hhx="1" title="Просмотрено">✕</span><b>' + esc(q.inst) + ' ' + esc(q.tf) + ' ' + hhArrow(c) + ' ' + dir + '</b> · ' + what + ' · до ' + hhClk(c.end) +
      '<br>уровень <b>' + px(c.level) + '</b>' + (s ? ' · вход <b>' + px(s.entry) + '</b> · стоп <b>' + px(s.stop) + '</b>' + (c.stop_hit ? ' <span class="hh-hit">свинг пробит</span>' : '') : '') +
      (c.minutes_ok === false ? '<br><span class="hh-hit">минутки бара не с начала: A могла пройти раньше</span>' : '') + '</div>';
  }
  function hhPanel() {
    if (A.src !== 'live' || !HH.d) return '';
    const insts = ['YM', 'ES', 'NQ'];
    let h = '<div class="p21-h second"><span title="1HH: два бара одного цвета, второй закрылся за экстремумом первого — уровень; в третьем баре на M1: A — первая минутка, закрывшая тело обратно за уровнем цветом сделки, B — следующая, закрывшая тело за фитилём A (сигнал, голос). Нажмите на клетку — на графике подсветятся две свечи и уровень.">1HH</span><span>' + hhClk(HH.d.now) + ' ET</span></div>';
    h += '<table class="hh-t"><tr><th></th>' + insts.map(i => '<th>' + i + '</th>').join('') + '</tr>';
    for (const tf of HH.d.tfs) h += '<tr><th>' + tf + '</th>' + insts.map(i => hhCell(i, Object.assign({ tf }, (HH.d.cells[i] || {})[tf]))).join('') + '</tr>';
    return h + '</table>' + hhDetail();
  }
  function hhShow(q) {
    st.hh = q;
    if (q && q.inst !== A.inst && !CMP()) { const b = document.querySelector('#inst button[data-i="' + q.inst + '"]'); if (b) b.click(); }
    redraw(true);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('#panel [data-hhx]')) {
      const q = st.hh, c = q && HH.d && HH.d.cells[q.inst] && HH.d.cells[q.inst][q.tf];
      if (c) { HH_SEEN[hhMark(c)] = 1; try { localStorage.setItem(HH_KEY, JSON.stringify(HH_SEEN)); } catch (x) { /* not kept */ } }
      st.hh = null; redraw(true); return;
    }
    const r = e.target.closest('#panel [data-hh]'); if (!r) return;
    const [inst, tf] = r.dataset.hh.split('|');
    if (st.hh && st.hh.inst === inst && st.hh.tf === tf) { st.hh = null; redraw(true); return; }
    const q = { inst, tf };
    // three windows / other tabs: every 23.5 window learns it, the window of that instrument draws it
    if (CMP() && inst !== A.inst) { st.hh = q; if (typeof XBC !== 'undefined' && XBC) XBC.postMessage({ drlab235: 'hh', q }); else winTell({ drlab235: 'hh', q }); redraw(true); return; }
    hhShow(q);
  });
  // on the chart (operator 08.12: «не свечи подсвечивай, а мигай вот этой линией … пульсирующее внимание»): every setup in
  // play — its first A seen, its third bar not over — is a bold line at the level from the first bar to now + 15 min,
  // red for a short, green for a long, pulsing until ✕ (then steady); a clicked cell not yet in play pulses its level too.
  // Drawn on its own transparent layer over the chart, so the pulse never re-renders the chart (speed, 07.12).
  const hhov = (() => { const o = document.createElement('canvas'); o.id = 'hhov'; o.setAttribute('aria-hidden', 'true'); o.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; cv.after(o); return o; })(), hg = hhov.getContext('2d');
  let HH_RAF = 0, HH_LIVE = false;
  function hhLines() {
    const d = HH.d;
    if (!d || A.src !== 'live' || !d.cells[A.inst]) return [];
    const now = Date.now() / 1000, out = [];
    for (const tf of d.tfs) {
      const k = d.cells[A.inst][tf];
      if (!k || !k.side) continue;
      const play = k.a0 && now < k.end, pick = st.hh && st.hh.inst === A.inst && st.hh.tf === tf;
      if (play || pick) out.push({ k, pulse: pick || !HH_SEEN[hhMark(k)], bold: play });
    }
    return out;
  }
  function hhPaint(ts) {
    HH_RAF = 0;
    if (hhov.width !== cv.width || hhov.height !== cv.height) { hhov.width = cv.width; hhov.height = cv.height; }
    hg.setTransform(1, 0, 0, 1, 0, 0); hg.clearRect(0, 0, hhov.width, hhov.height);
    const L = V && V.plot && HH.d ? hhLines() : [];
    HH_LIVE = L.some(x => x.pulse);
    if (!L.length) return;
    const c = hg, d = HH.d, M = t => (t - d.day0) / 60, edge = M(Date.now() / 1000) + 15;
    c.setTransform(PX.x, 0, 0, PX.y, 0, 0);
    const wave = 0.5 + 0.5 * Math.sin((ts || performance.now()) / 1000 * 2 * Math.PI / 1.2);
    for (const { k, pulse, bold } of L) {
      const col = k.side < 0 ? '#F0505A' : '#34C47F', y = pxY(V.Y(k.level));
      const xa = Math.max(0, pxX(V.X(M(k.p1.start)))), xb = Math.min(V.plot.w, pxX(V.X(edge)));
      if (y < -6 || y > V.plot.h + 6 || xb <= xa) continue;
      const a = pulse ? 0.35 + 0.65 * wave : 0.9, w = bold ? 3 : 1.5;
      if (pulse) { c.strokeStyle = rgba(col, 0.18 * wave); c.lineWidth = w + 6; c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke(); }
      c.strokeStyle = rgba(col, a); c.lineWidth = w; c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke();
    }
    if (HH_LIVE && document.visibilityState === 'visible') HH_RAF = requestAnimationFrame(hhPaint);
  }
  const hhKick = () => { if (!HH_RAF) HH_RAF = requestAnimationFrame(hhPaint); };
  document.addEventListener('visibilitychange', hhKick);
  // the chart calls this on every render (pan, zoom, new data): the layer follows it
  function hhDraw() { hhKick(); }
