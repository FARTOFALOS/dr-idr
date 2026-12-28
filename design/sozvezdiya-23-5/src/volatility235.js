  // ── Volatility (operator 23.12.2026) ──
  // «кнопочка простая, я её включаю … прямоугольник появляется в моих руках … вручную сам показываю этот рейндж». Press
  // Volatility, walk away: the server (lab/volatility.py) watches the closed minutes and calls by voice once, when price has
  // made a strong move; since 24.12 on every next one too, until he switches it off. The page only hands over the rectangle's edges in time
  // and shows the state; closing the tab changes nothing. While it waits, the edges of the same rectangle may be moved.
  // Operator 24.12: only NQ. The button is the same one in the window of any instrument.
  // Nothing is written over the chart: a word next to the button, the numbers in its hint, a short message on a press.
  // Operator 23.12, later: Volatility pressed = on at once, the server takes the measure itself (the minutes right before the
  // move); the small square next to it = the rectangle in hand, his own range cuts that measure when it is drawn. The circle V
  // by the button «23.5 ⇄ TV» does the same from outside: its square asks the server (cmd draw), the open page takes it.
  const VOL235 = { arm: false, draw: null, s: null, box: null, seen: null, tm: 0, err: 0 };
  // Operator 28.12: «где-то в правом верхнем углу … в раза 3 меньше … сильно вызывающе ведет себя». One small plate in the top
  // right corner of the chart, left of the prices: a call (two short lines, amber) or an answer to a press (grey). It goes by itself;
  // the mouse on it holds it, a click closes it. The word next to the button keeps the call for ten minutes, «Уведомления» all day.
  const VOL_SHOWN = 30000;                                // a call: time to look up at the voice, gone before the next minute's work
  function volatilityToast235(text, ms, more) {
    let el = document.getElementById('volToast');
    if (!el) {
      el = document.createElement('div'); el.id = 'volToast'; el.title = 'закрыть'; el.append(document.createElement('b'), document.createElement('span'));
      dom('main').appendChild(el); el.addEventListener('click', () => { clearTimeout(el._t); el.hidden = true; });
    }
    el.firstChild.textContent = text; el.lastChild.textContent = more || ''; el.className = more ? 'call' : '';
    volatilityPlace235(el); el.hidden = false;
    clearTimeout(el._t); el._t = setTimeout(volatilityFade235, ms || 9000);
  }
  function volatilityFade235() {
    const el = document.getElementById('volToast');
    if (!el || el.hidden) return;
    clearTimeout(el._t);
    if (el.matches(':hover')) { el.classList.remove('out'); el._t = setTimeout(volatilityFade235, 2000); return; }
    if (el.classList.contains('out')) { el.hidden = true; return; }
    el.classList.add('out'); el._t = setTimeout(volatilityFade235, 700);
  }
  function volatilityPlace235(el) { el.style.right = (V.plot ? cv.clientWidth - V.plot.w : 0) + 8 + 'px'; }
  function volatilityCall235(c) {                         // «Long · 30 п. за 3 мин» / «BISI ×2 · крупнейший за 45 мин»
    const p = c.text.split(' · '), way = c.dir > 0 ? 'Long' : c.dir < 0 ? 'Short' : c.dir === 0 ? 'Туда-обратно' : '';
    if (!way || p.length < 4) { volatilityToast235('Volatility', VOL_SHOWN, c.text); return; }
    volatilityToast235(way + ' · ' + p[3], VOL_SHOWN, [p[4], p[2]].filter(Boolean).join(' · '));
  }
  // Operator 28.12, on why it is silent: «давай подписью кнопки». While there is nothing to call, the word says how near the last hour
  // came to a call: the minute and how much of the height there was. The numbers are in its hint; when the call comes is not touched.
  const NEAR235 = 'ближе всего ';
  function volatilityPaint235() {
    const s = VOL235.s || {}, b = dom('volb'), w = dom('volw'), c = s.on && s.call && Date.now() / 1000 - s.call.at < 600 ? s.call : null;
    const near = s.on && !s.stale && !c && !VOL235.arm && VOL235.err <= 2 && s.near || null;
    b.setAttribute('aria-pressed', String(Boolean(s.on)));
    b.classList.toggle('arm', VOL235.arm);
    const word = VOL235.arm ? 'обведите рейндж' : VOL235.err > 2 && s.on ? 'сервер молчит' : s.on ? (s.stale ? 'нет свечей' : c ? c.text.split(' · ').slice(0, 3).join(' · ') : near ? NEAR235 + near.text : 'жду') : '';
    if (w.textContent !== word) {
      w.textContent = word; w.hidden = !word;
      if (near) {                                         // what a narrow bar may give back, in parts: the words, then the minute (page.html, toolbarFit)
        const part = t => { const i = document.createElement('i'); i.textContent = t; return i; }, k = near.text.indexOf(', ') + 2;
        w.replaceChildren(part(NEAR235), part(near.text.slice(0, k)), near.text.slice(k));
      }
      if (P24.fit) toolbarFit();
    }
    w.title = near ? near.say : '';
    w.className = VOL235.err > 2 && s.on || s.on && s.stale ? 'bad' : c ? 'hit' : '';
    if (VOL235.arm) w.className = '';
    dom('volr').setAttribute('aria-pressed', String(VOL235.arm));
    b.title = s.on ? (s.instrument + ' · ' + (s.say || '') + (s.near ? ' ' + s.near.say : '') + (s.call ? ' Последний раз: ' + s.call.text + '.' : '') + ' Нажмите, чтобы выключить.')
      : VOL235.arm ? 'Обведите рейндж прямоугольником на 5-минутках. Нажмите ещё раз, чтобы передумать.'
      : 'Volatility: нажмите и отходите. Голос позовёт на каждый сильный ход NQ, пока не выключите. Свой рейндж — квадратик справа.';
  }
  function volatilityTake235(s) {                         // a new state from the server
    const was = VOL235.s; VOL235.s = s; VOL235.err = 0;
    const id = s.call ? s.id + ':' + s.call.t + ':' + (s.call.gap_at || 0) : null;   // the next FVG of the same move shows it again
    if (id && id !== VOL235.seen) {
      if (was && Date.now() / 1000 - (s.call.gap_at || s.call.at) < 120 && (!WIN || s.instrument === A.inst)) volatilityCall235(s.call);
      VOL235.seen = id;
    }
    const el = document.getElementById('volToast');
    if (el && !el.hidden) { volatilityPlace235(el); if (!s.on && el.classList.contains('call')) el.hidden = true; }   // switched off: the call is not needed
    volatilityPaint235();
    const old = VOL235.draw === null ? 0 : VOL235.draw; VOL235.draw = s.draw || 0;   // the circle V asked for the rectangle
    if (VOL235.draw > old && Date.now() / 1000 - VOL235.draw < 20 && !VOL235.arm && document.visibilityState === 'visible' && A.src === 'live') volatilityArm235();
  }
  async function volatilityPoll235() {
    try {
      const r = await fetch('/api/volatility', { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      volatilityTake235(await r.json());
    } catch (_) { VOL235.err++; volatilityPaint235(); }
  }
  async function volatilitySend235(q) {
    try {
      const r = await fetch('/api/volatility', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q) });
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
    volatilitySend235({ cmd: 'on', ta: q.a.t + a.off, tb: q.b.t + a.off, box: q.id });
  }
  function volatilitySaved235() {
    const s = VOL235.s, a = annotation235;
    if (!s || !s.on || !s.box) return;
    const q = a.list.find(d => d.id === s.box);
    if (!q) return;                                         // the rectangle is wiped off the chart: the watch goes on
    const ta = Math.min(q.a.t, q.b.t) + a.off, tb = Math.max(q.a.t, q.b.t) + a.off;
    if (Math.abs(ta - s.ta) < .01 && Math.abs(tb - s.tb) < .01) return;
    clearTimeout(VOL235.tm);
    VOL235.tm = setTimeout(() => volatilitySend235({ cmd: 'on', ta, tb, box: q.id }), 400);
  }
  dom('volb').onclick = () => {
    if (VOL235.s && VOL235.s.on) { volatilitySend235({ cmd: 'off' }); return; }
    if (A.src !== 'live') { volatilityToast235('Volatility работает только на сегодняшнем живом дне'); return; }
    if (VOL235.arm) annotationTool235('select');
    volatilitySend235({ cmd: 'auto' });
  };
  function volatilityArm235() { annotationTool235('box'); VOL235.arm = true; volatilityArmTell235(true); volatilityPaint235(); }
  dom('volr').onclick = () => {
    if (VOL235.arm) { VOL235.arm = false; annotationTool235('select'); volatilityPaint235(); return; }
    if (A.src !== 'live') { volatilityToast235('Volatility работает только на сегодняшнем живом дне'); return; }
    volatilityArm235();
  };
  if (XBC) XBC.addEventListener('message', e => {           // three windows: the rectangle may be drawn in any of them
    const m = e.data;
    if (m && m.drlab235 === 'vol') { VOL235.arm = Boolean(m.arm) && A.src === 'live'; volatilityPaint235(); }
  });
  volatilityPoll235();
  setInterval(() => { if (document.visibilityState === 'visible') volatilityPoll235(); }, 2000);
  volatilityPaint235();
