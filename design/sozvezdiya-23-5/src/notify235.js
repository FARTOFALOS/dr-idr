  // ---------- notifications (operator 03.12) ----------
  // «вместо них … notification … полностью история голосовых о 3 инструментах … продублировано в тексте … когда я нажимаю
  // на этот notification, чтобы мне засвечивалось на графике … потом приглушены». The day's voice journal
  // (lab/dr_voice.py::journal, GET /api/voice/events) as a feed in «Сводка», newest first, all three instruments; a
  // click shows the event on the chart (its instrument and session, the level's price, the time) and mutes it as seen
  // (kept in this browser, shared by the windows). A second click on it, or Esc, takes the highlight off.
  const NT_KEY = 'drlab.d235.ntseen';
  // operator 07.12 (night): «уведомления последних только 3 … когда я … кликаю, тогда уже открываются все остальные» —
  // the three newest; a click on the title or on «ещё N ▾» opens the rest, «свернуть ▴» folds them again
  const NT_TOP = 3;
  const NT = { day: null, list: [], sig: '', open: false };
  let NT_SEEN = {};
  try { NT_SEEN = JSON.parse(localStorage.getItem(NT_KEY) || '{}') || {}; } catch (e) { NT_SEEN = {}; }
  addEventListener('storage', e => { if (e.key === NT_KEY) { try { NT_SEEN = JSON.parse(e.newValue || '{}') || {}; } catch (x) { NT_SEEN = {}; } redraw(true); } });
  function ntSave() {
    // only the marks of the day on screen are kept. An id does not always carry its day: a 1HH event (lab/hh1.py) has the
    // unix time of its minute instead, so its mark was dropped the moment it was made. The day's own list decides; the date
    // in an id still covers an event another window already has and this one has not polled yet
    if (NT.day) { const ids = new Set(NT.list.map(q => q.id)); for (const k of Object.keys(NT_SEEN)) if (!ids.has(k) && !k.includes(NT.day)) delete NT_SEEN[k]; }
    try { localStorage.setItem(NT_KEY, JSON.stringify(NT_SEEN)); } catch (e) { /* not kept */ }
  }
  async function ntPoll() {
    try {
      const r = await (await fetch('/api/voice/events', { cache: 'no-store' })).json();
      // operator 03.12: «не надо тут профиль дня дублировать … описывается ниже» (the box «Профиль дня»)
      const L = (Array.isArray(r.events) ? r.events : []).filter(q => q.kind !== 'profile');
      const sig = r.day + '|' + L.map(q => q.id + (q.said ? '1' : '0')).join(',');
      if (sig !== NT.sig) { NT.sig = sig; NT.day = r.day; NT.list = L; redraw(true); }
    } catch (e) { /* the feed waits for the next poll */ }
  }
  ntPoll();
  setInterval(() => { if (document.visibilityState === 'visible') ntPoll(); }, 15000);
  const ntNum = v => String(v).replace('.', ',');
  const ntDir = q => q.side === 1 ? 'вверх' : q.side === -1 ? 'вниз' : '';
  function ntText(q) {
    switch (q.kind) {
      case 'activation': return 'активация DR · ' + (q.side === 1 ? 'лонг' : q.side === -1 ? 'шорт' : '');
      case 'pre': return 'за DR ' + ntDir(q) + ' · ждём закрытия M5';
      case 'broken': return 'DR сломан';
      case 'prebreak': return 'за другим краем DR · слом не подтверждён';
      case 'sd': return ntNum(q.sd) + ' SD ' + ntDir(q);
      case 'tp': return 'уровень ' + q.q + ' %';
      case 'profile': return 'профиль дня · ' + String(q.name || q.profile || '').split(' · ')[0];
    }
    return String(q.text || q.kind || '');                         // the voice additions of 04.12 carry their line
  }
  function ntPanel() {
    const L = NT.list.slice().reverse(), unseen = L.filter(q => !NT_SEEN[q.id]).length;
    const more = L.length > NT_TOP, shown = more && !NT.open ? L.slice(0, NT_TOP) : L;
    const head = '<div class="p21-h second"><span' + (more ? ' class="nt-tg" data-nttoggle="1"' : '') + ' title="Всё, что голос говорил сегодня по YM, ES и NQ, по времени, новые сверху. Нажмите на уведомление — покажет на графике и станет приглушённым.' + (more ? ' Нажмите на заголовок — ' + (NT.open ? 'свернуть до трёх последних' : 'показать все') + '.' : '') + '">Уведомления · YM · ES · NQ</span><span>' +
      (unseen ? '<button class="nt-all" data-ntall="1" title="Отметить все просмотренными">новых ' + unseen + '</button>' : L.length ? 'все просмотрены' : '') + '</span></div>';
    if (!L.length) return head + '<div class="p21-note">Сегодня голосом ещё ничего не сказано</div>';
    return head + '<div class="nt-list">' + shown.map(q => '<div class="nt' + (NT_SEEN[q.id] ? ' seen' : '') + (st.nt && st.nt.id === q.id ? ' on' : '') + '" data-nt="' + esc(q.id) + '"' +
      (q.said ? '' : ' title="без голоса: случилось, пока сервер перезапускался"') + '><span class="tm">' + clk(q.minute) + '</span><b>' + esc(q.instrument) + '</b><span class="ss">' + esc(q.session || '') +
      '</span><span class="tx">' + esc(ntText(q)) + '</span><span class="pr">' + (q.price != null ? px(q.price) : '') + '</span></div>').join('') +
      (more ? '<div class="nt-more" data-nttoggle="1">' + (NT.open ? 'свернуть ▴' : 'ещё ' + (L.length - NT_TOP) + ' ▾') + '</div>' : '') + '</div>';
  }
  function ntShow(q) {
    // three windows: the window of that instrument shows it (the top page passes it on)
    // operator 07.12: and the windows of the other 23.5 tabs (two monitors) through the shared channel (app.js XBC)
    if (CMP() && q.instrument !== A.inst) { if (typeof XBC !== 'undefined' && XBC) XBC.postMessage({ drlab235: 'nt', q }); else winTell({ drlab235: 'nt', q }); return; }
    st.nt = q;
    if (q.instrument !== A.inst) { const b = document.querySelector('#inst button[data-i="' + q.instrument + '"]'); if (b) b.click(); }
    if (q.session && q.session !== st.session && ['ADR', 'ODR', 'RDR'].includes(q.session)) { st.userSession = true; selSession(q.session); }
    redraw(true);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('#panel [data-ntall]')) { for (const q of NT.list) NT_SEEN[q.id] = 1; ntSave(); redraw(true); return; }
    if (e.target.closest('#panel [data-nttoggle]')) { NT.open = !NT.open; redraw(true); return; }
    const r = e.target.closest('#panel [data-nt]'); if (!r) return;
    const q = NT.list.find(x => x.id === r.dataset.nt); if (!q) return;
    NT_SEEN[q.id] = 1; ntSave();
    if (st.nt && st.nt.id === q.id) { st.nt = null; redraw(true); return; }
    ntShow(q);
  });
  // on the chart (operator 03.12, later: «не так тупо жёлтым … нежным цветом … подсвечивай ту линию … я должен всегда
  // видеть свечи и их тени»): a soft glow along the event's own line (the STD step, the DR edge, the 70 / 50 level) and
  // a faint band over its M5, both drawn under the candles; no words over the chart
  function ntDraw(c) {
    const q = st.nt;
    if (!q || q.instrument !== A.inst || A.src !== 'live') return;
    const glow = '#A9C1FF', t0 = Math.floor(q.minute / 5) * 5, x0 = V.X(t0), x1 = V.X(t0 + 5);
    c.save();
    if (x1 >= 0 && x0 <= V.plot.w) { c.fillStyle = rgba(glow, 0.07); c.fillRect(Math.max(0, x0), 0, Math.min(V.plot.w, x1) - Math.max(0, x0), V.plot.h); }
    if (q.price != null) {
      const y = pxY(V.Y(q.price));
      if (y >= -6 && y <= V.plot.h + 6) {
        c.fillStyle = rgba(glow, 0.10); c.fillRect(0, y - 6, V.plot.w, 12);
        c.fillStyle = rgba(glow, 0.16); c.fillRect(0, y - 2.5, V.plot.w, 5);
        if (x1 >= 0 && x0 <= V.plot.w) { c.fillStyle = rgba(glow, 0.55); c.beginPath(); c.arc((x0 + x1) / 2, y, 3, 0, 2 * Math.PI); c.fill(); }
      }
    }
    c.restore();
  }
