  // ── Volatility (operator 23.12.2026) ──
  // «кнопочка простая, я её включаю … прямоугольник появляется в моих руках … вручную сам показываю этот рейндж». Press
  // Volatility, walk away: the server (lab/volatility.py) watches the closed minutes and calls by voice once, when price has
  // made a strong move, then the button is off (his decision 00:54). The page only hands over the rectangle's edges in time
  // and shows the state; closing the tab changes nothing. While it waits, the edges of the same rectangle may be moved.
  // After an empty call one press on «Пусто, жду дальше» waits on with the same rectangle.
  // Operator 24.12: each instrument waits by itself. The button used to be one for all the windows: a press in the window of YM
  // switched off the watch of NQ, and at six o'clock nobody was listening to NQ.
  // Nothing is written over the chart: a word next to the button, the numbers in its hint, a short message on a press.
  // Operator 23.12, later: Volatility pressed = on at once, the server takes the measure itself (the minutes right before the
  // move); the small square next to it = the rectangle in hand, his own range cuts that measure when it is drawn. The circle V
  // by the button «23.5 ⇄ TV» does the same from outside: its square asks the server (cmd draw), the open page takes it.
  const VOL235 = { arm: false, draw: null, s: null, box: null, seen: null, tm: 0, err: 0 };
  function volatilityToast235(text, ms) {
    let el = document.getElementById('volToast');
    if (!el) { el = document.createElement('div'); el.id = 'volToast'; el.title = 'закрыть'; document.body.appendChild(el); el.addEventListener('click', () => { el.hidden = true; }); }
    el.textContent = text; el.hidden = false;
    clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, ms || 9000);
  }
  function volatilityPaint235() {
    const s = VOL235.s || {}, b = dom('volb'), w = dom('volw'), c = !s.on && s.call && s.can_again ? s.call : null;
    b.setAttribute('aria-pressed', String(Boolean(s.on)));
    b.classList.toggle('arm', VOL235.arm);
    const word = VOL235.arm ? 'обведите рейндж' : VOL235.err > 2 && s.on ? 'сервер молчит' : s.on ? (s.stale ? 'нет свечей' : 'жду') : c ? c.text.split(' · ').slice(0, 2).join(' · ')
      : s.why === 'свечи не идут' ? 'выключилась: свечи не идут' : '';
    w.textContent = word; w.hidden = !word;
    w.className = VOL235.err > 2 && s.on || s.on && s.stale || !s.on && !c ? 'bad' : c ? 'hit' : '';
    if (VOL235.arm) w.className = '';
    dom('volm').hidden = !c || VOL235.arm;
    dom('volr').setAttribute('aria-pressed', String(VOL235.arm));
    b.title = s.on ? (s.instrument + ' · ' + (s.say || '') + ' Нажмите, чтобы выключить.')
      : VOL235.arm ? 'Обведите рейндж прямоугольником на 5-минутках. Нажмите ещё раз, чтобы передумать.'
      : 'Volatility: нажмите и отходите. Голос позовёт один раз, когда цена сделает сильный ход: одной длинной свечой, двумя-тремя или за несколько минут. Свой рейндж — квадратик справа.' + (c ? ' Последний раз: ' + c.text + '.' : '');
  }
  function volatilityTake235(s) {                         // a new state from the server
    const was = VOL235.s; VOL235.s = s; VOL235.err = 0;
    const id = s.call ? s.id + ':' + s.call.t : null;
    if (id && id !== VOL235.seen) {
      if (was && Date.now() / 1000 - s.call.at < 120 && (!WIN || s.instrument === A.inst)) volatilityToast235('Volatility · ' + s.instrument + ' · ' + s.call.text, 120000);
      VOL235.seen = id;
    }
    volatilityPaint235();
    const old = VOL235.draw === null ? 0 : VOL235.draw; VOL235.draw = s.draw || 0;   // the circle V asked for the rectangle
    if (VOL235.draw > old && Date.now() / 1000 - VOL235.draw < 20 && !VOL235.arm && document.visibilityState === 'visible' && A.src === 'live') volatilityArm235();
  }
  async function volatilityPoll235() {
    try {
      const r = await fetch('/api/volatility?instrument=' + A.inst, { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      volatilityTake235(await r.json());
    } catch (_) { VOL235.err++; volatilityPaint235(); }
  }
  async function volatilitySend235(q) {
    try {
      const r = await fetch('/api/volatility', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ instrument: A.inst, ...q }) });
      const s = await r.json();
      if (!r.ok) throw new Error(s.error || String(r.status));
      volatilityTake235(s);
      if (s.refused) volatilityToast235('Volatility не включена. ' + s.refused);
      else if ((q.cmd === 'on' || q.cmd === 'auto') && s.on) volatilityToast235((s.warn ? 'Ход уже идёт. ' : '') + s.say, 12000);
      return s;
    } catch (e) { volatilityToast235('Volatility не включена: сервер не ответил'); return null; }
  }
  const volatilityArmTell235 = on => { try { if (XBC) XBC.postMessage({ drlab235: 'vol', arm: on }); } catch (_) { /* optional */ } };
  // hooks of drawing235.js: the tool changed · a drawing was finished · the drawings were saved
  function volatilityTool235() {
    if (VOL235.arm && annotation235.tool !== 'box') { VOL235.arm = false; volatilityPaint235(); }
  }
  function volatilityBox235(q) {
    const a = annotation235, old = VOL235.box || VOL235.s && VOL235.s.box;
    VOL235.box = q.id;
    if (old && old !== q.id && a.list.some(d => d.id === old)) { a.list = a.list.filter(d => d.id !== old); annotationSave235(); annotationUI235(); redraw(); }   // one Volatility rectangle at a time
    volatilitySend235({ cmd: 'on', instrument: a.inst, ta: q.a.t + a.off, tb: q.b.t + a.off, box: q.id });
  }
  function volatilitySaved235() {
    const s = VOL235.s, a = annotation235;
    if (!s || !s.on || !s.box || s.instrument !== a.inst) return;
    const q = a.list.find(d => d.id === s.box);
    if (!q) return;                                         // the rectangle is wiped off the chart: the watch goes on
    const ta = Math.min(q.a.t, q.b.t) + a.off, tb = Math.max(q.a.t, q.b.t) + a.off;
    if (Math.abs(ta - s.ta) < .01 && Math.abs(tb - s.tb) < .01) return;
    clearTimeout(VOL235.tm);
    VOL235.tm = setTimeout(() => volatilitySend235({ cmd: 'on', instrument: a.inst, ta, tb, box: q.id }), 400);
  }
  dom('volb').onclick = () => {
    if (VOL235.s && VOL235.s.on) { volatilitySend235({ cmd: 'off' }); return; }
    if (A.src !== 'live') { volatilityToast235('Volatility работает только на сегодняшнем живом дне'); return; }
    if (VOL235.arm) annotationTool235('select');
    volatilitySend235({ cmd: 'auto', instrument: A.inst });
  };
  function volatilityArm235() { annotationTool235('box'); VOL235.arm = true; volatilityArmTell235(true); volatilityPaint235(); }
  dom('volr').onclick = () => {
    if (VOL235.arm) { VOL235.arm = false; annotationTool235('select'); volatilityPaint235(); return; }
    if (A.src !== 'live') { volatilityToast235('Volatility работает только на сегодняшнем живом дне'); return; }
    volatilityArm235();
  };
  dom('volm').onclick = () => volatilitySend235({ cmd: 'again' });
  if (XBC) XBC.addEventListener('message', e => {           // three windows: the rectangle may be drawn in any of them
    const m = e.data;
    if (m && m.drlab235 === 'vol') { VOL235.arm = Boolean(m.arm) && A.src === 'live'; volatilityPaint235(); }
  });
  volatilityPoll235();
  setInterval(() => { if (document.visibilityState === 'visible') volatilityPoll235(); }, 2000);
  volatilityPaint235();
