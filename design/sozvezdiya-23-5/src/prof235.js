  // ---------- «Профиль дня» — табличка под «Слепком семьи» (operator 25.11.2026) ----------
  // Operator 25.11: «чтобы профиль дня … ниже слепка семьи, который идёт в самом снизу, там всегда пустое место …
  // табличкой, боксом. И когда я … нажимаю на профиль, чтобы сразу я на экране видел ключевые зоны, по которым он
  // определяется (extension, боксы, либо он перебивает что-то) … чтобы были записаны шрифтом, что означает каждая линия,
  // из чего она формируется … а когда я снова нажимаю, то оно пропадает». The box stands at the bottom of the inspector
  // (bottom right) while the inspector rests on the family's snapshot; it moved there from the bottom of «Сводка». A click
  // on a row lights up on the chart the lines and boxes that define that profile (docs/STRATEGY.md §2, the same rules as
  // lab/day_profile.py), each named in words: what the line is and what it is made of; a second click hides it. Colours
  // by the operator's principle: valid by time and price — green; already worked out (a target reached) — grey; a broken
  // condition — red. Words only, no new numbers (AGENTS.md rule 7): the prices stay on the price scale. Live only.
  const PROF = { data: null, t: 0, busy: false, sel: null, el: null };
  const PROF_Y = '#F2D25C';
  // operator 26.11: «пускай он как-то по-другому опишет правила, более понятно» — every profile in plain words: what it
  // is made of, and what to expect. «1 SD» is named as what it is: one width of the RDR body beyond its edge.
  const SD1 = 'ещё на одну ширину тела RDR за его край (1 SD)';
  const PLAIN = {
    contraction: ['вся ночная коробка ADR поместилась внутри вчерашней RDR', 'цену прижмёт к одному краю вчерашней RDR, потом резкий ход к другому краю'],
    upside: ['ни одна сессия не закрылась ниже low предыдущей: ODR — ниже low ADR, RDR — ниже low ODR', 'лонги; цель — high предыдущей сессии, потом ' + SD1],
    upside_strong: ['Upside, и цена даже не коснулась середины предыдущей сессии; все три коробки зелёные', 'лонги — самая надёжная форма Upside'],
    upside_exp: ['Upside, и каждая коробка шире предыдущей по телу: ADR < ODR < RDR', 'лонги; цель минимум ' + SD1 + ' вверх'],
    downside: ['ни одна сессия не закрылась выше high предыдущей: ODR — выше high ADR, RDR — выше high ODR', 'шорты; цель — low предыдущей сессии, потом ' + SD1],
    downside_strong: ['Downside, и цена даже не коснулась середины предыдущей сессии; все три коробки красные', 'шорты — самая надёжная форма Downside'],
    downside_exp: ['Downside, и каждая коробка шире предыдущей по телу: ADR < ODR < RDR', 'шорты; цель минимум ' + SD1 + ' вниз'],
    rexp_table: ['тело ODR шире тела ADR — коробки начали расширяться', 'если тело RDR тоже станет шире ODR — это Range expansion'],
    rexp: ['каждая коробка шире предыдущей по телу: ADR < ODR < RDR', 'после подтверждения цель — ' + SD1 + ' в его сторону'],
    trumpet: ['цена сняла обе стороны предыдущей коробки — и high, и low (ODR снял ADR, или RDR снял ODR); или RDR пробил high ODR при живой Downside (low — при Upside)',
      'рынок ходит в обе стороны, пробои ненадёжны; когда цена дошла до 1 SD (ширина тела RDR за его край) — на сегодня всё, дальше не торговать'],
    none: ['тело ODR уже тела ADR, и нет ни Upside, ни Downside', 'модели нет — торговать только по цвету коробки RDR и подтверждению']
  };   // ahead / forming (operator 26.11)
  function profileLoad() {
    if (A.src !== 'live' || PROF.busy || Date.now() - PROF.t < 30000) return;
    PROF.busy = true;
    fetch('/api/profile').then(r => r.json()).then(d => { PROF.data = d; PROF.t = Date.now(); PROF.html = null; redraw(); })
      .catch(() => { /* no box until the server answers */ }).finally(() => { PROF.busy = false; });
  }
  const profMin = at => { const [h, m] = String(at || '').split(':').map(Number); if (!isFinite(h)) return null; const x = h * 60 + m; return x >= 1080 ? x - 1440 : x; };
  function profBox(ctx) {
    profileLoad();
    let el = PROF.el;
    if (!el) {
      el = PROF.el = document.createElement('div'); el.id = 'profbox'; root.appendChild(el);
      el.addEventListener('click', e => {
        const r = e.target.closest('[data-pk]');
        if (!r) return;
        const inst = r.dataset.pi, key = r.dataset.pk;
        if (PROF.sel && PROF.sel.inst === inst && PROF.sel.key === key) PROF.sel = null;
        else PROF.sel = { inst, key };
        PROF.html = null; redraw();
      });
    }
    const d = PROF.data;
    let list = d && d.profiles ? d.profiles : null;
    const busy = (st.hover && st.hover.k !== 'stripBg') || st.pin || continuationMode();
    const show = A.src === 'live' && ctx.live && !!list && (!busy || !!PROF.sel && !st.hover);
    el.hidden = !show;
    if (!show) return;
    // operator 25.11: only the instrument open on the chart («если ES — только ES»)
    // operator 26.11: the colour of the words — ahead (forming, «на столе») yellow, active now green, passed (broken) red
    const rank = { active: 0, forming: 1, broken: 2 };
    // «Range expansion на столе» waits for the RDR: it is a profile ahead, so yellow like a forming one
    const stOf = p => p.key === 'rexp_table' && p.status === 'active' ? 'forming' : p.status || 'active';
    list = list.map(p => Object.assign({}, p, { status: stOf(p) }));
    const rows = list.filter(p => p.instrument === A.inst).sort((a, b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3)).map(p => {
      const on = PROF.sel && PROF.sel.inst === p.instrument && PROF.sel.key === p.key;
      return '<div class="pr st-' + esc(p.status || 'active') + (on ? ' on' : '') + (p.instrument === A.inst ? ' here' : '') + '" data-pi="' + esc(p.instrument) + '" data-pk="' + esc(p.key) + '" title="' + esc(p.expect + '\n' + p.tape + '\n\nНажмите — на графике загорятся линии, которые определяют этот профиль; ещё раз — скрыть.') + '">' +
        '<div class="l1"><b>' + esc(p.name.split(' · ')[0]) + '</b>' + (p.status === 'forming' ? '<i>ожидается</i>' : p.status === 'broken' ? '<i>сломан</i>' : '') + '<span class="tm">' + esc(p.at) + '</span></div>' + (PLAIN[p.key] ? '<div class="g"><u>что это:</u> ' + esc(PLAIN[p.key][0]) + '</div><div class="g"><u>чего ждать:</u> ' + esc(PLAIN[p.key][1]) + '</div>' : '<div class="g">' + esc(p.goal) + '</div>') + '</div>';
    });
    const html = '<div class="hd">Профиль дня · ' + esc(A.inst) + '<span>' + (PROF.sel ? 'нажмите ещё раз — скрыть' : 'нажмите — показать на графике') + '</span></div>' +
      (rows.length ? rows.join('') : '<div class="pr none"><div class="g">пока не сформировался</div></div>');
    if (PROF.html !== html) { el.innerHTML = html; PROF.html = html; }
  }
  // the defining lines of the chosen profile, from today's boxes on the chart (sess) and yesterday's RDR (PREV)
  function profKeys(ctx, key) {
    const S = k => sess(ctx.D, k, ctx.obs, ctx.live), Ad = S('ADR'), Od = S('ODR'), Rd = S('RDR');
    const closed = ctx.D.bars.filter(b => b.t + 5 <= (ctx.live ? NOW : ctx.obs));
    const hiSince = t => Math.max(-Infinity, ...closed.filter(b => b.t >= t).map(b => b.h));
    const loSince = t => Math.min(Infinity, ...closed.filter(b => b.t >= t).map(b => b.l));
    const L = [], B = [];
    const ok = Ad.drH != null && Ad.complete;
    if (!ok) return { L, B };
    const odr = Od.drH != null && Od.complete, rdr = Rd.drH != null && Rd.complete;
    const line = (p, name, why, state, from) => { if (p != null && isFinite(p)) L.push({ p, name, why, state: state || 'ok', from }); };
    const box = (s, name, why) => { if (s && s.drH != null) B.push({ s, name, why }); };
    const target = (p, name, why, s, from) => line(p, name, why, (s === 1 ? hiSince(from) >= p : loSince(from) <= p) ? 'done' : 'ok', from);
    const up = /^upside/.test(key), dn = /^downside/.test(key), s = up ? 1 : dn ? -1 : 0;
    if (key === 'contraction' && PREV) {
      box(PREV, 'вчерашняя RDR', 'рамка: ADR целиком внутри неё');
      box(Ad, 'ADR', 'сжата внутри вчерашней RDR');
      line(PREV.drH, 'вчерашняя RDR · DR high', 'рамка contraction; цель — эта сторона, если снят low', hiSince(Ad.formed) >= PREV.drH ? 'done' : 'ok', PREV.start);
      line(PREV.drL, 'вчерашняя RDR · DR low', 'рамка contraction; цель — эта сторона, если снят high', loSince(Ad.formed) <= PREV.drL ? 'done' : 'ok', PREV.start);
      line(Ad.drH, 'ADR · DR high', 'ниже DR high вчерашней RDR — ADR внутри', 'ok', Ad.start);
      line(Ad.drL, 'ADR · DR low', 'выше DR low вчерашней RDR — ADR внутри', 'ok', Ad.start);
    }
    if (s) {
      const lowName = s === 1 ? 'DR low' : 'DR high', hiName = s === 1 ? 'DR high' : 'DR low', A1 = s === 1 ? Ad.drL : Ad.drH;
      line(A1, 'ADR · ' + lowName, 'с 03:00 ни одно закрытие M5 ' + (s === 1 ? 'ниже' : 'выше') + ' — условие ' + (s === 1 ? 'Upside' : 'Downside'), 'ok', Ad.start);
      if (odr) {
        const O1 = s === 1 ? Od.drL : Od.drH;
        line(O1, 'ODR · ' + lowName, 'с 09:30 RDR не закрывает M5 ' + (s === 1 ? 'ниже' : 'выше') + ' — условие держится', 'ok', Od.start);
        if (rdr) target(s === 1 ? Od.drH : Od.drL, 'ODR · ' + hiName, 'цель: ' + (s === 1 ? 'high' : 'low') + ' предыдущей сессии', s, Rd.start);
        else target(s === 1 ? Ad.drH : Ad.drL, 'ADR · ' + hiName, 'цель ODR: ' + (s === 1 ? 'high' : 'low') + ' предыдущей сессии', s, Od.start);
      }
      if (rdr) { const w = Rd.idrH - Rd.idrL, p = s === 1 ? Rd.idrH + w : Rd.idrL - w; target(p, (s === 1 ? '+1' : '−1') + ' SD RDR', /_exp$/.test(key) ? 'минимальная цель expansion' : 'цель после ' + (s === 1 ? 'high' : 'low') + ' предыдущей', s, Rd.formed); }
      if (/_strong$/.test(key)) {
        line(Ad.mid, 'ADR · середина IDR', 'ODR её даже не коснулся — сильная форма', 'ok', Ad.start);
        if (odr) line(Od.mid, 'ODR · середина IDR', 'RDR до 10:30 её даже не коснулся — сильная форма', 'ok', Od.start);
        for (const [x, n] of [[Ad, 'ADR'], [Od, 'ODR'], [Rd, 'RDR']]) box(x, n, s === 1 ? 'зелёная коробка' : 'красная коробка');
      }
      if (/_exp$/.test(key)) {
        box(Ad, 'ADR', 'IDR уже ODR'); box(Od, 'ODR', 'IDR шире ADR'); box(Rd, 'RDR', 'IDR шире ODR');
      }
    }
    if (key === 'rexp_table' || key === 'rexp' || key === 'none') {
      const ex = key !== 'none';
      line(Ad.idrH, 'ADR · IDR high', ex ? 'тело ADR — самое узкое' : 'тело ADR шире ODR', 'ok', Ad.start);
      line(Ad.idrL, 'ADR · IDR low', 'ширина IDR ADR — от этой линии до IDR high', 'ok', Ad.start);
      box(Ad, 'ADR', ex ? 'IDR уже ODR' : 'IDR шире ODR');
      if (odr || key === 'rexp_table') {
        line(Od.idrH, 'ODR · IDR high', ex ? 'тело ODR шире ADR — range expansion на столе' : 'тело ODR уже ADR — модели нет', 'ok', Od.start);
        line(Od.idrL, 'ODR · IDR low', 'ширина IDR ODR — от этой линии до IDR high', 'ok', Od.start);
        box(Od, 'ODR', ex ? 'IDR шире ADR' : 'IDR уже ADR');
      }
      if (Rd.drH != null && ex) {
        const wide = Rd.idrH - Rd.idrL > Od.idrH - Od.idrL;
        line(Rd.idrH, 'RDR · IDR high', wide ? 'тело RDR шире ODR — range expansion' : 'ждём: станет ли тело RDR шире ODR', wide ? 'ok' : 'wait', Rd.start);
        line(Rd.idrL, 'RDR · IDR low', 'ширина IDR RDR — от этой линии до IDR high', wide ? 'ok' : 'wait', Rd.start);
        box(Rd, 'RDR', wide ? 'IDR шире ODR' : 'IDR пока не шире ODR');
        if (key === 'rexp' && rdr) { const w = Rd.idrH - Rd.idrL; for (const d of [1, -1]) target(d === 1 ? Rd.idrH + w : Rd.idrL - w, (d === 1 ? '+1' : '−1') + ' SD RDR', 'цель Range expansion: в сторону подтверждения', d, Rd.formed); }
      }
    }
    if (key === 'trumpet') {
      // the author's routes: ODR took both ADR sides; RDR took both ODR sides; RDR traded beyond the ODR side against the
      // model alive at 09:30 (downside: above the ODR high; upside: below the ODR low)
      const inO = closed.filter(b => b.t >= Od.start && b.t < Rd.start), inR = closed.filter(b => b.t >= Rd.start);
      const oBoth = Od.idrH - Od.idrL > Ad.idrH - Ad.idrL && inO.some(b => b.h > Ad.drH) && inO.some(b => b.l < Ad.drL);
      const rHi = inR.some(b => b.h > Od.drH), rLo = inR.some(b => b.l < Od.drL);
      if (oBoth) {
        line(Ad.drH, 'ADR · DR high', 'снят ODR — одна сторона сыграна', 'ok', Ad.start);
        line(Ad.drL, 'ADR · DR low', 'снят ODR — и вторая сторона: trumpet', 'ok', Ad.start);
        box(Ad, 'ADR', 'IDR уже ODR'); box(Od, 'ODR', 'IDR шире ADR');
      } else if (rHi && rLo) {
        line(Od.drH, 'ODR · DR high', 'снят RDR — одна сторона сыграна', 'ok', Od.start);
        line(Od.drL, 'ODR · DR low', 'снят RDR — и вторая сторона: trumpet', 'ok', Od.start);
      } else {
        const hi = rHi, p = hi ? Od.drH : Od.drL;
        line(p, 'ODR · DR ' + (hi ? 'high' : 'low'), 'RDR вышел ' + (hi ? 'выше' : 'ниже') + ' при живой ' + (hi ? 'Downside' : 'Upside') + ' — trumpet по автору', 'ok', Od.start);
      }
      if (rdr) { const w = Rd.idrH - Rd.idrL; for (const d of [1, -1]) target(d === 1 ? Rd.idrH + w : Rd.idrL - w, (d === 1 ? '+1' : '−1') + ' SD RDR', 'цель 1 SD (ширина тела RDR за его край); дошли — на сегодня всё', d, Rd.formed); }
    }
    return { L, B };
  }
  function profChart(c, ctx) {
    const sel = PROF.sel;
    if (!sel || sel.inst !== A.inst || A.src !== 'live' || !ctx.live) return;
    const p0 = PROF.data && PROF.data.profiles ? PROF.data.profiles.find(q => q.instrument === sel.inst && q.key === sel.key) : null;
    const p = p0 && p0.key === 'rexp_table' && p0.status === 'active' ? Object.assign({}, p0, { status: 'forming' }) : p0;
    const { L, B } = profKeys(ctx, sel.key);
    // operator 02.12: «не таким зелёным, не таким жирным все надписи и обозначения … очень всё яркое» — the profile's
    // colour is mixed toward grey, the lines are thin without a glow, the words regular and a size smaller
    const base0 = p && p.status === 'broken' ? cfg.missC : p && p.status === 'forming' ? PROF_Y : cfg.okC, base = mixHex(base0, '#9AA3B2', 0.4);
    const colOf = s => s === 'done' ? '#8A93A3' : s === 'broken' ? mixHex(cfg.missC, '#9AA3B2', 0.4) : s === 'wait' ? '#B8BEC8' : base;
    c.save();
    // the boxes that define it: an outline over the box hour, its name and why above
    for (const b of B) {
      const x0 = V.X(b.s.start), x1 = V.X(b.s.formed), y0 = V.Y(b.s.drH), y1 = V.Y(b.s.drL);
      if (x1 < 0 || x0 > V.plot.w) continue;
      c.fillStyle = rgba(base, 0.05); c.fillRect(x0, y0, x1 - x0, y1 - y0);
      c.strokeStyle = rgba(base, 0.6); c.lineWidth = 1.2; c.setLineDash([]); c.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);
      c.font = '10.5px ' + FONT; c.textBaseline = 'top'; c.textAlign = 'left';
      const t = b.name + ' · ' + b.why, w = c.measureText(t).width + 8, tx = Math.max(2, Math.min(x0, V.plot.w - w - 2)), ty = y1 + 3;
      c.fillStyle = 'rgba(8,9,12,.8)'; c.fillRect(tx, ty, w, 14); c.fillStyle = rgba(base, 0.85); c.fillText(t, tx + 4, ty + 2);
    }
    // the lines: across the chart from their own box, each named in words at the left of the screen
    const tags = [];
    for (const l of L) {
      const y = Math.round(V.Y(l.p)) + 0.5;
      if (y < 4 || y > V.plot.h - 4) continue;
      const col = colOf(l.state), x0 = Math.max(0, l.from != null ? V.X(l.from) : 0);
      c.strokeStyle = rgba(col, 0.75); c.lineWidth = 1.2; c.setLineDash(l.state === 'wait' ? [6, 4] : []); c.beginPath(); c.moveTo(x0, y); c.lineTo(V.plot.w, y); c.stroke(); c.setLineDash([]);
      tags.push({ y, col, t1: l.name, t2: l.why + (l.state === 'done' ? ' · уже достигнута' : ''), x0 });
    }
    tags.sort((a, b) => a.y - b.y);
    const placed = [];
    c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const q of tags) {
      let ty = q.y - 9;
      while (placed.some(z => Math.abs(z - ty) < 15)) ty += 15;
      placed.push(ty);
      c.font = '600 11px ' + FONT; const w1 = c.measureText(q.t1).width;
      c.font = '11px ' + FONT; const w2 = c.measureText(' — ' + q.t2).width;
      const tx = Math.max(8, Math.min(q.x0 + 8, V.plot.w * 0.55)), w = w1 + w2 + 12;
      c.fillStyle = 'rgba(8,9,12,.82)'; c.fillRect(tx - 4, ty - 7, w, 14);
      c.fillStyle = q.col; c.font = '600 11px ' + FONT; c.fillText(q.t1, tx + 2, ty);
      c.fillStyle = '#A9B0BB'; c.font = '11px ' + FONT; c.fillText(' — ' + q.t2, tx + 2 + w1, ty);
    }
    // the clock the profile formed: a quiet vertical line with its name at the top
    const m = p ? profMin(p.at) : null;
    if (m != null) {
      const x = Math.round(V.X(m)) + 0.5;
      if (x > 0 && x < V.plot.w) {
        c.strokeStyle = rgba(base, 0.45); c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x, 18); c.lineTo(x, V.plot.h); c.stroke(); c.setLineDash([]);
        const t = (p.name.split(' · ')[0]) + (p.status === 'broken' ? ' · сломан ' : p.status === 'forming' ? ' · ожидается, ' : ' · сформировался ') + p.at;
        c.font = '11px ' + FONT; const w = c.measureText(t).width + 10, tx = Math.min(x + 4, V.plot.w - w - 4);
        c.fillStyle = 'rgba(8,9,12,.85)'; c.fillRect(tx, 5, w, 15); c.fillStyle = base; c.textBaseline = 'middle'; c.fillText(t, tx + 5, 13);
      }
    }
    c.restore();
  }
