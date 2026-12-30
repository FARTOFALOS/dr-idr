  // ---------- an open page takes a new build by itself (operator 30.12) ----------
  // He heard «W 2 active» and still saw W1's clusters until the M5 closed: his tab, opened on 28.12, was running the build
  // from before both fixes of 29 and 30.12, and nothing told it so. build.py writes the build's id to build.txt; the page
  // looks at it every 20 s. A new id seen twice in a row (a pull writes the files one after another) and quiet hands (no
  // drag, drawing, typing, open menu, no mouse or key for 4 s) = the page opens itself again exactly as it stood: the
  // instrument, session, zoom, pressed window, area, layers, replay. While it cannot (history, replay, a single page in full screen,
  // busy hands for 20 s), a button in the bar asks for it. One try per build, so a mismatch never loops. In the split
  // screen every window reloads alone; the frame page around them keeps its build (and the full screen) until F5.
  const FR = { key: 'drlab.d235.fresh.' + WIN, seen: null, want: null, since: 0, input: 0, note: false };
  const frGet = k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const FR_SKIP = ['hover', 'drag', 'mx', 'my', 'tool', 'menu', 'navHover', 'detOver'];
  for (const k of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(k, () => { FR.input = Date.now(); }, { capture: true, passive: true });
  function frBusy() {
    const a = document.activeElement, open = id => { const e = dom(id); return !!e && !e.hidden; };
    return !!(st.drag || st.tool || annotation235.drag || annotation235.edit || annotation235.dialog || annotation235.tool !== 'select' ||
      (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox') || ['menu', 'cfgp', 'dayp', 'winmenu', 'alplus-menu', 'draw235-menu'].some(open) || Date.now() - FR.input < 4000);
  }
  function frReload() {
    const s = {};
    for (const k of Object.keys(st)) if (!FR_SKIP.includes(k)) s[k] = st[k];
    try {
      sessionStorage.setItem(FR.key, JSON.stringify({ at: Date.now(), inst: A.inst, src: A.src, date: A.date, st: s, pin: TP.pin, ant: ANT.on, sound: !!AC }));
      sessionStorage.setItem(FR.key + '.tried', FR.want);
    } catch (e) { return; }                                          // nowhere to keep the view: only his own F5
    location.reload();
  }
  async function frCheck() {
    let id = null;
    try { const r = await fetch('build.txt', { cache: 'no-store', signal: AbortSignal.timeout(8000) }); if (r.ok) id = (await r.text()).trim(); } catch (e) { return; }
    if (!/^[0-9a-f]{12}$/.test(id || '')) return;
    if (id === BUILD235) { FR.seen = FR.want = null; }
    else if (id === FR.seen) { if (FR.want !== id) { FR.want = id; FR.since = Date.now(); } }
    else { FR.seen = id; FR.want = null; }
  }
  function frStep() {
    const single = !WIN && !!document.fullscreenElement, tried = FR.want && frGet(FR.key + '.tried') === FR.want;
    if (FR.want && !tried && A.src === 'live' && st.rp == null && !single && !A.busy && A.day && !frBusy()) return frReload();
    const note = !!FR.want && (tried || Date.now() - FR.since > 20000);
    if (note !== FR.note) { FR.note = note; toolbar(cur()); }
  }
  const frBar = () => FR.note ? '<button type="button" id="fresh235" title="Экран обновлён: эта страница открыта на прежней версии. Нажать — откроется новая, вид останется как есть">Новая версия ↻</button>' : '';
  // the state kept by frReload: the choice at the start (frBoot), the view once the day is loaded, for loading fits it anew (frRestore)
  let FR_BACK = null;
  function frBoot() {
    try { FR_BACK = JSON.parse(sessionStorage.getItem(FR.key)); sessionStorage.removeItem(FR.key); } catch (e) { FR_BACK = null; }
    if (!FR_BACK || !(Date.now() - FR_BACK.at < 60000) || !INSTS.includes(FR_BACK.inst) || FR_BACK.src !== (A.src === 'hist' ? 'hist' : 'live') || !SESS[FR_BACK.st && FR_BACK.st.session]) { FR_BACK = null; return; }
    A.inst = FR_BACK.inst; st.session = FR_BACK.st.session; st.userSession = FR_BACK.st.userSession; TP.pin = FR_BACK.pin; ANT.on = FR_BACK.ant;
    if (A.src === 'hist') st.rpWanted = FR_BACK.st.rp;
    if (FR_BACK.sound) audioOn();                                    // the chime of the alerts was allowed by his click before
  }
  function frRestore() {
    if (!FR_BACK || !A.day || A.day.status !== 'ok') return;
    const s = FR_BACK.st; FR_BACK = null;
    // the session is his only when he chose it: otherwise the day's own (sessionNow) stands, and its view with it
    if (s.session !== st.session) { st.L = Object.assign(st.L, s.L); return; }
    Object.assign(st, s, { L: Object.assign({}, st.L, s.L) });
  }
  function frStart() {
    root.addEventListener('click', e => { if (e.target.id === 'fresh235') { FR.want = FR.want || 'F5'; frReload(); } });
    setInterval(frCheck, 20000); setInterval(frStep, 1000); setTimeout(frCheck, 3000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') frCheck(); });
  }
