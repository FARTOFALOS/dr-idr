  // ---------- 1HH (operator 07.12) ----------
  // «таблица инструментов и таймфрейма … обзорный … динамически меняются. И когда я нажимаю, тогда … на графике …
  // подсвечиваются легко эти две свечи и один HH … где эта линия». The server counts the setup (lab/hh1.py, GET /api/hh1):
  // two bars of one colour, the level = the first one's extreme, inside the third bar on M1 A (the first M1 closing its
  // body back beyond the level, coloured as the trade) and B (the next closing beyond A's wick) = the signal, said by the
  // voice. The table YM · ES · NQ × 1H 2H 4H 7H D; a click shows the two bars and the level on the chart of that
  // instrument; ✕ marks it seen (kept in this browser), the next stage or setup lights it again. Live only.
  // operator 08.12 (later): «не хочу, чтобы они постоянно мигали … пускай они мигают, когда я нажимаю на … боксы … могу
  // одновременно нажать все кружки … и буду смотреть, где они … попроще … не такие яркие, жирные». A cell is a switch:
  // a click lights it (●), another click (or ✕ in its row) puts it out; any number may be lit; the lit ones are kept in
  // this browser and shared by every 23.5 window and tab. Only a lit cell's level pulses on the chart, gently and thin; a
  // setup in play that is not lit is a thin quiet line. The voice and TradingView are not changed by the switches.
  const HH = { d: null, sig: '' };
  const HH_KEY = 'drlab.d235.hhon';
  let HH_ON = {};
  try { HH_ON = JSON.parse(localStorage.getItem(HH_KEY) || '{}') || {}; } catch (e) { HH_ON = {}; }
  addEventListener('storage', e => { if (e.key === HH_KEY) { try { HH_ON = JSON.parse(e.newValue || '{}') || {}; } catch (x) { HH_ON = {}; } redraw(true); hhKick(); } });
  const hhSave = () => { try { localStorage.setItem(HH_KEY, JSON.stringify(HH_ON)); } catch (x) { /* not kept */ } };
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
    if (!c || !c.stage || c.stage === 'none') return '<td class="hh-0">—</td>';
    if (c.stage === 'nodata') return '<td class="hh-0" title="мало свечей этого таймфрейма в памяти сервера">·</td>';
    const on = HH_ON[inst + '|' + c.tf] ? ' on' : '', dir = c.side < 0 ? 'S' : 'L', dot = on ? '● ' : '';
    const head = '<td class="hh-' + c.stage + ' hh' + dir + on + '" data-hh="' + esc(inst) + '|' + esc(c.tf) + '" title="' + (on ? 'Горит: уровень мигает на графике. Нажмите — погасить' : 'Нажмите — зажечь: уровень замигает на графике') + '">';
    // operator 08.12: «мне не нужна цена входа … мне нужно конкретно, чтобы была эта линия … я с ценой входа сам
    // разберусь»: every stage shows the 1HH level (the line), never the entry
    if (c.stage === 'signal') { const s = c.signals[c.signals.length - 1]; return head + '<b>' + dot + hhArrow(c) + ' ' + hhClk(s.b + 60) + '</b><i>' + px(c.level) + '</i></td>'; }
    if (c.stage === 'A') return head + '<b>' + dot + hhArrow(c) + ' A ' + hhClk(c.a + 60) + '</b><i>' + px(c.level) + '</i></td>';
    return head + '<b>' + dot + hhArrow(c) + ' ждём A</b><i>' + px(c.level) + '</i></td>';
  }
  function hhRow(inst, tf, c) {
    if (!c || !c.side) return '';
    const s = c.signals && c.signals.length ? c.signals[c.signals.length - 1] : null, dir = c.side < 0 ? 'шорт' : 'лонг';
    const what = s ? 'сигнал ' + hhClk(s.b + 60) + (c.signals.length > 1 ? ' (' + c.signals.length + '-й)' : '') : c.stage === 'A' ? 'A ' + hhClk(c.a + 60) + ' · ждём B' : 'ждём A';
    return '<div class="hh-det' + (c.side < 0 ? ' S' : ' L') + '"><span class="x" data-hhx="' + esc(inst) + '|' + esc(tf) + '" title="Погасить">✕</span><b>' + esc(inst) + ' ' + esc(tf) + ' ' + hhArrow(c) + ' ' + dir + '</b> · ' + what + ' · до ' + hhClk(c.end) +
      '<br>линия 1HH <b>' + px(c.level) + '</b>' +   // operator 08.12: the line only, no entry or stop
      (c.minutes_ok === false ? '<br><span class="hh-hit">минутки бара не с начала: A могла пройти раньше</span>' : '') + '</div>';
  }
  function hhPanel() {
    if (A.src !== 'live' || !HH.d) return '';
    const insts = ['YM', 'ES', 'NQ'];
    let h = '<div class="p21-h second"><span title="1HH: два бара одного цвета, второй закрылся за экстремумом первого — уровень; в третьем баре на M1: A — первая минутка, закрывшая тело обратно за уровнем цветом сделки, B — следующая, закрывшая тело за фитилём A (сигнал, голос). Клетка — выключатель: нажмите — горит (●) и её уровень мигает на графике; ещё раз — гаснет. Можно зажечь сколько угодно.">1HH</span><span>' + hhClk(HH.d.now) + ' ET</span></div>';
    h += '<table class="hh-t"><tr><th></th>' + insts.map(i => '<th>' + i + '</th>').join('') + '</tr>';
    for (const tf of HH.d.tfs) h += '<tr><th>' + tf + '</th>' + insts.map(i => hhCell(i, Object.assign({ tf }, (HH.d.cells[i] || {})[tf]))).join('') + '</tr>';
    const rows = [];
    for (const i of insts) for (const tf of HH.d.tfs) if (HH_ON[i + '|' + tf]) rows.push(hhRow(i, tf, (HH.d.cells[i] || {})[tf]));
    return h + '</table>' + rows.join('');
  }
  document.addEventListener('click', e => {
    const x = e.target.closest('#panel [data-hhx]');
    if (x) { delete HH_ON[x.dataset.hhx]; hhSave(); redraw(true); hhKick(); return; }
    const r = e.target.closest('#panel [data-hh]'); if (!r) return;
    const key = r.dataset.hh, inst = key.split('|')[0];
    if (HH_ON[key]) delete HH_ON[key];
    else {
      HH_ON[key] = 1;
      // one window: lighting a cell of another instrument opens that instrument (in three windows each shows its own)
      if (inst !== A.inst && !CMP()) { const b = document.querySelector('#inst button[data-i="' + inst + '"]'); if (b) b.click(); }
    }
    hhSave(); redraw(true); hhKick();
  });
  // on the chart: every lit cell of this instrument — its level from the first bar to now + 15 min, 2 px, pulsing softly
  // (alpha 0.35–0.8, 1.6 s); a setup in play (first A seen, third bar not over) that is not lit — 1 px, steady, faint.
  // Red = short, green = long. Its own transparent layer over the chart: the pulse never re-renders the chart.
  const hhov = (() => { const o = document.createElement('canvas'); o.id = 'hhov'; o.setAttribute('aria-hidden', 'true'); o.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; cv.after(o); return o; })(), hg = hhov.getContext('2d');
  let HH_RAF = 0, HH_LIVE = false;
  function hhLines() {
    const d = HH.d;
    if (!d || A.src !== 'live' || !d.cells[A.inst]) return [];
    const now = Date.now() / 1000, out = [];
    for (const tf of d.tfs) {
      const k = d.cells[A.inst][tf];
      if (!k || !k.side || !(now < k.end)) continue;
      const lit = !!HH_ON[A.inst + '|' + tf], play = !!k.a0;
      if (lit || play) out.push({ k, lit });
    }
    return out;
  }
  function hhPaint(ts) {
    HH_RAF = 0;
    if (hhov.width !== cv.width || hhov.height !== cv.height) { hhov.width = cv.width; hhov.height = cv.height; }
    hg.setTransform(1, 0, 0, 1, 0, 0); hg.clearRect(0, 0, hhov.width, hhov.height);
    const L = V && V.plot && HH.d ? hhLines() : [];
    HH_LIVE = L.some(x => x.lit);
    if (!L.length) return;
    const c = hg, d = HH.d, M = t => (t - d.day0) / 60, edge = M(Date.now() / 1000) + 15;
    c.setTransform(PX.x, 0, 0, PX.y, 0, 0);
    const wave = 0.5 + 0.5 * Math.sin((ts || performance.now()) / 1000 * 2 * Math.PI / 1.6);
    for (const { k, lit } of L) {
      const col = k.side < 0 ? '#D2626A' : '#4BAF80', y = pxY(V.Y(k.level));
      const xa = Math.max(0, pxX(V.X(M(k.p1.start)))), xb = Math.min(V.plot.w, pxX(V.X(edge)));
      if (y < -6 || y > V.plot.h + 6 || xb <= xa) continue;
      c.strokeStyle = rgba(col, lit ? 0.35 + 0.45 * wave : 0.45); c.lineWidth = lit ? 2 : 1;
      c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke();
      // operator 08.12: «должна быть подписана … 1 HH или 4 HH с правой стороны» — the name at the line's right end,
      // above it, in the line's colour (a lit one follows the pulse)
      c.font = (lit ? '600 ' : '') + '10.5px ' + FONT; c.textAlign = 'right'; c.textBaseline = 'bottom';
      c.fillStyle = rgba(col, lit ? 0.55 + 0.4 * wave : 0.7); c.fillText(k.tf, xb - 2, y - 2);   // operator 09.12: «не писала 1H в начале, а просто писала 4H»
    }
    if (HH_LIVE && document.visibilityState === 'visible') HH_RAF = requestAnimationFrame(hhPaint);
  }
  const hhKick = () => { if (!HH_RAF) HH_RAF = requestAnimationFrame(hhPaint); };
  document.addEventListener('visibilitychange', hhKick);
  // the chart calls this on every render (pan, zoom, new data): the layer follows it
  function hhDraw() { hhKick(); }
