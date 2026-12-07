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
    } catch (e) { /* the table waits for the next poll */ }
  }
  hhPoll();
  setInterval(() => { if (document.visibilityState === 'visible') hhPoll(); }, 10000);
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
  // on the chart: the two bars lit softly (a band over their time, their range outlined) and the level from the first
  // bar to the end of the third, red for a short, green for a long; A and B as small dots. Under the candles, no words.
  function hhDraw(c) {
    const q = st.hh, d = HH.d;
    if (!q || q.inst !== A.inst || A.src !== 'live' || !d) return;
    const k = d.cells[q.inst] && d.cells[q.inst][q.tf];
    if (!k || !k.side) return;
    const col = k.side < 0 ? '#E0606A' : '#3FB37F', M = t => (t - d.day0) / 60;
    c.save();
    for (const p of [k.p1, k.p2]) {
      const x0 = V.X(M(p.start)), x1 = V.X(M(p.end));
      if (x1 < 0 || x0 > V.plot.w) continue;
      const a = Math.max(0, x0), b = Math.min(V.plot.w, x1);
      c.fillStyle = rgba(col, 0.05); c.fillRect(a, 0, b - a, V.plot.h);
      const yh = pxY(V.Y(p.h)), yl = pxY(V.Y(p.l)), yo = pxY(V.Y(Math.max(p.o, p.c))), yc = pxY(V.Y(Math.min(p.o, p.c)));
      c.fillStyle = rgba(col, 0.10); c.fillRect(a, yo, b - a, yc - yo);
      c.strokeStyle = rgba(col, 0.45); c.lineWidth = 1; c.setLineDash([3, 3]); c.strokeRect(a + 0.5, yh, b - a - 1, yl - yh); c.setLineDash([]);
    }
    const y = pxY(V.Y(k.level)), xa = Math.max(0, V.X(M(k.p1.start))), xb = Math.min(V.plot.w, V.X(M(k.end)));
    if (y >= -4 && y <= V.plot.h + 4 && xb > xa) { c.strokeStyle = rgba(col, 0.9); c.lineWidth = 1.5; c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke(); }
    for (const s of k.signals || []) for (const [t, p] of [[s.a, s.a_bar[3]], [s.b, s.entry]]) {
      const x = V.X(M(t) + 0.5), yy = pxY(V.Y(p));
      if (x >= 0 && x <= V.plot.w) { c.fillStyle = rgba(col, 0.9); c.beginPath(); c.arc(x, yy, 2.5, 0, 2 * Math.PI); c.fill(); }
    }
    c.restore();
  }
