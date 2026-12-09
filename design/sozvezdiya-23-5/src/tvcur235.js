  // ---------- «Крестик из TV» (operator 09.12) ----------
  // «когда я вожу мышкой по TradingView … то же самое у меня вводится курсором на 23.5 … ни в коем случае не изменил то,
  // что у нас сейчас хорошо продумана синхронизация курсора между всеми инструментами». TradingView's crosshair comes from
  // tv-palette/tools/cursor-bridge.mjs (reads TradingView over CDP 9222, writes nothing there) as a stream on
  // 127.0.0.1:8747. It enters the existing sync as if the mouse moved in a 23.5 window: the window whose instrument is the
  // one under TradingView's mouse turns {time, price} into the same {t, z, k} its own mouse would send (xhairTell) and
  // hands it to xRecv and the BroadcastChannel; the other windows get it from there exactly as today. A symbol that is
  // none of NQ / ES / YM (QQQ …) gives the time only, in every window. The own mouse over 23.5 always wins. Off: the
  // button «TV ⌖» (kept in this browser, every window), and nothing changes.
  const TVC_KEY = 'drlab.d235.tvcursor', TVC_URL = 'http://127.0.0.1:8747/stream';
  let TVC_ON = true, TVC_ES = null, TVC_DBG = null;
  const TVC_LAG = [];   // the last delays TradingView event → this window (ms), for the check
  try { TVC_ON = localStorage.getItem(TVC_KEY) !== '0'; } catch (e) { TVC_ON = true; }
  addEventListener('storage', e => { if (e.key === TVC_KEY) { TVC_ON = e.newValue !== '0'; tvcConnect(); tvcButton(); } });
  // TradingView's time (unix s) as minutes of the shown day, 00:00 New York of that day = 0 (the time axis of 23.5)
  const TVC_FMT = (() => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); } catch (e) { return null; } })();
  function tvcMinute(unix) {
    const day = A.day && A.day.date;
    if (!TVC_FMT || !day) return null;
    const q = {}; for (const p of TVC_FMT.formatToParts(new Date(unix * 1000))) q[p.type] = p.value;
    const dd = Math.round((Date.parse(q.year + '-' + q.month + '-' + q.day + 'T00:00Z') - Date.parse(day + 'T00:00Z')) / 86400000);
    return dd * 1440 + (+q.hour) * 60 + (+q.minute);
  }
  function tvcRecv(e) {
    let m; try { m = JSON.parse(e.data); } catch (x) { return; }
    TVC_DBG = m;
    if (!TVC_ON || !m || !V || !V.plot) return;
    if (cv.matches(':hover') || st.drag) return;                        // the own mouse over 23.5 wins
    if (m.ts) { TVC_LAG.push(Date.now() - m.ts); if (TVC_LAG.length > 200) TVC_LAG.shift(); }
    if (m.leave) { xRecv({ drlab235: 'xhair', t: null, z: null }); return; }   // every window hears the stream
    const t0 = tvcMinute(m.time);
    if (t0 == null) return;
    const t = snapT(t0);
    if (!m.inst) { xRecv({ drlab235: 'xhair', t, z: null }); return; }  // QQQ …: the time only, in every window
    if (m.inst !== A.inst) { tvcForeign(m, t); return; }                // the window of that instrument tells the others
    const x = { drlab235: 'xhair', win: WIN, t, z: null, tv: 1, inst: A.inst };
    let k = sdKeyAt(t), s = sdSess(V.ctx, k);
    if (!s) { s = idrZ(V.ctx && V.ctx.s); k = s ? V.ctx.s.k : null; }
    if (s && Number.isFinite(m.price)) { x.z = (m.price - s.idrL) / (s.idrH - s.idrL); x.k = k; }
    xRecv(x);
    if (XBC) XBC.postMessage(x); else winTell(x);
  }
  // operator 09.12 (14:34): «я вожу в TradingView на NQ, а у меня в 23.5 открытый YM и ES … пускай она будет тоже».
  // No 23.5 window of TradingView's instrument has spoken (tv:1 on the channel) in the last 2 s: this window turns the
  // event into {t, z, k} itself, by the same rule as the window of that instrument would (z in the IDR units of the
  // session whose time it is, sdKeyAt; PREV = yesterday's RDR), with that instrument's IDR from its day
  // (GET /api/d24/day, the same feed the page reads, kept 60 s). Every window does it alike, so nothing is broadcast.
  const TVC_SEEN = {}, TVC_DAY = {};
  try { const bc = new BroadcastChannel('drlab235'); bc.onmessage = e => { const q = e.data; if (q && q.drlab235 === 'xhair' && q.tv && q.inst) TVC_SEEN[q.inst] = Date.now(); }; } catch (e) { /* no channel */ }
  function tvcDay(inst) {
    const key = inst + '|' + (A.src === 'hist' ? A.date : 'live'), d = TVC_DAY[key];
    if (d && (d.busy || Date.now() - d.at < 60000)) return d.x;
    TVC_DAY[key] = { at: Date.now(), busy: true, x: d && d.x };
    fetch('/api/d24/day?instrument=' + inst + (A.src === 'hist' ? '&date=' + A.date : ''), { cache: 'no-store' })
      .then(r => r.json()).then(x => { TVC_DAY[key] = { at: Date.now(), busy: false, x: x && x.status === 'ok' ? x : null }; })
      .catch(() => { TVC_DAY[key] = { at: Date.now(), busy: false, x: d && d.x }; });
    return d && d.x;
  }
  function tvcForeignSess(x, k) {
    if (k === 'PREV') return idrZ(x.prev);
    const S = SESS[k], win = (x.bars || []).filter(b => b[0] >= S.start && b[0] < S.formed);
    if (!win.length) return null;
    return idrZ({ idrH: Math.max(...win.map(b => Math.max(b[1], b[4]))), idrL: Math.min(...win.map(b => Math.min(b[1], b[4]))) });
  }
  function tvcForeign(m, t) {
    if (TVC_SEEN[m.inst] && Date.now() - TVC_SEEN[m.inst] < 2000) return;   // a window of that instrument is open
    const x = tvcDay(m.inst), q = { drlab235: 'xhair', t, z: null };
    if (x && x.date === (A.day && A.day.date) && Number.isFinite(m.price)) {
      let k = sdKeyAt(t), s = tvcForeignSess(x, k);
      if (!s) for (const kk of ORDER.slice().reverse()) if (kk !== k && SESS[kk].start <= t && (s = tvcForeignSess(x, kk))) { k = kk; break; }
      if (s) { q.z = (m.price - s.idrL) / (s.idrH - s.idrL); q.k = k; }
    }
    xRecv(q);
  }
  function tvcConnect() {
    if (TVC_ON && !TVC_ES) { try { TVC_ES = new EventSource(TVC_URL); TVC_ES.onmessage = tvcRecv; } catch (e) { TVC_ES = null; } }
    else if (!TVC_ON && TVC_ES) { TVC_ES.close(); TVC_ES = null; xRecv({ drlab235: 'xhair', t: null, z: null }); }
  }
  function tvcButton() {
    const b = dom('tvcb');
    if (!b) return;
    b.classList.toggle('on', TVC_ON); b.setAttribute('aria-pressed', TVC_ON ? 'true' : 'false');
  }
  setTimeout(() => {
    const b = dom('tvcb');
    if (b) b.addEventListener('click', () => {
      TVC_ON = !TVC_ON;
      try { localStorage.setItem(TVC_KEY, TVC_ON ? '1' : '0'); } catch (x) { /* not kept */ }
      tvcConnect(); tvcButton();
    });
    tvcButton(); tvcConnect();
    window.__tvcLag = () => TVC_LAG.slice();
    window.__tvcState = () => ({ on: TVC_ON, inst: A.inst, day: A.day && A.day.date, last: TVC_DBG, XT, XZ, XK });
  }, 0);
