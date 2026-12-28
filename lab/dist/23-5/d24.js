// Built from design/sozvezdiya-23-5/src (app.js + panel.js) by its build.py: edit there.
// DR Lab 23.5 (operator 2026-10-26): the main map is the final R / X of every session, the zones of screen 24; the
// decisions of 08.10 are on; local pullbacks are the overlay «Съёмы лоу» (sweeps235.js). Screen 24 keeps its own source.
// Meaning, decisions and checks: docs/DR-LAB-23-5-SWEEPS.md (the time x SD variant of 23.10: docs/DR-LAB-23-5-TIME-SD.md).
// ================= DR Lab · design 24 «Границы хода» =================
// Design 22's working screen (candles of the day, the three sessions' DR / IDR, replay, the right panel, hover / pin,
// layers, settings) with its statistical layer replaced by the semantic specification DR-LAB-SEM-1.0
// (meaning/lens/2026-10-01-specifikaciya-v1.md). Every number of this screen belongs to one of these objects:
// - the family F, fixed at today's confirmation (after today's DR break: the break family F_break, the original kept
//   behind an explicit switch); one N per family, every share is of N, unknown mass kept apart;
// - «Границы хода» (main mode): R = the deepest point against the confirmation and X = the farthest point along it,
//   each session from its own confirmation to the end of its block, one point per session; R and X are on screen
//   together (operator 2026-10-01, variant «Окна времени»): their zones drawn as constellations («дымка и нити»), the
//   price histograms of both right of the price scale (two columns, each its own 100 %), the time band under the chart
//   (X up, R down, one scale, every zone a hill of its own sessions' times); hovering a zone or a price band links its
//   densest spot to its peak 15 minutes; what is under the cursor is read in the inspector at the bottom right; the six
//   windows of the family slide up from the bottom edge;
// - «Путь семьи»: where the family's M5 closed on each common clock M5 (each column is its own 100 %);
// - an area is only what the operator selects (a price band, or a band x time window); no automatic clusters, places
//   or targets; «на уровне или дальше» lives in a level's details, «заходили в полосу» in an area's details;
// - DR outcome of the family: held / broken / unknown / no period, 100 % of N.
// Data: lab/scene24.py (/api/d24/*), computed in integer ticks; the page recomputes the distributions from the members
// and checks them against the server's counts. A trading date of 2006-2025 opens as if it were today («История»): its
// families use only earlier sessions and the day is walked by replay (prefix honesty: bars after the slice are shown,
// never used).
(function () {
  'use strict';
  // operator 02.12.2026: «на одном экране видеть 3 инструмента … весь функционал пускай такой же», as his TradingView
  // layout «2 horizontal». One, two or three windows side by side; each window is this very page in a frame with
  // #win=i&n=N&inst=X, so every window is the whole 23.5 with its own instrument. The top page keeps the layout in this
  // browser (LAYOUT_KEY: how many windows, the instrument of each) and holds only the frames.
  // operator 02.12 (evening): YM at the left, ES in the middle, NQ at the right
  const LAYOUT_KEY = 'drlab.d235.layout', INSTS = ['YM', 'ES', 'NQ'];
  const HQ = new URLSearchParams(location.hash.slice(1));
  const WIN = window.top !== window && +HQ.get('win') >= 1 ? +HQ.get('win') : 0, WN = WIN ? Math.max(WIN, +HQ.get('n') || 1) : 1;
  const layoutGet = () => {
    let L = null;
    try { L = JSON.parse(localStorage.getItem(LAYOUT_KEY)); } catch (e) { /* optional */ }
    L = L && typeof L === 'object' ? L : {};
    const insts = (Array.isArray(L.insts) ? L.insts : []).filter(i => INSTS.includes(i)).slice(0, 3);
    for (const i of INSTS) if (insts.length < 3 && !insts.includes(i)) insts.push(i);
    // a layout kept before the new order (v < 2) is turned once into YM · ES · NQ
    if ((L.v || 0) < 2) { insts.splice(0, 3, ...INSTS); }
    // operator 03.12: the windows always open as YM · ES · NQ (left to right), whatever was chosen in a window or on the
    // single screen before — never two windows of one instrument
    insts.splice(0, 3, ...INSTS);
    return { n: [1, 2, 3].includes(L.n) ? L.n : 1, insts, v: 2 };
  };
  const layoutSet = L => { try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(L)); } catch (e) { /* optional */ } };
  if (WIN) document.documentElement.classList.add('win235');
  // full screen for the windows (operator 02.12: «чтобы не было видно закладок, адресной строки»): the whole browser
  // page goes full screen; Esc (the browser's own) or ▥ → «Выйти из полного экрана» brings the tabs back. A choice made
  // on the single screen reopens the page, which the browser never lets stay full screen: the first click in a window
  // then turns it on (FS_AUTO, this tab only)
  const FS_AUTO = 'drlab.d235.fsauto';
  const fsDoc = () => { try { return window.top.document; } catch (e) { return document; } };
  const fsOn = () => !!fsDoc().fullscreenElement;
  const fsSet = on => {
    const d = fsDoc();
    try {
      if (on && !d.fullscreenElement) return d.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      if (!on && d.fullscreenElement) return d.exitFullscreen().catch(() => {});
    } catch (e) { /* not allowed here */ }
    return Promise.resolve();
  };
  const fsAuto = v => { try { if (v == null) return sessionStorage.getItem(FS_AUTO) === '1'; if (v) sessionStorage.setItem(FS_AUTO, '1'); else sessionStorage.removeItem(FS_AUTO); } catch (e) { /* optional */ } return false; };
  if (WIN) {
    const go = () => { if (fsAuto()) { fsAuto(false); fsSet(true); } };
    addEventListener('pointerdown', go, true); addEventListener('keydown', e => { if (e.key !== 'Escape') go(); }, true);
  }
  if (!WIN && window.top === window && layoutGet().n > 1) {
    const L = layoutGet();
    document.title = 'DR Lab · 23.5 · ' + L.insts.slice(0, L.n).join(' · ');
    for (const el of [...document.body.children]) if (el.tagName !== 'SCRIPT') el.remove();
    const box = document.createElement('div');
    box.id = 'wins235';
    // the frames are rebuilt in place when the number of windows changes, so the full screen stays on
    // one window on the whole page (operator 02.12: «нажимаю — раскрывается чисто один, ещё раз — снова 3»): the others
    // are only hidden, they keep running and come back as they were
    const focus = w => {
      w = w || 0; if (w) box.dataset.focus = w; else delete box.dataset.focus;
      // operator 03.12: back to all windows, each window shows its own instrument again — YM · ES · NQ left to right —
      // whatever was chosen while one window was open on the whole page (never two windows of one instrument)
      const order = layoutGet().insts;
      [...box.children].forEach((f, i) => { f.hidden = !!w && i + 1 !== w; try { f.contentWindow.postMessage({ drlab235: 'focus', win: w }, location.origin); if (!w) f.contentWindow.postMessage({ drlab235: 'setinst', inst: order[i] }, location.origin); } catch (x) { /* loading */ } });
    };
    function onLoad() { try { this.contentWindow.postMessage({ drlab235: 'focus', win: +box.dataset.focus || 0 }, location.origin); } catch (x) { /* optional */ } }
    const frames = L => {
      delete box.dataset.focus;
      box.textContent = '';
      for (let i = 0; i < L.n; i++) {
        const f = document.createElement('iframe');
        f.src = location.pathname + '#win=' + (i + 1) + '&n=' + L.n + '&inst=' + L.insts[i];
        f.title = 'Окно ' + (i + 1) + ' · ' + L.insts[i];
        box.appendChild(f);
        f.addEventListener('load', onLoad);
      }
      document.title = 'DR Lab · 23.5 · ' + L.insts.slice(0, L.n).join(' · ');
    };
    frames(L);
    document.body.appendChild(box);
    // operator 07.12: «при загрузке компьютера 23.5 не прогрузился … пустые окна, пришлось перезагрузить страницу». The
    // browser restored the tab at 11:39:16, the server came up at 11:40:20: each window got «connection refused» and stayed
    // an error page. A window that has not come up (no page of 23.5 inside) is opened again every 10 s until it does.
    const alive = f => { try { return !!(f.contentWindow && f.contentWindow.__d24); } catch (x) { return false; } };
    setInterval(() => {
      for (const f of [...box.children]) {
        if (alive(f)) continue;
        const t = +(f.dataset.tried || 0);
        if (!t) { f.dataset.tried = Date.now(); continue; }        // give a window 10 s to load before asking again
        if (Date.now() - t < 10000) continue;
        // a window on the browser's error page does not take a new address reliably: a new frame takes its place
        const h = f.src.indexOf('#'), g = document.createElement('iframe');
        g.src = location.pathname + '?r=' + Date.now() + (h >= 0 ? f.src.slice(h) : '');
        g.title = f.title; g.hidden = f.hidden; g.dataset.tried = Date.now();
        g.addEventListener('load', onLoad);
        box.replaceChild(g, f);
      }
    }, 5000);
    // a window says when its instrument changed (kept for the next opening) and when the number of windows is chosen
    addEventListener('message', e => {
      const m = e.data;
      if (e.origin !== location.origin || !m || typeof m.drlab235 !== 'string') return;
      const L2 = layoutGet();
      if (m.drlab235 === 'inst' && INSTS.includes(m.inst) && m.win >= 1 && m.win <= 3) { L2.insts[m.win - 1] = m.inst; layoutSet(L2); document.title = 'DR Lab · 23.5 · ' + L2.insts.slice(0, L2.n).join(' · '); }
      // operator 07.12: the cursor's time in one window is shown in the others (a vertical dashed line and the time tag)
      if (m.drlab235 === 'xhair') [...box.children].forEach((f, i) => { if (i + 1 !== m.win) try { f.contentWindow.postMessage({ drlab235: 'xhair', t: m.t, z: m.z, k: m.k }, location.origin); } catch (x) { /* loading */ } });
      if (m.drlab235 === 'nt' && m.q) [...box.children].forEach(f => { try { f.contentWindow.postMessage({ drlab235: 'nt', q: m.q }, location.origin); } catch (x) { /* loading */ } });
      if (m.drlab235 === 'focus' && m.win >= 1 && m.win <= 3) focus(+box.dataset.focus === m.win ? 0 : m.win);
      if (m.drlab235 === 'layout' && [1, 2, 3].includes(m.n)) {
        L2.n = m.n; layoutSet(L2);
        if (m.n > 1) { frames(L2); return; }
        try { history.replaceState(null, '', location.pathname + (m.n === 1 && INSTS.includes(m.inst) ? '#inst=' + m.inst : '')); } catch (x) { /* optional */ }
        location.reload();
      }
    });
    return;
  }
  // compact (narrow scale, smaller names, half the field after the live candle) only while two or three charts stand
  // side by side; one chart — the single screen or a window opened on the whole page (⤢) — is drawn full size
  // (operator 02.12: «когда один график — ярлыки как раньше, больше; когда 3 или 2 — меньше, и зазор в 2 раза меньше»)
  let WFOCUS = false;
  const CMP = () => !!WIN && WN > 1 && !WFOCUS;
  // Operator 03.12: in 2–3 windows the level lines (DR / IDR, SD grids, 0,5, ±10, opens, higher-timeframe levels)
  // «чересчур жирные, чересчур яркие … свечей практически не видно». Side by side every level line is thinner and quieter;
  // one chart (single screen or ⤢) keeps its weights. A lit (hovered) line keeps full strength.
  const LW = w => CMP() ? Math.max(0.75, w * 0.6) : w, LA = a => CMP() ? a * 0.55 : a;
  const winHash = () => WIN ? '&win=' + WIN + '&n=' + WN : '';
  const winTell = m => { try { window.top.postMessage(m, location.origin); } catch (e) { /* the top page is gone */ } };
  // the top page says whether this window is the one opened on the whole page: ⤢ lights up and turns into ⤡
  // ⛶ lights up while the browser page is full screen, in every window (the top page's state)
  const fsMark = () => { const b = document.getElementById('fsq'); if (!b) return; const on = fsOn(); b.classList.toggle('on', on); b.title = on ? 'Выйти из полного экрана (или Esc)' : 'Во весь экран браузера (ещё раз или Esc — выйти)'; };
  try { fsDoc().addEventListener('fullscreenchange', fsMark); } catch (e) { /* optional */ }
  if (WIN) addEventListener('message', e => {
    const m = e.data;
    // the top page puts this window back on its own instrument (back to all windows): as a click on that instrument
    if (e.origin === location.origin && m && m.drlab235 === 'setinst' && INSTS.includes(m.inst)) {
      if (m.inst !== A.inst) { const ib = document.querySelector('#inst button[data-i="' + m.inst + '"]'); if (ib) ib.click(); }
      return;
    }
    // a notification clicked in another window (notify235.js): the window of its instrument shows it
    if (e.origin === location.origin && m && m.drlab235 === 'nt' && m.q && m.q.instrument === A.inst) { ntShow(m.q); return; }
    if (e.origin === location.origin && m && m.drlab235 === 'xhair') { xRecv(m); return; }
    if (e.origin !== location.origin || !m || m.drlab235 !== 'focus') return;
    const b = document.getElementById('focb'); if (!b) return;
    const on = m.win === WIN; if (on !== WFOCUS) { WFOCUS = on; setTimeout(() => dispatchEvent(new Event('resize')), 0); }
    b.classList.toggle('on', on); b.textContent = on ? '⤡' : '⤢';
    b.title = on ? 'Снова все окна' : 'Это окно на всю страницу (ещё раз — снова все окна)';
  });
  const LBLC1 = { on: false };     // DR-LAB-TP-2.0: labels of the C1 twin forms while the screen family is a TP set (lbl)
  // One-time migration from the old worktree view on its original port. Never writes screen 24's keys.
  if(location.port==='8735')try{for(const key of Object.keys(localStorage))if(key.startsWith('drlab.d24.')){const to=key.replace('drlab.d24.','drlab.d235.');if(localStorage.getItem(to)==null)localStorage.setItem(to,localStorage.getItem(key));}}catch(e){/* optional local preferences */}

  let NOW = 788;                   // the live minute (day minutes, ET); a history day: 17:00, the whole day closed
  const SESS = {
    ADR: { k: 'ADR', start: -270, formed: -210, end: 120 },
    ODR: { k: 'ODR', start: 180, formed: 240, end: 510 },
    RDR: { k: 'RDR', start: 570, formed: 630, end: 960 }
  };
  const ORDER = ['ADR', 'ODR', 'RDR'];
  let PREV = null;
  const A = { inst: 'NQ', src: 'live', date: null, day: null, D: null, fams: new Map(), pending: new Set(), now: new Map(), nowPending: new Set(), auto: true, timer: 0, busy: false, error: null, dates: null, jump: false };
  const C = {
    bg: '#08090C', grid: '#1C2027', text: '#D1D4DC', text2: '#A3A8B3', text3: '#6F7582', axis: '#0B0C10',
    up: '#089981', dn: '#F23645', dr: '#EEF1F5', idr: '#AEBACB', mid: '#8B95A5', open: '#6B7380', std: '#5F6877', stdOn: '#A7B2C3',
    ADR: '#8E7CF0', ODR: '#E27AB8', PREV: '#8FA0B8', vib: '#F29A38', replay: '#F7C948', hist: '#8FB4FF', brk: '#F23645'
  };
  // everything a viewer can tune in «Настройки»; kept in this browser (localStorage), «Сбросить» restores these
  const DEF = {
    R: '#EBA06C', X: '#72A9EC', path: '#9FB3D1', visitC: '#8BE7A1', visitMissC: '#FF7B86', projR: '#EBA06C', projX: '#72A9EC', projDoneC: '#7C8594', okC: '#46C985', workedC: '#93A4BF', missC: '#C8606A',
    ptA: 80, ptSize: 100, pastA: 35, cloudA: 100, threadA: 100, projA: 90, stripA: 80, heatA: 200,
    dr: '#EEF1F5', drA: 92, drW: 1.6, idr: '#AEBACB', idrA: 85, idrW: 1.2, idrDash: 'dash',
    mid: '#8B95A5', midA: 80, midDash: 'dots', std: '#A7B2C3', stdA: 75, stdOffA: 40,
    boxFill: 'grad', boxA: 45, prevA: 46,
    bandH: 12, bandRise: 40, bandA: 65, bandRoom: 14, padTop: 1.5, padBot: 2, rightPad: 12, capA: 100, capTxt: 100, colSize: 100, passedA: 30, zoneLbl: 100, zoneLblPos: 'auto', zoneNumA: 30, zoneNameA: 42, zoneSpentA: 55, calloutA: 80, capPct: 0, hillA: 35, doneC: '#5FA886', alC: '#F5B841', alSound: 1, alVol: 70, lineLbl: 11, prevLbl: 9,
    fracLbl: 8.5, fracLine: 16, prevDayA: 45, midnightA: 55, pathA: 100, profH: 110, profVeil: 0, profA: 30, sideA: 70, domK: 200, domLine: 100, spentA: 100, viC: '#F29A38', vibA: 20, vibNQ: 0, vibES: 0, vibYM: 0, upC: '#089981', dnC: '#F23645', bg: '#08090C'
  };
  const BOXFILL = { grad: 'Градиент', solid: 'Сплошная', none: 'Без цвета' };
  const DASH = { solid: [], dash: [7, 4], dots: [1.5, 3.5], dashdot: [9, 3, 2, 3] };
  const CFG_KEY = 'drlab.d235.cfg';
  const cfg = Object.assign({}, DEF);
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(CFG_KEY) || '{}')); } catch (e) { /* no storage: defaults */ }
  // the event colours chosen by the operator on 2026-10-01 (amber R, sky X) replace the earlier defaults kept in a browser
  if (cfg.R === '#DE8580') cfg.R = DEF.R;
  if (cfg.X === '#63C3A5') cfg.X = DEF.X;
  // operator 2026-10-06: every VI is drawn (the author: any gap between bodies); the old thresholds kept in a browser go once
  if (!cfg.vi0) { cfg.vibNQ = 0; cfg.vibES = 0; cfg.vibYM = 0; cfg.vi0 = 1; }
  // operator 2026-10-06: the band profile is transparent, candles show through it — no veil by default
  if (!cfg.prof0) { cfg.profVeil = 0; cfg.prof0 = 1; }
  // operator 2026-10-06: the candles take the most height; the time band lower, shorter, more transparent (set once)
  if (!cfg.z2) { cfg.bandH = DEF.bandH; cfg.bandRise = DEF.bandRise; cfg.z2 = 1; }
  // operator 2026-10-06 (later): the band's columns tall again, filling the free space down from the DR low; the zone
  // names by the price led out to the left (set once)
  if (!cfg.z4) { cfg.rightPad = DEF.rightPad; cfg.z4 = 1; }
  if (!cfg.z3) { cfg.bandH = DEF.bandH; cfg.bandRise = DEF.bandRise; cfg.bandRoom = DEF.bandRoom; cfg.zoneLblPos = DEF.zoneLblPos; cfg.z3 = 1; }
  // 23.5, operator 2026-10-20: readable states rather than disappearing history. Only this origin's old palette migrates.
  if (!cfg.contrast235) {
    if (cfg.visitC === '#FF5B65') cfg.visitC = DEF.visitC;
    cfg.projA = 100; cfg.passedA = 90; cfg.colSize = Math.max(100, cfg.colSize);
    cfg.contrast235 = 1;
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* optional storage */ }
  }
  // Operator 2026-10-20: restore the original constellations exactly; the column keeps its separate contrast theme.
  if (!cfg.constellationRestore235) {
    try { localStorage.setItem(CFG_KEY + '.before-constellation-restore', JSON.stringify(cfg)); } catch (e) { /* optional backup */ }
    for (const key of ['R','X','doneC','zoneNumA','zoneNameA','zoneSpentA','calloutA','capTxt']) cfg[key] = DEF[key];
    cfg.constellationRestore235 = 1;
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* optional storage */ }
  }
  // Operator 07.12 (night): the places' names and shares quieter («шрифт жирный, большой … сильно залит») — once
  if (!cfg.quietNames0712) {
    cfg.zoneNumA = DEF.zoneNumA; cfg.zoneNameA = DEF.zoneNameA; cfg.quietNames0712 = 1;
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* optional storage */ }
  }
  // Operator 2026-10-20: keep the familiar green CLOCK segment, distinct from the visit check by its filled shape.
  if (!cfg.clockGreen235) {
    cfg.projDoneC = DEF.projDoneC;
    cfg.clockGreen235 = 1;
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* optional storage */ }
  }
  // Operator 24.11: colour by STATE (spec/ekran-24/18-cveta-sostoyanij-23-5.md): what is still valid is green, what has
  // passed is grey (worked: grey-blue, not worked: muted red). The column's «history before the slice» turns grey.
  if (!cfg.state235) {
    cfg.projDoneC = DEF.projDoneC; cfg.state235 = 1;
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* optional storage */ }
  }
  // Operator 22.10: use screen 24's shading, not the former flat high-contrast column of this origin.
  if (!cfg.shading24_235) {
    try { localStorage.setItem(CFG_KEY + '.before-shading24', JSON.stringify(cfg)); } catch (e) { /* optional backup */ }
    cfg.projA = 90; cfg.passedA = 30; cfg.colSize = 100;
    cfg.projR = cfg.R; cfg.projX = cfg.X;
    cfg.shading24_235 = 1;
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* optional storage */ }
  }
  const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* not kept */ } };
  // the split screen (operator 02.12): the windows share this browser's store; a setting saved in one window is taken by
  // the others at once, so a later save of theirs does not put the old value back
  addEventListener('storage', e => { if (e.key === CFG_KEY && e.newValue) { try { Object.assign(cfg, JSON.parse(e.newValue)); redraw(true); } catch (x) { /* ignore */ } } });
  // operator 2026-10-06: the settings grouped by the element of the screen, each group folds (its state kept in the
  // browser), so the trader finds a setting by what he sees
  const SCHEMA = [
    ['Созвездия · цвет и дымка', [['R', 'Откат R · цвет', 'color'], ['X', 'Продолжение X · цвет', 'color'],
      ['cloudA', 'Дымка', 'range', 20, 200], ['threadA', 'Нити', 'range', 0, 300], ['spentA', 'Отработанные · яркость дымки, %', 'range', 20, 200, 10]]],
    ['Созвездия · подписи', [['zoneLblPos', 'Место подписи', 'sel', { auto: 'внутри; у цены — выноской влево', in: 'всегда внутри', side: 'рядом' }],
      ['zoneLbl', 'Размер, %', 'range', 60, 160, 5], ['zoneNumA', 'Проценты · непрозрачность, %', 'range', 10, 100, 5],
      ['zoneNameA', 'Имя зоны · непрозрачность, %', 'range', 10, 100, 5], ['zoneSpentA', 'Отработанные · непрозрачность, %', 'range', 10, 100, 5],
      ['calloutA', 'Выноски · непрозрачность, %', 'range', 20, 100, 5]]],
    ['Точки сессий', [['ptA', 'Яркость', 'range', 10, 100], ['ptSize', 'Размер', 'range', 50, 200], ['pastA', 'Прошедшие по часам · яркость', 'range', 5, 100],
      ['pathA', 'Путь сессии при наведении · яркость, %', 'range', 0, 300, 10]]],
    ['Колонка у цены', [['projR', 'Откат R · цвет колонки', 'color'], ['projX', 'Продолжение X · цвет колонки', 'color'], ['projDoneC', 'История раньше среза · цвет колонки', 'color'], ['okC', 'Валидно · цвет', 'color'], ['workedC', 'Отработало · цвет', 'color'], ['missC', 'Прошло, не отработало · цвет', 'color'], ['visitC', 'Приход сегодня · галочка и кружок', 'color'], ['visitMissC', 'Окно без прихода · крестик и кружок', 'color'], ['projA', 'Яркость', 'range', 10, 100], ['colSize', 'Размер цифр, %', 'range', 60, 160, 5], ['passedA', 'История раньше среза · яркость', 'range', 30, 100]]],
    ['Лента времени', [['stripA', 'Столбики · яркость', 'range', 10, 100], ['bandA', 'Вся лента · непрозрачность, %', 'range', 20, 100],
      ['bandH', 'Высота, % экрана', 'range', 8, 30], ['bandRise', 'Подъём в пустое место, % графика', 'range', 0, 50],
      ['capA', 'Капсулы зон · заливка', 'range', 20, 300, 10], ['capTxt', 'Капсулы зон · текст', 'range', 40, 150, 5],
      ['capPct', 'Капсулы зон · доля', 'sel', { 0: 'только имя', 1: 'имя и доля' }], ['hillA', 'Холмы зон · заливка, %', 'range', 0, 150, 5]]],
    ['Масштаб «↺»', [['rightPad', 'Правый край после конца сессии, мин', 'range', 0, 45], ['padTop', 'Запас сверху, %', 'range', 0, 8, 0.5], ['padBot', 'Запас снизу, %', 'range', 0, 8, 0.5], ['bandRoom', 'Место под лентой, % диапазона', 'range', 0, 20]]],
    ['Путь семьи', [['path', 'Клетки · цвет', 'color'], ['heatA', 'Клетки · яркость (одна для всех колонок)', 'range', 20, 400, 10],
      ['profH', 'Профиль полосы · высота, px', 'range', 24, 160], ['profA', 'Профиль полосы · непрозрачность, %', 'range', 5, 100], ['profVeil', 'Вуаль под профилем, %', 'range', 0, 80]]],
    ['Уровни сессии: DR, IDR, mid, STD', [['dr', 'DR · цвет', 'color'], ['drA', 'DR · яркость', 'range', 10, 100], ['drW', 'DR · толщина', 'range', 0.5, 3, 0.1],
      ['idr', 'IDR · цвет', 'color'], ['idrA', 'IDR · яркость', 'range', 10, 100], ['idrW', 'IDR · толщина', 'range', 0.5, 3, 0.1], ['idrDash', 'IDR · вид', 'dash'],
      ['mid', 'mid · цвет', 'color'], ['midA', 'mid · яркость', 'range', 10, 100],
      ['sideA', 'DR / IDR · цвет стороны активации, %', 'range', 0, 100, 5], ['lineLbl', 'DR / IDR · размер названия, px', 'range', 8, 16, 0.5],
      ['std', 'STD · цвет', 'color'], ['stdA', 'STD стороны в игре · яркость', 'range', 5, 100], ['stdOffA', 'STD другой стороны · яркость', 'range', 0, 100]]],
    ['Коробка сессии', [['boxFill', 'Заливка DR / IDR', 'boxfill'], ['boxA', 'Заливка · яркость', 'range', 0, 100],
      ['fracLbl', 'Доли IDR · размер, px', 'range', 6, 14, 0.5], ['fracLine', 'Доли IDR · линии', 'range', 0, 60]]],
    ['Прошлые сессии и вчера', [['prevA', 'DR / IDR прошлых сессий · яркость', 'range', 5, 100], ['prevLbl', 'Их названия · размер, px', 'range', 6, 14, 0.5],
      ['prevDayA', 'Свечи вчера · яркость', 'range', 10, 100], ['midnightA', 'Полночь · линия', 'range', 0, 100]]],
    ['VI', [['viC', 'Цвет', 'color'], ['vibA', 'Яркость', 'range', 5, 60], ['vibNQ', 'NQ · разрыв тел от, пунктов', 'range', 0, 6, 0.25],
      ['vibES', 'ES · разрыв тел от, пунктов', 'range', 0, 3, 0.25], ['vibYM', 'YM · разрыв тел от, пунктов', 'range', 0, 20, 1]]],
    ['Уведомления о цене', [['alC', 'Линия уведомления · цвет', 'color'], ['alSound', 'Звук', 'sel', { 1: 'включён', 0: 'выключен' }], ['alVol', 'Громкость, %', 'range', 0, 100, 5]]],
    ['Свечи и фон', [['upC', 'Свеча вверх', 'color'], ['dnC', 'Свеча вниз', 'color'], ['bg', 'Фон', 'color']]]
  ];
  const DASH_NAMES = { solid: 'сплошная', dash: 'штрих', dots: 'точки', dashdot: 'штрихпунктир' };
  // operator 03.12: «шрифт … голимый» — Trebuchet MS (what the old stack fell to on Windows) replaced by Segoe UI
  const FONT = '"Segoe UI Variable Text","Segoe UI",-apple-system,BlinkMacSystemFont,Roboto,sans-serif';
  const LAYERS = [
    ['pts', 'Точки: одна сессия — одно событие', '#EBA06C'], ['zones', 'Созвездия: зоны R / X (карта зон)', '#72A9EC'],
    ['cells', 'Клетки: 15 мин × 0,1 SD как есть, без зон (кандидат 30.10)', '#C9B27A'],   // matrix235.js, off by default
    ['proj', 'Гистограммы цены справа', '#EBA06C'], ['strip', 'Лента времени снизу', '#72A9EC'], ['std', 'STD', C.stdOn],
    ['prev', 'DR и IDR прошлых сессий', C.dr], ['pstd', 'STD прошлых сессий: ADR, ODR, вчерашней RDR', '#8E86C0'], ['vib', 'VI (volume imbalance)', C.vib], ['det', 'Шесть окон семьи (снизу)', C.text2],
    ['sweep', 'Съёмы лоу · локальный слой (кандидат)', '#B89CFF'],   // 23.5 only, off by default (operator 2026-10-26; sweeps235.js)
    ['s90', 'Сессии 90: хаи и лои LONDON · NY AM · NY PM · ASIA', '#2962FF'],   // operator 09.12, sess90235.js
    ['riz', 'RIZ жёлтые и белые, как на TradingView', '#FFFF00']   // operator 18.12, riz235.js
  ];

  // ---------- small helpers ----------
  const clk = m => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  // operator 07.12 (evening): «скорость … колесико … очень сильно тормозят». toLocaleString with options builds a new
  // Intl.NumberFormat on every call (~0.1 ms); the STD names alone made ~1 800 calls a frame, ~70 % of a 190-ms render
  // (profile, YM). One formatter per number of digits, and the strings already made are kept (same output)
  const NUMF = new Map(), NUMS = new Map();
  const num = (v, d) => {
    const k = d + '|' + v; let r = NUMS.get(k);
    if (r !== undefined) return r;
    let f = NUMF.get(d);
    if (!f) NUMF.set(d, f = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }));
    r = f.format(Number(v));
    if (NUMS.size > 20000) NUMS.clear();
    NUMS.set(k, r);
    return r;
  };
  const px = v => { const r = Math.round(v / 0.25) * 0.25; return num(r, r % 1 === 0 ? 0 : 2); };
  // the price on the narrow scale of a split-screen window: no thousands gap (27514, 7428,75)
  const pxA = v => CMP() ? px(v).replace(/\s/g, '') : px(v);
  const AXF = () => CMP() ? 8.5 : 10.5;
  // spec §6: shares computed before rounding, shown with one decimal and no trailing zero; details may show two
  const pct = v => { const r = Math.round(v * 10) / 10; return num(r, Number.isInteger(r) ? 0 : 1) + '%'; };
  const pct2 = v => { const r = Math.round(v * 100) / 100; return num(r, Number.isInteger(r) ? 0 : (Math.round(r * 10) === r * 10 ? 1 : 2)) + '%'; };
  const sgn = v => (v >= 0 ? '+' : '−') + num(Math.abs(v), 2);
  const sd = v => (Math.abs(v) < 1e-9 ? '0' : (v > 0 ? '+' : '−') + num(Math.abs(v), Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2));
  const band = (k0, k1) => sd(k0 / 10) + '…' + sd(k1 / 10);
  const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mixW = (hex, f) => { const c = rgb(hex).map(v => Math.round(v + (255 - v) * f)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const mixHex = (a, b, f) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, '0')).join(''); };
  // THE COLOUR CATALOGUE BY STATE (operator 2026-10-06; meaning/13 entry 26): one rule for every element.
  //   active (a zone still possible, a band still ahead, the next level) — the event's own colour (R amber, X sky);
  //   HOLDS (today's extreme lies in the zone) — the same colour, lighter;
  //   spent (an IMPOSSIBLE zone, a band passed or impossible today, a reached level) — a slate shade of its colour, quiet;
  //   23.5-color-1: visitPaint describes a named visit-window annotation, never a full-horizon band.
  //   bandPaint / COLOR235 separately own the column; markerPaint owns exact-target outcomes.
  const SPENT = '#59606C';
  const stateCol = (col, state) => state === 'IMPOSSIBLE' || state === 'PAST' || state === 'spent' ? mixHex(col, SPENT, 0.55) : state === 'HOLDS' ? mixW(col, 0.25) : state === 'QUIET' ? mixHex(col, cfg.doneC, 0.5) : col;
  const rgba = (hex, a) => { const c = rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // a percentage on the canvas: the number in its font, the «%» after it small and dim (operator 2026-10-06)
  // a share withheld by the contract («—», DR-LAB-SC-1.1) is drawn without its «%»
  const pctW = (c, t, wt, fs) => { c.font = wt + fs.toFixed(1) + 'px ' + FONT; const a = c.measureText(t.replace('%', '')).width; if (!t.includes('%')) return a; c.font = '600 ' + (fs * 0.58).toFixed(1) + 'px ' + FONT; return a + 1 + c.measureText('%').width; };
  function pctDraw(c, t, x, y, wt, fs, col) {
    const num = t.replace('%', '');
    c.font = wt + fs.toFixed(1) + 'px ' + FONT; c.fillStyle = col; c.fillText(num, x, y);
    if (!t.includes('%')) return;
    const wn = c.measureText(num).width;
    c.save(); c.globalAlpha *= 0.55; c.font = '600 ' + (fs * 0.58).toFixed(1) + 'px ' + FONT; c.fillText('%', x + wn + 1, y); c.restore();
  }
  const columnPctW = (c, t, wt, fs) => { c.font = wt + fs.toFixed(1) + 'px ' + FONT; const a = c.measureText(t.replace('%', '')).width; if (!t.includes('%')) return a; c.font = '600 ' + Math.max(8.5, fs * 0.7).toFixed(1) + 'px ' + FONT; return a + 1 + c.measureText('%').width; };
  function columnPctDraw(c, t, x, y, wt, fs, col) {
    const num = t.replace('%', '');
    c.font = wt + fs.toFixed(1) + 'px ' + FONT; c.fillStyle = col; c.fillText(num, x, y);
    if (!t.includes('%')) return;
    const wn = c.measureText(num).width;
    c.save(); c.globalAlpha *= 0.85; c.font = '600 ' + Math.max(8.5, fs * 0.7).toFixed(1) + 'px ' + FONT; c.fillText('%', x + wn + 1, y); c.restore();
  }
  // Contrast is independent of historical mass. Width/font weight carry n/N; colour and a distinct symbol carry state.
  function visitPaint(ev, v, ahead, possible, cut) {
    let state = v.state;
    if (state === 'PENDING' || state === 'UNMARKED') state = !possible ? 'PRICE_CLOSED' : ahead <= 0 ? 'PAST' : v.start != null && cut < v.start ? 'FUTURE' : 'OPEN';
    const active = state === 'OPEN' || state === 'FUTURE', success = state === 'VISITED';
    const col = cfg['proj' + ev];
    return { state, active, fill: active ? col : '#70809D', text: active ? mixW(col, 0.55) : '#D9E2F0',
      edge: active ? col : '#A8B5CB', mark: success ? '✓' : state === 'MISSED' ? '×' : state === 'PAST' ? '◷' : state === 'FUTURE' && v.state === 'PENDING' ? '○' : state === 'OPEN' && v.state === 'PENDING' ? '●' : state === 'UNKNOWN' ? '?' : '',
      markColor: success ? cfg.visitC : state === 'MISSED' ? cfg.visitMissC : active ? col : '#C0CBDC' };
  }
  // Executable ownership map, specified in spec/ekran-24/16-cveta-i-fasety-23-5.md.
  // A full-horizon band NEVER inherits a narrower zone's visit outcome.
  const COLOR235 = Object.freeze({
    version: '23.5-color-1',
    band: { binding: 'PB235:BAND', refs: ['EST:B-RX-BAND-R', 'EST:B-RX-BAND-X', 'FF:TODAY-Z'], scope: 'price_band/full_horizon', facets: ['FACET:CATEGORY', 'FACET:PRICE', 'FACET:TIME', 'FACET:DENOMINATOR'] },
    clock: { binding: 'PB235:CLOCK', refs: ['EST:B-CLOCK-R', 'EST:B-CLOCK-X'], scope: 'same_band/same_N', facets: ['FACET:TIME', 'FACET:SET_ROLE', 'FACET:DENOMINATOR'] },
    marker: { binding: 'PB235:VISIT-MARKER', refs: ['FF:TODAY-VISIT'], scope: 'exact_price_time_target', facets: ['FACET:PRICE', 'FACET:TIME', 'FACET:KNOWLEDGE'] },
    peak: { binding: 'PB235:PEAK', refs: ['EST:B-CLOCK-PEAK-R', 'EST:B-CLOCK-PEAK-X'], scope: 'selected_band/15min', facets: ['FACET:TIME', 'FACET:CLAIM'] }
  });
  function bandPaint(ev, possible, known) {
    const col = cfg['proj' + ev];
    return { binding: COLOR235.band.binding, state: !known ? 'UNKNOWN' : possible ? 'POSSIBLE' : 'IMPOSSIBLE',
      active: !known || possible, fill: known && !possible ? '#70809D' : col,
      text: known && !possible ? '#D9E2F0' : mixW(col, 0.55), edge: col, mark: '', markColor: col };
  }
  function markerPaint(ev, visit) {
    const state = visit.state;
    return { binding: COLOR235.marker.binding, state,
      color: state === 'VISITED' ? cfg.visitC : state === 'MISSED' ? cfg.visitMissC : cfg[ev],
      dashed: state === 'UNKNOWN' || state === 'WITHHELD', mark: state === 'VISITED' ? '✓' : state === 'MISSED' ? '×' : '' };
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // the STD steps on the chart (operator 2026-10-06): 0,5 … 4,0 every half IDR, then 10 — in half-IDR steps j
  const STD_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 20];
  const stepName = (j, above) => (above ? '+' : '−') + num(j * 0.5, 1);
  // exact floor division of integers (b > 0): the price cell of a directed value is floor(10 v / w)
  const fdiv = (a, b) => { let q = Math.floor(a / b); if (q * b > a) q--; else if ((q + 1) * b <= a) q++; return q; };

  // ---------- the day: bars and volume imbalances ----------
  // volume imbalance (VI, ICT; operator 2026-09-29): two neighbouring M5 candles whose BODIES do not overlap while their
  // WICKS do; the zone is the space between the two bodies. Bodies apart and wicks apart = a gap, not a VI.
  function vibsOf(bars) {
    const vibs = [];
    for (let i = 1; i < bars.length; i++) {
      const a = bars[i - 1], b = bars[i];
      if (b.t - a.t !== 5) continue;
      const aT = Math.max(a.o, a.c), aB = Math.min(a.o, a.c), bT = Math.max(b.o, b.c), bB = Math.min(b.o, b.c);
      let lo, hi, dir;
      if (bB > aT + 1e-9 && b.l <= a.h + 1e-9) { lo = aT; hi = bB; dir = 1; }
      else if (bT < aB - 1e-9 && b.h >= a.l - 1e-9) { lo = bT; hi = aB; dir = -1; }
      else continue;
      let fill = null;   // rebalanced: a later bar enters the zone or touches its edge, even with a wick (operator 2026-10-06)
      for (let j = i + 1; j < bars.length; j++) { const q = bars[j]; if (q.l <= hi + 1e-9 && q.h >= lo - 1e-9) { fill = q.t; break; } }
      vibs.push({ t: b.t, lo, hi, dir, fill });
    }
    return vibs;
  }
  const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'], WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  function day() {
    const x = A.day;
    if (!x || x.status !== 'ok') return A.D = { d: 'none', bars: [], vibs: [], date: '', dm: '', S: {}, hist: A.src === 'hist' };
    const key = A.inst + '|' + (x.source === 'history' ? 'h' + x.date : x.fetched_at);
    if (A.D && A.D.d === key) return A.D;
    const [yy, mm, dd] = x.date.split('-').map(Number);
    const bars = x.bars.map(b => ({ t: b[0], o: b[1], h: b[2], l: b[3], c: b[4] }));
    return (A.D = { d: key, bars, vibs: vibsOf(bars), date: WD[x.weekday] + ', ' + dd + ' ' + MON[mm - 1] + (x.source === 'history' ? ' ' + yy : ''),
      dm: dd + ' ' + MON[mm - 1], S: {}, hist: x.source === 'history', iso: x.date });
  }
  // ---------- one session at an observed minute (the rules of lab/live.py; DR, confirmation, break from closed M5) ----------
  function sess(D, k, obs, live) {
    const S = SESS[k], key = k + '|' + obs + '|' + (live ? 1 : 0);
    if (D.S[key]) return D.S[key];
    const closedBy = live ? NOW : obs;
    const closed = D.bars.filter(b => b.t + 5 <= closedBy), known = live ? D.bars : closed;
    const res = { k, start: S.start, formed: S.formed, end: S.end, obs, live };
    const win = known.filter(b => b.t >= S.start && b.t < S.formed);
    if (!win.length || obs < S.start) { res.status = 'before'; return (D.S[key] = res); }
    res.open = win[0].o;
    res.drH = Math.max(...win.map(b => b.h)); res.drL = Math.min(...win.map(b => b.l));
    res.idrH = Math.max(...win.map(b => Math.max(b.o, b.c))); res.idrL = Math.min(...win.map(b => Math.min(b.o, b.c)));
    res.mid = (res.idrH + res.idrL) / 2;
    res.complete = closed.filter(b => b.t >= S.start && b.t < S.formed).length === (S.formed - S.start) / 5;
    if (!res.complete) { res.status = 'forming'; return (D.S[key] = res); }
    res.close = win[win.length - 1].c; res.boxUp = res.close >= res.open; res.width = res.idrH - res.idrL;
    const lim = Math.min(obs, S.end), w = res.width;
    const inSess = known.filter(b => b.t >= S.formed && b.t < lim), last = inSess[inSess.length - 1] || win[win.length - 1];
    res.priceNow = last.c; res.lastT = last.t;
    let conf = null;
    for (const b of closed) {
      if (b.t < S.formed || b.t + 5 > lim) continue;
      if (b.c > res.drH) { conf = { t: b.t + 5, side: 1 }; break; }
      if (b.c < res.drL) { conf = { t: b.t + 5, side: -1 }; break; }
    }
    // after the block end the grid still stands to the right: a step the price reached later is no longer «ahead» on the
    // picture (operator 03.12: YM ADR −0,5 stayed bold after the price went through it at 02:00, the block ending 02:00)
    res.after = closed.filter(b => b.t >= lim && b.t >= S.formed);
    const taken = (sd_, edge, from, to) => {
      const out = [];
      for (const j of STD_STEPS) {
        const L = edge + sd_ * j * w / 2, b = inSess.find(q => q.t + 5 > from && q.t + 5 <= to && (sd_ === 1 ? q.h >= L : q.l <= L));
        if (!b) { out.push({ j, t: null, name: stepName(j, sd_ === 1) }); break; }
        out.push({ j, t: b.t + 5, name: stepName(j, sd_ === 1) });
      }
      return out;
    };
    // operator 11.11: the grid stands from the end of the box hour, oriented by the box colour (green: the levels up,
    // red: down); the confirmation only settles the side (gridSide). A flat box keeps both sides.
    res.bside = res.close > res.open ? 1 : res.close < res.open ? -1 : 0;
    if (!conf) {
      res.status = obs >= S.end ? 'noconf' : 'waiting';
      if (res.bside) res.taken = taken(res.bside, res.bside === 1 ? res.idrH : res.idrL, S.formed, lim);
      // operator 02.12 (fourth round): from the end of the box hour the grid stands on BOTH sides until the confirmation —
      // «мы же ещё не знаем, в какую сторону точно закроется, но я уже должен предполагать»
      res.takenU = taken(1, res.idrH, S.formed, lim); res.takenD = taken(-1, res.idrL, S.formed, lim);
      return (D.S[key] = res);
    }
    const side = conf.side;
    Object.assign(res, { conf: conf.t, side, edge: side === 1 ? res.idrH : res.idrL, opp: side === 1 ? res.drL : res.drH });
    res.coord = v => side * (v - res.edge) / w;
    res.price = c => res.edge + side * c * w;
    for (const b of closed) if (b.t + 5 > conf.t && b.t + 5 <= lim && side * (b.c - res.opp) < 0) { res.failed = b.t + 5; break; }
    res.nowCoord = res.coord(res.priceNow);
    let rs = Infinity, rst = null;
    for (const b of inSess) {
      if (b.t + 5 <= conf.t || (res.failed && b.t + 5 > res.failed)) continue;
      const lo = res.coord(side === 1 ? b.l : b.h);
      if (lo < rs) { rs = lo; rst = b.t + 5; }
    }
    if (rst != null) Object.assign(res, { retrSoFar: rs, retrT: rst, retrP: res.price(rs) });
    let far = -Infinity, fart = null;
    for (const b of inSess) {
      if (b.t + 5 <= conf.t || (res.failed && b.t + 5 > res.failed)) continue;
      const hi = res.coord(side === 1 ? b.h : b.l);
      if (hi > far) { far = hi; fart = b.t + 5; }
    }
    if (fart != null) Object.assign(res, { farSoFar: far, farT: fart, farP: res.price(far) });
    res.taken = taken(side, res.edge, conf.t, res.failed || lim);
    if (res.failed) {
      res.nside = -side; res.nedge = side === 1 ? res.idrL : res.idrH;
      res.ncoord = v => res.nside * (v - res.nedge) / w;
      res.nprice = c => res.nedge + res.nside * c * w;
      res.nowN = res.ncoord(res.priceNow);
      res.takenN = taken(res.nside, res.nedge, res.failed - 5, lim);
    }
    res.status = obs >= S.end ? 'done' : res.failed ? 'broken' : 'confirmed';
    return (D.S[key] = res);
  }
  // the named lines of a session, as Pine DR/IDR V1.5 draws them (STD = steps of 0.5 IDR from the IDR edges)
  function levels(s) {
    if (s.drH == null) return [];
    const w = s.idrH - s.idrL, L = [
      { id: 'drH', name: 'DR', full: 'DR high', p: s.drH, type: 'dr' }, { id: 'drL', name: 'DR', full: 'DR low', p: s.drL, type: 'dr' },
      { id: 'idrH', name: 'IDR', full: 'IDR high', p: s.idrH, type: 'idr' }, { id: 'idrL', name: 'IDR', full: 'IDR low', p: s.idrL, type: 'idr' },
      { id: 'mid', name: 'mid', full: 'середина IDR', p: s.mid, type: 'mid' }, { id: 'open', name: 'open', full: 'открытие сессии', p: s.open, type: 'open' }
    ];
    for (const j of STD_STEPS) {
      L.push({ id: 'u' + j, name: stepName(j, true), full: 'STD ' + stepName(j, true), p: s.idrH + j * w / 2, type: 'std', dir: 1, j });
      L.push({ id: 'd' + j, name: stepName(j, false), full: 'STD ' + stepName(j, false), p: s.idrL - j * w / 2, type: 'std', dir: -1, j });
    }
    return L;
  }
  // the side in play: the confirmation's, after a break the break's, none before the confirmation
  const playSide = s => (s.status === 'broken' || (s.status === 'done' && s.failed) ? s.nside : s.side) || 0;
  // the side of the STD grid: the side in play once confirmed, before that the box colour's (operator 11.11)
  const gridSide = s => playSide(s) || (s.status === 'waiting' || s.status === 'noconf' ? s.bside || 0 : 0);
  // operator 2026-10-06: an STD level is shown only while it is valid, on the side in play (both sides before the
  // confirmation); the levels against it (−0,5, −1 … for a long) are not drawn, named or hoverable
  // operator 2026-10-06: today's DR / IDR take the colour of the side in play (green for a long, red for a short, the
  // break's side after a break), so the lines, their names and their price tags show where the session goes; before the
  // confirmation they keep their own colour (settings). setting «sideA» = how strongly (0 = never)
  const sideCol = (s, base) => { const p = playSide(s); return !p || !cfg.sideA ? base : mixHex(base, p > 0 ? C.up : C.dn, cfg.sideA / 100); };
  // operator 2026-10-06: an STD level on the side in play is drawn by what it means NOW: 'taken' — reached today after
  // the confirmation (or the break), no longer a question: quiet round dots (not dashes, which are IDR's); 'next' — the
  // first one not reached yet, the trader's question «will it get there?»: the strongest; 'far' — the ones beyond it
  function stdState(s, l) {
    if (l.type !== 'std') return 'plain';
    const p = playSide(s);
    let e;
    if (p) { if (l.dir !== p) return 'plain'; e = ((s.failed ? s.takenN : s.taken) || []).find(z => z.j === l.j); }
    else if (s.takenU) e = (l.dir > 0 ? s.takenU : s.takenD).find(z => z.j === l.j);   // both sides before the confirmation
    else return 'plain';
    if (e && e.t) return 'taken';
    // reached after the block end (the session's own counts stay as they were: s.taken / s.takenN are not changed)
    const late = q => (s.after || []).some(b => q.dir > 0 ? b.h >= q.p : b.l <= q.p);
    if (late(l)) return 'taken';
    const list = p ? ((s.failed ? s.takenN : s.taken) || []) : (l.dir > 0 ? s.takenU : s.takenD);
    const nx = levels(s).find(q => q.type === 'std' && q.dir === l.dir && !list.some(z => z.j === q.j && z.t) && !late(q));
    return nx && nx.j === l.j ? 'next' : 'far';
  }
  // operator 02.12 (fourth round): both sides until the confirmation (was: the box colour's side, operator 11.11); after
  // it the side in play only
  // operator 03.12 («почему там две линии» at −10 on YM): a confirmed session's ±10 is the brown ray of script 90
  // (sd10Rays: both counted from the IDR edge of the confirmation side, as in TradingView); the grid's own step 10
  // (counted from its own IDR edge, one IDR width away on the side against the confirmation) is then not drawn
  const rayOwns = (s, l) => l.j === 20 && !!s.side && s.obs < NY_CLOSE && s.idrH > s.idrL;
  // operator 03.12 (evening): while the box is still forming, its STD lines above and below appear only from half an hour
  // after the session's start (RDR 10:00, ODR 03:30, ADR 20:00): «в начале … они только создают шум»
  const stdEarly = s => s.status === 'forming' && s.obs < s.start + 30;
  const stdShown = (s, l) => l.type !== 'std' || (st.L.std && !stdEarly(s) && (!playSide(s) || l.dir === playSide(s)) && !rayOwns(s, l));
  function where(s, p) {
    const L = levels(s).filter(l => l.type !== 'open').sort((a, b) => a.p - b.p), w = s.idrH - s.idrL;
    let best = null;
    for (const l of L) if (!best || Math.abs(l.p - p) < Math.abs(best.p - p)) best = l;
    if (best && Math.abs(best.p - p) < 0.12 * w) return 'у ' + (best.type === 'std' ? best.name : best.full);
    let a = null, b = null;
    for (const l of L) { if (l.p <= p) a = l; if (l.p > p && !b) b = l; }
    const nm = l => (l.type === 'std' ? l.name : l.full);
    if (a && b) return 'между ' + nm(a) + ' и ' + nm(b);
    return a ? 'выше ' + nm(a) : b ? 'ниже ' + nm(b) : '';
  }

  // ---------- the family snapshot (spec §3, §5, §9, §13) ----------
  // The server (lab/scene24.py) selects the family and measures every member in integer ticks: R, X (value v, first
  // open t, ties), DR outcome, order, the path per common clock M5 (directed low, high, close). The page maps a member's
  // u = v / w to today's price through today's IDR (spec §9.1: a coordinate transfer, not a forecast of prices).
  const wantView = s => s.failed && st.view !== 'conf' ? 'brk' : 'conf';
  // the family is fixed at its activation: its key is the trading day, never the moment the live candles were fetched
  // (D.d changes with every minute's refresh; keyed by it, the page asked for the same family again each minute and
  // showed «Собираю семью…» until the server answered — operator 2026-10-20)
  // operator 29.10: on 23.5 R is the deepest point before the session's extreme (OUT:R-BEFORE-X-1, FF:R-BEFORE-X), not
  // the final R to the block end; every family request carries the flag ':rpre' and a family without it is not shown
  // since 30.10 also ':tcells': the constellations come from the joint table on the server (lab/zonemap24.py::table_map), the
  // drawing is the same
  const RBX = ':rpre:tcells';
  const famKey = (D, s, view) => A.inst + '|' + (D.iso || D.d) + '|' + s.k + '|' + s.conf + '|' + s.side + '|' + view + '|' + (view === 'brk' ? s.failed : '') + '|' + st.scope;
  const sliceOf = ctx => ctx.live ? Math.floor(NOW / 5) * 5 : ctx.obs;      // the last closed M5 (AGENTS.md rule 6)
  // Operator 03.12: ES ADR «не прогружало минут 5». A request without a time limit could hang (sleep, a restarted server,
  // a dropped connection) and its key stayed «pending», so the page never asked again; a failed answer stayed for good.
  // Every family / NOW / scene request now gives up after 20 s (the server's own longest wait, TradingView, is 12 s), and a
  // failed answer is forgotten after 3 s, so the next drawing asks again.
  const NET_MS = 20000;
  const getJ = url => fetch(url, { signal: AbortSignal.timeout(NET_MS) });
  const forget = (map, key, v) => setTimeout(() => { if (map.get(key) === v) { map.delete(key); redraw(true); } }, 3000);
  function requestFamily(fk, s, view, direct) {
    // direct: a family besides the scene's own (tp235.js::tpKeep, the confirmation family on the M5 before the break)
    if (ICFG.enabled && !direct) { requestScene(); return; }
    if (A.pending.has(fk)) return;
    A.pending.add(fk);
    const at = s.live ? Math.floor(NOW / 5) * 5 : s.obs;
    getJ('/api/d24/family?instrument=' + A.inst + '&session=' + s.k + '&at=' + at + (A.src === 'hist' ? '&date=' + A.date : '') + '&view=' + view + (st.scope === 'all' ? ':all' : '') + RBX)
      .then(r => r.json()).then(r => { r._fk = fk; r._ctx = 'fam|' + (A.respSeq = (A.respSeq || 0) + 1); A.fams.set(fk, r); if (A.fams.size > 40) A.fams.delete(A.fams.keys().next().value); })
      .catch(() => { const e = { status: 'error', message: 'Локальный сервер не ответил, спрашиваю снова' }; A.fams.set(fk, e); forget(A.fams, fk, e); })
      .finally(() => { A.pending.delete(fk); redraw(true); });
  }
  // DR-LAB-NOW-1.0: the layer «Сейчас» of the family on screen at the slice (lab/now24.py), one request per closed M5;
  // the base map is never touched by it
  const nowKey = ctx => famKey(ctx.D, ctx.s, ctx.F.view) + '|' + sliceOf(ctx);
  function nowOf(ctx) {
    if (ICFG.enabled) { requestScene(); const r = scenePacket(); return r && r.now; }
    const F = ctx.F;
    if (!F) return null;
    const sl = sliceOf(ctx), key = nowKey(ctx), r = A.now.get(key);
    if (r) return r;
    if (!A.nowPending.has(key)) {
      A.nowPending.add(key);
      getJ('/api/d24/now?instrument=' + A.inst + '&session=' + ctx.s.k + '&at=' + sl + (A.src === 'hist' ? '&date=' + A.date : '') + '&view=' + F.view + (st.scope === 'all' ? ':all' : '') + RBX)
        .then(x => x.json()).then(x => { x._ctx = 'now|' + (A.respSeq = (A.respSeq || 0) + 1); A.now.set(key, x); if (A.now.size > 80) A.now.delete(A.now.keys().next().value); })
        // SWPC-1.1 W13: a request that did not arrive says so in the block's place (not «нет данных», which reads as an
        // answer); the base map stays as it is
        .catch(() => { const e = { status: 'ERROR', message: 'Локальный сервер не ответил', _ctx: 'now|' + (A.respSeq = (A.respSeq || 0) + 1) }; A.now.set(key, e); forget(A.now, key, e); })
        .finally(() => { A.nowPending.delete(key); redraw(true); });
    }
    return null;
  }
  function snapOf(D, s, keep) {
    if (!s.conf || !['confirmed', 'broken', 'done'].includes(s.status) || D.d === 'none') return null;
    // keep (tp235.js::tpKeep): asked on its own, under a key of its own, so it never stands in for the scene's family
    const view = wantView(s), fk = famKey(D, s, view) + (keep ? '|keep' + s.obs : ''), r = A.fams.get(fk);
    if (!r) { requestFamily(fk, s, view, keep); return null; }
    if (r.status !== 'ok' || r.view !== view || (r.key.scope || 'weekday') !== st.scope || r.key.r_event !== 'R_BEFORE_X' || r.key.zone_rule !== 'TABLE_CELLS' || !r.today || r.today.c0 !== s.conf || r.today.side !== s.side) return null;
    // DR-LAB-SC-1.1: a family without its envelope or from another registry is refused (no statistic, the reason in the
    // panel); one the server published with a violation (a withheld zone) is shown and the violation surfaced
    if (r._refused === undefined) {
      r._refused = regFault(r.contract) || (!r.contract.bundles ? 'конверт контракта без опубликованных чисел' : null);
      if (r._refused) kViolate(r._refused, null, r._ctx);
      else if (r.contract.status !== 'CONFORMANT') kViolate('сервер: ' + ((r.contract.violations || []).map(v => v.message).join('; ') || r.contract.status), null, r._ctx);
    }
    if (r._refused) return null;
    if (!r._F) {
      r._F = buildSnap(r, s, view);
      // DR-LAB-SWPC-1.1 M14: the page's own measurement of the family (its R / X tables, DR outcome, order) disagrees with
      // what the server published: the whole family is withheld here, as the server's gate withholds a family it cannot
      // re-derive (lab/contract.py: withheld=["family"]); the candles and the day's lines stay
      if (r._F.held.has('family')) { r._refused = 'счёт страницы не совпал с пакетом сервера (' + r._F.mismatch.join(', ') + ')'; return null; }
    }
    return r._F;
  }
  function buildSnap(r, s, view) {
    const side = s.side, brk = view === 'brk', w0 = s.idrH - s.idrL, tick = (A.day && A.day.tick) || 0.25, vw = brk ? 'BRK' : 'CONF';
    const d0 = brk ? -side : side, e0 = brk ? (side === 1 ? s.idrL : s.idrH) : (side === 1 ? s.idrH : s.idrL);
    const F = {
      r, view, brk, N: r.N, f: r.schedule.formed, end: r.schedule.end, grid: r.grid, M: r.members, cond: r.cond,
      d0, e0, w0, tick, e0t: Math.round(e0 / tick), w0t: Math.round(w0 / tick), act0: brk ? s.failed : s.conf, side,
      // the words of the view (operator 2026-10-06; X = the author's max extension): registered labels (FF:PASSPORT-VIEW)
      names: { R: lbl('FF:PASSPORT-VIEW', 'name_R', null, vw), X: lbl('FF:PASSPORT-VIEW', 'name_X', null, vw) },
      what: { R: lbl('FF:R-BEFORE-X', 'what_R', null, vw), X: lbl('FF:PASSPORT-VIEW', 'what_X', null, vw) }, rbx: r.key.r_event === 'R_BEFORE_X',
      from: lbl('FF:PASSPORT-VIEW', 'from', null, vw), nb: (r.schedule.end - r.schedule.formed) / 15,
      // DR-LAB-SC-1.1: the family's case-set rule (CS:F-CONF-1 …) and its envelope (bundles, records, checks)
      cs: r.contract.case_sets && r.contract.case_sets[0] ? r.contract.case_sets[0].spec : null, env: r.contract,
      // the request of this family, so its passports are recomputed by the reference on their own family whatever is on
      // screen later (another slice, the break family, another day)
      req: { instrument: r.key.instrument, session: r.key.session, at: r.today.slice, date: r.today.source === 'history' ? r.today.date : null, view: view + (r.key.scope === 'all' ? ':all' : '') + RBX }
    };
    F.u2p = u => F.e0 + F.d0 * u * F.w0;
    F.p2u = p => F.d0 * (p - F.e0) / F.w0;
    F.cellOfP = p => Math.floor(10 * F.p2u(p) + 1e-9);
    F.ev = { R: evDist(F, 'R'), X: evDist(F, 'X') };
    if (!brk) { F.out = { held: 0, broken: 0, unknown: 0, none: 0 }; for (const m of F.M) F.out[m.outcome]++; }
    // the zone maps of R and X (zone-map-3, meaning/12): found once by the server on the snapshot; the page recounts
    // every zone from the member points and compares (the zone is its exact region of cells, never its envelope)
    F.zones = r.zones || {};
    F.zcell = {};
    for (const ev of ['R', 'X']) {
      F.zcell[ev] = new Map();
      const Zm = F.zones[ev];
      if (Zm) Zm.zones.forEach((z, i) => { for (const [k, b] of z.cell_mask) F.zcell[ev].set(k + '|' + b, i); });
    }
    // the same definitions computed twice: the page's counts must equal the server's (checked by tests/ui_check24.js)
    // DR-LAB-SWPC-1.1 M14: a disagreement withholds exactly the unit it concerns, in the units of the server's own gate
    // (lab/contract.py::_apply_withheld): the family's measurements → 'family'; one event's zone map → 'zones.<ev>';
    // today's zone status and clock → 'today.zones'. What the server itself withheld arrives in its envelope.
    F.mismatch = []; F.held = new Set();
    F.miss = (what, unit) => { F.mismatch.push(what); F.held.add(unit); };
    for (const v of r.contract.violations || []) for (const w of v.withheld || []) F.held.add(w);
    for (const ev of ['R', 'X']) {
      const a = r.counts[ev], b = F.ev[ev];
      const sa = a.cells.map(c => c.join(',')).sort().join(';'), sb = [...b.cells.values()].map(c => [c.k, c.b, c.list.length].join(',')).sort().join(';');
      if (sa !== sb || a.unknown !== b.unknown || a.none !== b.none) F.miss(ev, 'family');
      const Zm = F.zones[ev];
      if (Zm) {
        const n = Zm.zones.map(() => 0);
        for (const q of b.pts) { const i = F.zcell[ev].get(q.k + '|' + q.b); if (i != null) n[i]++; }
        if (Zm.zones.some((z, i) => z.n_zone !== n[i]) || n.reduce((t, x) => t + x, 0) + Zm.n_residual_total + Zm.unknown_count + Zm.no_event_count !== F.N) F.miss('zones ' + ev, 'zones.' + ev);
      }
    }
    if (F.out && JSON.stringify(F.out) !== JSON.stringify(r.counts.outcome)) F.miss('outcome', 'family');
    envCounts(F);
    if (F.mismatch.length) { console.error('design 24: the page and the server disagree on', F.mismatch); kViolate('the page and the server disagree on ' + F.mismatch.join(', '), null, r._ctx); }
    // a zone map the page cannot reconcile is withheld for its event only: the other event's zones, the tables, the DR
    // outcome and «Сейчас» stay (the response itself is never changed)
    for (const ev of ['R', 'X']) if (F.held.has('zones.' + ev) && F.zones[ev]) { F.zones = Object.assign({}, F.zones); delete F.zones[ev]; F.zcell[ev] = new Map(); }
    return F;
  }
  // one event of the family: its points, its joint table price cell x time cell, and the unknown / no-period mass
  function evDist(F, ev) {
    const cells = new Map(), P = new Map(), T = new Map(), pts = [];
    let unknown = 0, none = 0;
    F.M.forEach((m, i) => {
      const e = m[ev];
      if (e.s === 'known') {
        const k = fdiv(10 * e.v, m.w), b = Math.floor((e.t - F.f) / 15), key = k + '|' + b;
        if (!cells.has(key)) cells.set(key, { k, b, list: [] });
        cells.get(key).list.push(i);
        P.set(k, (P.get(k) || 0) + 1); T.set(b, (T.get(b) || 0) + 1);
        const u = e.v / m.w;
        pts.push({ i, ev, k, b, t: e.t, u, p: F.u2p(u), m });
      } else if (e.s === 'unknown') unknown++; else none++;
    });
    return { cells, P, T, pts, unknown, none, known: pts.length };
  }
  // a level u = a / b (b > 0) in the snapshot's directed scale; up: an M5 high at or beyond it, down: an M5 low
  function reachOne(F, m, L, up, from) {
    let gap = false;
    for (let j = 0; j < F.grid.length; j++) {
      if (F.grid[j] <= from) continue;
      const q = m.path[j];
      if (!q) { gap = true; continue; }
      if (up ? q[1] * L.b >= L.a * m.w : q[0] * L.b <= L.a * m.w) return 'yes';
    }
    return gap ? 'unknown' : 'no';
  }
  // a band [k0/10, k1/10): an M5 range visits it when low < k1/10 and high >= k0/10 (spec §5.4)
  function visitOne(F, m, k0, k1, from) {
    let gap = false;
    for (let j = 0; j < F.grid.length; j++) {
      if (F.grid[j] <= from) continue;
      const q = m.path[j];
      if (!q) { gap = true; continue; }
      if (10 * q[0] < k1 * m.w && 10 * q[1] >= k0 * m.w) return 'yes';
    }
    return gap ? 'unknown' : 'no';
  }
  // the literal crossing of a level by a candle (spec §5.4): low <= L <= high on one M5 — another event than «на уровне
  // или дальше» (a gap past the level is «дальше» without a crossing); details only
  function crossOne(F, m, L, from) {
    let gap = false;
    for (let j = 0; j < F.grid.length; j++) {
      if (F.grid[j] <= from) continue;
      const q = m.path[j];
      if (!q) { gap = true; continue; }
      if (q[0] * L.b <= L.a * m.w && L.a * m.w <= q[1] * L.b) return 'yes';
    }
    return gap ? 'unknown' : 'no';
  }
  const crossCount = (F, L, from) => tally(F, m => crossOne(F, m, L, from == null ? m.act : from));
  // the range field V(K, j) of one M5 (spec §5.3): the sessions whose M5 range touched the cell; not C, not normalised
  function rangeField(F, j, k) {
    let n = 0, unknown = 0;
    for (const m of F.M) { const q = m.path[j]; if (!q) { unknown++; continue; } if (10 * q[0] < (k + 1) * m.w && 10 * q[1] >= k * m.w) n++; }
    return { n, unknown };
  }
  function tally(F, fn) { const c = { yes: 0, no: 0, unknown: 0, list: [] }; F.M.forEach((m, i) => { const v = fn(m); c[v]++; if (v === 'yes') c.list.push(i); }); return c; }
  // from = null: each session from its own activation (its whole horizon); a minute: the common remaining hours (t, E]
  const reachCount = (F, L, up, from) => tally(F, m => reachOne(F, m, L, up, from == null ? m.act : from));
  const visitCount = (F, k0, k1, from) => tally(F, m => visitOne(F, m, k0, k1, from == null ? m.act : from));
  // the events of an area: a price band [k0, k1) of cells, optionally a time window [b0, b1) of 15-minute cells
  function areaCount(F, ev, a) {
    if (F._pb && ev === 'R') return new Set(F.ev.R.pts.filter(q => inArea(q, a)).map(q => q.m.id)).size;
    let n = 0;
    for (const q of F.ev[ev].pts) if (q.k >= a.k0 && q.k < a.k1 && (a.b0 == null || (q.b >= a.b0 && q.b < a.b1))) n++;
    return n;
  }
  // «Путь семьи»: the family's M5 closes on one common clock M5 (spec §5.3); one vote per session, a missing M5 = unknown
  function filmOf(F) {
    if (F.film) return F.film;
    F.film = F.grid.map((T, j) => {
      const cells = new Map();
      let unknown = 0, pre = 0;
      F.M.forEach((m, i) => {
        const q = m.path[j];
        if (!q) { unknown++; return; }
        const k = fdiv(10 * q[2], m.w);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(i);
        if (T < m.act) pre++;
      });
      return { j, T, cells, unknown, pre };
    });
    return F.film;
  }
  // a price level of today's chart as an exact rational u = a / b of the snapshot's scale (half ticks allowed)
  function levelRat(F, p) {
    const p2 = Math.round(2 * p / F.tick);
    return { a: F.d0 * (p2 - 2 * F.e0t), b: 2 * F.w0t };
  }
  const tk = p => Math.round(p / ((A.day && A.day.tick) || 0.25));
  // today's closed M5 after today's activation up to the slice (spec §8 «Сегодняшние факты»), directed ticks
  // extra = 5 takes the forming M5 too (its high / low up to the last minute): only for the price column's «already there
  // by the minute» look (operator 16.12), never for anything the method fixes on an M5 close
  function todayRows(F, ctx, extra = 0) {
    const sl = sliceOf(ctx) + extra, out = [];
    for (const b of ctx.D.bars) {
      const T = b.t + 5;
      if (T <= F.act0 || T > sl) continue;
      const lo = F.d0 === 1 ? b.l : b.h, hi = F.d0 === 1 ? b.h : b.l;
      out.push({ T, lo: F.d0 * (tk(lo) - F.e0t), hi: F.d0 * (tk(hi) - F.e0t), cl: F.d0 * (tk(b.c) - F.e0t) });
    }
    return out;
  }
  function actClose(F, ctx) { const b = ctx.D.bars.find(q => q.t + 5 === F.act0); return b ? F.d0 * (tk(b.c) - F.e0t) : null; }
  function todayReach(F, ctx, L, up) {
    const w = F.w0t, r = todayRows(F, ctx).find(q => up ? q.hi * L.b >= L.a * w : q.lo * L.b <= L.a * w), c = actClose(F, ctx);
    return { t: r ? r.T - 5 : null, atAct: c == null ? null : up ? c * L.b >= L.a * w : c * L.b <= L.a * w };
  }
  function todayVisit(F, ctx, k0, k1) {
    const w = F.w0t, r = todayRows(F, ctx).find(q => 10 * q.lo < k1 * w && 10 * q.hi >= k0 * w), c = actClose(F, ctx);
    return { t: r ? r.T - 5 : null, atAct: c == null ? null : 10 * c >= k0 * w && 10 * c < k1 * w };
  }
  // the side of a level's question (spec §5.4): a level beyond the edge of play (u > 0) asks «по направлению» (an M5 high
  // at or beyond it; its full-horizon share is the tail of X), a level at or behind the edge (u <= 0) asks «против»
  // (an M5 low at or beyond it; the cumulative share of R). Named in every passport.
  // eslint-disable-next-line no-unused-vars
  function levelUp(F, ctx, L) { return L.a > 0; }
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const ratTxt = L => { const g = gcd(L.a, L.b), a = L.a / g, b = L.b / g; return b === 1 ? String(a) : a + '/' + b; };
  const dirName = (F, up) => lbl('FF:PASSPORT-VIEW', up ? 'dir_up' : 'dir_down', null, VW(F));

  // ---------- DR-LAB-SC-1.1 on the page: the machine contract (contract/build/page_registry.json, embedded by build.py) ----------
  // A statistic is shown only as the passport of a registered estimand (its parameters, counts and N) whose claim form is
  // admissible on the family's case set; the words next to a number are registered labels of that form or of a fact form
  // (lbl), never written in this file; a family without its envelope or from another registry is refused (no statistic,
  // the reason in the panel); the page's counts are compared with the bundles the server published, and every passport
  // is recomputed by the server's reference definitions (POST /api/d24/verify). A violation withholds the number («—»)
  // and stands at the top of the panel; it is never ignored.
  const SC11 = {
 "case_sets": {
  "CS:F-BREAK-1": "BASE_FAMILY",
  "CS:F-BREAK-ALL-1": "BASE_FAMILY",
  "CS:F-CONF-1": "BASE_FAMILY",
  "CS:F-CONF-ALL-1": "BASE_FAMILY",
  "CS:NOW-DELTA-KNOWN-1": "OUTCOME_SUBGROUP",
  "CS:NOW-ELIGIBLE-1": "ELIGIBLE_AT_CUT",
  "CS:NOW-MATCH-M1-1": "MATCHED_AT_CUT",
  "CS:NOW-MATCH-M2-1": "MATCHED_AT_CUT",
  "CS:NOW-MATCH-M3-1": "MATCHED_AT_CUT",
  "CS:NOW-NEW-YES-DELTA-1": "OUTCOME_SUBGROUP",
  "CS:NOW-NEW-YES-TAU-1": "OUTCOME_SUBGROUP",
  "CS:TP-DEPTH-AT-CUT-1": "MATCHED_AT_CUT",
  "CS:TP-TRUE-1": "OUTCOME_SUBGROUP",
  "CS:TP-WINDOW-1": "OUTCOME_SUBGROUP",
  "CS:UNIVERSE-1": "HISTORICAL_UNIVERSE",
  "CS:ZM3-STUDY-1": "RETROSPECTIVE_RESEARCH"
 },
 "cforms": {
  "EST:B-CLOCK-PEAK-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CLOCK-PEAK-R",
   "labels": {
    "band_ahead": {
     "ANY": "у этих сессий впереди · пик {ev} в полосе: {window} · {pct} этих сессий"
    },
    "band_past": {
     "ANY": "уже прошло · пик {ev} в полосе: {window} · {pct} этих сессий"
    },
    "zone_ahead": {
     "ANY": "у этих сессий впереди · пиковые 15 минут {window} · {pct} этих сессий"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOCK-PEAK-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CLOCK-PEAK-X",
   "labels": {
    "band_ahead": {
     "ANY": "у этих сессий впереди · пик {ev} в полосе: {window} · {pct} этих сессий"
    },
    "band_past": {
     "ANY": "уже прошло · пик {ev} в полосе: {window} · {pct} этих сессий"
    },
    "zone_ahead": {
     "ANY": "у этих сессий впереди · пиковые 15 минут {window} · {pct} этих сессий"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOCK-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CLOCK-R",
   "labels": {
    "earlier": {
     "ANY": "у этих сессий раньше {t}"
    },
    "later": {
     "ANY": "у этих сессий позже {t}"
    },
    "title": {
     "ANY": "История похожих сессий по часам дня, не сегодняшний путь цены"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOCK-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CLOCK-X",
   "labels": {
    "earlier": {
     "ANY": "у этих сессий раньше {t}"
    },
    "later": {
     "ANY": "у этих сессий позже {t}"
    },
    "title": {
     "ANY": "История похожих сессий по часам дня, не сегодняшний путь цены"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOSE": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CLOSE",
   "labels": {
    "col": {
     "ANY": "колонка"
    },
    "col_v": {
     "ANY": "закрытия этих сессий на этой M5; своя сотня процентов"
    },
    "horizon": {
     "ANY": "на пятиминутке {m5}"
    },
    "legend_a": {
     "ANY": "впереди: реже"
    },
    "legend_b": {
     "ANY": "чаще   ·   {min}…{max} из {N} на M5"
    },
    "phrase": {
     "ANY": "закрытие M5 в полосе {band} SD"
    },
    "profile_n": {
     "ANY": "{n} из {N} · {pct}"
    },
    "profile_past": {
     "ANY": "было "
    },
    "profile_t": {
     "ANY": "{past}{window}"
    },
    "row": {
     "ANY": "закрылись в {band} SD"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOSE-MISSING": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CLOSE-MISSING",
   "labels": {
    "col": {
     "ANY": "нет свечи у {pct} этих сессий"
    },
    "phrase": {
     "ANY": "нет свечи на этой M5 (неизвестно / рынок закрыт)"
    },
    "row": {
     "ANY": "нет свечи · неизвестно"
    },
    "unk": {
     "ANY": "этих сессий — нет свечи на M5 {m5} (неизвестно / рынок закрыт)"
    },
    "win_row": {
     "ANY": "нет свечи"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOSE-PREACT": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CLOSE-PREACT",
   "labels": {
    "note": {
     "ANY": "из них ещё до своего {act}: {pct}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CROSS-FULL": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-CROSS-FULL",
   "labels": {
    "phrase": {
     "ANY": "пересекали {name} свечой M5 (минимум ≤ уровня ≤ максимум)"
    },
    "win_k": {
     "ANY": "другое событие: минимум ≤ уровня ≤ максимум одной M5"
    },
    "win_row": {
     "ANY": "пересекали свечой"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-LEVEL-FULL": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-LEVEL-FULL",
   "labels": {
    "ladder_head": {
     "ANY": "вся сессия"
    },
    "phrase": {
     "ANY": "были на {name} ({sd} SD) или дальше {dir} (свеча M5 дошла до уровня или дальше)"
    },
    "row": {
     "ANY": "дальше {dir} · вся сессия"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-LEVEL-REST": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-LEVEL-REST",
   "labels": {
    "horizon_none": {
     "ANY": "остатка блока нет"
    },
    "ladder_head": {
     "ANY": "после {t}"
    },
    "phrase": {
     "ANY": "были на {name} ({sd} SD) или дальше {dir} (свеча M5 дошла до уровня или дальше)"
    },
    "row": {
     "ANY": "дальше {dir} · после {t}"
    },
    "row_none": {
     "ANY": "дальше {dir} · остатка нет"
    },
    "win_row": {
     "ANY": "после среза"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-ORDER": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-ORDER",
   "labels": {
    "R_before_X": {
     "ANY": "сначала глубочайший R, потом максимум X"
    },
    "X_before_R": {
     "ANY": "сначала максимум X, потом глубочайший R"
    },
    "no_period": {
     "ANY": "нет периода: после активации не было ни одной M5"
    },
    "phrase": {
     "ANY": "порядок первых R и X: {t}"
    },
    "same_M5": {
     "ANY": "в одной M5: порядок внутри свечи неизвестен"
    },
    "unknown": {
     "ANY": "неизвестно: событие не определено"
    }
   },
   "value_form": "CATEGORY_SHARES"
  },
  "EST:B-RANGE": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RANGE",
   "labels": {
    "insp": {
     "ANY": "свеча M5 задевала эту полосу у {pct} этих сессий (диапазон, не закрытие)"
    },
    "win_k": {
     "ANY": "поле диапазонов V: свеча M5 задевала полосу; не закрытие"
    },
    "win_row": {
     "ANY": "задевали диапазоном"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-BAND-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-BAND-R",
   "labels": {
    "area_row": {
     "ANY": "{ev} в полосе за всю сессию"
    },
    "area_tip": {
     "ANY": "в полосе за всю сессию"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD"
    },
    "question": {
     "ANY": "свой экстремум в этой полосе · {from} до {end}"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-BAND-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-BAND-X",
   "labels": {
    "area_row": {
     "ANY": "{ev} в полосе за всю сессию"
    },
    "area_tip": {
     "ANY": "в полосе за всю сессию"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD"
    },
    "question": {
     "ANY": "свой экстремум в этой полосе · {from} до {end}"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-DIFF": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-DIFF",
   "labels": {
    "close": {
     "ANY": "R- и X-время близки"
    },
    "k_parts": {
     "ANY": "две отдельные доли N, не части одной сотни"
    },
    "k_sum": {
     "ANY": "две отдельные доли N, не складываются в 100 %"
    },
    "more_R": {
     "ANY": "R-время встречалось в этом окне чаще на {gap} п.п."
    },
    "more_X": {
     "ANY": "X-время встречалось в этом окне чаще на {gap} п.п."
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-JOINT-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-JOINT-R",
   "labels": {},
   "value_form": "CATEGORY_SHARES"
  },
  "EST:B-RX-JOINT-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-JOINT-X",
   "labels": {},
   "value_form": "CATEGORY_SHARES"
  },
  "EST:B-RX-KNOWN-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-KNOWN-R",
   "labels": {
    "row": {
     "ANY": "определено"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-KNOWN-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-KNOWN-X",
   "labels": {
    "row": {
     "ANY": "определено"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-OUTFRAME-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-OUTFRAME-R",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:B-RX-OUTFRAME-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-OUTFRAME-X",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:B-RX-REGION-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-REGION-R",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "mode_cell": {
     "ANY": "{ev} чаще всего в {band} SD"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD в {window}"
    },
    "win_row": {
     "ANY": "в окне"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-REGION-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-REGION-X",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "mode_cell": {
     "ANY": "{ev} чаще всего в {band} SD"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD в {window}"
    },
    "win_row": {
     "ANY": "в окне"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-UNDETERMINED-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-UNDETERMINED-R",
   "labels": {
    "insp_none": {
     "ANY": "нет периода измерения ({pct})"
    },
    "insp_unknown": {
     "ANY": "нет свечи M5 на горизонте ({pct})"
    },
    "note": {
     "ANY": "не рисуется ни по какой цене и времени"
    },
    "or_none": {
     "ANY": " или нет периода"
    },
    "phrase": {
     "ANY": "{name} {ev} не определено (нет свечи M5 на горизонте{or_none}); на графике не рисуется"
    },
    "row": {
     "ANY": "{ev} не определено · нет свечи M5"
    },
    "total": {
     "ANY": "этих сессий — {name} {ev} не определено"
    },
    "win_none": {
     "ANY": "нет периода"
    },
    "win_unknown": {
     "ANY": "неизвестно"
    },
    "win_unknown_k": {
     "ANY": "нет свечи M5 на горизонте"
    },
    "zone_none": {
     "ANY": "нет периода у {pct}"
    },
    "zone_unknown": {
     "ANY": "неизвестно у {pct}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-UNDETERMINED-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-UNDETERMINED-X",
   "labels": {
    "insp_none": {
     "ANY": "нет периода измерения ({pct})"
    },
    "insp_unknown": {
     "ANY": "нет свечи M5 на горизонте ({pct})"
    },
    "note": {
     "ANY": "не рисуется ни по какой цене и времени"
    },
    "or_none": {
     "ANY": " или нет периода"
    },
    "phrase": {
     "ANY": "{name} {ev} не определено (нет свечи M5 на горизонте{or_none}); на графике не рисуется"
    },
    "row": {
     "ANY": "{ev} не определено · нет свечи M5"
    },
    "total": {
     "ANY": "этих сессий — {name} {ev} не определено"
    },
    "win_none": {
     "ANY": "нет периода"
    },
    "win_unknown": {
     "ANY": "неизвестно"
    },
    "win_unknown_k": {
     "ANY": "нет свечи M5 на горизонте"
    },
    "zone_none": {
     "ANY": "нет периода у {pct}"
    },
    "zone_unknown": {
     "ANY": "неизвестно у {pct}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-WINDOW-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-WINDOW-R",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в {window}"
    },
    "question": {
     "ANY": "в эти 15 минут свой экстремум поставили"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    },
    "win_row": {
     "ANY": "в окне"
    },
    "zone_question": {
     "ANY": "в окне {window} свой экстремум поставили"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-WINDOW-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-RX-WINDOW-X",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в {window}"
    },
    "question": {
     "ANY": "в эти 15 минут свой экстремум поставили"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    },
    "win_row": {
     "ANY": "в окне"
    },
    "zone_question": {
     "ANY": "в окне {window} свой экстремум поставили"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-VISIT-FULL": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-VISIT-FULL",
   "labels": {
    "insp": {
     "ANY": "заходили в полосу · вся сессия"
    },
    "phrase": {
     "ANY": "заходили в полосу {band} SD (свеча M5 задевала её)"
    },
    "row": {
     "ANY": "заходили в полосу · вся сессия"
    },
    "win_full": {
     "ANY": "вся сессия"
    },
    "win_row": {
     "ANY": "заходили"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-VISIT-REST": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-VISIT-REST",
   "labels": {
    "insp": {
     "ANY": "заходили · после {t}"
    },
    "phrase": {
     "ANY": "заходили в полосу {band} SD (свеча M5 задевала её)"
    },
    "row": {
     "ANY": "заходили в полосу · после {t}"
    },
    "row_none": {
     "ANY": "заходили в полосу · остатка нет"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-ZONE-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-ZONE-R",
   "labels": {
    "apex": {
     "ANY": "вершина"
    },
    "apex_v": {
     "ANY": "клетка {band} SD × {window}"
    },
    "area": {
     "ANY": "область"
    },
    "area_k": {
     "ANY": "рамка {band} SD × {window}; членство — сами клетки"
    },
    "area_v": {
     "ANY": "{n} клеток 0,1 SD × 15 мин"
    },
    "k": {
     "ANY": "шаг доли {step}; неизвестно у {unknown}, нет периода у {none}; вне зон {residual}"
    },
    "none": {
     "ANY": "зон нет: ни одна область не набрала минимальной поддержки"
    },
    "phrase": {
     "ANY": "{name} {ev} в зоне {label} (её точная область в {band} SD × {window}, не весь прямоугольник)"
    },
    "row": {
     "ANY": "доля этих сессий"
    },
    "share": {
     "ANY": "этих сессий в этой зоне"
    },
    "sub": {
     "ANY": "{band} SD · {status}"
    },
    "zone": {
     "ANY": "зона"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-ZONE-RESIDUAL-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-ZONE-RESIDUAL-R",
   "labels": {
    "phrase": {
     "ANY": "{name} {ev} вне зон (остаток распределения)"
    },
    "row": {
     "ANY": "{ev} вне зон"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-ZONE-RESIDUAL-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-ZONE-RESIDUAL-X",
   "labels": {
    "phrase": {
     "ANY": "{name} {ev} вне зон (остаток распределения)"
    },
    "row": {
     "ANY": "{ev} вне зон"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-ZONE-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-B-ZONE-X",
   "labels": {
    "apex": {
     "ANY": "вершина"
    },
    "apex_v": {
     "ANY": "клетка {band} SD × {window}"
    },
    "area": {
     "ANY": "область"
    },
    "area_k": {
     "ANY": "рамка {band} SD × {window}; членство — сами клетки"
    },
    "area_v": {
     "ANY": "{n} клеток 0,1 SD × 15 мин"
    },
    "k": {
     "ANY": "шаг доли {step}; неизвестно у {unknown}, нет периода у {none}; вне зон {residual}"
    },
    "none": {
     "ANY": "зон нет: ни одна область не набрала минимальной поддержки"
    },
    "phrase": {
     "ANY": "{name} {ev} в зоне {label} (её точная область в {band} SD × {window}, не весь прямоугольник)"
    },
    "row": {
     "ANY": "доля этих сессий"
    },
    "share": {
     "ANY": "этих сессий в этой зоне"
    },
    "sub": {
     "ANY": "{band} SD · {status}"
    },
    "zone": {
     "ANY": "зона"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-BOOT-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-ZD-BOOT-R",
   "labels": {
    "row": {
     "ANY": "пересэмплирование"
    },
    "text": {
     "ANY": "в среднем {mean}, не меньше 0,5 — в {share} из {of} повторов"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-BOOT-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-ZD-BOOT-X",
   "labels": {
    "row": {
     "ANY": "пересэмплирование"
    },
    "text": {
     "ANY": "в среднем {mean}, не меньше 0,5 — в {share} из {of} повторов"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-GRID-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-ZD-GRID-R",
   "labels": {
    "k": {
     "ANY": "Жаккар множеств сессий; 1 — та же зона"
    },
    "row": {
     "ANY": "сдвиг сетки"
    },
    "text": {
     "ANY": "те же сессии на 0,05 SD — {g1}, на 5 мин — {g2}, на 10 мин — {g3}"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-GRID-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-ZD-GRID-X",
   "labels": {
    "k": {
     "ANY": "Жаккар множеств сессий; 1 — та же зона"
    },
    "row": {
     "ANY": "сдвиг сетки"
    },
    "text": {
     "ANY": "те же сессии на 0,05 SD — {g1}, на 5 мин — {g2}, на 10 мин — {g3}"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-NULL-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-ZD-NULL-R",
   "labels": {
    "k": {
     "ANY": "различим с {mde} п.п."
    },
    "na": {
     "ANY": "не считается: {reason}"
    },
    "row": {
     "ANY": "путь без направления"
    },
    "text": {
     "ANY": "реальные {p_real}, без направления {p_null} · избыток {excess} п.п."
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-NULL-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:TP-ZD-NULL-X",
   "labels": {
    "k": {
     "ANY": "различим с {mde} п.п."
    },
    "na": {
     "ANY": "не считается: {reason}"
    },
    "row": {
     "ANY": "путь без направления"
    },
    "text": {
     "ANY": "реальные {p_real}, без направления {p_null} · избыток {excess} п.п."
    }
   },
   "value_form": "POINT"
  }
 },
 "edition": "DR-LAB-SC-1.1",
 "estimands": {
  "EST:B-CLOCK-PEAK-R": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "zone_id",
    "b",
    "past",
    "cut"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-CLOCK-PEAK-X": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "zone_id",
    "b",
    "past",
    "cut"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-CLOCK-R": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "zone_id",
    "part",
    "cut"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-CLOCK-X": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "zone_id",
    "part",
    "cut"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-CLOSE": {
   "measure": "SHARE",
   "params": [
    "j",
    "k0",
    "k1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-CLOSE-MISSING": {
   "measure": "SHARE",
   "params": [
    "j"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-CLOSE-PREACT": {
   "measure": "SHARE",
   "params": [
    "j"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-CROSS-FULL": {
   "measure": "SHARE",
   "params": [
    "a",
    "b",
    "up"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "BINARY_BOUNDS_OVER_D"
  },
  "EST:B-DR": {
   "measure": "CATEGORY_SHARES",
   "params": [
    "category"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-LEVEL-FULL": {
   "measure": "SHARE",
   "params": [
    "a",
    "b",
    "up"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "BINARY_BOUNDS_OVER_D"
  },
  "EST:B-LEVEL-REST": {
   "measure": "SHARE",
   "params": [
    "a",
    "b",
    "up",
    "cut"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "BINARY_BOUNDS_OVER_D"
  },
  "EST:B-ORDER": {
   "measure": "CATEGORY_SHARES",
   "params": [
    "category"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RANGE": {
   "measure": "SHARE",
   "params": [
    "j",
    "k"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-BAND-R": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-BAND-X": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-DIFF": {
   "measure": "SHARE_DIFFERENCE",
   "params": [
    "k0",
    "k1",
    "b0",
    "b1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-JOINT-R": {
   "measure": "DISTRIBUTION",
   "params": [],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-JOINT-X": {
   "measure": "DISTRIBUTION",
   "params": [],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-KNOWN-R": {
   "measure": "SHARE",
   "params": [],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-KNOWN-X": {
   "measure": "SHARE",
   "params": [],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-OUTFRAME-R": {
   "measure": "SHARE",
   "params": [
    "side",
    "k0",
    "k1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-OUTFRAME-X": {
   "measure": "SHARE",
   "params": [
    "side",
    "k0",
    "k1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-REGION-R": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "b0",
    "b1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-REGION-X": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "b0",
    "b1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-UNDETERMINED-R": {
   "measure": "SHARE",
   "params": [
    "part"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-UNDETERMINED-X": {
   "measure": "SHARE",
   "params": [
    "part"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-WINDOW-R": {
   "measure": "SHARE",
   "params": [
    "b0",
    "b1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-RX-WINDOW-X": {
   "measure": "SHARE",
   "params": [
    "b0",
    "b1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-VISIT-FULL": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "BINARY_BOUNDS_OVER_D"
  },
  "EST:B-VISIT-REST": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "cut"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "BINARY_BOUNDS_OVER_D"
  },
  "EST:B-ZONE-R": {
   "measure": "SHARE",
   "params": [
    "zone_id"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-ZONE-RESIDUAL-R": {
   "measure": "SHARE",
   "params": [],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-ZONE-RESIDUAL-X": {
   "measure": "SHARE",
   "params": [],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:B-ZONE-X": {
   "measure": "SHARE",
   "params": [
    "zone_id"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:N-DELTA-GE-R": {
   "measure": "THRESHOLD_SHARES",
   "params": [
    "threshold",
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-DELTA-KNOWN-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:N-DELTA-GE-X": {
   "measure": "THRESHOLD_SHARES",
   "params": [
    "threshold",
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-DELTA-KNOWN-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:N-DELTA-Q-R": {
   "measure": "QUANTILES",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-DELTA-KNOWN-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:N-DELTA-Q-X": {
   "measure": "QUANTILES",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-DELTA-KNOWN-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:N-IF-NEW-R": {
   "measure": "QUANTILES",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-NEW-YES-DELTA-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:N-IF-NEW-X": {
   "measure": "QUANTILES",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-NEW-YES-DELTA-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:N-NEW-R": {
   "measure": "SHARE",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-ELIGIBLE-1",
    "CS:NOW-MATCH-M1-1",
    "CS:NOW-MATCH-M2-1",
    "CS:NOW-MATCH-M3-1"
   ],
   "unknown": "POINT_AMONG_KNOWN_WITH_BOUNDS"
  },
  "EST:N-NEW-X": {
   "measure": "SHARE",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-ELIGIBLE-1",
    "CS:NOW-MATCH-M1-1",
    "CS:NOW-MATCH-M2-1",
    "CS:NOW-MATCH-M3-1"
   ],
   "unknown": "POINT_AMONG_KNOWN_WITH_BOUNDS"
  },
  "EST:N-NO-NEW-R": {
   "measure": "SHARE",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-ELIGIBLE-1",
    "CS:NOW-MATCH-M1-1",
    "CS:NOW-MATCH-M2-1",
    "CS:NOW-MATCH-M3-1"
   ],
   "unknown": "POINT_AMONG_KNOWN_WITH_BOUNDS"
  },
  "EST:N-NO-NEW-X": {
   "measure": "SHARE",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-ELIGIBLE-1",
    "CS:NOW-MATCH-M1-1",
    "CS:NOW-MATCH-M2-1",
    "CS:NOW-MATCH-M3-1"
   ],
   "unknown": "POINT_AMONG_KNOWN_WITH_BOUNDS"
  },
  "EST:N-TIME-R": {
   "measure": "TIME_TO_EVENT_QUANTILES",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-NEW-YES-TAU-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:N-TIME-X": {
   "measure": "TIME_TO_EVENT_QUANTILES",
   "params": [
    "set",
    "role",
    "cut"
   ],
   "profile": "PROFILE:NOW-1.0",
   "q4": [
    "CS:NOW-NEW-YES-TAU-1"
   ],
   "unknown": "AMONG_KNOWN_COMPONENT_WITH_COUNTS"
  },
  "EST:TP-DR-AT-DEPTH": {
   "measure": "CATEGORY_SHARES",
   "params": [
    "cut",
    "category"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:TP-DEPTH-AT-CUT-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:TP-MASS-R": {
   "measure": "SHARE",
   "params": [
    "k0",
    "k1",
    "b0",
    "b1",
    "part",
    "not_bands"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1"
   ],
   "unknown": "UNKNOWN_KEPT_IN_N_NO_COORDINATE"
  },
  "EST:ZD-BOOT-R": {
   "measure": "STABILITY_INDEX",
   "params": [
    "zone_id",
    "statistic"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "NOT_APPLICABLE"
  },
  "EST:ZD-BOOT-X": {
   "measure": "STABILITY_INDEX",
   "params": [
    "zone_id",
    "statistic"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "NOT_APPLICABLE"
  },
  "EST:ZD-GRID-R": {
   "measure": "STABILITY_INDEX",
   "params": [
    "zone_id",
    "shift"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "NOT_APPLICABLE"
  },
  "EST:ZD-GRID-X": {
   "measure": "STABILITY_INDEX",
   "params": [
    "zone_id",
    "shift"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "NOT_APPLICABLE"
  },
  "EST:ZD-NULL-R": {
   "measure": "STABILITY_INDEX",
   "params": [
    "zone_id",
    "statistic"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "NOT_APPLICABLE"
  },
  "EST:ZD-NULL-X": {
   "measure": "STABILITY_INDEX",
   "params": [
    "zone_id",
    "statistic"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:F-CONF-1",
    "CS:F-CONF-ALL-1",
    "CS:F-BREAK-1",
    "CS:F-BREAK-ALL-1",
    "CS:TP-TRUE-1",
    "CS:TP-WINDOW-1"
   ],
   "unknown": "NOT_APPLICABLE"
  },
  "EST:ZM3-STUDY": {
   "measure": "SHARE",
   "params": [
    "block_event"
   ],
   "profile": "PROFILE:BASE-24",
   "q4": [
    "CS:ZM3-STUDY-1"
   ],
   "unknown": "NOT_APPLICABLE"
  }
 },
 "facts": {
  "FF:HISTORY-CLOCK": {
   "labels": {
    "empty": {
     "ANY": "у этой базовой семьи все события зоны по часам уже были раньше; это не делает зону логически невозможной сегодня"
    }
   },
   "record": "HistoryClockAssessment"
  },
  "FF:MEMBER": {
   "labels": {
    "dr_broken": {
     "ANY": "DR сломан {t}"
    },
    "dr_broken_unknown_t": {
     "ANY": "(время первого слома неизвестно)"
    },
    "dr_held": {
     "ANY": "DR удержался до {end}"
    },
    "dr_unknown": {
     "ANY": "исход DR неизвестен"
    },
    "foot": {
     "ANY": "{act} {t} · события {from} до {end}"
    },
    "head": {
     "ANY": "Сессия семьи · {date}"
    },
    "order_no_period": {
     "ANY": "порядок не определён: нет периода"
    },
    "order_r": {
     "ANY": "первая глубочайшая точка была раньше первого максимума; глубочайшая цена повторялась и позже"
    },
    "order_r_all": {
     "ANY": "первая глубочайшая точка была раньше первого максимума расширения"
    },
    "order_same": {
     "ANY": "R и X в одной M5: порядок внутри свечи неизвестен"
    },
    "order_unknown": {
     "ANY": "порядок неизвестен: событие не определено"
    },
    "order_x": {
     "ANY": "первый максимум расширения был раньше глубочайшей точки; он повторялся и позже"
    },
    "order_x_all": {
     "ANY": "максимум расширения был раньше глубочайшей точки и после неё не повторялся"
    },
    "panel_act": {
     "ANY": "{act} {t}"
    },
    "panel_dr_broken": {
     "ANY": "DR сломан {t}"
    },
    "panel_head": {
     "ANY": "Сессия семьи"
    },
    "same": {
     "ANY": "и ещё {n} в этой точке"
    },
    "ties": {
     "ANY": "(та же цена ещё {n} раз)"
    },
    "unknown": {
     "ANY": "неизвестно"
    },
    "win_broken": {
     "ANY": "сломан {t}"
    },
    "win_dr_unknown": {
     "ANY": "неизвестно"
    },
    "win_held": {
     "ANY": "удержался до {end}"
    },
    "win_missing": {
     "ANY": "нет свечей"
    },
    "win_missing_v": {
     "ANY": "{n} M5 на горизонте"
    },
    "win_order": {
     "ANY": "порядок"
    },
    "win_same_price": {
     "ANY": " · та же цена ещё {times}"
    }
   },
   "record": "OutcomeRecord"
  },
  "FF:PASSPORT-VIEW": {
   "labels": {
    "act": {
     "BRK": "слом",
     "CONF": "подтверждение"
    },
    "act_gen": {
     "BRK": "слома",
     "CONF": "подтверждения"
    },
    "at_act": {
     "BRK": "сломе",
     "CONF": "подтверждении"
    },
    "at_act_dr": {
     "BRK": "сломе DR",
     "CONF": "подтверждении"
    },
    "dir_down": {
     "BRK": "против слома",
     "CONF": "против подтверждения"
    },
    "dir_up": {
     "BRK": "по слому",
     "CONF": "по подтверждению"
    },
    "from": {
     "BRK": "от своего слома",
     "CONF": "от своего подтверждения"
    },
    "horizon": {
     "ANY": "{from} до {end}"
    },
    "horizon_after": {
     "ANY": "после {t} до {end}"
    },
    "horizon_none": {
     "ANY": "остатка блока нет"
    },
    "name_R": {
     "BRK": "Откат против слома",
     "CONF": "Откат"
    },
    "name_X": {
     "BRK": "Продолжение слома",
     "CONF": "Продолжение"
    },
    "sentence": {
     "ANY": "семьи — {phrase} · {horizon}"
    },
    "sentence_c1": {
     "ANY": "этих сессий — {phrase} · {horizon}"
    },
    "title_unknown": {
     "ANY": " · неизвестно у {pct} семьи"
    },
    "what_R": {
     "BRK": "самая глубокая точка против слома",
     "CONF": "самая глубокая точка против подтверждения"
    },
    "what_X": {
     "BRK": "самая дальняя точка по слому",
     "CONF": "самая дальняя точка по подтверждению"
    },
    "win_bound": {
     "ANY": "граница: до {pct}"
    },
    "win_event": {
     "ANY": "событие"
    },
    "win_horizon": {
     "ANY": "горизонт"
    },
    "win_level": {
     "ANY": "уровень"
    },
    "win_level_k": {
     "ANY": "точно u = {u} ширины IDR от края"
    },
    "win_price": {
     "ANY": "цена"
    },
    "win_share": {
     "ANY": "доля"
    },
    "win_time": {
     "ANY": "время"
    },
    "win_unknown": {
     "ANY": "неизвестно"
    }
   },
   "record": "StatisticalResultBundle"
  },
  "FF:SESSION": {
   "labels": {},
   "record": "StrategySessionRecord"
  },
  "FF:SHARE-STEP": {
   "labels": {
    "denominator": {
     "ANY": "знаменатель"
    },
    "denominator_v": {
     "ANY": "вся семья, шаг доли {step}"
    },
    "foot": {
     "ANY": "доля всей семьи · {from} до {end} · шаг доли {step}"
    },
    "foot_fixed": {
     "ANY": " · зафиксирован при {event} {t}"
    },
    "foot_time": {
     "ANY": " · время — открытие первой M5, где достигнута цена"
    },
    "foot_zone": {
     "ANY": " · не шанс на сегодня"
    },
    "head_title": {
     "ANY": "Слепок зафиксирован при {event} {t} и за день не меняется. Все проценты — доли всей семьи, шаг доли {step}. История {history}, только дни раньше {cutoff}. Слепок {snapshot} · семья {family} · {semantics}."
    },
    "step": {
     "ANY": "шаг доли"
    }
   },
   "record": "CaseSetSnapshot"
  },
  "FF:TODAY-LEVEL": {
   "labels": {
    "area": {
     "ANY": "сегодня: {at_act}{fact}"
    },
    "area_at_act": {
     "ANY": "закрытие {act} было в полосе; "
    },
    "area_hit": {
     "ANY": "закрытая M5 {window} заходила в полосу"
    },
    "area_miss": {
     "ANY": "закрытые M5 после {t} в полосу не заходили"
    },
    "column": {
     "ANY": "сегодня на этой M5: закрытие {sd} SD · {price}"
    },
    "level": {
     "ANY": "сегодня: {at_act}{fact}"
    },
    "level_at_act": {
     "ANY": "уже за уровнем в момент {act}; "
    },
    "level_hit": {
     "ANY": "закрытая M5 {window} дошла до уровня"
    },
    "level_miss": {
     "ANY": "закрытые M5 после {t} до уровня не доходили"
    },
    "taken": {
     "ANY": " · взят в {t}"
    }
   },
   "record": "PrefixState"
  },
  "FF:TODAY-PREFIX": {
   "labels": {
    "line": {
     "BRK": "сегодня пока: против слома {r} SD в {rt} · по слому {x} SD в {xt}",
     "CONF": "сегодня пока: глубже всего {r} SD в {rt} · дальше всего {x} SD в {xt}"
    },
    "title": {
     "ANY": "Наблюдённые закрытые свечи сегодняшнего дня после {act} до среза; не окончательные значения"
    }
   },
   "record": "PrefixState"
  },
  "FF:TODAY-Z": {
   "labels": {
    "HOLDS": {
     "ANY": "держится"
    },
    "IMPOSSIBLE": {
     "ANY": "невозможна"
    },
    "POSSIBLE": {
     "ANY": "возможна"
    },
    "STATUS_UNKNOWN": {
     "ANY": "неизвестно: нет свечи M5"
    },
    "band_dead": {
     "ANY": "сегодня {ev} здесь уже невозможен: {why}"
    },
    "k": {
     "ANY": "по сегодняшнему экстремуму после {act} и времени; не вероятность"
    },
    "passed": {
     "ANY": " прошло"
    },
    "row": {
     "ANY": "сегодня"
    },
    "why_R": {
     "ANY": "сегодняшний откат уже глубже"
    },
    "why_X": {
     "ANY": "сегодняшнее продолжение уже дальше"
    },
    "win": {
     "ANY": "окно зоны {window}"
    },
    "win_ahead": {
     "ANY": "окно зоны {window} · ещё не началось"
    },
    "win_dead": {
     "ANY": "окно зоны {window} · сегодня зона уже невозможна"
    },
    "win_holds": {
     "ANY": "окно зоны {window}{passed} · сегодняшний {ev} сейчас в этой зоне"
    },
    "win_open": {
     "ANY": "окно зоны {window} · действует ещё {left} мин"
    },
    "win_over": {
     "ANY": "окно зоны {window} закончилось"
    }
   },
   "record": "ReachabilityAssessment"
  }
 },
 "forms": {
  "EST:B-CLOCK-PEAK-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CLOCK-PEAK-R",
   "labels": {
    "band_ahead": {
     "ANY": "у семьи впереди · пик {ev} в полосе: {window} · {pct} семьи"
    },
    "band_past": {
     "ANY": "уже прошло · пик {ev} в полосе: {window} · {pct} семьи"
    },
    "zone_ahead": {
     "ANY": "у семьи впереди · пиковые 15 минут {window} · {pct} семьи"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOCK-PEAK-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CLOCK-PEAK-X",
   "labels": {
    "band_ahead": {
     "ANY": "у семьи впереди · пик {ev} в полосе: {window} · {pct} семьи"
    },
    "band_past": {
     "ANY": "уже прошло · пик {ev} в полосе: {window} · {pct} семьи"
    },
    "zone_ahead": {
     "ANY": "у семьи впереди · пиковые 15 минут {window} · {pct} семьи"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOCK-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CLOCK-R",
   "labels": {
    "earlier": {
     "ANY": "у семьи раньше {t}"
    },
    "later": {
     "ANY": "у семьи позже {t}"
    },
    "title": {
     "ANY": "История похожих сессий по часам дня, не сегодняшний путь цены"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOCK-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CLOCK-X",
   "labels": {
    "earlier": {
     "ANY": "у семьи раньше {t}"
    },
    "later": {
     "ANY": "у семьи позже {t}"
    },
    "title": {
     "ANY": "История похожих сессий по часам дня, не сегодняшний путь цены"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOSE": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CLOSE",
   "labels": {
    "col": {
     "ANY": "колонка"
    },
    "col_v": {
     "ANY": "закрытия семьи на этой M5; своя сотня процентов"
    },
    "horizon": {
     "ANY": "на пятиминутке {m5}"
    },
    "legend_a": {
     "ANY": "впереди: реже"
    },
    "legend_b": {
     "ANY": "чаще   ·   {min}…{max} из {N} на M5"
    },
    "phrase": {
     "ANY": "закрытие M5 в полосе {band} SD"
    },
    "profile_n": {
     "ANY": "{n} из {N} · {pct}"
    },
    "profile_past": {
     "ANY": "было "
    },
    "profile_t": {
     "ANY": "{past}{window}"
    },
    "row": {
     "ANY": "закрылись в {band} SD"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOSE-MISSING": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CLOSE-MISSING",
   "labels": {
    "col": {
     "ANY": "нет свечи у {pct} семьи"
    },
    "phrase": {
     "ANY": "нет свечи на этой M5 (неизвестно / рынок закрыт)"
    },
    "row": {
     "ANY": "нет свечи · неизвестно"
    },
    "unk": {
     "ANY": "семьи — нет свечи на M5 {m5} (неизвестно / рынок закрыт)"
    },
    "win_row": {
     "ANY": "нет свечи"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CLOSE-PREACT": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CLOSE-PREACT",
   "labels": {
    "note": {
     "ANY": "из них ещё до своего {act}: {pct}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-CROSS-FULL": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-CROSS-FULL",
   "labels": {
    "phrase": {
     "ANY": "пересекали {name} свечой M5 (минимум ≤ уровня ≤ максимум)"
    },
    "win_k": {
     "ANY": "другое событие: минимум ≤ уровня ≤ максимум одной M5"
    },
    "win_row": {
     "ANY": "пересекали свечой"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-DR": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-DR",
   "labels": {
    "broken": {
     "ANY": "сломан"
    },
    "head": {
     "ANY": "DR до {end}"
    },
    "head_r": {
     "ANY": "доля всей семьи"
    },
    "held": {
     "ANY": "удержался"
    },
    "none": {
     "ANY": "нет периода"
    },
    "phrase": {
     "ANY": "DR {cat} ({what})"
    },
    "unknown": {
     "ANY": "неизвестно"
    },
    "what_broken": {
     "ANY": "закрытие M5 за своим противоположным DR (тень не считается; возврат не отменяет)"
    },
    "what_held": {
     "ANY": "ни одно закрытие M5 не ушло за свой противоположный DR до {end}"
    },
    "what_none": {
     "ANY": "после подтверждения до конца блока не было ни одной M5"
    },
    "what_unknown": {
     "ANY": "нет свечи M5 на горизонте и слома до неё не видно"
    },
    "win_cat": {
     "ANY": "категория"
    },
    "win_head": {
     "ANY": "Исход DR"
    },
    "win_horizon": {
     "ANY": "горизонт"
    },
    "win_rule": {
     "ANY": "правило"
    },
    "win_rule_v": {
     "ANY": "закрытие M5 строго за своим противоположным DR; тень и равенство не ломают; слом не отменяется возвратом"
    },
    "win_share": {
     "ANY": "доля"
    }
   },
   "value_form": "CATEGORY_SHARES"
  },
  "EST:B-LEVEL-FULL": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-LEVEL-FULL",
   "labels": {
    "ladder_head": {
     "ANY": "вся сессия"
    },
    "phrase": {
     "ANY": "были на {name} ({sd} SD) или дальше {dir} (свеча M5 дошла до уровня или дальше)"
    },
    "row": {
     "ANY": "дальше {dir} · вся сессия"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-LEVEL-REST": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-LEVEL-REST",
   "labels": {
    "horizon_none": {
     "ANY": "остатка блока нет"
    },
    "ladder_head": {
     "ANY": "после {t}"
    },
    "phrase": {
     "ANY": "были на {name} ({sd} SD) или дальше {dir} (свеча M5 дошла до уровня или дальше)"
    },
    "row": {
     "ANY": "дальше {dir} · после {t}"
    },
    "row_none": {
     "ANY": "дальше {dir} · остатка нет"
    },
    "win_row": {
     "ANY": "после среза"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-ORDER": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-ORDER",
   "labels": {
    "R_before_X": {
     "ANY": "сначала глубочайший R, потом максимум X"
    },
    "X_before_R": {
     "ANY": "сначала максимум X, потом глубочайший R"
    },
    "no_period": {
     "ANY": "нет периода: после активации не было ни одной M5"
    },
    "phrase": {
     "ANY": "порядок первых R и X: {t}"
    },
    "same_M5": {
     "ANY": "в одной M5: порядок внутри свечи неизвестен"
    },
    "unknown": {
     "ANY": "неизвестно: событие не определено"
    }
   },
   "value_form": "CATEGORY_SHARES"
  },
  "EST:B-RANGE": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RANGE",
   "labels": {
    "insp": {
     "ANY": "свеча M5 задевала эту полосу у {pct} семьи (диапазон, не закрытие)"
    },
    "win_k": {
     "ANY": "поле диапазонов V: свеча M5 задевала полосу; не закрытие"
    },
    "win_row": {
     "ANY": "задевали диапазоном"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-BAND-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-BAND-R",
   "labels": {
    "area_row": {
     "ANY": "{ev} в полосе за всю сессию"
    },
    "area_tip": {
     "ANY": "в полосе за всю сессию"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD"
    },
    "question": {
     "ANY": "свой экстремум в этой полосе · {from} до {end}"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-BAND-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-BAND-X",
   "labels": {
    "area_row": {
     "ANY": "{ev} в полосе за всю сессию"
    },
    "area_tip": {
     "ANY": "в полосе за всю сессию"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD"
    },
    "question": {
     "ANY": "свой экстремум в этой полосе · {from} до {end}"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-DIFF": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-DIFF",
   "labels": {
    "close": {
     "ANY": "R- и X-время близки"
    },
    "k_parts": {
     "ANY": "две отдельные доли N, не части одной сотни"
    },
    "k_sum": {
     "ANY": "две отдельные доли N, не складываются в 100 %"
    },
    "more_R": {
     "ANY": "R-время встречалось в этом окне чаще на {gap} п.п."
    },
    "more_X": {
     "ANY": "X-время встречалось в этом окне чаще на {gap} п.п."
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-JOINT-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-JOINT-R",
   "labels": {},
   "value_form": "CATEGORY_SHARES"
  },
  "EST:B-RX-JOINT-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-JOINT-X",
   "labels": {},
   "value_form": "CATEGORY_SHARES"
  },
  "EST:B-RX-KNOWN-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-KNOWN-R",
   "labels": {
    "row": {
     "ANY": "определено"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-KNOWN-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-KNOWN-X",
   "labels": {
    "row": {
     "ANY": "определено"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-OUTFRAME-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-OUTFRAME-R",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:B-RX-OUTFRAME-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-OUTFRAME-X",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:B-RX-REGION-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-REGION-R",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "mode_cell": {
     "ANY": "{ev} чаще всего в {band} SD"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD в {window}"
    },
    "win_row": {
     "ANY": "в окне"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-REGION-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-REGION-X",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "mode_cell": {
     "ANY": "{ev} чаще всего в {band} SD"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в полосе {band} SD в {window}"
    },
    "win_row": {
     "ANY": "в окне"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-UNDETERMINED-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-UNDETERMINED-R",
   "labels": {
    "insp_none": {
     "ANY": "нет периода измерения ({pct})"
    },
    "insp_unknown": {
     "ANY": "нет свечи M5 на горизонте ({pct})"
    },
    "note": {
     "ANY": "не рисуется ни по какой цене и времени"
    },
    "or_none": {
     "ANY": " или нет периода"
    },
    "phrase": {
     "ANY": "{name} {ev} не определено (нет свечи M5 на горизонте{or_none}); на графике не рисуется"
    },
    "row": {
     "ANY": "{ev} не определено · нет свечи M5"
    },
    "total": {
     "ANY": "семьи — {name} {ev} не определено"
    },
    "win_none": {
     "ANY": "нет периода"
    },
    "win_unknown": {
     "ANY": "неизвестно"
    },
    "win_unknown_k": {
     "ANY": "нет свечи M5 на горизонте"
    },
    "zone_none": {
     "ANY": "нет периода у {pct}"
    },
    "zone_unknown": {
     "ANY": "неизвестно у {pct}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-UNDETERMINED-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-UNDETERMINED-X",
   "labels": {
    "insp_none": {
     "ANY": "нет периода измерения ({pct})"
    },
    "insp_unknown": {
     "ANY": "нет свечи M5 на горизонте ({pct})"
    },
    "note": {
     "ANY": "не рисуется ни по какой цене и времени"
    },
    "or_none": {
     "ANY": " или нет периода"
    },
    "phrase": {
     "ANY": "{name} {ev} не определено (нет свечи M5 на горизонте{or_none}); на графике не рисуется"
    },
    "row": {
     "ANY": "{ev} не определено · нет свечи M5"
    },
    "total": {
     "ANY": "семьи — {name} {ev} не определено"
    },
    "win_none": {
     "ANY": "нет периода"
    },
    "win_unknown": {
     "ANY": "неизвестно"
    },
    "win_unknown_k": {
     "ANY": "нет свечи M5 на горизонте"
    },
    "zone_none": {
     "ANY": "нет периода у {pct}"
    },
    "zone_unknown": {
     "ANY": "неизвестно у {pct}"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-WINDOW-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-WINDOW-R",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в {window}"
    },
    "question": {
     "ANY": "в эти 15 минут свой экстремум поставили"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    },
    "win_row": {
     "ANY": "в окне"
    },
    "zone_question": {
     "ANY": "в окне {window} свой экстремум поставили"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-RX-WINDOW-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-RX-WINDOW-X",
   "labels": {
    "area_row": {
     "ANY": "{ev} в выбранном окне"
    },
    "area_tip": {
     "ANY": "в выбранном окне"
    },
    "phrase": {
     "ANY": "{name} {ev} ({what}) в {window}"
    },
    "question": {
     "ANY": "в эти 15 минут свой экстремум поставили"
    },
    "two_row": {
     "ANY": "{ev} · {name}"
    },
    "win_row": {
     "ANY": "в окне"
    },
    "zone_question": {
     "ANY": "в окне {window} свой экстремум поставили"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-VISIT-FULL": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-VISIT-FULL",
   "labels": {
    "insp": {
     "ANY": "заходили в полосу · вся сессия"
    },
    "phrase": {
     "ANY": "заходили в полосу {band} SD (свеча M5 задевала её)"
    },
    "row": {
     "ANY": "заходили в полосу · вся сессия"
    },
    "win_full": {
     "ANY": "вся сессия"
    },
    "win_row": {
     "ANY": "заходили"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-VISIT-REST": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-VISIT-REST",
   "labels": {
    "insp": {
     "ANY": "заходили · после {t}"
    },
    "phrase": {
     "ANY": "заходили в полосу {band} SD (свеча M5 задевала её)"
    },
    "row": {
     "ANY": "заходили в полосу · после {t}"
    },
    "row_none": {
     "ANY": "заходили в полосу · остатка нет"
    }
   },
   "value_form": "BOUNDS_IF_UNKNOWN"
  },
  "EST:B-ZONE-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-ZONE-R",
   "labels": {
    "apex": {
     "ANY": "вершина"
    },
    "apex_v": {
     "ANY": "клетка {band} SD × {window}"
    },
    "area": {
     "ANY": "область"
    },
    "area_k": {
     "ANY": "рамка {band} SD × {window}; членство — сами клетки"
    },
    "area_v": {
     "ANY": "{n} клеток 0,1 SD × 15 мин"
    },
    "k": {
     "ANY": "шаг доли {step}; неизвестно у {unknown}, нет периода у {none}; вне зон {residual}"
    },
    "none": {
     "ANY": "зон нет: ни одна область не набрала минимальной поддержки"
    },
    "phrase": {
     "ANY": "{name} {ev} в зоне {label} (её точная область в {band} SD × {window}, не весь прямоугольник)"
    },
    "row": {
     "ANY": "доля семьи"
    },
    "share": {
     "ANY": "семьи в этой зоне"
    },
    "sub": {
     "ANY": "{band} SD · {status}"
    },
    "zone": {
     "ANY": "зона"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-ZONE-RESIDUAL-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-ZONE-RESIDUAL-R",
   "labels": {
    "phrase": {
     "ANY": "{name} {ev} вне зон (остаток распределения)"
    },
    "row": {
     "ANY": "{ev} вне зон"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-ZONE-RESIDUAL-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-ZONE-RESIDUAL-X",
   "labels": {
    "phrase": {
     "ANY": "{name} {ev} вне зон (остаток распределения)"
    },
    "row": {
     "ANY": "{ev} вне зон"
    }
   },
   "value_form": "POINT"
  },
  "EST:B-ZONE-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:B-ZONE-X",
   "labels": {
    "apex": {
     "ANY": "вершина"
    },
    "apex_v": {
     "ANY": "клетка {band} SD × {window}"
    },
    "area": {
     "ANY": "область"
    },
    "area_k": {
     "ANY": "рамка {band} SD × {window}; членство — сами клетки"
    },
    "area_v": {
     "ANY": "{n} клеток 0,1 SD × 15 мин"
    },
    "k": {
     "ANY": "шаг доли {step}; неизвестно у {unknown}, нет периода у {none}; вне зон {residual}"
    },
    "none": {
     "ANY": "зон нет: ни одна область не набрала минимальной поддержки"
    },
    "phrase": {
     "ANY": "{name} {ev} в зоне {label} (её точная область в {band} SD × {window}, не весь прямоугольник)"
    },
    "row": {
     "ANY": "доля семьи"
    },
    "share": {
     "ANY": "семьи в этой зоне"
    },
    "sub": {
     "ANY": "{band} SD · {status}"
    },
    "zone": {
     "ANY": "зона"
    }
   },
   "value_form": "POINT"
  },
  "EST:N-DELTA-GE-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-DELTA-GE-R",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:N-DELTA-GE-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-DELTA-GE-X",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:N-DELTA-Q-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-DELTA-Q-R",
   "labels": {},
   "value_form": "QUANTILES"
  },
  "EST:N-DELTA-Q-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-DELTA-Q-X",
   "labels": {},
   "value_form": "QUANTILES"
  },
  "EST:N-IF-NEW-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-IF-NEW-R",
   "labels": {
    "sub": {
     "ANY": "Если углублялся: до {p50} · {p25}…{p75}"
    }
   },
   "value_form": "QUANTILES"
  },
  "EST:N-IF-NEW-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-IF-NEW-X",
   "labels": {
    "sub": {
     "ANY": "Если шёл дальше: до {p50} · {p25}…{p75}"
    }
   },
   "value_form": "QUANTILES"
  },
  "EST:N-NEW-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-NEW-R",
   "labels": {
    "row": {
     "BRK": "В истории: {ev} против слома позже углублялся",
     "CONF": "В истории: {ev} позже углублялся"
    },
    "support_b0": {
     "ANY": "опора {n} из {N}"
    },
    "support_path": {
     "ANY": "похожих {m} из {n} · {matcher}"
    },
    "title": {
     "ANY": "Доля сопоставимых сессий этой семьи, у которых после {cut} был более глубокий R (повтор того же уровня не считается). Не вероятность сделки."
    }
   },
   "value_form": "POINT_AMONG_KNOWN_BOUNDS_IF_UNKNOWN"
  },
  "EST:N-NEW-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-NEW-X",
   "labels": {
    "row": {
     "BRK": "В истории: {ev} по слому позже шёл дальше",
     "CONF": "В истории: {ev} позже шёл дальше"
    },
    "support_b0": {
     "ANY": "опора {n} из {N}"
    },
    "support_path": {
     "ANY": "похожих {m} из {n} · {matcher}"
    },
    "title": {
     "ANY": "Доля сопоставимых сессий этой семьи, у которых после {cut} был более дальний X (повтор того же уровня не считается). Не вероятность сделки."
    }
   },
   "value_form": "POINT_AMONG_KNOWN_BOUNDS_IF_UNKNOWN"
  },
  "EST:N-NO-NEW-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-NO-NEW-R",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:N-NO-NEW-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-NO-NEW-X",
   "labels": {},
   "value_form": "POINT"
  },
  "EST:N-TIME-R": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-TIME-R",
   "labels": {
    "sub": {
     "ANY": " · ~{min} мин"
    }
   },
   "value_form": "QUANTILES"
  },
  "EST:N-TIME-X": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:N-TIME-X",
   "labels": {
    "sub": {
     "ANY": " · ~{min} мин"
    }
   },
   "value_form": "QUANTILES"
  },
  "EST:TP-DR-AT-DEPTH": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:DR-AT-DEPTH-TP",
   "labels": {
    "few": {
     "ANY": "мало сессий: n={n}"
    },
    "none": {
     "ANY": "к {cut} так же глубоко не заходила ни одна сессия семьи"
    },
    "row": {
     "ANY": "к {cut} так же глубоко ({u} SD или глубже) заходили {D}: DR устоял у {held}, сломан у {broken}"
    },
    "row_unknown": {
     "ANY": ", неизвестно у {unknown}"
    },
    "title": {
     "ANY": "Сессии этой семьи, которые к этому же часу уже заходили в коробку так же глубоко или глубже, а DR у них к этому часу был цел. Чем у них кончился DR. История, не прогноз."
    }
   },
   "value_form": "CATEGORY_SHARES"
  },
  "EST:TP-MASS-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:MASS-R-TP",
   "labels": {
    "bunch": {
     "ANY": "пучок {t0}–{t1}"
    },
    "head": {
     "ANY": "Время отката · доля семьи"
    },
    "head_r": {
     "ANY": "доля семьи"
    },
    "head_title": {
     "ANY": "Доля всей семьи (N): DR устоял до конца сессии, и откат до вершины был в этом времени. Окна и «без отката до вершины» вместе дают долю «устоял»."
    },
    "no_r": {
     "ANY": "без отката до вершины"
    },
    "none": {
     "ANY": "Пучков нет: ни один отрезок времени не набрал {need} сессий (5 % семьи, не меньше 4)."
    },
    "other": {
     "ANY": "{w} · {name} {pct}"
    },
    "others": {
     "ANY": "Откат в других окнах · доля семьи"
    },
    "others_title": {
     "ANY": "Места отката сессий других окон. Доля — от всей семьи. На графике — те же созвездия, тише, с именем окна; щелчок показывает окно целиком."
    },
    "outside": {
     "ANY": "вне мест"
    },
    "phrase": {
     "ANY": "DR устоял, откат до вершины {where}"
    },
    "phrase_none": {
     "ANY": "DR устоял, откат до вершины не определён (вершина сразу или нет данных)"
    },
    "place": {
     "ANY": "{n} из {N} сессий семьи ({pct}): DR устоял, откат до вершины был здесь — {t0}–{t1} · {band} SD"
    },
    "window": {
     "ANY": "{n} из {N} сессий семьи: DR устоял, откат до вершины в {t0}–{t1}"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-BOOT-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:ZD-BOOT-R",
   "labels": {
    "row": {
     "ANY": "пересэмплирование"
    },
    "text": {
     "ANY": "в среднем {mean}, не меньше 0,5 — в {share} из {of} повторов"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-BOOT-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:ZD-BOOT-X",
   "labels": {
    "row": {
     "ANY": "пересэмплирование"
    },
    "text": {
     "ANY": "в среднем {mean}, не меньше 0,5 — в {share} из {of} повторов"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-GRID-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:ZD-GRID-R",
   "labels": {
    "k": {
     "ANY": "Жаккар множеств сессий; 1 — та же зона"
    },
    "row": {
     "ANY": "сдвиг сетки"
    },
    "text": {
     "ANY": "те же сессии на 0,05 SD — {g1}, на 5 мин — {g2}, на 10 мин — {g3}"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-GRID-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:ZD-GRID-X",
   "labels": {
    "k": {
     "ANY": "Жаккар множеств сессий; 1 — та же зона"
    },
    "row": {
     "ANY": "сдвиг сетки"
    },
    "text": {
     "ANY": "те же сессии на 0,05 SD — {g1}, на 5 мин — {g2}, на 10 мин — {g3}"
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-NULL-R": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:ZD-NULL-R",
   "labels": {
    "k": {
     "ANY": "различим с {mde} п.п."
    },
    "na": {
     "ANY": "не считается: {reason}"
    },
    "row": {
     "ANY": "путь без направления"
    },
    "text": {
     "ANY": "реальные {p_real}, без направления {p_null} · избыток {excess} п.п."
    }
   },
   "value_form": "POINT"
  },
  "EST:ZD-NULL-X": {
   "claim_class": "DescriptiveClaim",
   "id": "CF:ZD-NULL-X",
   "labels": {
    "k": {
     "ANY": "различим с {mde} п.п."
    },
    "na": {
     "ANY": "не считается: {reason}"
    },
    "row": {
     "ANY": "путь без направления"
    },
    "text": {
     "ANY": "реальные {p_real}, без направления {p_null} · избыток {excess} п.п."
    }
   },
   "value_form": "POINT"
  },
  "EST:ZM3-STUDY": {
   "claim_class": "ConditionalDescriptiveClaim",
   "id": "CF:ZM3-STUDY",
   "labels": {
    "row": {
     "ANY": "исследование"
    }
   },
   "value_form": "POINT"
  }
 },
 "registry_hash": "a699698e6f07496b"
};
  // A violation belongs to the scene it was found in (DR-LAB-SWPC-1.1 M16): a passport's snapshot, one family response or
  // one NOW response (each its own number: a new answer to the same request starts clean), or the page itself ('*': a page without its registry,
  // a word outside the registry, the reference check unreachable). The notice and the «Сводка» button show only those
  // of the scene on screen, so another day's or cut's prohibition never stands over this one; a withheld number stays
  // withheld until a new, verified result replaces its object (the cached passport or response keeps its violation).
  const K = { list: [], seen: new Set() };
  function kViolate(msg, p, ctx) {
    if (p) { p.violation = msg; p.pct = null; p.pctHi = null; }
    const c = p ? p.snapshot_id : ctx || '*', key = c + '|' + msg;
    if (K.seen.has(key)) return;
    K.seen.add(key); K.list.push({ msg, ctx: c });
    if (K.list.length > 200) for (const v of K.list.splice(0, 100)) K.seen.delete(v.ctx + '|' + v.msg);
    console.error('DR-LAB-SC-1.1:', msg);
    redraw(true);
  }
  // the contexts of the scene on screen: the page, the family response of the chosen session and view, its snapshot,
  // and the NOW response at this cut
  function ctxKeys(ctx) {
    const out = new Set(['*']), s = ctx.s;
    if (s.conf && ['confirmed', 'broken', 'done'].includes(s.status) && ctx.D.d !== 'none') {
      const fk = famKey(ctx.D, s, wantView(s)), r = A.fams.get(fk);
      if (r && r._ctx) out.add(r._ctx);
      if (r && r.snapshot_id) out.add(r.snapshot_id);
      const n = ctx.F ? A.now.get(nowKey(ctx)) : null;
      if (n && n._ctx) out.add(n._ctx);
      // TP-1.1: the families T and T_W of this scene are part of it (their own responses and snapshots)
      if (tpOn() && wantView(s) === 'conf') for (const w of [null, TP.last]) { const q = A.fams.get(tpKey(ctx.D, s, w)); if (q && q._ctx) out.add(q._ctx); if (q && q.snapshot_id) out.add(q.snapshot_id); }
    }
    return out;
  }
  const kNow = ctx => { const keys = ctxKeys(ctx); return K.list.filter(v => keys.has(v.ctx)).map(v => v.msg); };
  // everything that withholds or refuses a number of this scene (SWPC-1.1 §7.2, M15): the page's own violations, the
  // server's refusal of the family, the server's refusal or withholding of «Сейчас» — the same reasons the panel shows
  // in their places (the notice, the family's status line, the NOW block)
  function integrity(ctx) {
    const out = kNow(ctx).map(m => 'Контракт SC-1.1: ' + m), s = ctx.s;
    if (s.conf && ['confirmed', 'broken', 'done'].includes(s.status) && ctx.D.d !== 'none') {
      const r = A.fams.get(famKey(ctx.D, s, wantView(s)));
      if (r && /^contract_/.test(r.status || '')) out.push(r.message || r.status);
      if (tpOn() && wantView(s) === 'conf') for (const w of [null, TP.last]) { const q = A.fams.get(tpKey(ctx.D, s, w)); if (q && /^contract_/.test(q.status || '')) out.push(q.message || q.status); }
    }
    const n = ctx.F ? A.now.get(nowKey(ctx)) : null;
    if (n && /^CONTRACT_/.test(n.status || '')) out.push(n.note || n.message || n.status);
    if (n) for (const ev of ['R', 'X']) if (n[ev] && n[ev].mode === 'WITHHELD') out.push('«Сейчас» ' + ev + ': ' + (n[ev].note || n[ev].mode));
    return out;
  }
  const VW = F => F && F.brk ? 'BRK' : 'CONF';
  // the registered words: a claim form (by its estimand, EST:…) or a fact form (FF:…), one key, the view's variant if any
  function lbl(id, key, vars, view) {
    // DR-LAB-TP-2.0 §7: while the screen family is a TP set (T or T_W, a subgroup chosen by its own future) a base
    // estimand speaks in the words of its C1 twin (SC11.cforms): «этих сессий», never «семьи»
    const own = !SC11 ? null : id.startsWith('FF:') ? SC11.facts[id] : (LBLC1.on && SC11.cforms && SC11.cforms[id]) || SC11.forms[id];
    // FF:PHASE-RULE exists only in the candidate edition (08.10); the candidate words of the accepted «Сейчас» forms are
    // never reached from here (tests/integration_faults.mjs), only by reviewLbl for the trial «nowmarks»
    const candidateId=id.startsWith('EST:P-')||id.startsWith('EST:C-')||id.startsWith('EST:PB-')||id.startsWith('EST:TS-')||id==='EST:K-ARRIVE'||id.startsWith('EST:ANT-')||['FF:K-TARGET','FF:PRE-STATE','FF:FEW-SESSIONS','FF:PHASE-RULE','FF:CANDIDATE-STATUS','FF:TODAY-Z-PASSED','FF:TODAY-VISIT','FF:PB-TODAY','FF:PB-EPISODE','FF:R-BEFORE-X'].includes(id);
    const extra = candidateId && REVIEW && (id.startsWith('FF:') ? REVIEW.facts[id] : REVIEW.forms[id]);
    const box = own && own.labels[key] ? own : extra || own;
    const set = box && box.labels[key], t = set && (view && set[view] != null ? set[view] : set.ANY);
    if (t == null) { kViolate('a label outside the registry: ' + id + ' · ' + key + (view ? ' · ' + view : '')); return ''; }
    const out = vars ? t.replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) => vars[k] != null ? String(vars[k]) : m) : t;
    if (/\{[A-Za-z0-9_]+\}/.test(out)) kViolate('a label without its value: ' + id + ' · ' + key);
    return out;
  }
  const zst = s => s === 'WITHHELD' ? '—' : lbl('FF:TODAY-Z', s);       // a withheld status has no word (SWPC-1.1 M14)
  const parOf = b => { try { return JSON.parse(b.parameters || '{}'); } catch (e) { return {}; } };
  // the page's registry against a server envelope (lab/contract.py::Envelope): the same edition, the same registry
  function regFault(c) {
    if (!SC11) return 'страница собрана без реестра контракта (design/sozvezdiya-24/src/build.py)';
    if (!c) return 'ответ сервера без конверта контракта';
    if (c.edition !== SC11.edition) return 'другая редакция контракта: ' + c.edition;
    if (c.registry_hash !== SC11.registry_hash) return 'страница собрана с другим реестром контракта (' + SC11.registry_hash + ', сервер ' + c.registry_hash + '): пересоберите дизайн 24';
    return null;
  }
  const ORDER_CATS = ['X_before_R', 'R_before_X', 'same_M5', 'unknown', 'no_period'];
  const ORDER_TOK = { X_before_R: 'X_BEFORE_R', R_before_X: 'R_BEFORE_X', same_M5: 'SAME_M5', unknown: 'UNKNOWN', no_period: 'NO_PERIOD' };
  // the order of the first R and X (SC-1.1 P0.2): five categories, NO_PERIOD kept apart from UNKNOWN, one 100 % of N
  function orderCounts(F) { const n = {}; for (const k of ORDER_CATS) n[k] = 0; for (const m of F.M) n[n[m.order] != null ? m.order : 'unknown']++; return n; }
  // the page's own counts against the statistics the server published for this family (the envelope's bundles)
  function envCounts(F) {
    const bs = F.env.bundles || [], one = (est, pred) => bs.find(b => b.estimand === est && (!pred || pred(b)));
    const cats = b => { const c = {}; if (b) for (const x of b.estimates[0].categories || []) c[x.category] = x.count; return c; };
    for (const ev of ['R', 'X']) {
      const b = one('EST:B-RX-JOINT-' + ev), est = b && b.estimates[0];
      const sb = est && est.cells ? est.cells.map(c => [c.price_cell, c.time_cell, c.count].join(',')).sort().join(';') : '';
      const sp = [...F.ev[ev].cells.values()].map(c => [c.k, c.b, c.list.length].join(',')).sort().join(';');
      if (!b || sb !== sp) F.miss('the bundle of ' + ev, 'family');
      const Zm = F.zones[ev];
      if (Zm) for (const z of Zm.zones) { const zb = one('EST:B-ZONE-' + ev, x => parOf(x).zone_id === z.zone_id); if (!zb || zb.estimates[0].numerator !== z.n_zone) F.miss('the bundle of zone ' + ev + ' ' + z.label, 'zones.' + ev); }
    }
    // T / T_W publish no DR outcome: it is their condition (TP-2.0)
    if (F.out && !F.r.key.cohort) { const c = cats(one('EST:B-DR')); if (c.HELD !== F.out.held || c.BROKEN !== F.out.broken || c.UNKNOWN !== F.out.unknown || c.NO_PERIOD !== F.out.none) F.miss('the bundle of the DR outcome', 'family'); }
    const c = cats(one('EST:B-ORDER')), n = orderCounts(F);
    if (ORDER_CATS.some(k => (c[ORDER_TOK[k]] || 0) !== n[k])) F.miss('the bundle of the order', 'family');
  }
  // a zone's diagnostic or study figure is shown only when the server published its bundle
  function hasBundle(F, est, pred) {
    const ok = (F.env.bundles || []).some(b => b.estimand === est && (!pred || pred(parOf(b))));
    if (!ok) kViolate('no published bundle ' + est + ' for a figure on screen', null, F.r._ctx);
    return ok;
  }
  // DR-LAB-SWPC-1.1 M14: a carrier drawn from a number follows that number's passport — withheld («—»), it no longer
  // asserts its share by length, fill or glow. The passport is the one of the same estimand and parameters made on this
  // snapshot (no passport = the number was never shown alone; its count is then proven by the reconciled table)
  const ppHeld = (F, est, params) => { if(F._ts && /^EST:B-RX-(BAND|WINDOW)-[RX]$/.test(est))return tsProjectionHeld(F,est,params); if (F._pb && /^EST:B-RX-(BAND|WINDOW)-R$/.test(est)) return pbRegionPass(F, 'k0' in params ? [params.k0, params.k1] : null, 'b0' in params ? [F.f + 15 * params.b0, F.f + 15 * params.b1] : null).pct == null; const p = P24.byKey.get(F.r.snapshot_id + '|' + est + '|' + JSON.stringify(params)); return !!(p && p.violation); };
  const zoneHeld = (F, ev, i) => { if(F._ts)return tsZoneHeld(F,ev,i); if (F._pb && ev === 'R') return !pbBundle(F._pb, 'EST:PB-ZONE', p => p.scale === PB.scale && p.zone_id === F.zones.R.zones[i]?.zone_id); const z = F.zones[ev] && F.zones[ev].zones[i];
    // since the reset of 27.10 a zone's number is its strongest cell, so its own passport is that cell's (test audit 02.12)
    if (F._mx) { const c = z && mxZoneCell(F, ev, z); return !!c && ppHeld(F, 'EST:B-RX-REGION-' + ev, { k0: c.k, k1: c.k + 1, b0: c.b, b1: c.b + 1 }); }
    return !!z && ppHeld(F, 'EST:B-ZONE-' + ev, { zone_id: z.zone_id }); };
  // a NOW number (lab/contract.py::attach_now, all C1) is shown only with its bundle on this cut, under the registered
  // claim form admissible there; the shown values must be the bundle's
  function nowBundle(n, est, role, C) {
    const c = n.contract, f = SC11 && SC11.forms[est], fault = regFault(c);
    if (fault) { kViolate('«Сейчас»: ' + fault, null, n._ctx); return null; }
    const b = (c.bundles || []).find(x => x.estimand === est && parOf(x).role === role);
    if (!b) { kViolate('«Сейчас»: no published bundle ' + est + ' (' + role + ') on this cut', null, n._ctx); return null; }
    if (!f || b.claim_form !== f.id || b.claim.claim_class !== f.claim_class || !(b.admissible_claims || []).includes(f.claim_class)) { kViolate('«Сейчас»: ' + est + ' published under another claim', null, n._ctx); return null; }
    if (C) {
      const pt = b.estimates.find(x => x.value_kind === 'POINT'), bd = b.estimates.find(x => x.value_kind === 'BOUNDS'), s0 = b.supports[0] || {};
      const d = (x, y) => x == null ? y != null : y == null || Math.abs(x - y) > 1e-4;
      if (d(pt ? pt.value : null, C.p_new_extreme) || (C.support.N_match_unknown && (!bd || d(bd.lower, C.p_new_bounds[0]) || d(bd.upper, C.p_new_bounds[1]))) || s0.n_eligible !== C.support.N_eligible) {
        kViolate('«Сейчас» ' + est + ': the shown numbers are not those of its bundle', null, n._ctx); return null;
      }
    }
    return b;
  }

  // ---------- passports (spec §13.3, SC-1.1 §12.3): every number shown is made here, with its estimand, parameters and counts ----------
  // the same estimand with the same parameters on one snapshot is one passport (made once, verified once)
  const P24 = { links: [], list: [], seq: 0, byKey: new Map(), again: new Set() };
  function pp(F, o) {
    const key = F.r.snapshot_id + '|' + o.estimand + '|' + JSON.stringify(o.params || {});
    const old = P24.byKey.get(key);
    if (old) {
      if (old.yes_count !== o.yes_count || old.unknown_count !== (o.unknown_count || 0) || old.no_event_count !== (o.no_event_count || 0)) kViolate('one passport, two counts: ' + key, old);
      return old;
    }
    const p = Object.assign({ id: ++P24.seq, key, family_id: F.r.family_id, snapshot_id: F.r.snapshot_id, case_set: F.cs, N: F.N, req: F.req, unknown_count: 0, no_event_count: 0, params: {} }, o);
    p.pct = F.N ? 100 * p.yes_count / F.N : null;
    p.pctHi = F.N && p.unknown_count ? 100 * (p.yes_count + p.unknown_count) / F.N : null;
    bindPassport(F, p);
    P24.list.push(p); P24.byKey.set(key, p);
    if (P24.list.length > 1500) for (const q of P24.list.splice(0, 750)) P24.byKey.delete(q.key);
    return p;
  }
  // its estimand registered for the base profile and this case set, its claim form admissible there (a base family
  // admits the descriptive claim C0, lab/contract.py::admissible_claims), every declared parameter given, counts within N;
  // the value form decides how unknown mass is shown (BOUNDS_IF_UNKNOWN: «a–b %»)
  function bindPassport(F, p) {
    // the case set of the passport: the family's own, or a set selected from it (CS:TP-DEPTH-AT-CUT-1, TP-2.0 §2.3); a
    // base family admits the descriptive C0, a TP set (OUTCOME_SUBGROUP) and a matched set the conditional C1 only —
    // a base estimand there takes its C1 twin (SC11.cforms; lab/contract.py::admissible_claims, claim_form_of)
    // «Слой от Anthropic» (ant235.js): its estimands, forms and case set exist only in the candidate edition (REVIEW)
    const REG = /^EST:ANT-/.test(p.estimand) ? (SC11 && REVIEW) || null : SC11;
    const cs = p.case_set || F.cs, role = REG && REG.case_sets[cs], c0 = role === 'BASE_FAMILY';
    const e = REG && REG.estimands[p.estimand], f = REG && (c0 ? REG.forms[p.estimand] : (REG.cforms && REG.cforms[p.estimand]) || REG.forms[p.estimand]), miss = e && e.params.find(k => !(k in p.params));
    const sum = p.yes_count + p.unknown_count + p.no_event_count, diff = e && e.measure === 'SHARE_DIFFERENCE';
    const bad = !SC11 ? 'страница собрана без реестра контракта'
      : !REG ? 'кандидатный реестр не загружен: ' + p.estimand
      : !e || !f ? 'an unregistered estimand ' + p.estimand
      : e.profile !== 'PROFILE:BASE-24' ? p.estimand + ' is not of the base profile'
      : !e.q4.includes(cs) ? p.estimand + ' is not defined on ' + cs
      : (c0 ? f.claim_class !== 'DescriptiveClaim' : !['OUTCOME_SUBGROUP', 'MATCHED_AT_CUT'].includes(role) || f.claim_class !== 'ConditionalDescriptiveClaim') ? p.estimand + ': its claim ' + f.claim_class + ' is not admissible on ' + cs
      : miss ? p.estimand + ': parameter ' + miss + ' missing'
      : !Number.isInteger(p.yes_count) || !Number.isInteger(p.unknown_count) || !Number.isInteger(p.no_event_count) || (diff ? Math.abs(p.yes_count) > F.N : p.yes_count < 0 || sum > F.N) ? p.estimand + ': counts outside N'
      : null;
    p.claim_form = f && f.id; p.claim_class = f && f.claim_class; p.binary = !!f && f.value_form === 'BOUNDS_IF_UNKNOWN';
    if (bad) kViolate(bad, p);
  }
  const ppTxt = (p, range) => p.pct == null ? '—' : range && p.pctHi != null ? pct(p.pct) + '–' + pct(p.pctHi) : pct(p.pct);
  // the reading of a number in one sentence (spec §14): such a share of this family had THIS event, IN THIS area, OVER
  // THIS horizon (and ON THIS M5)
  function sentence(p) { return '<b>' + ppTxt(p, p.binary) + '</b> ' + lbl('FF:PASSPORT-VIEW', p.claim_class === 'ConditionalDescriptiveClaim' ? 'sentence_c1' : 'sentence', { phrase: p.phrase, horizon: '<span class="k">' + p.horizon + '</span>' }); }
  const hzOf = F => lbl('FF:PASSPORT-VIEW', 'horizon', { from: F.from, end: clk(F.end) });
  // a share of R or X in an area: a price band (B-RX-BAND), a time window (B-RX-WINDOW) or both (B-RX-REGION)
  function evPass(F, ev, region, bounds, time, yes) {
    if(F._ts)return tsRegionPass(F,ev,region,bounds,time);
    if (F._pb && ev === 'R') return pbRegionPass(F, bounds, time);
    const D = F.ev[ev], est = 'EST:B-RX-' + (bounds && time ? 'REGION' : bounds ? 'BAND' : 'WINDOW') + '-' + ev, params = {};
    if (bounds) Object.assign(params, { k0: bounds[0], k1: bounds[1] });
    if (time) Object.assign(params, { b0: (time[0] - F.f) / 15, b1: (time[1] - F.f) / 15 });
    return pp(F, { estimand: est, params, event_id: ev, region_kind: region, exact_price_bounds: bounds, time_bounds: time, start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: yes, unknown_count: D.unknown, no_event_count: D.none, display_scope: region,
      phrase: lbl(est, 'phrase', { name: F.names[ev].toLowerCase(), ev, what: F.what[ev], band: bounds ? band(bounds[0], bounds[1]) : '', window: time ? clk(time[0]) + '–' + clk(time[1]) : '' }), horizon: hzOf(F) });
  }
  // R or X undetermined (B-RX-UNDETERMINED): no M5 on the horizon (UNKNOWN), no period (NO_PERIOD) or both
  function undPass(F, ev, part) {
    const D = F.ev[ev], E = 'EST:B-RX-UNDETERMINED-' + ev;
    return pp(F, { estimand: E, params: { part }, event_id: ev, region_kind: 'unknown', exact_price_bounds: null, time_bounds: null, start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: part === 'UNKNOWN' ? D.unknown : part === 'NO_PERIOD' ? D.none : D.unknown + D.none, display_scope: 'panel',
      phrase: lbl(E, 'phrase', { name: F.names[ev].toLowerCase(), ev, or_none: D.none ? lbl(E, 'or_none') : '' }), horizon: hzOf(F) });
  }
  // the known R or X outside every zone (B-ZONE-RESIDUAL)
  function resPass(F, ev) {
    const Zm = F.zones[ev], E = 'EST:B-ZONE-RESIDUAL-' + ev;
    return pp(F, { estimand: E, params: {}, event_id: ev, region_kind: 'residual', exact_price_bounds: null, time_bounds: null, start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: Zm.n_residual_total, display_scope: 'zone', phrase: lbl(E, 'phrase', { name: F.names[ev].toLowerCase(), ev }), horizon: hzOf(F) });
  }
  // the share of the family beyond the frame of the price column (B-RX-OUTFRAME): the cells [k0, k1) out of view
  function outPass(F, ev, i, kr, n) {
    if(F._ts)return tsRegionPass(F,ev,'region',[kr[0],kr[1]+1],null,true);
    if (F._pb && ev === 'R') return pbRegionPass(F, [kr[0], kr[1] + 1], null, true);
    const D = F.ev[ev];
    return pp(F, { estimand: 'EST:B-RX-OUTFRAME-' + ev, params: { side: i ? 'BELOW' : 'ABOVE', k0: kr[0], k1: kr[1] + 1 }, event_id: ev, region_kind: 'out_of_frame', start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: n, unknown_count: D.unknown, no_event_count: D.none, display_scope: 'column' });
  }
  // the DR outcome (B-DR): held / broken / unknown / no period, one 100 % of N
  function drPass(F, k) {
    const D = 'EST:B-DR';
    return pp(F, { estimand: D, params: { category: k }, event_id: 'dr_' + k, region_kind: 'outcome', exact_price_bounds: null, time_bounds: null, start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: F.out[k], display_scope: 'panel', phrase: lbl(D, 'phrase', { cat: lbl(D, k), what: lbl(D, 'what_' + k, { end: clk(F.end) }) }), horizon: hzOf(F) });
  }
  // «Путь семьи»: the closes on one common clock M5 j in the cells [k0, k1) (B-CLOSE), the missing M5 (B-CLOSE-MISSING),
  // the M5 range touching a band (B-RANGE)
  function closePass(F, j, k0, k1, n) {
    const cd = filmOf(F)[j];
    return pp(F, { estimand: 'EST:B-CLOSE', params: { j, k0, k1 }, event_id: 'close_M5', region_kind: 'M5_cell', exact_price_bounds: [k0, k1], time_bounds: [cd.T - 5, cd.T], start_rule: 'M5 ' + clk(cd.T - 5), end_rule: clk(cd.T),
      yes_count: n, unknown_count: cd.unknown, display_scope: 'path', phrase: lbl('EST:B-CLOSE', 'phrase', { band: band(k0, k1) }), horizon: lbl('EST:B-CLOSE', 'horizon', { m5: clk(cd.T - 5) + '–' + clk(cd.T) }) });
  }
  function missPass(F, cd) {
    return pp(F, { estimand: 'EST:B-CLOSE-MISSING', params: { j: cd.j }, event_id: 'close_M5', region_kind: 'M5_unknown', exact_price_bounds: null, time_bounds: [cd.T - 5, cd.T], start_rule: 'M5 ' + clk(cd.T - 5), end_rule: clk(cd.T),
      yes_count: cd.unknown, display_scope: 'panel', phrase: lbl('EST:B-CLOSE-MISSING', 'phrase'), horizon: lbl('EST:B-CLOSE', 'horizon', { m5: clk(cd.T - 5) + '–' + clk(cd.T) }) });
  }
  function rangePass(F, j, k) {
    const rf = rangeField(F, j, k), cd = filmOf(F)[j];
    return pp(F, { estimand: 'EST:B-RANGE', params: { j, k }, event_id: 'range_M5', region_kind: 'M5_cell', start_rule: 'M5 ' + clk(cd.T - 5), end_rule: clk(cd.T), yes_count: rf.n, unknown_count: rf.unknown, display_scope: 'details' });
  }
  // «заходили в полосу» (B-VISIT): each session's whole horizon (cut = null) or the common hours after the cut
  function visitPass(F, k0, k1, cut) {
    const c = visitCount(F, k0, k1, cut), est = cut == null ? 'EST:B-VISIT-FULL' : 'EST:B-VISIT-REST';
    return pp(F, { estimand: est, params: cut == null ? { k0, k1 } : { k0, k1, cut }, event_id: 'visit', region_kind: 'price_band', exact_price_bounds: [k0, k1], time_bounds: cut == null ? null : [cut, F.end],
      start_rule: cut == null ? F.from : 'после ' + clk(cut), end_rule: 'до ' + clk(F.end), yes_count: c.yes, unknown_count: c.unknown, no_event_count: c.no, display_scope: 'area',
      phrase: lbl(est, 'phrase', { band: band(k0, k1) }), horizon: cut == null ? hzOf(F) : cut >= F.end ? lbl('FF:PASSPORT-VIEW', 'horizon_none') : lbl('FF:PASSPORT-VIEW', 'horizon_after', { t: clk(cut), end: clk(F.end) }) });
  }
  // the events of an area by the common clock (B-CLOCK: EARLIER / LATER than the cut) and its peak 15 minutes (B-CLOCK-PEAK)
  function clockPass(F, ev, rg, part, cut, n) {
    return pp(F, { estimand: 'EST:B-CLOCK-' + ev, params: Object.assign({ k0: null, k1: null, zone_id: null }, rg, { part, cut }), event_id: ev, region_kind: 'clock', start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: n, unknown_count: F.ev[ev].unknown, no_event_count: F.ev[ev].none, display_scope: 'inspector' });
  }
  function peakPass(F, ev, rg, b, past, cut, n) {
    return pp(F, { estimand: 'EST:B-CLOCK-PEAK-' + ev, params: Object.assign({ k0: null, k1: null, zone_id: null }, rg, { b, past: past ? 'PAST' : 'AHEAD', cut }), event_id: ev, region_kind: 'clock_peak', start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: n, unknown_count: F.ev[ev].unknown, no_event_count: F.ev[ev].none, display_scope: 'inspector' });
  }

  // ---------- DR-LAB-SC-1.1: the page's passports recomputed by the server's reference definitions ----------
  // shortly after a passport is first shown it is sent to POST /api/d24/verify (lab/contract.py::verify_passports) with
  // the request of its own family; a mismatch withholds it and is surfaced; a reference that cannot be reached three times
  // running is surfaced too (the page's numbers are then unproven); at most one request at a time, nothing sent twice
  // operator 03.12 («SC-1.1 … unavailable … : ok»): three failed requests (the server busy for a moment) stopped the check
  // for good and named the status of the last GOOD answer. Now the failure's own cause is named, the check is retried
  // (15 s, 30 s … up to a minute), and the message goes away with the first good answer.
  const VQ = { timer: 0, busy: false, fails: 0, last: null, err: null };
  const VQ_DOWN = 'the reference check of the page’s numbers is unavailable (POST /api/d24/verify): ';
  function vqClear() {
    const gone = K.list.filter(v => v.ctx === '*' && v.msg.startsWith(VQ_DOWN));
    if (!gone.length) return;
    for (const v of gone) K.seen.delete(v.ctx + '|' + v.msg);
    K.list = K.list.filter(v => !gone.includes(v)); redraw(true);
  }
  function verifySoon() { if (VQ.timer || VQ.busy) return; VQ.timer = setTimeout(() => { VQ.timer = 0; verifyNow(); }, VQ.fails > 2 ? Math.min(60000, 15000 * (VQ.fails - 2)) : 1200); }
  async function verifyNow() {
    if (VQ.busy) return VQ.last;
    const groups = new Map();
    for (const p of P24.list) {
      if (p.checked || p.violation || !p.req) continue;
      const g = groups.get(p.snapshot_id) || [];
      if (g.length < 400) g.push(p);
      groups.set(p.snapshot_id, g);
    }
    if (!groups.size) return VQ.last;
    VQ.busy = true;
    try {
      for (const [sid, list] of groups) {
        const body = Object.assign({}, list[0].req, { passports: list.map(p => ({ id: p.id, estimand: p.estimand, params: p.params, yes_count: p.yes_count, unknown_count: p.unknown_count, no_event_count: p.no_event_count, N: p.N })) });
        const r = await (await fetch('/api/d24/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
        VQ.last = r;
        if (r.status !== 'ok') { VQ.fails++; VQ.err = r.error || r.status || 'no answer'; continue; }
        const byId = new Map(list.map(p => [p.id, p]));
        for (const p of list) p.checked = true;
        if (r.snapshot_id !== sid) { kViolate('the reference recomputed another snapshot (' + r.snapshot_id + ') than the page’s ' + sid, null, sid); continue; }
        // operator 08.12 («постоянно горит … исправь»): a passport whose cut is the M5 that just closed is counted by the
        // page from that candle as it was a moment before its close, by the reference from the closed candle — the one
        // number may differ for a few seconds (seen: EST:B-CLOCK-PEAK-R at 12:00, page 2, reference 3). A first mismatch
        // is checked once more 6 s later with fresh candles; only a mismatch that holds is surfaced. Until then the
        // passport stays unchecked, so its number is not shown as proven.
        // The stale passport is dropped (its key forgotten), so the next drawing counts it anew from the fresh candles —
        // not «one passport, two counts»; a key is given this second chance once.
        const again = [];
        for (const x of r.mismatches || []) {
          const p = byId.get(x.id);
          if (p && A.src === 'live' && !P24.again.has(p.key)) { P24.again.add(p.key); P24.byKey.delete(p.key); P24.list = P24.list.filter(q => q !== p); again.push(p); }
        }
        if (again.length) setTimeout(() => redraw(true), 6000);
        for (const x of (r.mismatches || []).filter(x => !again.includes(byId.get(x.id)))) kViolate('the reference recomputes another number: ' + x.estimand + ' ' + JSON.stringify(x.params || (byId.get(x.id) || {}).params || {}) + ' — ' + x.error, byId.get(x.id));
        VQ.fails = 0; VQ.err = null; vqClear();
      }
    } catch (e) { VQ.fails++; VQ.err = String(e && e.message || e).slice(0, 80) || 'no answer'; }
    VQ.busy = false;
    const focus = V?.tpFocus;
    if (focus && (!focus.shown || focus.count == null) &&
      [focus.pass, ...focus.clocks].every(p => p.checked && !p.violation)) redraw(false);
    if (V?.tpRDepthPending && VQ.last?.status === 'ok') redraw(false);
    if (VQ.fails > 2) { vqClear(); kViolate(VQ_DOWN + (VQ.err || 'no answer'), null, '*'); verifySoon(); }
    else if (P24.list.some(p => !p.checked && !p.violation && p.req)) verifySoon();
    return VQ.last;
  }

  // ---------- view state ----------
  const st = {
    session: 'RDR', rp: null, v0: 545, v1: 975, p0: null, p1: null, auto: true,
    // operator 02.12: the lower window «Окна семьи» (opens on hover, scrolls) is not used: off by default, ⚙ → Слои brings it back
    L: { pts: true, zones: true, proj: true, strip: true, std: true, prev: true, pstd: true, vib: true, det: false, sweep: false, cells: false, s90: true, riz: true },
    ev: 'R', mode: 'bounds', view: 'auto', scope: 'weekday', area: null, tool: false, col: null,
    hover: null, pin: null, mx: -1, my: -1, drag: null, stripH: 46, stripPin: false, menu: false,
    detH: 22, detPin: false, detOver: false, navHover: false
  };
  const root = document.getElementById('dr21-root');
  const dom = id => id === 'dr21-root' ? root : root.querySelector('#' + id);
  const cv = dom('cv'), g2 = cv.getContext('2d'), tip = dom('tip'), panel = dom('panel'), nav = dom('nav'), det = dom('det');
  // Sharpness (operator 03.12: «качество свечей просело»). His browser runs at a pixel ratio of 1.2 (Windows scaling ×
  // browser zoom), so a CSS pixel is not a screen pixel. As in TradingView, the canvas bitmap takes the exact size of
  // its box in screen pixels (devicePixelContentBox), so the browser never resamples it, and the candles are snapped to
  // whole screen pixels (drawCandles). PX = screen pixels per CSS pixel along each axis, set by render.
  const PX = { w: 0, h: 0, x: 1, y: 1 };
  // a 1-px line through the centre of the screen pixel at CSS x / y (was Math.round(v) + 0.5, a CSS half pixel)
  const pxX = x => (Math.floor(x * PX.x) + 0.5) / PX.x, pxY = y => (Math.floor(y * PX.y) + 0.5) / PX.y;
  try {
    new ResizeObserver(es => {
      for (const e of es) { const s = e.devicePixelContentBoxSize && e.devicePixelContentBoxSize[0]; if (!s) continue;
        if (s.inlineSize !== PX.w || s.blockSize !== PX.h) { PX.w = s.inlineSize; PX.h = s.blockSize; if (V) redraw(true); } }
    }).observe(cv, { box: 'device-pixel-content-box' });
  } catch (e) { /* older browsers: the size from devicePixelRatio below */ }
  let V = null;   // this frame's geometry and context

  function cur() {
    const D = day(), obs = st.rp != null ? st.rp : NOW, live = st.rp == null;
    // DR-LAB-TP-1.1 (tp235.js, operator 03.11): the confirmation family shows T and its window's sessions; the break family
    // and '#tp=0' keep the table of 30.10 (matrix235.js: the numbers from the table, reset 27.10)
    // the base family is built in the family's own words; T and T_W (tpView) in the C1 words of their sets (lbl)
    LBLC1.on = false;
    const s = sess(D, st.session, obs, live), F0 = snapOf(D, s), tp = tpOn() && F0 && !F0.brk;
    LBLC1.on = !!tp;
    const F = tp ? tpView(D, s, F0, { live, obs }) : mxView(F0);
    LBLC1.on = !!(F && F._tp);
    // operator 07.12 (later): after the DR break the 70 % / 50 % of before the break stay to the session end (tp235.js::tpKeep)
    const keep = F0 && F0.brk ? tpKeep(D, s) : null;
    return { D, obs, live, s, F, keep };
  }
  // the right edge of the time axis is anchored at the session end + rightPad minutes (12; was 45 until 2026-10-06) (design 22's wheel; operator 2026-10-06:
  // for every gesture): only the left edge moves, from the «↺» view (box start .. session end) to the previous day's RDR (leftMost())
  // operator 02.12 (late): after the last candle there is always an empty field for the names of the lines, as in
  // TradingView — the live candle never runs under «RDR high» or the price. While the session's last hour runs past its
  // end (16:00 → 17:00 for RDR), the edge follows the live candle; the field is ~84 px (30 while 2-3 charts stand side by side) or rightPad
  // minutes, whichever is wider
  const LBL_PX = () => (CMP() ? 30 : 84);
  const rightEdge = () => {
    const S = SESS[st.session];
    let end = S.end;
    if (A.src === 'live' && NOW > S.start && NOW <= S.end + 60) end = Math.max(end, Math.ceil(NOW / 5) * 5);
    const span = st.v1 > st.v0 ? st.v1 - st.v0 : S.end - S.start + 25, w = plotW(50, 600);
    return end + Math.max(cfg.rightPad, LBL_PX() * span / w);
  };
  // operator 17.12: after the button 23.5 ⇄ TV (a window restored, F11) the chart stood shifted left for a few seconds.
  // The view was set with the PREVIOUS frame's plot width (V.plot.w), i.e. the narrow one of the window still being
  // restored, until the next data tick. geom() now gives this frame's width (PW_NOW) to every edge of the view.
  let PW_NOW = 0;
  const plotW = (min, dflt) => PW_NOW > min ? PW_NOW : V && V.plot && V.plot.w > min ? V.plot.w : dflt;
  // operator 2026-10-06: the left edge goes back no further than the previous trading day's RDR (its box at 09:30
  // yesterday, minute −870, plus a quarter of an hour): further left there is nothing to read, only black
  const LEFT_MOST_1 = -885;
  // operator 03.12: the farthest view (one chart and 2–3 windows alike) leaves just the room of a circled step number
  // (~30 px) left of yesterday's RDR box — «буквально пару процентов», the chart keeps its area
  // operator 03.12 (later): in 2–3 windows half of that — the step numbers («0,5», «1,5» …) touch the window's left edge
  const leftMostW = w => { const lim = rightEdge(), m = CMP() ? 19 : 30; return -870 - Math.max(5, m * (lim + 870) / (w - m)); };
  const leftMost = () => leftMostW(plotW(80, 400));
  function anchorRight(v0) {
    st.sessionFrame = false;
    const lim = rightEdge(), maxSpan = lim - leftMost(), minSpan = Math.min(lim - (SESS[st.session].start - 25), maxSpan);
    st.v1 = lim; st.v0 = lim - clamp(lim - v0, minSpan, maxSpan); st.free = false;
  }
  // Ctrl + wheel (operator 02.12: «как в TradingView … зажимаю Ctrl и приближаю, эта зона приближается»): the time
  // under the cursor stays under the cursor and the view closes in on it, down to four candles; the right edge is then
  // free (st.free) and a drag moves the whole view. Zoomed back out to the session view, the old anchored view returns.
  const ZOOM_MIN = 20;
  function zoomAt(tc, f) {
    const lim = rightEdge(), span = st.v1 - st.v0, minSpan = Math.min(lim - (SESS[st.session].start - 25), lim - leftMost());
    const ns = clamp(span * f, ZOOM_MIN, lim - leftMost());
    if (ns >= minSpan && f > 1) { anchorRight(lim - ns); return; }
    let v0 = tc - (tc - st.v0) * ns / span;
    v0 = clamp(v0, leftMost(), lim - ns);
    st.v0 = v0; st.v1 = v0 + ns; st.free = true;
  }
  // operator 03.12: in 2–3 windows a chart opens zoomed out as far as «−» goes (back to yesterday's RDR); ↺ / Alt+R
  // still brings the session close. One chart (single screen or ⤢) opens on the session as before.
  // the farthest view of 2–3 windows is set before the window has its final width (the page, the price column and the
  // bar settle later), so geom() sets it again with the real width until the operator moves the view (st.wide)
  function wideIfWins() { if (CMP()) { anchorRight(leftMost()); anchorRight(leftMost()); st.wide = true; st.wideV0 = st.v0; } }
  function panFree(v0, span) { const lim = rightEdge(); st.v0 = clamp(v0, leftMost(), lim - span); st.v1 = st.v0 + span; }
  function fitSession(k) { st.sessionFrame = true; const S = SESS[k]; st.v0 = S.start - 25; st.v1 = S.end + cfg.rightPad; st.v1 = rightEdge(); st.auto = true; st.p0 = st.p1 = null; st.free = false; halfAhead(k); }
  // operator 07.12 (night): once the box has formed, the empty time up to the session end took most of the chart; «пустота
  // мне не так информативна, как … предыдущие там ночной лоу … делай его хотя бы в половину, а остальное дай под масштаб
  // предыдущим». The right edge stays at the session end; the default view reaches back so that the time still ahead is
  // at most half of the chart, and the candles brought in widen the price frame (autoRange). One chart only.
  function halfAhead(k) {
    const S = SESS[k || st.session], ref = st.rp != null ? st.rp : A.src === 'live' ? NOW : null;
    if (CMP() || ref == null || ref < S.start + 60 || ref >= S.end) return;
    // the field for the line names right of the session end grows with the span (rightEdge): a few passes settle it
    for (let i = 0; i < 4; i++) {
      st.v1 = rightEdge();
      const ahead = st.v1 - ref;
      if (ahead <= ref - st.v0) break;
      st.v0 = Math.max(leftMost(), ref - ahead);
    }
    st.v1 = rightEdge();
  }
  function selSession(k) {
    st.session = k; st.pin = null; st.hover = null; st.area = null; st.col = null; st.view = 'auto';
    if (A.src === 'hist') { const s = sess(day(), k, NOW, false); st.rp = s.conf || null; }
    else if (NOW >= SESS[k].start) {
      if (NOW >= SESS[k].end) { const s = sess(day(), k, SESS[k].end, false); st.rp = s.conf ? Math.min(SESS[k].end, s.conf + 30) : null; }
      else st.rp = null;
    } else st.rp = null;
    fitSession(k); wideIfWins();
    render(true);
  }
  function sessOf(t) { return ORDER.find(k => t > SESS[k].start && t <= SESS[k].end) || null; }
  function replayAt(t) {
    const k = sessOf(t);
    if (!k) return;
    if (st.rp === t) { st.rp = null; if (A.src === 'live') st.session = sessionNow(); st.pin = null; render(true); return; }
    st.rp = t >= NOW ? null : t;
    if (k !== st.session) { st.session = k; st.area = null; st.col = null; st.view = 'auto'; }
    st.pin = null;
    render(true);
  }
  function backLive() { st.rp = null; if (A.src === 'live') st.session = sessionNow(); st.pin = null; render(true); }
  function sessionNow() {
    for (const k of ORDER) if (NOW >= SESS[k].start && NOW < SESS[k].end) return k;
    let best = 'RDR';
    for (const k of ORDER) if (NOW >= SESS[k].start) best = k;
    return best;
  }

  // ---------- geometry ----------
  function geom(ctx) {
    // the plot width of THIS frame (V.plot.w is the previous frame's, which in a window just opened is the page's)
    const pw = cv.clientWidth - (CMP() ? 38 : 66) - (!continuationMode() && st.L.proj && ctx.F && ctx.F.N ? (st.mode === 'bounds' ? 116 : 96) : 0);
    PW_NOW = pw;
    // a window minimized or hidden for a moment (pw < 80) leaves the view as the operator left it (17.12): before, it
    // dropped the automatic wide view of 2–3 windows as if the operator had moved it
    if (st.wide && pw >= 80) {
      if (!CMP() || st.free || Math.abs(st.v0 - st.wideV0) > 0.5) st.wide = false;     // the operator moved the view
      else for (let i = 0; i < 3; i++) { st.v1 = rightEdge(); st.v0 = st.wideV0 = leftMostW(pw); }
    }
    // the anchored view keeps its right edge where it belongs now: the field after the live candle moves with time
    if (pw >= 80 && !st.free && st.v1 > st.v0) { const r = rightEdge(); if (Math.abs(r - st.v1) > 0.5) { const sp = st.v1 - st.v0; st.v1 = r; st.v0 = Math.max(pw > 80 ? leftMostW(pw) : leftMost(), r - sp); if (st.wide) st.wideV0 = st.v0; } }
    const W = cv.clientWidth, H = cv.clientHeight, handleH = st.L.det ? 22 : 0, axisW = CMP() ? 38 : 58, timeH = 28;   // operator 03.12: 66 → 58, the tags as wide as a price   // a window of the split screen: the scale ~half as wide (operator 02.12)
    const bounds = !!(ctx.F && ctx.F.N) && st.mode === 'bounds';
    // the price column holds R and X in one column in «Границы хода» (each its own 100 %; operator 2026-10-06: one
    // column, not two), one M5 column in «Путь семьи»
    // operator 03.12 (evening): the column half as wide, its words inside it («в 2 раза уже … надписи … внутри этих боксов»);
    // «От этой свечи» keeps its own wide column
    const projW = !continuationMode() && st.L.proj && ctx.F && ctx.F.N ? (ancOn() ? (bounds ? 116 : 96) : bounds ? 58 : 48) : 0;
    // the time band under the chart (variant «Окна времени»): capsules, hills, columns; operator 2026-10-06: the candles
    // take the height, the band about an eighth of it (84-118 px)
    // operator 04.12: in a view farther than the session (− down to yesterday's RDR, the opening view of 2–3 windows) the
    // band is half as tall, «как при ↺, только в 2 раза меньше»: the chart gets the height, the columns read by their shape
    const far = farView(), bandH = bounds && st.L.strip ? Math.round(clamp((H - handleH - timeH) * cfg.bandH / 100 * (far ? 0.5 : 1), far ? 30 : 60, (H - handleH - timeH) * 0.4)) : 0;
    const plot = { x: 0, y: 0, w: W - axisW - projW, h: H - handleH - timeH - bandH };
    const G = { W, H, handleH, axisW, timeH, plot, projW, ctx, bandH, far, taxisY: plot.h + bandH };
    G.proj = { x: plot.w + axisW, y: 0, w: projW, h: plot.h };
    G.X = t => plot.x + (t - st.v0) / (st.v1 - st.v0) * plot.w;
    G.T = x => st.v0 + (x - plot.x) / plot.w * (st.v1 - st.v0);
    let p0 = st.p0, p1 = st.p1;
    if (st.auto || p0 == null) { const r = autoRange(ctx, plot.h); p0 = r[0]; p1 = r[1]; }
    G.p0 = p0; G.p1 = p1;
    G.Y = p => plot.y + (p1 - p) / (p1 - p0) * plot.h;
    G.P = y => p1 - (y - plot.y) / plot.h * (p1 - p0);
    G.bs = plot.w * 5 / (st.v1 - st.v0);
    G.stripOn = bandH > 0;
    G.band = { x: plot.x, y: plot.h, w: plot.w, h: bandH };
    G.strip = G.band;
    return G;
  }
  // the price range: the day's candles in view and the box; with a family also the middle 90 % of R and of X (both, so the
  // switch R / X does not jump); everything outside stays in the distribution and is named at the column's edge
  // a view farther than the session's ↺ view (its left edge before the box start − 25 min), anchored at the right
  // operator 04.12 (later): only in two or three windows side by side — the single window is where the details are read,
  // its band stays whole however far it is zoomed out
  function farView() { return CMP() && !st.free && st.v0 < SESS[st.session].start - 30; }
  function autoRange(ctx, height) {
    let lo = Infinity, hi = -Infinity;
    const inV = t => t + 5 >= st.v0 && t <= st.v1;
    for (const b of ctx.D.bars) if (inV(b.t)) { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); }
    // closer than the session view (Ctrl + wheel): the frame fits the candles in view only, as TradingView's autoscale
    if (st.free && isFinite(lo)) { const pd = Math.max((hi - lo) * 0.08, 2 * ((A.day && A.day.tick) || 0.25)); return [lo - pd, hi + pd]; }
    const s = ctx.s;
    if (s.drH != null) { lo = Math.min(lo, s.drL); hi = Math.max(hi, s.drH); }
    // operator 2026-10-06: the «↺» view fits the candles, the box and the zones still ahead (status HOLDS or POSSIBLE,
    // R and X: the constellations the trader looks at next); scattered points and impossible zones do not widen it,
    // the points beyond the frame are named by ▲ / ▼ in the price column
    if (pullbackMode() && isFinite(lo)) [lo, hi] = pbRange(ctx, lo, hi);       // the candidate's own constellations (DR-LAB-PB-0.1)
    if (ctx.F && isFinite(lo)) for (const ev of (pullbackMode() ? [] : ['R', 'X'])) {
      const Zm = ctx.F.zones[ev], S = Zm ? zoneStatus(ctx.F, ctx, ev) : [];
      if (Zm) Zm.zones.forEach((z, i) => {
        if (S[i] === 'IMPOSSIBLE') return;
        const ks = z.cell_mask.map(q => q[0]), a = ctx.F.u2p(Math.min(...ks) / 10), b = ctx.F.u2p((Math.max(...ks) + 1) / 10);
        lo = Math.min(lo, a, b); hi = Math.max(hi, a, b);
      });
    }
    // the layer «Клетки»: the event's strong key cells still possible today (4+ sessions, more than half of its best live
    // cell) are in the frame, as the zones still ahead are; a far weak one does not shrink the candles, ▲ / ▼ in the price
    // column name it
    if (ctx.F && ctx.F._mx && mxCellsOn() && isFinite(lo)) {
      const Rch = reachOf(ctx.F, ctx);
      for (const ev of ['R', 'X']) {
        const live = ctx.F._mx[ev].key.filter(q => mxCellState(Rch, ev, q.k, q.b) !== 'IMPOSSIBLE'), best = Math.max(0, ...live.map(q => q.n));
        for (const q of live) {
          if (q.n < 4 || 2 * q.n <= best) continue;
          const a = ctx.F.u2p(q.k / 10), b = ctx.F.u2p((q.k + 1) / 10);
          lo = Math.min(lo, a, b); hi = Math.max(hi, a, b);
        }
      }
    }
    // operator 2026-10-06: the next STD not reached yet on the side in play is the trader's question («will it get
    // there?»), so it is always in the frame
    // … but only when it is near (within 30 % of the frame): a far one (+10) gets an edge marker instead (drawLevels), so
    // the candles stay tall
    if (isFinite(lo) && s.drH != null && st.L.std) {
      const room = (hi - lo) * 0.3, lo0 = lo, hi0 = hi;
      // one per side before the confirmation; operator 02.12: both ±0,5 always in the frame then («в две стороны, 0,5, 0,5,
      // чтобы это было видно»)
      for (const nx of levels(s).filter(l => stdState(s, l) === 'next'))
        if ((nx.j === 1 && !playSide(s)) || (nx.p <= hi0 + room && nx.p >= lo0 - room)) { lo = Math.min(lo, nx.p); hi = Math.max(hi, nx.p); }
    }
    // operator 02.12: a profile chosen in «Профиль дня» brings its lines into the frame, both sides of it (Range
    // expansion: +1 SD and −1 SD of the RDR)
    // operator 04.12: the blue 70 % and 50 % of the window's tops are always in the frame, however far they are
    // («обязательно, чтобы в экране всегда … 70 % … синяя линия … в масштабе учитывалась»)
    if (isFinite(lo) && ctx.F && ctx.F._tp && st.mode === 'bounds' && !continuationMode() && !ancOn())
      for (const L of tpLevels(ctx.F)) { const p = ctx.F.u2p(L.k / 10); if (isFinite(p)) { lo = Math.min(lo, p); hi = Math.max(hi, p); } }
    if (isFinite(lo) && typeof PROF !== 'undefined' && PROF.sel && PROF.sel.inst === A.inst && A.src === 'live' && ctx.live)
    { const L = profKeys(ctx, PROF.sel.key).L;
      for (const l of L) { lo = Math.min(lo, l.p); hi = Math.max(hi, l.p); }
      if (L.length) { const r = (hi - lo) * 0.05; lo -= r; hi += r; } }   // room for the words above the top line
    if (!isFinite(lo)) { lo = 24400; hi = 24800; }
    // room under the lowest content for the time band's columns and hills to rise into (bandOverlay): they never cover
    // candles, the box or a live zone, so they need free space below them (operator 2026-10-06)
    // operator 2026-10-06 (second look): «используй площадь максимально, свечи длиннее» — the band's room is 7 % (was 16),
    // the frame's margins 1.5 % above the top content and 2 % below the bottom (were 7 % and 5 %); zone names that do
    // not fit above their constellation move to its side (drawZones)
    const rng = hi - lo;
    const bandPad = ctx.F && st.mode === 'bounds' && st.L.strip ? rng * cfg.bandRoom / 100 * (farView() ? 0.5 : 1) : 0;
    const bottom = lo - bandPad - rng * cfg.padBot / 100, top = hi + rng * cfg.padTop / 100;
    if (!st.sessionFrame || st.free || s.idrL == null || s.idrH == null || !(rng > 0 && height > 80)) return [bottom, top];

    // Use empty margin on the box side first. Keep the price scale and all the fitted candles and levels.
    const perPixel = (top - bottom) / height;
    const inset = height - navTop(height) - 3; // button inside the plate's border and padding
    const boxBelow = hi - s.idrH >= s.idrL - lo;
    const shift = boxBelow ? s.idrL - inset * perPixel - bottom : s.idrH + inset * perPixel - top;
    const delta = clamp(shift, Math.min(0, hi + 2 * perPixel - top), Math.max(0, lo - 2 * perPixel - bottom));
    return [bottom + delta, top + delta];
  }
  const bodyW = S => { if (S >= 2.5 && S <= 4) return 3; const c = 1 - 0.12 * Math.atan(Math.max(4, S) - 4) / (Math.PI * 0.5); let w = Math.max(1, Math.min(Math.floor(S * c), Math.floor(S))); if (w >= 2 && w % 2 === 0) w -= 1; return w; };

  // ---------- drawing ----------
  function render(full) {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    const bw = PX.w && Math.abs(PX.w - W * dpr) < 2 ? PX.w : Math.round(W * dpr), bh = PX.h && Math.abs(PX.h - H * dpr) < 2 ? PX.h : Math.round(H * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    PX.x = W ? bw / W : dpr; PX.y = H ? bh / H : dpr;
    // «Кластеры DR» (clusters235.js, operator 09.12): with the eye on the chart is drawn without the family, as on
    // TradingView; the panel, the toolbar, the voice and the checks keep the whole context (ctx0)
    const ctx0 = cur(), solo = clOn(), ctx = solo ? Object.assign({}, ctx0, { F: null, keep: null, solo: true }) : ctx0;
    if (solo) clPoll();
    continuationSeed(ctx);
    if (ICFG.enabled && (!scenePacket() || !TRIAL.arrive || hv()?.k !== 'arrive')) { IS.selection = null; IS.pathEvidence = null; }
    if (st.pinLvl && ctx.s.drH != null) { const l = levels(ctx.s).find(z => z.id === st.pinLvl); if (l) st.pin = { k: 'lvl', id: l.id, l }; st.pinLvl = null; }
    if (st.pinZone && ctx.F) { st.pin = { k: 'zone', ev: st.ev, i: st.pinZone - 1 }; st.pinZone = null; }
    V = geom(ctx);
    V.win = null;
    V.tpScenario = tpScenario(ctx);
    V.tpFocus = tpFocusOf(ctx);
    const c = g2;
    c.setTransform(PX.x, 0, 0, PX.y, 0, 0);
    Object.assign(C, { dr: cfg.dr, idr: cfg.idr, mid: cfg.mid, std: cfg.std, stdOn: cfg.std, vib: cfg.viC, up: cfg.upC, dn: cfg.dnC, bg: cfg.bg });
    c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
    c.save(); c.beginPath(); c.rect(V.plot.x, V.plot.y, V.plot.w, V.plot.h); c.clip();
    const F = ctx.F, mapCtx = pbMapContext(ctx), cloudCtx = pbCloudContext(mapCtx);
    PB.paint = !!mapCtx.F?._pb;
    if (solo) clDraw(c, ctx);         // «Кластеры DR»: behind everything, as the script's behind_chart
    drawBoxes(c, ctx);
    if (!solo) drawMidnight(c, 0, V.plot.h);
    drawPastStd(c, ctx);              // STD grids of ADR, ODR, yesterday's RDR, both sides (operator 02.12, fourth round)
    if (st.L.prev) drawPrev(c, ctx);
    drawRefs(c, ctx);                 // script 90's PDH … PML, 8:30, 9:30 (operator 02.12)
    if (!solo) drawRiz(c, ctx);       // the strong RIZ of TradingView, under the candles as RIZ (operator 18.12; riz235.js); its digits: drawRizDigits
    if (!solo) drawSess90(c, ctx);    // (hidden by «Кластеры DR», as 90's slHighLines on TradingView) script 90's session highs / lows, blue / taken dashed crimson (operator 09.12; sess90235.js)
    if (st.L.vib && !solo) drawVib(c, ctx);
    // the corridor of a hovered band first (its prices on the scale), then the link (its time on the axis), then the film
    if (F && !continuationMode() && !ancOn()) { drawHighlight(c, mapCtx); linkOf(mapCtx); }
    if (continuationMode()) continuationDraw(c,ctx);
    if (F && st.mode === 'path') drawFilm(c, ctx);
    drawLevels(c, ctx);
    drawKnots(c, ctx);                // knots of STD levels of different sessions (operator 02.12); over today's grid, so a
                                      // step of today's that meets another session's shows green (seventh round)
    drawSd10Midnight(c, ctx);
    drawReference(c, ctx);
    if (F && st.mode === 'bounds' && !ancOn()) { if (st.L.zones) drawClouds(c, cloudCtx); drawMemberPath(c, mapCtx); }
    if (F && st.mode === 'bounds' && !continuationMode() && !ancOn()) drawMxCells(c, mapCtx);      // the layer «Клетки» (matrix235.js)
    if (F && !continuationMode() && !ancOn()) drawZones(c, cloudCtx, 'under');
    if (F && F._tp && !continuationMode() && !ancOn()) tpGhosts(c, cloudCtx, 'under');      // TP: the pullback places of the other windows (tp235.js)
    if (F && F._tp && st.mode === 'bounds' && V.projW && !continuationMode() && !ancOn()) tpReachLines(c, F, ctx);   // TP-2.0 Ч12: 70 % and 50 % across the chart (tp235.js)
    // operator 07.12 (later): after the break the same lines as they stood before it, to the session end (tp235.js::tpKeep)
    if (F && !F._tp && ctx.keep && st.mode === 'bounds' && !continuationMode() && !ancOn()) tpReachLines(c, ctx.keep.G, ctx);
    if (F && V.lk && V.lk.row && V.lk.k0 != null) drawBandProfile(c, ctx, V.lk, 'body');
    if (F && ancOn()) ancChart(c, ctx);   // «От этой свечи» (anc235.js, operator 25.11): instead of the places and windows
    if (F && anqOn() && !ancOn() && !continuationMode()) anqChart(c, ctx);   // the quiet layer over the main map (PROTOTYPE 07.12)
    tpFocusPlot(c);
    if (!solo) ntDraw(c);                                            // a notification clicked in «Сводка» (notify235.js), under the candles
    hhDraw(c);                                                       // 1HH clicked in «Сводка» (hh1235.js), under the candles
    // operator 03.12 (evening): the stars are a background, the candles in front of them («свечи были перед ними»)
    if (F && st.mode === 'bounds' && st.L.pts && !ancOn()) drawPoints(c, cloudCtx);
    if (F && F._tp && !continuationMode() && !ancOn()) tpGhosts(c, cloudCtx, 'over');
    if (!solo) drawRizDigits(c, ctx);   // the strong RIZ's digits, over the haze and under the candles (operator 19.12: as TradingView draws them)
    drawCandles(c, ctx);
    if (!solo) drawCircles90(c, ctx);   // script 90's 3-6-9 circles from TradingView (operator 27.11.2026)
    tpFocusCount(c);
    if (F && !continuationMode()) drawNowRange(c, ctx);
    if (F && !continuationMode()) drawNowMarks(c, ctx);
    drawPills(c, ctx);
    if (!continuationMode()) drawNow(c, ctx);
    if (F && F._tp && st.mode === 'bounds' && !continuationMode() && antOn() && !ancOn()) antChart(c, ctx);   // «Слой от Anthropic» (ant235.js)
    if (F && F._tp && st.mode === 'bounds' && !continuationMode() && !antOn() && !ancOn()) tpReachChart(c, ctx);   // the levels 70 / 50 over the chart (operator 24.11)
    if (ctx0.F) tpVoice(ctx0);   // (operator 07.12: also after a break, to drop them on TradingView) their voice on the minute data (lab/dr_voice.py), whatever is drawn
    if (F && !continuationMode() && !ancOn()) drawLink(c, mapCtx);
    if (V.tpWindowMarker) drawVisitRing(c, V.tpWindowMarker.F, V.tpWindowMarker.marker);
    if (F && st.mode === 'bounds' && !ancOn()) drawPair(c, mapCtx);
    if (F) drawSweeps(c, ctx);
    if (F && !continuationMode() && !ancOn()) drawZones(c, cloudCtx, 'over');
    if (F && !continuationMode() && !ancOn()) drawArea(c, mapCtx);
    if (F && st.mini) drawMini(c, ctx);
    if (F && !continuationMode() && !ancOn()) drawBandClockStars(c, mapCtx);
    // the places' name boxes of this frame, for the next frame's lines to break under them (tpReachChart draws first)
    TP_LBL = [...(V.zoneHit || []), ...(V.tpGhostHit || [])].map(q => q.box).filter(Boolean);
    drawTags(c, ctx);
    if (!continuationMode() && !solo) profChart(c, ctx);   // «Профиль дня»: the lines that define the chosen profile (prof235.js)
    drawAlerts(c);
    drawAnnotations235(c, ctx);
    c.restore();
    if (F && V.stripOn) { c.save(); c.globalAlpha = cfg.bandA / 100; drawBand(c, mapCtx); c.restore(); }   // full zone events, never the compact cloud's display nodes
    drawPriceAxis(c, ctx);
    if (F && V.projW) drawProj(c, pbProjectionContext(mapCtx));
    drawTimeAxis(c, ctx);
    drawLegend(c, ctx);
    V.fastKey = alHotId() + '|' + (V.tpFocus?.shown && !V.win && st.mx >= 0 ? snapT(V.T(st.mx)) : '');
    drawXov();
    tpPulse(ctx);
    PB.paint = false;
    if (full) { toolbar(ctx0); panelHtml(ctx0); }
    else panelMarks();
    showTip(st.hover);
    profBox(ctx0);   // «Профиль дня» — the box under the family's snapshot (prof235.js, operator 25.11)
    details(ctx);
    if (st.geo) geoDump(ctx);
    placeNav();
    if (ctx0.F) verifySoon();
  }
  const hv = () => PB.paint ? pbVisualHover(st.hover || st.pin) : st.hover || st.pin;

  function drawBoxes(c, ctx) {
    V.boxLbl = [];   // the boxes' names, kept clear of the zone names (drawZones)
    for (const k of ORDER) {
      const s = sess(ctx.D, k, ctx.obs, ctx.live);
      if (s.drH == null || s.status === 'forming' && k !== ctx.s.k) continue;
      const x0 = V.X(s.start), x1 = V.X(s.formed), y0 = V.Y(s.drH), y1 = V.Y(s.drL);
      // box colour (operator 2026-09-29): green / red by the box's close against its open, grey while it forms or is flat;
      // gradient = strongest over the IDR body, fading to the DR wick edges
      const col = s.status === 'forming' || s.close == null || s.close === s.open ? '#8B93A1' : s.close > s.open ? C.up : C.dn;
      const a = cfg.boxA / 100 * (k === ctx.s.k ? 1 : 0.6);
      if (cfg.boxFill === 'none') { c.fillStyle = k === ctx.s.k ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.025)'; }
      else if (cfg.boxFill === 'solid') { c.fillStyle = rgba(col, 0.3 * a); }
      else {
        const g = c.createLinearGradient(0, y0, 0, y1), f = p => Math.min(1, Math.max(0, (V.Y(p) - y0) / Math.max(1, y1 - y0)));
        const ih = f(s.idrH), il = f(s.idrL);
        g.addColorStop(0, rgba(col, 0.06 * a)); g.addColorStop(ih, rgba(col, 0.42 * a)); g.addColorStop((ih + il) / 2, rgba(col, 0.5 * a));
        g.addColorStop(Math.max(ih, il), rgba(col, 0.42 * a)); g.addColorStop(1, rgba(col, 0.06 * a));
        c.fillStyle = g;
      }
      c.fillRect(x0, y0, x1 - x0, y1 - y0);
      c.fillStyle = k === ctx.s.k ? C.text2 : C.text3; c.font = '600 11px ' + FONT; c.textBaseline = 'bottom';
      c.fillText(k, x0 + 2, y0 - 3);
      V.boxLbl.push([x0, y0 - 17, x0 + 6 + c.measureText(k).width, y0 - 1]);
    }
    // the previous trading day's RDR box (09:30-10:30 yesterday), quiet, when its candles are on the screen
    if (PREV && ctx.D.bars.some(b => b.t >= PREV.start && b.t < PREV.formed)) {
      const x0 = V.X(PREV.start), x1 = V.X(PREV.formed), y0 = V.Y(PREV.drH), y1 = V.Y(PREV.drL);
      if (x1 > 0) {
        const col = PREV.close == null || PREV.close === PREV.open ? '#8B93A1' : PREV.close > PREV.open ? C.up : C.dn;
        c.fillStyle = rgba(col, 0.13 * cfg.boxA / 100); c.fillRect(x0, y0, x1 - x0, y1 - y0);
        c.fillStyle = C.text3; c.font = '600 11px ' + FONT; c.textBaseline = 'bottom'; c.fillText('RDR', x0 + 2, y0 - 3);   // operator 02.12: no date
      }
    }
  }
  // operator 2026-10-06: New York midnight as an orange dashed line over the whole height (chart and time band), so the
  // dimmer candles of the previous trading day are clearly set apart; drawn under the candles
  function drawMidnight(c, y0, y1) {
    const x = pxX(V.X(0));
    if (x < 0 || x > V.plot.w) return;
    c.save(); c.strokeStyle = rgba('#F29A38', cfg.midnightA / 100); c.lineWidth = 1; c.setLineDash([6, 3, 1, 3]);
    c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); c.restore();
  }
  function prevList(ctx) {
    const i = ORDER.indexOf(ctx.s.k), out = PREV ? [{ k: 'PREV', name: PREV.name, col: C.PREV, s: PREV }] : [];
    for (let j = 0; j < i; j++) { const s = sess(ctx.D, ORDER[j], ctx.obs, ctx.live); if (s.drH != null && s.complete) out.push({ k: ORDER[j], name: ORDER[j], col: C[ORDER[j]], s }); }
    return out;
  }
  // ---------- the line grammar of 23.5 (operator 02.12, second round; meaning/13 «Грамматика линий») ----------
  // Every kind of line has its own drawing, so the eye learns it:
  //   solid            DR of a session (today's white; yesterday's RDR steel; ODR pink; ADR lavender)
  //   short dash       today's IDR (only the session on screen)
  //   soft band        the IDR of a past session: from its DR edge to its IDR edge, never a second line
  //   round dots       opens: 8:30 coral, 9:30 yellow (= the RDR open), the ADR / ODR open in its hue
  //   dash-dot         00:00 NY, the same pattern as the midnight vertical
  //   long dash + tag  TradingView's script 90: PDH / PDL, PWH / PWL, PMH / PML, its colours, a filled tag as there
  //   fine dash        a knot of STD levels of different sessions within a couple of points (a trigger)
  // A label stands ON its line, in a gap cut out of it (as TradingView writes a line's text), in the line's colour.
  // operator 02.12 (third round): calmer by about a fifth — less saturated hues, fainter bands and labels — and weight by
  // importance: the higher the timeframe or the more decisive the level, the thicker its line and the larger its tag
  // (RDR > ODR > ADR; PMH > PWH > PDH; 9:30 > 8:30). Each family has its own lettering, so it is known before it is read:
  // sessions — plain sans, in the session's colour; times (8:30, 9:30, 00:00) — monospaced figures; levels of the higher
  // timeframes (PDH … PML) — bold capitals on a filled tag.
  const SESS_STY = { ADR: { col: '#8E86C0', a: 0.5, w: 1.1, fs: 9.5 }, ODR: { col: '#C483A8', a: 0.62, w: 1.4, fs: 10 }, RDR: { col: '#8B9DB6', a: 0.75, w: 1.9, fs: 10.5 } };
  const styOf = k => SESS_STY[k === 'PREV' ? 'RDR' : k] || SESS_STY.RDR;
  // operator 08.12: DR / IDR levels and their names white for every session (line, dashed IDR, name), RDR thickest;
  // the opacity of a past session's DR edge by session (it was 0.5 / 0.62 / 0.75 in the session's colour: «не видно»)
  const DR_W = '#FFFFFF', DR_I = '#E6E9EE', DR_T = '#EEF1F5', DR_A = { ADR: 0.7, ODR: 0.78, RDR: 0.9 };
  // operator 03.12: PDH / PWH are very important levels — brighter, thicker, a larger tag of their own shape (a flag that
  // points at its line), and never in the blue of the 70 % / 50 % levels (cfg.X): PDH hot pink, PWH bright magenta,
  // brighter than the soft pink of ODR and the lavender of ADR
  // operator 09.12: «линию предыдущего … Low … более яркие … сливается со всем фоном. Тут очень много тоже красного …
  // каким-то другим цветом»: PDH / PDL out of the pinks and reds (candles down, 1HH short, overtaken windows) into a bright
  // turquoise of their own, apart from the sky blue of 70 % / 50 % and the teal of the candles up; after the touch the
  // dashed line stays bright (drawRefs)
  const REF_C = { PDH: '#3FE6D4', PDL: '#3FE6D4', PWH: '#E54BFF', PWL: '#E54BFF', PMH: '#B38CFF', PML: '#B38CFF', '8:30': '#C98A72', '9:30': '#E2B33C' };
  // line width, tag font size, line opacity by importance
  const REF_W = { PDH: [2, 11, 0.95], PDL: [2, 11, 0.95], PWH: [2.4, 12, 0.95], PWL: [2.4, 12, 0.95], PMH: [2.8, 12.5, 0.95], PML: [2.8, 12.5, 0.95], '8:30': [1.6, 9.5, 0.7], '9:30': [2.6, 12, 0.95] };
  const MONO = 'Consolas, "Cascadia Mono", "SF Mono", Menlo, monospace';
  // operator 02.12 (sixth round): the knot's tolerance a third of what it was — «буквально 1 пункт» on NQ
  const CF_TOL = { NQ: 1, ES: 0.25, YM: 2 };
  const PREV_END = -480;   // yesterday's RDR ends at 16:00 (-480 min from today's midnight)
  const prevEnd = P => P.k === 'PREV' ? PREV_END : SESS[P.k].end;
  const prevTol = P => Math.max(0.1 * (P.s.idrH - P.s.idrL), 4 * ((A.day && A.day.tick) || 0.25));
  const closedBars = ctx => { const by = ctx.live ? NOW + 5 : ctx.obs; return ctx.D.bars.filter(b => b.t + 5 <= by); };
  // ---------- ahead / reached (operator 02.12, fifth round; meaning/30-fasety-linij-23-5.md) ----------
  // «Всё, что достигнуто — пунктиром. Всё, что ожидается — жирное». A level is AHEAD until a closed M5 trades at it
  // (low ≤ level ≤ high) after the level was born; from that candle on it is REACHED: the line goes on dashed, thinner
  // and quieter, its tag turns hollow. The solid part before the touch keeps the history: «it waited until here».
  const REACHED_DASH = [3, 4];   // short, so it is never taken for today's IDR (a long dash)
  function reachT(ctx, p, from) {
    for (const b of closedBars(ctx)) if (b.t >= from && b.l <= p && b.h >= p) return b.t;
    return null;
  }
  function stateLine(c, p, x0, hitT, col, w, a, ra = 0.55, rw = 0.8) {
    const y = pxY(V.Y(p)), xa = Math.max(0, x0);
    if (y < 0 || y > V.plot.h || xa >= V.plot.w) return;
    // operator 08.12: «если он был снятый, то пунктиром по всей длине, а не по половине … если уже сняли, то пунктир
    // везде» — a reached level is dashed from its start, not solid up to the touch
    const xh = hitT == null ? V.plot.w : xa;
    w = LW(w); a = LA(a);
    c.setLineDash([]); c.lineWidth = w; c.strokeStyle = rgba(col, a);
    if (xh > xa) { c.beginPath(); c.moveTo(xa, y); c.lineTo(xh, y); c.stroke(); }
    if (hitT != null && xh < V.plot.w) {
      c.lineWidth = Math.max(1, w * rw); c.strokeStyle = rgba(col, a * ra); c.setLineDash(rw < 1 ? REACHED_DASH : [6, 4]);
      c.beginPath(); c.moveTo(xh, y); c.lineTo(V.plot.w, y); c.stroke(); c.setLineDash([]);
    }
  }
  // the price is at the level now: the last closed M5 touches it within a tenth of that session's IDR
  function prevActive(ctx, P, p) {
    const b = closedBars(ctx).pop();
    return !!b && b.l <= p + prevTol(P) && b.h >= p - prevTol(P);
  }
  // operator 02.12: a past level earns its length. After its session ended, the price came to it (a closed M5 within a
  // tenth of its IDR) and went away from it again, back to the side it came from, by at least half that session's IDR
  // within the next hour, before closing through it. Returns the minute of that touch, or null.
  function prevReaction(ctx, P, p) {
    const bars = closedBars(ctx), tol = prevTol(P), away = Math.max(0.5 * (P.s.idrH - P.s.idrL), 8 * ((A.day && A.day.tick) || 0.25));
    for (let i = 1; i < bars.length; i++) {
      const b = bars[i];
      if (b.t < prevEnd(P) || !(b.l <= p + tol && b.h >= p - tol)) continue;
      const from = Math.sign(bars[i - 1].c - p);
      if (!from) continue;
      for (let j = i; j < Math.min(bars.length, i + 13); j++) {
        const q = bars[j];
        if (j > i && from * (q.c - p) < -tol) break;                     // closed through it: no reaction
        if (from > 0 ? q.h >= p + away : q.l <= p - away) return b.t;
      }
    }
    return null;
  }
  // the two edges of every past session: its DR edge with the band to its IDR edge; alive = carried to the right edge
  function prevEdges(ctx) {
    const out = [];
    for (const P of prevList(ctx)) for (const dir of [1, -1]) {
      const dr = dir > 0 ? P.s.drH : P.s.drL, idr = dir > 0 ? P.s.idrH : P.s.idrL;
      const rx = prevReaction(ctx, P, dr), now = prevActive(ctx, P, dr);
      out.push({ P, dir, dr, idr, rx, alive: rx != null || now, name: (P.k === 'PREV' ? 'RDR' : P.k) + (dir > 0 ? ' high' : ' low') });
    }
    return out;
  }
  function drawPrev(c, ctx) {
    const h = hv(), f = cfg.prevA / 46;
    for (const E of prevEdges(ctx)) {
      const P = E.P, sty = styOf(P.k), x0 = Math.max(0, V.X(P.k === 'PREV' ? P.s.start : SESS[P.k].start));
      // operator 07.12 (evening, ES: the ADR IDR low one tick from today's IDR high, the cursor took today's line and the
      // band stayed short): whatever the cursor is on, a price within a tick of this edge lights the band up too
      const hp = h ? (h.k === 'prev' ? h.p : h.k === 'lvl' && h.l ? h.l.p : Number.isFinite(h.p) ? h.p : null) : null, tk = ((A.day && A.day.tick) || 0.25) + 1e-6;
      const onI = hp != null && (h.k !== 'prev' || h.id === P.k) && Math.abs(hp - E.idr) < (h.k === 'prev' ? 1e-6 : tk);
      const on = onI || (hp != null && (h.k !== 'prev' || h.id === P.k) && Math.abs(hp - E.dr) < (h.k === 'prev' ? 1e-6 : tk));
      // operator 07.12 (NQ: the ADR low under the cursor stopped at its own end, yesterday's RDR ran on): a level under the
      // cursor goes on to the right edge, whatever its resting length — «чтобы эта линия продолжалась»
      const x1 = E.alive || on ? V.plot.w : Math.min(V.plot.w, V.X(prevEnd(P)));
      if (x1 <= x0) continue;
      const ya = V.Y(E.dr), yb = V.Y(E.idr), y = pxY(ya);
      // the band fades from the DR edge toward the IDR edge (the wick part of the box hour); operator 02.12 (fourth round):
      // about 15 % brighter, so the place where the IDR began is seen
      // operator 08.12: «уровни DR, IDR белыми … не делай их в цветах, как ты закрашиваешь … надписи … все делай белыми.
      // Просто что RDR жирнее … на 23,5 вообще не видно»: the band, the DR edge, its notch and its name are white for
      // every session; the session shows in the width only (ADR thinnest, RDR thickest)
      const g = c.createLinearGradient(0, ya, 0, yb), ba = Math.min(1, on ? 0.3 : (E.alive ? 0.085 : 0.05) * f);
      g.addColorStop(0, rgba(DR_W, ba)); g.addColorStop(1, rgba(DR_W, ba * 0.4));
      c.fillStyle = g; c.fillRect(x0, Math.min(ya, yb), x1 - x0, Math.max(1, Math.abs(yb - ya)));
      c.strokeStyle = rgba(DR_W, on ? 1 : LA(Math.min(1, DR_A[P.k === 'PREV' ? 'RDR' : P.k] * (E.alive ? 1 : 0.7) * f))); c.lineWidth = on ? sty.w + 0.8 : LW(sty.w); c.setLineDash([]);
      c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
      // operator 02.12: where the band ends — the IDR edge — over the box hour only; fourth round: white, in the long dash
      // of the PDH / PWH lines, so it is seen
      // operator 07.12: the IDR edge under the cursor goes on to the right edge too
      const xb1 = onI ? V.plot.w : Math.min(V.plot.w, V.X(P.s.formed)), yi = pxY(yb);
      if (xb1 > x0) {
        c.strokeStyle = rgba('#E6E9EE', on ? 1 : LA(0.72)); c.lineWidth = LW(1.2); c.setLineDash([12, 5]);
        c.beginPath(); c.moveTo(x0, yi); c.lineTo(xb1, yi); c.stroke(); c.setLineDash([]);
      }
      // where the level earned its length: a small notch at the touch the price turned from
      if (E.rx != null && !on) { const xr = V.X(E.rx + 2.5); if (xr > x0 && xr < V.plot.w) { c.fillStyle = rgba(DR_W, 0.9); c.fillRect(Math.round(xr) - 1, y - 3.5, 2, 7); } }
    }
  }
  // TradingView's script 90 on today's screen: PDH / PDL (our own M5, the futures' previous day 18:00–17:00 ET),
  // PWH … PML (read from script 90 on the TradingView pane), the 8:30 and 9:30 opens (the open of that candle)
  function refLevels(ctx) {
    if (ctx.solo) return [];          // «Кластеры DR»: hidden as on TradingView (clusters235.js)
    const out = [], R = (A.src === 'live' && A.day && A.day.refs) || {}, by = ctx.live ? NOW + 5 : ctx.obs;
    // born: the higher-timeframe levels with the futures day (18:00 ET), an open with its own candle — reached when a
    // later candle comes back to it
    for (const k of ['PMH', 'PML', 'PWH', 'PWL', 'PDH', 'PDL']) if (Number.isFinite(R[k])) out.push({ id: k, p: R[k], col: REF_C[k], kind: 'ref', t0: -360, hit: reachT(ctx, R[k], -360) });
    for (const [t, nm] of [[510, '8:30'], [570, '9:30']]) {
      const b = ctx.D.bars.find(q => q.t === t);
      if (b && b.t < by) out.push({ id: nm, p: b.o, col: REF_C[nm], kind: 'open', t0: t, hit: reachT(ctx, b.o, t + 5) });
    }
    return out;
  }
  // fifth round: every one of them a solid line while ahead, dashed from the touch on (the pattern no longer names the
  // kind: the tag's shape does — a hexagon for the static levels of the higher timeframes, a round pill for the times)
  function drawRefs(c, ctx) {
    // operator 03.12: PDH … PML after the touch keep their width, a little dimmer (as the 70 % / 50 % levels)
    for (const r of refLevels(ctx)) { const [lw, , la] = REF_W[r.id]; if (r.kind === 'ref') stateLine(c, r.p, V.X(r.t0), r.hit, r.col, lw, la, r.id[1] === 'D' ? 0.9 : 0.6, 1); else stateLine(c, r.p, V.X(r.t0), r.hit, r.col, lw, la); }
  }
  // operator 02.12 (fourth round): «постоянно держи в две стороны ADR и ODR, и предыдущего дня RDR, Standard Deviation
  // все». Sixth round: a past session's grid (prevList: yesterday's RDR and today's sessions before the one on screen),
  // both sides, steps 0,5 … 4 and 10 from the IDR edges, is drawn over the width of ITS OWN BOX only, each step named at
  // the left of the box («0,5», «1» … «10»), as today's box names its fractions; only the steps that meet another
  // session's (the knots, drawKnots) go on to the right edge — «чтобы не было куча всяких линий». The grid of the
  // session on screen goes to the right edge (drawLevels).
  const stepLbl = j => j % 2 ? num(j * 0.5, 1) : String(j / 2);
  // a step that is a member of a knot, circled (right-aligned at xr, as the step names): green — a knot of two grids;
  // white filled, dark figures — a step at a DR / IDR edge of another session (operator 07.12 evening); grey once reached
  function knotRing(c, t, xr, y, K, fs) {
    c.save(); c.font = (K.n >= 3 ? '700 ' : '600 ') + fs + 'px ' + FONT; c.textAlign = 'right'; c.textBaseline = 'middle';
    const tw = c.measureText(t).width, rh = fs + 6, rw = Math.max(rh, tw + 10), rx = xr - tw / 2 - rw / 2, ka = K.hit != null ? 0.6 : 1, col = knotCol(K);
    c.fillStyle = K.dr && K.hit == null ? rgba(col, 0.95) : C.bg; roundRect(c, rx, y - rh / 2, rw, rh, rh / 2); c.fill();
    c.strokeStyle = rgba(col, ka); c.lineWidth = K.hit != null ? 1.1 : 1.5; c.stroke();
    c.fillStyle = K.dr && K.hit == null ? '#0B0C10' : rgba(col, ka); c.fillText(t, xr, y + 0.5);
    c.restore();
  }
  function pastStd(ctx) {
    const out = [], rays = new Set(sd10Rays(ctx).map(r => r.k));
    for (const P of prevList(ctx)) {
      const s = P.s, w = s.idrH - s.idrL;
      if (!(w > 0)) continue;
      for (const dir of [1, -1]) for (const j of STD_STEPS) {
        if (j === 20 && rays.has(P.k)) continue;          // its ±10 is the brown ray with «10» at the right
        const p = (dir > 0 ? s.idrH : s.idrL) + dir * j * w / 2;
        out.push({ P, dir, j, p, name: (P.k === 'PREV' ? 'RDR вчера' : P.k) + ' ' + stepName(j, dir > 0) });
      }
    }
    return out;
  }
  // seventh round (operator 02.12: «ты забыл с предыдущего RDR тоже показывать Standard Deviation»): yesterday's RDR box
  // (9:30–10:30 of the day before) lies left of any view of today, so its grid stands PINNED at the left edge of the
  // chart, an hour wide, its steps named as the others, «RDR вчера» where its box would be. Only while the left edge is
  // free of boxes (today's or a past session's): over a box the column would be read as that box's grid. Its knots are
  // green lines across the chart whatever the view (drawKnots).
  const PIN_X = 30;
  function prevPin(ctx) {
    const L = prevList(ctx), P = L.find(P => P.k === 'PREV');
    if (!P || V.X(P.s.formed) > 0) return null;
    const pin = { x0: PIN_X, x1: PIN_X + Math.max(24, Math.min(60, V.X(60) - V.X(0))) };
    const boxes = L.filter(Q => Q.k !== 'PREV').map(Q => Q.s).concat(ctx.s && ctx.s.drH != null ? [ctx.s] : []);
    for (const s of boxes) if (V.X(s.formed) > 0 && V.X(s.start) < pin.x1 + 24) return null;
    return pin;
  }
  function drawPastStd(c, ctx) {
    if (!st.L.pstd || !st.L.std) return;
    const h = hv(), pxPer = V.plot.h / (V.p1 - V.p0), fs = cfg.fracLbl, KM = knotMap(ctx), pin = prevPin(ctx);
    let pinShown = 0;
    c.save(); c.textAlign = 'right'; c.textBaseline = 'middle';
    for (const q of pastStd(ctx)) {
      const s = q.P.s, pinned = q.P.k === 'PREV' && pin, y = pxY(V.Y(q.p));
      const on = h && h.k === 'pstd' && Math.abs(h.p - q.p) < 1e-9;
      // operator 07.12: a step under the cursor goes on to the right edge (at rest it spans its own box)
      const x0 = pinned ? pin.x0 : V.X(s.start), x1 = on ? V.plot.w : pinned ? pin.x1 : Math.min(V.plot.w, V.X(s.formed));
      if (x1 <= 0 || x0 >= V.plot.w || y < 0 || y > V.plot.h) continue;
      if (pinned) pinShown++;
      const sty = styOf(q.P.k), K = KM.get(q.P.k + '|' + q.dir + '|' + q.j);
      c.strokeStyle = rgba(sty.col, on ? 1 : LA(0.3 + 0.2 * sty.a)); c.lineWidth = on ? 1.6 : LW(1); c.setLineDash([]);
      c.beginPath(); c.moveTo(Math.max(0, x0), y); c.lineTo(x1, y); c.stroke();
      // the step at the left of the box, small, on a dark plate; all of them while the steps stand ≥ 11 px apart, else
      // the whole ones, else only the 10; a step in a knot always, in the knot's green (seventh round)
      const stepPx = (s.idrH - s.idrL) / 2 * pxPer;
      if (x0 - 4 > 10 && (K || stepPx >= 11 || (stepPx >= 5.5 && q.j % 2 === 0) || q.j === 20)) {
        const t = stepLbl(q.j);
        c.font = (K && K.n >= 3 ? '700 ' : K ? '600 ' : '') + fs + 'px ' + FONT;
        const tw = c.measureText(t).width;
        if (K) { knotRing(c, t, x0 - 4, y, K, fs); continue; }   // operator 03.12: each member of a knot circled
        c.fillStyle = rgba(C.bg, 0.85); c.fillRect(x0 - 4 - tw - 2, y - fs / 2 - 1.5, tw + 4, fs + 3);
        c.fillStyle = rgba(mixHex(sty.col, '#8C95A3', 0.35), on ? 1 : 0.8); c.fillText(t, x0 - 4, y);
      }
    }
    // the name of the pinned grid where its box would be (between its two IDR edges), quiet, as the box names
    if (pin && pinShown) {
      const P = prevList(ctx).find(P => P.k === 'PREV'), ym = V.Y((P.s.idrH + P.s.idrL) / 2);
      if (ym > 12 && ym < V.plot.h - 6) {
        c.textAlign = 'left'; c.font = '500 9.5px ' + FONT;
        c.fillStyle = rgba(DR_T, 0.85); c.fillText('RDR вчера', 6, ym);
      }
    }
    c.restore();
  }
  // operator 02.12: the STD levels of ADR, ODR, today's RDR and yesterday's RDR stay after their session, but only where
  // levels of two or more sessions meet within a couple of points (CF_TOL): such a knot is a place the price may come
  // to. Each session's grid on both sides (since 07.12; before, the side in play of the session on screen only),
  // steps 0,5 … 4 and 10 of its IDR from its IDR edge, as the STD grid of the screen. A knot the price has reached
  // after it formed ends there.
  // operator 03.12: a knot is named in a fixed order — RDR, yesterday's RDR, ODR, ADR — one entry per session
  // operator 07.12 (evening): «слева направо … предыдущий регуляр день … с самого левого края» — the names in the order of
  // time: yesterday's RDR, ADR, ODR, today's RDR (was RDR · RDR вчера · ODR · ADR since 03.12)
  const KNOT_ORD = { PREV: 0, ADR: 1, ODR: 2, RDR: 3 };
  const knotOrder = g => [...new Map(g.map(q => [q.k, q])).values()].sort((a, b) => (KNOT_ORD[a.k] ?? 9) - (KNOT_ORD[b.k] ?? 9));
  function stdLv(ctx) {
    const lv = [];
    const add = (k, s, side, from) => {
      if (!side || !(s.idrH > s.idrL)) return;
      const w = s.idrH - s.idrL, edge = side > 0 ? s.idrH : s.idrL;
      for (const j of STD_STEPS) lv.push({ k, j, side, start: s.start, p: edge + side * j * w / 2, name: (k === 'PREV' ? 'RDR вчера' : k) + ' ' + stepName(j, side > 0), from });
    };
    // operator 02.12 (fourth round): every grid on both sides. Operator 07.12 (ES: «ODR +3 · ADR +0,5» vanished when the
    // long ODR broke short): «они должны всегда целый день, если они не достигнуты, оставаться зелёными» — the knots no
    // longer follow the side in play of the session on screen: both sides of every grid, as lab/knots235.py records them
    // (the STD lines themselves still show only the side in play)
    if (PREV) for (const d of [1, -1]) add('PREV', PREV, d, PREV.formed);
    for (const k of ORDER) {
      const s = sess(ctx.D, k, ctx.obs, ctx.live);
      // operator 03.12 (evening): the box on screen still forming takes part as soon as its STD lines are drawn (RDR from
      // 10:00), both sides, rebuilt with each closed M5 as the box widens — «заранее … подготавливаться»; its knots count
      // as reached only from the box's end, as a formed one's
      const early = k === ctx.s.k && s.status === 'forming' && s.drH != null && !stdEarly(s);
      if (!early && (!s.complete || s.drH == null)) continue;
      for (const d of [1, -1]) add(k, s, d, s.formed);
    }
    return lv.sort((a, b) => a.p - b.p);
  }
  function stdKnots(ctx) {
    const lv = stdLv(ctx), tol = CF_TOL[A.inst] || 3, out = [], bars = closedBars(ctx);
    for (let i = 0; i < lv.length;) {
      let j = i + 1;
      while (j < lv.length && lv[j].p - lv[j - 1].p <= tol && lv[j].p - lv[i].p <= 2 * tol) j++;
      const g = lv.slice(i, j), ks = new Set(g.map(q => q.k));
      if (ks.size >= 2) {
        const p = g.reduce((a, q) => a + q.p, 0) / g.length, from = Math.max(...g.map(q => q.from)), lo = Math.min(...g.map(q => q.p)), hi = Math.max(...g.map(q => q.p));
        const hit = bars.find(b => b.t >= from && b.l <= hi && b.h >= lo);
        // n = how many sessions meet here; t0 = the start of the earliest one's box (the line is drawn from there);
        // mem = the steps that make it (session | side | step), to colour their numbers
        out.push({ p, lo, hi, from, t0: Math.min(...g.map(q => q.start)), n: ks.size, mem: g.map(q => q.k + '|' + q.side + '|' + q.j), hit: hit ? hit.t : null, name: knotOrder(g).map(q => q.name).join(' · '), segs: knotOrder(g).map(q => ({ k: q.k, step: stepName(q.j, q.side > 0) })) });
      }
      i = j;
    }
    return out;
  }
  // operator 07.12 (evening): «такие же самые кружки, только … белого цвета, заливка белая … когда совпадают standard
  // deviation … с low DR ADR предыдущей сессии» (ES: ODR −3,0 = ADR DR low 7264). A step of one session's grid that meets
  // a DR or IDR edge of ANOTHER session (yesterday's RDR, ADR, ODR, RDR; formed boxes), within the knots' tolerance, is
  // a white knot by the green knots' rules: the line from the later box's end until the price reaches it, then grey; the
  // step circled with a white fill; the name over the line («ODR −3 · ADR DR low»)
  const KNOT_W = '#F4F6FA';
  function drEdges(ctx) {
    const out = [], add = (k, s) => {
      if (!s || s.drH == null || !(s.idrH > s.idrL)) return;
      for (const [nm, p] of [['DR high', s.drH], ['IDR high', s.idrH], ['IDR low', s.idrL], ['DR low', s.drL]]) out.push({ k, nm, p, from: s.formed, start: s.start });
    };
    if (PREV) add('PREV', PREV);
    for (const k of ORDER) { const s = sess(ctx.D, k, ctx.obs, ctx.live); if (s.complete) add(k, s); }
    return out;
  }
  function drKnots(ctx) {
    const tol = CF_TOL[A.inst] || 3, lv = stdLv(ctx), by = new Map(), out = [], bars = closedBars(ctx);
    for (const e of drEdges(ctx)) for (const q of lv) {
      if (q.k === e.k || Math.abs(q.p - e.p) > tol) continue;
      const key = e.k + '|' + e.nm;
      if (!by.has(key)) by.set(key, { e, g: [] });
      by.get(key).g.push(q);
    }
    for (const { e, g } of by.values()) {
      const from = Math.max(e.from, ...g.map(q => q.from)), lo = Math.min(e.p, ...g.map(q => q.p)), hi = Math.max(e.p, ...g.map(q => q.p));
      const hit = bars.find(b => b.t >= from && b.l <= hi && b.h >= lo);
      out.push({ p: e.p, lo, hi, from, t0: Math.min(e.start, ...g.map(q => q.start)), n: 2, dr: 1, mem: g.map(q => q.k + '|' + q.side + '|' + q.j), hit: hit ? hit.t : null,
        segs: knotOrder(g).map(q => ({ k: q.k, step: stepName(q.j, q.side > 0) })).concat([{ k: e.k, step: e.nm }]).sort((a, b) => KNOT_ORD[a.k] - KNOT_ORD[b.k]) });
    }
    return out;
  }
  // seventh round (operator 02.12: «если есть совпадение … рисуй зелёным; ещё больше — те, которые 3 раза»): two
  // sessions — green; three or more — a brighter green, thicker; a mint green apart from the candles' teal
  const KNOT_G2 = '#4CBF86', KNOT_G3 = '#7DF0AE';
  // operator 03.12: a knot the price has reached is spent — grey and quieter, line, rings and tag alike («не зелёные, а
  // перекрашиваются в серый … и не такой яркий»)
  const KNOT_DONE = '#737A86';
  const knotCol = K => K.hit != null ? KNOT_DONE : K.dr ? KNOT_W : K.n >= 3 ? KNOT_G3 : KNOT_G2;
  // once per frame (the frame's ctx is a new object each render): knotMap, drawKnots and the names asked it 5–6 times
  const KNOTS_OF = new WeakMap();
  const allKnots = ctx => { let r = KNOTS_OF.get(ctx); if (!r) KNOTS_OF.set(ctx, r = stdKnots(ctx).concat(drKnots(ctx))); return r; };
  // operator 08.12: names of DR levels white («даже и надписи … все делай белыми»), soft so they do not take the eye
  const KNOT_NAME_C = { RDR: 'rgba(238,241,245,.78)', ODR: 'rgba(238,241,245,.7)', ADR: 'rgba(238,241,245,.7)' };
  function knotMap(ctx) {
    const m = new Map();
    // a step in a green knot and at a DR edge too keeps the green (the knots of the grids came first)
    if (st.L.std) for (const K of allKnots(ctx)) for (const k of K.mem) { const o = m.get(k); if (!o || (o.dr && !K.dr) || (!!o.dr === !!K.dr && o.n < K.n)) m.set(k, K); }
    return m;
  }
  function drawKnots(c, ctx) {
    if (!st.L.std) return;
    // operator 02.12 (fourth round): a knot not reached yet is the strongest of the STD lines; fifth round: solid while
    // ahead, dashed and nameless from the touch on; sixth round: the line bright, its name plain and small over the
    // middle of the line (drawKnotNames); seventh round: green, and drawn from the box of the earliest session in it
    // («дотягивай ту линию, которая с 3,5 RDR прошлой сессии … по экрану»), quieter until the knot formed (the later
    // box's end), so the picture does not say the knot was there before
    for (const K of allKnots(ctx)) {
      const col = knotCol(K), w = K.hit != null ? 1.1 : K.n >= 3 ? 2.2 : 1.5, a = K.hit != null ? 0.55 : K.n >= 3 ? 1 : 0.9;
      const xs = Math.max(0, V.X(K.t0)), xf = Math.min(V.plot.w, V.X(K.from)), y = pxY(V.Y(K.p));
      if (xf > xs && y >= 0 && y <= V.plot.h) {
        c.strokeStyle = rgba(col, LA(a * 0.4)); c.lineWidth = LW(1); c.setLineDash([]);
        c.beginPath(); c.moveTo(xs, y); c.lineTo(xf, y); c.stroke();
      }
      stateLine(c, K.p, V.X(K.from), K.hit, col, w, a);
    }
  }
  // the names of the knots not reached yet: small regular type just above the line, in the middle of its visible stretch,
  // with a soft shadow instead of a plate; drawn over the candles (drawTags calls it); «−1,0» written «−1»
  function drawKnotNames(c, ctx) {
    if (!st.L.std) return;
    c.save(); c.font = '9.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 3;
    const used = [];
    for (const K of allKnots(ctx)) {
      if (K.hit != null) continue;
      const y = Math.round(V.Y(K.p)), x0 = Math.max(0, V.X(K.from)), x1 = V.plot.w - 80;
      if (y < 14 || y > V.plot.h - 4 || x1 - x0 < 80) continue;
      // operator 08.12: «ADR шрифты плюс 1.5 ODR … не такими жирными. Я их и так прекрасно вижу, они … отнимают очень много
      // места»: regular weight, smaller, a little dimmer (was 600 10px for three sessions)
      c.font = '9px ' + FONT;
      // operator 03.12: the session names in their own colours — RDR white, ODR yellow, ADR a light green; «вчера», the
      // steps and the dots in the knot's green
      const kc = rgba(knotCol(K), K.n >= 3 ? 0.75 : 0.62), toks = [];
      (K.segs || []).forEach((q, i) => {
        const nm = q.k === 'PREV' ? 'RDR' : q.k;
        if (i) toks.push([' · ', kc]);
        toks.push([nm, KNOT_NAME_C[nm] || kc]);
        if (q.k === 'PREV') toks.push([' вчера', kc]);
        toks.push([' ' + q.step.replace(/,0\b/g, ''), kc]);   // a DR knot ends with the edge: «ADR DR low»
      });
      const t = toks.map(x => x[0]).join(''), tw = c.measureText(t).width;
      let xm = (x0 + x1) / 2;
      for (let n = 0; n < 4; n++) {
        const u = used.find(u => Math.abs(u.y - y) < 11 && Math.abs(u.x - xm) < (u.w + tw) / 2 + 12);
        if (!u) break;
        xm = u.x + (u.w + tw) / 2 + 16;
      }
      used.push({ x: xm, y, w: tw });
      c.textAlign = 'left'; let xt = xm - tw / 2;
      for (const [txt, col] of toks) { c.fillStyle = col; c.fillText(txt, xt, y - 2); xt += c.measureText(txt).width; }
      c.textAlign = 'center';
    }
    c.restore();
  }
  function vibsKnown(ctx) {
    const by = ctx.live ? NOW : ctx.obs;
    const min = cfg['vib' + A.inst] || 0;
    return ctx.D.vibs.filter(v => v.t + 5 <= by && v.hi - v.lo >= min - 1e-9).map(v => Object.assign({}, v, { fill: v.fill != null && v.fill + 5 <= by ? v.fill : null }));
  }
  function drawVib(c, ctx) {
    const h = hv();
    for (const v of vibsKnown(ctx)) {
      const x0 = V.X(v.t), x1 = v.fill != null ? V.X(v.fill + 5) : V.plot.w, y0 = V.Y(v.hi), y1 = V.Y(v.lo);
      if (x1 < 0 || x0 > V.plot.w) continue;
      const on = h && h.k === 'vib' && h.t === v.t;
      // a worked-out VI (touched) stops at the touch and takes the spent shade of the colour catalogue (entry 26)
      const vf = cfg.vibA / 20, done = v.fill != null, vc = done ? SPENT : C.vib;
      c.fillStyle = rgba(vc, Math.min(1, done ? (on ? 0.2 : 0.04 * vf) : on ? 0.55 : 0.2 * vf));
      c.fillRect(x0, y0 - 1, x1 - x0, Math.max(2, y1 - y0 + 2));
      if (on) { c.strokeStyle = rgba(vc, 0.95); c.lineWidth = 1; c.strokeRect(pxX(x0), pxY(y0 - 1), Math.round(x1 - x0) - 1, Math.max(2, Math.round(y1 - y0 + 2)) - 1); }
      c.fillStyle = rgba(vc, Math.min(1, done ? (on ? 0.25 : 0.12) * vf : on ? 0.9 : 0.5 * vf));
      c.fillRect(x0, y0 - 1, 1.5, Math.max(2, y1 - y0 + 2));
      // its name inside the rectangle at the right end, only when it fits (operator 2026-10-06)
      const hh = y1 - y0 + 2, xr = Math.min(x1, V.plot.w) - 4;
      if (v.fill == null && hh >= 10 && xr - Math.max(x0, 0) > 22) {
        c.font = '600 ' + Math.min(10, hh - 2).toFixed(1) + 'px ' + FONT; c.fillStyle = rgba(C.vib, 0.95); c.textAlign = 'right'; c.textBaseline = 'middle';
        c.fillText('VI', xr, (y0 + y1) / 2 + 0.5); c.textAlign = 'left';
      }
    }
  }
  // the price of a cell edge k / 10 in today's scale; a band [k0, k1) as a top / bottom pair of screen y
  const cellY = (F, k0, k1) => { const a = V.Y(F.u2p(k0 / 10)), b = V.Y(F.u2p(k1 / 10)); return [Math.min(a, b), Math.max(a, b)]; };
  // «Путь семьи»: one column per common clock M5, one cell per 0.1 SD; colour = the share of N on one fixed linear scale
  // 0…100 % for every column (spec §9.2: no normalisation to a column's or a row's own maximum); passed hours dimmer
  function drawFilm(c, ctx) {
    const F = ctx.F, sl = sliceOf(ctx), h = hv(), f = cfg.heatA / 100 * (V.lk && V.lk.row ? 0.35 : 1), col = cfg.path;
    for (const cd of filmOf(F)) {
      const x0 = V.X(cd.T - 5), x1 = V.X(cd.T);
      if (x1 < 0 || x0 > V.plot.w) continue;
      const past = cd.T <= sl;
      for (const [k, list] of cd.cells) {
        if (ppHeld(F, 'EST:B-CLOSE', { j: cd.j, k0: k, k1: k + 1 })) continue;     // a withheld close share: no cell (SWPC-1.1 M14)
        const [ya, yb] = cellY(F, k, k + 1), share = list.length / F.N;
        c.fillStyle = rgba(col, Math.min(1, (0.1 + 0.9 * share) * f * (past ? 0.55 : 1)));
        c.fillRect(x0 + 0.5, ya + 0.5, Math.max(1, x1 - x0 - 1), Math.max(1, yb - ya - 1));
      }
      const on = (h && (h.k === 'col' || h.k === 'fcell') && h.j === cd.j) || (!h && st.col === cd.j);
      if (on) { c.strokeStyle = 'rgba(236,240,246,.8)'; c.lineWidth = 1; c.strokeRect(pxX(x0), 0.5, Math.max(1, Math.round(x1 - x0) - 1), V.plot.h - 1); }
      if (h && h.k === 'fcell' && h.j === cd.j) { const [ya, yb] = cellY(F, h.kk, h.kk + 1); c.strokeStyle = '#FFFFFF'; c.lineWidth = 1.5; c.strokeRect(x0 + 0.5, ya + 0.5, x1 - x0 - 1, yb - ya - 1); }
    }
  }
  // «Сейчас» under the mouse in the panel: today's extreme so far (dashed) and the family's usual end if it goes further
  // (the quartiles of the remaining movement of those that went further, a soft band); only while hovered
  function drawNowLevels(c, ctx, ev) {
    const F = ctx.F, n = nowOf(ctx), E = n && n[ev];
    if (!E || !E.state) return;
    // the band of the remaining movement only with its published bundle (DR-LAB-SC-1.1); the dashed line is today's own
    // extreme so far, a fact of the prefix
    const ok = E.continuation && nowBundle(n, 'EST:N-IF-NEW-' + ev, 'MAIN');
    const sgn = ev === 'R' ? -1 : 1, u0 = ev === 'R' ? E.state.r_seen : E.state.x_seen, col = cfg[ev], q = ok ? E.continuation.delta_if_new || {} : {};
    const y0 = pxY(V.Y(F.u2p(u0)));
    c.save(); c.strokeStyle = rgba(col, 0.8); c.lineWidth = 1; c.setLineDash([4, 3]);
    c.beginPath(); c.moveTo(0, y0); c.lineTo(V.plot.w, y0); c.stroke(); c.setLineDash([]);
    if (q.q25 != null && q.q75 != null) {
      const ya = V.Y(F.u2p(u0 + sgn * q.q25)), yb = V.Y(F.u2p(u0 + sgn * q.q75)), ym = V.Y(F.u2p(u0 + sgn * q.q50));
      c.fillStyle = rgba(col, 0.1); c.fillRect(0, Math.min(ya, yb), V.plot.w, Math.max(1, Math.abs(yb - ya)));
      c.strokeStyle = rgba(col, 0.55); c.beginPath(); c.moveTo(0, pxY(ym)); c.lineTo(V.plot.w, pxY(ym)); c.stroke();
      V.win = { t0: null, t1: null, pA: F.u2p(u0 + sgn * q.q25), pB: F.u2p(u0 + sgn * q.q75), col };
    }
    c.restore();
  }
  // spec §21.5: one quiet residual range from today's extreme, only when the remaining movement passed its own gate on the
  // history (validated, path-conditioned) — never a new zone, no name
  function drawNowRange(c, ctx) {
    const F = ctx.F, n = nowOf(ctx);
    if (!n || st.mode !== 'bounds') return;
    for (const ev of ['R', 'X']) {
      const E = n[ev];
      if (!E || E.mode !== 'PATH_CONDITIONED' || !E.validation || E.validation.magnitude !== 'PATH' || !E.state || !E.continuation || !nowBundle(n, 'EST:N-DELTA-Q-' + ev, 'MAIN')) continue;
      const d = E.continuation.delta, sgn = ev === 'R' ? -1 : 1, u0 = ev === 'R' ? E.state.r_seen : E.state.x_seen;
      if (d.q25 == null) continue;
      const x = V.plot.w - 70, y0 = V.Y(F.u2p(u0)), ya = V.Y(F.u2p(u0 + sgn * d.q25)), yb = V.Y(F.u2p(u0 + sgn * d.q75));
      c.fillStyle = rgba(cfg[ev], 0.18); c.fillRect(x, Math.min(ya, yb), 4, Math.max(2, Math.abs(yb - ya)));
      c.fillStyle = rgba(cfg[ev], 0.45); c.fillRect(x + 1.5, Math.min(y0, ya), 1, Math.abs(ya - y0));
    }
  }
  // a hovered price cell or band of the histogram runs across the chart; a hovered time cell runs down to the time axis
  function drawHighlight(c, ctx) {
    const F = ctx.F, h = hv();
    if (!h) return;
    if (h.k === 'arrive') { candidateHighlight(c, ctx, h); return; }
    if (h.k === 'now') { drawNowLevels(c, ctx, h.ev); return; }
    let col = cfg[h.ev || st.ev];
    // operator 24.11: a selected price band runs across the chart in its STATE — green while today's final event can
    // still lie there, grey once it cannot; R / X is named in the inspector
    if ((h.k === 'pcell' || h.k === 'mcell') && h.ev) {
      const Rch = reachOf(F, ctx); let ok = false;
      for (let k = h.k0; k < (h.k1 != null ? h.k1 : h.k0 + 1); k++) if (Rch.okK(h.ev, k)) { ok = true; break; }
      col = ok ? cfg.okC : '#8A93A3';
    }
    if (h.k === 'pcell') {
      const [ya, yb] = cellY(F, h.k0, h.k1);
      c.fillStyle = rgba(col, 0.09); c.fillRect(0, ya, V.plot.w, Math.max(1, yb - ya));
      c.strokeStyle = rgba(col, 0.5); c.setLineDash([3, 3]); c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, pxY(ya)); c.lineTo(V.plot.w, pxY(ya)); c.moveTo(0, pxY(yb)); c.lineTo(V.plot.w, pxY(yb)); c.stroke(); c.setLineDash([]);
      V.win = { t0: null, t1: null, pA: F.u2p(h.k0 / 10), pB: F.u2p(h.k1 / 10), col };
    }
    if (h.k === 'mcell') V.win = { t0: F.f + 15 * h.b0, t1: F.f + 15 * (h.b0 + 1), pA: F.u2p(h.k0 / 10), pB: F.u2p((h.k0 + 1) / 10), col };
    if (h.k === 'tpwin' && F._tp) {                                 // TP-1.1: the hovered window's hours over the chart
      const tt = tpWinT(F, h.id);
      if (tt) {
        const x0 = V.X(tt[0]), x1 = V.X(tt[1]), pk = tpWinPeak(F, h.id), hit = tpWindowVisit(F, ctx, h.id);
        c.fillStyle = 'rgba(209,212,220,.04)'; c.fillRect(x0, 0, x1 - x0, V.plot.h);
        // operator 05.11: the window's peak 15 minutes over the chart and on the time axis — when its pullback is most frequent
        if (pk) { c.fillStyle = rgba(pk.t1 <= sliceOf(ctx) ? cfg.projDoneC : cfg.okC, 0.08); c.fillRect(V.X(pk.t0), 0, V.X(pk.t1) - V.X(pk.t0), V.plot.h); }
        // Use the window's visited place for the anchor. The active scenario is painted on the time column.
        V.win = { t0: tt[0], t1: tt[1], pA: null, pB: null, col: tpWindowColor(F, ctx, h.id, hit), peak: pk ? [pk.t0, pk.t1] : null };
        if (hit) V.tpWindowMarker = { F: hit.G, marker: targetMarker(hit.G, ctx, 'R', hit.z) };
      }
    }
    if (h.k === 'tcell') {
      const x0 = V.X(F.f + 15 * h.b0), x1 = V.X(F.f + 15 * h.b1);
      const active = V.tpScenario?.active;
      const hit = h.ev !== 'X' && (active?.b === h.b0 ? active : V.tpScenario?.visits.get(h.b0));
      if (hit) V.tpWindowMarker = { F: hit.G, marker: targetMarker(hit.G, ctx, 'R', hit.z) };
      c.fillStyle = 'rgba(209,212,220,.05)'; c.fillRect(x0, 0, x1 - x0, V.plot.h);
      V.win = { t0: F.f + 15 * h.b0, t1: F.f + 15 * h.b1, pA: null, pB: null, col: '#C9CDD4' };
    }
  }
  // operator 03.12: a step of today's STD grid that coincides with the 70 % or 50 % level (TP-2.0 Ч12, within a twentieth
  // of an IDR width or the knot tolerance) has its number circled, so the match is seen at once
  // operator 03.12 (later): a 70 % / 50 % on a step of today's grid stays in the 70/50 blue (cfg.X) — line and circled
  // number — so it is read as that level; green is kept for the knots of sessions
  function tpMatchSet(ctx) {
    const F = ctx.F, s = ctx.s;
    if (!F || !F._tp || st.mode !== 'bounds' || continuationMode() || ancOn() || !s || s.idrH == null) return null;
    const tol = Math.max(CF_TOL[A.inst] || 1, 0.05 * (s.idrH - s.idrL)), ps = tpLevels(F).map(L => F.u2p(L.k / 10));
    return ps.length ? l => l.type === 'std' && ps.some(p => Math.abs(p - l.p) <= tol) : null;
  }
  // the same match from the 70 % / 50 % side: is price p on a shown step of today's grid
  function tpOnStd(ctx, p) {
    const s = ctx.s;
    if (!s || s.idrH == null || !st.L.std) return false;
    const tol = Math.max(CF_TOL[A.inst] || 1, 0.05 * (s.idrH - s.idrL));
    return levels(s).some(l => l.type === 'std' && stdShown(s, l) && Math.abs(l.p - p) <= tol);
  }
  function drawLevels(c, ctx) {
    const s = ctx.s, tpm = tpMatchSet(ctx);
    if (s.drH == null) return;
    const x0 = V.X(s.start), x1 = V.plot.w, h = hv();
    if (x1 <= x0) return;
    const play = gridSide(s);
    // operator 02.12 (fifth round): the hovered level itself lights up (full brightness, a little thicker), no white line
    let lit = false;
    const line = (p, col, a, w, dash) => { const y = pxY(V.Y(p)); c.strokeStyle = rgba(col, lit ? a : LA(a)); c.lineWidth = lit ? w + 1 : LW(w); c.setLineDash(dash); c.beginPath(); c.moveTo(Math.max(x0, 0), y); c.lineTo(x1, y); c.stroke(); c.setLineDash([]); };
    for (const l of levels(s)) {
      const on = h && h.k === 'lvl' && h.id === l.id;
      lit = !!on;
      if (l.type === 'std') {
        if (!stdShown(s, l)) continue;
        const inPlay = play === l.dir, ss = stdState(s, l);
        if (tpm && tpm(l)) line(l.p, cfg.X, on ? 1 : 0.9, 1.6, []);   // operator 03.12: the 70/50 blue, solid, no dash
        // operator 07.12 (night): «standard deviation, даже пройденные, более их крупными и пунктир более заметным … они
        // более важны мне»: a passed step is a clear dash (was a faint dotted line), every step a little thicker
        else if (ss === 'taken') line(l.p, C.std, on ? 1 : Math.min(1, 0.95 * cfg.stdA / 100), 1.5, [6, 4]);
        else if (ss === 'next') line(l.p, mixW(C.stdOn, 0.35), on ? 1 : Math.min(1, 1.25 * cfg.stdA / 100), 1.8, []);
        else if (ss === 'far') line(l.p, C.std, on ? 1 : 0.85 * cfg.stdA / 100, 1.3, []);
        else line(l.p, C.std, on ? 1 : (inPlay ? cfg.stdA : cfg.stdOffA) / 100, 1.3, []);
      // operator 08.12: DR / IDR white for every session, not in the session's or the side's colour; RDR the thickest
      // (1.8 px: thicker than ODR 1.4 / ADR 1.1, below the 2.2 of 03.12 that was «чересчур жирная»)
      } else if (l.type === 'dr') line(l.p, DR_W, on ? 1 : cfg.drA / 100, s.k === 'RDR' ? 1.8 : styOf(s.k).w, []);
      else if (l.type === 'idr') line(l.p, DR_I, on ? 1 : cfg.idrA / 100, s.k === 'RDR' ? Math.max(1.6, +cfg.idrW) : styOf(s.k).w, DASH[cfg.idrDash] || []);
      // fifth round: the IDR midpoint was too weak — a solid line, a little stronger, with its «0,5» tag (drawTags)
      else if (l.type === 'mid') line(l.p, C.mid, on ? 1 : Math.max(0.85, cfg.midA / 100), 1.4, []);
      // opens are round dots (line grammar 02.12); the RDR open is script 90's 9:30 line (drawRefs), not drawn twice
      else if (l.type === 'open' && s.k !== 'RDR') { c.lineCap = 'round'; line(l.p, styOf(s.k).col, on ? 1 : 0.85, 2.2, [0.1, 5]); c.lineCap = 'butt'; }
    }
    // operator 03.12: once a side is in play, the other side's grid stays too, but only over the box hour (as the past
    // sessions' grids), quiet, so it does not load the chart; the side in play keeps going to the right
    if (play && st.L.std && playSide(s)) {
      const bx0 = Math.max(0, V.X(s.start)), bx1 = Math.min(V.plot.w, V.X(s.formed));
      // operator 03.12: each step named at the left of the box (0,5, 1 … 10), as the past sessions' grids
      const stepPx = (s.idrH - s.idrL) / 2 * V.plot.h / (V.p1 - V.p0), fs = cfg.fracLbl, xl = V.X(s.start) - 4, room = xl > 14;
      c.save(); c.font = fs + 'px ' + FONT; c.textBaseline = 'middle'; c.textAlign = room ? 'right' : 'left';
      const KM = knotMap(ctx);
      if (bx1 > bx0) for (const l of levels(s)) {
        if (l.type !== 'std' || l.dir === play || rayOwns(s, l)) continue;
        const y = pxY(V.Y(l.p));
        if (y < 0 || y > V.plot.h) continue;
        c.strokeStyle = rgba(C.std, LA(0.5)); c.lineWidth = LW(1); c.setLineDash([]);
        c.beginPath(); c.moveTo(bx0, y); c.lineTo(bx1, y); c.stroke();
        // operator 07.12 (evening, ES: the ODR broke short, its «+3» of the knot «ODR +3 · ADR +0,5» lost its circle): a
        // step of the side out of play that is in a knot is circled here, at the left of the box — a knot has two circles
        const K = KM.get(s.k + '|' + l.dir + '|' + l.j);
        if (K && room) { knotRing(c, stepLbl(l.j), xl, y, K, fs); continue; }
        if (stepPx >= 11 || (stepPx >= 5.5 && l.j % 2 === 0)) {
          const t = stepLbl(l.j), tw = c.measureText(t).width, tx = room ? xl : bx0 + 3;
          c.fillStyle = rgba(C.bg, 0.85); c.fillRect(room ? tx - tw - 2 : tx - 2, y - fs / 2 - 1.5, tw + 4, fs + 3);
          c.fillStyle = rgba(mixHex(C.std, '#8C95A3', 0.35), 0.9); c.fillText(t, tx, y);
        }
      }
      c.restore();
    }
    // the next STD beyond the frame: a marker at the chart's edge with its name and price (operator 2026-10-06)
    if (st.L.std) {
      for (const nx of levels(s).filter(l => stdState(s, l) === 'next')) {
        const y = V.Y(nx.p), up = y < 0;
        if (y < 0 || y > V.plot.h) {
          c.save(); c.font = '600 ' + cfg.lineLbl + 'px ' + FONT; c.fillStyle = '#FFFFFF'; c.textAlign = 'right'; c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = 3;
          c.textBaseline = up ? 'top' : 'bottom'; c.fillText((up ? '↑ ' : '↓ ') + nx.name + ' · ' + px(nx.p), V.plot.w - 6, up ? 4 : V.plot.h - 4); c.restore();
        }
      }
    }
    // the IDR fractions inside the box (0,1 ... 0,9 of the IDR), as in the Pine indicator; operator 2026-10-06: a thin line
    // for each over the box only (box start .. box end), the 0,5 (the IDR mid) clearly stronger
    // operator 03.12 (evening): not while the box is still forming — «они излишни, потому что он расширяется»
    if (s.status === 'forming') return;
    const w = s.idrH - s.idrL, xb = V.X(s.start) - 4, bx0 = V.X(s.start), bx1 = V.X(s.formed), hpx = w * V.plot.h / (V.p1 - V.p0);
    if (hpx > 30 && bx1 > bx0) for (let j = 1; j <= 9; j++) {
      const y = pxY(V.Y(s.idrL + j * w / 10));
      c.strokeStyle = j === 5 ? rgba(C.mid, LA(0.85)) : rgba('#D1D4DC', LA(cfg.fracLine / 100)); c.lineWidth = LW(j === 5 ? 1.4 : 1);
      c.beginPath(); c.moveTo(Math.max(bx0, 0), y); c.lineTo(bx1, y); c.stroke();
    }
    c.textBaseline = 'middle'; c.textAlign = 'right';
    if (hpx > 90) for (let j = 1; j <= 9; j++) {
      c.font = (j === 5 ? '700 ' + (cfg.fracLbl + 1) + 'px ' : cfg.fracLbl + 'px ') + FONT;   // small (operator 2026-10-06)
      // operator 24.11: on a dark plate, so the candles under them do not cut the figures
      const t = num(j / 10, 1), ty = V.Y(s.idrL + j * w / 10), tw = c.measureText(t).width;
      c.fillStyle = rgba(C.bg, 0.85); c.fillRect(xb - tw - 2, ty - cfg.fracLbl / 2 - 1.5, tw + 4, cfg.fracLbl + 3);
      c.fillStyle = j === 5 ? C.mid : C.text3; c.fillText(t, xb, ty);
    }
    c.textAlign = 'left';
  }
  // operator 02.12: as in TradingView (script 90, block «SD10 + 00:00 NY»): for each of today's sessions confirmed so far
  // (ADR, ODR, RDR) the levels ±10 of its grid (IDR edge of the confirmation side ± 10 IDR widths), labelled «10»; and
  // a horizontal at the price of the 00:00 NY open, labelled «00:00». Both disappear at the NY close (17:00, the end of
  // the electronic session), so nothing hangs over from the day before. Colours lightened for the dark screen.
  const SD10_C = '#C0703A', MID_C = '#C9783A', NY_CLOSE = 1020;
  // the ±10 rays of the sessions confirmed so far: reached from the end of the box hour on
  function sd10Rays(ctx) {
    const D = ctx.D, out = [];
    if (!D || !D.bars.length || ctx.obs >= NY_CLOSE || !st.L.std) return out;
    for (const k of ORDER) {
      const s = sess(D, k, ctx.obs, ctx.live);
      if (!s || !s.side || s.idrH == null || !(s.idrH > s.idrL)) continue;
      // operator 03.12: symmetric — each side 10 IDR widths beyond its own IDR edge (script 90 v118 the same)
      const w = s.idrH - s.idrL;
      for (const k10 of [10, -10]) { const p = k10 > 0 ? s.idrH + k10 * w : s.idrL + k10 * w; out.push({ k, p, x0: V.X(s.start), hit: reachT(ctx, p, s.formed) }); }
    }
    return out;
  }
  function drawSd10Midnight(c, ctx) {
    const D = ctx.D;
    if (!D || !D.bars.length || ctx.obs >= NY_CLOSE) return;
    // operator 02.12: the name stands ON the line, in a gap cut out of it; fifth round: solid while ahead, dashed from
    // the touch; «ADR 10» stays at the left, the right end says only «10» (drawTags)
    // seventh round (operator 02.12: «не таким жирным, он сильно жирный»): 2 px → 1,2 px, a little quieter
    const pin = prevPin(ctx);           // the name stands right of yesterday's pinned grid, not over its numbers
    for (const r of sd10Rays(ctx)) {
      stateLine(c, r.p, r.x0, r.hit, SD10_C, 1.2, 0.62);
      const y = pxY(V.Y(r.p)), xa = Math.max(pin && st.L.pstd ? pin.x1 : 0, r.x0), text = r.k + ' 10';
      if (y < 0 || y > V.plot.h || xa >= V.plot.w) continue;
      c.font = '500 10.5px ' + FONT;
      const tx = xa + 10, tw = c.measureText(text).width;
      if (tx + tw + 6 >= V.plot.w) continue;
      c.fillStyle = C.bg; c.fillRect(tx - 4, y - 2, tw + 8, 4);
      c.textBaseline = 'middle'; c.fillStyle = rgba(SD10_C, r.hit != null ? 0.55 : 0.8); c.fillText(text, tx, y + 0.5);
    }
    // 00:00: solid while ahead, dashed after the price came back to it; its round tag at the right (drawTags)
    const p0 = midnightOpen(ctx);
    // operator 09.12: «горизонтальную линию штрих-пунктира, тоже оранжевую, как 00 по Нью-Йорку ведется сейчас
    // вертикальная»: the 00:00 open in the vertical's own orange and dash-dot, from midnight to the right edge; once the
    // price has been back at it the same dash-dot, quieter (was a solid #C9783A, dashed after the touch)
    if (p0 != null) {
      const y = pxY(V.Y(p0)), xa = Math.max(0, pxX(V.X(0)));
      if (y >= 0 && y <= V.plot.h && xa < V.plot.w) {
        const hit = reachT(ctx, p0, 5) != null;
        c.save(); c.strokeStyle = rgba('#F29A38', LA(hit ? 0.5 : 0.85)); c.lineWidth = LW(1.3); c.setLineDash([6, 3, 1, 3]);
        c.beginPath(); c.moveTo(xa, y); c.lineTo(V.plot.w, y); c.stroke(); c.restore();
      }
    }
  }
  const midnightOpen = ctx => { if (ctx.solo) return null; const b0 = ctx.D.bars.find(b => b.t === 0); return b0 && ctx.obs >= 0 && ctx.obs < NY_CLOSE ? b0.o : null; };
  function brightLine(c, p, text) {
    const y = pxY(V.Y(p));
    c.strokeStyle = 'rgba(246,248,252,.95)'; c.lineWidth = 2; c.setLineDash([]);
    c.beginPath(); c.moveTo(0, y); c.lineTo(V.plot.w, y); c.stroke();
    if (text) {
      c.font = '700 12px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'right';
      const w = c.measureText(text).width + 10, xr = V.plot.w - 8;
      c.fillStyle = '#F4F6FA'; roundRect(c, xr - w, y - 9, w, 18, 3); c.fill();
      c.fillStyle = '#0B0C10'; c.fillText(text, xr - 5, y + 0.5); c.textAlign = 'left';
    }
  }
  // the lit level (hover or pin): a bright line; its numbers are in the tooltip and the panel
  function drawReference(c, ctx) {
    const h = hv();
    if (!h) return;
    // operator 02.12 (fifth round): «эта линия белая, жирная — она мне не нужна … мне нужен этот элемент видеть больше»:
    // the hovered element lights up where it is drawn (drawLevels, drawPrev, drawPastStd, drawVib); its price stays on
    // the price scale, its words in the tooltip
    void ctx;
  }
  // the chosen history session: its own path (M5 ranges and closes, in its own IDR units carried to today's scale, at
  // its real clock), its activation and its break; R and X are marked by drawPair. No arrow joins R and X (spec §8).
  function pinnedMember(ctx) { const h = hv(); return h && h.k === 'pt' && ctx.F ? ctx.F.M[h.i] : null; }
  function drawMemberPath(c, ctx) {
    const F = ctx.F, m = pinnedMember(ctx);
    if (!m) return;
    const col = cfg[st.ev];
    c.save();
    let first = true;
    c.beginPath();
    F.grid.forEach((T, j) => {
      const q = m.path[j];
      if (!q) { first = true; return; }
      const x = V.X(T - 2.5), y = V.Y(F.u2p(q[2] / m.w));
      if (first) { c.moveTo(x, y); first = false; } else c.lineTo(x, y);
    });
    c.strokeStyle = rgba('#ECF0F6', Math.min(1, 0.4 * cfg.pathA / 100)); c.lineWidth = 1; c.stroke();
    F.grid.forEach((T, j) => {
      const q = m.path[j];
      if (!q) return;
      const x = pxX(V.X(T - 2.5)), ya = V.Y(F.u2p(q[0] / m.w)), yb = V.Y(F.u2p(q[1] / m.w));
      // the session's M5 ranges: a quiet trace (operator 2026-10-06: they must not pull the eye off today's candles)
      c.strokeStyle = rgba('#ECF0F6', Math.min(1, (T <= m.act ? 0.06 : 0.14) * cfg.pathA / 100)); c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, Math.min(ya, yb)); c.lineTo(x, Math.max(ya, yb)); c.stroke();
    });
    const tag = (T, text, bg) => { const x = V.X(T - 2.5); c.font = '600 10.5px ' + FONT; const w = c.measureText(text).width + 8; c.fillStyle = bg; roundRect(c, x - w / 2, 70, w, 16, 3); c.fill(); c.fillStyle = '#0B0C10'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, 78.5); c.textAlign = 'left'; };
    tag(m.act, (F.brk ? 'слом ' : 'подтв. ') + clk(m.act), 'rgba(236,240,246,.85)');
    if (!F.brk && m.brk != null) tag(m.brk, 'слом DR ' + clk(m.brk), 'rgba(242,54,69,.9)');
    c.restore();
    void col;
  }
  // operator 27.11.2026: script 90's 3-6-9 circles as TradingView draws them (green entry, red exit, grey), read from
  // TradingView by the server (lab/circles90.py, which also says a new one aloud); live day only, no boxes
  const C90 = { key: '', at: 0, list: [] };
  function drawCircles90(c, ctx) {
    const day = ctx.D && (ctx.D.iso || ctx.D.d);
    if (A.src !== 'live' || !day || !/^\d{4}-\d\d-\d\d$/.test(day)) return;
    const key = A.inst + '|' + day;
    if (key !== C90.key || Date.now() - C90.at > 10000) {
      if (key !== C90.key) C90.list = [];
      C90.key = key; C90.at = Date.now();
      fetch('/api/circles90?instrument=' + A.inst + '&day=' + day).then(r => r.json())
        .then(x => { if (C90.key === key) { C90.list = x.circles || []; render(); } }).catch(() => {});
    }
    for (const k of C90.list) {
      if (!Number.isFinite(k.t)) continue;
      const x = V.X(k.t + (k.interval === '5' ? 2.5 : 0.5)), y = V.Y(k.price);
      if (x < 0 || x > V.plot.w) continue;
      // operator 02.12: see-through and a calmer green — a faint fill and a thin ring, the candle stays visible under it
      const col = k.color === 'green' ? '#4CC38A' : k.color === 'red' ? '#E0606A' : '#787B86';
      c.save(); c.globalAlpha = k.active ? 1 : 0.4;
      c.fillStyle = rgba(col, 0.16); c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
      c.strokeStyle = rgba(col, 0.7); c.lineWidth = 1.3; c.stroke(); c.restore();
    }
  }
  // today's candles; after the slice (replay) shown faint, never used
  function drawCandles(c, ctx) {
    // drawn in screen pixels (see PX): the wick is one whole screen pixel (two from a ratio of 2), the body an odd
    // number of screen pixels centred on it, its top and bottom on whole screen rows; no edge falls between pixels
    const used = ctx.live ? NOW : ctx.obs, rx = PX.x, ry = PX.y, ww = Math.max(1, Math.floor(rx)), bw = bodyW(V.bs * rx);
    let bwB = bw <= ww ? ww : bw; if ((bwB - ww) % 2) bwB--;
    const half = (bwB - ww) / 2, pw = V.plot.w * rx;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (const b of ctx.D.bars) {
      const cx = Math.round(V.X(b.t + 2.5) * rx - ww / 2);
      if (cx < -bwB || cx > pw + bwB) continue;
      const future = !ctx.live && b.t + 5 > used;
      // operator 2026-10-06: the previous trading day's candles (before New York midnight) are context, drawn dimmer
      const col = b.c >= b.o ? C.up : C.dn, a = (future ? 0.22 : 1) * (b.t < 0 ? cfg.prevDayA / 100 : 1);
      c.fillStyle = rgba(col, a);
      const yh = Math.round(V.Y(b.h) * ry), yl = Math.round(V.Y(b.l) * ry), y0 = Math.round(V.Y(Math.max(b.o, b.c)) * ry), y1 = Math.round(V.Y(Math.min(b.o, b.c)) * ry);
      c.fillRect(cx, yh, ww, Math.max(1, yl - yh));
      if (bwB > ww) c.fillRect(cx - half, y0, bwB, Math.max(1, y1 - y0));
    }
    c.restore();
  }
  // operator 2026-10-06: «лейбл 10:55 сильно сплошной, я не вижу за ним свечи» — a pill is a translucent tint with an
  // outline in its colour and the text in that colour; candles show through it; its box is kept so zone names avoid it
  function pill(c, x, y, text, bg, fg, up) {
    c.font = '600 10.5px ' + FONT;
    const w = c.measureText(text).width + 10, h = 16, yy = up ? y - h - 6 : y + 6, m = String(bg).match(/[\d.]+/g) || [0, 0, 0];
    const rgb = 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',';
    c.fillStyle = rgb + '.18)'; roundRect(c, x - w / 2, yy, w, h, 4); c.fill();
    c.strokeStyle = rgb + '.75)'; c.lineWidth = 1; roundRect(c, x - w / 2 + 0.5, yy + 0.5, w - 1, h - 1, 4); c.stroke();
    c.save(); c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 3;
    c.fillStyle = fg === '#fff' ? mixW('#' + [m[0], m[1], m[2]].map(v => (+v).toString(16).padStart(2, '0')).join(''), 0.55) : fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, yy + h / 2 + 0.5); c.restore(); c.textAlign = 'left';
    (V.pills = V.pills || []).push([x - w / 2 - 2, yy - 2, x + w / 2 + 2, yy + h + 2]);
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawPills(c, ctx) {
    V.pills = [];
    for (const k of ORDER) {
      const s = sess(ctx.D, k, ctx.obs, ctx.live);
      if (!s.conf) continue;
      const b = ctx.D.bars.find(q => q.t === s.conf - 5);
      // operator 02.12: no capsule — a small triangle at the candle and the time beside it, quiet; the session on
      // screen in the side's colour, the others grey
      if (b) mark(c, V.X(b.t + 2.5), s.side === 1 ? V.Y(b.h) : V.Y(b.l), clk(s.conf), k === ctx.s.k ? (s.side === 1 ? C.up : C.dn) : '#7D8593', s.side === 1);
      if (s.failed) { const q = ctx.D.bars.find(z => z.t === s.failed - 5); if (q) mark(c, V.X(q.t + 2.5), s.side === 1 ? V.Y(q.l) : V.Y(q.h), 'слом ' + clk(s.failed), k === ctx.s.k ? '#D9606A' : '#8A6A70', s.side !== 1); }
    }
  }
  function mark(c, x, y, text, col, up) {
    const d = up ? -1 : 1, ty = y + d * 5;
    c.fillStyle = rgba(col, 0.9); c.beginPath(); c.moveTo(x, ty); c.lineTo(x - 3.5, ty + d * 5); c.lineTo(x + 3.5, ty + d * 5); c.closePath(); c.fill();
    c.save(); c.font = '500 9.5px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 2;
    c.fillStyle = rgba(mixW(col, 0.25), 0.8); const yy = ty + d * 12; c.fillText(text, x, yy); const w = c.measureText(text).width; c.restore();
    (V.pills = V.pills || []).push([x - w / 2 - 2, yy - 7, x + w / 2 + 2, yy + 7]);
  }
  function drawNow(c, ctx) {
    // Operator 2026-10-16: midnight is the only standing time-divider. The cut stays in the clock/axis pill.
    const pNow = ctx.s.priceNow;
    if (pNow != null) {
      const b = ctx.D.bars.filter(q => q.t + 5 <= (ctx.live ? NOW + 5 : ctx.obs)).pop(), y = pxY(V.Y(pNow));
      c.strokeStyle = rgba(b && b.c >= b.o ? C.up : C.dn, 0.8); c.lineWidth = 1; c.setLineDash([1, 3]);
      c.beginPath(); c.moveTo(0, y); c.lineTo(V.plot.w, y); c.stroke(); c.setLineDash([]);
    }
  }
  // does a point take part in what is hovered / pinned / selected? true = lit, false = dimmed, null = neutral
  function emphOf(q, h, F, ctx) {
    if (h) {
      if (h.k === 'arrive') return candidateEmphasis(q, h, F, ctx);
      if (F._ts && (h.k === 'pcell' || h.k === 'tcell')) {
        const ev=h.ev||st.ev,axis=h.k==='pcell'?'price':'time',index=h.k==='pcell'?h.k0:h.b0;
        const cell=F._ts.maps?.[ev]?.[axis+'_peaks'].find(v=>v.index===index);
        return q.ev===ev && !!cell && tsInside(q,cell);
      }
      if (h.k === 'pcell') return (!h.ev || h.ev === q.ev) && q.k >= h.k0 && q.k < h.k1;
      if (h.k === 'tcell') return (!h.ev || h.ev === q.ev) && q.b >= h.b0 && q.b < h.b1;
      if (h.k === 'area') return inArea(q, st.area);
      if (h.k === 'zone') return h.ev === q.ev && (F._ts ? tsMember(F.zones[h.ev].zones[h.i],q) : F.zcell[h.ev].get(q.k + '|' + q.b) === h.i);
      if (h.k === 'pt') return q.i === h.i;
      if (h.k === 'tpzone') return false;                 // TP: a place of another window under the mouse
      if (h.k === 'out') return q.m.outcome === h.cat;
      if (h.k === 'evrow') return true;
      if (h.k === 'hcell') return h.ev === q.ev && q.k === h.kk && q.b === h.b;
      if (h.k === 'order') { const o = q.m.order; return h.key === 'unknown' ? !['X_before_R', 'R_before_X', 'same_M5', 'no_period'].includes(o) : o === h.key; }
      if (h.k === 'lvl' && h.l && ctx) { const L = levelRat(F, h.l.p), up = levelUp(F, ctx, L); return reachOne(F, q.m, L, up, q.m.act) === 'yes'; }
    }
    if (st.area) return inArea(q, st.area) ? true : null;
    return null;
  }
  const inArea = (q, a) => !!a && (!a.ev || a.ev === q.ev) && q.k >= a.k0 && q.k < a.k1 && (a.b0 == null || (q.b >= a.b0 && q.b < a.b1));
  // one point = one session's event (spec §7): no jitter; points on the same spot stay on it (their weight adds up in
  // brightness, the tooltip lists every session). A ring = that session broke its DR (the family is never thinned by it).
  // Only stars belonging to a published constellation are drawn; residual events retain their counts.
  function pointZone(F, q) {
    const i = F.zcell[q.ev].get(q.k + '|' + q.b);
    return i != null && !zoneHeld(F, q.ev, i) ? i : null;
  }
  // operator 03.12 (evening): «эти звёзды мне не нужны в таком большом количестве … только … где прям вообще кучка точка в
  // точку попадает цена … и то не так ярко»: a star is drawn only in the core of a constellation — at least two other
  // stars of the same event on the same M5 within 3 % of today's IDR width; a lone or scattered star is not drawn
  const STAR_CORE = { tol: 0.03, n: 2, a: 0.5 }, STAR_HOVER_A = 0.16;
  function starCore(pts, ctx, keep) {
    const s = ctx.s, w = s && s.idrH > s.idrL ? s.idrH - s.idrL : 0, out = new Set(), by = new Map();
    if (!w) return out;
    for (const q of pts) if (keep(q)) { const L = by.get(q.t) || []; L.push(q); by.set(q.t, L); }
    for (const L of by.values()) for (const q of L) if (L.filter(o => o !== q && Math.abs(o.p - q.p) <= STAR_CORE.tol * w).length >= STAR_CORE.n) out.add(q);
    return out;
  }
  function drawPoints(c, ctx) {
    const F = ctx.F, sl = sliceOf(ctx), h = hv(), R0 = 1.7 * cfg.ptSize / 100, ph = phaseOf(F, ctx);
    V.stars = [];
    for (const ev of ['R', 'X']) {
      const pk = phaseK(ph, ev), col0 = cfg[ev], look = F.zones[ev] ? zoneLook(F, ctx, ev) : [], spent = stateCol(col0, 'spent');
      const core = starCore(F.ev[ev].pts, ctx, q => pointZone(F, q) != null);
      for (const q of F.ev[ev].pts) {
        const zi = pointZone(F, q);
        if (zi == null) continue;
        const e0 = emphOf(q, h, F, ctx);
        if (!core.has(q) && e0 !== true) continue;     // a hovered place still shows all its stars (agreed hover)
        const col = expiredLook(look[zi]) ? spent : look[zi] === 'QUIET' ? stateCol(col0, 'QUIET') : col0;
        const x = V.X(q.t + 2.5), y = V.Y(q.p);
        if (x < -4 || x > V.plot.w + 4 || y < -4 || y > V.plot.h + 4) continue;
        V.stars.push({ev,zi,x,y,q});
        const past = q.t + 5 <= sl, e = e0;
        let a = (past ? cfg.pastA : cfg.ptA) / 100 * 1.1, r = R0;
        // operator 07.12 (night): «звёзды … очень яркие, они затмевают вообще график … делай их еле-еле прозрачными» — the
        // stars a hover brings out stay barely visible, their own size
        if (e === true) { a = STAR_HOVER_A; r = R0; } else if (e === false) a *= 0.28;
        a = Math.min(1, e === true ? a : a * pk * STAR_CORE.a);
        if (!F.brk && q.m.outcome === 'broken') { c.strokeStyle = rgba(col, a); c.lineWidth = 1; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.stroke(); }
        else { c.fillStyle = rgba(col, a); c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
      }
    }
  }
  // the chosen session's paired event: its R and X both marked and named (spec §8 «парная точка»)
  function drawPair(c, ctx) {
    const F = ctx.F, m = pinnedMember(ctx);
    if (!m) return;
    for (const ev of (F._pb ? ['X'] : ['R', 'X'])) {
      const e = m[ev];
      if (e.s !== 'known') continue;
      const x = V.X(e.t + 2.5), y = V.Y(F.u2p(e.v / m.w)), col = cfg[ev];
      c.strokeStyle = col; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.stroke();
      c.font = '700 11px ' + FONT; c.fillStyle = col; c.textBaseline = 'middle'; c.fillText(ev, x + 9, y + 0.5);
    }
  }
  // ---------- constellations (operator 2026-10-01: «дымка и нити», amber R and sky X) ----------
  // A zone of zone-map-3 is its exact region of cells; its sessions are the points in those cells. The constellation is a
  // drawing of those points only: their density in screen space (a Gaussian of 18 px), filled softly at 0.22 and 0.6 of
  // its own peak (blurred), the thinnest lines of the shortest tree joining its stars, and on hover the 0.35 iso-line
  // and the exact cells. It carries no number of its own: the zone's share is n / N of its cells (zonePass).
  function kde(pts, sig) {
    const step = 4, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs) - 3 * sig, y0 = Math.min(...ys) - 3 * sig;
    const nx = Math.ceil((Math.max(...xs) + 3 * sig - x0) / step) + 1, ny = Math.ceil((Math.max(...ys) + 3 * sig - y0) / step) + 1, gv = new Float64Array(nx * ny);
    let mx = 0, mi = 0;
    for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
      const gx = x0 + ix * step, gy = y0 + iy * step;
      let s = 0;
      for (const p of pts) { const dx = gx - p[0], dy = gy - p[1]; s += Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig)); }
      gv[iy * nx + ix] = s;
      if (s > mx) { mx = s; mi = iy * nx + ix; }
    }
    return { step, x0, y0, nx, ny, gv, mx, spot: { x: x0 + (mi % nx) * step, y: y0 + Math.floor(mi / nx) * step } };
  }
  // the iso-lines of a density at a fraction of its peak: marching squares, chained into closed loops, smoothed twice
  function iso(G, frac) {
    const L = G.mx * frac, nx = G.nx, step = G.step, v = (ix, iy) => G.gv[iy * nx + ix], P = {}, adj = {};
    const link = (a, b) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); };
    for (let iy = 0; iy < G.ny - 1; iy++) for (let ix = 0; ix < nx - 1; ix++) {
      const a = v(ix, iy), b = v(ix + 1, iy), c = v(ix + 1, iy + 1), d = v(ix, iy + 1);
      const idx = (a >= L ? 8 : 0) | (b >= L ? 4 : 0) | (c >= L ? 2 : 0) | (d >= L ? 1 : 0);
      if (idx === 0 || idx === 15) continue;
      const X0 = G.x0 + ix * step, Y0 = G.y0 + iy * step, T = 'h' + ix + ',' + iy, B = 'h' + ix + ',' + (iy + 1), Lf = 'v' + ix + ',' + iy, R = 'v' + (ix + 1) + ',' + iy;
      P[T] = [X0 + step * (L - a) / (b - a), Y0]; P[B] = [X0 + step * (L - d) / (c - d), Y0 + step];
      P[Lf] = [X0, Y0 + step * (L - a) / (d - a)]; P[R] = [X0 + step, Y0 + step * (L - b) / (c - b)];
      const E = { 1: [[Lf, B]], 2: [[B, R]], 3: [[Lf, R]], 4: [[T, R]], 5: [[Lf, T], [B, R]], 6: [[T, B]], 7: [[Lf, T]], 8: [[Lf, T]], 9: [[T, B]], 10: [[T, R], [Lf, B]], 11: [[T, R]], 12: [[Lf, R]], 13: [[B, R]], 14: [[Lf, B]] }[idx];
      for (const e of E) link(e[0], e[1]);
    }
    const seen = {}, loops = [];
    for (const k0 in adj) {
      if (seen[k0]) continue;
      const loop = [];
      let prev = null, cur = k0;
      while (cur && !seen[cur]) { seen[cur] = 1; loop.push(P[cur]); const nb = adj[cur].filter(k => k !== prev && !seen[k]); prev = cur; cur = nb[0]; }
      if (loop.length > 6) loops.push(loop);
    }
    return loops.map(lp => {
      let a = lp;
      for (let it = 0; it < 2; it++) { const o = []; for (let i = 0; i < a.length; i++) { const p = a[i], q = a[(i + 1) % a.length]; o.push([0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]], [0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]); } a = o; }
      return a;
    });
  }
  // the shortest tree joining the stars of a zone (Prim): the «нити»
  function mst(pts) {
    const inT = [0], segs = [];
    while (inT.length < pts.length) {
      let best = null;
      for (const i of inT) for (let j = 0; j < pts.length; j++) { if (inT.includes(j)) continue; const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (!best || d < best[2]) best = [i, j, d]; }
      inT.push(best[1]); segs.push([pts[best[0]][0], pts[best[0]][1], pts[best[1]][0], pts[best[1]][1]]);
    }
    return segs;
  }
  // operator 07.12 (night): «когда … ведешь скроллингом мыши, это все очень медленно» — on a large screen the canvas
  // blur of the haze was redone by the GPU for every constellation on every frame (YM 15 frames a second at 1920×1080 ×2;
  // 45–54 without the blur). The haze of a constellation (its two blurred fills) is now painted once into its own small
  // bitmap per geometry and colour and only copied afterwards; during a gesture the bitmap of the last exact geometry is
  // carried by the same affine map as the lines (cloudsMoved). The picture at rest is the same blur as before.
  const HAZE_M = 42, HAZE_OUT = 80;
  function hazeDraw(c, g, f1, f2) {
    const src = g._src || g, key = f1 + '|' + f2 + '|' + PX.x + '|' + PX.y;
    const M = src._hz || (src._hz = new Map());       // a few looks per constellation (hovered, quieter, plain)
    let H = M.get(key);
    if (!H) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const L of src.g1) for (const q of L) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
      x0 = Math.max(x0, -HAZE_OUT) - HAZE_M; y0 = Math.max(y0, -HAZE_OUT) - HAZE_M;
      x1 = Math.min(x1, V.plot.w + HAZE_OUT) + HAZE_M; y1 = Math.min(y1, V.plot.h + HAZE_OUT) + HAZE_M;
      if (M.size >= 4) M.delete(M.keys().next().value);
      if (!(x1 > x0 && y1 > y0)) { M.set(key, { cv: null }); return; }
      const cv = document.createElement('canvas'), w = x1 - x0, h = y1 - y0;
      cv.width = Math.max(1, Math.ceil(w * PX.x)); cv.height = Math.max(1, Math.ceil(h * PX.y));
      const x = cv.getContext('2d');
      x.setTransform(PX.x, 0, 0, PX.y, -x0 * PX.x, -y0 * PX.y);
      x.filter = 'blur(14px)'; x.fillStyle = f1; loopsPath(x, src.g1); x.fill();
      x.filter = 'blur(7px)'; x.fillStyle = f2; loopsPath(x, src.g2); x.fill();
      M.set(key, H = { cv, x0, y0, w, h });
    }
    if (!H.cv) return;
    const T = g._src ? g._T : null;
    if (!T) { c.drawImage(H.cv, H.x0, H.y0, H.w, H.h); return; }
    let dx = T.kx * H.x0 + T.bx, dy = T.ky * H.y0 + T.by, dw = T.kx * H.w, dh = T.ky * H.h;
    if (dw < 0) { dx += dw; dw = -dw; }
    if (dh < 0) { dy += dh; dh = -dh; }
    c.drawImage(H.cv, dx, dy, dw, dh);
  }
  const loopsPath = (c, loops) => { c.beginPath(); for (const L of loops) { c.moveTo(L[0][0], L[0][1]); for (let i = 1; i < L.length; i++) c.lineTo(L[i][0], L[i][1]); c.closePath(); } };
  function inLoops(loops, x, y) {
    let inside = false;
    for (const L of loops) for (let i = 0, j = L.length - 1; i < L.length; j = i++) { const a = L[i], b = L[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
    return inside;
  }
  // the zones' geometry in this frame's screen space (cached until the view moves); per zone: its points, density, fills,
  // iso-lines, threads, its peak 15 minutes (the time cell holding most of its sessions) and its box
  // operator 07.12 (evening, speed): «колесико … очень сильно тормозят». The density and its iso-lines are made in screen
  // pixels, ~40 ms a frame on YM (and again for every ghost window); while a wheel or drag gesture runs (gestureOn) the
  // last exact geometry is carried to the new view by the axes' own affine map (time and price are linear on screen), and
  // once the gesture has rested 0.2 s it is made exactly again (gestureEnd redraws). At rest the picture is unchanged.
  // a wheel or drag gesture is running (cloudsOf carries the constellations instead of remaking them); 0.2 s after its
  // last step one exact frame
  let GEST_UNTIL = 0, GEST_T = 0;
  const gestureOn = () => performance.now() < GEST_UNTIL;
  function gestureStep() { GEST_UNTIL = performance.now() + 200; clearTimeout(GEST_T); GEST_T = setTimeout(() => { GEST_UNTIL = 0; redraw(); }, 210); }
  const axAt = () => { const t = st.v0, p = V.p0, X0 = V.X(t), Y0 = V.Y(p); return { t, p, X0, Y0, sx: V.X(t + 1) - X0, sy: V.Y(p + 1) - Y0, lin: Math.abs(V.X(t + 2) - X0 - 2 * (V.X(t + 1) - X0)) < 1e-6 && Math.abs(V.Y(p + 2) - Y0 - 2 * (V.Y(p + 1) - Y0)) < 1e-6 }; };
  function cloudsMoved(E, key) {
    const a = E.ax, ax = V.X(a.t) , ay = V.Y(a.p), sx = V.X(a.t + 1) - ax, sy = V.Y(a.p + 1) - ay;
    const kx = sx / a.sx, ky = sy / a.sy, mx = x => ax + (x - a.X0) * kx, my = y => ay + (y - a.Y0) * ky;
    const pt = q => [mx(q[0]), my(q[1])], loops = L => L.map(lp => lp.map(pt));
    const out = { key, moved: true, ax: a, R: [], X: [] }, T = { kx, ky, bx: ax - a.X0 * kx, by: ay - a.Y0 * ky };
    for (const ev of ['R', 'X']) out[ev] = E[ev].map(g => g && Object.assign({}, g, { _src: g._src || g, _T: T,
      pts: g.pts.map(q => [mx(q[0]), my(q[1]), q[2]]), kd: Object.assign({}, g.kd, { spot: { x: mx(g.kd.spot.x), y: my(g.kd.spot.y) } }),
      hit: loops(g.hit),                // g1 / g2 stay the source's: the haze is its bitmap, carried (hazeDraw) ln: loops(g.ln), mst: g.mst.map(q => [mx(q[0]), my(q[1]), mx(q[2]), my(q[3])]),
      bb: [Math.min(mx(g.bb[0]), mx(g.bb[2])), Math.min(my(g.bb[1]), my(g.bb[3])), Math.max(mx(g.bb[0]), mx(g.bb[2])), Math.max(my(g.bb[1]), my(g.bb[3]))] }));
    return out;
  }
  function cloudsOf(F) {
    const key = [V.plot.w, V.plot.h, st.v0, st.v1, V.p0, V.p1].map(v => Math.round(v * 100)).join('|');
    if (F._cl && F._cl.key === key && (!F._cl.moved || gestureOn())) return F._cl;
    if (gestureOn() && F._clx && F._clx.ax.lin && F._clx.w === V.plot.w && F._clx.h === V.plot.h) return (F._cl = cloudsMoved(F._clx, key));
    const out = { key, R: [], X: [], ax: axAt(), w: V.plot.w, h: V.plot.h };
    for (const ev of ['R', 'X']) {
      const Zm = F.zones[ev];
      if (!Zm) continue;
      Zm.zones.forEach((z, i) => {
        const pts = F.ev[ev].pts.filter(q => F._ts ? tsMember(z,q) : F.zcell[ev].get(q.k + '|' + q.b) === i).map(q => [V.X(q.t + 2.5), V.Y(q.p), q.b]);
        if (!pts.length) { out[ev].push(null); return; }
        const kd = kde(pts, 18), pb = new Map();
        for (const p of pts) pb.set(p[2], (pb.get(p[2]) || 0) + 1);
        let peak = null;
        for (const [b, n] of pb) if (peak == null || n > pb.get(peak) || (n === pb.get(peak) && b < peak)) peak = b;
        out[ev].push({ z, i, pts, kd, g1: iso(kd, 0.22), g2: iso(kd, 0.6), hit: iso(kd, 0.2), ln: iso(kd, 0.35), mst: mst(pts), peak, peakN: pb.get(peak),
          bb: [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])), Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))] });
      });
    }
    return (F._cl = F._clx = out);
  }
  // how strongly a zone is drawn for what is hovered: the hovered zone stronger, the others quieter
  function cloudK(F, ev, i, h, z) {
    if (!h) return 1;
    if (h.k === 'zone') return h.ev === ev && h.i === i ? 1.5 : 0.45;
    if (h.k === 'pt') return 0.6;
    if (h.k === 'tpzone') return 0.45;
    if (h.k === 'pcell') return h.ev === ev && z.cell_mask.some(([k]) => k >= h.k0 && k < h.k1) ? 1.15 : 0.6;
    if (h.k === 'tcell') return z.cell_mask.some(([, b]) => b >= h.b0 && b < h.b1) ? 1.1 : 0.55;
    return 0.8;
  }
  function drawClouds(c, ctx) {
    const F = ctx.F, CL = cloudsOf(F), h = hv(), ph = phaseOf(F, ctx);
    for (const ev of ['R', 'X']) {
      const S = zoneLook(F, ctx, ev), col0 = cfg[ev], fa = cfg.cloudA / 100 * phaseK(ph, ev), ta = cfg.threadA / 100 * phaseK(ph, ev);
      CL[ev].forEach((g, i) => {
        if (!g || zoneHeld(F, ev, i)) return;        // a withheld zone's share is «—»: its haze and threads do not assert it
        const col = stateCol(col0, S[i]);
        // a spent constellation stays readable as history (operator 2026-10-06: «чуть-чуть ярче»), setting «spentA»
        const k = cloudK(F, ev, i, h, g.z), dim = expiredLook(S[i]) ? 0.6 * cfg.spentA / 100 : S[i] === 'QUIET' ? 0.7 : S[i] === 'HOLDS' ? 1.15 : 1;
        c.save();
        hazeDraw(c, g, rgba(col, 0.5 * Math.min(0.5, 0.17 * k * dim * fa)), rgba(col, 0.5 * Math.min(0.45, 0.13 * k * dim * fa)));
        c.strokeStyle = rgba(col, Math.min(0.35, 0.13 * k * dim * ta)); c.lineWidth = 0.5;
        c.beginPath(); for (const s of g.mst) { c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); } c.stroke();
        c.restore();
      });
    }
  }
  // the link (operator 2026-10-01): hovering a zone or a price band runs from the densest spot of that cluster straight
  // down to its peak 15 minutes (the time cell holding most of its sessions), lit to the time axis in one move
  // the time the hovered zone or price band points at (operator 2026-10-06; audit 2026-10-06): the peak 15 minutes among
  // the family's events that are still AHEAD by the same rule as the column (their M5 closes after the slice, t + 5 > s)
  // AND sit in a cell today's path still allows (reachOf); if there are none, the past peak, drawn red: that has
  // already happened or can no longer happen today. qs = the family's points {k, b, t, p}; yc = a fixed y (a band)
  function peakAhead(F, ctx, qs, ev, yc) {
    const Rch = reachOf(F, ctx), ahead = qs.filter(q => q.t + 5 > Rch.sl && Rch.okCell(ev, q.k, q.b));
    const past = !ahead.length, use = past ? qs : ahead, cnt = new Map();
    if(F._pb && ev === 'R'){const cases=new Map();for(const q of use){if(!cases.has(q.b))cases.set(q.b,new Set());cases.get(q.b).add(q.m.id);}for(const [b,ids] of cases)cnt.set(b,ids.size);}
    else for (const q of use) cnt.set(q.b, (cnt.get(q.b) || 0) + 1);
    let b = null;
    for (const [bb, n] of cnt) if (b == null || n > cnt.get(b) || (n === cnt.get(b) && bb < b)) b = bb;
    if (b == null) return null;
    const ps = use.filter(q => q.b === b);
    return { b, n: cnt.get(b), past, x: ps.reduce((a, q) => a + V.X(q.t + 2.5), 0) / ps.length, y: yc != null ? yc : ps.reduce((a, q) => a + V.Y(q.p), 0) / ps.length };
  }
  function linkOf(ctx) {
    const F = ctx.F, h = hv();
    V.lk = null;
    if (!F || !h) return;
    // «Путь семьи» (operator 2026-10-06): a price band hovered in the column points at the M5 AHEAD where the family's
    // closes in that band are most frequent (the same idea as a constellation's peak time); none ahead → the past one, red
    if (st.mode === 'path') {
      if (h.k === 'fcell' && h.src === 'proj') {
        const film = filmOf(F), sl = sliceOf(ctx), k = h.kk;
        let best = null, bestPast = null;
        for (const cd of film) {
          const n = (cd.cells.get(k) || []).length;
          if (!n) continue;
          if (cd.T > sl) { if (!best || n > best.n) best = { cd, n }; } else if (!bestPast || n > bestPast.n) bestPast = { cd, n };
        }
        const pk = best || bestPast;
        if (pk) {
          const [ya, yb] = cellY(F, k, k + 1);
          // the band's whole time row (operator 2026-10-06: «нажимаю на кластер — загорается время, за которое он отвечает»)
          const row = film.map(cd => ({ j: cd.j, t0: cd.T - 5, t1: cd.T, n: (cd.cells.get(k) || []).length, past: cd.T <= sl })).filter(q => q.n);
          V.lk = { ev: 'path', col: cfg.path, t0: pk.cd.T - 5, t1: pk.cd.T, k0: k, k1: k + 1, x: V.X(pk.cd.T - 2.5), y: (ya + yb) / 2, n: pk.n, past: !best, row };
          V.win = Object.assign({ pA: null, pB: null }, V.win || {}, { t0: V.lk.t0, t1: V.lk.t1, col: V.lk.past ? '#F23645' : cfg.path });
        }
      }
      return;
    }
    if (st.mode !== 'bounds') return;
    if (h.k === 'tpzone') { if (F._tp) tpGhostLink(ctx, h); return; }   // TP: a place of another window, as a zone
    // operator 2026-10-06: «до какого времени этот кластер валидный?» — a hovered zone shows its WHOLE time window (the
    // 15-minute cells it covers) over its prices: the part already passed in the spent shade, the part still ahead in its
    // colour, the slice between them; the axis window names the whole window. No peak, no ring, no red: the zone's status
    // (держится / возможна / невозможна) and its window can no longer read as two contradicting answers
    if (h.k === 'zone' && h.ev) {
      const z = F.zones[h.ev] && F.zones[h.ev].zones[h.i];
      if (z && !zoneHeld(F, h.ev, h.i)) {          // a withheld zone draws no window (its inspector says «—»)
        const bs = z.cell_mask.map(q => q[1]), ks = z.cell_mask.map(q => q[0]), t0 = F.f + 15 * Math.min(...bs), t1 = F.f + 15 * (Math.max(...bs) + 1);
        const look = (F._pb && h.ev === 'R' ? zoneLook(F,ctx,h.ev) : zoneStatus(F,ctx,h.ev))[h.i], spent = expiredLook(look);
        const tl = targetLook(F, ctx, { t1, look, z });
        V.lk = { ev: h.ev, src: 'zone', t0, t1, k0: Math.min(...ks), k1: Math.max(...ks) + 1, sl: sliceOf(ctx), spent, hold: look === 'HOLDS', tl, marker: targetMarker(F, ctx, h.ev, z) };
        V.win = Object.assign({ pA: null, pB: null }, V.win || {}, { t0, t1, col: tl.col });
      }
      return;
    } else if (h.k === 'pcell' && h.ev && F._mx) mxLink(F, ctx, h);
    else if (h.k === 'pcell' && h.ev) {
      const yc = (V.Y(F.u2p(h.k0 / 10)) + V.Y(F.u2p(h.k1 / 10))) / 2;
      const points = F.ev[h.ev].pts.filter(q => q.k >= h.k0 && q.k < h.k1);
      if (F._tp) V.bandClock = bandClockWindows(F, ctx, h, points);
      const pk = peakAhead(F, ctx, points, h.ev, yc);
      if (pk) {
        const target = { event_id: h.ev, cell_mask: Array.from({ length: h.k1 - h.k0 }, (_, i) => [h.k0 + i, pk.b]), time_end: F.f + 15 * (pk.b + 1) };
        V.lk = { ev: h.ev, x: pk.x, y: yc, b: pk.b, n: pk.n, past: pk.past, k0: h.k0, k1: h.k1, src: 'pcell', marker: targetMarker(F, ctx, h.ev, target) };
      }
    }
    if (V.lk && V.lk.b != null) { const t0 = F.f + 15 * V.lk.b; V.win = Object.assign({ pA: null, pB: null }, V.win || {}, { t0, t1: t0 + 15, col: REVIEW ? V.lk.marker.paint.color : V.lk.past ? '#F23645' : cfg[V.lk.ev] }); }
  }
  function bandClockWindows(F, ctx, h, points) {
    const sl = sliceOf(ctx), rg = { k0: h.k0, k1: h.k1 };
    const later = points.filter(q => q.t + 5 > sl);
    const bins = [...new Set(later.map(q => q.b))].sort((a, b) => a - b);
    const remaining = cut => clockPass(F, h.ev, rg, 'LATER', cut, later.filter(q => q.t + 5 > cut).length);
    const windows = [];
    for (const b of bins) {
      const t0 = F.f + 15 * b, t1 = Math.min(t0 + 15, F.end);
      const start = Math.max(sl, t0), from = remaining(start), to = remaining(t1);
      if (!from.violation && !to.violation && from.yes_count > to.yes_count) {
        windows.push({ t0, t1, start, n: from.yes_count - to.yes_count, N: from.N });
      }
    }
    return { ev: h.ev, ...rg, windows, green: reachOf(F, ctx).okK(h.ev, h.k0) };
  }
  function drawBandClockStars(c, ctx) {
    const q = V.bandClock;
    if (!q?.windows.length) return;
    const [ya, yb] = cellY(ctx.F, q.k0, q.k1), y = (ya + yb) / 2;
    const col = q.green ? cfg.okC : mixW(cfg.projDoneC, 0.28);
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const w of q.windows) {
      const left = V.X(w.start), right = V.X(w.t1), x = (left + right) / 2;
      // operator 07.12 (night): «звезды … когда я навожу … очень яркие, они затмевают вообще график … делай их вообще еле-еле
      // прозрачными» — the same stars and windows, barely there: no dark halo, thin, translucent
      c.fillStyle = rgba(col, 0.05); c.fillRect(left, ya, right - left, yb - ya);
      c.strokeStyle = rgba(col, 0.2); c.lineWidth = 1; c.strokeRect(left + 0.5, ya + 0.5, Math.max(1, right - left - 1), Math.max(1, yb - ya - 1));
      c.font = '400 13px ' + FONT; c.fillStyle = rgba(col, 0.3); c.fillText('★', x, y);
      const text = w.n + '/' + w.N, labelY = yb + 7 < V.plot.h ? yb + 7 : ya - 7;
      c.font = '400 10px ' + FONT; c.fillStyle = 'rgba(241,244,248,.38)'; c.fillText(text, x, labelY);
    }
    c.restore();
  }
  // a cell of the six windows under the mouse, framed on the main chart: its price band × its time (operator 2026-10-06)
  function drawMini(c, ctx) {
    const m = st.mini, F = ctx.F, [ya, yb] = cellY(F, m.k0, m.k1), xa = V.X(m.t0), xb = V.X(m.t1);
    c.save(); c.fillStyle = rgba(m.col, 0.16); c.fillRect(xa, ya, xb - xa, yb - ya);
    c.strokeStyle = rgba(m.col, 0.95); c.lineWidth = 1.5; c.strokeRect(pxX(xa), pxY(ya), Math.max(2, xb - xa - 1), Math.max(2, yb - ya - 1));
    c.restore();
  }
  // «Путь семьи», a price band hovered in the column → its TIME PROFILE (operator 2026-10-06: brightness alone did not
  // say when the band was most frequent). Each M5 of the band: how many of the family's sessions closed in this band then
  // (n of N, each M5 its own 100 %). Bars over the band, height = n on one scale for the whole row; the M5 AHEAD coloured
  // in five classes from the fewest to the most ahead (rare → most often), the passed M5 grey (spent); the three biggest
  // M5 ahead named with time and n of N, the first framed. The rest of «Путь семьи» dims. Counts unchanged — only drawing.
  const HEAT = ['#3B4B7A', '#2F7FA8', '#2FAE8E', '#9CCB4A', '#FFE45C'];
  // operator 2026-10-06 (second look): «очень ярко — должно быть прозрачным, чтобы свечи за ним было видно». The body
  // (bars, band row, scale) is drawn UNDER the candles, translucent (profA), each bar with a thin cap line in its colour
  // so the shape still reads; the names, the frame and the ring stay on top (part 'top', from drawLink)
  function drawBandProfile(c, ctx, lk, part) {
    const F = ctx.F, row = lk.row, N = F.N || 1, mx = Math.max(1, ...row.map(q => q.n));
    const ah = row.filter(q => !q.past), aMx = ah.length ? Math.max(...ah.map(q => q.n)) : 1, aMn = ah.length ? Math.min(...ah.map(q => q.n)) : 0;
    const cls = n => aMx > aMn ? Math.min(4, Math.floor(5 * (n - aMn) / (aMx - aMn + 1e-9))) : 4;
    const [ra, rb] = cellY(F, lk.k0, lk.k1);
    const up = ra > 70, H = Math.max(24, Math.min(cfg.profH, up ? ra - 34 : V.plot.h - rb - 34));
    const base = up ? ra : rb, sgn = up ? -1 : 1, hOf = q => Math.max(2, H * q.n / mx);
    const colOf = q => q.past ? stateCol(HEAT[1], 'spent') : HEAT[cls(q.n)];
    c.save();
    if (part === 'body') {
      const a = cfg.profA / 100;
      if (cfg.profVeil) { c.fillStyle = rgba(C.bg, cfg.profVeil / 100); c.fillRect(0, 0, V.plot.w, V.plot.h); }
      c.fillStyle = 'rgba(236,240,246,.04)'; c.fillRect(0, ra, V.plot.w, rb - ra);
      for (const q of row) {
        if (ppHeld(F, 'EST:B-CLOSE', { j: q.j, k0: lk.k0, k1: lk.k1 })) continue;   // a withheld close share: no bar (SWPC-1.1 M14)
        const xa = V.X(q.t0), xb = V.X(q.t1), w = Math.max(1, xb - xa - 1), col = colOf(q), hh = hOf(q), k = q.past ? 0.45 : 1;
        const yb0 = up ? base - hh - 1 : base + 1, yCap = up ? yb0 : yb0 + hh - 1;
        c.fillStyle = rgba(col, Math.min(1, 1.3 * a * k)); c.fillRect(xa + 0.5, ra, w, Math.max(2, rb - ra));
        c.fillStyle = rgba(col, Math.min(1, a * k)); c.fillRect(xa + 0.5, yb0, w, hh);
        c.fillStyle = rgba(col, Math.min(1, (0.35 + 1.5 * a) * k)); c.fillRect(xa + 0.5, yCap, w, 1.5);
      }
      // the scale: a dotted line at the row's maximum
      const yTop = base + sgn * (H + 1), x0 = V.X(row[0].t0), x1 = V.X(row[row.length - 1].t1);
      c.strokeStyle = 'rgba(236,240,246,.14)'; c.lineWidth = 1; c.setLineDash([2, 3]);
      c.beginPath(); c.moveTo(x0, pxY(yTop)); c.lineTo(x1, pxY(yTop)); c.stroke(); c.setLineDash([]);
      c.restore();
      return;
    }
    // the names: the three biggest M5 ahead, the past maximum if it is bigger; no two names closer than their width
    const tops = [], taken = [];
    const fits = xm => taken.every(x => Math.abs(x - xm) >= 84);
    const pastMax = row.filter(q => q.past).sort((a, b) => b.n - a.n)[0];
    for (const q of ah.slice().sort((a, b) => b.n - a.n || a.t0 - b.t0)) {
      if (tops.length === 3) break;
      const xm = (V.X(q.t0) + V.X(q.t1)) / 2;
      if (fits(xm)) { tops.push(q); taken.push(xm); }
    }
    const label = (q, i, past) => {
      const xa = V.X(q.t0), xb = V.X(q.t1), xm = (xa + xb) / 2, hh = hOf(q), y0 = up ? base - hh - 5 : base + hh + 5;
      if (i === 0 && !past) {
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1;
        const ya = up ? base - hh - 2 : ra - 1, yb = up ? rb + 1 : base + hh + 2;
        c.strokeRect(Math.round(xa) - 0.5, pxY(ya), Math.max(2, Math.round(xb - xa) + 1), Math.round(yb - ya));
      }
      c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = 4; c.textAlign = 'center'; c.textBaseline = up ? 'bottom' : 'top';
      const fs = i === 0 ? 12 : 10.5;
      const p = closePass(F, q.j, lk.k0, lk.k1, q.n);
      c.font = '500 ' + (fs - 1.5) + 'px ' + FONT; c.fillStyle = past ? '#7A808B' : '#C3C8D0';
      c.fillText(lbl('EST:B-CLOSE', 'profile_n', { n: q.n, N, pct: p.pct == null ? '—' : num(p.pct, 1) + '%' }), xm, y0);
      c.font = (i === 0 ? '700 ' : '600 ') + fs + 'px ' + FONT; c.fillStyle = past ? '#8A909B' : i === 0 ? '#FFFFFF' : '#DDE1E7';
      c.fillText(lbl('EST:B-CLOSE', 'profile_t', { past: past ? lbl('EST:B-CLOSE', 'profile_past') : '', window: clk(q.t0) + '–' + clk(q.t1) }), xm, y0 + sgn * (fs + 1));
      c.shadowBlur = 0;
    };
    if (pastMax && (!tops.length || pastMax.n > tops[0].n)) { const xm = (V.X(pastMax.t0) + V.X(pastMax.t1)) / 2; if (fits(xm)) label(pastMax, 1, true); }
    tops.slice().reverse().forEach(q => label(q, tops.indexOf(q), false));
    // legend under the band, at the start of the part ahead
    if (ah.length) {
      const lx = clamp(V.X(ah[0].t0), 4, V.plot.w - 260), ly = up ? rb + 6 : ra - 18;
      c.font = '500 10px ' + FONT; c.textBaseline = 'top'; c.textAlign = 'left'; c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = 3;
      const la = lbl('EST:B-CLOSE', 'legend_a');
      c.fillStyle = '#A3A8B3'; c.fillText(la, lx, ly);
      let xx = lx + c.measureText(la).width + 6;
      c.shadowBlur = 0;
      HEAT.forEach(h => { c.fillStyle = h; c.fillRect(xx, ly + 1, 12, 9); xx += 14; });
      c.shadowBlur = 3; c.fillStyle = '#A3A8B3'; c.fillText(lbl('EST:B-CLOSE', 'legend_b', { min: aMn, max: aMx, N }), xx + 4, ly);
    }
    c.restore();
    c.save(); c.shadowColor = rgba('#FFFFFF', 0.6); c.shadowBlur = 8; c.strokeStyle = lk.past ? '#F23645' : '#FFFFFF'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(lk.x, lk.y, 7, 0, 6.2832); c.stroke(); c.restore();
  }
  function drawLink(c, ctx) {
    const lk = V.lk;
    if (!lk) return;
    // operator 2026-10-06: the time × price cluster shows on the constellation itself — a soft box over the zone's (or
    // band's) prices on its peak 15 minutes, its time written above — instead of a column down to the time band
    const F = ctx.F, col = REVIEW && lk.marker ? lk.marker.paint.color : lk.past ? '#F23645' : lk.col || cfg[lk.ev], t0 = lk.t0 != null ? lk.t0 : F.f + 15 * lk.b, t1 = lk.t1 != null ? lk.t1 : t0 + 15, xa = V.X(t0), xb = V.X(t1);
    if (lk.src === 'zone') {
      const [y0, y1] = cellY(F, lk.k0, lk.k1), ya = Math.min(y0, y1), yb = Math.max(y0, y1), xs = clamp(V.X(lk.sl), xa, xb);
      // operator 24.11 / 25.11: the fill says WHAT (R amber, X blue), the solid inner edge says the STATE (targetLook):
      // green = still valid by time and price, white = holds now, grey ✓ = worked, red × = passed without it. A target
      // still open: the passed part of its window grey, the part ahead in the role colour inside the green edge
      const tl = lk.tl || targetLook(F, ctx, { t1, look: lk.hold ? 'HOLDS' : lk.spent ? 'IMPOSSIBLE' : 'POSSIBLE' }), W = xb - xa, H = yb - ya;
      if (tl.state === 'VALID') {
        // operator 07.12 (night): «бокс, который появляется синий, тоже сделай его менее явным … вместе со своими белыми
        // контурами, они перебивают весь график» — the same states, about 40 % of the old strength
        if (xs > xa) { c.fillStyle = rgba(cfg.projDoneC, 0.07); c.fillRect(xa, ya, xs - xa, H); }
        if (xb > xs) { const g = c.createLinearGradient(xs, 0, xb, 0); g.addColorStop(0, rgba(cfg[lk.ev], 0.1)); g.addColorStop(1, rgba(cfg[lk.ev], 0.04)); c.fillStyle = g; c.fillRect(xs, ya, xb - xs, H); }
      } else { c.fillStyle = rgba(tl.state === 'HOLDS' ? cfg[lk.ev] : tl.col, tl.state === 'HOLDS' ? 0.11 : tl.state === 'IMPOSSIBLE' ? 0.05 : 0.07); c.fillRect(xa, ya, W, H); }
      c.lineWidth = 1; c.setLineDash([3, 3]); c.strokeStyle = rgba(cfg[lk.ev], 0.25);
      c.strokeRect(pxX(xa), pxY(ya), Math.max(2, Math.round(W) - 1), Math.max(2, Math.round(H) - 1));
      c.setLineDash(tl.state === 'IMPOSSIBLE' || tl.state === 'UNKNOWN' ? [3, 3] : []);
      const xo = tl.state === 'VALID' ? xs : xa;
      if (xb > xo + 1) { c.strokeStyle = tl.state === 'HOLDS' ? 'rgba(255,255,255,.3)' : rgba(tl.col, 0.4); c.strokeRect(Math.round(xo) + 1.5, Math.round(ya) + 1.5, Math.max(2, Math.round(xb - xo) - 3), Math.max(2, Math.round(H) - 3)); }
      c.setLineDash([]);
      const mk = tl.state === 'WORKED' ? '✓' : tl.state === 'MISSED' ? '×' : '';
      if (mk && !REVIEW) { c.font = '700 13px ' + FONT; c.textBaseline = 'bottom'; c.textAlign = 'right'; c.fillStyle = tl.col; c.fillText(mk, xb - 3, ya - 2); c.textAlign = 'left'; }
      c.setLineDash([]);
      if (REVIEW && lk.marker && visitSettled(lk.marker.visit)) drawVisitRing(c, F, lk.marker);
      return;
    }
    if (lk.row && lk.k0 != null) { drawBandProfile(c, ctx, lk, 'top'); return; }
    // operator 2026-10-06 (third look): no time written over the chart — the time is on the axis window; a band of the
    // price column hovered → its peak 15 minutes as a soft column with two dashed edges down to the time band (as it was
    // before entry 33); a hovered zone keeps its soft box on the constellation
    if (lk.src === 'pcell') {
      // with the table every co-maximum of the row gets the same soft column: none stands for another
      for (const b of lk.ties && lk.ties.length ? lk.ties : [null]) {
        const xa = b == null ? V.X(t0) : V.X(F.f + 15 * b), xb = b == null ? V.X(t1) : V.X(F.f + 15 * b + 15), yb = V.plot.h, g = c.createLinearGradient(0, lk.y, 0, yb);
        g.addColorStop(0, rgba(col, 0.03)); g.addColorStop(1, rgba(col, 0.15));
        c.fillStyle = g; c.fillRect(xa, lk.y, xb - xa, yb - lk.y);
        c.strokeStyle = rgba(col, 0.45); c.lineWidth = 1; c.setLineDash([3, 3]);
        c.beginPath(); for (const x of [xa, xb]) { c.moveTo(pxX(x), lk.y); c.lineTo(pxX(x), yb); } c.stroke(); c.setLineDash([]);
      }
    } else if (lk.k0 != null) {
      const [ya, yb] = cellY(F, lk.k0, lk.k1);
      const g = c.createLinearGradient(xa, 0, xb, 0);
      g.addColorStop(0, rgba(col, 0.06)); g.addColorStop(0.5, rgba(col, 0.16)); g.addColorStop(1, rgba(col, 0.06));
      c.fillStyle = g; c.fillRect(xa, ya, xb - xa, yb - ya);
      c.strokeStyle = rgba(col, 0.55); c.lineWidth = 1; c.setLineDash([3, 3]);
      c.strokeRect(pxX(xa), pxY(ya), Math.max(2, Math.round(xb - xa) - 1), Math.max(2, Math.round(yb - ya) - 1)); c.setLineDash([]);
    }
    if (REVIEW && lk.marker) drawVisitRing(c, F, lk.marker, lk.x, lk.y);
    else {
      c.save(); c.shadowColor = rgba(col, 0.7); c.shadowBlur = 8; c.strokeStyle = col; c.lineWidth = 1.6;
      c.beginPath(); c.arc(lk.x, lk.y, 7, 0, 6.2832); c.stroke(); c.restore();
    }
  }
  function drawVisitRing(c, F, marker, x, y) {
    const p = marker.paint;
    if (marker.time != null) { x = V.X(marker.time); y = V.Y(F.u2p(marker.u)); }
    if (x == null || y == null || marker.visit.state === 'WITHHELD' || marker.visit.state === 'NO_PERIOD') return;
    if (marker.visit.state === 'VISITED' && marker.time != null) {
      const dx = x + (x > V.plot.w - 35 ? -13 : 13), dy = y + (y < 28 ? 13 : -13);
      c.save();
      c.setLineDash([]); c.lineWidth = 1.6; c.strokeStyle = p.color; c.fillStyle = p.color;
      c.beginPath(); c.moveTo(x, y); c.lineTo(dx, dy); c.stroke();
      c.beginPath(); c.arc(x, y, 2.8, 0, 2 * Math.PI); c.fill();
      c.font = '700 17px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3; c.strokeStyle = '#0A0B0F'; c.strokeText('✓', dx, dy); c.fillText('✓', dx, dy);
      c.restore();
      return;
    }
    c.save(); c.shadowColor = rgba(p.color, 0.7); c.shadowBlur = 8; c.strokeStyle = p.color; c.lineWidth = 1.8;
    c.setLineDash(p.dashed ? [2, 2] : []); c.beginPath(); c.arc(x, y, 7, 0, 6.2832); c.stroke();
    if (p.mark) { c.shadowBlur = 0; c.font = '700 10px ' + FONT; c.fillStyle = p.color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.mark, x, y); }
    c.restore();
  }

  // the selected area (spec §7.1): the bracket right of the block end spans the WHOLE price band and carries the band's
  // share of the event; a band x time window is a frame carrying its own joint share; a time window is a column
  function drawArea(c, ctx) {
    const F = ctx.F, a = st.area || (st.drag && st.drag.area);
    V.areaHit = null;
    if (!a) return;
    // operator 24.11: the selected area in its STATE — green while today's final event can still lie in its band (and its
    // time is not over), grey once it cannot; a time-only area keeps the role colour
    let col = st.mode === 'path' ? '#E6EAF0' : cfg[a.ev || st.ev];
    const live = st.drag && st.drag.area === a;
    if (st.mode !== 'path' && isFinite(a.k0)) {
      const Rch = reachOf(F, ctx), ev0 = a.ev || st.ev; let ok = false;
      for (let k = a.k0; k < a.k1; k++) if (Rch.okK(ev0, k)) { ok = true; break; }
      if (ok && a.b0 != null && F.f + 15 * a.b1 <= sliceOf(ctx)) ok = false;
      if (ok && a.b0 != null && !areaCount(F, ev0, a)) ok = false;   // no session of the family there: nothing to wait for
      col = ok ? cfg.okC : '#8A93A3';
    }
    const xE = Math.min(V.X(F.end) + 8, V.plot.w - 64);
    const hasBand = isFinite(a.k0);
    const x0 = a.b0 != null ? V.X(F.f + 15 * a.b0) : V.X(F.f), x1 = a.b0 != null ? V.X(F.f + 15 * a.b1) : V.X(F.end);
    let ya = 0, yb = V.plot.h;
    if (hasBand) [ya, yb] = cellY(F, a.k0, a.k1);
    c.save();
    c.fillStyle = rgba(col, 0.06); c.fillRect(x0, ya, x1 - x0, yb - ya);
    c.strokeStyle = rgba(col, 0.9); c.lineWidth = 1; c.setLineDash(live ? [4, 3] : []);
    if (a.b0 != null && hasBand) c.strokeRect(pxX(x0), pxY(ya), Math.round(x1 - x0), Math.round(yb - ya));
    else if (hasBand) { c.beginPath(); for (const y of [ya, yb]) { c.moveTo(x0, pxY(y)); c.lineTo(x1, pxY(y)); } c.stroke(); }
    else { c.beginPath(); for (const x of [x0, x1]) { c.moveTo(pxX(x), 0); c.lineTo(pxX(x), V.plot.h); } c.stroke(); }
    c.setLineDash([]);
    if (st.mode === 'bounds' && !live) {
      const ev = a.ev || st.ev;
      c.font = '700 13px ' + FONT; c.textBaseline = 'middle';
      if (hasBand) {
        // the bracket of the whole band
        const x = pxX(xE), top = Math.max(1, ya), bot = Math.min(V.plot.h - 1, yb);
        c.strokeStyle = rgba(col, 0.9); c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(x, top); c.lineTo(x, bot); c.moveTo(x - 4, top); c.lineTo(x, top); c.moveTo(x - 4, bot); c.lineTo(x, bot); c.stroke();
        const nb = areaCount(F, ev, { k0: a.k0, k1: a.k1 }), tb = ppTxt(evPass(F, ev, 'price_band', [a.k0, a.k1], null, nb)), yl = clamp((top + bot) / 2, 10, V.plot.h - 10);
        // operator 24.11: on an opaque plate, over the names of the lines at the right edge
        c.fillStyle = 'rgba(8,9,12,.95)'; c.fillRect(x + 2, yl - 9, c.measureText(tb).width + 6, 18);
        c.fillStyle = '#FFFFFF'; c.fillText(tb, x + 5, yl);
        V.areaHit = [{ box: [x - 6, top, c.measureText(tb).width + 14, Math.max(12, bot - top)], part: 'band' }];
      }
      if (a.b0 != null) {
        const nr = areaCount(F, ev, a), tr = ppTxt(evPass(F, ev, hasBand ? 'price_time' : 'time_band', hasBand ? [a.k0, a.k1] : null, [F.f + 15 * a.b0, F.f + 15 * a.b1], nr)), w = c.measureText(tr).width;
        const lx = clamp(x1 - w - 4, x0 + 2, V.plot.w - w - 4), ly = hasBand ? Math.max(10, ya - 9) : 12;
        c.fillStyle = 'rgba(8,9,12,.95)'; c.fillRect(lx - 3, ly - 8, w + 6, 16);
        c.fillStyle = col; c.fillText(tr, lx, ly + 0.5);
        (V.areaHit = V.areaHit || []).push({ box: [lx - 3, ly - 8, w + 6, 16], part: 'window' }, { box: [x0, ya, x1 - x0, yb - ya], part: 'frame' });
      }
    }
    c.restore();
  }
  // the zone map of R and X (zone-map-3) on the chart: each zone's label (its share of the family, in a size that follows
  // the share; a zone that can no longer hold today shows its name only, with a dashed iso-line) and, on hover or pin,
  // its iso-line and its exact cells. The share is the family's (n / N of its cells), never a chance for today.
  // phase 'under' (before the candles): the zone names inside their constellations (operator 2026-10-06, zoneLblPos 'in');
  // phase 'over' (after the candles): outlines of the hovered / impossible zones and the names beside (zoneLblPos 'side')
  function drawZones(c, ctx, phase) {
    const F = ctx.F, inside = cfg.zoneLblPos !== 'side';
    if (phase === 'under') V.zoneHit = null;
    if (!st.L.zones || st.mode !== 'bounds') return;
    const CL = cloudsOf(F), h = hv(), placed = [], used = ctx.live ? NOW + 5 : ctx.obs;
    const bars = ctx.D.bars.filter(b => b.t + 5 <= used && V.X(b.t + 5) > 0 && V.X(b.t) < V.plot.w).map(b => [V.X(b.t) - 2, V.Y(b.h) - 2, V.X(b.t + 5) + 2, V.Y(b.l) + 2]);
    const over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
    // operator 2026-10-06: «созвездие не должно перебивать своими процентами нынешнюю цену» — the last candles and the
    // room right of them (where the next candles will stand) are kept clear of zone names, like the pills
    const last = ctx.D.bars.filter(b => b.t + 5 <= used).slice(-4), live = [];
    if (last.length) {
      const yh = Math.min(...last.map(b => V.Y(b.h))), yl = Math.max(...last.map(b => V.Y(b.l)));
      live.push([V.X(last[0].t) - 6, yh - 28, V.X(last[last.length - 1].t + 5) + 64, yl + 28]);
    }
    const pills = (V.pills || []).concat(V.boxLbl || []);
    const cost = r => 4 * live.filter(b => over(r, b)).length + 4 * pills.filter(b => over(r, b)).length + 3 * placed.filter(b => over(r, b)).length + bars.filter(b => over(r, b)).length;
    if (phase === 'under') V.zoneHit = [];
    const env = { placed, live, pills, bars, over };
    if (phase === 'under') V.zoneEnv = env;
    for (const ev of ['X', 'R']) {
      const S = zoneLook(F, ctx, ev), col0 = cfg[ev];
      CL[ev].forEach((g, i) => {
        if (!g) return;
        const col = stateCol(col0, S[i]);
        const z = g.z, s = S[i], imp = expiredLook(s), on = !!(h && h.k === 'zone' && h.ev === ev && h.i === i);
        if (phase === 'under') { if (inside) zoneMark(c, ctx, F, ev, i, g, z, s, col, h, env); return; }
        if ((on || imp) && !zoneHeld(F, ev, i)) { c.save(); c.strokeStyle = rgba(col, on ? 0.22 : 0.3); c.lineWidth = 1; c.setLineDash(imp ? [4, 3] : []); loopsPath(c, g.ln); c.stroke(); c.restore(); }
        if (on && false) {
          // the zone's exact cells are no longer outlined on hover (operator 2026-10-06: «прямоугольники с точками — не
          // нужно»); membership is still its cells (cell_mask), the time × price cluster is drawn by drawLink
          const set = new Set(z.cell_mask.map(([k, b]) => k + '|' + b)), up = F.u2p(0.1) > F.u2p(0);
          c.save(); c.strokeStyle = rgba(col, 0.32); c.lineWidth = 1; c.setLineDash([1.5, 2.5]); c.beginPath();
          for (const [k, b] of z.cell_mask) {
            const x0 = pxX(V.X(F.f + 15 * b)), x1 = pxX(V.X(F.f + 15 * b + 15)), [ya0, yb0] = cellY(F, k, k + 1), ya = pxY(ya0), yb = pxY(yb0);
            if (!set.has((up ? k + 1 : k - 1) + '|' + b)) { c.moveTo(x0, ya); c.lineTo(x1, ya); }
            if (!set.has((up ? k - 1 : k + 1) + '|' + b)) { c.moveTo(x0, yb); c.lineTo(x1, yb); }
            if (!set.has(k + '|' + (b - 1))) { c.moveTo(x0, ya); c.lineTo(x0, yb); }
            if (!set.has(k + '|' + (b + 1))) { c.moveTo(x1, ya); c.lineTo(x1, yb); }
          }
          c.stroke(); c.restore();
        }
        if (inside) return;
        // Historical mass and today's applicability are separate encodings: status may dim/dash a zone, but never
        // removes or resizes its n/N label. This prevents p_snapshot from looking like today's conditional chance.
        // a spent zone's label (operator 2026-10-06): 20 % smaller, not bold, translucent, its plate almost clear, so what lies
        // under it on the chart (a VI, candles) stays visible
        const zp = zonePass(F, ev, z), zt = ppTxt(zp), share = zp.pct || 0, fs = Math.round(clamp(12 + 0.45 * share, 15, 21) * cfg.zoneLbl / 100 * (imp ? 0.8 : 1)), sub = '', lw = imp ? '500 ' : '700 ', nfs = imp ? 10 : 12;
        c.font = lw + nfs + 'px ' + FONT;
        const wN = c.measureText(z.label).width;
        c.font = '700 ' + fs + 'px ' + FONT;
        const wS = pctW(c, zt, lw, fs), wT = wN + 5 + wS + 10, hT = fs + 8 + (sub ? 13 : 0), bb = g.bb;
        const ym = (bb[1] + bb[3]) / 2 - hT / 2, cands = [[bb[2] - wT + 6, bb[1] - hT - 6], [bb[2] + 10, ym], [bb[2] - wT + 6, bb[3] + 6], [bb[0] - 6, bb[1] - hT - 6], [bb[0] - wT - 10, ym],
          [bb[2] - wT + 6, bb[1] - hT - 34], [bb[2] - wT + 6, bb[3] + 34], [bb[2] + 40, ym], [bb[0] - wT - 40, ym]];
        for (const L of live) cands.push([L[2] + 8, ym], [L[2] + 8, L[1] - hT - 4], [L[2] + 8, L[3] + 4]);
        let best = null, bestC = 1e9;
        for (const q of cands) {
          const r = [q[0], q[1], q[0] + wT, q[1] + hT];
          if (r[1] < 44 || r[3] > V.plot.h - 6 || r[0] < 4 || r[2] > V.plot.w - 64) continue;   // clear of the line names at the right edge
          const cc = cost(r);
          if (cc < bestC) { best = q; bestC = cc; }
          if (!cc) break;
        }
        if (!best) best = [clamp(cands[0][0], 4, V.plot.w - wT - 64), clamp(cands[0][1], 44, V.plot.h - hT - 6)];
        const [lx, ly] = best, k = cloudK(F, ev, i, h, z), op = k < 1 ? 0.4 + 0.5 * k : 1;
        placed.push([lx, ly, lx + wT, ly + hT]);
        c.save(); c.globalAlpha = op;
        // no plate under a zone's label (operator 2026-10-06): the text alone, with a faint shadow to stay readable over candles
        c.shadowColor = 'rgba(0,0,0,' + (imp ? 0.35 : 0.75) + ')'; c.shadowBlur = 3;
        c.textBaseline = 'alphabetic';
        c.font = lw + nfs + 'px ' + FONT; c.fillStyle = imp ? rgba(col, 0.55) : col; c.fillText(z.label, lx + 5, ly + 4 + fs * 0.86);
        pctDraw(c, zt, lx + 10 + wN, ly + 4 + fs * 0.86, lw, fs, imp ? 'rgba(200,205,214,.38)' : '#EEF1F5');
        if (sub) { c.font = '600 10.5px ' + FONT; c.fillStyle = col; c.fillText(sub, lx + 5, ly + hT - 5); }
        c.restore();
        V.zoneHit.push({ box: [lx, ly, wT, hT], ev, i, loops: g.hit });
      });
    }
  }
  // operator 2026-10-06: «проценты — внутри созвездия, фоном, этим же шрифтом; не такие яркие, белое слишком контрастно».
  // The zone's name and share n/N stand at the centre of its stars, drawn UNDER the candles (candles always on top), in the
  // zone's own colour, translucent, no shadow. Size grows with the share as before (entry 12); a spent zone 20 % smaller
  // and dimmer (entry 31); «держится» only if switched on. All of it in ⚙ «Созвездия · подписи».
  // operator 2026-10-06 (later): the first constellations sit right at the confirmation, where the candles of the
  // first minutes pile up; their names there make a heap. A name that would cover the last candles (and the room just
  // after them), the confirmation pill or another name is led out to the LEFT — into the past, never over the time
  // ahead — on a thin dash-dot line from a small ring at the constellation's centre: X toward the side of the
  // confirmation, R away from it, each to the least crowded place. The others stay inside, as a background.
  // o (TP, operator 05.11): a place of another window — its name, a smaller size, a quieter look, its own hit list
  function zoneMark(c, ctx, F, ev, i, g, z, s, col, h, env, o) {
    o = o || {};
    // TP-2.0: a place of R reads its share of the whole family, a place of X how many of the window's sessions got this
    // far (tp235.js::tpMarkPass); elsewhere the zone's own share
    const tpm = !o.pass && F._tp ? tpMarkPass(F, ev, z) : null;
    const imp = expiredLook(s), zp = o.pass || (tpm && tpm.p) || zonePass(F, ev, z), zt = ppTxt(zp), share = zp.pct || 0, name = o.name || (tpm && tpm.name) || z.label;
    const ps = F.ev[ev].pts.filter(q => F._ts ? tsMember(z,q) : F.zcell[ev].get(q.k + '|' + q.b) === i);
    let cx = (g.bb[0] + g.bb[2]) / 2, cy = (g.bb[1] + g.bb[3]) / 2;
    if (ps.length) { cx = ps.reduce((a, q) => a + V.X(q.t + 2.5), 0) / ps.length; cy = ps.reduce((a, q) => a + V.Y(q.p), 0) / ps.length; }
    // operator 07.12 (night): «дошли 95 % … сам шрифт жирный, большой, и сильно он залит» — regular weight, smaller
    const fs = Math.round(clamp(10 + 0.35 * share, 12, 16) * cfg.zoneLbl / 100 * (imp ? 0.8 : 1) * (o.size || 1)), nfs = Math.round(fs * 0.62), lw = imp ? '400 ' : '500 ';
    c.font = lw + nfs + 'px ' + FONT;
    const wN = c.measureText(name).width, wS = pctW(c, zt, lw, fs), wT = wN + 4 + wS, hT = fs;
    let lx = clamp(cx - wT / 2, 4, V.plot.w - 64 - wT), ly = clamp(cy - fs / 2, 30, V.plot.h - hT - 4), out = false;
    const { placed, live, pills, bars, over } = env, R = (x, y) => [x - 2, y - 2, x + wT + 2, y + hT + 2];
    // any candle under the name counts too (operator 2026-10-06: the first constellations lie on the candles of the first
    // minutes after the confirmation, not only on the last ones)
    const hits = r => live.some(b => over(r, b)) || pills.some(b => over(r, b)) || placed.some(b => over(r, b)) || bars.some(b => over(r, b));
    if (cfg.zoneLblPos === 'auto' && hits(R(lx, ly)) && o.stay) {
      // a place of another window (TP, 05.11) keeps its name in its own hours: off the candles and the room after them
      // up or down (and a little later), never into the past where the window on screen stands; a dash-dot line if far
      const sgn = (ev === 'X' ? -1 : 1) * (F.d0 > 0 ? 1 : -1);
      let best = null, bc = 1e9;
      for (const dx of [0, 30, 60, 100]) for (const dy of [24, 48, 80, 120, 160].flatMap(v => [sgn * v, -sgn * v])) {
        const x = clamp(cx - wT / 2 + dx, 4, V.plot.w - 64 - wT), y = cy + dy - hT / 2, r = R(x, y);
        if (y < 30 || y + hT > V.plot.h - 4) continue;
        const cc = 5 * (live.filter(b => over(r, b)).length + pills.filter(b => over(r, b)).length + placed.filter(b => over(r, b)).length) + bars.filter(b => over(r, b)).length + dx / 200 + Math.abs(dy) / 200;
        if (cc < bc) { bc = cc; best = [x, y]; }
      }
      if (best) [lx, ly] = best;
    } else if (cfg.zoneLblPos === 'auto' && hits(R(lx, ly))) {
      const sgn = (ev === 'X' ? -1 : 1) * (F.d0 > 0 ? 1 : -1);
      let best = null, bc = 1e9;
      for (const dx of [80, 120, 170, 230, 300, 380]) for (const dy of [sgn * 40, sgn * 70, sgn * 100, sgn * 140, 0, -sgn * 40]) {
        const x = cx - dx - wT, y = cy + dy - hT / 2, r = R(x, y);
        if (x < 4 || y < 30 || y + hT > V.plot.h - 4) continue;
        const cc = 5 * (live.filter(b => over(r, b)).length + pills.filter(b => over(r, b)).length + placed.filter(b => over(r, b)).length) + bars.filter(b => over(r, b)).length + dx / 300 + Math.abs(dy) / 300;
        if (cc < bc) { bc = cc; best = [x, y]; }
      }
      if (best) { [lx, ly] = best; out = true; }
    }
    placed.push(R(lx, ly));
    // operator 2026-10-06: zoomed in, a constellation outside the frame keeps its name at the edge with a thin dash-dot
    // line toward it (as the earlier threads did); a name pushed far from its centre gets the same line
    const far = !out && (cx < 0 || cx > V.plot.w || cy < 0 || cy > V.plot.h || Math.hypot(clamp(cx, lx, lx + wT) - cx, clamp(cy, ly, ly + hT) - cy) > 24);
    const k = o.k != null ? o.k : cloudK(F, ev, i, h, z), op = (k < 1 ? 0.4 + 0.5 * k : 1) * (imp ? cfg.zoneSpentA / 100 : 1) * (o.alpha || 1);
    const aName = out ? cfg.calloutA / 100 : cfg.zoneNameA / 100, aNum = out ? cfg.calloutA / 100 * 0.95 : cfg.zoneNumA / 100;
    c.save(); c.globalAlpha = Math.min(1, op);
    if (far) {
      const ex = clamp(cx, lx - 3, lx + wT + 3), ey = clamp(cy, ly - 3, ly + hT + 3);
      c.strokeStyle = rgba(col, 0.45); c.lineWidth = 1; c.setLineDash([6, 3, 1.5, 3]);
      c.beginPath(); c.moveTo(ex, ey); c.lineTo(cx, cy); c.stroke(); c.setLineDash([]);
    }
    if (out) {
      const ex = lx + wT + 4, ey = ly + hT / 2;
      c.strokeStyle = rgba(col, 0.5); c.lineWidth = 1; c.setLineDash([6, 3, 1.5, 3]);
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]);
      c.strokeStyle = rgba(col, 0.85); c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy, 3.5, 0, 6.2832); c.stroke();
    }
    c.textBaseline = 'alphabetic';
    const yb = ly + fs * 0.86;
    c.font = lw + nfs + 'px ' + FONT; c.fillStyle = rgba(col, aName); c.fillText(name, lx, yb);
    pctDraw(c, zt, lx + wN + 4, yb, lw, fs, rgba(mixW(col, 0.15), aNum));
    c.restore();
    if (o.hit) o.hit([lx - 2, ly - 2, wT + 4, hT + 6]);
    else V.zoneHit.push({ box: [lx - 2, ly - 2, wT + 4, hT + 6], ev, i, loops: g.hit });
  }
  // ---------- the time band (variant «Окна времени», operator 2026-10-01) ----------
  const expiredLook = s => s === 'IMPOSSIBLE' || s === 'PAST';
  // PRICE-column attention uses the existing zone-map-3 support floor. Time columns keep every nonempty bin, as on 24.
  // Presentation never removes a case or changes n/N.
  // A supported zone keeps its strongest projected row even when its mass is distributed over several cells.
  function projectionFocus(F,ev,axis) {
    const D=F.ev[ev][axis],need=Math.max(4,Math.ceil(F.N/20)),peaks=new Set(),zoneKeys=new Set();
    for(const z of F.zones[ev]?.zones||[]){
      const keys=[...new Set(z.cell_mask.map(c=>c[axis==='P'?0:1]))].sort((a,b)=>a-b);
      keys.forEach(k=>zoneKeys.add(k));
      const peak=keys.reduce((best,k)=>best==null||(D.get(k)||0)>(D.get(best)||0)?k:best,null);
      if(peak!=null&&D.get(peak))peaks.add(peak);
    }
    const shown=new Set(peaks),labels=new Set(peaks);
    for(const [k,n] of D)if(n>=need&&(axis==='P'||zoneKeys.has(k))){
      shown.add(k);
      if(n>(D.get(k-1)||0)&&n>=(D.get(k+1)||0))labels.add(k);
    }
    return {need,peaks,shown,labels};
  }
  // X above the centre, R below, in three layers:
  // - the capsules (outer lanes): every zone over its whole time window (the 15-minute cells it covers), with its share
  //   of the family and today's status: the zone as a cluster in time;
  // - the hills: the shape of each zone's sessions in time (a Gaussian of 7 minutes); one height scale per event, its
  //   tallest hill filling the half: where in its window the zone is densest, a drawing without a number (X and R hills
  //   are not compared by height; the capsules and the columns carry the numbers);
  // - the columns: shares of the same family N by 15 minutes on one linear scale (with «?» at the right).
  //   PB-L may occur in several windows of one session; FINAL-X is one point. Their heights are frequencies of
  //   DIFFERENT named events, never probabilities of two opposite next moves. Do not apply a winner/loser contrast.
  // Passed windows are dimmer.
  function bandHills(F, ctx, ev) {
    if(F._ts?.maps)return tsHills(F,ev);
    if (F._pb?.proof && ev === 'R') return pbBandHills(F);
    const Zm = F.zones[ev];
    if (!Zm) return [];
    return Zm.zones.map((z, i) => {
      const ts = F.ev[ev].pts.filter(q => F.zcell[ev].get(q.k + '|' + q.b) === i).map(q => q.t + 2.5);
      if (!ts.length) return null;
      const sig = 7, t0 = Math.min(...ts) - 3 * sig, t1 = Math.max(...ts) + 3 * sig, pts = [];
      let pk = 0, pkT = t0;
      for (let t = t0; t <= t1 + 0.01; t += 1.5) {
        let d = 0;
        for (const u of ts) d += Math.exp(-((t - u) * (t - u)) / (2 * sig * sig));
        pts.push([t, d]);
        if (d > pk) { pk = d; pkT = t; }
      }
      const bs = z.cell_mask.map(q => q[1]);
      return { z, i, pts, pk, pkT, b0: Math.min(...bs), b1: Math.max(...bs) + 1 };
    });
  }
  // how far the time band may rise above its own strip into the chart: up to just under the lowest thing the trader reads
  // there (the lowest candle in view, today's DR low, the lowest edge of a zone still ahead), at most 30 % of the chart
  // the band's rise into the free height above it (operator 2026-10-06; capped 03.12 at 1,45 band heights) is gone:
  // operator 07.12 (NQ after the break, 3 windows): «они не должны вытягиваться, они должны оставаться на таком же самом
  // расстоянии» — the band keeps its own height whatever room the price drag frees
  function bandOverlay() { return 0; }
  function drawBand(c, ctx) {
    if (ctx.F && ancOn()) return ancBand(c, ctx);                 // «От этой свечи» (anc235.js): 5-minute columns
    if (ctx.F && ctx.F._tp) return tpBand(c, ctx);                 // TP-1.1: the clock of T and its windows (tp235.js)
    const F = ctx.F, B0 = V.band, h = hv(), sl = sliceOf(ctx), lk = V.lk, N = F.N, dir = F.d0 > 0 ? { X: -1, R: 1 } : { X: 1, R: -1 };
    // the band's drawing area: its own strip plus the free height above it (operator 2026-10-06: the columns of X and R
    // must be tall enough to compare, without covering the chart)
    const ov = V.bandOv = bandOverlay(ctx), B = { x: B0.x, y: B0.y - ov, w: B0.w, h: B0.h + ov };
    const S = { X: zoneLook(F, ctx, 'X'), R: zoneLook(F, ctx, 'R') }, H = { X: bandHills(F, ctx, 'X'), R: bandHills(F, ctx, 'R') };
    // the capsules' lanes first: a zone takes the first lane where it does not overlap an earlier one (two lanes at most)
    const caps = [], lanesUsed = { X: 0, R: 0 };
    for (const ev of ['X', 'R']) {
      const ends = [];
      H[ev].filter(Boolean).slice().sort((a, b) => a.b0 - b.b0).forEach(o => {
        let ln = 0;
        while (ends[ln] != null && ends[ln] > o.b0) ln++;
        ln = Math.min(ln, 1); ends[ln] = Math.max(ends[ln] || 0, o.b1);
        lanesUsed[ev] = Math.max(lanesUsed[ev], ln + 1);
        caps.push({ ev, o, ln });
      });
    }
    // the band follows the side of today's activation: X on the side of the confirmation (above for a long, below for a
    // short), R on the other (operator 2026-10-06), as on the chart
    const upEv = dir.X < 0 ? 'X' : 'R', dnEv = upEv === 'X' ? 'R' : 'X';
    const LH = 15, top = B.y + 3 + lanesUsed[upEv] * (LH + 2) + 2, bot = B.y + B.h - 3 - lanesUsed[dnEv] * (LH + 2) - 2;
    const cy = pxY((top + bot) / 2), half = (bot - top) / 2 - 2;
    c.save(); c.beginPath(); c.rect(B.x, B.y, B.w, B.h); c.clip();
    c.fillStyle = '#0A0B0F'; c.fillRect(B0.x, B0.y, B0.w, B0.h);
    if (ov > 0) { const gr = c.createLinearGradient(0, B.y, 0, B0.y); gr.addColorStop(0, 'rgba(10,11,15,0)'); gr.addColorStop(1, 'rgba(10,11,15,.72)'); c.fillStyle = gr; c.fillRect(B.x, B.y, B.w, ov); }
    c.fillStyle = C.grid; c.fillRect(B0.x, B0.y, B0.w, 1);
    drawMidnight(c, B0.y, B0.y + B0.h);
    // the reset of 27.10 (matrix235.js): a column is one cell of the table — at rest the window's strongest cell, with a
    // row of one event open that row's cell (the other event at rest, dimmed); capsules, hills and the drawing unchanged
    const sec = F._mx ? mxSection(h, 'time') : null, mval = (ev, b) => F._mx ? mxBandVal(F, ev, b, sec) : null;
    const T = { R: F.ev.R.T, X: F.ev.X.T }, mx = F._mx ? F._mx.max : Math.max(1, ...T.R.values(), ...T.X.values());
    // operator 2026-10-06: the height is LINEAR in the share (the square root hid the difference: 4,8 against 3,2 looked
    // like 1,22 instead of 1,5); the counts are unchanged
    const yOf = (ev, n) => cy + dir[ev] * (1 + half * Math.min(1, Math.max(0, n) / mx));
    // the columns
    V.bandCols = []; V.bandVals = [];
    const labels = [];
    for (let b = 0; b < F.nb; b++) {
      const t0 = F.f + 15 * b, x0 = V.X(t0) + 1, x1 = V.X(t0 + 15) - 1;
      if (x1 < B.x || x0 > B.x + B.w) continue;
      V.bandCols.push({ b, x0, x1 });
      const vX = mval('X', b), vR = mval('R', b), nX = F._mx ? (vX ? vX.n : 0) : T.X.get(b) || 0, nR = F._mx ? (vR ? vR.n : 0) : T.R.get(b) || 0, past = t0 + 15 <= sl;
      const litOf = ev => (h && h.k === 'tcell' && (!h.ev || h.ev === ev) && b >= h.b0 && b < h.b1) || (h && h.k === 'mcell' && h.ev === ev && b === h.b0) || (lk && (lk.b === b || (lk.ties && lk.ties.includes(b))) && (!F._mx || lk.ev === ev));
      const keyB = ev => !sec && F._mx && mxCellsOn() && F._mx[ev].key.some(q => q.b === b);   // the layer «Клетки»: this window's rectangle stands for a key cell
      const lit = litOf('X') || litOf('R'), zl = h && h.k === 'zone' && F.zones[h.ev] && F.zones[h.ev].zones[h.i] && F.zones[h.ev].zones[h.i].cell_mask.some(([, bb]) => bb === b);
      for (const ev of ['X', 'R']) {
        const n = ev === 'X' ? nX : nR, o = ev === 'X' ? nR : nX, mv = ev === 'X' ? vX : vR, litE = F._mx ? litOf(ev) : lit;
        if (mv && mv.n) V.bandVals.push({ ev, b, k: mv.k, n: mv.n, ans: mv.ans });
        // a withheld window share (its passport «—», SWPC-1.1 M14) draws no column; its place stays empty
        if (n && (mv ? ppHeld(F, 'EST:B-RX-REGION-' + ev, { k0: mv.k, k1: mv.k + 1, b0: b, b1: b + 1 }) : ppHeld(F, 'EST:B-RX-WINDOW-' + ev, { b0: b, b1: b + 1 }))) { if (litE) labels.push({ x: (x0 + x1) / 2, y: cy + dir[ev] * 9, t: '—', col: cfg[ev] }); continue; }
        // the balance inside the 15 minutes (operator 2026-10-06): the larger side brighter, the smaller dimmer, the more
        // so the stronger the tilt (setting «контраст перевеса»); a drawing of the same two shares, not a new number
        const dom = 0;   // 23.5, 29.10: no R/X tilt (meaning/13 entry 61): two different events, never a balance
        let a = (0.12 + 0.26 * Math.pow(n / mx, 0.7)) * Math.max(0.15, 1 + cfg.domK / 100 * dom);
        if (past) a *= 0.5;
        if (mv && !mv.ans) a *= 0.35;
        if (litE || zl) a = Math.max(a, 0.5);
        if (keyB(ev)) a = Math.max(a, (past ? 0.3 : 0.5) + 0.45 * n / F._mx.max);
        c.fillStyle = rgba(cfg[ev], Math.min(1, a * cfg.stripA / 80));
        const y = yOf(ev, n);
        c.fillRect(x0, Math.min(cy + dir[ev], y), x1 - x0, Math.abs(y - cy) - 1);
        // a thin outline on the side that outweighs, even for a small tilt (3,8 against 3,2), stronger with the tilt but
        // always quiet (operator 2026-10-06: an outline takes the eye, so only the winner and only lightly)
        if (false && n > o && cfg.domLine > 0 && Math.abs(y - cy) > 3) {   // the winner's outline is off with the tilt (29.10)
          c.strokeStyle = rgba(cfg[ev], Math.min(0.9, (0.12 + 0.18 * Math.min(1, 3 * dom)) * (past ? 0.6 : 1) * cfg.domLine / 100)); c.lineWidth = 1;   // barely visible (operator 2026-10-06)
          c.strokeRect(pxX(x0), pxY(Math.min(cy + dir[ev], y)), Math.max(1, Math.round(x1 - x0) - 1), Math.max(1, Math.round(Math.abs(y - cy) - 1) - 1));
        }
        if (n && (F._mx ? litE || (sec && sec.ev === ev) || keyB(ev) : lit)) labels.push({ x: (x0 + x1) / 2, y: dir[ev] < 0 ? y - 7 : y + 8, t: ppTxt(mv ? mxCellPass(F, ev, mv) : evPass(F, ev, 'time_cell', null, [t0, t0 + 15], n)).replace('%', ''), col: cfg[ev] });
      }
    }
    // the hills: one height scale per event, its tallest hill filling its half (a shape, not a number)
    const hmax = { X: Math.max(1e-9, ...H.X.filter(Boolean).map(o => o.pk)), R: Math.max(1e-9, ...H.R.filter(Boolean).map(o => o.pk)) };
    V.hills = [];
    for (const ev of ['X', 'R']) H[ev].forEach(o => {
      if (!o || zoneHeld(F, ev, o.i)) return;          // a withheld zone (SWPC-1.1 M14): no hill
      const s = S[ev][o.i], imp = s === 'IMPOSSIBLE', on = !!(h && h.k === 'zone' && h.ev === ev && h.i === o.i), other = !!(h && h.k === 'zone' && !on), col = stateCol(cfg[ev], s);
      const scr = o.pts.map(([t, d]) => [V.X(t), cy + dir[ev] * (1 + 0.94 * half * d / hmax[ev])]);
      c.beginPath(); c.moveTo(scr[0][0], cy + dir[ev]);
      for (const p of scr) c.lineTo(p[0], p[1]);
      c.lineTo(scr[scr.length - 1][0], cy + dir[ev]); c.closePath();
      // operator 2026-10-06: the hills' fill must not drown the columns standing in them — lighter than the columns,
      // the glow only on the hovered zone (setting «Холмы зон · заливка»)
      const a = (imp ? 0.05 : s === 'HOLDS' ? 0.5 : 0.38) * (on ? 1.5 : other ? 0.45 : 1) * (on ? 1 : cfg.hillA / 100);
      c.save(); if (on) { c.shadowColor = rgba(col, 0.6); c.shadowBlur = 18; } c.fillStyle = rgba(col, Math.min(0.8, a)); c.fill(); c.restore();
      c.strokeStyle = rgba(col, imp ? 0.18 : on ? 0.95 : other ? 0.3 : 0.6); c.lineWidth = on ? 1.4 : 1; c.setLineDash(imp ? [3, 4] : []);
      c.beginPath(); scr.forEach((p, j) => j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.setLineDash([]);
      V.hills.push({ ev, i: o.i, scr, cy, up: dir[ev] < 0 });
    });
    for (const L of labels) { c.font = '700 10.5px ' + FONT; c.fillStyle = L.col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(L.t, L.x, Math.max(B.y + 7, Math.min(B.y + B.h - 7, L.y))); c.textAlign = 'left'; }
    // the capsules: the zone over its whole time window, its share and status inside. Operator 2026-10-06: no outline on a
    // live zone, only a soft fill whose saturation follows the zone's share (one scale for R and X); a hovered or pinned
    // zone gets a hairline; a zone that is already IMPOSSIBLE today is a faint dashed trace with dim text, so the eye
    // goes to the zones still ahead
    V.caps = [];
    const capMax = Math.max(1e-9, ...caps.map(q => q.o.z.p_snapshot));
    for (const { ev, o, ln } of caps) {
      if (zoneHeld(F, ev, o.i)) continue;               // a withheld zone (SWPC-1.1 M14): no capsule
      const s = S[ev][o.i], imp = s === 'IMPOSSIBLE', hold = s === 'HOLDS', on = !!(h && h.k === 'zone' && h.ev === ev && h.i === o.i), other = !!(h && h.k === 'zone' && !on), col = stateCol(cfg[ev], s);
      const x0 = V.X(F.f + 15 * o.b0) + 1, x1 = V.X(F.f + 15 * o.b1) - 1, y0 = dir[ev] < 0 ? B.y + 3 + ln * (LH + 2) : B.y + B.h - 3 - (ln + 1) * (LH + 2) + 2, w = x1 - x0;
      const r = Math.pow(o.z.p_snapshot / capMax, 0.7);
      c.save(); c.globalAlpha = other ? 0.5 : 1;
      if (imp && !on) {
        c.strokeStyle = rgba(col, Math.min(1, 0.3 * cfg.capA / 100)); c.lineWidth = 1; c.setLineDash([3, 4]); roundRect(c, x0 + 0.5, y0 + 0.5, w - 1, LH - 1, LH / 2); c.stroke(); c.setLineDash([]);
      } else {
        c.fillStyle = rgba(col, Math.min(1, (on ? 0.34 : 0.12 + 0.22 * r + (hold ? 0.06 : 0)) * cfg.capA / 100)); roundRect(c, x0, y0, w, LH, LH / 2); c.fill();
        if (on) { c.strokeStyle = rgba(col, 0.6); c.lineWidth = 1; roundRect(c, x0 + 0.5, y0 + 0.5, w - 1, LH - 1, LH / 2); c.stroke(); }
      }
      c.beginPath(); c.rect(x0 + 2, y0, w - 4, LH); c.clip();
      c.textBaseline = 'middle';
      let x = x0 + 9;
      c.font = '700 10.5px ' + FONT; c.fillStyle = rgba(col, Math.min(1, (imp ? 0.45 : 0.85 + 0.15 * r) * cfg.capTxt / 100)); c.fillText(o.z.label, x, y0 + LH / 2 + 0.5); x += c.measureText(o.z.label).width + 6;
      // operator 2026-10-06: the share is on the constellation, the capsule carries only the zone's name and its time
      // window (the share back with «Капсулы зон · доля»); no status word, the status is the capsule's look
      if (+cfg.capPct) { const sh = ppTxt(zonePass(F, ev, o.z)), sfs = imp ? 10.5 : 10.5 + 1.5 * r; pctDraw(c, sh, x, y0 + LH / 2 + 0.5, '700 ', sfs, imp ? rgba('#8C929D', Math.min(1, 0.55 * cfg.capTxt / 100)) : rgba(mixW(cfg[ev], 0.35), Math.min(1, (0.8 + 0.2 * r) * cfg.capTxt / 100))); }
      c.restore();
      V.caps.push({ ev, i: o.i, box: [x0, y0, w, LH] });
    }
    // the centre line, the slice, the names of the halves, the unknown mass
    const xF = V.X(F.f), xE = V.X(F.end);
    c.fillStyle = 'rgba(209,212,220,.14)'; c.fillRect(Math.max(B.x, xF), cy, Math.min(B.x + B.w, xE) - Math.max(B.x, xF), 1);
    const xs = pxX(V.X(sl));
    if (xs > B.x && xs < B.x + B.w) { c.strokeStyle = 'rgba(209,212,220,.35)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(xs, B.y + 1); c.lineTo(xs, B.y + B.h); c.stroke(); c.setLineDash([]); }
    c.font = '700 11px ' + FONT; c.textBaseline = 'middle';
    // operator 07.12: «убери вот эти надписи „Откат против слома“» — the band's event names (X / R) are not drawn
    V.stripUnk = null;
    const uX = F.ev.X.unknown + F.ev.X.none, uR = F.ev.R.unknown + F.ev.R.none;
    if (uX + uR) {
      const x0 = Math.min(xE + 6, B.x + B.w - 40), w = 14;
      c.fillStyle = 'rgba(160,168,180,.45)';
      for (const [ev, u] of [['X', uX], ['R', uR]]) { const y = yOf(ev, u); c.fillRect(x0, Math.min(y, cy + dir[ev]), w, Math.abs(y - cy) - 1); }
      c.fillStyle = C.text2; c.font = '600 10.5px ' + FONT; c.fillText('?', x0 + w + 4, cy);
      V.stripUnk = [x0, top, w + 14, bot - top];
    }
    c.restore();
    V.bandCy = cy;
    // the corner under the price scale and the price columns: what the band holds
    c.fillStyle = C.axis; c.fillRect(V.plot.w, B0.y, V.W - V.plot.w, B0.h);
    c.fillStyle = C.grid; c.fillRect(V.plot.w, B0.y, V.W - V.plot.w, 1); c.fillRect(V.plot.w, B0.y, 1, B0.h);
    // its explanation («▲ X · зоны и когда …») removed by the operator 2026-10-06: the names stand at the band's left
  }
  // names of the lines at their right end, just before the price scale, so nothing has to be scrolled to be read
  function drawTags(c, ctx) {
    drawKnotNames(c, ctx);                                 // sixth round: the knots are named over their lines, quietly
    const items = [], s = ctx.s, xr = V.plot.w - 6;
    if (s.drH != null) {
      const play = gridSide(s), KM = knotMap(ctx), tpm = tpMatchSet(ctx);
      for (const l of levels(s)) {
        if (l.type === 'std' && !stdShown(s, l)) continue;   // every drawn line is named (operator 2026-10-06)
        // today's DR / IDR named on their own lines, not as wide tags on the price scale (operator 2026-10-06)
        // operator 2026-10-06: the price stays on the price scale; the line ends with its name only
        if (l.type === 'dr' || l.type === 'idr') { items.push({ y: V.Y(l.p), text: l.type === 'dr' ? 'DR' : 'IDR', col: l.type === 'dr' ? DR_T : DR_I, pr: 3, big: 1 }); continue; }
        if (l.type === 'open' && s.k === 'RDR') continue;                 // the 9:30 line names it
        // operator 02.12 (fifth round): the IDR midpoint was too weak — a small filled square tag «0,5»
        if (l.type === 'mid') { items.push({ y: V.Y(l.p), text: '0,5', col: C.mid, pr: 2, shape: 'rect', fs: 9.5, font: '700 9.5px ' + FONT }); continue; }
        const col = l.type === 'open' ? styOf(s.k).col : play === l.dir ? C.stdOn : C.std;
        const ss = stdState(s, l), K = l.type === 'std' ? KM.get(s.k + '|' + l.dir + '|' + l.j) : null;
        // seventh round: a step of today's grid that meets another session's step is named in the knot's green
        const kc = K ? rgba(knotCol(K), ss === 'taken' ? 0.6 : 1) : null;
        // operator 03.12: a step of today's grid that meets a step of another session (a knot) — its number circled
        if (K && l.type === 'std') { items.push({ y: V.Y(l.p), text: l.name, col: kc, pr: 3, big: 1, ring: 1, wfill: K.dr && K.hit == null }); continue; }
        // operator 03.12 (later): the step at the 70 % / 50 % level — in the 70/50 blue, NOT circled (circles = knots only)
        if (tpm && tpm(l)) { items.push({ y: V.Y(l.p), text: l.name, col: rgba(cfg.X, ss === 'taken' ? 0.6 : 1), pr: 3, big: 1 }); continue; }
        // operator 07.12 (night): the step names larger, a passed one readable (was text3, 9 px)
        items.push({ y: V.Y(l.p), text: (l.type === 'std' ? '' : s.k + ' ') + l.name, col: kc || (ss === 'taken' ? rgba(C.std, 0.85) : ss === 'next' ? '#FFFFFF' : col), pr: K || ss === 'next' ? 3 : l.type === 'std' ? 1 : 2, big: ss === 'next' ? 1 : 0,
          font: l.type === 'std' && ss !== 'next' ? '600 ' + (cfg.lineLbl) + 'px ' + FONT : undefined });
      }
    }
    // operator 02.12: a past session is named at the right only while its line is carried forward (it earned its length
    // or the price is at it), in its own colour; no date
    // sessions: plain sans, a little quieter than the line, size by the session's weight
    for (const q of sess90Tags(ctx)) items.push(q);   // script 90's session lines, named at the right (operator 09.12)
    if (st.L.prev) for (const E of prevEdges(ctx)) if (E.alive) { const sy = styOf(E.P.k); items.push({ y: V.Y(E.dr), text: E.name, col: DR_T, pr: 2, font: '500 ' + sy.fs + 'px ' + FONT }); }
    // script 90's levels: a filled tag; the times in monospaced figures, the higher timeframes in bold capitals; size by
    // importance (REF_W)
    // sixth round (operator 02.12: «мне больше нравилось, как было предыдущим разом»; the hexagons and hollow frames of
    // the fifth are gone): PDH … PML on the filled plate of the third round; 8:30 / 9:30 as round badges without the colon
    // («830», «930»); once the price has been at a level its plate stays filled but greyed (its line is dashed)
    for (const r of refLevels(ctx)) items.push({ y: V.Y(r.p), text: r.kind === 'open' ? r.id.replace(':', '') : r.id, col: r.col, pr: r.id === '9:30' || r.id[1] === 'M' ? 3 : 2, shape: r.kind === 'open' ? 'pill' : 'flag', reached: r.hit != null, tight: r.kind === 'open', fs: REF_W[r.id][1], font: (r.kind === 'open' ? '600 ' + REF_W[r.id][1] + 'px ' + MONO : '700 ' + REF_W[r.id][1] + 'px ' + FONT) });
    // 00:00 as in the third round: its monospaced figures on the line, quieter once the price has been back at it
    const p0 = midnightOpen(ctx);
    if (p0 != null) items.push({ y: V.Y(p0), text: '00:00', col: rgba('#F29A38', reachT(ctx, p0, 5) != null ? 0.5 : 0.8), pr: 1, font: '500 10px ' + MONO });
    // the knots are named over the middle of their lines (drawKnotNames), not here
    // the ±10 rays: only the number at the right («просто 10»); the session is named at the left end of the ray
    for (const r of sd10Rays(ctx)) items.push({ y: V.Y(r.p), text: '10', col: rgba(SD10_C, r.hit != null ? 0.5 : 0.85), pr: 1, font: '600 10.5px ' + FONT });
    if (st.L.vib) {
      const open = vibsKnown(ctx).filter(v => v.fill == null), pNow = s.priceNow != null ? s.priceNow : 0;
      const near = side => open.filter(v => side * ((v.lo + v.hi) / 2 - pNow) > 0).sort((a, b) => Math.abs((a.lo + a.hi) / 2 - pNow) - Math.abs((b.lo + b.hi) / 2 - pNow)).slice(0, 2);
      // operator 2026-10-06: the VI name stands inside its own rectangle (drawVib) or nowhere, never shifted off it
      void near;
    }
    // levels that stand within 3 px of each other are one place on the screen: one label names them all
    // a window of the split screen (operator 02.12: «лейблы сильно много места занимают, график важнее»): the names a
    // fifth smaller, «ADR high» written «ADR H»
    if (CMP()) for (const q of items) {
      q.text = q.text.replace(/ high$/, ' H').replace(/ low$/, ' L');
      if (q.fs) q.fs = Math.round(q.fs * 0.8 * 2) / 2;
      q.font = (q.font || ((q.big ? '600 ' + cfg.lineLbl + 'px ' : cfg.prevLbl + 'px ') + FONT)).replace(/([\d.]+)px/, (m, n) => (Math.round(n * 0.8 * 2) / 2) + 'px');
    }
    const vis = [];
    for (const q of items.filter(q => q.y > 8 && q.y < V.plot.h - 6).sort((a, b) => a.y - b.y)) {
      const m = vis[vis.length - 1];
      // one tag for one place, but only within one family (same shape, same state): a hexagon never swallows a pill
      if (m && Math.abs(m.y - q.y) < 3 && !m.big && !q.big && (m.shape || '') === (q.shape || '') && !!m.reached === !!q.reached) { m.text += ' · ' + q.text; m.pr = Math.max(m.pr, q.pr); m.fs = Math.max(m.fs || 0, q.fs || 0) || undefined; continue; }
      vis.push(Object.assign({}, q));
    }
    // the room a label needs is its own height: a tag is fs + 5 px tall (9:30 is 17), a plain name 12
    const hOf = q => q.shape ? Math.round((q.fs || 10) + 5) + 1 : (CMP() ? 10 : 12), gap = (a, b) => (hOf(a) + hOf(b)) / 2;
    // 'flag' (PDH … PML, operator 03.12): a plate whose left end points at its line
    const tagPath = (shape, x, y, w, h) => {
      if (shape !== 'flag') return roundRect(c, x, y, w, h, shape === 'pill' ? h / 2 : shape === 'rect' ? 2 : 3);
      const k = h / 2; c.beginPath(); c.moveTo(x, y + k); c.lineTo(x + k, y); c.lineTo(x + w - 2, y); c.quadraticCurveTo(x + w, y, x + w, y + 2);
      c.lineTo(x + w, y + h - 2); c.quadraticCurveTo(x + w, y + h, x + w - 2, y + h); c.lineTo(x + k, y + h); c.closePath();
    };
    const placed = [];
    for (const q of vis.slice().sort((a, b) => b.pr - a.pr)) {
      let y = q.y;
      for (let tries = 0; tries < 6 && placed.some(p => Math.abs(p.y - y) < gap(p.q, q)); tries++) {
        const hit_ = placed.find(p => Math.abs(p.y - y) < gap(p.q, q));
        y = q.y >= hit_.y ? hit_.y + gap(hit_.q, q) : hit_.y - gap(hit_.q, q);
      }
      if (placed.some(p => Math.abs(p.y - y) < gap(p.q, q) - 1)) continue;
      placed.push({ y, q });
    }
    c.textBaseline = 'middle'; c.textAlign = 'right';
    const fontOf = q => q.font || ((q.big ? '600 ' + cfg.lineLbl + 'px ' : cfg.prevLbl + 'px ') + FONT);
    // a round badge is about as wide as it is tall; a plate keeps room on both sides of its word
    const tagW = (q, tw0, th) => q.shape === 'pill' ? Math.max(th + 2, tw0 + 9) : q.shape === 'flag' ? tw0 + 8 + th / 2 : tw0 + (q.shape === 'rect' ? 8 : 10);
    // first every gap cut out of the lines, then the tags and names: a neighbour's gap never eats a tag (sixth round)
    RIZ.names = [];                  // the names' places, for the digits of the strong RIZ in the next frame (riz235.js)
    for (const { y, q } of placed) {
      c.font = fontOf(q); if (q.tight) c.letterSpacing = '-0.3px';
      const tw0 = c.measureText(q.text).width; c.letterSpacing = '0px';
      c.fillStyle = C.bg;
      RIZ.names.push({ y, h: hOf(q), x: xr - 2 - (q.shape ? tagW(q, tw0, Math.round((q.fs || 10) + 5)) : tw0 + (q.ring ? 10 : 2)) });
      if (q.shape) { const tw = tagW(q, tw0, Math.round((q.fs || 10) + 5)); c.fillRect(xr - tw - 2, Math.round(q.y) - 2, V.plot.w - (xr - tw - 2), 4); }
      else c.fillRect(xr - tw0 - 4, Math.round(q.y) - 1.5, V.plot.w - (xr - tw0 - 4), 3);
    }
    for (const { y, q } of placed) {
      c.font = fontOf(q);
      const w = c.measureText(q.text).width + 6;
      if (q.shape) {                   // a filled tag on its line; greyed once the price has been at the level (sixth round)
        if (q.tight) c.letterSpacing = '-0.3px';
        const th = Math.round((q.fs || 10) + 5), tw = tagW(q, c.measureText(q.text).width, th);
        tagPath(q.shape, xr - tw + 0.5, y - th / 2 + 0.5, tw - 1, th - 1);
        c.fillStyle = q.reached ? (q.shape === 'flag' ? rgba(q.col, 0.6) : rgba(mixHex(q.col, '#5F6672', 0.55), 0.8)) : rgba(q.col, q.shape === 'flag' ? 1 : 0.85); c.fill();
        c.fillStyle = q.reached ? 'rgba(11,12,16,.85)' : '#0B0C10';
        c.textAlign = 'center'; c.fillText(q.text, xr - (q.shape === 'flag' ? (tw - th / 2) / 2 : tw / 2), y + 0.5); c.textAlign = 'right';
        if (q.tight) c.letterSpacing = '0px';
        continue;
      }
      // no dark plate under a line's name (operator 2026-10-06): the text alone, a faint shadow keeps it readable
      // as TradingView draws a labelled line (operator 2026-10-06): the line stops before its name and the name stands in
      // the gap, never over the line — the line's last stretch under and after the name is cut out with the chart's
      // background (a 3-px stripe along the line only, the candles around stay visible)
      void w;                          // its 2-px gap before the name was cut in the first pass
      if (q.ring) {                    // operator 03.12: circled, as a pill outline around the number
        const tw = c.measureText(q.text).width, rh = (CMP() ? 13 : 16), rw = Math.max(rh, tw + 10);
        c.fillStyle = q.wfill ? q.col : C.bg; roundRect(c, xr - rw + 2.5, y - rh / 2 + 0.5, rw - 1, rh - 1, rh / 2); c.fill();
        c.strokeStyle = q.col; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = q.wfill ? '#0B0C10' : q.col; c.textAlign = 'center'; c.fillText(q.text, xr - rw / 2 + 2, y + 0.5); c.textAlign = 'right';
        continue;
      }
      c.save(); c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = 3; c.fillStyle = q.col; c.fillText(q.text, xr - 2, y + 0.5); c.restore();
    }
    c.textAlign = 'left';
  }
  // ---------- the cursor shared by the windows (operator 07.12) ----------
  // «когда я веду курсором в одном окне … чтобы это переносилось на все окна … пунктиром, который вертикально идёт —
  // время»; then «горизонтальный пунктир … исходя из положения standard deviation, каждый своего: 0,4 SD на YM — такой же
  // 0,4 SD на остальных». The window under the mouse sends {t, z}: t = the M5 under the cursor (ET minutes of the trading
  // day, candle middle), z = the cursor's price in the IDR units of the session on its screen, z = (P − IDR low) / (IDR
  // high − IDR low): 0 = IDR low, 1 = IDR high, 1.4 = +0,4 SD (the SD grid of 23.5 steps by the IDR width from its edges,
  // levels()), −0.4 = −0,4 SD. Another window draws the same time and P' = its IDR low + z × its IDR width, both dashed,
  // with the time and price tags. A window whose session has no IDR yet gets the time only.
  // Speed (operator 07.12: «лаги … дёргается»): the other windows draw it on their own transparent layer over the chart
  // (#xov), never re-rendering the chart; the sender posts on every mouse move, the receiver paints once per frame.
  let XT = null, XZ = null, XK = null, XS = '', XRAF = 0;
  // operator 07.12 (two monitors: a 23.5 tab with 2 windows on one, a duplicated tab with 1 on the other): the cursor and a
  // clicked notification go to every 23.5 window of every tab of this browser — one BroadcastChannel; the sender never
  // hears itself, the windows of its own tab hear it like any other
  const XBC = (() => { try { return new BroadcastChannel('drlab235'); } catch (e) { return null; } })();
  if (XBC) XBC.onmessage = e => {
    const m = e.data;
    if (!m) return;
    if (m.drlab235 === 'xhair') xRecv(m);
    else if (m.drlab235 === 'nt' && m.q && m.q.instrument === A.inst) ntShow(m.q);
  };
  function xRecv(m) {
    XT = Number.isFinite(m.t) ? m.t : null; XZ = Number.isFinite(m.z) ? m.z : null; XK = m.k || null;
    // a window the mouse left without a «mouseleave» (another monitor, another app) kept its own cross and drew it instead
    // of the one that moves now (operator 07.12 evening: «курсор стоит непонятно где»)
    if (XT != null && st.mx >= 0 && !st.drag && !cv.matches(':hover')) { st.mx = st.my = -1; st.hover = null; tip.hidden = true; redraw(true); }
    xovPaint();
  }
  const ownCross = () => st.mx >= 0 && st.my >= 0 && st.mx <= V.plot.w && st.my <= V.plot.h;
  const idrZ = s => s && s.idrH != null && s.idrL != null && s.idrH > s.idrL ? s : null;
  // operator 07.12 (evening): «синхронизация по Standard Deviation … своего времени». The SD the cursor stands on is the SD
  // of the session whose time it is (before the ADR: yesterday's RDR; 02:00–03:00 still the ADR; 08:30–09:30 the ODR), the
  // same session in every window — not the session each window happens to show
  const sdKeyAt = t => { if (t < SESS.ADR.start) return 'PREV'; let k = null; for (const q of ORDER) if (t >= SESS[q].start) k = q; return k; };
  function sdSess(ctx, k) {
    if (!ctx || !ctx.s || !k) return null;
    if (k === ctx.s.k) return idrZ(ctx.s);
    if (k === 'PREV') return idrZ(PREV);
    return ctx.D ? idrZ(sess(ctx.D, k, ctx.obs, ctx.live)) : null;
  }
  function xhairTell() {
    if ((!WIN && !XBC) || !V || !V.plot) return;
    let m = { drlab235: 'xhair', win: WIN, t: null, z: null };
    if (ownCross() && (!st.drag || st.drag.area)) {
      m.t = snapT(V.T(st.mx));
      let k = sdKeyAt(m.t), s = sdSess(V.ctx, k);
      if (!s) { s = idrZ(V.ctx && V.ctx.s); k = s ? V.ctx.s.k : null; }   // a session not begun yet: the one on screen
      if (s) { m.z = (V.P(st.my) - s.idrL) / (s.idrH - s.idrL); m.k = k; }
    }
    const k = m.t + '|' + (m.z == null ? '' : m.z.toFixed(4)) + '|' + (m.k || '');
    if (k === XS) return;
    XS = k;
    if (XBC) XBC.postMessage(m); else winTell(m);
  }
  const xov = (() => { const o = document.createElement('canvas'); o.id = 'xov'; o.setAttribute('aria-hidden', 'true'); o.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none'; cv.after(o); return o; })(), xg = xov.getContext('2d');
  // the «+» left of the cursor's price on the scale: a click sets a price alert there (as in TradingView); its box is
  // known at once on every move (alPlusAt), the drawing is on the cursor layer
  function alPlusBox() {
    V.alPlus = null;
    if (V.plot && st.mx >= 0 && st.my >= 8 && st.my < V.plot.h - 8 && st.mx < V.plot.w + V.axisW && !st.drag) V.alPlus = [V.plot.w - 18, st.my - 8, 16, 16];
  }
  // the time tag on the time axis, as drawTimeAxis's tags; the plain labels within 42 px of it are covered first (as
  // drawTimeAxis kept them out of the cursor's way before 07.12)
  function xTimeTag(c, t) {
    const ty = V.taxisY, x = V.X(t), text = clk(t);
    c.fillStyle = C.axis;
    for (const [lx, lw] of V.tLab || []) if (Math.abs(lx - x) < 42) c.fillRect(lx - lw / 2 - 2, ty + 1, lw + 4, V.timeH - 1);
    c.font = '600 11px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(text).width + 12;
    c.fillStyle = '#363A45'; roundRect(c, x - w / 2, ty + 4, w, 20, 3); c.fill(); c.fillStyle = '#fff'; c.fillText(text, x, ty + 14.5); c.textAlign = 'left';
  }
  // operator 07.12: «чтобы максимально это было плавно … отдача моментальная». The window's own cursor (the crosshair,
  // its price and time tags, the alert «+») is drawn here, not by render: a move of the mouse that changes nothing else
  // on the chart repaints only this layer (~1 ms instead of a 60–100 ms render)
  function drawOwnCross(c) {
    if (st.mx < 0 || st.my < 0 || !V.plot) return;
    const W = V.plot.w, H = V.plot.h;
    if (!(st.drag && !st.drag.area) && st.mx <= W && st.my <= H) {
      c.strokeStyle = 'rgba(150,160,175,.55)'; c.lineWidth = 1; c.setLineDash([4, 4]);
      const x = pxX(V.X(snapT(V.T(st.mx)))), y = pxY(st.my);
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); c.setLineDash([]);
    }
    if (st.my < H && st.mx < W) axisTag(c, st.my, px(V.P(st.my)), '#363A45', '#fff', true);
    if (V.alPlus) {
      const [bx, by] = V.alPlus, on = alPlusAt(st.mx, st.my);
      c.fillStyle = on ? cfg.alC : '#262B35'; roundRect(c, bx, by, 16, 16, 3); c.fill();
      c.strokeStyle = on ? '#0B0C10' : '#C9CDD4'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(bx + 4, by + 8); c.lineTo(bx + 12, by + 8); c.moveTo(bx + 8, by + 4); c.lineTo(bx + 8, by + 12); c.stroke();
    }
    if (V.tCurTag && st.mx < W && st.my < H && V.taxisY != null) xTimeTag(c, snapT(V.T(st.mx)) - 2.5);
  }
  function drawXov() {
    XRAF = 0;
    if (xov.width !== cv.width || xov.height !== cv.height) { xov.width = cv.width; xov.height = cv.height; }
    xg.setTransform(1, 0, 0, 1, 0, 0); xg.clearRect(0, 0, xov.width, xov.height);
    if (!V || !V.plot) return;
    const c = xg; c.setTransform(PX.x, 0, 0, PX.y, 0, 0);
    if (st.mx >= 0 && st.my >= 0) { drawOwnCross(c); return; }
    if (XT == null) return;
    c.strokeStyle = 'rgba(150,160,175,.55)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath();
    const x = pxX(V.X(XT)), s = XK ? sdSess(V.ctx, XK) : idrZ(V.ctx && V.ctx.s), p = s && XZ != null ? s.idrL + XZ * (s.idrH - s.idrL) : null, y = p == null ? null : pxY(V.Y(p));
    const xin = x >= 0 && x <= V.plot.w, yin = y != null && y >= 0 && y <= V.plot.h;
    if (xin) { c.moveTo(x, 0); c.lineTo(x, V.plot.h); }
    if (yin) { c.moveTo(0, y); c.lineTo(V.plot.w, y); }
    c.stroke(); c.setLineDash([]);
    // operator 09.12: «чтобы … сам вот этот крестик, который у меня наводится, … тоже наводился на других экранах, а не
    // просто пересечение пунктирно»: the mouse's own crosshair (the solid «+» the system draws at the pointer) is drawn
    // at the crossing too, a light cross in a dark halo, the size of the system cursor
    if (xin && yin) {
      const arm = 10;
      c.lineCap = 'butt';
      for (const [col, lw] of [['rgba(0,0,0,.85)', 3], ['#F4F6FA', 1]]) {
        c.strokeStyle = col; c.lineWidth = lw; c.beginPath();
        c.moveTo(x - arm, y); c.lineTo(x + arm, y); c.moveTo(x, y - arm); c.lineTo(x, y + arm); c.stroke();
      }
    }
    if (yin) axisTag(c, y, px(p), '#363A45', '#fff', true);
    if (xin && V.taxisY != null && V.tCurTag) xTimeTag(c, XT - 2.5);
  }
  const xovPaint = () => { if (!XRAF) XRAF = requestAnimationFrame(drawXov); };
  const snapT = t => Math.floor(t / 5) * 5 + 2.5;
  function niceStep(span, pxs, minPx, list) { for (const s of list) if (s * pxs / span >= minPx) return s; return list[list.length - 1]; }
  // the narrow scale of a window: a price too long for it (27498,75) is drawn a size smaller and tighter, never cut
  function axFit(c, text, w, wt) {
    let f = AXF(); c.font = wt + f + 'px ' + FONT;
    if (CMP()) while (f > 7 && c.measureText(text).width > w) { f -= 0.5; c.font = wt + f + 'px ' + FONT; c.letterSpacing = '-0.4px'; }
  }
  // operator 03.12 (evening): a level's tag no wider than the price itself, outlined in the level's colour on the scale's
  // ground («так же само обведена … до размера … как обычная цена»); fill = the cursor's and the last price's tags
  function axisTag(c, y, text, bg, fg, fill) {
    const x = V.plot.w + 1, tx = CMP() ? text.replace(/\s/g, '') : text, pad = CMP() ? 2 : 4;
    axFit(c, tx, V.axisW - 2 - 2 * pad, '600 ');
    const w = Math.min(V.axisW - 2, Math.ceil(c.measureText(tx).width) + 2 * pad);
    if (fill) { c.fillStyle = bg; roundRect(c, x, y - 8, w, 16, 3); c.fill(); c.fillStyle = fg; }
    else {
      c.fillStyle = C.axis; roundRect(c, x, y - 8, w, 16, 3); c.fill();
      c.strokeStyle = bg; c.lineWidth = 1.3; roundRect(c, x + 0.65, y - 7.35, w - 1.3, 14.7, 3); c.stroke();
      c.fillStyle = '#E6EAF0';
    }
    c.textBaseline = 'middle'; c.fillText(tx, x + pad, y + 0.5); c.letterSpacing = '0px';
  }
  function drawPriceAxis(c, ctx) {
    const x = V.plot.w, H = V.plot.h;
    c.fillStyle = C.axis; c.fillRect(x, 0, V.axisW, H);
    c.fillStyle = C.grid; c.fillRect(x, 0, 1, H);
    const span = V.p1 - V.p0, step = niceStep(span, H, 46, [0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 250, 500]);
    c.font = AXF() + 'px ' + FONT; c.fillStyle = C.text2; c.textBaseline = 'middle';
    for (let p = Math.ceil(V.p0 / step) * step; p <= V.p1; p += step) { const y = V.Y(p); if (y > 8 && y < H - 8) { axFit(c, pxA(p), V.axisW - 4, ''); c.fillText(pxA(p), x + (CMP() ? 3 : 5), y); c.letterSpacing = '0px'; } }
    // operator 2026-10-06: today's DR / IDR prices on the scale as narrow tags (price only); their names stand at the end
    // of their lines inside the chart (drawTags)
    const s = ctx.s, tags = [];
    if (s.drH != null) {
      const dbg = '#E9ECF1', ibg = '#39414E';   // operator 08.12: white, not the side's colour
      tags.push([V.Y(s.drH), px(s.drH), dbg, '#0B0C10'], [V.Y(s.drL), px(s.drL), dbg, '#0B0C10']);
      tags.push([V.Y(s.idrH), px(s.idrH), ibg, '#E6EAF0'], [V.Y(s.idrL), px(s.idrL), ibg, '#E6EAF0']);
    }
    const hh = hv(), wn = V.win;
    if (wn && wn.pA != null) { tags.push([V.Y(wn.pB), px(wn.pB), wn.col, '#0B0C10', 1], [V.Y(wn.pA), px(wn.pA), wn.col, '#0B0C10', 1]); }
    if (hh && hh.k === 'lvl' && hh.l) tags.push([V.Y(hh.l.p), px(hh.l.p), '#C9D1DD', '#0B0C10']);
    if (hh && (hh.k === 'prev' || hh.k === 'pstd')) tags.push([V.Y(hh.p), px(hh.p), '#8C95A3', '#0B0C10']);
    // operator 07.12 (evening): the price of the current M5 and its countdown also while the box forms and before the session
    // (sess() names priceNow only from the formed box on)
    const lastB = s.priceNow == null ? ctx.D.bars.filter(q => ctx.live ? true : q.t + 5 <= ctx.obs).pop() : null;
    const lastP = s.priceNow != null ? s.priceNow : lastB ? lastB.c : null;
    const hot = tags.filter(q => q[4]);
    // operator 24.11: a tag that the last price's own tag would cover is left out (the line keeps its name on the chart)
    const yP = lastP != null ? V.Y(lastP) : null, underP = y => yP != null && y > yP - 22 && y < yP + (ctx.live && A.src === 'live' ? 30 : 18);
    for (const [y, t, bg, fg, hv_] of tags) if (y > 0 && y < H && (hv_ || (!hot.some(q => Math.abs(q[0] - y) < 18) && !underP(y)))) axisTag(c, y, t, bg, fg);
    // the last price on top of the other tags, with the countdown to the close of the current M5 under it (as TradingView)
    if (lastP != null) {
      const b = ctx.D.bars.filter(q => q.t + 5 <= (ctx.live ? NOW + 5 : ctx.obs)).pop(), y = V.Y(lastP), bg = b && b.c >= b.o ? C.up : C.dn;
      if (y > 0 && y < H) {
        if (ctx.live && A.src === 'live') {
          const m = etMinute(), left = Math.max(0, Math.round((5 - (m % 5)) * 60)), cd = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
          const xx = V.plot.w + 1, pad = CMP() ? 2 : 4;
          axFit(c, pxA(lastP), V.axisW - 2 - 2 * pad, '600 ');
          const w = Math.min(V.axisW - 2, Math.ceil(c.measureText(pxA(lastP)).width) + 2 * pad);   // as wide as the price (03.12)
          c.fillStyle = bg; roundRect(c, xx, y - 8, w, 29, 3); c.fill();
          c.fillStyle = '#fff'; c.textBaseline = 'middle'; axFit(c, pxA(lastP), V.axisW - 2 - 2 * pad, '600 '); c.fillText(pxA(lastP), xx + pad, y + 0.5); c.letterSpacing = '0px';
          c.font = '500 ' + (CMP() ? 8.5 : 10) + 'px ' + FONT; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(cd, xx + (CMP() ? 2 : 4), y + 13.5);
        } else axisTag(c, y, px(lastP), bg, '#fff', true);
      }
    }
    for (const a of alList()) { const y = V.Y(a.p); if (y > 0 && y < H) axisTag(c, y, px(a.p), a.fired ? '#5A606B' : cfg.alC, '#0B0C10'); }
    // the cursor's price tag and the alert «+» are drawn on the cursor layer #xov (drawXov, operator 07.12: speed)
    alPlusBox();
    if (!st.auto) { c.fillStyle = '#262B35'; roundRect(c, x + V.axisW - 24, H - 22, 18, 16, 3); c.fill(); c.fillStyle = C.text2; c.font = '600 10px ' + FONT; c.fillText('A', x + V.axisW - 19, H - 13.5); }
  }
  // the column right of the price scale: the chosen event's price histogram P_E(k) by 0.1 SD (bounds), or the family's
  // M5 closes on the chosen M5 (path); the share out of view is named at the column's edges; «?» = unknown mass
  function projData(ctx) {
    const F = ctx.F;
    if (st.mode === 'bounds') {
      const D = F.ev[st.ev];
      return { bars: [...D.P].map(([k, n]) => ({ k, n })), unk: D.unknown, none: D.none, col: cfg[st.ev], head: st.ev + ' · ' + F.names[st.ev].toLowerCase() };
    }
    const cd = colFor(ctx);
    if (!cd) return null;
    return { bars: [...cd.cells].map(([k, list]) => ({ k, n: list.length })), unk: cd.unknown, none: 0, col: cfg.path, head: 'M5 ' + clk(cd.T - 5), cd };
  }
  // the M5 column of «Путь семьи» the panel and the column describe: hovered, else pinned, else the slice's own M5
  function colFor(ctx) {
    const F = ctx.F, h = hv(), film = filmOf(F);
    if (h && (h.k === 'col' || h.k === 'fcell')) return film[h.j];
    if (st.col != null && film[st.col]) return film[st.col];
    const sl = sliceOf(ctx), j = F.grid.indexOf(sl);
    return j >= 0 ? film[j] : film[0];
  }
  // «Границы хода»: R and X in ONE column (operator 2026-10-06), each its own 100 % (their «?» is in the panel). One price
  // row = one horizontal bar from the same edge: R's segment first (amber), X's right after it (sky), so where both have
  // sessions at that price the two shares stand side by side in one bar. R's percentage always left of the bar, X's
  // always right of it. Rows of a zone brighter, each zone's densest row in a larger type; a zone's price extent is a
  // thin tick at the right edge. A segment is the share of the whole band over the whole horizon, never the zone's.
  function drawProjRX(c, ctx) {
    const F = ctx.F, A_ = V.proj, h = hv(), top0 = 40, bot0 = A_.h - 16, NAR = A_.w < 80, x0 = A_.x + (NAR ? 2 : 38), blen = A_.w - (NAR ? 2 + 9 : 38 + 36);
    c.fillStyle = C.axis; c.fillRect(A_.x, 0, A_.w, A_.h);
    c.fillStyle = C.grid; c.fillRect(A_.x, 0, 1, A_.h);
    V.projBars = []; V.projCols = { X: [A_.x, A_.x + A_.w], R: [A_.x, A_.x + A_.w] }; V.projUnk = null; V.projEdge = null;
    c.save(); c.beginPath(); c.rect(A_.x, 0, A_.w, A_.h); c.clip();
    const info = {}, lanes = [], out = { X: [0, 0], R: [0, 0] }, outK = { X: [null, null], R: [null, null] };
    // the reset of 27.10 (matrix235.js): a segment is one cell of the table — at rest the row's strongest cell, with a
    // window of one event open that window's cell (the other event at rest, dimmed); the drawing is unchanged
    const sec = F._mx ? mxSection(h, 'price') : null, PV = F._mx ? mxProjVals(F, sec) : null, PR = F._mx ? mxProjVals(F, null) : null;
    const PP = (ev, rest) => F._mx ? new Map([...(rest ? PR : PV)[ev]].map(([k, v]) => [k, v.n])) : F.ev[ev].P;
    V.projLbl = [];
    for (const ev of ['R', 'X']) {
      const D = Object.assign({}, F.ev[ev], { P: PP(ev, false) }), Zm = F.zones[ev], hzi = h && h.k === 'zone' && h.ev === ev ? h.i : null, zr = new Map(), peak = new Set();
      if (Zm) Zm.zones.forEach((z, i) => {
        if (zoneHeld(F, ev, i)) return;                // a withheld zone (SWPC-1.1 M14): its rows are drawn as rows outside zones
        const ks = z.cell_mask.map(q => q[0]), k0 = Math.min(...ks), k1 = Math.max(...ks) + 1;
        let bk = null;
        for (let k = k0; k < k1; k++) { zr.set(k, i); if (bk == null || (D.P.get(k) || 0) > (D.P.get(bk) || 0)) bk = k; }
        if (bk != null && D.P.get(bk)) peak.add(bk);
        lanes.push({ i, k0, k1, ev, hot: hzi === i });
      });
      if (F._mx && mxCellsOn()) for (const q of F._mx[ev].key) { zr.set(q.k, 0); peak.add(q.k); }   // the layer «Клетки»: a key cell's row reads as a zone's row did
      info[ev] = { D, zr, peak, hzi };
    }
    const PRr = PP('R', true), PRx = PP('X', true), keys = [...new Set([...PRr.keys(), ...PRx.keys()])];
    const mx = Math.max(1, ...keys.map(k => (PRr.get(k) || 0) + (PRx.get(k) || 0)));
    const m1 = Math.max(1, ...PRr.values(), ...PRx.values()), str = n => Math.pow(n / m1, 0.75);   // 0..1, one scale (the rest)
    // operator 2026-10-06: a band's sessions whose event is already behind today's slice (by the clock) vs still ahead;
    // the segment keeps its whole length (the band's share), the passed part is faded, so «what is still ahead» reads
    const Rch = reachOf(F, ctx), sl = Rch.sl, gone = { R: new Map(), X: new Map() };
    if (F._mx) { for (const ev of ['R', 'X']) for (const [k, v] of PV[ev]) if (F.f + 15 * (v.b + 1) <= sl) gone[ev].set(k, v.n); }   // a cell whose window has passed
    else for (const ev of ['R', 'X']) for (const q of F.ev[ev].pts) if (q.t + 5 <= sl) gone[ev].set(q.k, (gone[ev].get(q.k) || 0) + 1);
    // operator 16.12: «зелёное — только тогда, когда действительно логически активно» — the column is green only where
    // today's pullback can still come: from today's deepest point against the move (the window holding it, its mark on the
    // chart) and beyond; everything price has already gone through is spent. With R before the top (29.10) the
    // definition and every number stay as they are: only this colour reads the plain rule (okK0); the row of the pullback
    // before the top (Rch.preQ) keeps a thin neutral frame and its time instead of green.
    const okRow = (ev, k) => F._mx && PV[ev].get(k) ? Rch.okCell0(ev, k, PV[ev].get(k).b) : Rch.okK0(ev, k);
    // operator 16.12: «цена уже там, а блок ещё зелёный … поминутно». A row still valid on the closed M5 that the forming
    // M5 (its minutes so far) has already made spent turns at once to the spent colour with a fine green hatch: «по минуте,
    // ждём закрытия M5». On the close it stays spent, or turns back green if the candle closed back. Only this look: the
    // confirmation, the windows, the voice and 70 / 50 for TradingView stay on the closed M5.
    const fm = ctx.live && ctx.D.bars.some(b => b.t === sl && b.t + 5 > F.act0) && sl < F.end ? reachOf(F, ctx, true) : null;
    const okRowLive = (ev, k) => !fm || (F._mx && PV[ev].get(k) ? fm.okCell0(ev, k, PV[ev].get(k).b) : fm.okK0(ev, k));
    const preRow = (ev, k) => ev === 'R' && F.rbx && Rch.preQ && Rch.preQ.k === k && !okRow(ev, k);
    // audit 2026-10-06: a band where today's final event can no longer lie (today's R is already deeper, today's X already
    // further) is faded whole and its label grey: this is what «the level has traded today» means
    const labels = [], focus = V.tpFocus?.shown && F === V.ctx.F ? V.tpFocus : null;
    const focusRow = (ev, k) => ev === 'R' && focus?.k === k;
    for (const k of keys) {
      const [top, bot] = cellY(F, k, k + 1);
      if (bot < top0 || top > bot0) {
        for (const ev of ['R', 'X']) { const n = (F._mx ? F.ev[ev].P : info[ev].D.P).get(k) || 0, i = bot < top0 ? 0 : 1, r = outK[ev][i]; if (!n) continue; out[ev][i] += n; outK[ev][i] = r ? [Math.min(r[0], k), Math.max(r[1], k)] : [k, k]; }
        continue;
      }
      let x = x0;
      for (const ev of ['R', 'X']) {
        const I = info[ev], n = I.D.P.get(k) || 0, mv = F._mx ? PV[ev].get(k) : null;
        if (!n) continue;
        const z = I.zr.get(k), on = !!(h && ((h.k === 'pcell' && h.ev === ev && k >= h.k0 && k < h.k1) || (h.k === 'mcell' && h.ev === ev && k === h.k0)));
        const inA = !!(st.area && st.area.ev === ev && isFinite(st.area.k0) && k >= st.area.k0 && k < st.area.k1);
        const r = str(n);
        let a = z != null ? 0.22 + 0.78 * r : 0.1 + 0.32 * r;     // a zone row from faint to full, a residual row stays quiet
        if (I.hzi != null) a = z === I.hzi ? Math.max(a, 0.6) : a * 0.4;
        if (mv && !mv.ans) a *= 0.3;
        if (on || inA) a = 1;
        const liveSpent = okRow(ev, k) && !okRowLive(ev, k), spent = !okRow(ev, k) || liveSpent;
        const len = Math.max(2, blen * n / mx), g = F._tp || F._ts || !spent ? Math.min(n, gone[ev].get(k) || 0) : n, la = len * (n - g) / n, hh = Math.max(1, bot - top - 1);
        // a withheld band share (its passport «—», SWPC-1.1 M14): no bar; the next segment keeps its place, the label says «—»
        if (mv ? ppHeld(F, 'EST:B-RX-REGION-' + ev, { k0: k, k1: k + 1, b0: mv.b, b1: mv.b + 1 }) : ppHeld(F, 'EST:B-RX-BAND-' + ev, { k0: k, k1: k + 1 })) { labels.push({ ev, k, y: (top + bot) / 2, xe: x + len, n, ahead: n - g, pk: false, on, z, rowH: bot - top, ok: okRow(ev, k), mv }); x += len; continue; }
        // The later part of the band and its clock stars refer to the same historical cases.
        c.fillStyle = spent ? rgba(F._tp ? mixW(cfg.projDoneC, 0.28) : SPENT, Math.min(1, a * cfg.projA / 90) * cfg.passedA / 100 * 1.8)
          : rgba(cfg.okC, Math.min(1, a * cfg.projA / 90));
        c.fillRect(x, top + 0.5, la, hh);
        if (liveSpent) {                                                   // the hatch: by the minute, the M5 not closed yet
          c.save(); c.beginPath(); c.rect(x, top + 0.5, len, hh); c.clip();
          c.strokeStyle = rgba(cfg.okC, 0.55); c.lineWidth = 1; c.beginPath();
          for (let s = -hh; s < len; s += 4) { c.moveTo(x + s, top + 0.5 + hh); c.lineTo(x + s + hh, top + 0.5); }
          c.stroke(); c.restore();
        }
        if (preRow(ev, k)) {                                               // the pullback before the top: a frame and its time
          c.strokeStyle = 'rgba(209,212,220,.7)'; c.lineWidth = 1; c.strokeRect(Math.round(x) + 0.5, Math.round(top) + 0.5, Math.max(4, Math.round(len) - 1), Math.max(2, Math.round(hh) - 1));
          if (Rch.preQ.T != null) { c.save(); c.font = '600 9px ' + FONT; c.textBaseline = 'middle'; c.fillStyle = 'rgba(209,212,220,.8)'; c.fillText('R ' + clk(Rch.preQ.T - 5), x + len + 3, (top + bot) / 2); c.restore(); }
        }
        c.fillStyle = rgba(cfg[ev], Math.min(1, 0.35 + a)); c.fillRect(x, top + 0.5, Math.min(2, len), hh);
        if (g) {
          c.fillStyle = spent ? rgba(SPENT, Math.min(1, Math.min(1, a * cfg.projA / 90) * cfg.passedA / 100 * 1.8))
            : rgba(cfg.projDoneC, Math.min(1, Math.max(0.2, 0.75 * a * cfg.projA / 90 * cfg.passedA / 30)));
          c.fillRect(x + la, top + 0.5, len - la, hh);
        }
        if (focusRow(ev, k)) {
          const col = tpFocusColor(focus), part = len * focus.n / n;
          c.fillStyle = rgba(col, focus.active ? 0.34 : 0.14);
          c.fillRect(x, top + 0.5, part, hh);
          c.fillStyle = rgba(col, focus.active ? 0.86 : 0.33);
          c.fillRect(x, bot - 1.5, part, 1);
        }
        V.projBars.push({ ev, k, b: mv ? mv.b : null, ans: mv ? mv.ans : true, top, bot, x0: x, x1: x + len, n, earlier:g, later:n-g });
        const pk = I.peak.has(k);
        if ((!mv || mv.ans) && (focusRow(ev, k) || on || pk || z != null || 100 * n / F.N >= 3 || (mv && sec))) labels.push({ ev, k, y: (top + bot) / 2, xe: x + len, n, ahead: n - g, pk, on, z, rowH: bot - top, ok: okRow(ev, k), mv });
        x += len;
      }
    }
    // the labels: R left of the bar, X right of it; per side the hovered and the zones' peaks first, never overlapping
    // operator 03.12 (evening): in the narrow column the words stand inside it, over the bars on a dark veil — R's at the
    // left, X's at the right; a word never covers another (rows and extents checked together)
    const used = [], ink = (x, y, w, fs) => { if (NAR) { c.fillStyle = 'rgba(11,12,16,.62)'; c.fillRect(x - 1.5, y - fs / 2 - 1, w + 3, fs + 2); } };
    const free = (y, fs, xa, xb) => !used.some(u => Math.abs(u[0] - y) < (u[1] + fs) / 2 + 1 && u[2] < xb + 2 && u[3] > xa - 2);
    // operator 24.11: the rows of the level words (70 % / 50 %) stay free of the column's own percentages
    if (F._tp && !(typeof antOn === 'function' && antOn())) for (const y of tpReachRows(F, top0, bot0, ctx)) used.push([y, 14, A_.x, A_.x + A_.w]);
    for (const L of labels.sort((a, b) => (+!!focusRow(b.ev, b.k) - +!!focusRow(a.ev, a.k)) || (b.on - a.on) || (b.pk - a.pk) || (b.n - a.n))) {
      if (focusRow(L.ev, L.k)) {
        const fs = (focus.active ? 13 : 9) * cfg.colSize / 100 * (NAR ? 0.82 : 1), wt = focus.active ? '700 ' : '';
        const t = ppTxt(focus.pass), w = pctW(c, t, wt, fs), x = NAR ? x0 + 2 : Math.max(A_.x + 3, x0 - 3 - w);
        if (!free(L.y, fs, x, x + w)) continue;
        used.push([L.y, fs, x, x + w]);
        c.textBaseline = 'middle'; ink(x, L.y, w, fs);
        pctDraw(c, t, x, L.y + 0.5, wt, fs, tpFocusColor(focus));
        V.tpFocusLabel = [x - 2, L.y - fs / 2 - 2, x + w + 2, L.y + fs / 2 + 2];
        continue;
      }
      // the label's size and brightness follow the share on the same scale as the bar: the strongest rows read first
      // the strongest row of the column 14 px bold, the weakest zone rows about 9 px (linear in the share)
      // the weight of a label follows what is still AHEAD in its band (the number stays the band's whole share); a band
      // with nothing ahead is grey and small: it has played out today (operator 2026-10-06)
      // grey only when today's final event can no longer lie in the band (reachability); a band whose family events are
      // all behind the clock but still reachable today is green (history clock) — DR-LAB-NOW-1.0 F2, the audit's D4
      const dead = !L.on && (L.ahead <= 0 || !L.ok), gone = dead && L.ok, r = str(L.ahead), q = L.ahead / m1, fs = (L.on ? 13 : dead ? 8.5 : L.z != null ? 8.5 + 5.5 * q : 8 + 1.2 * q) * cfg.colSize / 100 * (NAR ? 0.82 : 1);
      const col = cfg[L.ev], wt = L.on || (!dead && q > 0.7) ? '700 ' : L.z != null && !dead ? '600 ' : '';
      const p = L.mv ? mxCellPass(F, L.ev, L.mv) : evPass(F, L.ev, 'price_cell', [L.k, L.k + 1], null, L.n), t = ppTxt(p), tw = pctW(c, t, wt, fs);
      const lx = NAR ? (L.ev === 'R' ? x0 + 2 : A_.x + A_.w - 9 - tw) : L.ev === 'R' ? Math.max(A_.x + 3, x0 - 3 - tw) : Math.min(L.xe + 3, A_.x + A_.w - tw - 6);
      if (!free(L.y, fs, lx, lx + tw)) continue;
      used.push([L.y, fs, lx, lx + tw]);
      c.textBaseline = 'middle'; ink(lx, L.y, tw, fs);
      if (L.mv) V.projLbl.push({ ev: L.ev, k: L.k, b: L.mv.b, n: L.mv.n, est: p.estimand, yes: p.yes_count, N: p.N });
      pctDraw(c, t, lx, L.y + 0.5, wt, fs,
        L.on ? '#FFFFFF' : gone ? rgba(cfg.projDoneC, 0.85) : dead ? 'rgba(140,146,157,.5)' : L.z != null ? rgba(mixW(col, 0.45 * r), 0.5 + 0.5 * r) : C.text3);
    }
    // the zones' price extents: thin ticks at the right edge, one lane per overlap
    const ends = [];
    const rDepth = F._tp && F.rbx && F === V.ctx.F && !antOn();
    const rLook = rDepth ? zoneLook(F, ctx, 'R') : [];
    lanes.sort((a, b) => a.k0 - b.k0).forEach(o => {
      let ln = 0;
      while (ends[ln] != null && ends[ln] > o.k0) ln++;
      ends[ln] = o.k1;
      const [ya, yb] = cellY(F, o.k0, o.k1), y0 = Math.max(top0, ya), y1 = Math.min(bot0, yb);
      if (y1 <= y0) return;
      const x = A_.x + A_.w - 4 - 3 * ln;
      if (rDepth && o.ev === 'R') {
        const live = rLook[o.i] === 'POSSIBLE' || rLook[o.i] === 'HOLDS';
        c.strokeStyle = rgba(cfg.R, o.hot ? 1 : live ? 0.78 : 0.35);
        c.lineWidth = 1; c.beginPath(); c.moveTo(x - 4, y0); c.lineTo(x, y0); c.lineTo(x, y1); c.lineTo(x - 4, y1); c.stroke();
      } else { c.fillStyle = rgba(cfg[o.ev], o.hot ? 1 : 0.7); c.fillRect(x, y0, 2, y1 - y0); }
    });
    if (F._tp) { if (antOn()) antMarks(c, F, A_, top0, bot0); else tpReachMarks(c, F, A_, top0, bot0, ctx); }   // TP-2.0 Ч12 (ant235.js: «Слой от Anthropic»)
    if (rDepth) tpDrawRDepth(c, ctx, A_, top0, bot0);
    // the heads (R on the left, X on the right, as their percentages) and the shares beyond the frame
    // narrow: «R откат» on the first line at the left, «X прод.» on the second at the right
    c.textBaseline = 'top'; c.font = (NAR ? '700 9.5px ' : '700 10.5px ') + FONT;
    c.fillStyle = cfg.R; c.fillText('R откат', A_.x + (NAR ? 3 : 5), NAR ? 2 : 3);
    const hx = 'X прод.';
    c.fillStyle = cfg.X; c.fillText(hx, A_.x + A_.w - c.measureText(hx).width - (NAR ? 3 : 5), NAR ? 13 : 3);
    const shares = (i, y, base) => {
      c.font = (NAR ? '9px ' : '10px ') + FONT; c.textBaseline = base;
      if (!NAR) { c.fillStyle = C.text2; c.fillText(i ? '▼' : '▲', A_.x + A_.w / 2 - 4, y); }
      if (out.R[i]) { c.fillStyle = cfg.R; c.fillText((NAR ? (i ? '▼' : '▲') : '') + ppTxt(outPass(F, 'R', i, outK.R[i], out.R[i])), A_.x + (NAR ? 2 : 5), y); }
      if (out.X[i]) { const t = ppTxt(outPass(F, 'X', i, outK.X[i], out.X[i])); c.fillStyle = cfg.X; c.fillText(t, A_.x + A_.w - c.measureText(t).width - (NAR ? 2 : 5), y); }
    };
    if (out.X[0] + out.R[0]) shares(0, NAR ? 26 : 18, 'top');
    if (out.X[1] + out.R[1]) shares(1, A_.h - 3, 'bottom');
    c.restore();
  }
  function drawProj(c, ctx) {
    if (ancOn()) return ancProj(c, ctx);                            // «От этой свечи» (anc235.js)
    if (st.mode === 'bounds') return drawProjRX(c, ctx);
    const F = ctx.F, A_ = V.proj, NAR = A_.w < 80, W = A_.w - (NAR ? 6 : 40), h = hv(), d = projData(ctx);
    c.fillStyle = C.axis; c.fillRect(A_.x, 0, A_.w, A_.h);
    c.fillStyle = C.grid; c.fillRect(A_.x, 0, 1, A_.h);
    V.projBars = [];
    if (!d) return;
    c.save(); c.beginPath(); c.rect(A_.x, 0, A_.w, A_.h); c.clip();
    const mx = Math.max(1, ...d.bars.map(b => b.n)), labels = [], ext = (r, k) => r ? [Math.min(r[0], k), Math.max(r[1], k)] : [k, k];
    let above = 0, below = 0, ka = null, kb = null;
    for (const b of d.bars) {
      const [top, bot] = cellY(F, b.k, b.k + 1);
      if (bot < 0) { above += b.n; ka = ext(ka, b.k); continue; }
      if (top > A_.h) { below += b.n; kb = ext(kb, b.k); continue; }
      const len = Math.max(1, W * b.n / mx);
      const on = h && ((h.k === 'pcell' && b.k >= h.k0 && b.k < h.k1) || (h.k === 'fcell' && b.k === h.kk)) || (st.area && isFinite(st.area.k0) && b.k >= st.area.k0 && b.k < st.area.k1 && st.mode === 'bounds');
      c.fillStyle = rgba(d.col, on ? 1 : Math.min(1, (0.18 + 0.72 * b.n / mx) * cfg.projA / 90));
      if (!ppHeld(F, 'EST:B-CLOSE', { j: d.cd.j, k0: b.k, k1: b.k + 1 })) c.fillRect(A_.x + 3, top + 0.5, len, Math.max(1, bot - top - 1));   // withheld: no bar, the label «—»
      V.projBars.push({ k: b.k, top, bot });
      labels.push({ y: (top + bot) / 2, x: A_.x + 6 + len, n: b.n, k: b.k });
    }
    // the percentages, largest first, never overlapping
    c.font = '600 10.5px ' + FONT; c.textBaseline = 'middle';
    const used = [];
    for (const L of labels.sort((a, b) => b.n - a.n)) {
      if (L.y < 20 || L.y > A_.h - 16 || used.some(u => Math.abs(u - L.y) < 11)) continue;
      used.push(L.y);
      const t = ppTxt(closePass(F, d.cd.j, L.k, L.k + 1, L.n)), lx = NAR ? A_.x + 4 : Math.min(L.x, A_.x + A_.w - 34);
      if (NAR) { const tw = c.measureText(t).width; c.fillStyle = 'rgba(11,12,16,.62)'; c.fillRect(lx - 1.5, L.y - 6.5, tw + 3, 13); }   // inside the bar (03.12)
      c.fillStyle = d.col; c.fillText(t, lx, L.y + 0.5);
    }
    c.font = '600 10px ' + FONT; c.fillStyle = C.text2; c.textBaseline = 'top';
    c.fillText(d.head, A_.x + 4, 3);
    V.projEdge = null;
    if (above) { c.fillStyle = C.text2; c.fillText('▲ ' + ppTxt(closePass(F, d.cd.j, ka[0], ka[1] + 1, above)), A_.x + 4, 16); }
    if (below) { c.textBaseline = 'bottom'; c.fillStyle = C.text2; c.fillText('▼ ' + ppTxt(closePass(F, d.cd.j, kb[0], kb[1] + 1, below)), A_.x + 4, A_.h - 16); }
    V.projEdge = { above, below };
    V.projUnk = null;
    if (d.unk + d.none) {
      c.textBaseline = 'bottom'; c.fillStyle = C.text3;
      c.fillText('? ' + ppTxt(missPass(F, d.cd)), A_.x + 4, A_.h - 3);
      V.projUnk = [A_.x, A_.h - 15, A_.w, 15];
    }
    c.restore();
  }
  function drawTimeAxis(c, ctx) {
    const y = V.taxisY, W = V.plot.w;
    c.fillStyle = C.axis; c.fillRect(0, y, V.W, V.timeH);
    c.fillStyle = C.grid; c.fillRect(0, y, V.W, 1);
    const step = niceStep(st.v1 - st.v0, W, 72, [5, 10, 15, 30, 60, 120, 180, 240, 360, 720]);
    const h = hv(), busy = [ctx.obs], wn = V.win;
    const focus = V.tpFocus?.shown && !wn ? V.tpFocus : null;
    const cursorOn = st.mx >= 0 && st.mx < W && st.my < V.plot.h;
    let focusAt = null;
    if (focus) {
      const x = V.X((focus.t0 + focus.t1) / 2), obs = V.X(ctx.obs);
      if (x > 0 && x < W) {
        const anchor = Math.max(42, Math.min(W - 42, x));
        const occupied = [obs];
        if (cursorOn) occupied.push(V.X(snapT(V.T(st.mx)) - 2.5));
        const slots = [anchor, ...occupied.flatMap(p => [p + 74, p - 74])];
        const slot = slots.filter(p => p >= 42 && p <= W - 42 && occupied.every(b => Math.abs(p - b) >= 74))
          .sort((a, b) => Math.abs(a - anchor) - Math.abs(b - anchor))[0];
        if (slot != null) { focusAt = V.T(slot); busy.push(focusAt); }
      }
    }
    if (wn && wn.t0 != null) busy.push(wn.t0, wn.t1);
    // the labels near the cursor are hidden by the cursor layer (drawXov), which needs where they stand: V.tLab
    c.font = '11.5px ' + FONT; c.fillStyle = C.text2; c.textBaseline = 'middle'; c.textAlign = 'center';
    V.tLab = []; V.tCurTag = !(wn && wn.t0 != null);
    for (let t = Math.ceil(st.v0 / step) * step; t <= st.v1; t += step) { const x = V.X(t); if (x > 20 && x < W - 20 && !busy.some(b => Math.abs(V.X(b) - x) < 42)) { const txt = t % 1440 === 0 ? ctx.D.dm : clk(t); c.fillText(txt, x, y + V.timeH / 2); V.tLab.push([x, c.measureText(txt).width]); } }
    const tag = (t, bg, fg, txt) => { const x = V.X(t), text = txt || clk(t); c.font = '600 11px ' + FONT; const w = c.measureText(text).width + 12; c.fillStyle = bg; roundRect(c, x - w / 2, y + 4, w, 20, 3); c.fill(); c.fillStyle = fg; c.fillText(text, x, y + 14.5); };
    if (focusAt != null) tag(focusAt, rgba(tpFocusColor(focus), focus.active ? .86 : .26), focus.active ? '#0B0C10' : '#D7DBE2', clk(focus.t0) + '–' + clk(focus.t1));
    // operator 2026-10-06: the hovered cluster's time window is what the trader looks for, so it is drawn last, over the
    // slice tag; the cursor's own time tag is left out while a window is shown
    tag(ctx.obs, ctx.live && !ctx.D.hist ? '#2A2F38' : ctx.D.hist ? C.hist : C.replay, ctx.live && !ctx.D.hist ? '#fff' : '#0B0C10');
    if (wn && wn.t0 != null && wn.peak) {
      // a window of TP (operator 05.11): its edges quiet, its peak 15 minutes in its colour, on top
      const xp = V.X((wn.peak[0] + wn.peak[1]) / 2), clear = t => Math.abs(V.X(t) - xp) >= 76;
      if (V.X(wn.t1) - V.X(wn.t0) >= 96) for (const t of [wn.t0, wn.t1]) if (clear(t)) tag(t, '#3A3F4A', '#D7DBE2');
      tag((wn.peak[0] + wn.peak[1]) / 2, wn.col, '#0B0C10', clk(wn.peak[0]) + '–' + clk(wn.peak[1]));
    } else if (wn && wn.t0 != null) { if (V.X(wn.t1) - V.X(wn.t0) < 96) tag((wn.t0 + wn.t1) / 2, wn.col, '#0B0C10', clk(wn.t0) + '–' + clk(wn.t1)); else { tag(wn.t0, wn.col, '#0B0C10'); tag(wn.t1, wn.col, '#0B0C10'); } }
    c.textAlign = 'left';
    void h;
  }
  function barAt(ctx, t) { const tt = Math.floor(t / 5) * 5; return ctx.D.bars.find(b => b.t === tt) || null; }
  // the top-left corner (operator 2026-10-06): only the instrument, the timeframe and the session, small; the OHLC
  // numbers and the «↑ 04:10 · взято …» line repeated what the chart, the scale and the panel already show
  function drawLegend(c, ctx) {
    c.textBaseline = 'top'; c.font = '600 11px ' + FONT; c.fillStyle = C.text2;
    c.fillText(A.inst + '1! · 5 · ' + ctx.s.k, 10, 8);
  }

  // ---------- hit test ----------
  function hit(x, y) { return swHit(x, y) || pbSemanticHit(hitMap(x, y)); }
  function hitMap(x, y) {
    const ctx = pbMapContext(V.ctx), F = ctx.F;
    const depth = (V.tpRDepth || []).find(q => x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3]);
    if (depth) return { k: 'tpRDepth', level: depth.k, src: 'proj' };
    const f = V.tpFocusLabel;
    if (f && x >= f[0] && x <= f[2] && y >= f[1] && y <= f[3]) return { k: 'tpfocus', src: 'proj' };
    if (F && V.projW && x >= V.proj.x && y < V.plot.h) {
      if (V.projUnk && y >= V.projUnk[1]) return { k: 'unk', src: 'proj' };
      if (st.mode === 'bounds') {
        // the two columns: R on the left, X on the right; a band of the event under the cursor
        const row = (V.projBars || []).filter(q => y >= q.top - 1 && y <= q.bot + 1), b = row.find(q => x >= q.x0 && x <= q.x1) || (x < V.proj.x + 38 ? row.find(q => q.ev === 'R') : row.find(q => q.ev === 'X')) || row[0], ev = b ? b.ev : st.ev;
        if (b) return { k: 'pcell', ev, k0: b.k, k1: b.k + 1, src: 'proj' };
        const k = F.cellOfP(V.P(y));
        return { k: 'pcell', ev, k0: k, k1: k + 1, src: 'proj', empty: true };
      }
      const b = (V.projBars || []).find(q => y >= q.top - 1 && y <= q.bot + 1);
      const cd = colFor(ctx);
      if (cd) { const k = b ? b.k : F.cellOfP(V.P(y)); return { k: 'fcell', j: cd.j, kk: k, src: 'proj' }; }
      return { k: 'paxis' };
    }
    if (x > V.plot.w) return y < V.plot.h ? { k: 'paxis' } : null;
    if (y > V.taxisY) return { k: 'taxis' };
    if (!F) return y > V.plot.h ? null : lvlHit(ctx, y) || vibHit(ctx, x, y) || prevHit(ctx, y) || pstdHit(ctx, x, y);
    { const cap = topCapAt(x, y); if (cap) return cap; }          // operator 03.12: the window capsules at the top (short)
    if (y > V.plot.h - (V.stripOn ? V.bandOv || 0 : 0) && x <= V.plot.w) {
      // the time band (with its raised part over the free bottom of the chart): a zone's hill (its label first), else a 15-minute column (both events), «?» at the right
      if (!V.stripOn) return { k: 'taxis' };
      const inBox = a => x >= a.box[0] && x <= a.box[0] + a.box[2] && y >= a.box[1] && y <= a.box[1] + a.box[3];
      const tw = F._tp ? tpHit(x, y) : null;                       // TP-1.1: a window capsule or a line of the clock
      if (tw) return tw;
      const cp = (V.caps || []).find(inBox);
      if (cp) return { k: 'zone', ev: cp.ev, i: cp.i, src: 'strip' };
      if (V.stripUnk && x >= V.stripUnk[0] && x <= V.stripUnk[0] + V.stripUnk[2]) return { k: 'unk', src: 'strip' };
      const cy = V.bandCy;
      for (const H of V.hills || []) {
        if (x < H.scr[0][0] || x > H.scr[H.scr.length - 1][0]) continue;
        let j = 1;
        while (j < H.scr.length - 1 && H.scr[j][0] < x) j++;
        const yh = H.scr[j][1];
        if (H.up ? y < cy && y >= yh - 2 : y > cy && y <= yh + 2) return { k: 'zone', ev: H.ev, i: H.i, src: 'strip' };
      }
      const q = (V.bandCols || []).find(z => x >= z.x0 - 1 && x <= z.x1 + 1);
      if (q) return F._mx || F._tp ? { k: 'tcell', b0: q.b, b1: q.b + 1, src: 'strip', ev: (y < cy) === (F.d0 > 0) ? 'X' : 'R' } : { k: 'tcell', b0: q.b, b1: q.b + 1, src: 'strip' };
      return { k: 'stripBg' };
    }
    if (st.area && V.areaHit) for (const a of V.areaHit) if (a.part !== 'frame' && x >= a.box[0] && x <= a.box[0] + a.box[2] && y >= a.box[1] && y <= a.box[1] + a.box[3]) return { k: 'area', part: a.part };
    const inBox = a => x >= a.box[0] && x <= a.box[0] + a.box[2] && y >= a.box[1] && y <= a.box[1] + a.box[3];
    const zl = (V.zoneHit || []).find(inBox);
    if (zl) return { k: 'zone', ev: zl.ev, i: zl.i };
    const gz = F._tp ? tpGhostAt(x, y, false) : null;           // TP: the name of another window's place
    if (gz) return gz;
    if (st.mode === 'bounds') { const mc = mxCellHit(F, x, y); if (mc) return lvlHit(ctx, y) || mc; }   // the layer «Клетки»
    if (st.mode === 'bounds' && st.L.pts) {
      // a star of R or of X: the nearest within 5 px
      let best = null, bd = 5;
      for (const star of V.stars || []) { const d = Math.hypot(star.x - x, star.y - y); if (d < bd) { bd = d; best = star.q; } }
      if (best) {
        const all = F.ev[best.ev].pts.filter(q => pointZone(F,q) != null && Math.hypot(V.X(q.t + 2.5) - V.X(best.t + 2.5), V.Y(q.p) - V.Y(best.p)) < 2.5);
        return { k: 'pt', ev: best.ev, i: best.i, q: best, same: all.map(q => q.i) };
      }
    }
    if (st.mode === 'path') {
      const t = V.T(x), j = F.grid.findIndex(T => t >= T - 5 && t < T);
      if (j >= 0) { const k = F.cellOfP(V.P(y)), cd = filmOf(F)[j]; if (cd.cells.has(k)) return { k: 'fcell', j, kk: k }; const lv = lvlHit(ctx, y); if (lv) return lv; return { k: 'col', j }; }
    }
    if (st.area && V.areaHit) for (const a of V.areaHit) if (a.part === 'frame' && x >= a.box[0] && x <= a.box[0] + a.box[2] && y >= a.box[1] && y <= a.box[1] + a.box[3]) { const lv = lvlHit(ctx, y); if (lv) return lv; return { k: 'area', part: 'window' }; }
    // inside a constellation (its 0.2 iso-line): that zone
    for (const z of V.zoneHit || []) if (inLoops(z.loops, x, y)) return lvlHit(ctx, y) || { k: 'zone', ev: z.ev, i: z.i };
    const gl = F._tp ? tpGhostAt(x, y, true) : null;            // inside another window's place
    if (gl) return lvlHit(ctx, y) || gl;
    return lvlHit(ctx, y) || vibHit(ctx, x, y) || prevHit(ctx, y) || pstdHit(ctx, x, y);
  }
  function pstdHit(ctx, x, y) {
    if (!st.L.pstd || !st.L.std) return null;
    // over the stretch of its box, and over its step name at the left of the box (sixth round); yesterday's RDR over its
    // pinned stretch at the left edge (seventh round)
    const pin = prevPin(ctx);
    for (const q of pastStd(ctx)) {
      // operator 07.12: the step already under the cursor is drawn to the right edge, so it stays hovered along all of it
      const held = st.hover && st.hover.k === 'pstd' && Math.abs(st.hover.p - q.p) < 1e-9;
      const pinned = q.P.k === 'PREV' && pin, x0 = pinned ? pin.x0 : V.X(q.P.s.start), x1 = held ? V.plot.w : pinned ? pin.x1 : V.X(q.P.s.formed);
      if (x >= x0 - 26 && x <= x1 && Math.abs(V.Y(q.p) - y) <= 3) return { k: 'pstd', id: q.P.k, p: q.p, q };
    }
    return null;
  }
  function lvlHit(ctx, y) {
    for (const l of levels(ctx.s)) { if (!stdShown(ctx.s, l)) continue; if (Math.abs(V.Y(l.p) - y) <= 3.5) return { k: 'lvl', id: l.id, l }; }
    return null;
  }
  function vibHit(ctx, x, y) {
    if (!st.L.vib) return null;
    for (const v of vibsKnown(ctx)) { const x0 = V.X(v.t), x1 = v.fill != null ? V.X(v.fill + 5) : V.plot.w; if (x >= x0 && x <= x1 && y >= V.Y(v.hi) - 3 && y <= V.Y(v.lo) + 3) return { k: 'vib', t: v.t, v }; }
    return null;
  }
  function prevHit(ctx, y) {
    if (!st.L.prev) return null;
    for (const P of prevList(ctx)) for (const [p, nm] of [[P.s.drH, 'DR high'], [P.s.drL, 'DR low'], [P.s.idrH, 'IDR high'], [P.s.idrL, 'IDR low']]) if (Math.abs(V.Y(p) - y) <= 3.5) return { k: 'prev', id: P.k, P, p, nm };
    return null;
  }
  const memberLine = (F, m) => m.date.split('-').reverse().join('.');
  // one line per history session: what the system may say about the order of its first R and X (spec §8)
  function orderText(F, m) {
    const M_ = 'FF:MEMBER', d = m.orderDetail || {};
    if (m.order === 'no_period') return lbl(M_, 'order_no_period');                // SC-1.1 P0.2: NO_PERIOD apart from UNKNOWN
    if (m.order === 'unknown') return lbl(M_, 'order_unknown');
    if (m.order === 'same_M5') return lbl(M_, 'order_same');
    if (m.order === 'R_before_X') return lbl(M_, d.all_r_before_all_x ? 'order_r_all' : 'order_r');
    return lbl(M_, d.all_x_before_all_r ? 'order_x_all' : 'order_x');
  }
  function tipHtml(h, ctx) {
    if (h.k === 'tpfocus' && V.tpFocus?.shown) {
      const q = V.tpFocus;
      return sentence(q.pass) + '<div class="ir"><span>В клетке за всё окно</span><b>' + q.n + ' из ' + q.pass.N +
        '</b></div>' + (q.count == null ? '' : '<div class="ir"><span>Ещё впереди по часам</span><b>' + q.count + ' из ' + q.pass.N + '</b></div>');
    }
    const F = ctx.F, s = ctx.s;
    if (!h) return '';
    if (F?._tp && h.k === 'tpRDepth') return tpRDepthTip(F, h);
    if (h.k === 'arrive' || h.k === 'pre') return candidateTip(h, ctx);
    if (h.k === 'mcell' && F && F._mx) return mxCellTip(F, h);
    if (F && F._tp && h.k === 'tpwin') return tpWinTip(F, h, ctx);     // TP-1.1 (tp235.js)
    if (F && F._tp && h.k === 'tpzone') return tpGhostTip(F, ctx, h);
    if (F && F._tp && h.k === 'tpline') return tpLineTip(F, h);
    if (F && F._tp && h.k === 'tcell') return tpCellTip(F, ctx, h);
    if (h.k === 'pt' && F) {
      const m = F.M[h.i], ev = h.ev || st.ev, e = m[ev], other = ev === 'R' ? 'X' : 'R', o = m[other], M_ = 'FF:MEMBER';
      const lines = ['<b>' + lbl(M_, 'head', { date: memberLine(F, m) }) + '</b>' + (h.same && h.same.length > 1 ? ' <span class="k">' + lbl(M_, 'same', { n: h.same.length - 1 }) + '</span>' : '')];
      lines.push('<span style="color:' + cfg[ev] + '">' + F.names[ev] + ' ' + ev + '</span> ' + sd(e.v / m.w) + ' SD · ' + px(F.u2p(e.v / m.w)) + ' · ' + clk(e.t) + '–' + clk(e.t + 5) + (e.ties.length > 1 ? ' <span class="k">' + lbl(M_, 'ties', { n: e.ties.length - 1 }) + '</span>' : ''));
      lines.push('<span style="color:' + cfg[other] + '">' + F.names[other] + ' ' + other + '</span> ' + (o.s === 'known' ? sd(o.v / m.w) + ' SD · ' + px(F.u2p(o.v / m.w)) + ' · ' + clk(o.t) + '–' + clk(o.t + 5) : lbl(M_, 'unknown')));
      lines.push('<span class="k">' + orderText(F, m) + '</span>');
      if (!F.brk) lines.push(m.outcome === 'broken' ? lbl(M_, 'dr_broken', { t: m.brkKnown ? clk(m.brk) : lbl(M_, 'dr_broken_unknown_t') }) : m.outcome === 'held' ? lbl(M_, 'dr_held', { end: clk(F.end) }) : lbl(M_, 'dr_unknown'));
      lines.push('<span class="k">' + lbl(M_, 'foot', { act: lbl('FF:PASSPORT-VIEW', 'act', null, VW(F)), t: clk(m.act), from: F.from, end: clk(F.end) }) + '</span>');
      return lines.join('<br>');
    }
    if (h.k === 'pcell' && F) {
      if (st.mode !== 'bounds') return '';
      // a price band: both events in it over the whole horizon, the peak 15 minutes of the hovered one, and the visits
      const ev = h.ev || st.ev, a = { k0: h.k0, k1: h.k1 }, nX = areaCount(F, 'X', a), nR = areaCount(F, 'R', a), lk = V && V.lk, sl = sliceOf(ctx), rg = { k0: h.k0, k1: h.k1 };
      const pX = evPass(F, 'X', 'price_cell', [h.k0, h.k1], null, nX), pR = evPass(F, 'R', 'price_cell', [h.k0, h.k1], null, nR);
      const vf = visitPass(F, h.k0, h.k1, null), vr = visitPass(F, h.k0, h.k1, sl), p0 = F.u2p(h.k0 / 10), p1 = F.u2p(h.k1 / 10);
      const pk = !F._mx && lk && lk.src === 'pcell' && lk.ev === ev && lk.k0 === h.k0 ? peakPass(F, ev, rg, lk.b, lk.past, sl, lk.n) : null;
      const selectedVisit = lk && lk.src === 'pcell' && lk.marker ? { ...lk.marker.visit, peakWindow: clk(F.f + 15 * lk.b) + '–' + clk(F.f + 15 * (lk.b + 1)) } : null;
      return '<div class="ih">Полоса ' + band(h.k0, h.k1) + ' SD</div><div class="is">' + px(Math.min(p0, p1)) + '–' + px(Math.max(p0, p1)) + ' · ' + where(s, F.u2p((h.k0 + h.k1) / 20)) + '</div>' + (F._mx ? mxTip(F, h) : '') + (selectedVisit ? visitNote(F, ctx, h.k0, h.k1, null, selectedVisit) : '') +
        '<div class="iq">' + (F.rbx ? lbl('FF:R-BEFORE-X', 'q_band_' + ev, { from: F.from, end: clk(F.end) }) : lbl('EST:B-RX-BAND-' + ev, 'question', { from: F.from, end: clk(F.end) })) + '</div>' + twoBars(F, pX, pR, ev, { k0: h.k0, k1: h.k1, b0: null, b1: null }) +
        (pk ? '<div class="il" style="color:' + (REVIEW ? cfg[ev] : lk.past ? '#F23645' : cfg[ev]) + '">' + lbl(pk.estimand, lk.past ? 'band_past' : 'band_ahead', { ev, window: clk(F.f + 15 * lk.b) + '–' + clk(F.f + 15 * lk.b + 15), pct: ppTxt(pk) }) + '</div>' : '') +
        (() => { const Rch = reachOf(F, ctx), gn = e => F.ev[e].pts.filter(q => q.k >= h.k0 && q.k < h.k1 && q.t + 5 <= sl).length, gX = gn('X'), gR = gn('R');
          const off = e => !Rch.okK(e, h.k0), E = 'EST:B-CLOCK-' + ev, ttl = ' title="' + esc(lbl(E, 'title')) + '"';
          const lateR = sl < F.end ? clockPass(F, 'R', rg, 'LATER', sl, nR - gR) : null;
          const lateX = sl < F.end ? clockPass(F, 'X', rg, 'LATER', sl, nX - gX) : null;
          const late = ev === 'R' ? lateR : lateX;
          let lateNote = '';
          const clock = V?.bandClock;
          if (F._tp && late?.yes_count && !late.violation && clock?.ev === ev && clock.k0 === h.k0 && clock.k1 === h.k1) {
            lateNote = clock.windows.map(w => '<div class="il" style="color:' + (clock.green ? cfg.okC : mixW(cfg.projDoneC, 0.28)) +
              '">★ История позже среза · ' + w.n + ' из ' + w.N + ' · ' + clk(w.t0) + '–' + clk(w.t1) + '</div>').join('');
          }
          return (off(ev) ? '<div class="il" style="color:' + (REVIEW ? '#A8B5CB' : '#F23645') + '">' + lbl('FF:TODAY-Z', 'band_dead', { ev, why: lbl('FF:TODAY-Z', 'why_' + ev) }) + '</div>' : '') +
            (sl >= F.end ? '' : lateNote + '<div class="ir"' + ttl + '>' + lbl(E, 'later', { t: clk(sl) }) + '<b><span style="color:' + cfg.R + '">R ' + ppTxt(lateR) + '</span> · <span style="color:' + cfg.X + '">X ' + ppTxt(lateX) + '</span></b></div>' +
            '<div class="ir dim"' + ttl + '>' + lbl(E, 'earlier', { t: clk(sl) }) + '<b>R ' + ppTxt(clockPass(F, 'R', rg, 'EARLIER', sl, gR)) + ' · X ' + ppTxt(clockPass(F, 'X', rg, 'EARLIER', sl, gX)) + '</b></div>'); })() +
        (REVIEW ? '<div class="p24-clock-note" style="color:' + cfg.projDoneC + '">' + (F._tp
          ? 'Звезда показывает время исторических случаев. Кружок отмечает посещение выбранного окна сегодня.'
          : lbl('FF:TODAY-VISIT', 'clock', { time: clk(sl) })) + '</div>' : '') + (F._tp ? tpDepthLine(F, h) : '') +
        '<div class="ir">' + lbl('EST:B-VISIT-FULL', 'insp') + '<b>' + ppTxt(vf, true) + '</b></div><div class="ir">' + lbl('EST:B-VISIT-REST', 'insp', { t: clk(sl) }) + '<b>' + ppTxt(vr, true) + '</b></div>' + ifoot(F);
    }
    if (h.k === 'tcell' && F) {
      // a 15-minute window: R and X of the family set there, which of them is more, and where in price each was densest
      const b = h.b0, t0 = F.f + 15 * b, nX = F.ev.X.T.get(b) || 0, nR = F.ev.R.T.get(b) || 0;
      const pX = evPass(F, 'X', 'time_cell', null, [t0, t0 + 15], nX), pR = evPass(F, 'R', 'time_cell', null, [t0, t0 + 15], nR);
      const peakK = ev => {
        let bk = null, bc = 0;
        for (const c of F.ev[ev].cells.values()) if (c.b === b && (c.list.length > bc || (c.list.length === bc && c.k < bk))) { bc = c.list.length; bk = c.k; }
        if (bk == null) return '';
        evPass(F, ev, 'price_time', [bk, bk + 1], [t0, t0 + 15], bc);                  // the named cell is a passport too (B-RX-REGION)
        return '<div class="ir">' + lbl('EST:B-RX-REGION-' + ev, 'mode_cell', { ev, band: band(bk, bk + 1) }) + '<b>' + px(F.u2p((bk + 0.5) / 10)) + '</b></div>';
      };
      return '<div class="ih">' + clk(t0) + '–' + clk(t0 + 15) + '</div>' + (F._mx ? mxTip(F, h) : '') + '<div class="iq">' + (F.rbx ? lbl('FF:R-BEFORE-X', 'q_window') : lbl('EST:B-RX-WINDOW-X', 'question')) + '</div>' + twoBars(F, pX, pR, 'X', { k0: null, k1: null, b0: b, b1: b + 1 }) + peakK('X') + peakK('R') + ifoot(F, lbl('FF:SHARE-STEP', 'foot_time'));
    }
    if (h.k === 'unk' && F) {
      const cd = st.mode === 'path' ? colFor(ctx) : null;
      // TP-1.1: the band's R is T's (its «?» too), its X the window's
      if (st.mode === 'bounds') return ['X', 'R'].map(ev => { const G = ev === 'R' && F._tp ? F._tp.T : F, D = G.ev[ev], E = 'EST:B-RX-UNDETERMINED-' + ev;
        return '<b>' + ppTxt(undPass(G, ev, 'BOTH')) + '</b> ' + lbl(E, 'total', { name: G.names[ev].toLowerCase(), ev }) + (D.unknown ? ': ' + lbl(E, 'insp_unknown', { pct: ppTxt(undPass(G, ev, 'UNKNOWN')) }) : '') + (D.none ? (D.unknown ? ', ' : ': ') + lbl(E, 'insp_none', { pct: ppTxt(undPass(G, ev, 'NO_PERIOD')) }) : ''); }).join('<br>') + '<br><span class="k">' + lbl('EST:B-RX-UNDETERMINED-R', 'note') + '</span>';
      if (cd) return '<b>' + ppTxt(missPass(F, cd)) + '</b> ' + lbl('EST:B-CLOSE-MISSING', 'unk', { m5: clk(cd.T - 5) + '–' + clk(cd.T) });
    }
    if (h.k === 'fcell' && F) {
      const cd = filmOf(F)[h.j], list = cd.cells.get(h.kk) || [];
      return sentence(closePass(F, h.j, h.kk, h.kk + 1, list.length)) + '<br><span class="k">' + lbl('EST:B-RANGE', 'insp', { pct: ppTxt(rangePass(F, h.j, h.kk)) }) + '</span>';
    }
    if (h.k === 'col' && F) { const cd = filmOf(F)[h.j]; return '<b>M5 ' + clk(cd.T - 5) + '–' + clk(cd.T) + '</b>' + (cd.unknown ? '<br><span class="k">' + lbl('EST:B-CLOSE-MISSING', 'col', { pct: ppTxt(missPass(F, cd)) }) + '</span>' : ''); }
    if (h.k === 'area' && F && st.area) return areaTip(F, ctx, h.part);
    if (h.k === 'zone' && F) return zoneTip(F, ctx, h);
    if (h.k === 'lvl' && h.l) {
      const l = h.l;
      let out = '<b>' + s.k + ' · ' + l.full + '</b> · ' + px(l.p);
      const tkn = (s.taken || []).concat(s.takenN || [], s.takenU || [], s.takenD || []).find(q => q.t && l.type === 'std' && q.name === l.name);
      if (tkn) out += lbl('FF:TODAY-LEVEL', 'taken', { t: clk(tkn.t) });
      if (F) {
        const q = levelQuery(F, ctx, l.p, l.type === 'std' ? l.name : l.full);
        out += '<br>' + sentence(q.full) + '<br>' + sentence(q.rest) + '<br><span class="k">' + q.today + '</span>';
      }
      return out;
    }
    if (h.k === 'vib') { const v = h.v; return '<b>VI ' + (v.dir === 1 ? '↑' : '↓') + '</b> · ' + px(v.lo) + '–' + px(v.hi) + ' · ' + clk(v.t) + '<br><span class="k">' + (v.fill != null ? 'ребалансирован в ' + clk(v.fill) : 'открыт: цена ещё не заходила') + '</span>'; }
    if (h.k === 'prev') {
      const P = h.P, q = P.s;
      const how = q.conf ? (q.side === 1 ? '↑ ' : '↓ ') + clk(q.conf) + (q.failed ? ' · слом DR ' + clk(q.failed) : ' · DR удержался') : P.k === 'PREV' ? 'вчерашняя RDR' : 'подтверждения не было';
      return '<b>' + (P.k === 'PREV' ? 'RDR прошлого дня' : P.k) + ' · ' + h.nm + '</b> · ' + px(h.p) + '<br><span class="k">' + how + ' · цена сейчас ' + (ctx.s.priceNow > h.p ? 'выше' : 'ниже') + '</span>';
    }
    if (h.k === 'pstd') return '<b>' + h.q.name + '</b> · ' + px(h.p) + '<br><span class="k">STD прошлой сессии: от края IDR шагами в половину её тела · цена сейчас ' + (ctx.s.priceNow > h.p ? 'выше' : 'ниже') + '</span>';
    return '';
  }
  // «на уровне или дальше» of a level (spec §5.4): on each session's whole horizon and on the common hours after the slice;
  // the side is the sign of the level's u (levelUp: beyond the edge of play = along), and it is named
  function levelQuery(F, ctx, price, name) {
    const Lr = levelRat(F, price), up = levelUp(F, ctx, Lr), sl = sliceOf(ctx), dn = dirName(F, up), PV = 'FF:PASSPORT-VIEW', TL = 'FF:TODAY-LEVEL';
    const words = { name, sd: sd(Lr.a / Lr.b), dir: dn }, base = { region_kind: 'level', exact_price_bounds: [ratTxt(Lr)], level_sd: Lr.a / Lr.b, display_scope: 'level', end_rule: 'до ' + clk(F.end) };
    const cf = reachCount(F, Lr, up, null), cr = reachCount(F, Lr, up, sl);
    const full = pp(F, Object.assign({ estimand: 'EST:B-LEVEL-FULL', params: { a: Lr.a, b: Lr.b, up }, event_id: up ? 'reach_up' : 'reach_down', time_bounds: null, start_rule: F.from,
      yes_count: cf.yes, unknown_count: cf.unknown, no_event_count: cf.no, phrase: lbl('EST:B-LEVEL-FULL', 'phrase', words), horizon: hzOf(F) }, base));
    const rest = pp(F, Object.assign({ estimand: 'EST:B-LEVEL-REST', params: { a: Lr.a, b: Lr.b, up, cut: sl }, event_id: up ? 'reach_up' : 'reach_down', time_bounds: [sl, F.end], start_rule: 'после ' + clk(sl),
      yes_count: cr.yes, unknown_count: cr.unknown, no_event_count: cr.no, phrase: lbl('EST:B-LEVEL-REST', 'phrase', words), horizon: sl >= F.end ? lbl(PV, 'horizon_none') : lbl(PV, 'horizon_after', { t: clk(sl), end: clk(F.end) }) }, base));
    const t = todayReach(F, ctx, Lr, up);
    const today = lbl(TL, 'level', { at_act: t.atAct ? lbl(TL, 'level_at_act', { act: lbl(PV, 'act_gen', null, VW(F)) }) : '', fact: t.t != null ? lbl(TL, 'level_hit', { window: clk(t.t) + '–' + clk(t.t + 5) }) : lbl(TL, 'level_miss', { t: clk(F.act0) }) });
    const xc = crossCount(F, Lr, null);
    const cross = pp(F, Object.assign({}, base, { estimand: 'EST:B-CROSS-FULL', params: { a: Lr.a, b: Lr.b, up }, event_id: 'cross', time_bounds: null, start_rule: F.from, display_scope: 'details',
      yes_count: xc.yes, unknown_count: xc.unknown, no_event_count: xc.no, phrase: lbl('EST:B-CROSS-FULL', 'phrase', { name }), horizon: hzOf(F) }));
    return { L: Lr, up, full, rest, today, cf, cr, cross };
  }
  // the selected area (spec §7.1, §5.4, §8): the band's share over the whole session, the window's own share, the band's
  // visits (another event), and what today's closed M5 did there
  function areaInfo(F, ctx) {
    const a = st.area, ev = a.ev || st.ev, sl = sliceOf(ctx), out = { a, ev }, TL = 'FF:TODAY-LEVEL';
    const hasBand = isFinite(a.k0), hasTime = a.b0 != null;
    const tb = hasTime ? [F.f + 15 * a.b0, F.f + 15 * a.b1] : null;
    if (hasBand) out.band = evPass(F, ev, 'price_band', [a.k0, a.k1], null, areaCount(F, ev, { k0: a.k0, k1: a.k1 }));
    if (hasTime) out.win = evPass(F, ev, hasBand ? 'price_time' : 'time_band', hasBand ? [a.k0, a.k1] : null, tb, areaCount(F, ev, a));
    if (hasBand) {
      out.vfull = visitPass(F, a.k0, a.k1, null); out.vrest = visitPass(F, a.k0, a.k1, sl);
      const t = todayVisit(F, ctx, a.k0, a.k1);
      out.today = lbl(TL, 'area', { at_act: t.atAct ? lbl(TL, 'area_at_act', { act: lbl('FF:PASSPORT-VIEW', 'act_gen', null, VW(F)) }) : '', fact: t.t != null ? lbl(TL, 'area_hit', { window: clk(t.t) + '–' + clk(t.t + 5) }) : lbl(TL, 'area_miss', { t: clk(F.act0) }) });
      out.prices = [Math.min(F.u2p(a.k0 / 10), F.u2p(a.k1 / 10)), Math.max(F.u2p(a.k0 / 10), F.u2p(a.k1 / 10))];
    }
    out.name = (hasBand ? band(a.k0, a.k1) + ' SD' : '') + (hasBand && hasTime ? ' × ' : '') + (hasTime ? clk(tb[0]) + '–' + clk(tb[1]) : '');
    return out;
  }
  function areaTip(F, ctx, part) {
    const I = areaInfo(F, ctx), lines = ['<b>Выбранная область · ' + I.name + '</b>'];
    if (I.band) lines.push((part === 'band' ? '▸ ' : '') + lbl(I.band.estimand, 'area_tip') + ': ' + sentence(I.band));
    if (I.win) lines.push((part === 'window' ? '▸ ' : '') + lbl(I.win.estimand, 'area_tip') + ': ' + sentence(I.win));
    if (I.today) lines.push('<span class="k">' + I.today + '</span>');
    return lines.join('<br>');
  }

  // ---------- the zone map (zone-map-3, meaning/12): the server's zones, today's status, the passport ----------
  const zonesOf = (F, ev) => F && F.zones ? F.zones[ev || st.ev] || null : null;
  const zoneName = z => band(z.price_low, z.price_high) + ' SD × ' + clk(z.time_start) + '–' + clk(z.time_end);
  // the words under a constellation's number on 23.5: it is the share of its densest cell (28.10), named with that cell
  function zoneCellWords(F, ev, z) {
    const c = mxZoneCell(F, ev, z);
    return c ? lbl('FF:R-BEFORE-X', 'zone_share', { band: band(c.k, c.k + 1), window: clk(F.f + 15 * c.b) + '–' + clk(F.f + 15 * c.b + 15) }) : lbl('EST:B-ZONE-' + ev, 'share');
  }
  function zonePass(F, ev, z) {
    if(F._ts)return tsPass(F,ev,'CORE',z);
    // the reset of 27.10: a constellation's number is its strongest cell (operator: the same number as the rectangle)
    if (F._mx) { const c = mxZoneCell(F, ev, z); return c ? mxCellPass(F, ev, c) : { pct: null, phrase: '', horizon: '', N: F.N, yes_count: 0, unknown_count: 0 }; }
    if (F._pb && ev === 'R') return pbZonePass(F, z);
    const Zm = F.zones[ev], E = 'EST:B-ZONE-' + ev;
    return pp(F, { estimand: E, params: { zone_id: z.zone_id }, event_id: ev, region_kind: 'zone_mask', exact_price_bounds: null, time_bounds: null, cell_mask: z.cell_mask.length, zone_id: z.zone_id,
      start_rule: F.from, end_rule: 'до ' + clk(F.end), yes_count: z.n_zone, unknown_count: Zm.unknown_count, no_event_count: Zm.no_event_count, display_scope: 'zone',
      phrase: lbl(E, 'phrase', { name: F.names[ev].toLowerCase(), ev, label: z.label, band: band(z.price_low, z.price_high), window: clk(z.time_start) + '–' + clk(z.time_end) }), horizon: hzOf(F) });
  }
  // today's status of the zones of one event (zone-map-3 §24): today's provisional R or X from the closed M5 after the
  // activation and the reachable set of the final event: HOLDS (it lies in the zone), POSSIBLE (a farther price at a
  // later open can still land in the zone), IMPOSSIBLE; STATUS_UNKNOWN when a whole M5 is missing. At the slice of the
  // request the server's statuses are compared with these.
  // what today's path still allows (audit 2026-10-06, the same rule as zone status): the FINAL R can only be as deep as
  // today's deepest point after the confirmation or deeper, the final X only as far as today's furthest or further; a
  // cell must also not be over by the clock. okK: the price band can still hold today's final event; okCell: and its
  // 15 minutes are not over. Unknown today (a missing M5) → everything stays open
  // DR-LAB-NOW-1.0 F1 (2026-10-06): the band (and the cell) holding today's extreme stays reachable — the final event may
  // stay exactly where it is, at the band's lower edge too and after the end of the block; only another band needs a
  // strictly further new extreme still in time (the server's zone status, lab/zonemap24.py, already did so)
  // DR-LAB-SWPC-1.1 M14: with today's zone status withheld ('today.zones'), today's reachability is not asserted either
  // live: the forming M5 counts as if closed (price only; the slice and every clock condition stay on the closed M5)
  function reachOf(F, ctx, live) {
    const sl = sliceOf(ctx), ex = live ? 5 : 0, rows = todayRows(F, ctx, ex), w = F.w0t, last = F.end - 5, known = !F.held.has('today.zones') && rows.length === Math.max(0, (sl - F.act0) / 5) + (live ? 1 : 0);
    const ext = { R: null, X: null }, cur = { R: null, X: null };
    if (known && rows.length) {
      let jR = 0, jX = 0;
      for (let i = 1; i < rows.length; i++) { if (rows[i].lo < rows[jR].lo) jR = i; if (rows[i].hi > rows[jX].hi) jX = i; }
      ext.R = 10 * rows[jR].lo; ext.X = 10 * rows[jX].hi;
      cur.R = { k: fdiv(ext.R, w), b: Math.floor((rows[jR].T - 5 - F.f) / 15) }; cur.X = { k: fdiv(ext.X, w), b: Math.floor((rows[jX].T - 5 - F.f) / 15) };
    }
    // the plain rule reads its own copy: the R-before-X branch below replaces cur.R / ext.R for its own rule
    const cur0 = { ...cur }, ext0 = { ...ext };
    const okK = (ev, k) => F._pb && ev === 'R' ? sl <= last : !known || (cur0[ev] && k === cur0[ev].k) || (sl <= last && (ext0[ev] == null || (ev === 'R' ? k * w < ext0[ev] : (k + 1) * w > ext0[ev])));
    const okCell = (ev, k, b) => F._pb && ev === 'R' ? F.f + 15 * b + 10 >= sl && F.f + 15 * b <= last : !known || (cur0[ev] && k === cur0[ev].k && b === cur0[ev].b) || (okK(ev, k) && F.f + 15 * b + 10 >= sl && F.f + 15 * b <= last);
    // okK0 / okCell0: the plain rule (today's deepest point so far and deeper) — the column's colour (operator 16.12)
    if (!F.rbx) return { sl, known, ext, cur, okK, okCell, okK0: okK, okCell0: okCell };
    // R before the extreme: the candidate's cell, a low after the running high while an M5 is left for a new high, or a
    // strictly lower later low that leaves one more M5 for it (lab/contract.py::_reach_k, ref_reach_before_x)
    const pre = known ? preToday(F, rows) : null, past = new Set(pre ? pre.past.map(c => c.k + '|' + c.b) : []), pastK = new Set(pre ? pre.past.map(c => c.k) : []);
    cur.R = pre && pre.q; ext.R = pre && pre.v10;
    const deeper = k => ext.R == null || k * w < ext.R;
    const okKR = (ev, k) => ev !== 'R' ? okK(ev, k) : !known || (cur.R && k === cur.R.k) || (sl <= last && pastK.has(k)) || (sl <= last - 5 && deeper(k));
    const okCellR = (ev, k, b) => ev !== 'R' ? okCell(ev, k, b) : !known || (cur.R && k === cur.R.k && b === cur.R.b) || (sl <= last && past.has(k + '|' + b)) ||
      (deeper(k) && Math.max(sl, F.f + 15 * b) <= Math.min(F.f + 15 * b + 10, last - 5));
    return { sl, known, ext, cur, okK: okKR, okCell: okCellR, okK0: okK, okCell0: okCell, preQ: pre && pre.q };
  }
  // today's R before the extreme from the closed M5 after the activation (lab/zonemap24.py::pre_today): q = the cell of the
  // deepest point before the first M5 of the running high (null when that high is on the first M5); past = the cell of
  // the lowest M5 from the running high on that undercuts it (16.12: only it can become R); v10 = 10 x the lowest of them (null: no M5)
  function preToday(F, rows) {
    if (!rows.length) return { q: null, past: [], v10: null };
    let jh = 0, cand = null;
    for (let i = 1; i < rows.length; i++) if (rows[i].hi > rows[jh].hi) jh = i;
    for (let i = 0; i < jh; i++) if (!cand || rows[i].lo < cand.lo) cand = rows[i];
    const cell = r => ({ k: fdiv(10 * r.lo, F.w0t), b: Math.floor((r.T - 5 - F.f) / 15), T: r.T }), past = [];
    let low = cand ? cand.lo : null;
    // operator 16.12 (NQ, window late: «зелёные светятся на откате 9,1 % выше, чем сейчас цена — это же невозможно»): R before X is the lowest low of ALL the M5 before the new high, so only the lowest of the successive
    // lower lows after the running high (the last) can still become R (lab/contract.py::ref_today_before_x, the same)
    for (let i = jh; i < rows.length; i++) if (low == null || rows[i].lo < low) { past.length = 0; past.push(cell(rows[i])); low = rows[i].lo; }
    return { q: cand && cell(cand), past, v10: 10 * low };
  }
  // DR-LAB-NOW-1.0 F2 (2026-10-06): two independent axes, never one state.
  //   reachability = the zone status (HOLDS / POSSIBLE / IMPOSSIBLE / STATUS_UNKNOWN): can today's final event still lie
  //     there — a fact of today's path (zone-map-3 §24);
  //   history clock = FUTURE_PRESENT (some of the zone's family events close after the slice) / FUTURE_EMPTY (none, but
  //     the zone's time window is still open) / PAST_ONLY (none, and its window is over) — a property of the history.
  // The drawn look: the status, except a POSSIBLE zone whose history is all behind the clock is drawn QUIET (green-tinted,
  // dimmer) — it is still possible today and never called impossible. Supersedes entry 18's «POSSIBLE without sessions
  // ahead drawn as IMPOSSIBLE» (the audit of 06.10 #2: empirical occupancy is not reachability).
  function zoneClock(F, ctx, ev) {
    if(F._ts)return (F._ts.today?.[ev]||[]).map(v=>v.history_clock);
    if (F._pb && ev === 'R') return F.zones.R.zones.map((z,i) => (PB.model?.F.ev.R.pts || F.ev.R.pts).some(q => z.cell_mask.some(([k,b]) => k === q.k && b === q.b) && q.t + 5 > sliceOf(ctx)) ? 'FUTURE_PRESENT' : sliceOf(ctx) < z.time_end ? 'FUTURE_EMPTY' : 'PAST_ONLY');
    const Zm = F.zones[ev];
    if (!Zm) return [];
    if (F.held.has('today.zones')) return Zm.zones.map(() => null);
    const sl = sliceOf(ctx), last = F.end - 5, ahead = Zm.zones.map(() => 0);
    for (const q of F.ev[ev].pts) { const i = F.zcell[ev].get(q.k + '|' + q.b); if (i != null && q.t + 5 > sl) ahead[i]++; }
    const out = Zm.zones.map((z, i) => ahead[i] ? 'FUTURE_PRESENT' : z.cell_mask.some(([, b]) => F.f + 15 * b + 10 >= sl && F.f + 15 * b <= last) ? 'FUTURE_EMPTY' : 'PAST_ONLY');
    const srv = F.r.today && F.r.today.zones && F.r.today.zones[ev];
    if (srv && srv.clock && F._mxKey !== 'cells' && F.r.today.slice === sl && JSON.stringify(srv.clock) !== JSON.stringify(out) && !F.mismatch.includes('zone clock ' + ev)) {
      F.miss('zone clock ' + ev, 'today.zones');
      console.error('design 24: the page and the server disagree on the zone history clock', ev, srv.clock, out);
      kViolate('the page and the server disagree on the history clock of the zones ' + ev, null, F.r._ctx);
      return Zm.zones.map(() => null);
    }
    return out;
  }
  function zstOf(F, ctx, z, s) {
    if (!REVIEW || s === 'WITHHELD') return zst(s);
    const v = visitState(F, ctx, null, null, z);
    if (v.state === 'WITHHELD') return zst('WITHHELD');
    const paint = zonePaint(F, ctx, z.event_id, z, s);
    const words = v.state === 'PENDING' && ['FUTURE', 'OPEN'].includes(paint.state) ? lbl('FF:TODAY-VISIT', paint.state) : visitWords(v);
    // 2026-10-26: the row keeps both of today's facts, the status of the final extreme (possible / holds / impossible)
    // and the visit of the zone's own cells in its window; they are different questions (meaning/14, spec 16 §2)
    return zst(s) + ' · <span class="p24-visit" data-visit="' + v.state + '" style="color:' + (v.state === 'VISITED' ? cfg.visitC : v.state === 'MISSED' ? cfg.visitMissC : '#C0CBDC') + '">' + words + '</span>';
  }
  // Three different questions stay distinct: immutable R/X mass; its historical clock; today's actual visit.
  // A zone uses its exact cells and window. A column band has no zone-window: its horizon is (activation, block end].
  // YES survives gaps; absence is asserted only with every relevant closed M5. A forming/replay-future bar is excluded.
  function visitState(F, ctx, k0, k1, z, force) {
    if (!ctx || (!REVIEW && !force)) return { state: 'UNKNOWN', t: null };
    if (F.held.has('today.zones')) return { state: 'WITHHELD', t: null };
    if (z && z.event_id && F.zones && F.zones[z.event_id]) {
      const i = F.zones[z.event_id].zones.findIndex(q => q.zone_id === z.zone_id);
      if (i >= 0 && zoneHeld(F, z.event_id, i)) return { state: 'WITHHELD', t: null };
    }
    const cut = Math.min(sliceOf(ctx), F.end), end = z ? Math.min(F.end, z.time_end) : F.end;
    if (end <= F.act0) return { state: 'NO_PERIOD', t: null };
    const rows = todayRows(F, ctx).filter(r => r.T <= F.end), byT = new Map(rows.map(r => [r.T, r])), w = F.w0t;
    const cells = new Map();
    if (z) for (const [k, b] of z.cell_mask) { if (!cells.has(b)) cells.set(b, []); cells.get(b).push(k); }
    const relevant = T => !z || cells.has(Math.floor((T - 5 - F.f) / 15));
    const touches = r => z ? (cells.get(Math.floor((r.T - 5 - F.f) / 15)) || []).some(k => 10 * r.lo < (k + 1) * w && 10 * r.hi >= k * w)
      : 10 * r.lo < k1 * w && 10 * r.hi >= k0 * w;
    const hit = rows.find(r => relevant(r.T) && touches(r));
    if (hit) return { state: 'VISITED', t: hit.T };
    for (let T = F.act0 + 5; T <= cut; T += 5) if (relevant(T) && !byT.has(T)) return { state: 'UNKNOWN', t: null };
    return { state: cut >= end ? 'MISSED' : 'PENDING', t: null };
  }
  const visitWords = v => lbl('FF:TODAY-VISIT', v.state, { time: v.t == null ? '' : clk(v.t) });
  const visitSettled = v => v.state === 'VISITED' || v.state === 'MISSED';
  function targetMarker(F, ctx, ev, target) {
    const visit = visitState(F, ctx, null, null, target), paint = markerPaint(ev, visit);
    const cells = target.cell_mask.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const out = { binding: COLOR235.marker.binding, visit, paint, time: null, u: null,
      targetKey: JSON.stringify([A.inst, ctx.D.iso || ctx.D.date || ctx.D.dm, ctx.s && ctx.s.k, F.view,
        F.r && F.r.family_id, F.r && F.r.snapshot_id, F.act0, F.end, F.f, F.w0t, F.e0t, F.d0, ev, cells]) };
    if (visit.state === 'VISITED') {
      const row = todayRows(F, ctx).find(r => r.T === visit.t), b = Math.floor((visit.t - 5 - F.f) / 15);
      const cell = row && cells.find(([k, bb]) => bb === b && 10 * row.lo < (k + 1) * F.w0t && 10 * row.hi >= k * F.w0t);
      if (cell) {
        const k = cell[0], low = Math.max(row.lo, k * F.w0t / 10), high = Math.min(row.hi, (k + 1) * F.w0t / 10);
        out.time = visit.t - 2.5; out.u = (low + high) / (2 * F.w0t);
      }
    } else if (visit.state === 'MISSED' && cells.length) {
      const visible = F.u2p && V.Y && V.plot ? cells.filter(([k, b]) => {
        const x = V.X(F.f + 15 * b + 7.5), y = V.Y(F.u2p((k + 0.5) / 10));
        return x >= 8 && x <= V.plot.w - 8 && y >= 48 && y <= V.plot.h - 8;
      }) : [];
      const use = visible.length ? visible : cells, [k, b] = use[Math.floor(use.length / 2)];
      out.time = F.f + 15 * b + 7.5; out.u = (k + 0.5) / 10;
    }
    return out;
  }
  // Operator 24.11 (spec/ekran-24/18-cveta-sostoyanij-23-5.md): ONE state of a time × price target (a zone, a window)
  // for its box, its capsule and its price / time tags. Time, price and the observed fact stay three questions; the
  // colour is their combination: VALID green (the window not over, the price still reachable), HOLDS bright green
  // (today's extreme inside), WORKED grey-blue (a closed M5 came into its own cells in its window), MISSED muted red
  // (the window over, every M5 known, no visit), PAST grey (the window over, the fact not established), IMPOSSIBLE dark
  // grey (the window still open, the price already beyond), UNKNOWN (status withheld / incomplete).
  function targetLook(F, ctx, o) {
    const sl = sliceOf(ctx), v = o.z ? visitState(F, ctx, null, null, o.z, true) : { state: 'UNKNOWN', t: null };
    if (o.look === 'WITHHELD' || v.state === 'WITHHELD') return { state: 'UNKNOWN', col: '#A8B5CB', v };
    if (o.look === 'HOLDS') return { state: 'HOLDS', col: mixW(cfg.okC, 0.3), v };
    if (v.state === 'VISITED') return { state: 'WORKED', col: cfg.workedC, v };
    if (o.t1 != null && o.t1 <= sl) return v.state === 'MISSED' ? { state: 'MISSED', col: cfg.missC, v } : { state: 'PAST', col: cfg.projDoneC, v };
    if (expiredLook(o.look)) return { state: 'IMPOSSIBLE', col: SPENT, v };
    if (o.look === 'STATUS_UNKNOWN') return { state: 'UNKNOWN', col: '#A8B5CB', v };
    return { state: 'VALID', col: cfg.okC, v };
  }
  function zonePaint(F, ctx, ev, z, status) {
    const v = { ...visitState(F, ctx, null, null, z), start: z.time_start };
    const i = F.zones[ev].zones.indexOf(z), clock = zoneClock(F, ctx, ev)[i];
    return visitPaint(ev, v, clock && clock !== 'FUTURE_PRESENT' ? 0 : 1, status !== 'IMPOSSIBLE', sliceOf(ctx));
  }
  function visitNote(F, ctx, k0, k1, z, selected) {
    if (!REVIEW) return '';
    const v = selected || visitState(F, ctx, k0, k1, z), col = v.state === 'VISITED' ? cfg.visitC : v.state === 'MISSED' ? cfg.visitMissC : C.text2;
    if (v.state === 'UNMARKED' || v.state === 'WITHHELD') return '';
    return '<div class="p24-visit-note" data-visit="' + v.state + '" style="border-color:' + col + '"><b style="color:' + col + '">' + visitWords(v) + '</b><span>' + lbl('FF:TODAY-VISIT', v.peakWindow ? 'peak_scope' : z ? 'zone_scope' : 'band_scope', v.peakWindow ? { window: v.peakWindow } : null) + '</span></div>';
  }
  function zoneLook(F, ctx, ev) {
    if (F._pb && ev === 'R') return F.zones.R.zones.map((z,i) => sliceOf(ctx) >= z.time_end ? 'PAST' : zoneClock(F,ctx,ev)[i] === 'FUTURE_PRESENT' ? 'POSSIBLE' : 'QUIET');
    const S = zoneStatus(F, ctx, ev), K = zoneClock(F, ctx, ev);
    return S.map((st_, i) => st_ === 'POSSIBLE' && K[i] !== 'FUTURE_PRESENT' ? 'QUIET' : st_);
  }
  // DR-LAB-SWPC-1.1 M14: today's status withheld (by the server's gate, or found here: the page's status at the slice of the
  // request differs from the server's) is not asserted — no status word («—»), no state look, today's reachability open;
  // the zones' shares, their n / N and their drawing as history stay
  function zoneStatus(F, ctx, ev) {
    if(F._ts)return (F._ts.today?.[ev]||[]).map(v=>v.status);
    if (F._pb && ev === 'R') return F.zones.R.zones.map(() => 'POSSIBLE');
    const Zm = F.zones[ev];
    if (!Zm) return [];
    if (F.held.has('today.zones')) return Zm.zones.map(() => 'WITHHELD');
    const sl = sliceOf(ctx), rows = todayRows(F, ctx), w = F.w0t, last = F.end - 5;
    let out;
    if (rows.length !== Math.max(0, (sl - F.act0) / 5)) out = Zm.zones.map(() => 'STATUS_UNKNOWN');
    else if (F.rbx && ev === 'R') {
      // R before the extreme (lab/zonemap24.py::status_pre)
      const pre = preToday(F, rows), past = new Set(pre.past.map(c => c.k + '|' + c.b));
      out = Zm.zones.map(z => {
        if (pre.q && z.cell_mask.some(([k, b]) => k === pre.q.k && b === pre.q.b)) return 'HOLDS';
        if (sl > last) return 'IMPOSSIBLE';
        if (z.cell_mask.some(([k, b]) => past.has(k + '|' + b))) return 'POSSIBLE';
        return z.cell_mask.some(([k, b]) => (pre.v10 == null || k * w < pre.v10) && Math.max(sl, F.f + 15 * b) <= Math.min(F.f + 15 * b + 10, last - 5)) ? 'POSSIBLE' : 'IMPOSSIBLE';
      });
    }
    else {
      let q = null, v10 = null;
      if (rows.length) {
        let j = 0;
        for (let i = 1; i < rows.length; i++) if (ev === 'R' ? rows[i].lo < rows[j].lo : rows[i].hi > rows[j].hi) j = i;
        const v = ev === 'R' ? rows[j].lo : rows[j].hi;
        q = fdiv(10 * v, w) + '|' + Math.floor((rows[j].T - 5 - F.f) / 15); v10 = 10 * v;
      }
      out = Zm.zones.map(z => {
        if (q && z.cell_mask.some(([k, b]) => k + '|' + b === q)) return 'HOLDS';
        if (sl > last) return 'IMPOSSIBLE';
        for (const [k, b] of z.cell_mask) {
          if (q && !(ev === 'R' ? k * w < v10 : (k + 1) * w > v10)) continue;
          if (F.f + 15 * b + 10 >= sl && F.f + 15 * b <= last) return 'POSSIBLE';
        }
        return 'IMPOSSIBLE';
      });
    }
    const srv = F.r.today && F.r.today.zones && F.r.today.zones[ev];
    // the layer «Клетки» reads no zone (matrix235.js): the server's statuses of zones the page does not show are not compared
    if (srv && F._mxKey !== 'cells' && F.r.today.slice === sl && JSON.stringify(srv.status) !== JSON.stringify(out) && !F.mismatch.includes('zone status ' + ev)) {
      F.miss('zone status ' + ev, 'today.zones');
      console.error('design 24: the page and the server disagree on the zone status', ev, srv.status, out);
      kViolate('the page and the server disagree on today\'s status of the zones ' + ev, null, F.r._ctx);
      return Zm.zones.map(() => 'WITHHELD');
    }
    return out;
  }
  // the zone's time window against the slice, in words (the inspector, not the chart)
  function winLine(F, ctx, ev, look, w0, w1, clock) {
    if (!ctx) return '';
    const sl = sliceOf(ctx), spent = stateCol(cfg[ev], 'spent'), w = clk(w0) + '–' + clk(w1), Z = (k, v) => lbl('FF:TODAY-Z', k, Object.assign({ window: w }, v));
    // F3: the history clock of a zone still possible today (its own line; never «невозможна»)
    const empty = look === 'POSSIBLE' && clock && clock !== 'FUTURE_PRESENT' ? '<div class="il" style="color:' + mixHex(cfg[ev], cfg.doneC, 0.5) + '">' + lbl('FF:HISTORY-CLOCK', 'empty') + '</div>' : '';
    if (look === 'POSSIBLE' && sl >= w0 && sl < w1) return '<div class="il" style="color:' + cfg[ev] + '">' + Z('win_open', { left: w1 - sl }) + '</div>' + empty;
    if (look === 'POSSIBLE' && sl < w0) return '<div class="il" style="color:' + cfg[ev] + '">' + Z('win_ahead') + '</div>' + empty;
    if (look === 'POSSIBLE') return '<div class="il" style="color:' + cfg[ev] + '">' + Z('win') + '</div>' + empty;
    if (look === 'HOLDS') return '<div class="il" style="color:' + cfg[ev] + '">' + Z('win_holds', { passed: sl >= w1 ? lbl('FF:TODAY-Z', 'passed') : '', ev }) + '</div>';
    if (sl >= w1) return '<div class="il" style="color:' + spent + '">' + Z('win_over') + '</div>';
    if (look === 'IMPOSSIBLE') return '<div class="il" style="color:' + spent + '">' + Z('win_dead') + '</div>';
    if (sl < w0) return '<div class="il" style="color:' + cfg[ev] + '">' + Z('win_ahead') + '</div>';
    return '<div class="il" style="color:' + cfg[ev] + '">' + Z('win_open', { left: w1 - sl }) + '</div>';
  }
  function zoneTip(F, ctx, h) {
    if (pullbackMode() && h.ev === 'X') return pbJointXTip(ctx, h);
    const Zm = F.zones[h.ev], z = Zm && Zm.zones[h.i];
    if (!z) return '';
    // the zone: its share of the family, its status today, its peak 15 minutes, and in its time window which of R and X
    // more of the family set there (both are shares of the same N)
    const s = zoneStatus(F, ctx, h.ev)[h.i], bs = z.cell_mask.map(q => q[1]), b0 = Math.min(...bs), b1 = Math.max(...bs) + 1, p = zonePass(F, h.ev, z);
    let nX = 0, nR = 0;
    for (let b = b0; b < b1; b++) { nX += F.ev.X.T.get(b) || 0; nR += F.ev.R.T.get(b) || 0; }
    const tw = [F.f + 15 * b0, F.f + 15 * b1], pX = evPass(F, 'X', 'time_band', null, tw, nX), pR = evPass(F, 'R', 'time_band', null, tw, nR);
    const q0 = F.u2p(z.price_low / 10), q1 = F.u2p(z.price_high / 10);
    const lkz = ctx ? peakAhead(F, ctx, F.ev[h.ev].pts.filter(q => F.zcell[h.ev].get(q.k + '|' + q.b) === h.i), h.ev) : null;
    const pk = lkz && !lkz.past && s !== 'IMPOSSIBLE' ? peakPass(F, h.ev, { zone_id: z.zone_id }, lkz.b, false, sliceOf(ctx), lkz.n) : null;
    return '<div class="ih"><span style="color:' + cfg[h.ev] + '">' + z.label + '</span> · ' + F.names[h.ev].toLowerCase() + ' · ' + clk(z.time_start) + '–' + clk(z.time_end) + '<span class="zs zs-' + s + '">' + zstOf(F, ctx, z, s) + '</span></div>' +
      '<div class="is">' + band(z.price_low, z.price_high) + ' SD · ' + px(Math.min(q0, q1)) + '–' + px(Math.max(q0, q1)) + '</div>' +
      (F._tp || F._tpg ? tpZoneHead(F, h.ev, z, p) :                                // TP-2.0: the family share of R's place, the reach of X's
      '<div class="ibig" style="color:#F0F5FF">' + ppTxt(p) + '<span>' + (F._mx ? zoneCellWords(F, h.ev, z) : lbl('EST:B-ZONE-' + h.ev, 'share')) + '</span></div>') +
      (REVIEW ? '<div class="p24-visit-note"><span>' + (F.rbx ? lbl('FF:R-BEFORE-X', 'zone_final_' + h.ev, { status: zst(s) }) : lbl('FF:TODAY-VISIT', 'final', { ev: h.ev, status: zst(s) })) + '</span></div>' : '') +
      winLine(F, ctx, h.ev, s, F.f + 15 * b0, F.f + 15 * b1, ctx ? zoneClock(F, ctx, h.ev)[h.i] : null) +
      (pk ? '<div class="il" style="color:' + cfg[h.ev] + '">' + lbl(pk.estimand, 'zone_ahead', { window: clk(F.f + 15 * lkz.b) + '–' + clk(F.f + 15 * lkz.b + 15), pct: ppTxt(pk) }) + '</div>' : '') +
      '<div class="iq">' + (F.rbx ? lbl('FF:R-BEFORE-X', 'q_zone', { window: clk(tw[0]) + '–' + clk(tw[1]) }) : lbl('EST:B-RX-WINDOW-' + h.ev, 'zone_question', { window: clk(tw[0]) + '–' + clk(tw[1]) })) + '</div>' + twoBars(F, pX, pR, h.ev, { k0: null, k1: null, b0, b1 }) +
      ifoot(F, lbl('FF:SHARE-STEP', 'foot_zone'));
  }
  // Two independent event-time shares on the same denominator N. They may overlap in the same session, so they are
  // compared only as two measurements (B-RX-DIFF); they are never presented as competing parts of one 100 %.
  function twoBars(F, pX, pR, first, rg) {
    const cX = pX.yes_count, cR = pR.yes_count, mx = Math.max(cX, cR, 1), D = 'EST:B-RX-DIFF';
    // a withheld share (SWPC-1.1 M14) keeps its row with «—» and no bar
    const row = (ev, p) => '<div class="ib"><i style="color:' + cfg[ev] + '">' + lbl(p.estimand, 'two_row', { ev, name: F.names[ev].toLowerCase() }) + '</i><span><em style="width:' + (p.pct == null ? 0 : 100 * p.yes_count / mx).toFixed(1) + '%;background:' + cfg[ev] + '"></em></span><b>' + ppTxt(p) + '</b></div>';
    const rows = first === 'R' ? row('R', pR) + row('X', pX) : row('X', pX) + row('R', pR);
    if (F.rbx) return rows;                      // 23.5, 29.10: R and X are two different events — no «чаще на N п.п.»
    const d = pp(F, { estimand: D, params: rg, event_id: 'X_minus_R', region_kind: 'difference', start_rule: F.from, end_rule: 'до ' + clk(F.end), yes_count: cX - cR, display_scope: 'inspector' });
    if (pX.pct == null || pR.pct == null || d.pct == null) return rows;       // no comparison drawn from a withheld share
    const gap = num(Math.abs(d.pct), 1);
    if (cX > cR * 1.15) return rows + '<div class="im" style="color:' + cfg.X + '">' + lbl(D, 'more_X', { gap }) + ' <span class="k">' + lbl(D, 'k_parts') + '</span></div>';
    if (cR > cX * 1.15) return rows + '<div class="im" style="color:' + cfg.R + '">' + lbl(D, 'more_R', { gap }) + ' <span class="k">' + lbl(D, 'k_parts') + '</span></div>';
    return rows + '<div class="im">' + lbl(D, 'close') + ' <span class="k">' + lbl(D, 'k_sum') + '</span></div>';
  }
  const ifoot = (F, more) => '<div class="if">' + lbl('FF:SHARE-STEP', 'foot', { from: F.from, end: clk(F.end), step: pct(100 / F.N) }) + (more || '') + '</div>';

  // ---------- toolbar and the day picker ----------
  function toolbar(ctx) {
    const F = ctx.F;
    dom('sess').innerHTML = ORDER.map(k => '<button data-s="' + k + '" class="' + (k === st.session ? 'on' : '') + '">' + k + '</button>').join('');
    dom('inst').innerHTML = ['NQ', 'ES', 'YM'].map(k => '<button data-i="' + k + '" class="' + (k === A.inst ? 'on' : '') + '">' + k + '</button>').join('');
    for (const b of dom('mode').querySelectorAll('button')) b.classList.toggle('on', b.dataset.m === st.mode);
    const vw = F ? VW(F) : ctx.s.failed ? 'BRK' : 'CONF', nm = F ? F.names : { R: lbl('FF:PASSPORT-VIEW', 'name_R', null, vw), X: lbl('FF:PASSPORT-VIEW', 'name_X', null, vw) };
    // A freehand area belongs to the event currently in focus. Make that semantic choice explicit before the drag.
    const an = dom('antb');                                         // «Слой от Anthropic» (ant235.js): with TP and the candidate registry
    if (an) { an.hidden = !antAvail(); an.classList.toggle('on', antOn()); an.setAttribute('aria-pressed', antOn() ? 'true' : 'false'); }
    clToolbar();                                                    // «Кластеры DR» (clusters235.js, operator 09.12)
    const ancb = dom('ancb');                                       // «От этой свечи» (anc235.js, operator 25.11)
    if (ancb) { const on = anqOn() || ancOn(); ancb.classList.toggle('on', on); ancb.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    const ab = dom('areab');
    if (ab) { ab.textContent = '▭ Область · ' + st.ev; ab.title = 'Выбрать область ' + st.ev + ' мышью: цена или цена × время; R/X меняется вместе с текущим фокусом'; }
    // R and X are on the chart together (operator 2026-10-01): the toolbar names them, there is no switch
    dom('ev').innerHTML = ['R', 'X'].map(e => '<span class="evc' + (st.mode === 'path' ? ' off' : '') + '" title="' + (F ? esc(F.what[e]) : '') + '"><i style="background:' + cfg[e] + '"></i>' + e + '<span> ' + nm[e].toLowerCase() + '</span></span>').join('');
    dom('areab').classList.toggle('on', st.tool);
    continuationToolbar(ctx);
    pbToolbar(F);
    const x = A.day;
    if (A.src === 'live') {
      const et = x && x.fetched_at ? new Date(x.fetched_at).toLocaleTimeString('ru-RU', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
      // operator 02.12: the contract name and the fetch time duplicated the instrument and the clock, «Авто» only could
      // freeze the screen — gone; the bar speaks only when something is wrong (TradingView silent, data late)
      void et;
      dom('apibar').innerHTML = A.error ? '<span class="feed"><b class="err">' + esc(A.error) + '</b></span>' : x && x.status !== 'ok' ? '<span class="feed">' + esc(x.message || 'загружаю…') + '</span>' : '';
    } else dom('apibar').innerHTML = A.error ? '<b class="err">' + esc(A.error) + '</b>' : x && x.status !== 'ok' ? '<span class="feed">' + esc(x.message || '') + '</span>' : '';
    const hd = A.src === 'hist' && A.date ? A.date.split('-').reverse().join('.') : '';
    dom('dayb').textContent = A.src === 'hist' ? 'История · ' + hd : 'История';
    dom('dayb').classList.toggle('hs', A.src === 'hist');
    dom('date').textContent = ctx.D.date;
    const cmp = dom('cmp22');
    cmp.style.display = A.src === 'live' ? '' : 'none';
    cmp.href = compare24Href(ctx);
    dom('clock').innerHTML = A.src === 'hist'
      ? '<div style="display:flex;gap:6px"><button type="button" id="modeb" class="pill hs" title="Режим: сегодня LIVE, история, случайный день"><span class="dot"></span>' + (st.rp != null ? 'История ' + st.session + ' · ' + clk(ctx.obs) : 'История · день закрыт') + ' ▾</button>' + (st.rp != null ? '<button id="back">К концу дня</button>' : '') + '</div>'
      : ctx.live ? '<button type="button" id="modeb" class="pill" title="Режим: сегодня LIVE, история, случайный день"><span class="dot"></span><span id="live">LIVE ' + clk(NOW) + ' ET</span> ▾</button>'
        : '<div style="display:flex;gap:6px"><button type="button" id="modeb" class="pill rp" title="Режим: сегодня LIVE, история, случайный день"><span class="dot"></span>Повтор ' + ctx.s.k + ' · ' + clk(ctx.obs) + ' ▾</button><button id="back">К текущему</button></div>';
    dom('menu').innerHTML = LAYERS.map(([k, n, col]) => '<label><input type="checkbox" data-l="' + k + '"' + (st.L[k] ? ' checked' : '') + '><span class="sw" style="background:' + col + '"></span>' + n + '</label>').join('');
    // DR-LAB-SWPC-1.1 §8.4 (W01, A1): the cut is never hidden — when the clock's pill would leave the window (a break
    // day's longer event names at 1600 px) the event names of the toolbar fold, as they already do below 1500 px
    // measured only when what decides it changes (the window, the clock, the event names), so a full render forces no layout
    const tbar = dom('tb'), pillEl = dom('clock').querySelector('.pill'), fit = [window.innerWidth, dom('clock').textContent, dom('ev').textContent, dom('dayb').textContent,TRIAL.continuations,st.mode].join('|');
    if (fit !== P24.fit) {
      P24.fit = fit; tbar.classList.remove('tight');
      if (pillEl && pillEl.getBoundingClientRect().right > window.innerWidth) tbar.classList.add('tight');
    }
    // DR-LAB-SWPC-1.1 §7.2 (NEW_SWPC): with the summary hidden, its own button carries the scene's contract state — a
    // steady «!» and an outline while a number of this scene is withheld or refused, its name and tooltip giving the reason
    // in the panel's own words and where it stands; with no violation the name only says why the panel would show no
    // numbers (W09, W13). Nothing opens, scrolls, sounds or blinks by itself, and no layer setting hides it
    const tg = dom('panel21toggle'), closed = root.classList.contains('panel21closed'), kv = closed ? integrity(ctx) : [];
    const why = !closed ? '' : kv.length ? kv[kv.length - 1] + (kv.length > 1 ? ' · ещё ' + (kv.length - 1) : '') + ' · откройте «Сводку»: причина вверху' : !ctx.F || !ctx.F.N ? statusMsg(ctx) : '';
    tg.classList.toggle('sc-alert', kv.length > 0);
    tg.title = why ? 'Сводка · ' + why : '';
    tg.setAttribute('aria-label', why ? 'Сводка · ' + why : 'Сводка');
  }
  function dayPicker() {
    const d = A.date || '2025-12-17';
    const onLive = A.src === 'live' && st.rp == null;
    const now_ = A.src === 'hist' ? 'История · ' + d.split('-').reverse().join('.') + (st.rp != null ? ' · ' + st.session + ' ' + clk(st.rp) : '') : st.rp != null ? 'Повтор сегодня · ' + st.session + ' ' + clk(st.rp) : 'Сегодня · LIVE';
    dom('dayp').innerHTML = '<div class="k">Сейчас: ' + esc(now_) + '</div>' +
      '<div class="dr"><button id="dlive" class="big"' + (onLive ? ' disabled' : '') + '>● Сегодня · LIVE</button></div>' +
      '<div class="dr"><button id="drand" class="big">Случайный день</button></div>' +
      '<div class="k">История · любой день</div>' +
      '<div class="dr"><button id="dprev" title="Предыдущий торговый день">‹</button><input type="date" id="dinput" min="2006-01-03" max="2025-12-31" value="' + d + '" title="Любой день 2006–2025: его семьи берутся только из сессий раньше него"><button id="dnext" title="Следующий торговый день">›</button></div>';
  }
  // the trading dates of the base on which the chosen session has an established confirmation (a family to show)
  async function ensureDates() {
    if (!A.dates || A.dates.inst !== A.inst) {
      try { const r = await (await fetch('/api/d24/dates?instrument=' + A.inst)).json(); if (r.status === 'ok') A.dates = { inst: A.inst, list: r.dates }; } catch (e) { /* the picker still works by date */ }
    }
    const L = st.session[0];
    return A.dates ? A.dates.list.filter(x => x[1].includes(L)).map(x => x[0]) : [];
  }
  // a history day for the chosen session when the live day has no family (the live moment never blocks the review)
  async function histFallback() { const list = await ensureDates(); if (list.length) openHist(list[list.length - 1]); }
  function openHist(date) {
    if (!date) return;
    A.src = 'hist'; A.date = date; A.day = null; A.D = null; A.jump = true; A.fams.clear();
    st.pin = null; st.hover = null; st.area = null; st.col = null; st.view = 'auto';
    try { history.replaceState(null, '', '#date=' + date + '&inst=' + A.inst + '&session=' + st.session + winHash()); } catch (e) { /* optional */ }
    loadDay(false);
    if (!dom('dayp').hidden) dayPicker();
  }
  function openLive() {
    A.src = 'live'; A.date = null; A.day = null; A.D = null; A.fams.clear();
    st.rp = null; st.pin = null; st.hover = null; st.area = null; st.col = null; st.view = 'auto'; st.userSession = false;
    try { history.replaceState(null, '', location.pathname + (WIN ? '#inst=' + A.inst + winHash() : '')); } catch (e) { /* optional */ }
    loadDay(false);
    if (!dom('dayp').hidden) dayPicker();
  }

  // One publication scene; accepted SC11 remains the registry of BASE/NOW. Review profiles have their own edition.
  const ICFG = window.DR_INTEGRATION || { enabled: false }, REVIEW = ICFG.registry;
  // phase / nowmarks: the operator's decisions of 2026-10-08 (meaning/17 §7) on the page only, over accepted bundles and the
  // candidate labels FF:PHASE-RULE, row_mark / title_mark (integration/candidates/registry/40-claims.yaml); no server call
  // The old broad PB overlay is superseded by the explicitly approved time x SD profile of 23.5.
  // Legacy flags cannot reinstate that overlay; the new profile is the normal bounds view.
  // Operator 2026-10-26: on 23.5 the decisions of 08.10 are on by default (before confirmation, «Сейчас» as a number with
  // marks, the phase rule as two facts); screen 24 keeps them off. «ON_0810» switches them on once over an older saved choice.
  const TRIAL = { pre: !!ICFG.enabled, arrive: false, paths: false, continuations: !!ICFG.enabled, phase: !!ICFG.enabled, nowmarks: !!ICFG.enabled, pullbacks: false };
  // the viewer's own choice of trials is kept in this browser like every other setting (2026-10-19); the address still adds
  const TRIAL_KEY = 'drlab.d235.trials', ON_0810 = 'drlab.d235.trials.on0810';
  if (ICFG.enabled) try {
    const kept = JSON.parse(localStorage.getItem(TRIAL_KEY) || '{}');
    if (localStorage.getItem(ON_0810) == null) { for (const k of ['pre', 'phase', 'nowmarks']) delete kept[k]; localStorage.setItem(TRIAL_KEY, JSON.stringify(kept)); localStorage.setItem(ON_0810, '1'); }
    for (const k in TRIAL) if (k !== 'pullbacks' && typeof kept[k] === 'boolean') TRIAL[k] = kept[k];
    if (kept.pullbacks) {
      if (localStorage.getItem(TRIAL_KEY+'.before-withdrawal') == null) localStorage.setItem(TRIAL_KEY+'.before-withdrawal',JSON.stringify(kept));
      localStorage.setItem(TRIAL_KEY,JSON.stringify({...kept,pullbacks:false}));
    }
  } catch (e) { /* defaults */ }
  if (ICFG.enabled) for (const k of (new URLSearchParams(location.hash.slice(1)).get('trial') || '').split(',')) if (k in TRIAL && k !== 'pullbacks') TRIAL[k] = true;
  {
    const q=new URLSearchParams(location.hash.slice(1)),before=q.toString();
    const active=(q.get('trial')||'').split(',').filter(k=>k&&k!=='pullbacks');
    if(active.length)q.set('trial',active.join(','));else q.delete('trial');
    if(q.get('mode')==='pullbacks')q.delete('mode');
    // The locality scale remains an explicit parameter of the new profile.
    if(q.toString()!==before)history.replaceState(null,'',location.pathname+location.search+(q.toString()?'#'+q:''));
  }
  if (ICFG.enabled) window.addEventListener('hashchange',()=>location.reload());
  const IS = { key: null, packet: null, pending: new Set(), cache: new Map(), error: null, discarded: 0, committed: 0, selection: null, epoch: 0 };
  function sceneRequest() {
    const D = day(), obs = st.rp != null ? st.rp : NOW, s = sess(D, st.session, obs, st.rp == null);
    const cut = Math.floor(obs / 5) * 5, trials = ['pre', 'arrive'].filter(k => TRIAL[k]);
    return { D, s, cut, view: wantView(s), trials,
      key: [IS.epoch,A.inst, A.src, A.src === 'hist' ? A.date : D.iso, st.session, cut, wantView(s), st.scope, trials.join(',')].join('|') };
  }
  const intentContext = ctx => [A.inst, ctx.D.iso, ctx.s.k, st.scope, ctx.F && ctx.F.r.family_id].join('|');
  function scenePacket() { const q = sceneRequest(); return IS.key === q.key ? IS.packet : null; }
  function requestScene() {
    if (!ICFG.enabled || !A.day || A.day.status !== 'ok') return;
    const q = sceneRequest();
    if (IS.key === q.key && IS.error && Date.now() - (IS.errAt || 0) < 5000) return;   // a failed scene is asked again after 5 s (03.12)
    if (IS.key === q.key && IS.packet || IS.pending.has(q.key)) return;
    if (IS.key !== q.key) { IS.error = null; IS.key = q.key; IS.packet = null; }
    IS.pending.add(q.key);
    const query = new URLSearchParams({ instrument: A.inst, session: q.s.k, at: q.cut, view: q.view + RBX, scope: st.scope, trials: q.trials.join(',') });
    if (A.src === 'hist') query.set('date', A.date);
    fetch('/api/integration/scene?' + query, { signal: AbortSignal.timeout(NET_MS) }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(r => {
      if (q.key !== sceneRequest().key) { IS.discarded++; return; }
      if (r.status !== 'OK' || !r.context || r.context.instrument !== A.inst || r.context.date !== q.D.iso || r.context.session !== q.s.k || r.context.cut !== q.cut || r.context.scope !== st.scope) throw new Error(r.message || 'Ответ другого состояния');
      if (r.context.registry_hash !== SC11.registry_hash) throw new Error('Реестр сцены отличается от страницы');
      const prefix = q.D.bars.filter(b => b.t + 5 <= q.cut).map(b => [b.t, b.o, b.h, b.l, b.c]);
      const received = r.day.bars.filter(b => b[0] + 5 <= q.cut);
      if (JSON.stringify(prefix) !== JSON.stringify(received)) throw new Error('Свечи сцены отличаются от видимого префикса');
      const fam = r.family, fk = famKey(q.D, q.s, fam.view || q.view);
      if (fam.status === 'ok' && (fam.today.slice !== q.cut || fam.today.c0 !== q.s.conf || fam.today.side !== q.s.side)) throw new Error('Другая активация сцены');
      if(r.now?.cut){const expected=r.now.status==='FROZEN_AT_BREAK'?q.s.failed-5:q.cut;if(r.now.cut.cut!==expected||r.now.cut.family_id!==fam.family_id||r.now.cut.snapshot_id!==fam.snapshot_id)r.now={status:'ERROR',message:'Ответ «Сейчас» относится к другой семье или срезу'};}
      for(const [name,child] of Object.entries(r.candidates)){
        const valid=name==='arrive'?child.status!=='OK'||child.cut?.cut===q.cut&&child.family_id===fam.family_id&&child.snapshot_id===fam.snapshot_id&&child.scope===st.scope:
          child.status!=='ok'||q.s.status==='waiting'&&child.key?.cut===q.cut&&child.key?.scope===st.scope;
        if(!valid)r.candidates[name]={status:'CONTEXT_MISMATCH',message:'Кандидатный ответ относится к другому состоянию'};
      }
      fam._fk = fk; fam._ctx = 'scene|' + r.context.id + '|' + (A.respSeq = (A.respSeq || 0) + 1);
      A.fams.set(fk, fam);
      if (r.now) { r.now._ctx = fam._ctx + '|now'; A.now.set(fk + '|' + q.cut, r.now); }
      for (const k of ['pre', 'arrive']) if (r.candidates[k]) r.candidates[k]._ctx = fam._ctx + '|' + k;
      IS.packet = r; IS.key = q.key; IS.error = null; IS.committed++;
      if (st.pin && st.pin.context && st.pin.context !== intentContext({ D: q.D, s: q.s, F: fam.status === 'ok' ? { r: fam } : null })) { st.pin = null; st.hover = null; }
      if (st.pin && st.pin.k === 'pre' && q.s.status !== 'waiting') { st.pin = null; st.hover = null; }
    }).catch(e => { if (q.key === sceneRequest().key) { IS.packet = null; IS.error = e.name === 'TimeoutError' ? 'Локальный сервер не ответил за 20 с, спрашиваю снова' : e.message; IS.errAt = Date.now(); setTimeout(() => redraw(true), 5000); } })
      .finally(() => { IS.pending.delete(q.key); redraw(true); });
  }
  function candidateOf(name) { if (!ICFG.enabled || !TRIAL[name]) return null; requestScene(); return scenePacket()?.candidates[name] || null; }
  const preOf = ctx => ctx.s.status === 'waiting' ? candidateOf('pre') : null;
  const arriveOf = ctx => ctx.F && ctx.s.conf ? candidateOf('arrive') : null;
  function reviewFault(r) {
    if (!REVIEW || !r || !r.contract) return 'Нет проверенного ответа';
    if (r.review?.decision !== 'CANDIDATE' || r.contract.edition !== REVIEW.edition || r.contract.registry_hash !== REVIEW.registry_hash) return 'Другая редакция испытания';
    if (r.contract.status !== 'CONFORMANT') return 'Число не опубликовано: ' + r.contract.status;
    return null;
  }
  function preBundle(r, est, side) {
    if (reviewFault(r)) return null;
    const f = REVIEW.forms[est], b = r.contract.bundles.find(x => x.estimand === est && (side == null || parOf(x).side === side));
    if (!b || !f || b.claim_form !== f.id || b.claim.claim_class !== f.claim_class || !b.admissible_claims.includes(f.claim_class)) return null;
    if (est === 'EST:P-DIR' && b.estimates[0].denominator !== r.N) return null;
    return b;
  }
  function arriveBundle(r, level, P) {
    if (reviewFault(r) || !P?.counts) return null;
    const f = REVIEW.forms['EST:K-ARRIVE'], b = r.contract.bundles.find(x => x.estimand === 'EST:K-ARRIVE' && parOf(x).level === level);
    if (!b || b.claim_form !== f.id || b.claim.claim_class !== f.claim_class || !b.admissible_claims.includes(f.claim_class)) return null;
    const k = P.counts, pt = b.estimates.find(x => x.value_kind === 'POINT'), bd = b.estimates.find(x => x.value_kind === 'BOUNDS');
    const sp = b.supports[0] || {}, cm = (sp.components || [])[0] || {};
    if ((pt ? pt.numerator !== k.yes || pt.denominator !== k.n_known : k.n_known) || !bd || bd.denominator !== k.n_match ||
      sp.n_eligible !== k.N_eligible || sp.n_base !== r.N_parent || cm.yes !== k.yes || cm.no !== k.no || cm.unknown !== k.unknown ||
      b.claim.selected_case_set !== (r.scope === 'all' ? 'CS:K-ARRIVE-ALL-1' : 'CS:K-ARRIVE-1')) return null;
    if(Math.abs(bd.lower-k.yes/k.n_match)>1e-12||Math.abs(bd.upper-(k.yes+k.unknown)/k.n_match)>1e-12||pt&&Math.abs(pt.value-k.yes/k.n_known)>1e-12)return null;
    return b;
  }
  // the standing of a candidate where it is shown (FF:CANDIDATE-STATUS, operator 2026-10-19): a candidate block or a trial
  // form is never read as an accepted function of the screen; panel only, nothing over the chart
  function candTag() { return ' <i class="p24-cand" title="' + esc(lbl('FF:CANDIDATE-STATUS', 'title')) + '">' + lbl('FF:CANDIDATE-STATUS', 'tag') + '</i>'; }
  const arrPlace = (r, level) => r?.places?.find(p => p.level === level) || null;
  const placeName = level => lbl('EST:K-ARRIVE', level === '0' ? 'p0' : level === '-1/2' ? 'p12' : 'p710');
  function arrivalValue(r, P) {
    if (!P || P.state.status !== 'OPEN' || P.publication !== 'PUBLISHED' || !arriveBundle(r, P.level, P)) return '—';
    const k = P.counts; return k.unknown ? pct(100 * k.yes / k.n_match) + '–' + pct(100 * (k.yes + k.unknown) / k.n_match) : pct(100 * k.yes / k.n_match);
  }
  function arrivalFact(level) { return scenePacket()?.target_facts?.[level] || null; }
  function factText(f) { return f?.reached === 'YES' ? (f.time_known ? lbl('FF:K-TARGET', 'RESOLVED', { time: clk(f.bar_close) }) : lbl('FF:K-TARGET','RESOLVED_TIME_UNKNOWN')) : ''; }
  function candidatePanel(ctx) {
    if (!ICFG.enabled) return '';
    return pbEntry() + candidateRows(ctx);
  }
  function candidateRows(ctx) {
    if (TRIAL.pre && ctx.s.status === 'waiting') {
      const r = preOf(ctx), b = r && preBundle(r, 'EST:P-DIR');
      let out = '<div class="p24-pre"><div class="p21-h second"><span class="p24-ht">' + lbl('EST:P-DIR', 'head') + candTag() + '</span>' + scopeSwitch() + '</div>';
      if (!b) return out + '<div class="p21-note">' + esc(IS.error || r?.message || 'Подбираю похожие сессии…') + '</div></div>';
      if (!r.N) return out + '<div class="p21-note">' + lbl('EST:P-DIR','zero') + '</div></div>';
      if (r.few) out += '<div class="p21-note">мало сессий</div>';
      for (const x of b.estimates[0].categories) out += link({ k: 'pre', id: x.category }, prow(lbl('EST:P-DIR', x.category), pct(100 * x.count / r.N)), 'in', null, lbl('EST:P-DIR', 'title', { cut: clk(ctx.obs), n: r.N })).replace('data-l21=','data-bundle="'+b.id+'" data-edition="'+REVIEW.edition+'" data-l21=');
      return out + '</div>';
    }
    if (!TRIAL.arrive || !ctx.F) return '';
    const r = arriveOf(ctx), out = ['<div class="p24-arrblk"><div class="p21-h second" title="' + esc(lbl('EST:K-ARRIVE', 'head_title')) + '"><span class="p24-ht">' + (ctx.s.failed?lbl('FF:K-TARGET','ORIGINAL_PLACES'):lbl('EST:K-ARRIVE', 'head')) + candTag() + '</span></div>'];
    if (!r) return out.join('') + '<div class="p21-note">' + esc(IS.error || 'Сопоставляю историю…') + '</div></div>';
    if (r.status !== 'OK') out.push('<div class="p21-note">' + esc(REVIEW.facts['FF:K-TARGET'].labels[r.status] ? lbl('FF:K-TARGET', r.status, { time: r.time || (ctx.s.failed ? clk(ctx.s.failed) : '') }) : r.message || r.status) + '</div>');
    for (const level of ['0', '-1/2', '-7/10']) {
      const P = arrPlace(r, level), f = arrivalFact(level);
      if (!P && !factText(f)) continue;
      const title = factText(f) || (P?.publication === 'WITHHELD_FEW_SESSIONS' ? 'мало сессий' : P?.publication === 'NO_KNOWN_OUTCOME' ? lbl('FF:K-TARGET', 'none_known') : P?.publication==='PUBLISHED'&&!arriveBundle(r,P.level,P)?lbl('FF:K-TARGET','withheld'):'');
      let row=link({ k: 'arrive', id: level, ev: 'R', context: intentContext(ctx) }, '<span class="t">' + placeName(level) + (title ? '<span class="p21-sub">' + esc(title) + '</span>' : '') + '</span><b>' + (factText(f) ? '✓' : arrivalValue(r, P)) + '</b>', 'in', null, lbl('EST:K-ARRIVE', 'head_title'));
      const bound=P?.publication==='PUBLISHED'&&arriveBundle(r,level,P);
      if(bound)row=row.replace('data-l21=','data-bundle="'+bound.id+'" data-edition="'+REVIEW.edition+'" data-l21=');
      out.push(row);
    }
    return out.join('') + '</div>';
  }
  function candidateTip(h, ctx) {
    if (h.k === 'pre') {
      const r = preOf(ctx), b = r && preBundle(r, 'EST:P-DIR');
      if (!b) return esc(IS.error || 'Ответ не опубликован');
      if (!r.N || !b.estimates[0].categories) return lbl('EST:P-DIR','zero');
      const x = b.estimates[0].categories.find(x => x.category === h.id);
      let html = '<div class="ih">' + lbl('EST:P-DIR', h.id) + '</div><div class="is">' + lbl('EST:P-DIR', 'title', { cut: clk(ctx.obs), n: r.N }) + '</div><b>' + pct(100 * x.count / r.N) + '</b>';
      if (h.id==='LONG'||h.id==='SHORT') {
        const when=preBundle(r,'EST:P-WHEN',h.id),dr=preBundle(r,'EST:P-DR',h.id);
        if(when){const e=when.estimates[0],top=e.categories.reduce((a,b)=>a.count>=b.count?a:b);html+='<div class="is" title="'+esc(when.claim.statement_ru)+'">'+lbl('EST:P-WHEN','when',{window:top.category,k:top.count,n:e.denominator})+'</div>';}
        if(dr){const e=dr.estimates[0],held=e.categories.find(x=>x.category==='HELD');html+='<div class="is" title="'+esc(dr.claim.statement_ru)+'">'+lbl('EST:P-DR','dr',{held:held?.count||0,n:e.denominator})+'</div>';}
        // 23.5 (29.10): with the family flag the server's R is the pullback before the top; its title says so
        const qv=(b,x)=>b?.estimates[0]?.quantiles?.find(y=>y.quantile===x)?.value,rb=r.key?.r_event==='R_BEFORE_X';
        for(const ev of ['R','X']){const b=preBundle(r,'EST:P-'+ev,h.id),q=b?.estimates[0]?.quantiles?.find(x=>x.quantile===.5);if(q)html+='<div class="is" title="'+esc(ev==='R'&&rb?lbl('FF:R-BEFORE-X','pre_title_R',{q50:sd(q.value),q25:sd(qv(b,.25)),q75:sd(qv(b,.75))}):b.claim.statement_ru)+'">'+lbl('EST:P-'+ev,ev==='R'?'r':'x',{q50:sd(q.value)})+'</div>';}
      }
      return html+'<div class="is">' + (r.few ? 'мало сессий · ' : '') + 'кандидат · приёмка не проведена</div>';
    }
    const r = arriveOf(ctx), P = arrPlace(r, h.id), k = P?.counts, f = arrivalFact(h.id), name = placeName(h.id);
    if (!r) return esc(IS.error || 'Сопоставляю историю…');
    let out = '<div class="ih">' + lbl('EST:K-ARRIVE', 'win_head', { place: name, price: px(ctx.s.price((h.id === '0' ? 0 : h.id === '-1/2' ? -.5 : -.7))) }) + '</div>';
    if (factText(f)) out += '<div class="is">' + esc(factText(f)) + (f.time_known ? ' · M5 ' + clk(f.bar_open) + '–' + clk(f.bar_close) : '') + '</div>';
    if (!k) return out + '<div class="is">' + esc(r.status === 'OK' ? 'Вопрос решён фактом' : r.message || r.status) + '</div>';
    out += '<div class="is">' + lbl('EST:K-ARRIVE', 'win_q_v', { cut: r.cut.cut_clock_et, end: r.cut.horizon_end }) + '</div>';
    out += '<div class="is">' + lbl('EST:K-ARRIVE', 'win_chain_v', { eligible: k.N_eligible, notyet: k.N_not_yet, n: k.n_match }) + '</div>';
    out += '<div class="is">' + lbl('EST:K-ARRIVE', 'win_out_v', k) + '</div><b>' + arrivalValue(r, P) + '</b>';
    if (P.publication === 'PUBLISHED' && !arriveBundle(r,P.level,P)) out += '<div class="is">' + lbl('FF:K-TARGET','withheld') + '</div>';
    else if (P.publication !== 'PUBLISHED') out += '<div class="is">' + (P.publication === 'WITHHELD_FEW_SESSIONS' ? 'мало сессий: n=' + k.n_match : lbl('FF:K-TARGET', 'none_known')) + '</div>';
    out += '<div class="is">' + lbl('EST:K-ARRIVE', 'win_ad_' + (r.evidence.ad_target_domain && r.cut.on_ad_15min_grid ? 'in' : 'out')) + '</div>';
    return out + '<div class="is">кандидат · ' + lbl('EST:K-ARRIVE', r.scope) + ' · приёмка не проведена</div>';
  }
  function candidateSelection(ctx, h) {
    if (!h || h.k !== 'arrive' || !ctx.F || h.context !== intentContext(ctx)) return null;
    const r = arriveOf(ctx), P = arrPlace(r, h.id), ready = !!(P && P.state.status === 'OPEN' && P.publication === 'PUBLISHED' && arriveBundle(r, h.id, P));
    return { r, P, ready, members: ready ? P.members : [], ids: ready ? new Set(P.members.map(x => x[0])) : new Set() };
  }
  function candidateEmphasis(q, h, F, ctx) {
    const a = candidateSelection(ctx, h); return a ? a.ready ? q.ev === 'R' && a.ids.has(q.m.id) : null : null;
  }
  function candidateHighlight(c, ctx, h) {
    const a = candidateSelection(ctx, h); IS.selection = null;
    if (!a?.ready) return;
    const p = ctx.s.price(a.P.a / a.P.b), y = V.Y(p);
    c.strokeStyle = rgba(cfg.R, .9); c.lineWidth = 1; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(0, y); c.lineTo(V.plot.w, y); c.stroke(); c.setLineDash([]);
    V.win = { pA: p, pB: p, t0: null, t1: null, col: cfg.R };
    IS.selection = { context: scenePacket().context.id, level: h.id, price: p, ids: [...a.ids], bundle: arriveBundle(a.r, h.id, a.P).id };
  }
  function candidateDetails(ctx, o) { return o?.k === 'arrive' ? { head: lbl('EST:K-ARRIVE', 'head'), body: candidateTip(o, ctx) } : null; }
  // ---------- the operator's decisions of 2026-10-08 (meaning/17 §7), on screen as trials since 2026-10-19 ----------
  // They existed only as candidate definitions (integration/pr-dispositions.json U03, U04). Page only: accepted bundles
  // and passports, candidate words; nothing is computed on the server for them.
  // The named phase rule (FF:PHASE-RULE): «откат сделан» when today's deepest point after the activation reached the
  // retirement zone (−0.7) AND at least half of the family's sessions had their final R earlier than the cut by the common
  // clock (known, of N: EST:B-CLOCK-R over the whole price range, part EARLIER, a passport the server verifies). A rule
  // of the operator, not a statement about the market; only for the confirmation family (a break is another frame)
  // Operator 2026-10-26: the screen shows what was, it does not switch sides by a rule. On 23.5 the rule is its two facts
  // with today's values; no «откат сделан» verdict and no quieter side (phaseK = 1).
  function phaseOf(F, ctx) {
    if (!TRIAL.phase || !F || F.brk || !F.N) return null;
    const rows = todayRows(F, ctx);
    if (!rows.length) return null;
    let lo = rows[0];
    for (const q of rows) if (q.lo < lo.lo) lo = q;
    const cut = sliceOf(ctx), n = F.ev.R.pts.filter(q => q.t + 5 <= cut).length;
    const pass = clockPass(F, 'R', { k0: -100000, k1: 100000 }, 'EARLIER', cut, n);
    const deep = 10 * lo.lo <= -7 * F.w0t, half = 2 * n >= F.N;
    return { r: lo.lo / F.w0t, deep, half, done: deep && half, pass, cut };
  }
  // the zones of the side the rule points at stay as they are; the other side's haze and stars a little quieter
  // (operator 2026-10-06 «пока откат не сделан, зоны R чуть ярче, после — зоны X»; 2026-10-08 the rule); never a size
  const phaseK = () => 1;
  // its one place in the panel: the state and both criteria with today's values
  function phasePanel(F, ctx) {
    const ph = phaseOf(F, ctx), P = 'FF:PHASE-RULE';
    if (!ph) return '';
    const ok = b => b ? '✓ ' : '', share = ppTxt(ph.pass, true), RB = F.rbx ? 'FF:R-BEFORE-X' : null;   // 23.5: the pullback before the top (29.10)
    return '<div class="p24-phase" title="' + esc(RB ? lbl(RB, 'phase_title') : lbl(P, 'title')) + '"><div class="p21-h second"><span>' + lbl(P, 'head') + candTag() + '</span></div>' +
      '<div class="p21-note">' + ok(ph.deep) + lbl(P, 'depth', { r: sd(ph.r) }) + '</div>' +
      link({ k: 'phase' }, '<span class="t"><span>' + ok(ph.half) + (RB ? lbl(RB, 'phase_clock', { cut: clk(ph.cut), share }) : lbl(P, 'clock', { cut: clk(ph.cut), share })) + '</span></span>', 'mc', ph.pass, lbl('EST:B-CLOCK-R', 'title')) + '</div>';
  }
  // the candidate edition's own words for the accepted «Сейчас» forms (row_mark / title_mark, operator 08.10), read only
  // here and only for the trial «nowmarks»: the general lbl() keeps refusing them (tests/integration_faults.mjs)
  function reviewLbl(id, key, vars) {
    const box = REVIEW && REVIEW.forms[id], set = box && box.labels[key], t = set && set.ANY;
    if (t == null) { kViolate('a candidate label outside its registry: ' + id + ' · ' + key); return ''; }
    const out = vars ? t.replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) => vars[k] != null ? String(vars[k]) : m) : t;
    if (/\{[A-Za-z0-9_]+\}/.test(out)) kViolate('a candidate label without its value: ' + id + ' · ' + key);
    return out;
  }
  // «Сейчас», the pullback line as only its number (trial «nowmarks»): its levels are the marks at the price scale, the
  // historical words, levels, time and support are in its title
  function nowMarkRow(F, n, E, o) {
    const { val, bN, bI, bT, q, tm, sp, u0, sgn, lv } = o, NE = 'EST:N-NEW-R';
    const P = v => Math.round(F.u2p(u0 + sgn * v)), cnt = sp.N_match_unknown ? sp.N_new_yes + '–' + (sp.N_new_yes + sp.N_match_unknown) : String(sp.N_new_yes);
    // 23.5 (29.10): a new low below today's point after the cut is its own event (it may come after the top), not R
    const RB = F.rbx, w1 = { ev: 'R', cut: n.cut.cut_clock_et, today: num(P(0), 0), pct: val, yes: cnt, D: sp.N_match_total, n: sp.N_eligible, N: n.base.N_base };
    const w2 = { p50: lv(q.q50), lo: num(Math.min(P(q.q25), P(q.q75)), 0), hi: num(Math.max(P(q.q25), P(q.q75)), 0), time: bT ? reviewLbl('EST:N-TIME-R', 'title_mark', { min: Math.round(tm.q50_min) }) : '' };
    const t1 = bN ? (RB ? lbl('FF:R-BEFORE-X', 'now_title_mark', w1) : reviewLbl(NE, 'title_mark', w1)) : '';
    const t2 = bI ? (RB ? lbl('FF:R-BEFORE-X', 'now_if_title_mark', w2) : reviewLbl('EST:N-IF-NEW-R', 'title_mark', w2)) : '';
    return link({ k: 'now', ev: 'R' }, '<span class="t"><span>' + (RB ? lbl('FF:R-BEFORE-X', 'now_row_mark') : reviewLbl(NE, 'row_mark', { ev: '<i style="color:' + cfg.R + '">R</i>' })) + candTag() + (E.note ? ' <span class="p21-sub">' + esc(E.note) + '</span>' : '') + '</span></span><b>' + val + '</b>', 'mc', null, [t1, t2].filter(Boolean).join(' '));
  }
  // its levels at the price scale, always, no text: today's deepest point after the activation (dashed), and for the
  // sessions whose pullback went deeper the middle half of where it ended (a narrow bar) with its median (a tick); a thin
  // line joins them. The same published bundles as the number; the hover picture of the row stays as it was
  function drawNowMarks(c, ctx) {
    if (!TRIAL.nowmarks || st.mode !== 'bounds') return;
    const F = ctx.F, n = nowOf(ctx), E = n && n.R;
    if (!E || (n.status !== 'OK' && n.status !== 'FROZEN_AT_BREAK') || !E.state || !E.continuation || !nowBundle(n, 'EST:N-NEW-R', 'MAIN', E.continuation)) return;
    const q = E.continuation.p_new_extreme && nowBundle(n, 'EST:N-IF-NEW-R', 'MAIN') ? E.continuation.delta_if_new || {} : {};
    const u0 = E.state.r_seen, col = cfg.R, xr = V.plot.w, y0 = pxY(V.Y(F.u2p(u0)));
    c.save(); c.lineWidth = 1;
    c.strokeStyle = rgba(col, 0.9); c.setLineDash([3, 2]); c.beginPath(); c.moveTo(xr - 24, y0); c.lineTo(xr, y0); c.stroke(); c.setLineDash([]);
    if (q.q25 != null && q.q75 != null && q.q50 != null) {
      const ya = V.Y(F.u2p(u0 - q.q25)), yb = V.Y(F.u2p(u0 - q.q75)), ym = pxY(V.Y(F.u2p(u0 - q.q50)));
      c.strokeStyle = rgba(col, 0.4); c.beginPath(); c.moveTo(xr - 7.5, y0); c.lineTo(xr - 7.5, ya); c.stroke();
      c.fillStyle = rgba(col, 0.5); c.fillRect(xr - 10, Math.min(ya, yb), 5, Math.max(2, Math.abs(yb - ya)));
      c.strokeStyle = rgba(col, 1); c.lineWidth = 2; c.beginPath(); c.moveTo(xr - 16, ym); c.lineTo(xr, ym); c.stroke();
    }
    c.restore();
  }
  function candidatePaths(ctx) {
    const a = candidateSelection(ctx, hv()), cv = dom('dcF'), geom = cv?._g;
    if (!TRIAL.paths || !a?.ready || !geom) { IS.pathEvidence = null; return; }
    const c = cv.getContext('2d'), F = ctx.F, cut = sliceOf(ctx);
    const X = j => geom.L + (j + .5) * geom.cw, Y = u => geom.T + (geom.k1 - 10 * u) * geom.rh;
    const evidence = [];
    c.save(); c.beginPath(); c.rect(geom.L, geom.T, cv.clientWidth - geom.L - 4, cv.clientHeight - geom.T - 16); c.clip();
    for (const [id, label] of a.members) {
      const m = F.M.find(m => m.id === id); if (!m) continue;
      c.strokeStyle = rgba(label === 'YES' ? cfg.R : label === 'NO' ? cfg.path : '#A6AFBC', label === 'YES' ? .55 : .28);
      c.lineWidth = .7; c.setLineDash(label === 'UNKNOWN' ? [3, 3] : []); let last = null;
      for (let j = 0; j < F.grid.length; j++) {
        const row = m.path[j], T = F.grid[j];
        if (!row || T <= cut || T <= m.act) { last = null; continue; }
        const p = { j, T, u: row[2] / m.w };
        c.beginPath(); c.moveTo(X(j), Y(row[0] / m.w)); c.lineTo(X(j), Y(row[1] / m.w)); c.stroke();
        if (last && T - last.T === 5) { c.beginPath(); c.moveTo(X(last.j), Y(last.u)); c.lineTo(X(j), Y(p.u)); c.stroke(); }
        evidence.push([id, j, p.u]); last = p;
      }
    }
    c.restore(); IS.pathEvidence = { context: scenePacket().context.id, ids: [...a.ids], points: evidence };
  }
  function integrationSettings() {
    if (!ICFG.enabled) return '';
    return '<details class="cgd"><summary class="cg">Испытание кандидатов</summary>' +
      [['pre', 'История до подтверждения'], ['arrive', 'Отсюда до места · Q1'], ['paths', 'Связанные пути в нижнем окне'], ['continuations', 'Продолжения · закреплённое окно'],
        ['phase', 'Фаза по вашему правилу · 08.10'], ['nowmarks', '«Сейчас»: откат числом и отметками у шкалы · 08.10']].map(([k,t]) => '<label class="cr"><span>' + t + '</span><input type="checkbox" data-trial="' + k + '"' + (TRIAL[k] ? ' checked' : '') + '></label>').join('') +
      '<button type="button" id="auditScene">Проверить происхождение и опору</button><div id="auditResult" class="p21-note"></div></details>';
  }
  async function auditScene() {
    const q=sceneRequest(), packet=scenePacket(), el=dom('auditResult');
    if(!packet){el.textContent='Сцена ещё рассчитывается';return;}
    el.textContent='Проверяю…';
    const args=new URLSearchParams({instrument:A.inst,session:q.s.k,at:q.cut,scope:st.scope,view:q.view,trials:q.trials.join(','),context:packet.context.id});
    if(A.src==='hist')args.set('date',A.date);
    try{const report=await(await fetch('/api/integration/audit?'+args)).json();
      if(scenePacket()?.context.id!==report.context){el.textContent='Срез изменился: проверка относится к прежней сцене';return;}
      IS.audit=report; el.textContent=report.status==='PASS_SCOPED'?'Заявленные проверки сцены прошли. Полная карта и человеческая приёмка отдельно.':report.status==='NO_ADDITIONAL_COVERAGE'?'Для этой сцены проверен шлюз SC; дополнительных пересчётов Trace нет.':'Проверка обнаружила несоответствие';
    }catch(e){el.textContent='Проверка не завершилась: '+e.message;}
  }
  function setTrial(k, on) {
    if(k==='pullbacks')return false; // rejected bounds mapping; not a dormant checkbox that can undo the repair
    TRIAL[k] = !!on; IS.key = null; IS.packet = null; IS.error = null;
    try { localStorage.setItem(TRIAL_KEY, JSON.stringify(TRIAL)); } catch (e) { /* not kept */ }
    if(k==='continuations'&&!on){CS.seq++;CS.packet=null;CS.drawing=null;if(st.mode==='continuations')st.mode='bounds';}
    if(k==='pullbacks'){PB.seq++;PB.key=PB.packet=PB.error=PB.pending=PB.cl=PB.model=null;st.pin=st.hover=null;}
    if (!TRIAL.arrive && st.pin?.k === 'arrive') st.pin = st.hover = null;
    dom('detg')._k = ''; render(true);
  }
  root.addEventListener('click', e => { if(e.target.closest('#auditScene'))auditScene(); });

  // One source-bound publication, never a join against F.M. The target survives view/cut changes.
  const CS = { target: null, scene: null, key: null, packet: null, previous: null, pending: null, error: null, seq: 0,
    selected: null, drag: null, drawing: null, discarded: 0, verified: 0, last: null, comparison: null,
    history: [], detail: 'question' };
  const continuationMode = () => ICFG.enabled && TRIAL.continuations && st.mode === 'continuations';
  const continuationScene = ctx => [A.inst, ctx.D.iso, ctx.s.k].join('|');
  const cRat = q => q[0] / q[1];
  const cPrice = (t, u) => +t.frame.edge + t.frame.direction * +t.frame.width * u;
  const cCanonical = x => x === null || typeof x !== 'object' ? JSON.stringify(x) : Array.isArray(x) ? '[' + x.map(cCanonical).join(',') + ']' : '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + cCanonical(x[k])).join(',') + '}';
  async function cHash(x) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(cCanonical(x))); return [...new Uint8Array(b)].map(v => v.toString(16).padStart(2,'0')).join(''); }
  function cRequest(ctx) {
    if (!CS.target || CS.scene !== continuationScene(ctx)) return null;
    const cut = Math.floor(ctx.obs / 5) * 5;
    const prefix = ctx.D.bars.filter(b => b.t + 5 <= cut).map(b => [b.t + 5, ...[b.o,b.h,b.l,b.c].map(p => Math.round(p / (A.day.tick || .25)))]);
    return { cut, prefix, key: [IS.epoch,CS.scene, cut, st.scope, JSON.stringify(CS.target), JSON.stringify(prefix)].join('|') };
  }
  function continuationPacket(ctx) { const q=cRequest(ctx); return q && CS.key===q.key ? CS.packet : null; }
  function cVisit(w, p) {
    const q=p.question, t=p.target, lo=t.low.map(BigInt), hi=t.high.map(BigInt); let gap=false;
    for(let j=0;j<p.grid.length;j++) {
      if(p.grid[j]<q.first_close||p.grid[j]>q.last_close)continue;
      const b=w.path[j]; if(!b){gap=true;continue;}
      if(BigInt(b[0])*hi[1]<hi[0]*BigInt(w.w)&&BigInt(b[1])*lo[1]>=lo[0]*BigInt(w.w))return 'YES';
    }
    return gap?'UNKNOWN':'NO';
  }
  async function verifyContinuation(r, q, ctx) {
    if(!r.proof || !r.release_id || r.contract?.status!=='CONFORMANT' || reviewFault(r))throw Error(r.message||'Нет проверенного выпуска');
    const p=r.proof, c=p.context, t=p.target;
    if(c.cut!==q.cut||c.instrument!==A.inst||c.date!==ctx.D.iso||c.block!==ctx.s.k||
       c.base_registry_hash!==SC11.registry_hash||c.registry_hash!==REVIEW.registry_hash||
       JSON.stringify(p.today_prefix)!==JSON.stringify(q.prefix))throw Error('Выпуск относится к другому срезу или версии');
    for(const k of ['low','high','first_close','last_close','created_at'])if(JSON.stringify(t[k])!==JSON.stringify(CS.target[k]))throw Error('Закреплённая цель изменилась');
    if(p.full_path_compared || p.source_kind!=='POSITION_AT_COMMON_CLOCK')throw Error('Положение подменено полным путём');
    if(await cHash(p)!==r.release_id)throw Error('Данные выпуска или пути подменены');
    const risk=new Set(p.risk_ids),pos=new Set(p.position_ids),excluded=p.risk_exclusions,totals={};
    if(!excluded||risk.size!==p.risk_ids.length||pos.size!==p.position_ids.length||
       [...risk].some(id=>!pos.has(id))||Object.keys(excluded).length!==pos.size-risk.size)throw Error('Опора и исключения не составляют набор сопоставимых дней');
    for(const [id,reason] of Object.entries(excluded)){
      if(!pos.has(id)||risk.has(id)||!['WINDOW_ALREADY_VISITED','WINDOW_VISIT_UNKNOWN','NOT_ACTIVE_AT_WINDOW_START'].includes(reason))throw Error('Неизвестная причина исключения');
      totals[reason]=(totals[reason]||0)+1;
    }
    if(cCanonical(totals)!==cCanonical(p.exclusion_counts)||p.counts.position!==pos.size||p.counts.risk!==risk.size)throw Error('Причины исключений не связаны с опорой');
    const active=r.status==='RESEARCH_ONLY', ids=p.witnesses.map(w=>w.id);
    if(new Set(ids).size!==ids.length || active && JSON.stringify(ids)!==JSON.stringify(p.risk_ids) || !active && ids.length)throw Error('Рисунок не содержит точную опору выпуска');
    const counts={YES:0,NO:0,UNKNOWN:0};
    for(const w of p.witnesses){
      if(w.path.length!==p.grid.length||!p.position_ids.includes(w.id)||w.date>=c.date)throw Error('Чужой или неполный путь');
      const raw={...w};delete raw.revision;
      if(await cHash(raw)!==w.revision||cVisit(w,p)!==w.outcome)throw Error('Путь не подтверждает исход');
      counts[w.outcome]++;
    }
    if(active){
      const s=p.support,b=r.contract.bundles.find(b=>b.estimand==='EST:C-WINDOW'),e=b?.estimates.find(e=>e.value_kind==='BOUNDS'),pt=b?.estimates.find(e=>e.value_kind==='POINT');
      const parameters=JSON.parse(b?.parameters||'{}');
      if(!b||b.claim.claim_class!=='ConditionalDescriptiveClaim'||s.n_total!==ids.length||s.n_known!==counts.YES+counts.NO||s.yes!==counts.YES||s.no!==counts.NO||s.unknown!==counts.UNKNOWN||
         parameters.release!==r.release_id||parameters.target!==t.id||parameters.question!==p.question.id||parameters.cut!==c.cut||
         e?.denominator!==s.n_total||Math.abs(e.lower-s.yes/s.n_total)>1e-12||Math.abs(e.upper-(s.yes+s.unknown)/s.n_total)>1e-12||pt?.denominator!==s.n_known||pt.numerator!==s.yes||Math.abs(pt.value-s.yes/s.n_known)>1e-12)throw Error('Число не связано с нарисованными исходами');
    } else if(r.contract.bundles.length)throw Error('Неактивный вопрос содержит свежую долю');
    return r;
  }
  function compareContinuations(before,after){
    if(!before||before.release_id===after.release_id||before.proof.target.id!==after.proof.target.id)return null;
    const a=before.proof,b=after.proof,A=new Set(a.position_ids),B=new Set(b.position_ids);
    return {same_question:a.question.id===b.question.id,entered:[...B].filter(x=>!A.has(x)).length,left:[...A].filter(x=>!B.has(x)).length,
            revision_changed:a.context.history_revision!==b.context.history_revision,backward:b.context.cut<a.context.cut,
            before_cut:a.context.cut,after_cut:b.context.cut,before:before.release_id,after:after.release_id};
  }
  function rememberContinuation(r){
    const p=r.proof,c=p.context;
    // Receipts of actually viewed answers, not a manufactured retrospective forecast series.
    CS.history=CS.history.filter(x=>x.target===p.target.id&&x.history_revision===c.history_revision&&
      x.registry===c.registry_hash&&x.code===c.code_revision&&x.cut!==c.cut);
    CS.history.push({cut:c.cut,target:p.target.id,question:p.question.id,release:r.release_id,
      history_revision:c.history_revision,registry:c.registry_hash,code:c.code_revision,
      value:r.status==='RESEARCH_ONLY'?cValue(r):null,status:r.status,observed:p.observed,
      support:p.support.n_total,first:p.question.first_close,last:p.question.last_close,
      residual:p.question.conditions.length>0});
    CS.history.sort((a,b)=>a.cut-b.cut);
  }
  function requestContinuations(ctx) {
    if(!continuationMode()||!CS.target)return;
    if(CS.scene!==continuationScene(ctx)){CS.target=null;CS.packet=null;CS.key=null;return;}
    const q=cRequest(ctx); if(!q||q.key===CS.key&&(CS.packet||CS.error)||CS.pending===q.key)return;
    const token=++CS.seq, previous=CS.packet?.release_id||CS.previous;
    CS.previous=previous;CS.key=q.key;CS.packet=null;CS.error=null;CS.pending=q.key;CS.drawing=null;
    const body={instrument:A.inst,session:ctx.s.k,at:q.cut,scope:st.scope,target:CS.target,previous};if(A.src==='hist')body.date=A.date;
    fetch('/api/integration/continuations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async res=>{
      const r=await res.json();if(!res.ok)throw Error(r.message||r.error||'Сервер не ответил');
      if(token!==CS.seq||cRequest(cur())?.key!==q.key){CS.discarded++;return;}
      if(!r.proof)throw Error(r.message||r.status);
      await verifyContinuation(r,q,ctx);
      if(token!==CS.seq||cRequest(cur())?.key!==q.key){CS.discarded++;return;}
      CS.comparison=compareContinuations(CS.last,r);CS.last=r;CS.packet=r;CS.previous=r.release_id;CS.verified++;CS.target={...CS.target,frame:r.proof.target.frame};
      rememberContinuation(r);
      // Equivalent numeric frame strings returned by the server do not create another request.
      CS.key=cRequest(cur()).key;CS.selected=CS.selected&&r.proof.witnesses.some(w=>w.id===CS.selected)?CS.selected:null;
    }).catch(e=>{if(token===CS.seq){CS.error=e.message;CS.packet=null;CS.drawing=null;}})
      .finally(()=>{if(token===CS.seq)CS.pending=null;redraw(true);});
  }
  function pinContinuation(low,high,open,end,ctx=cur()) {
    if(!ctx.s.conf||ctx.s.failed)throw Error('Для новой цели нужен подтверждённый целый DR');
    const cut=Math.floor(ctx.obs/5)*5;if(open<cut||end<=open||end>SESS[ctx.s.k].end)throw Error('Выберите будущее окно внутри блока');
    CS.target={low,high,first_close:open+5,last_close:end,created_at:cut};CS.scene=continuationScene(ctx);
    CS.key=CS.packet=CS.previous=CS.error=CS.pending=CS.selected=CS.last=CS.comparison=null;CS.history=[];CS.detail='question';CS.seq++;st.tool=false;st.pin=st.hover=null;render(true);
  }
  function cValue(r) {
    // an established visit is a fact, marked as «Отсюда» marks a reached place; no number stands for it (handoff 19.10 §1)
    if(r?.proof?.observed.status==='FACT_YES')return '✓';
    if(!r||r.status!=='RESEARCH_ONLY')return '—';
    const s=r.proof.support;
    return s.unknown?lbl('EST:C-WINDOW','bounds',{lo:pct(100*s.yes/s.n_total),hi:pct(100*(s.yes+s.unknown)/s.n_total)}):pct(100*s.yes/s.n_total);
  }
  function cStatus(r) {
    if(CS.error)return CS.error;
    if(!CS.target)return 'Выберите область и будущее окно';
    if(!r)return lbl('EST:C-WINDOW','pending');
    if(r.status==='RESEARCH_ONLY')return '';
    const x=r.proof.observed;
    if(x.status==='FACT_YES')return lbl('EST:C-WINDOW','fact',{time:clk(x.available_at)});
    if(x.status==='FACT_NO')return 'Окно закончилось: посещения не было';
    return ({WITHHELD_SMALL_SUPPORT:'Мало сопоставимых случаев',OBSERVATION_GAP:'В прошедшей части окна есть пропуск',UNKNOWN_FINAL:'Итог окна неизвестен',WITHHELD_NO_PREFIX:'После подтверждения ещё нет закрытой M5',WITHHELD_PREFIX_GAP:'В известном префиксе есть пропуск: сопоставление недоступно',WITHHELD_DR_BROKEN:'DR сломан: свежего условного ответа нет'})[r.status]||'Ответ недоступен';
  }
  function cChange(r){
    if(r?.proof.observed.status.startsWith('FACT'))return lbl('EST:C-WINDOW','resolved');
    if(CS.comparison?.backward)return 'Ранний срез закреплённой цели';
    if(CS.comparison?.revision_changed)return 'Изменились исходные исторические данные';
    return CS.comparison?(CS.comparison.same_question?lbl('EST:C-WINDOW','same_question'):lbl('EST:C-WINDOW','new_question')):lbl('EST:C-WINDOW','selected');
  }
  function cCondition(p){
    const condition=p?.question.conditions.find(x=>x.kind==='WINDOW_NO_VISIT');
    return condition?lbl('EST:C-WINDOW','no_visit_yet',{time:clk(condition.last_close)}):'';
  }
  function cHistory(p){
    const rows=CS.history.filter(x=>x.cut<=p.context.cut).reverse();
    return '<div class="p21-note">'+lbl('EST:C-WINDOW','history_seen')+'</div><div class="c24-history">'+rows.map(x=>{
      const value=x.value??(x.observed.status==='FACT_YES'?lbl('EST:C-WINDOW','history_yes'):x.observed.status==='FACT_NO'?lbl('EST:C-WINDOW','history_no'):lbl('EST:C-WINDOW','absent'));
      const what=x.value?(x.residual?lbl('EST:C-WINDOW','history_rest',{from:clk(x.first-5),to:clk(x.last)}):lbl('EST:C-WINDOW','history_whole')):'';
      return '<button type="button" data-c24-cut="'+x.cut+'" data-c24-release="'+x.release+'"'+(x.cut===p.context.cut?' aria-current="true"':'')+'><span>'+clk(x.cut)+'</span><b>'+value+'</b><small>'+what+(x.value?' · '+lbl('EST:C-WINDOW','support_n',{n:x.support}):'')+'</small></button>';
    }).join('')+'</div>';
  }
  function continuationPanel(ctx) {
    requestContinuations(ctx);const r=continuationPacket(ctx),p=r?.proof;
    const b=r?.contract.bundles.find(b=>b.estimand==='EST:C-WINDOW');
    return '<div class="p21-h"><span class="p24-ht">'+lbl('EST:C-WINDOW','head')+candTag()+'</span></div><div class="p21-note">'+lbl('EST:C-WINDOW','comparison')+'</div>'+
      (p?'<div class="p21-note">'+[cPrice(p.target,cRat(p.target.low)),cPrice(p.target,cRat(p.target.high))].sort((a,b)=>a-b).map(px).join('…')+' · '+clk(p.target.window_open)+'–'+clk(p.target.window_close)+'</div>':'')+
      // the number's own sentence is the published claim of its bundle (CF:C-WINDOW, with its counts) and what it applies to
      '<div class="p21-link c24-answer"'+(b?' data-bundle="'+b.id+'" data-edition="'+REVIEW.edition+'" title="'+esc(b.claim.statement_ru+'\n'+b.claim.applies_to_ru)+'"':'')+'>'+prow(p?.question.conditions.length?lbl('EST:C-WINDOW','residual'):lbl('EST:C-WINDOW','window'),cValue(r))+'</div>'+
      '<div class="p21-note">'+esc(cStatus(r))+'</div>'+(p?'<div class="p21-note">'+esc(cChange(r))+'</div>'+
      (p.question.active&&p.question.conditions.length?'<div class="p21-note">'+cCondition(p)+' · '+lbl('EST:C-WINDOW','history_rest',{from:clk(p.question.first_close-5),to:clk(p.question.last_close)})+'</div>':'')+
      '<button class="p24-btn" type="button" data-c24="history">'+lbl('EST:C-WINDOW','history_head')+'</button>':'');
  }
  function continuationDetail(ctx) {
    const r=continuationPacket(ctx),p=r?.proof,t=p?.target,s=p?.support;
    let body='<div class="c24-tools"><button type="button" data-c24="question">Вопрос</button><button type="button" data-c24="history">'+lbl('EST:C-WINDOW','history_head')+'</button></div>';
    if(!p||CS.detail!=='history')body+='<div class="c24-tools"><button type="button" data-c24="draw">▭ Новая цель</button><button type="button" data-c24="reset">Снять цель</button></div>';
    if(!p)return {head:lbl('EST:C-WINDOW','head'),body:body+'<div class="p21-note">'+esc(cStatus(r))+'</div>'};
    if(CS.detail==='history')return {head:lbl('EST:C-WINDOW','history_head'),body:body+cHistory(p)+'<div class="p21-note">'+lbl('FF:CANDIDATE-STATUS','foot')+'</div>'};
    body+=dRow('Срез знания',clk(p.context.cut))+dRow('Физическая область',[cPrice(t,cRat(t.low)),cPrice(t,cRat(t.high))].sort((a,b)=>a-b).map(px).join('–'))+
      dRow('Цель',clk(t.window_open)+'–'+clk(t.window_close))+dRow('Остаток',p.question.active?clk(p.question.first_close-5)+'–'+clk(p.question.last_close):'вопрос разрешён/недоступен')+
      dRow('Сопоставление','положение ±¼ SD · общие часы');
    if(p.question.active)body+=dRow('История / пригодны',p.counts.G+' / '+p.counts.eligible)+
      dRow('По положению / опора вопроса',p.counts.position+' / '+p.counts.risk)+dRow('В исходной F / вне F',p.counts.in_F+' / '+p.counts.outside_F)+
      dRow('YES / NO / UNKNOWN',s.yes+' / '+s.no+' / '+s.unknown)+dRow('Известны / всего',s.n_known+' / '+s.n_total)+
      dRow('Ответ',r.status==='RESEARCH_ONLY'?cValue(r):esc(cStatus(r)));
    else body+=dRow('Факт',esc(cStatus(r)));
    if(p.question.active&&p.question.conditions.length){
      body+=dRow('Условие',cCondition(p));
      for(const [reason,n] of Object.entries(p.exclusion_counts))body+=dRow(lbl('EST:C-WINDOW','exclude_'+reason),String(n));
    }
    if(CS.comparison)body+=dRow('Новые / вышедшие аналоги',CS.comparison.entered+' / '+CS.comparison.left)+
      dRow('Изменение',CS.comparison.backward?'обратный просмотр':CS.comparison.revision_changed?'исходные данные изменились':CS.comparison.same_question?'новый выпуск прежнего вопроса':'та же цель; изменился остаток/применимость');
    if(p.witnesses.length)body+='<label class="c24-case">Путь случая <select id="c24case"><option value="">Все случаи опоры</option>'+p.witnesses.map(w=>'<option value="'+esc(w.id)+'"'+(CS.selected===w.id?' selected':'')+'>'+esc(w.date+' · '+w.outcome)+'</option>').join('')+'</select></label>';
    body+='<div class="p21-note">'+lbl('EST:C-WINDOW','selected')+' · '+lbl('EST:C-WINDOW','extension')+'</div><div class="p21-note">'+lbl('FF:CANDIDATE-STATUS','foot')+'</div>';
    body+=dRow('Выпуск',r.release_id.slice(0,12))+dRow('Данные',p.context.history_revision.slice(0,12));
    return {head:lbl('EST:C-WINDOW','head'),body};
  }
  function continuationInspector(ctx){
    const r=continuationPacket(ctx),p=r?.proof;
    if(!p)return '<div class="ih">'+lbl('EST:C-WINDOW','head')+'</div><div class="is">'+esc(cStatus(r))+'</div><div class="is">'+lbl('FF:CANDIDATE-STATUS','foot')+'</div>';
    const t=p.target,s=p.support;
    return '<div class="ih">'+(r.status==='RESEARCH_ONLY'?cValue(r):esc(cStatus(r)))+'</div>'+
      '<div class="is">'+sd(cRat(t.low))+'…'+sd(cRat(t.high))+' SD · '+clk(t.window_open)+'–'+clk(t.window_close)+' · срез '+clk(p.context.cut)+'</div>'+
      (r.status==='RESEARCH_ONLY'?'<div class="is">Опора '+s.n_total+' · YES '+s.yes+' / NO '+s.no+' / UNKNOWN '+s.unknown+'</div>':'')+
      '<div class="is">'+esc(cChange(r))+
      (p.question.active&&p.question.conditions.length?' · остаток '+clk(p.question.first_close-5)+'–'+clk(p.question.last_close)+'</div><div class="is">'+cCondition(p):'')+'</div>'+
      // the residual support and the reasons that make it (81 → 39: 42 already in the window) stand together; the change
      // of the position set since the previous M5 is another operation and comes last, so two different counts are never
      // read as one cause (handoff 19.10 §3; meaning/13 entry 55)
      (p.question.active&&p.question.conditions.length?'<div class="is">'+lbl('EST:C-WINDOW','support_chain',{position:p.counts.position,risk:p.counts.risk})+'</div>':'')+
      (p.question.active&&p.question.conditions.length?'<div class="is">'+Object.entries(p.exclusion_counts).map(([reason,n])=>lbl('EST:C-WINDOW','exclude_'+reason)+' '+n).join(' · ')+'</div>':'')+
      (p.question.active&&CS.comparison&&!CS.comparison.backward&&!CS.comparison.revision_changed?'<div class="is">'+lbl('EST:C-WINDOW','membership_change',{time:clk(CS.comparison.before_cut),entered:CS.comparison.entered,left:CS.comparison.left})+'</div>':'')+
      '<div class="is">'+lbl('FF:CANDIDATE-STATUS','foot')+'</div>';
  }
  function continuationDraw(c,ctx) {
    CS.drawing=null;requestContinuations(ctx);const r=continuationPacket(ctx),p=r?.proof;
    if(p){
      const t=p.target,pp=u=>cPrice(t,u),cut=p.context.cut,points=[];
      if(r.status==='RESEARCH_ONLY')for(const w of p.witnesses){
        const selected=CS.selected===w.id, color=selected?'#EDF1F5':cfg.path;
        c.lineWidth=selected?1.7:.65;c.setLineDash(w.outcome==='UNKNOWN'?[3,3]:[]);let last=null;
        for(let j=0;j<p.grid.length;j++){
          const T=p.grid[j],row=w.path[j];if(!row||T<=w.activation){last=null;continue;}
          const x=V.X(T),y=V.Y(pp(row[2]/w.w)),past=T<=cut,beyond=T>t.last_close;
          c.strokeStyle=rgba(color,selected ? .8 : (past||beyond ? .035 : .15));
          if(last&&T-last.T===5){c.beginPath();c.moveTo(last.x,last.y);c.lineTo(x,y);c.stroke();}
          if(!past&&!beyond){c.beginPath();c.moveTo(x,V.Y(pp(row[0]/w.w)));c.lineTo(x,V.Y(pp(row[1]/w.w)));c.stroke();}
          points.push([w.id,j,row[0],row[1],row[2]]);last={T,x,y};
        }
      }
      c.setLineDash([]);
      const pa=pp(cRat(t.low)),pb=pp(cRat(t.high)),x0=V.X(t.window_open),x1=V.X(t.window_close),ya=V.Y(pa),yb=V.Y(pb);
      const split=clamp(V.X(cut),x0,x1),top=Math.min(ya,yb),height=Math.abs(ya-yb);
      c.fillStyle=rgba('#8F98A6',.055);c.fillRect(x0,top,split-x0,height);
      if(p.question.active){c.fillStyle=rgba(cfg.path,.12);c.fillRect(split,top,x1-split,height);}
      c.strokeStyle=rgba(cfg.path,.9);c.lineWidth=1.4;c.strokeRect(x0,top,x1-x0,height);
      if(p.question.active&&split>x0&&split<x1){c.setLineDash([3,3]);c.strokeStyle=rgba(cfg.path,.6);c.beginPath();c.moveTo(split,top);c.lineTo(split,top+height);c.stroke();c.setLineDash([]);}
      V.win={pA:pa,pB:pb,t0:t.window_open,t1:t.window_close,col:cfg.path};
      if(p.observed.witness_bar){const b=ctx.D.bars.find(b=>b.t===p.observed.witness_bar[0]);if(b){c.strokeStyle='#DDE9ED';c.lineWidth=1.5;c.strokeRect(V.X(b.t),V.Y(b.h)-3,V.bs,V.Y(b.l)-V.Y(b.h)+6);}}
      CS.drawing={release:r.release_id,history_revision:p.context.history_revision,ids:r.status==='RESEARCH_ONLY'?p.witnesses.map(w=>w.id):[],points,target:t.id,question:p.question.id,
        elapsed:[t.window_open,Math.min(t.window_close,Math.max(t.window_open,cut))],remaining:p.question.active?[p.question.first_close-5,p.question.last_close]:null};
    }
    if(CS.drag){const d=CS.drag;c.setLineDash([4,3]);c.strokeStyle=cfg.path;c.strokeRect(d.x,d.y,d.x1-d.x,d.y1-d.y);c.setLineDash([]);}
  }
  function continuationToolbar(ctx) {
    const b=dom('mode').querySelector('[data-m="continuations"]');if(b){b.hidden=!ICFG.enabled||!TRIAL.continuations;if(!b.hidden&&!b.title){b.title=lbl('FF:CANDIDATE-STATUS','mode_title');b.classList.add('cand');}}
    if(!continuationMode())return;
    const ab=dom('areab');ab.textContent='▭ Область · окно';ab.title='Закрепить физическую область и абсолютное будущее окно';
    dom('ev').innerHTML='';
  }
  root.addEventListener('click',e=>{
    const entry=e.target.closest('[data-c24-cut]');
    if(entry){const cut=Number(entry.dataset.c24Cut);if(CS.history.some(x=>x.cut===cut&&x.release===entry.dataset.c24Release)){st.rp=cut;st.pin=st.hover=null;render(true);}return;}
    const b=e.target.closest('[data-c24]');if(!b)return;
    if(b.dataset.c24==='draw')st.tool=true;
    else if(['question','history'].includes(b.dataset.c24)){CS.detail=b.dataset.c24;st.detPin=true;dom('detg')._k='';}
    else{CS.target=null;CS.packet=null;CS.key=null;CS.error=null;CS.drawing=null;CS.last=null;CS.comparison=null;CS.history=[];CS.selected=null;CS.previous=null;CS.seq++;}
    render(true);
  });
  root.addEventListener('change',e=>{if(e.target.id==='c24case'){CS.selected=e.target.value||null;redraw();}});
  cv.addEventListener('mousedown',e=>{
    if(!continuationMode()||!(st.tool||e.shiftKey))return;const[x,y]=local(e);if(x<0||x>V.plot.w||y<0||y>V.plot.h)return;
    e.stopImmediatePropagation();e.preventDefault();CS.drag={x,y,x1:x,y1:y};
  },true);
  cv.addEventListener('mousemove',e=>{if(!CS.drag)return;const[x,y]=local(e);CS.drag.x1=clamp(x,0,V.plot.w);CS.drag.y1=clamp(y,0,V.plot.h);e.stopImmediatePropagation();redraw();},true);
  window.addEventListener('mouseup',e=>{if(!CS.drag)return;e.stopImmediatePropagation();const d=CS.drag;CS.drag=null;
    try{const ctx=cur(),s=ctx.s,edge=s.side===1?s.idrH:s.idrL,w=s.idrH-s.idrL,u=y=>s.side*(V.P(y)-edge)/w;
      const k0=Math.floor(Math.min(u(d.y),u(d.y1))*10),k1=Math.max(k0+1,Math.ceil(Math.max(u(d.y),u(d.y1))*10));
      const open=Math.max(Math.floor(ctx.obs/5)*5,Math.floor(Math.min(V.T(d.x),V.T(d.x1))/5)*5),end=Math.min(SESS[s.k].end,Math.ceil(Math.max(V.T(d.x),V.T(d.x1))/5)*5);
      pinContinuation([k0,10],[k1,10],open,end,ctx);
    }catch(err){CS.error=err.message;render(true);}
  },true);
  const cFragment=new URLSearchParams(location.hash.slice(1));
  if(ICFG.enabled&&cFragment.get('mode')==='continuations'){TRIAL.continuations=true;st.mode='continuations';}
  function continuationSeed(ctx){
    if(CS.target||!continuationMode()||!ctx.s.conf)return;
    const seed=cFragment.get('cont');if(!seed||CS.seeded)return;CS.seeded=true;
    const [a,b,open,end,created]=seed.split(',').map(Number);
    CS.target={low:[a,10],high:[b,10],first_close:open+5,last_close:end,created_at:created};CS.scene=continuationScene(ctx);
  }

  // ================= «Откаты до обновления» · the candidate DR-LAB-PB-0.1 (operator 2026-10-21) =================
  // meaning/lens/2026-10-21-otkaty-do-obnovleniya/: the construction, its review, the definition and the answer. A view of
  // the existing bounds layout; PB-L occupies its amber R display slot. Accepted BASE/NOW stay separate.
  // One source-bound publication (GET /api/integration/pullbacks, lab/pullbacks24.py) for the family on screen (the same
  // F, N, frame): every member's episodes H -> L -> B with its witness bars, the merged bottoms, the constellations of
  // every scale and today's facts. Before anything is drawn the page checks the release hash, the scene and family, every
  // witness against the accepted family path, every star against its own bars (its vertex, the first update, nothing
  // deeper between, after the activation) and every constellation's members and share against its bundle; a failed check
  // withdraws the number and the drawing together. Stepping by M5 changes only today's facts: the map is the family's
  // history, fixed at its activation, and a pinned historical session stays pinned.
  const PBC = cfg.R, PB_SCALES = [1, 2, 3, 6], PB_KEY = 'drlab.d235.pbscale';
  const PB = { key: null, packet: null, pending: null, error: null, seq: 0, scale: 1, cl: null, verified: 0 };
  try { const k = +localStorage.getItem(PB_KEY); if (PB_SCALES.includes(k)) PB.scale = k; } catch (e) { /* 1 */ }
  {
    const q = new URLSearchParams(location.hash.slice(1)), k = +q.get('pbscale');
    if (PB_SCALES.includes(k)) PB.scale = k;
    // Superseded broad PB overlays cannot replace the approved finite time x SD map.
  }
  // Operator 2026-10-26: the main map of 23.5 is again the final R / X of every session (one star per session, the
  // zones of screen 24); local pullbacks are a separate overlay layer (sweeps235.js). The PB / time x SD map stays off.
  const pullbackMode = () => false;
  // Keep the original star layer on. Compact cell representatives below prevent a catalogue of overlapping episodes.
  function pbRequest(ctx) {
    if (!ctx.F || !ctx.F.N || !ctx.s.conf) return null;
    const cut = sliceOf(ctx), view = st.view === 'conf' ? 'conf' : 'auto', a = st.area, region = a ? [a.k0,a.k1,a.b0,a.b1].map(v=>Number.isFinite(v)?v:null) : null;
    return { cut, view, region, key: [PB.scale,JSON.stringify(region),IS.epoch, A.inst, ctx.D.iso, ctx.s.k, cut, view, st.scope, ctx.F.r.snapshot_id].join('|') };
  }
  function pbPacket(ctx) { const q = pbRequest(ctx); return q && PB.key === q.key ? PB.packet : null; }
  function requestPullbacks(ctx) {
    if (!pullbackMode()) return;
    const q = pbRequest(ctx);
    if (!q || (q.key === PB.key && (PB.packet || PB.error)) || PB.pending === q.key) return;
    const token = ++PB.seq, F = ctx.F;
    PB.key = q.key; PB.packet = null; PB.error = null; PB.pending = q.key; PB.cl = null;
    const args = new URLSearchParams({ instrument: A.inst, session: ctx.s.k, at: q.cut, view: q.view, scope: st.scope, scale: PB.scale });
    if (A.src === 'hist') args.set('date', A.date);
    if (q.region) args.set('region', JSON.stringify(q.region));
    fetch('/api/integration/time-sd?' + args).then(async res => {
      const r = await res.json();
      if (!res.ok) throw Error(r.message || r.error || 'Сервер не ответил');
      if (token !== PB.seq) return;
      if (r.status !== 'OK') throw Error(r.message || r.status);
      await pbVerify(r, q, ctx, F);
      await tsVerify(r, q, ctx, F);
      if (token !== PB.seq) return;
      PB.packet = r; PB.verified++;
    }).catch(e => { if (token === PB.seq) { PB.error = e.message; PB.packet = null; } })
      .finally(() => { if (token === PB.seq) PB.pending = null; redraw(true); });
  }
  function pbBundle(r, est, pred) {
    const f = REVIEW && REVIEW.forms[est], b = (r.contract.bundles || []).find(x => x.estimand === est && pred(parOf(x)));
    if (!b || !f || b.claim_form !== f.id || b.claim.claim_class !== f.claim_class || !(b.admissible_claims || []).includes(f.claim_class)) return null;
    return b;
  }
  // a star and its own bars: the vertex (equal highs, kt neighbours on each side strictly lower), no update before B, the
  // update at B, nothing deeper between H and B, the bottom after the activation
  function pbWitness(pt, w, E) {
    const bars = w.bars, bl = bars[pt.i];
    if (!bl || bl[2] !== pt.v || pt.i <= w.act_i) return 'дно не на своей M5';
    for (const id of pt.episodes) {
      const e = E.get(id);
      if (!e || e.case !== pt.case || e.status !== 'KNOWN' || e.jl !== pt.i || e.L !== pt.v) return 'эпизод точки';
      for (let j = e.a; j <= e.b; j++) if (!bars[j] || bars[j][1] !== e.h) return 'вершина';
      for (let k = 1; k <= e.kt; k++) { const l = bars[e.a - k], r = bars[e.b + k]; if (!l || !r || l[1] >= e.h || r[1] >= e.h) return 'соседи вершины'; }
      for (let j = e.b + 1; j < e.jb; j++) if (!bars[j] || bars[j][1] > e.h) return 'обновление раньше B';
      if (!bars[e.jb] || bars[e.jb][1] <= e.h) return 'нет обновления на B';
      for (let j = e.a + 1; j < e.jb; j++) if (bars[j][2] < pt.v) return 'дно глубже';
      if (pt.i < e.a || pt.i > e.jb) return 'дно вне отрезка H–B';
    }
    return null;
  }
  function pbZoneCheck(r, s) {
    const p = r.proof, zm = p.maps[String(s)], N = p.context.N, pts = p.points.filter(q => q.kt >= s);
    for (const z of zm.zones) {
      const cells = new Set(z.cell_mask.map(c => c[0] + '|' + c[1]));
      const mem = [...new Set(pts.filter(q => cells.has(q.k + '|' + q.b)).map(q => q.case))].sort();
      if (JSON.stringify(mem) !== JSON.stringify(z.members) || z.n_known !== mem.length) return 'состав ' + z.label;
      const b = pbBundle(r, 'EST:PB-ZONE', x => x.zone_id === z.zone_id && x.scale === s);
      const pt = b && b.estimates.find(e => e.value_kind === 'POINT'), bd = b && b.estimates.find(e => e.value_kind === 'BOUNDS');
      if (!pt || pt.numerator !== z.n_known || pt.denominator !== N || (z.n_possible ? !bd || Math.abs(bd.upper - (z.n_known + z.n_possible) / N) > 1e-12 : !!bd)) return 'доля ' + z.label;
    }
    const sb = pbBundle(r, 'EST:PB-SESSIONS', x => x.scale === s), cats = sb && sb.estimates[0].categories;
    if (!cats || cats.reduce((t, c) => t + c.count, 0) !== N || cats.some(c => c.count !== zm.sessions[c.category])) return 'категории сессий';
    return null;
  }
  async function pbVerify(r, q, ctx, F) {
    const p = r.proof, c = p.context;
    if (!r.contract || r.contract.status !== 'CONFORMANT' || reviewFault(r)) throw Error(r.message || 'Нет проверенного выпуска');
    if (c.instrument !== A.inst || c.date !== ctx.D.iso || c.session !== ctx.s.k || c.cut !== q.cut || c.scope !== st.scope) throw Error('Ответ другого среза');
    if (!F || c.family_id !== F.r.family_id || c.snapshot_id !== F.r.snapshot_id || c.view !== F.view || c.N !== F.N) throw Error('Ответ другой семьи или рамки');
    if (c.base_registry_hash !== SC11.registry_hash || c.registry_hash !== REVIEW.registry_hash) throw Error('Другой реестр контракта');
    if (p.definition.version !== 'DR-LAB-PB-0.1' || JSON.stringify(p.definition.scales) !== JSON.stringify(PB_SCALES)) throw Error('Другая версия определения');
    if (await cHash(p) !== r.release_id) throw Error('Данные выпуска подменены');
    if (p.sessions.length !== F.M.length) throw Error('Свидетели — не члены семьи');
    p.sessions.forEach((w, i) => {
      const m = F.M[i];
      if (w.id !== m.id || w.w !== m.w || w.act !== m.act || p.grid[w.act_i] !== m.act) throw Error('Свидетель не совпадает с семьёй: ' + w.id);
      for (let j = 0; j < F.grid.length; j++) {
        const b = w.bars[p.first_i + j], f = m.path[j];
        if ((b == null) !== (f == null) || (b && (b[2] !== f[0] || b[1] !== f[1] || b[3] !== f[2]))) throw Error('Путь свидетеля не совпадает с путём семьи: ' + w.id);
      }
    });
    const W = new Map(p.sessions.map(w => [w.id, w])), E = new Map(p.episodes.map(e => [e.id, e]));
    for (const pt of p.points) { const bad = pbWitness(pt, W.get(pt.case), E); if (bad) throw Error('Точка не подтверждается своими свечами (' + bad + '): ' + pt.case); }
    for (const s of PB_SCALES) { const bad = pbZoneCheck(r, s); if (bad) throw Error('Созвездие не совпадает с публикацией: ' + bad + ' · масштаб ' + s); }
    if(q.region && PB_SCALES.some(s=>!p.marginals[String(s)].some(v=>['k0','k1','b0','b1'].every((k,i)=>v[k]===q.region[i]))))throw Error('Ответ не содержит выбранную область');
    for (const s of PB_SCALES) for (const v of p.marginals[String(s)]) {
      const pts=p.points.filter(pt=>pt.kt>=s&&(v.k0==null||pt.k>=v.k0)&&(v.k1==null||pt.k<v.k1)&&(v.b0==null||pt.b>=v.b0)&&(v.b1==null||pt.b<v.b1));
      const members=[...new Set(pts.map(pt=>pt.case))].sort(), later=new Set(pts.filter(pt=>pt.open+5>q.cut).map(pt=>pt.case)).size;
      const b=pbBundle(r,'EST:PB-REGION',x=>x.scale===s&&['k0','k1','b0','b1'].every(k=>x[k]===v[k])),pt=b?.estimates.find(e=>e.value_kind==='POINT'),bd=b?.estimates.find(e=>e.value_kind==='BOUNDS');
      if(JSON.stringify(members)!==JSON.stringify(v.members)||v.n_known!==members.length||v.earlier+v.later!==members.length||v.later!==later||!pt||pt.numerator!==members.length||pt.denominator!==F.N||(v.n_possible&&(!bd||Math.abs(bd.upper-(members.length+v.n_possible)/F.N)>1e-12))) throw Error('Кластер цены/времени не совпадает с составом сессий');
    }
    // today: the published bars are the visible prefix of this page; every completed episode stands on them
    const T = p.today;
    if (JSON.stringify(todayDirected(ctx, p, T)) !== JSON.stringify(T.bars)) throw Error('Сегодняшние свечи ответа не совпадают с экраном');
    const tw = { bars: T.bars, act_i: p.grid.indexOf(T.act) };
    for (const e of T.episodes) if (e.status === 'KNOWN') {
      const bad = pbWitness({ i: e.jl, v: e.L, case: 'today', episodes: ['t'] }, tw, new Map([['t', Object.assign({}, e, { id: 't', case: 'today' })]]));
      if (bad) throw Error('Сегодняшний эпизод не стоит на свечах: ' + bad);
    }
    return r;
  }
  // today's closed M5 of the block up to the slice, in the frame of the answer (directed ticks)
  function todayDirected(ctx, p, T) {
    const tick = A.day.tick || 0.25, by = new Map(ctx.D.bars.map(b => [b.t + 5, b])), t = v => Math.round(v / tick), d = T.direction, e = T.edge_ticks, out = [];
    for (const Tm of p.grid) {
      if (Tm > T.cut) break;
      const b = by.get(Tm);
      out.push(!b ? null : d === 1 ? [t(b.o) - e, t(b.h) - e, t(b.l) - e, t(b.c) - e] : [e - t(b.o), e - t(b.l), e - t(b.h), e - t(b.c)]);
    }
    return out;
  }
  function pbMst(pts) {
    const n = pts.length, inT = new Uint8Array(n), best = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), segs = [];
    if (!n) return segs;
    best[0] = 0;
    for (let it = 0; it < n; it++) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!inT[i] && (u < 0 || best[i] < best[u])) u = i;
      inT[u] = 1;
      if (from[u] >= 0) segs.push([pts[from[u]][0], pts[from[u]][1], pts[u][0], pts[u][1]]);
      for (let i = 0; i < n; i++) if (!inT[i]) { const d = Math.hypot(pts[u][0] - pts[i][0], pts[u][1] - pts[i][1]); if (d < best[i]) { best[i] = d; from[i] = u; } }
    }
    return segs;
  }
  function pbGeom(ctx, r) {
    const p = r.proof, s = PB.scale, F = ctx.F;
    const key = [V.plot.w, V.plot.h, st.v0, st.v1, V.p0, V.p1].map(v => Math.round(v * 100)).join('|') + '|' + s + '|' + r.release_id;
    if (PB.cl && PB.cl.key === key) return PB.cl;
    const W = new Map(p.sessions.map(w => [w.id, w])), E = new Map(p.episodes.map(e => [e.id, e])), P = new Map(p.points.map(q => [q.id, q]));
    const zones = p.maps[String(s)].zones.map((z, i) => {
      const cells = new Set(z.cell_mask.map(c => c[0] + '|' + c[1]));
      const pts = p.points.filter(q => q.kt >= s && cells.has(q.k + '|' + q.b)).map(q => ({ q, x: V.X(q.open + 2.5), y: V.Y(F.u2p(q.v / W.get(q.case).w)) }));
      const xy = pts.map(o => [o.x, o.y]), kd = xy.length ? kde(xy, 18) : null;
      return { z, i, pts, kd, g1: kd ? iso(kd, 0.22) : [], g2: kd ? iso(kd, 0.6) : [], hit: kd ? iso(kd, 0.2) : [], ln: kd ? iso(kd, 0.35) : [], mst: pbMst(xy) };
    });
    return (PB.cl = { key, zones, W, E, P });
  }
  const pbShare = (z, N) => z.n_possible ? pct(100 * z.n_known / N) + '–' + pct(100 * (z.n_known + z.n_possible) / N) : pct(100 * z.n_known / N);
  const pbRel = (r, i) => r.proof.today.zones[String(PB.scale)][i];
  // A bottom can link to several vertices; only vertices established at this view's scale explain its star.
  const pbLinks = (pt, episodes) => pt.episodes.map(id => episodes.get(id)).filter(e => e && e.kt >= PB.scale);
  function pbHit(x, y) {
    if (!pullbackMode()) return null;
    const ctx = V.ctx, r = pbPacket(ctx);
    if (!r || !ctx.F) return null;
    const G = pbGeom(ctx, r);
    let best = null, bd = 5;
    for (const g of G.zones) for (const o of g.pts) { const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } }
    if (best) {
      const same = new Set(G.zones.flatMap(g => g.pts).filter(o => Math.hypot(o.x - best.x, o.y - best.y) < 2.5).map(o => o.q.case));
      return { k: 'pbpt', id: best.q.id, same: same.size };
    }
    for (const L of V.pbLbl || []) if (x >= L.box[0] && x <= L.box[0] + L.box[2] && y >= L.box[1] && y <= L.box[1] + L.box[3]) return { k: 'pbzone', i: L.i };
    for (const g of G.zones) if (g.hit.length && inLoops(g.hit, x, y)) return { k: 'pbzone', i: g.i };
    return null;
  }
  // ---------- words: only the registered labels of the candidate edition (integration/candidates/registry/90-pullbacks.yaml) ----------
  const PZ = 'EST:PB-ZONE', PS = 'EST:PB-SESSIONS', PT = 'FF:PB-TODAY', PE = 'FF:PB-EPISODE';
  const pbStatus = ctx => !ctx.F || !ctx.F.N ? statusMsg(ctx) : PB.error || 'Собираю эпизоды семьи…';
  // the frame's own words: in a short (and in a break frame of a long) the vertex is a low and the pullback ends at a high
  const pbW = F => { const d = F && F.d0 === -1 ? 'down' : 'up'; return { top: lbl(PE, 'top_' + d), topg: lbl(PE, 'topg_' + d), topgp: lbl(PE, 'topgp_' + d), bot: lbl(PE, 'bot_' + d) }; };
  function pbRelWords(rel, F) {
    const v = rel.visit, cp = rel.completion, w = pbW(F);
    return { clock: lbl(PT, rel.clock), visit: v.state === 'VISITED' ? lbl(PT, 'VISITED', { t: clk(v.close) }) : lbl(PT, v.state === 'UNKNOWN' ? 'VISIT_UNKNOWN' : 'NOT_YET'),
      completion: cp.state === 'COMPLETED' ? lbl(PT, 'COMPLETED', { top: w.top, h: clk(cp.h_open), t: clk(cp.b_close) }) : cp.state === 'IN_ZONE_NOT_UPDATED' ? lbl(PT, 'IN_ZONE_NOT_UPDATED', { top: w.top, h: clk(cp.h_open) }) : lbl(PT, 'NONE') };
  }
  const pbDisplayLabel=z=>z.label.replace(/^L/,'R');
  const pbWin = z => clk(z.time_start) + '–' + clk(z.time_end);
  const pbDate = id => id.slice(3, 7) + '-' + id.slice(7, 9) + '-' + id.slice(9, 11);
  const pbScaleSwitch = () => '<span class="p24-seg sm pbseg" title="' + esc(lbl(PZ, 'scale_title', { k: PB.scale })) + '"><span class="pbsl">' + lbl(PZ, 'scale') + '</span>' +
    PB_SCALES.map(k => '<button data-pbscale="' + k + '" class="' + (PB.scale === k ? 'on' : '') + '">' + k + '</button>').join('') + '</span>';
  function compare24Href(ctx) {
    const q = new URLSearchParams({ inst: A.inst, session: st.session, at: clk(sliceOf(ctx)), scope: st.scope });
    if (A.src === 'hist' && A.date) q.set('date', A.date);
    if (st.view === 'conf') q.set('view', 'conf');
    return 'http://127.0.0.1:8767/24/#' + q;
  }
  function pbPanel(ctx) {
    requestPullbacks(ctx);
    const F = ctx.F, r = pbPacket(ctx), out = [];
    out.push('<div class="p21-h"><span title="' + esc(lbl(PZ, 'head_title')) + '">' + lbl(PZ, 'head') + '</span><span>' + (F ? lbl(PZ, 'frame', null, VW(F)) : '') + '</span></div>');
    if (F) out.push('<div class="p21-note">' + esc(F.cond) + '</div>');
    if (A.src === 'hist') out.push('<div class="p21-note"><a class="pbcompare" data-compare24="1" href="' + esc(compare24Href(ctx)) + '" target="_blank" rel="noopener">Сравнить этот срез с №24 ↗</a></div>');
    out.push('<div class="p21-h second pbctl">' + pbScaleSwitch() + scopeSwitch() + '</div>');
    if (!r) return out.join('') + '<div class="p21-note">' + esc(pbStatus(ctx)) + '</div>';
    const p = r.proof, zm = p.maps[String(PB.scale)], N = p.context.N, sl = sliceOf(ctx), now = () => '<div class="p24-now"><span></span>' + (sl >= F.end ? 'блок закончен' : 'сейчас ' + clk(sl)) + '<span></span></div>';
    if (!zm.zones.length) out.push('<div class="p21-note">' + lbl(PZ, 'none', { need: zm.need }) + '</div>');
    let sep = false;
    zm.zones.forEach((z, i) => {
      if (!sep && z.time_end > sl) { sep = true; out.push(now()); }
      const wd = pbRelWords(pbRel(r, i), F), b = pbBundle(r, PZ, x => x.zone_id === z.zone_id && x.scale === PB.scale);
      const row = '<span class="t"><span><span class="zt">' + pbWin(z) + '</span> <i class="zn" style="color:' + PBC + '">' + z.label + '</i></span>' +
        '<span class="p21-sub">' + lbl(PZ, 'sub', { band: band(z.price_low, z.price_high), clock: wd.clock }) + '</span>' +
        '<span class="p21-sub">' + lbl(PT, 'row') + ': ' + esc(wd.visit) + ' · ' + esc(wd.completion) + '</span></span><b class="zp">' + (b ? pbShare(z, N) : '—') + '</b>';
      let html = link({ k: 'pbzone', i }, row, 'mc' + (pbRel(r, i).clock === 'PAST' ? ' zst-IMPOSSIBLE' : ''), null, b ? b.claim.statement_ru : '');
      if (b) html = html.replace('data-l21=', 'data-bundle="' + b.id + '" data-edition="' + REVIEW.edition + '" data-l21=');
      out.push(html);
    });
    if (!sep && zm.zones.length) out.push(now());
    const sb = pbBundle(r, PS, x => x.scale === PB.scale);
    if (sb) for (const cat of sb.estimates[0].categories) out.push('<div class="p21-link dim" data-bundle="' + sb.id + '" data-edition="' + REVIEW.edition + '" title="' + esc(sb.claim.statement_ru) + '">' + prow(lbl(PS, cat.category), pct(100 * cat.count / N)) + '</div>');
    out.push('<div class="p21-note">' + lbl(PZ, 'note') + '</div>');
    out.push(pbTodayHtml(r, F));
    return out.join('');
  }
  function pbTodayHtml(r, F) {
    const T = r.proof.today, s = PB.scale, u = v => sd(v / T.w), w = pbW(F);
    const done = T.episodes.filter(e => e.status === 'KNOWN' && e.kt >= s), wait = T.episodes.filter(e => e.status === 'NOT_YET' && e.kt >= s && e.L != null);
    const e1 = done.length ? done.reduce((a, b) => b.b_close > a.b_close ? b : a) : null, e2 = wait.length ? wait.reduce((a, b) => b.h_open > a.h_open ? b : a) : null;
    const s1 = e1 ? lbl(PT, 'today_done', { n: done.length, bot: w.bot, top: w.top, l: u(e1.L), lt: clk(e1.l_open), h: u(e1.h), bt: clk(e1.b_close) }) : lbl(PT, 'today_none');
    const s2 = e2 ? lbl(PT, 'today_wait', { top: w.top, bot: w.bot, h: u(e2.h), ht: clk(e2.h_open), l: u(e2.L), lt: clk(e2.l_open) }) : '';
    return '<div class="p21-h second"><span title="' + esc(lbl(PT, 'k', { act: clk(T.act) })) + '">' + lbl(PT, 'today_head', { scale: s }) + '</span></div><div class="p21-note">' + esc(s1) + '</div>' + (s2 ? '<div class="p21-note">' + esc(s2) + '</div>' : '');
  }
  function pbInspector(ctx, h) {
    const r = pbPacket(ctx);
    if (!r) return '<div class="ih">' + lbl(PZ, 'head') + '</div><div class="is">' + esc(pbStatus(ctx)) + '</div>';
    const p = r.proof, N = p.context.N, G = pbGeom(ctx, r), F = ctx.F;
    if(h?.k==='pbunk')return pbUnknownHtml(ctx);
    if (h && (h.k === 'pbpcell' || h.k === 'pbtcell' || h.k === 'pbarea')) return pbRegionInspector(ctx, h);
    if (h && h.k === 'pbzone') {
      const z = p.maps[String(PB.scale)].zones[h.i];
      if (!z) return '';
      const wd = pbRelWords(pbRel(r, h.i), F), ww = pbW(F);
      return '<div class="ih">' + lbl(PZ, 'zone_head', { label: pbDisplayLabel(z), window: pbWin(z), band: band(z.price_low, z.price_high) }) + '</div>' +
        '<div class="is"><b class="big">' + pbShare(z, N) + '</b> ' + lbl(PZ, 'zone_share', { yes: z.n_known, N, topg: ww.topg }) + '</div>' +
        (z.n_possible ? '<div class="is">' + lbl(PZ, 'zone_unknown', { unknown: z.n_possible }) + '</div>' : '') +
        '<div class="is">' + lbl(PZ, 'zone_more', { episodes: z.n_episodes, points: z.n_points, scale: PB.scale }) + '</div>' +
        '<div class="is">' + lbl(PT, 'row') + ': ' + esc(wd.clock) + ' · ' + esc(wd.visit) + ' · ' + esc(wd.completion) + '</div>' +
        '<div class="is k">' + lbl(PZ, 'zone_click') + '</div>';
    }
    if (h && h.k === 'pbpt') {
      const pt = G.P.get(h.id);
      if (!pt) return '';
      const w = G.W.get(pt.case), u = v => sd(v / w.w), episodes = pbLinks(pt, G.E), ww = pbW(F);
      const lines = ['<b>' + lbl(PE, 'head', { date: w.date.split('-').reverse().join('.') }) + '</b>' + (h.same > 1 ? ' <span class="k">' + lbl(PE, 'same', { n: h.same - 1 }) + '</span>' : '')];
      lines.push(lbl(PE, 'L', { bot: ww.bot, sd: u(pt.v), t: clk(pt.open) + '–' + clk(pt.open + 5) }));
      for (const e of episodes) {
        lines.push('<span class="k" data-pb-episode="' + esc(e.id) + '">' + lbl(PE, 'H', { top: ww.top, sd: u(e.h), t: clk(e.h_open) + '–' + clk(e.h_open + 5) }) + '</span>');
        lines.push(lbl(PE, 'B', { topg: ww.topg, t: clk(e.b_close - 5) + '–' + clk(e.b_close), c: clk(e.b_close) }) + ' · <span class="k">' + lbl(PE, 'gap', { m: e.b_close - pt.open - 5 }) + '</span>');
        lines.push('<span data-pb-dr-for="' + esc(e.id) + '">' + lbl(PE, 'dr_' + e.dr, { t: w.brk != null ? clk(w.brk) : '' }) + '</span>');
      }
      if (episodes.length > 1) lines.push('<span class="k">' + lbl(PE, 'links', { n: episodes.length, topgp: ww.topgp }) + '</span>');
      lines.push('<span class="k">' + lbl(PE, 'scale', { top: ww.top, k: pt.kt }) + '</span>');
      lines.push('<span class="k">' + lbl(PE, 'now', { t: clk(sliceOf(ctx)) }) + '</span>');
      return lines.join('<br>');
    }
    return '<div class="ih">' + lbl(PZ, 'head') + ' · ' + lbl(PZ, 'scale') + ' ' + PB.scale + '</div><div class="is">' + esc(F ? F.cond : '') + '</div><div class="is k">' + lbl(PZ, 'note') + '</div>';
  }
  // window 1: a constellation's sessions (each with its bottom and its update), or every episode of one session
  function pbDetail(ctx, o) {
    const r = pbPacket(ctx);
    if (!r) return { head: lbl(PZ, 'head'), body: '<div class="p21-note">' + esc(pbStatus(ctx)) + '</div>' };
    const p = r.proof, N = p.context.N, G = pbGeom(ctx, r);
    if(o?.k==='pbunk')return {head:'Не распределено по координатам',body:pbUnknownHtml(ctx)};
    if (o && ['pbpcell','pbtcell','pbarea'].includes(o.k)) return {head:'L · откаты до обновления',body:pbRegionInspector(ctx,o)};
    if (o && o.k === 'pbzone' && p.maps[String(PB.scale)].zones[o.i]) {
      const z = p.maps[String(PB.scale)].zones[o.i], cells = new Set(z.cell_mask.map(c => c[0] + '|' + c[1])), first = new Map();
      for (const q of p.points) if (q.kt >= PB.scale && cells.has(q.k + '|' + q.b) && !first.has(q.case)) first.set(q.case, q);
      const rows = z.members.map(id => { const q = first.get(id), e = pbLinks(q, G.E)[0]; return '<div class="pbep pbrow" data-pbpt="' + esc(q.id) + '"><span>' + esc(pbDate(id)) + '</span><b>L ' + clk(q.open) + ' · B ' + clk(e.b_close) + '</b></div>'; }).join('');
      return { head: lbl(PZ, 'win_head', { label: pbDisplayLabel(z) }), body: dRow(lbl(PZ, 'win_share'), pbShare(z, N)) + dRow(lbl(PZ, 'win_window'), pbWin(z) + ' · ' + band(z.price_low, z.price_high) + ' SD') +
        '<div class="p21-note">' + lbl(PZ, 'win_cells', { n: z.cell_mask.length }) + ' · ' + lbl(PZ, 'win_apex', { d: z.apex_D }) + '</div>' +
        '<div class="pblist"><div class="pbep k"><span>' + lbl(PZ, 'win_members') + '</span></div>' + rows +
        (z.possible.length ? '<div class="pbep k"><span>' + lbl(PZ, 'win_possible') + '</span></div><div class="p21-note">' + z.possible.map(id => esc(pbDate(id))).join(', ') + '</div>' : '') + '</div>' };
    }
    if (o && o.k === 'pbpt' && G.P.get(o.id)) {
      const pt = G.P.get(o.id), w = G.W.get(pt.case), u = v => sd(v / w.w), mine = new Set(pbLinks(pt, G.E).map(e => e.id));
      const dr = w.oppv == null ? lbl(PE, 'dr_NA') : w.brk != null ? lbl(PE, 'dr_broken', { t: clk(w.brk) }) : w.brk_known ? lbl(PE, 'dr_held', { end: clk(p.context.end) }) : lbl(PE, 'dr_unknown');
      const rows = p.episodes.filter(e => e.case === pt.case && e.kt >= PB.scale).map(e => '<div class="pbep' + (mine.has(e.id) ? ' on' : '') + '" title="' + esc('H ' + u(e.h) + (e.status === 'KNOWN' ? ' · L ' + u(e.L) : '') + ' SD') + '"><span>' +
        clk(e.h_open) + (e.status === 'KNOWN' ? ' → ' + clk(e.l_open) : '') + (e.b_close != null ? ' → ' + clk(e.b_close) : '') + '</span><b>' + lbl(PE, e.status) + ' · ' + lbl(PE, 'win_scale', { k: e.kt }) + '</b></div>').join('');
      return { head: lbl(PE, 'win_head', { date: w.date.split('-').reverse().join('.') }), body: '<div class="p21-note">' + lbl(PE, 'win_act', { t: clk(w.act), dr }) + '</div><div class="pblist"><div class="pbep k"><span>' + lbl(PE, 'win_cols') + '</span></div>' + rows + '</div>' };
    }
    return { head: lbl(PZ, 'head'), body: '<div class="p21-note">' + esc(lbl(PZ, 'head_title')) + '</div><div class="p21-note">' + esc(lbl(PZ, 'scale_title', { k: PB.scale })) + '</div>' + dRow('выпуск', r.release_id.slice(0, 12)) };
  }
  // window 2: the same episodes at every scale (the review: compare scales, the episodes keep their identity)
  function pbScalesHtml(r) {
    const p = r.proof, N = p.context.N;
    return '<div class="pblist">' + PB_SCALES.map(k => {
      const zm = p.maps[String(k)], top = zm.zones.reduce((a, z) => !a || z.n_known > a.n_known ? z : a, null), c = zm.sessions;
      return '<div class="pbsc' + (k === PB.scale ? ' on' : '') + '" data-pbscale="' + k + '">' + dRow(lbl(PS, 'scale_row', { k }), top ? top.label + ' ' + pbShare(top, N) : '—') +
        '<div class="p21-note">' + lbl(PS, 'scale_note', { n: zm.zones.length, in: pct(100 * c.IN_ZONES / N), unk: pct(100 * c.UNKNOWN / N), e: zm.episodes }) + '</div></div>';
    }).join('') + '</div>';
  }
  // window 3: the bottoms of this scale by cell (0,1 SD × 15 min, sessions per cell), the constellations outlined
  function pbHeat(id, ctx, r) {
    const K = cardCanvas(id);
    if (!K) return;
    const { c, W, H } = K, p = r.proof, F = ctx.F, s = PB.scale, L = 30, T = 4, B = 16, Rm = 4, cnt = new Map();
    for (const q of p.points) if (q.kt >= s) { const key = q.k + '|' + q.b; if (!cnt.has(key)) cnt.set(key, new Set()); cnt.get(key).add(q.case); }
    if (!cnt.size) return;
    const ks = [...cnt.keys()].map(k => +k.split('|')[0]).sort((a, b) => a - b);
    const k0 = ks[Math.floor(0.03 * (ks.length - 1))], k1 = ks[Math.ceil(0.97 * (ks.length - 1))] + 1, mx = Math.max(...[...cnt.values()].map(v => v.size));
    const cw = (W - L - Rm) / F.nb, rh = (H - T - B) / Math.max(1, k1 - k0), X = b => L + b * cw, Y = k => T + (k1 - 1 - k) * rh;
    for (const [key, set] of cnt) { const [k, b] = key.split('|').map(Number); if (k < k0 || k >= k1) continue; c.fillStyle = rgba(PBC, 0.18 + 0.82 * Math.pow(set.size / mx, 0.7)); c.fillRect(X(b) + 0.5, Y(k) + 0.25, Math.max(1, cw - 1), Math.max(1, rh - 0.5)); }
    for (const z of p.maps[String(s)].zones) {
      const set = new Set(z.cell_mask.map(([k, b]) => k + '|' + b));
      c.strokeStyle = rgba(PBC, 0.95); c.lineWidth = 1; c.beginPath();
      for (const [k, b] of z.cell_mask) {
        if (k < k0 || k >= k1) continue;
        const x0 = X(b), x1 = X(b + 1), y0 = Y(k), y1 = Y(k) + rh;
        if (!set.has((k + 1) + '|' + b)) { c.moveTo(x0, y0); c.lineTo(x1, y0); }
        if (!set.has((k - 1) + '|' + b)) { c.moveTo(x0, y1); c.lineTo(x1, y1); }
        if (!set.has(k + '|' + (b - 1))) { c.moveTo(x0, y0); c.lineTo(x0, y1); }
        if (!set.has(k + '|' + (b + 1))) { c.moveTo(x1, y0); c.lineTo(x1, y1); }
      }
      c.stroke();
    }
    const xs = X((sliceOf(ctx) - F.f) / 15);
    if (xs > L && xs < W - Rm) { c.strokeStyle = 'rgba(209,212,220,.5)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(xs, T); c.lineTo(xs, H - B); c.stroke(); c.setLineDash([]); }
    c.font = '10px ' + FONT; c.fillStyle = C.text3; c.textBaseline = 'middle'; c.textAlign = 'right';
    c.fillText(sd(k1 / 10), L - 4, T + 4); c.fillText(sd(k0 / 10), L - 4, H - B - 4);
    c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(clk(F.f), L, H - B + 3); c.textAlign = 'right'; c.fillText(clk(F.end), W - Rm, H - B + 3); c.textAlign = 'left';
  }
  // the «↺» frame: the candles, the box and the constellations whose window has not passed (as the accepted view does)
  function pbRange(ctx, lo, hi) {
    const r = pbPacket(ctx), F = ctx.F;
    if (!r || !F) return [lo, hi];
    r.proof.maps[String(PB.scale)].zones.forEach((z, i) => {
      if (pbRel(r, i).clock === 'PAST') return;
      const a = F.u2p(z.price_low / 10), b = F.u2p(z.price_high / 10); lo = Math.min(lo, a, b); hi = Math.max(hi, a, b);
    });
    return [lo, hi];
  }
  // the toolbar keeps its accepted width (SWPC-1.1 W01: the cut is never hidden): the view's own button stands only while the
  // view is open (the area button gives way to it); it is entered from its row in the panel or by switching the trial on
  function pbToolbar(F) {
    const b=dom('mode').querySelector('[data-m="pullbacks"]');if(b)b.hidden=true;
    dom('areab').hidden=false;
    if(pullbackMode()){const role=dom('ev').querySelector('.evc');if(role)role.title=lbl(PZ,'head_title');}
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-pbscale]');
    if (!b || !pullbackMode()) return;
    PB.scale = +b.dataset.pbscale; PB.cl = null; st.pin = st.hover = null;
    try { localStorage.setItem(PB_KEY, String(PB.scale)); } catch (x) { /* not kept */ }
    dom('detg')._k = ''; render(true);
  });
  det.addEventListener('mouseover', e => { const el = e.target.closest('[data-pbpt]'); if (!el || !pullbackMode()) return; st.hover = { k: 'pbpt', id: el.dataset.pbpt, same: 1 }; st.fromDet = true; redraw(); });
  // windows 2 and 3 of the six (panel.js::details): the scales and the bottoms by cell; false = not this view
  function pbCards(g, ctx) {
    const pr = pullbackMode() && pbPacket(ctx);
    if (!pr) return false;
    const cards = g.querySelectorAll('.dcard');
    cards[1].innerHTML = '<div class="dt" style="color:'+cfg.R+'">'+ctx.F.names.R+' R · цена × время</div><canvas id="dcL"></canvas>';
    pbHeat('dcL', ctx, pr);
    drawHeat('dcX',ctx.F,ctx,'X');
    return true;
  }
  // the entry from the accepted view: one row of the candidates' place in the panel (integration.js::candidatePanel)
  function pbEntry() { return ''; }

  // A typed drawing adapter, never a replacement of the accepted family. R is only the existing amber layout slot.
  // Its data/passports are PB-L; X stays FINAL-X. BASE/NOW, order and level questions retain the original F.
  function pbMapContext(ctx) {
    if (!pullbackMode() || !ctx.F) return ctx;
    requestPullbacks(ctx);
    const r=pbPacket(ctx), F=ctx.F, key=r && r.release_id+'|'+PB.scale;
    if (PB.model?.key===key && PB.model.base===F) return {...ctx,F:PB.model.F};
    const W=new Map((r?.proof.sessions||[]).map(w=>[w.id,w])), mi=new Map(F.M.map((m,i)=>[m.id,i]));
    const pts=(r?.proof.points||[]).filter(q=>q.kt>=PB.scale).map(q=>({ev:'R',i:mi.get(q.case),m:F.M[mi.get(q.case)],pbid:q.id,t:q.open,k:q.k,b:q.b,p:F.u2p(q.v/W.get(q.case).w)}));
    const count=axis=>{const m=new Map();for(const q of pts){if(!m.has(q[axis]))m.set(q[axis],new Set());m.get(q[axis]).add(q.m.id);}return new Map([...m].map(([k,v])=>[k,v.size]));};
    const zm=r?.proof.maps[String(PB.scale)], zones=(zm?.zones||[]).map(z=>({...z,label:z.label.replace(/^L/,'R'),event_id:'R',n_zone:z.n_known,p_snapshot:z.n_known/F.N}));
    const zcell=new Map();zones.forEach((z,i)=>z.cell_mask.forEach(([k,b])=>zcell.set(k+'|'+b,i)));
    const cells=new Map();for(const q of pts){const key=q.k+'|'+q.b;if(!cells.has(key))cells.set(key,{k:q.k,b:q.b,list:[]});const ids=cells.get(key).list;if(!ids.includes(q.i))ids.push(q.i);}
    const D={event_id:'PB_L',pts,cells,P:count('k'),T:count('b'),known:new Set(pts.map(q=>q.m.id)).size,unknown:zm?.sessions.UNKNOWN||0,none:zm?.sessions.NONE||0};
    const view={...F,_pb:r||{loading:true},_cl:null,ev:{...F.ev,R:D},zones:{...F.zones,R:{zones,unknown_count:0,no_event_count:0}},zcell:{...F.zcell,R:zcell},names:{...F.names},what:{...F.what,R:'Дна локальных откатов до обновления'}};
    PB.model={key,base:F,F:view};
    return {...ctx,F:view};
  }
  // Draw the WHOLE published zone, not just the anchor's 3x3 neighbourhood. The anchor names the zone; it is not its mask.
  // One actual witness per occupied M5 x 0.1-IDR cell removes coincident stars without deleting a zone's other lobes.
  // The representative is an observed bottom nearest the cell's mean, never an invented price/time coordinate.
  function pbCloudContext(ctx) {
    const F=ctx.F;
    if(!F?._pb?.proof)return ctx;
    if(PB.model.cloud)return {...ctx,F:PB.model.cloud};
    const points=[];
    F.zones.R.zones.forEach(z=>{
      const cells=new Set(z.cell_mask.map(c=>c.join('|'))),groups=new Map();
      for(const q of F.ev.R.pts){
        if(!cells.has(q.k+'|'+q.b))continue;
        const key=q.k+'|'+q.t;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);
      }
      for(const qs of groups.values()){
        const mean=qs.reduce((n,q)=>n+q.p,0)/qs.length;
        const q=qs.slice().sort((a,b)=>Math.abs(a.p-mean)-Math.abs(b.p-mean)||a.pbid.localeCompare(b.pbid))[0];
        points.push(q);
      }
    });
    PB.model.cloud={...F,_cl:null,ev:{...F.ev,R:{...F.ev.R,pts:points}}};
    return {...ctx,F:PB.model.cloud};
  }
  function pbProjectionContext(ctx) {
    const F=ctx.F;
    if(!F?._pb?.proof)return ctx;
    const last=new Map();
    for(const q of F.ev.R.pts){const k=q.m.id+'|'+q.k,old=last.get(k);if(!old||q.t>old.t)last.set(k,q);}
    // A case is earlier only when ALL its established bottoms in this price band are past the cut.
    return {...ctx,F:{...F,ev:{...F.ev,R:{...F.ev.R,pts:[...last.values()]}}}};
  }
  // The time hill describes all of a zone's history, not the compact on-chart glyphs.
  // One case contributes at most one Gaussian vote at any clock time, however many local cycles it has there.
  function pbBandHills(F) {
    if(PB.model?.F===F && PB.model.hills)return PB.model.hills;
    const hills=F.zones.R.zones.map((z,i)=>{
      const cells=new Set(z.cell_mask.map(([k,b])=>k+'|'+b)),byCase=new Map();
      for(const q of F.ev.R.pts)if(cells.has(q.k+'|'+q.b)){
        if(!byCase.has(q.m.id))byCase.set(q.m.id,new Set());byCase.get(q.m.id).add(q.t+2.5);
      }
      const all=[...byCase.values()].flatMap(s=>[...s]);if(!all.length)return null;
      const sig=7,t0=Math.min(...all)-3*sig,t1=Math.max(...all)+3*sig,pts=[];
      let pk=0,pkT=t0;
      for(let t=t0;t<=t1+0.01;t+=1.5){
        let d=0;for(const times of byCase.values()){let best=0;for(const u of times)best=Math.max(best,Math.exp(-((t-u)*(t-u))/(2*sig*sig)));d+=best;}
        pts.push([t,d]);if(d>pk){pk=d;pkT=t;}
      }
      const bs=z.cell_mask.map(c=>c[1]);
      return {z,i,pts,pk,pkT,b0:Math.min(...bs),b1:Math.max(...bs)+1,cases:byCase.size};
    });
    if(PB.model?.F===F)PB.model.hills=hills;
    return hills;
  }
  function pbVisualHover(h) {
    if (!h) return h;
    if (h.k==='pbzone') return {...h,k:'zone',ev:'R'};
    if (h.k==='pbpcell') return {...h,k:'pcell',ev:'R'};
    if (h.k==='pbtcell') return {...h,k:'tcell'};
    if (h.k==='pbarea') return {...h,k:'area'};
    if (h.k==='pbpt') {const q=PB.model?.F.ev.R.pts.find(q=>q.pbid===h.id);return q?{...h,k:'pt',ev:'R',i:q.i,q}:h;}
    return h;
  }
  function pbSemanticHit(h) {
    if (!pullbackMode() || !h) return h;
    if (h.k==='zone'&&h.ev==='R') return {...h,k:'pbzone'};
    if (h.k==='pcell'&&h.ev==='R') return {...h,k:'pbpcell'};
    if (h.k==='tcell') return {...h,k:'pbtcell'};
    if (h.k==='unk') return {...h,k:'pbunk'};
    if (h.k==='area'&&st.area?.ev!=='X') return {...h,k:'pbarea'};
    if (h.k==='pt'&&h.q?.pbid) return {k:'pbpt',id:h.q.pbid,same:new Set(h.same).size,ev:'R'};
    return h;
  }
  function pbRegion(r, bounds, time) {
    if(!r?.proof)return null;
    const f=r.proof.context.formed,b0=time?(time[0]-f)/15:null,b1=time?(time[1]-f)/15:null;
    const k0=Number.isFinite(bounds?.[0])?bounds[0]:null,k1=Number.isFinite(bounds?.[1])?bounds[1]:null;
    return r.proof.marginals[String(PB.scale)].find(v=>v.k0===k0&&v.k1===k1&&v.b0===b0&&v.b1===b1)||null;
  }
  function pbPassport(r, est, values, pred) {
    const b=r?.proof&&pbBundle(r,est,pred), v=b?.estimates.find(e=>e.value_kind==='POINT'), bd=b?.estimates.find(e=>e.value_kind==='BOUNDS');
    return {candidate:true,estimand:est,event_id:'PB_L',pct:v?100*v.value:null,pctHi:bd?100*bd.upper:null,
      yes_count:v?.numerator||0,unknown_count:values?.n_possible||0,N:r?.proof?.context.N||0,phrase:b?.claim.statement_ru||'Число ещё не опубликовано',horizon:'после собственной активации до конца блока',bundle:b};
  }
  function pbRegionPass(F,bounds,time,outframe) {
    const r=F._pb;
    let v=pbRegion(r,bounds,time);
    // The off-frame mass is a UNION of sessions, never a sum of overlapping price bins.
    if(!v&&outframe&&r?.proof){
      const ks=r.proof.points.filter(p=>p.kt>=PB.scale).map(p=>p.k);
      if(bounds[0]<=Math.min(...ks))v=pbRegion(r,[null,bounds[1]],null);
      else if(bounds[1]>Math.max(...ks))v=pbRegion(r,[bounds[0],null],null);
    }
    return pbPassport(r,'EST:PB-REGION',v,p=>p.scale===PB.scale&&v&&['k0','k1','b0','b1'].every(k=>p[k]===v[k]));
  }
  function pbZonePass(F,z) {return pbPassport(F._pb,PZ,z,p=>p.scale===PB.scale&&p.zone_id===z.zone_id);}
  function pbUnknownHtml(ctx) {
    const r=pbPacket(ctx),F=ctx.F;if(!r||!F)return '<div class="is">'+esc(pbStatus(ctx))+'</div>';
    const b=pbBundle(r,PS,p=>p.scale===PB.scale);
    let out='<div class="ih">Не распределено по координатам</div>';
    if(b)for(const c of b.estimates[0].categories.filter(c=>c.category==='UNKNOWN'||c.category==='NONE'))out+='<div class="is" data-pb-category="'+c.category+'">R · '+lbl(PS,c.category)+' · '+pct(100*c.count/F.N)+'</div>';
    const x=undPass(F,'X','BOTH');
    return out+'<div class="is">X · не определено / нет периода · '+ppTxt(x)+'</div>';
  }
  function pbRegionInspector(ctx,h) {
    const r=pbPacket(ctx),F=pbMapContext(ctx).F,a=h.k==='pbarea'?st.area:h;
    const bounds=a?.k0!=null?[a.k0,a.k1]:null,time=a?.b0!=null?[F.f+15*a.b0,F.f+15*a.b1]:null,v=pbRegion(r,bounds,time),p=pbRegionPass(F,bounds,time);
    const title=(bounds?band(...bounds)+' SD':'')+(bounds&&time?' · ':'')+(time?clk(time[0])+'–'+clk(time[1]):'');
    const clock=v?'<div class="is">'+v.earlier+' сессий: все установленные дна здесь уже позади по часам; '+v.later+' — есть дно позже среза</div>':'';
    let html='<div class="ih">R · откаты до обновления · '+title+'</div><div class="is"><b class="big">'+ppTxt(p)+'</b></div><div class="is">'+esc(p.phrase)+'</div>'+clock;
    if(h.k==='pbtcell'||h.k==='pbpcell'||h.k==='pcell'){
      const n=areaCount(ctx.F,'X',{k0:bounds?.[0]??-Infinity,k1:bounds?.[1]??Infinity,b0:h.b0,b1:h.b1}),x=evPass(ctx.F,'X','price_time',bounds,time,n);
      html+='<div class="is" style="color:'+cfg.X+'">X · конечное продолжение · '+ppTxt(x)+'</div>';
    }
    return html+'<div class="is k">R — любой завершённый локальный откат, X — единственный конечный экстремум. Одна сессия может дать R в нескольких окнах; это не доли двух противоположных исходов.</div>';
  }
  function pbJointXTip(ctx,h) {
    const F=ctx.F,z=F.zones.X?.zones[h.i];
    if(!z)return '';
    const p=zonePass(F,'X',z),s=zoneStatus(F,ctx,'X')[h.i],time=[z.time_start,z.time_end],mc=pbMapContext(ctx).F,l=pbRegionPass(mc,null,time);
    return '<div class="ih" style="color:'+cfg.X+'">'+z.label+' · конечное продолжение X · '+pbWin(z)+'</div><div class="is">'+band(z.price_low,z.price_high)+' SD</div><div class="ibig">'+ppTxt(p)+'</div><div class="is">'+esc(p.phrase)+'</div>'+winLine(F,ctx,'X',s,...time,zoneClock(F,ctx,'X')[h.i])+'<div class="is" style="color:'+cfg.R+'">R · хотя бы один откат в этом окне времени: '+ppTxt(l)+'</div>';
  }
  function pbAreaHtml(ctx) {
    const F=pbMapContext(ctx).F,a=st.area,bb=isFinite(a.k0)?[a.k0,a.k1]:null,tt=a.b0!=null?[F.f+15*a.b0,F.f+15*a.b1]:null,p=pbRegionPass(F,bb,tt);
    const name=(bb?band(...bb)+' SD':'')+(bb&&tt?' · ':'')+(tt?clk(tt[0])+'–'+clk(tt[1]):'');
    let row=link({k:'pbarea',part:'band'},prow('<i style="color:'+cfg.R+'">R</i> откаты в области',ppTxt(p)), '',null,p.phrase);
    if(p.bundle)row=row.replace('data-l21=','data-bundle="'+p.bundle.id+'" data-edition="'+REVIEW.edition+'" data-l21=');
    return '<div class="p21-h second p24-sel">Выбранная область <span><button class="p24-x" data-clear="area" title="Снять выбор (Esc)">✕</button></span></div><div class="p21-note"><b style="color:#D1D4DC;font-weight:600">'+esc(name)+'</b></div>'+row;
  }
  function pbCombinedZones(ctx) {
    requestPullbacks(ctx);
    const F=ctx.F,r=pbPacket(ctx),out=['<div class="p21-h second"><span>Зоны по времени</span>'+scopeSwitch()+'</div>'];
    out.push('<a data-compare24="1" href="'+esc(compare24Href(ctx))+'" target="_blank" rel="noopener" hidden>№24 ↗</a>');
    if(!r)out.push('<div class="p21-note">R · '+esc(pbStatus(ctx))+'</div>');
    const rows=(r?r.proof.maps[String(PB.scale)].zones.map((z,i)=>({ev:'L',z,i})):[]).concat((F.zones.X?.zones||[]).map((z,i)=>({ev:'X',z,i})));
    rows.sort((a,b)=>a.z.time_start-b.z.time_start||b.z.p_snapshot-a.z.p_snapshot);
    let sep=false;const sl=sliceOf(ctx);
    for(const {ev,z,i} of rows){
      if(!sep&&z.time_end>sl){sep=true;out.push('<div class="p24-now"><span></span>сейчас '+clk(sl)+'<span></span></div>');}
      if(ev==='L'){
        const b=pbBundle(r,PZ,p=>p.scale===PB.scale&&p.zone_id===z.zone_id),wd=pbRelWords(pbRel(r,i),F);
        let row=link({k:'pbzone',i,ev:'R'},'<span class="t"><span><span class="zt">'+pbWin(z)+'</span> <i class="zn" style="color:'+cfg.R+'">'+pbDisplayLabel(z)+'</i></span><span class="p21-sub">'+band(z.price_low,z.price_high)+' SD · '+esc(wd.clock)+'</span></span><b class="zp">'+(b?pbShare(z,F.N):'—')+'</b>','mc',null,b?.claim.statement_ru||'');
        if(b)row=row.replace('data-l21=','data-bundle="'+b.id+'" data-edition="'+REVIEW.edition+'" data-l21=');out.push(row);
      }else{
        const p=zonePass(F,'X',z),status=zoneStatus(F,ctx,'X')[i],paint=zonePaint(F,ctx,'X',z,status);
        out.push(link({k:'zone',ev:'X',i},'<span class="t"><span><span class="zt">'+pbWin(z)+'</span> <i class="zn" style="color:'+cfg.X+'">'+pbDisplayLabel(z)+'</i></span><span class="p21-sub">'+lbl('EST:B-ZONE-X','sub',{band:band(z.price_low,z.price_high),status:zstOf(F,ctx,z,status)})+'</span></span><b class="zp" style="color:'+paint.text+'">'+ppTxt(p)+'</b>','mc zst-'+status,p,plainTitle(p)));
      }
    }
    if(r){
      const sb=pbBundle(r,PS,p=>p.scale===PB.scale);
      if(sb)for(const c of sb.estimates[0].categories)out.push('<div class="p21-link dim" data-bundle="'+sb.id+'" data-edition="'+REVIEW.edition+'">'+prow('<i style="color:'+cfg.R+'">R</i> '+lbl(PS,c.category),pct(100*c.count/F.N))+'</div>');
      out.push('<div class="p21-note">R · '+lbl(PZ,'note')+'</div>');
    }
    if(F.zones.X){const p=resPass(F,'X');out.push(link({k:'evrow',ev:'X'},prow(lbl('EST:B-ZONE-RESIDUAL-X','row',{ev:'<i style="color:'+cfg.X+'">X</i>'}),ppTxt(p)),'dim',p,plainTitle(p)));}
    if(F.ev.X.unknown+F.ev.X.none){const p=undPass(F,'X','BOTH');out.push(link({k:'evrow',ev:'X'},prow(lbl(p.estimand,'row',{ev:'X'}),ppTxt(p)),'dim',p,plainTitle(p)));}
    return out.join('');
  }

  // Approved plan 22.10: one time x SD table, finite local cores and peak-cell projections.
  // Rendering functions keep their existing geometry. Every new number has an EST:TS-* bundle and exact region.
  const tsData = ctx => pbPacket(ctx)?.proof.time_sd || null;
  const tsLabel = key => lbl('EST:TS-CORE-R', key);
  const tsFields = ['k0','k1','b0','b1'];
  const tsSame = (a,b) => tsFields.every(k=>a[k]===b[k]);
  const tsBox = (bounds,time,F) => ({k0:Number.isFinite(bounds?.[0])?bounds[0]:null,k1:Number.isFinite(bounds?.[1])?bounds[1]:null,
    b0:time?(time[0]-F.f)/15:null,b1:time?(time[1]-F.f)/15:null});
  const tsInside = (q,v) => (v.k0==null||q.k>=v.k0)&&(v.k1==null||q.k<v.k1)&&(v.b0==null||q.b>=v.b0)&&(v.b1==null||q.b<v.b1);
  const tsMember = (z,q) => z.cell_mask.some(([k,b])=>q.k===k&&q.b===b);
  const TS_TRACE = [];

  async function tsVerify(r,q,ctx,F) {
    const p=r.proof,t=p.time_sd;
    if(!t||t.version!=='DR-LAB-TIME-SD-1.0'||t.scale!==PB.scale)throw Error('Нет выпуска времени × SD выбранного масштаба');
    const want={time_minutes:15,price_cells:3,price_cell_num:1,price_cell_den:10,atom_minutes:5,min_abs:4,min_frac_num:1,min_frac_den:20,projection:'MAX_KNOWN_JOINT_CELL',temporal_growth:false};
    if(JSON.stringify(t.definition)!==JSON.stringify(want))throw Error('Другая геометрия времени × SD');
    const source={...p};delete source.time_sd;delete source.time_sd_source;
    if(await cHash(source)!==p.time_sd_source)throw Error('Изменён исходный выпуск эпизодов');
    const known=new Set(F.M.map(m=>m.id)),w=new Map(p.sessions.map(s=>[s.id,s.w]));
    for(const ev of ['R','X']) {
      const m=t.maps?.[ev];if(!m||m.event!==(ev==='R'?'PB_L':'FINAL_X'))throw Error('Подменён тип события '+ev);
      const expected=ev==='R'?p.points.filter(v=>v.kt>=PB.scale):F.M.filter(v=>v.X.s==='known').map(v=>({id:v.id+'|FINAL-X',case:v.id,v:v.X.v,open:v.X.t,k:Math.floor(10*v.X.v/v.w),b:Math.floor((v.X.t-F.f)/15),episodes:[]}));
      if(JSON.stringify(m.points)!==JSON.stringify(expected))throw Error('Точки '+ev+' не совпадают с исходными событиями');
      const cellKeys=[...new Set(expected.map(v=>v.k+'|'+v.b))].sort();
      if(JSON.stringify(m.cells.map(v=>v.k+'|'+v.b).sort())!==JSON.stringify(cellKeys))throw Error('Неполная совместная таблица '+ev);
      const checkRegion=v=>{
        const qs=expected.filter(pt=>tsInside(pt,v)),ids=[...new Set(qs.map(pt=>pt.case))].sort(),later=new Set(qs.filter(pt=>pt.open+5>q.cut).map(pt=>pt.case)).size;
        if(JSON.stringify(ids)!==JSON.stringify(v.members)||v.n_known!==ids.length||v.earlier!==ids.length-later||v.later!==later||
           v.n_possible!==v.possible.length||new Set(v.possible).size!==v.possible.length||v.possible.some(id=>!known.has(id)||ids.includes(id)))throw Error('Состав/часы области '+ev+' не совпадают');
      };
      for(const v of [...m.cells,...m.cores,...m.price_peaks,...m.time_peaks,...m.regions])checkRegion(v);
      if(m.need!==Math.max(4,Math.ceil(F.N/20)))throw Error('Другая минимальная опора');
      const densityCache=new Map(),support=(k,b)=>{const key=k+'|'+b;if(!densityCache.has(key))densityCache.set(key,new Set(expected.filter(v=>v.b===b&&v.k>=k-1&&v.k<=k+1).map(v=>v.case)).size);return densityCache.get(key);};
      const candidates=new Map();
      for(const v of expected)for(const off of [-1,0,1]){
        const k=v.k+off,b=v.b,n=support(k,b);
        if(n<m.need)continue;
        if([-1,0,1].some(dk=>[-1,0,1].some(db=>support(k+dk,b+db)>n)))continue;
        candidates.set(k+'|'+b,{k,b,n});
      }
      const sorted=[...candidates.values()].sort((a,b)=>a.b-b.b||a.k-b.k),runs=[];
      for(const c of sorted){const last=runs.at(-1),tail=last?.at(-1);if(tail&&tail.b===c.b&&tail.n===c.n&&tail.k+1===c.k)last.push(c);else runs.push([c]);}
      const anchors=runs.map(a=>a.sort((p,q)=>Math.abs(2*p.k+1)-Math.abs(2*q.k+1)||p.k-q.k)[0]).sort((a,b)=>a.b-b.b||b.n-a.n||Math.abs(2*a.k+1)-Math.abs(2*b.k+1)||a.k-b.k);
      if(JSON.stringify(anchors.map(a=>[a.k,a.b,a.n]))!==JSON.stringify(m.cores.map(z=>[...z.anchor,z.apex_D])))throw Error('Ядра не являются локальными максимумами '+ev);
      for(const z of m.cores){const [k,b]=z.anchor;if(z.time_end-z.time_start!==15||z.price_high-z.price_low!==3||JSON.stringify(z.cell_mask)!==JSON.stringify([[k-1,b],[k,b],[k+1,b]])||z.n_known!==z.apex_D)throw Error('Ядро выросло за свой локальный масштаб');}
      for(const axis of ['price','time'])for(const v of m[axis+'_peaks']){
        const pool=m.cells.filter(c=>axis==='price'?c.k===v.index:c.b===v.index).sort((a,b)=>b.n_known-a.n_known||(axis==='price'?a.b-b.b:Math.abs(2*a.k+1)-Math.abs(2*b.k+1)||a.k-b.k));
        if(!pool.length||!tsSame(pool[0],v))throw Error('Проекция потеряла вторую координату');
      }
      for(const [kind,items]of [['CORE',m.cores],['PEAK',[...m.price_peaks,...m.time_peaks]],['REGION',[...m.cells,...m.regions]]])for(const v of items){
        const b=tsBundle(r,ev,kind,v),pt=b?.estimates.find(e=>e.value_kind==='POINT'),bd=b?.estimates.find(e=>e.value_kind==='BOUNDS');
        if(!pt||pt.numerator!==v.n_known||pt.denominator!==F.N||Math.abs(pt.value-v.n_known/F.N)>1e-12||(v.n_possible&&(!bd||Math.abs(bd.upper-(v.n_known+v.n_possible)/F.N)>1e-12)))throw Error('Нет собственного паспорта числа времени × SD');
      }
      if(q.region&&!m.regions.some(v=>tsFields.every((k,i)=>v[k]===q.region[i])))throw Error('Не опубликована выбранная область '+ev);
      const cats=m.sessions,catBundle=pbBundle(r,'EST:TS-SESSIONS-'+ev,p=>p.scale===PB.scale);
      if(Object.values(cats).reduce((a,b)=>a+b,0)!==F.N||!catBundle||catBundle.estimates[0].denominator!==F.N||catBundle.estimates[0].categories.some(c=>cats[c.category]!==c.count))throw Error('Категории не сохраняют N или собственный паспорт');
      if(t.today?.[ev]?.length!==m.cores.length)throw Error('Нет сегодняшних фактов каждого ядра');
    }
    // Every established post-L vote has its own chronological path witness; no unrelated terminal X is substituted.
    const pts=new Map(t.maps.R.points.map(v=>[v.id,v])),ws=new Map(p.sessions.map(v=>[v.id,v]));
    for(const v of t.links){
      const z=t.maps.R.cores.find(z=>z.zone_id===v.source_id),ids=[];
      if(!z)throw Error('Продолжение без исходного ядра');
      for(const hit of v.witnesses){
        const pt=pts.get(hit.point_id),s=ws.get(hit.case),j=p.grid.indexOf(hit.target_close),bar=s?.bars[j],b=(hit.target_open-F.f)/15;
        if(!pt||pt.case!==hit.case||!tsInside(pt,z)||hit.target_open<pt.open+5||hit.l_open!==pt.open||!bar||hit.target_close!==hit.target_open+5||
          (v.b0!=null&&Math.floor(b)<v.b0)||(v.b1!=null&&Math.floor(b)>=v.b1)||(v.k0!=null&&10*bar[1]<v.k0*s.w)||(v.k1!=null&&10*bar[2]>=v.k1*s.w))throw Error('Подменена связь после локального отката');
        ids.push(hit.case);
      }
      if(JSON.stringify([...new Set(ids)].sort())!==JSON.stringify(v.members)||v.n_known!==v.members.length)throw Error('Повторный голос связанного пути');
    }
    return r;
  }

  function tsBundle(r,ev,kind,v) {
    const est='EST:TS-'+kind+(kind==='LINK'?'':'-'+ev);
    return pbBundle(r,est,p=>p.scale===PB.scale&&(kind==='CORE'?p.zone_id===v.zone_id:kind==='PEAK'?p.axis===v.axis&&p.index===v.index&&tsSame(p,v):kind==='LINK'?p.source_id===v.source_id&&p.target_id===v.target_id:tsSame(p,v)));
  }
  function tsPass(F,ev,kind,v) {
    const r=F._pb,b=v&&tsBundle(r,ev,kind,v),pt=b?.estimates.find(e=>e.value_kind==='POINT'),bd=b?.estimates.find(e=>e.value_kind==='BOUNDS');
    const p={candidate:true,estimand:'EST:TS-'+kind+(kind==='LINK'?'':'-'+ev),event_id:ev==='R'?'PB_L':'FINAL_X',pct:pt?100*pt.value:null,pctHi:bd?100*bd.upper:null,
      yes_count:pt?.numerator||0,unknown_count:v?.n_possible||0,N:F.N,phrase:b?.claim.statement_ru||'Число ещё не опубликовано',horizon:'собственная активация → конец блока; указанное окно ET',bundle:b,region:v};
    if(b&&!TS_TRACE.some(q=>q.bundle===b.id))TS_TRACE.push({estimand:p.estimand,bundle:b.id,ev,kind,region:v,yes:p.yes_count,N:F.N});
    return p;
  }
  function tsFind(F,ev,kind,bounds,time,outframe=false) {
    const m=F._ts?.maps?.[ev];if(!m)return null;
    if(kind==='price_cell')return m.price_peaks.find(v=>v.index===bounds?.[0])||null;
    if(kind==='time_cell')return m.time_peaks.find(v=>v.index===(time[0]-F.f)/15)||null;
    const box=tsBox(bounds,time,F);let v=[...m.regions,...m.cells].find(v=>tsSame(v,box));
    if(!v&&outframe){const ks=m.points.map(q=>q.k);if(box.k0<=Math.min(...ks))v=m.regions.find(v=>v.k0==null&&v.k1===box.k1&&v.b0==null&&v.b1==null);else if(box.k1>Math.max(...ks))v=m.regions.find(v=>v.k0===box.k0&&v.k1==null&&v.b0==null&&v.b1==null);}
    return v||null;
  }
  function tsRegionPass(F,ev,kind,bounds,time,outframe=false) {
    const v=tsFind(F,ev,kind,bounds,time,outframe);return tsPass(F,ev,kind==='price_cell'||kind==='time_cell'?'PEAK':'REGION',v);
  }
  function tsZoneHeld(F,ev,i){const z=F.zones[ev]?.zones[i];return !z||!tsBundle(F._pb,ev,'CORE',z);}
  function tsCategories(F,ev) {
    const est='EST:TS-SESSIONS-'+ev,b=pbBundle(F._pb,est,p=>p.scale===PB.scale);
    if(b&&!TS_TRACE.some(q=>q.bundle===b.id))TS_TRACE.push({estimand:est,bundle:b.id,ev,kind:'SESSIONS',N:F.N});
    return b;
  }
  function tsProjectionHeld(F,est,params) {
    const ev=est.at(-1),price='k0'in params;
    return tsRegionPass(F,ev,price?'price_cell':'time_cell',price?[params.k0,params.k1]:null,price?null:[F.f+15*params.b0,F.f+15*params.b1]).pct==null;
  }

  pbMapContext = function(ctx) {
    if(ctx.F?._ts)return ctx;
    if(!pullbackMode()||!ctx.F)return ctx;
    if(PB.model?.base&&PB.model.base.r.family_id!==ctx.F.r.family_id){st.area=null;if(/^pb/.test(st.pin?.k||''))st.pin=null;st.hover=null;}
    requestPullbacks(ctx);const r=pbPacket(ctx),t=r?.proof.time_sd,F=ctx.F,key=r&&r.release_id;
    if(PB.model?.key===key&&PB.model?.base===F)return {...ctx,F:PB.model.F};
    const mi=new Map(F.M.map((m,i)=>[m.id,i])),ws=new Map((r?.proof.sessions||[]).map(w=>[w.id,w]));
    const ev={},zones={},zcell={};
    for(const e of ['R','X']) {
      const m=t?.maps[e],pts=(m?.points||[]).map(q=>({ev:e,i:mi.get(q.case),m:F.M[mi.get(q.case)],pbid:e==='R'?q.id:null,source_id:q.id,t:q.open,k:q.k,b:q.b,p:F.u2p(q.v/ws.get(q.case).w)}));
      const cells=new Map((m?.cells||[]).map(c=>[c.k+'|'+c.b,{k:c.k,b:c.b,list:c.members.map(id=>mi.get(id))}]));
      ev[e]={event_id:e==='R'?'PB_L':'FINAL_X',pts,cells,P:new Map((m?.price_peaks||[]).map(v=>[v.index,v.n_known])),T:new Map((m?.time_peaks||[]).map(v=>[v.index,v.n_known])),
        known:new Set(pts.map(q=>q.m.id)).size,unknown:m?.sessions.UNKNOWN||0,none:m?.sessions.NONE||0};
      const zs=(m?.cores||[]).map(z=>({...z,event_id:e,n_zone:z.n_known,p_snapshot:z.n_known/F.N,member_session_ids:z.members}));
      zones[e]={zones:zs,unknown_count:ev[e].unknown,no_event_count:ev[e].none};zcell[e]=new Map();
      zs.forEach((z,i)=>z.cell_mask.forEach(([k,b])=>{if(!zcell[e].has(k+'|'+b))zcell[e].set(k+'|'+b,i);}));
    }
    const view={...F,_pb:r||{loading:true},_ts:t||{loading:true},_cl:null,ev,zones,zcell,what:{...F.what,R:'Дна локальных откатов до обновления'},names:{...F.names}};
    PB.model={key,base:F,F:view};TS_TRACE.length=0;return {...ctx,F:view};
  };
  pbCloudContext = function(ctx) {
    const F=ctx.F;if(!F?._ts?.maps)return ctx;if(PB.model.cloud)return {...ctx,F:PB.model.cloud};
    const ev={};
    for(const e of ['R','X']){
      const groups=new Map();for(const q of F.ev[e].pts){if(!F.zones[e].zones.some(z=>tsMember(z,q)))continue;const key=q.k+'|'+q.t;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);}
      const pts=[...groups.values()].map(qs=>{const avg=qs.reduce((n,q)=>n+q.p,0)/qs.length;return qs.slice().sort((a,b)=>Math.abs(a.p-avg)-Math.abs(b.p-avg)||a.source_id.localeCompare(b.source_id))[0];});
      ev[e]={...F.ev[e],pts};
    }
    PB.model.cloud={...F,_cl:null,ev};return {...ctx,F:PB.model.cloud};
  };
  pbProjectionContext = function(ctx) {
    const F=ctx.F;if(!F?._ts?.maps)return ctx;const ev={};
    for(const e of ['R','X']){const by=new Map();for(const q of F.ev[e].pts){const peak=F._ts.maps[e].price_peaks.find(v=>v.index===q.k);if(!peak||!tsInside(q,peak))continue;const key=q.k+'|'+q.m.id,old=by.get(key);if(!old||old.t<q.t)by.set(key,q);}ev[e]={...F.ev[e],pts:[...by.values()]};}
    return {...ctx,F:{...F,ev}};
  };
  pbRange = function(ctx,lo,hi) {
    const t=tsData(ctx),F=ctx.F;if(!t||!F)return [lo,hi];
    for(const e of ['R','X'])t.maps[e].cores.forEach((z,i)=>{const rel=t.today[e][i];if(rel.clock==='PAST'&&!(e==='X'&&rel.status==='HOLDS'))return;if(e==='X'&&rel.status==='IMPOSSIBLE')return;const a=F.u2p(z.price_low/10),b=F.u2p(z.price_high/10);lo=Math.min(lo,a,b);hi=Math.max(hi,a,b);});
    return [lo,hi];
  };
  pbVisualHover = function(h) {
    if(!h)return h;
    if(h.k==='pbzone')return {...h,k:'zone',ev:h.ev||'R'};
    if(h.k==='pbpcell')return {...h,k:'pcell',ev:h.ev||'R'};
    if(h.k==='pbtcell')return {...h,k:'tcell'};
    if(h.k==='pbarea')return {...h,k:'area'};
    if(h.k==='pbpt'){const q=PB.model?.F.ev.R.pts.find(q=>q.pbid===h.id);return q?{...h,k:'pt',ev:'R',i:q.i,q}:h;}
    return h;
  };
  pbSemanticHit = function(h) {
    if(!pullbackMode()||!h)return h;
    if(h.k==='zone')return {...h,k:'pbzone'};
    if(h.k==='pcell')return {...h,k:'pbpcell'};
    if(h.k==='tcell'){const up=V.ctx.F.d0>0?'X':'R';return {...h,k:'pbtcell',ev:h.ev||(st.my<V.bandCy?up:up==='R'?'X':'R')};}
    if(h.k==='unk')return {...h,k:'pbunk'};
    if(h.k==='area')return {...h,k:'pbarea'};
    if(h.k==='pt'&&h.q?.pbid)return {k:'pbpt',id:h.q.pbid,same:new Set(h.same).size,ev:'R'};
    return h;
  };
  pbZonePass = (F,z)=>tsPass(F,'R','CORE',z);
  pbRegionPass = (F,bounds,time,outframe)=>tsRegionPass(F,'R','region',bounds,time,outframe);

  function tsPlace(F,v){if(!v)return '';return (v.k0!=null?band(v.k0,v.k1)+' SD':'вся цена')+' · '+(v.b0!=null?clk(F.f+15*v.b0)+'–'+clk(F.f+15*v.b1):'весь горизонт');}
  function tsRows(F,ev,kind,v){const p=tsPass(F,ev,kind,v);return '<div class="is" data-ts-est="'+p.estimand+'" data-ts-bundle="'+(p.bundle?.id||'')+'"><b class="big" style="color:'+cfg[ev]+'">'+ppTxt(p,true)+'</b> · '+esc(tsPlace(F,v))+'</div><div class="is">'+esc(p.phrase)+'</div>'+(v?'<div class="is k">'+tsLabel('earlier')+': '+pct(100*v.earlier/F.N)+' · '+tsLabel('later')+': '+pct(100*v.later/F.N)+'</div>':'');}
  function tsZoneInspector(ctx,h) {
    const F=pbMapContext(ctx).F,ev=h.ev||'R',z=F?.zones[ev]?.zones[h.i];if(!z)return '<div class="is">'+esc(pbStatus(ctx))+'</div>';
    const rel=F._ts.today[ev][h.i],v=rel.visit,visit={...v,t:v.close,start:z.time_start,end:z.time_end};
    let html='<div class="ih" style="color:'+cfg[ev]+'">'+z.label+' · '+tsLabel(ev)+'</div>'+tsRows(F,ev,'CORE',z);
    html+='<div class="is">'+tsLabel('core')+' · '+lbl('FF:PB-TODAY',rel.clock)+'</div><div class="is">'+visitWords(visit)+'</div>';
    if(ev==='R'){
      const w=pbW(F),c=rel.completion;
      html+='<div class="is">'+(c.state==='COMPLETED'?lbl('FF:PB-TODAY','COMPLETED',{top:w.top,h:clk(c.h_open),t:clk(c.b_close)}):c.state==='IN_ZONE_NOT_UPDATED'?lbl('FF:PB-TODAY','IN_ZONE_NOT_UPDATED',{top:w.top,h:clk(c.h_open)}):lbl('FF:PB-TODAY','NONE'))+'</div>';
      const links=F._ts.links.filter(v=>v.source_id===z.zone_id&&v.n_known+v.n_possible>0);
      if(links.length)html+='<div class="ih">'+tsLabel('after')+'</div>'+links.map(v=>{const p=tsPass(F,'R','LINK',v),target=F.zones.X.zones.find(q=>q.zone_id===v.target_id);return '<div class="is" data-ts-est="EST:TS-LINK" data-ts-bundle="'+(p.bundle?.id||'')+'">'+esc((target?.label||'область')+' · '+tsPlace(F,v))+' · <b>'+ppTxt(p,true)+'</b></div>';}).join('')+'<div class="is k">'+tsLabel('source')+'</div>';
    }else html+='<div class="is">'+zst(rel.status)+'</div>';
    return html;
  }
  const tsOldInspector=pbInspector;
  pbInspector=function(ctx,h){if(h?.k==='pbpt')return tsOldInspector(ctx,h);if(h?.k==='pbzone')return tsZoneInspector(ctx,h);if(h?.k==='pbunk')return pbUnknownHtml(ctx);return pbRegionInspector(ctx,h);};
  pbUnknownHtml=function(ctx){const F=pbMapContext(ctx).F;if(!F?._ts?.maps)return '<div class="is">'+esc(pbStatus(ctx))+'</div>';
    return '<div class="ih">Не распределено по координатам</div>'+['R','X'].map(ev=>{const b=tsCategories(F,ev);return (b?.estimates[0].categories||[]).filter(c=>['UNKNOWN','NONE'].includes(c.category)).map(c=>'<div class="is" data-ts-est="'+b.estimand+'" data-ts-bundle="'+b.id+'">'+ev+' · '+tsLabel(c.category)+' · '+pct(100*c.count/F.N)+'</div>').join('');}).join('');};
  pbJointXTip=(ctx,h)=>tsZoneInspector(ctx,{...h,ev:'X'});
  pbRegionInspector=function(ctx,h){
    const F=pbMapContext(ctx).F;if(!F?._ts?.maps)return '<div class="is">'+esc(pbStatus(ctx))+'</div>';
    if(h?.k==='pbarea'){const a=st.area,ev=a?.ev||st.ev;if(!a)return '';const v=tsFind(F,ev,'region',[a.k0,a.k1],a.b0!=null?[F.f+15*a.b0,F.f+15*a.b1]:null);return '<div class="ih">'+tsLabel('region')+'</div>'+tsRows(F,ev,'REGION',v);}
    const isTime=h?.k==='pbtcell'||h?.k==='tcell',ev=h?.ev||st.ev,axis=isTime?'time':'price',index=isTime?h.b0:h.k0;
    const v=F._ts.maps[ev][axis+'_peaks'].find(v=>v.index===index);
    return '<div class="ih" style="color:'+cfg[ev]+'">'+ev+' · '+tsLabel(axis)+'</div>'+tsRows(F,ev,'PEAK',v);
  };
  pbCombinedZones=function(ctx){
    requestPullbacks(ctx);const F=pbMapContext(ctx).F,t=F?._ts;
    let out='<div class="p21-h second"><span>Зоны по времени</span>'+scopeSwitch()+'</div>';
    if(!t?.maps)return out+'<div class="p21-note">'+esc(pbStatus(ctx))+'</div>';
    const all=['R','X'].flatMap(ev=>F.zones[ev].zones.map((z,i)=>({ev,z,i}))).sort((a,b)=>a.z.time_start-b.z.time_start||b.z.n_known-a.z.n_known),sl=sliceOf(ctx);let sep=false;
    for(const {ev,z,i}of all){
      if(!sep&&z.time_end>sl){out+='<div class="p24-now"><span></span>сейчас '+clk(sl)+'<span></span></div>';sep=true;}
      const p=tsPass(F,ev,'CORE',z),rel=t.today[ev][i],status=ev==='R'?lbl('FF:PB-TODAY',rel.clock):zst(rel.status);
      const look=ev==='R'?(rel.clock==='PAST'?'IMPOSSIBLE':'POSSIBLE'):rel.status;
      out+=link({k:'pbzone',ev,i},'<span class="t"><span><span class="zt">'+clk(z.time_start)+'–'+clk(z.time_end)+'</span> <i class="zn" style="color:'+cfg[ev]+'">'+z.label+'</i></span><span class="p21-sub">'+band(z.price_low,z.price_high)+' SD · '+status+'</span></span><b class="zp">'+ppTxt(p,true)+'</b>','mc zst-'+look,null,p.phrase).replace('data-l21=','data-ts-est="'+p.estimand+'" data-ts-bundle="'+p.bundle.id+'" data-l21=');
    }
    if(!sep)out+='<div class="p24-now"><span></span>'+(sl>=F.end?'блок закончен':'сейчас '+clk(sl))+'<span></span></div>';
    if(!all.length)out+='<div class="p21-note">'+tsLabel('none')+'</div>';
    for(const ev of ['R','X']){const b=tsCategories(F,ev);if(b)for(const c of b.estimates[0].categories.filter(c=>c.category!=='IN_ZONES'))out+='<div class="p21-link dim" data-ts-est="'+b.estimand+'" data-ts-bundle="'+b.id+'">'+prow('<i style="color:'+cfg[ev]+'">'+ev+'</i> '+tsLabel(c.category),pct(100*c.count/F.N))+'</div>';}
    return out;
  };
  pbAreaHtml=function(ctx){const F=pbMapContext(ctx).F,a=st.area,ev=a.ev||st.ev,v=tsFind(F,ev,'region',[a.k0,a.k1],a.b0!=null?[F.f+15*a.b0,F.f+15*a.b1]:null),p=tsPass(F,ev,'REGION',v);return '<div class="p21-h second p24-sel">Выбранная область <span><button class="p24-x" data-clear="area" title="Снять выбор (Esc)">✕</button></span></div>'+link({k:'pbarea',ev},prow('<i style="color:'+cfg[ev]+'">'+ev+'</i> '+esc(tsPlace(F,v)),ppTxt(p,true)),'',null,p.phrase);};

  pbGeom=function(ctx,r){const F=pbMapContext(ctx).F,p=r.proof;return {W:new Map(p.sessions.map(w=>[w.id,w])),E:new Map(p.episodes.map(e=>[e.id,e])),P:new Map(p.points.map(q=>[q.id,q])),zones:(F._ts?.maps?.R.cores||[]).map((z,i)=>({z,i,pts:p.points.filter(q=>q.kt>=PB.scale&&tsInside(q,z)).map(q=>({q,x:V.X(q.open+2.5),y:V.Y(F.u2p(q.v/p.sessions.find(w=>w.id===q.case).w))}))}))};};
  const tsOldDetail=pbDetail;
  pbDetail=function(ctx,h){if(h.k==='pbpt')return tsOldDetail(ctx,h);if(h.k==='pbunk')return {head:'Не распределено по координатам',body:pbUnknownHtml(ctx)};const F=pbMapContext(ctx).F,ev=h.ev||st.ev;
    if(h.k==='pbzone'){const z=F.zones[ev].zones[h.i];if(!z)return {head:'Время × SD',body:''};let body=tsZoneInspector(ctx,h);
      body+='<div class="dt">Истории этого ядра</div>'+F._ts.maps[ev].points.filter(q=>tsInside(q,z)).map(q=>ev==='R'?'<div class="is" data-pbpt="'+esc(q.id)+'">'+esc(pbDate(q.case))+' · '+clk(q.open)+' · '+sd(q.v/rWidth(F,q.case))+'</div>':'<div class="is">'+esc(pbDate(q.case))+' · '+clk(q.open)+' · '+sd(q.v/rWidth(F,q.case))+'</div>').join('');
      return {head:z.label+' · '+tsLabel(ev),body};}
    return {head:'Время × SD',body:pbRegionInspector(ctx,h)};
  };
  function rWidth(F,id){return F._pb.proof.sessions.find(w=>w.id===id).w;}
  pbCards=function(g,ctx){if(!pullbackMode())return false;const F=pbMapContext(ctx).F;if(!F?._ts?.maps)return false;drawHeat('dcR',F,ctx,'R');drawHeat('dcX',F,ctx,'X');return true;};
  function tsHills(F,ev){return F.zones[ev].zones.map((z,i)=>{const cases=new Map();for(const q of F.ev[ev].pts)if(tsMember(z,q)){if(!cases.has(q.m.id))cases.set(q.m.id,new Set());cases.get(q.m.id).add(q.t+2.5);}const pts=[];let pk=0,pkT=z.time_start;for(let t=z.time_start;t<=z.time_end+.01;t+=1.5){let d=0;for(const times of cases.values())d+=Math.max(...[...times].map(u=>Math.exp(-((t-u)**2)/(2*7**2))));pts.push([t,d]);if(d>pk){pk=d;pkT=t;}}return {z,i,pts,pk,pkT,b0:z.b0,b1:z.b1,cases:cases.size};});}
  const tsOldLink=linkOf;
  linkOf=function(ctx){const F=ctx.F,h=hv();if(!F?._ts?.maps||!h||!['pcell','tcell'].includes(h.k))return tsOldLink(ctx);
    V.lk=null;const ev=h.ev||st.ev,axis=h.k==='pcell'?'price':'time',index=h.k==='pcell'?h.k0:h.b0,v=F._ts.maps[ev][axis+'_peaks'].find(v=>v.index===index);if(!v)return;
    const target={event_id:ev,cell_mask:[[v.k0,v.b0]],time_start:F.f+15*v.b0,time_end:F.f+15*v.b1};
    V.lk={ev,src:'pcell',x:V.X(F.f+15*v.b0+7.5),y:V.Y(F.u2p((v.k0+v.k1)/20)),b:v.b0,k0:v.k0,k1:v.k1,n:v.n_known,past:v.later===0,marker:targetMarker(F,ctx,ev,target)};
    V.win={pA:null,pB:null,t0:target.time_start,t1:target.time_end,col:V.lk.marker.paint.color};
  };
  const tsOldTip=tipHtml;
  const tsFinalFamily=F=>({...F,names:{...F.names,R:'Окончательный откат',X:'Окончательное расширение'}});
  tipHtml=function(h,ctx){if(pullbackMode()&&h?.k==='hcell'){const F=pbMapContext(ctx).F,v=tsFind(F,h.ev,'region',[h.kk,h.kk+1],[F.f+15*h.b,F.f+15*(h.b+1)]);return '<div class="ih">'+h.ev+' · время × SD</div>'+tsRows(F,h.ev,'REGION',v);}if(pullbackMode()&&h?.k==='pt')return tsOldTip(h,{...ctx,F:tsFinalFamily(ctx.F)});return tsOldTip(h,ctx);};
  const tsOldZoneTip=zoneTip;
  zoneTip=function(F,ctx,h){return pullbackMode()?tsZoneInspector(ctx,h):tsOldZoneTip(F,ctx,h);};
  // These function bindings are hoisted from panel.js; numerical BASE/NOW passports are kept as final-extreme context.
  const tsOldNowHtml=nowHtml;
  nowHtml=function(F,ctx){const html=tsOldNowHtml(F,ctx);return pullbackMode()?html.replace('Сейчас',tsLabel('context')):html;};
  const tsOldDetBody=detBody;
  detBody=function(ctx,o){if(pullbackMode()&&o&&['zone','pcell','tcell','area'].includes(o.k))return pbDetail(ctx,pbSemanticHit(o));if(pullbackMode()&&o?.k==='pt')return tsOldDetBody({...ctx,F:tsFinalFamily(ctx.F)},o);return tsOldDetBody(ctx,o);};
  const tsOldMember=memberHtml;
  memberHtml=function(F,m){return tsOldMember(pullbackMode()?tsFinalFamily(F):F,m);};

  // ---------- semantic reset of 27.10 (meaning/22-time-price-constellation-reset.md): one table time × SD ----------
  // The base numbers of 23.5 come from ONE joint table per event: for the fixed family F every known session gives one
  // R and one final X (time, SD) and votes in exactly one 15-minute × 0.1-SD cell (since 29.10 R is the pullback before
  // the session's extreme, the deepest point before the first M5 of the final X: RBX in app.js); the mass of a cell is n / N of
  // the same F (EST:B-RX-REGION of SC-1.1). The drawing of 23.5 stays as it was (operator 27.10: «те же визуализации,
  // просто с новым смыслом»): constellations, their stars, haze and threads, capsules and hills, the colours of the
  // columns. What changes is what the numbers are:
  // - at rest the price column shows each SD row's strongest cell (max over time, its window kept) and the time band
  //   each window's strongest cell (max over SD, its row kept): the strongest local condensation, not the row sum;
  // - a constellation's percentage is its strongest cell, the same kind of number as the rectangle (operator 27.10);
  //   which stars form a constellation: since 30.10 the server's table-cells-1, cells of this table with 2+ sessions
  //   (lab/zonemap24.py::table_map, the flag ':tcells' in RBX), the drawing unchanged; never a number;
  // - a row of one event hovered opens that event's whole row in the band, a window of one event opens its whole column
  //   in the price column; the other event stays at rest, dimmed. One scale: an opened profile never outgrows its rest;
  // - equal maxima are co-maxima: the number is the same, every tied cell is lit, none stands for another.
  const MX = { on: true };
  const mxOn = () => MX.on && !pullbackMode();
  const mxN = (T, k, b) => { const c = T.at.get(k + '|' + b); return c ? c.n : 0; };
  const MX_KEY_MIN = 3;                      // the layer «Клетки»: fewer sessions than this are not a place to pick
  // one event's table: its cells, and each row's and each window's strongest cell (the first of equal ones is only the
  // place its number is anchored; rowTies / colTies name all of them)
  function mxTable(F, ev) {
    const D = F.ev[ev], cells = [...D.cells.values()].map(c => ({ k: c.k, b: c.b, n: c.list.length, list: c.list }));
    const at = new Map(), row = new Map(), col = new Map(), edge = k => Math.abs(2 * k + 1);
    for (const c of cells) {
      at.set(c.k + '|' + c.b, c);
      const r = row.get(c.k);
      if (!r || c.n > r.n || (c.n === r.n && c.b < r.b)) row.set(c.k, c);
      const q = col.get(c.b);
      if (!q || c.n > q.n || (c.n === q.n && (edge(c.k) < edge(q.k) || (edge(c.k) === edge(q.k) && c.k < q.k)))) col.set(c.b, c);
    }
    const rowTies = k => { const r = row.get(k); return r ? cells.filter(c => c.k === k && c.n === r.n).map(c => c.b).sort((a, b) => a - b) : []; };
    const colTies = b => { const q = col.get(b); return q ? cells.filter(c => c.b === b && c.n === q.n).map(c => c.k).sort((a, z) => a - z) : []; };
    // the key cells: the strongest of their row and of their window at once, so the rectangle at the price and the rectangle
    // under the time stand for this very cell (computed from the table, never by crossing two separate clusters)
    const key = cells.filter(c => c.n >= MX_KEY_MIN && row.get(c.k).n === c.n && col.get(c.b).n === c.n).sort((a, z) => z.n - a.n || a.b - z.b);
    return { cells, at, row, col, rowTies, colTies, key, keySet: new Set(key.map(c => c.k + '|' + c.b)), max: Math.max(1, ...cells.map(c => c.n)), known: D.known };
  }
  // the view of the family the page reads: the same members, counts and zones (the drawing), plus the table
  function mxView(F) {
    if (!F || !mxOn()) return F;
    const key = mxCellsOn() ? 'cells' : 'zones';
    if (F._mxv && F._mxv._mxKey === key) return F._mxv;
    const T = { R: mxTable(F, 'R'), X: mxTable(F, 'X') };
    T.max = Math.max(T.R.max, T.X.max);
    const V_ = Object.assign({}, F, { _mx: T, _mxKey: key, _cl: null, _mxv: null });
    // the layer «Клетки»: zone-map-3 is not read, the view's zones are empty (its haze, threads, stars, capsules, hills
    // and list do not exist); the table is drawn as it is (drawMxCells)
    if (key === 'cells') {
      V_.zones = {};
      for (const ev of ['R', 'X']) if (F.zones && F.zones[ev]) V_.zones[ev] = Object.assign({}, F.zones[ev], { zones: [] });
      V_.zcell = { R: new Map(), X: new Map() };
    }
    return (F._mxv = V_);
  }
  // what the hover opens: a window of one event (axis 'price': the price column shows its column) or a row of one event
  // (axis 'time': the band shows its row); else null, the rest
  function mxSection(h, axis) {
    if (!h || !h.ev) return null;
    if (axis === 'price' && h.k === 'tcell' && h.b1 === h.b0 + 1) return { ev: h.ev, b: h.b0 };
    if (axis === 'time' && h.k === 'pcell' && h.k1 === h.k0 + 1) return { ev: h.ev, k: h.k0 };
    if (h.k === 'mcell') return axis === 'price' ? { ev: h.ev, b: h.b0 } : { ev: h.ev, k: h.k0 };   // a cell opens its window and its row
    return null;
  }
  // the values of the price column per event, row k → { k, b, n, ans }: at rest the row's strongest cell; with a window
  // of this event open, that window's cell; the other event at rest with ans false
  function mxProjVals(F, sec) {
    const out = {};
    for (const ev of ['R', 'X']) {
      const T = F._mx[ev], m = new Map();
      if (sec && sec.ev === ev) { for (const c of T.cells) if (c.b === sec.b) m.set(c.k, { k: c.k, b: c.b, n: c.n, ans: true }); }
      else for (const [k, c] of T.row) m.set(k, { k, b: c.b, n: c.n, ans: !sec });
      out[ev] = m;
    }
    return out;
  }
  // the value a column of the band shows for one event: its window's strongest cell, or the opened row's cell
  function mxBandVal(F, ev, b, sec) {
    const T = F._mx[ev];
    if (sec && sec.ev === ev) return { k: sec.k, b, n: mxN(T, sec.k, b), ans: true };
    const c = T.col.get(b);
    return c ? { k: c.k, b, n: c.n, ans: !sec } : null;
  }
  const mxCellPass = (F, ev, v) => evPass(F, ev, 'price_time', [v.k, v.k + 1], [F.f + 15 * v.b, F.f + 15 * v.b + 15], v.n);
  // a constellation's number: its strongest cell among the cells of its drawing (n / N of that one cell)
  function mxZoneCell(F, ev, z) {
    const T = F._mx[ev];
    let best = null;
    for (const [k, b] of z.cell_mask) { const n = mxN(T, k, b); if (n && (!best || n > best.n || (n === best.n && (b < best.b || (b === best.b && k < best.k))))) best = { k, b, n }; }
    return best;
  }
  // the link of a hovered row: its strongest cell (the cell its resting number names) and every co-maximum of the row
  function mxLink(F, ctx, h) {
    const T = F._mx[h.ev], c = T.row.get(h.k0);
    if (!c || h.k1 !== h.k0 + 1) return;
    const Rch = reachOf(F, ctx), yc = (V.Y(F.u2p(h.k0 / 10)) + V.Y(F.u2p(h.k1 / 10))) / 2, past = F.f + 15 * (c.b + 1) <= Rch.sl || !Rch.okCell(h.ev, c.k, c.b);
    const target = { event_id: h.ev, cell_mask: [[c.k, c.b]], time_start: F.f + 15 * c.b, time_end: F.f + 15 * (c.b + 1) };
    V.lk = { ev: h.ev, x: V.X(F.f + 15 * c.b + 7.5), y: yc, b: c.b, n: c.n, past, k0: h.k0, k1: h.k1, src: 'pcell', mx: true, ties: T.rowTies(h.k0), marker: targetMarker(F, ctx, h.ev, target) };
  }
  // the inspector's first line for a row or a window: the strongest cell (every co-maximum), one sentence of its passport
  function mxTip(F, h) {
    const T = F._mx, line = (ev, k, b, n) => '<div class="is">' + sentence(mxCellPass(F, ev, { k, b, n })) + '</div>';
    if (h.k === 'pcell') { const ev = h.ev, c = ev && T[ev].row.get(h.k0); return c ? T[ev].rowTies(h.k0).map(b => line(ev, h.k0, b, c.n)).join('') : ''; }
    if (h.k === 'tcell') return (h.ev ? [h.ev] : ['X', 'R']).map(e => { const c = T[e].col.get(h.b0); return c ? T[e].colTies(h.b0).map(k => line(e, k, h.b0, c.n)).join('') : ''; }).join('');
    return '';
  }
  // ---------- the layer «Клетки» (operator 30.10): the table itself on the chart, readable at a glance ----------
  // Every 15-minute × 0.1-SD cell where an R or a final X of the family's sessions lies is a rectangle exactly over its time
  // and its price; empty cells stay empty; nothing is smoothed or joined, no zone is read. After the operator's first look
  // («какую мне клетку выбрать, если они одинаковые?»):
  // - the fill follows the cell's share of the family with a strong contrast, one fixed scale for R and X, any day: the same
  //   share always looks the same, a cell with 3.5 % of the family (at least 4 sessions) is nearly solid, a single session
  //   is barely there (a star alone is noise, operator 20.10), so no outlier dims the rest;
  // - a key cell (the strongest of its row and of its window, 3+ sessions) has an outline, its share written in it (the same
  //   number and passport as the rectangles) and dotted threads to the price column and down to the time band; the
  //   rectangles of its row and window stand out there too, as the clusters did with zones;
  // - today's path filters as everywhere: a cell whose time is gone or that today's R / X can no longer take turns grey and
  //   loses its thread, the history under it does not change; the cell holding today's event so far is outlined bright;
  // - a hovered cell opens its row in the band and its window in the column (one event), the rest of the chart dims; a
  //   hovered rectangle of the column or the band lights its row or window of cells the same way.
  // A cell holding both events is split: R on its left half, X on its right. Off by default; «#cells=1» turns it on (the
  // shortcut «DR Lab 23.5 · клетки»).
  function mxCellsOn() { return mxOn() && !!st.L.cells; }
  // the counts are skewed (13 in the first window, 3–6 elsewhere): a logarithmic scale keeps 3 against 6 apart; on a full
  // cell of 7 sessions (N 185): 1 ≈ 0.035, 2 ≈ 0.22, 3 ≈ 0.40, 5 ≈ 0.68, 7 = 0.9, 8+ solid
  const mxFull = N => Math.max(4, Math.ceil(0.035 * N));
  const mxAlpha = (n, full) => Math.min(1, 0.035 + 0.865 * Math.pow(Math.log(n) / Math.log(full), 1.5));
  function mxCellState(Rch, ev, k, b) {
    const q = Rch.known && Rch.cur[ev];
    return q && q.k === k && q.b === b ? 'HOLDS' : Rch.okCell(ev, k, b) ? 'POSSIBLE' : 'IMPOSSIBLE';
  }
  const mxInFocus = (h, ev, k, b) => !h ? true : h.k === 'mcell' ? ev === h.ev && (k === h.k0 || b === h.b0) : h.k === 'pcell' && h.ev ? ev === h.ev && k >= h.k0 && k < h.k1 : h.k === 'tcell' ? (!h.ev || h.ev === ev) && b >= h.b0 && b < h.b1 : true;
  function drawMxCells(c, ctx) {
    const F = ctx.F;
    V.mxCells = [];
    if (!F || !F._mx || !mxCellsOn()) return;
    const T = F._mx, h = hv(), Rch = reachOf(F, ctx), focusing = !!(h && (h.k === 'mcell' || h.k === 'pcell' || h.k === 'tcell')), rect = [], X1 = V.plot.x + V.plot.w, Y1 = V.plot.y + V.plot.h;
    const full = mxFull(F.N);
    for (const key of new Set([...T.R.at.keys(), ...T.X.at.keys()])) {
      const [k, b] = key.split('|').map(Number), r = T.R.at.get(key), x = T.X.at.get(key);
      const x0 = V.X(F.f + 15 * b), x1 = V.X(F.f + 15 * b + 15), ya = V.Y(F.u2p(k / 10)), yb = V.Y(F.u2p((k + 1) / 10));
      const y0 = Math.min(ya, yb), y1 = Math.max(ya, yb);
      if (x1 < 0 || x0 > X1 || y1 < 0 || y0 > Y1) continue;
      const parts = (r && x ? [['R', r, x0, (x0 + x1) / 2], ['X', x, (x0 + x1) / 2, x1]] : [[r ? 'R' : 'X', r || x, x0, x1]]).map(([ev, cell, a, z]) => {
        const state = mxCellState(Rch, ev, k, b), focus = mxInFocus(h, ev, k, b);
        let alpha = mxAlpha(cell.n, full);
        if (state === 'IMPOSSIBLE') alpha *= 0.55;
        if (focusing) alpha = focus ? Math.max(alpha, 0.34) : alpha * 0.3;
        c.fillStyle = rgba(state === 'IMPOSSIBLE' ? stateCol(cfg[ev], 'spent') : cfg[ev], alpha);
        c.fillRect(Math.round(a) + 0.5, Math.round(y0) + 0.5, Math.max(1, Math.round(z - a) - 1), Math.max(1, Math.round(y1 - y0) - 1));
        return { ev, n: cell.n, a, z, alpha, state, key: T[ev].keySet.has(key), focus };
      });
      rect.push({ k, b, x0, x1, y0, y1, parts });
    }
    // the key cells over the fill: threads first, then the outline and the number
    for (const q of rect) for (const P of q.parts) {
      if (!P.key || P.state === 'IMPOSSIBLE' || (focusing && !P.focus)) continue;
      const ym = (q.y0 + q.y1) / 2, xm = (P.a + P.z) / 2;
      c.save(); c.setLineDash([2, 4]); c.lineWidth = 1; c.strokeStyle = rgba(cfg[P.ev], 0.5);
      c.beginPath(); c.moveTo(q.x1, pxY(ym)); c.lineTo(X1, pxY(ym)); c.moveTo(pxX(xm), q.y1); c.lineTo(pxX(xm), Y1); c.stroke(); c.restore();
    }
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const q of rect) for (const P of q.parts) {
      const on = h && h.k === 'mcell' && h.k0 === q.k && h.b0 === q.b && h.ev === P.ev;
      if (P.key || (P.state === 'HOLDS' && P.n >= MX_KEY_MIN) || on) {
        c.lineWidth = on || P.state === 'HOLDS' ? 2 : 1;
        c.strokeStyle = on ? '#F0F5FF' : P.state === 'IMPOSSIBLE' ? rgba(stateCol(cfg[P.ev], 'spent'), 0.5) : P.state === 'HOLDS' ? mixW(cfg[P.ev], 0.6) : rgba(mixW(cfg[P.ev], 0.35), 0.9);
        c.strokeRect(pxX(P.a), pxY(q.y0), Math.max(1, Math.round(P.z - P.a) - 1), Math.max(1, Math.round(q.y1 - q.y0) - 1));
      }
      if (P.key && !(focusing && !P.focus)) {
        const t = ppTxt(mxCellPass(F, P.ev, { k: q.k, b: q.b, n: P.n })).replace('%', ''), fs = Math.min(13, Math.max(9.5, (q.y1 - q.y0) * 0.55));
        c.font = '700 ' + fs + 'px ' + FONT;
        c.fillStyle = P.state === 'IMPOSSIBLE' ? 'rgba(210,214,222,.8)' : P.alpha >= 0.42 ? '#0A0B0F' : mixW(cfg[P.ev], 0.55);
        c.fillText(t, (P.a + P.z) / 2, (q.y0 + q.y1) / 2 + 0.5);
      }
    }
    c.textAlign = 'left';
    V.mxCells = rect; V.mxFull = full;
  }
  // the cell under the pointer when the table holds R or X there (the half under it when both)
  function mxCellHit(F, x, y) {
    if (!F || !F._mx || !mxCellsOn()) return null;
    const b = Math.floor((V.T(x) - F.f) / 15), k = F.cellOfP(V.P(y)), key = k + '|' + b, r = F._mx.R.at.has(key), q = F._mx.X.at.has(key);
    if (!r && !q) return null;
    return { k: 'mcell', ev: r && q ? (x < (V.X(F.f + 15 * b) + V.X(F.f + 15 * b + 15)) / 2 ? 'R' : 'X') : r ? 'R' : 'X', k0: k, b0: b };
  }
  // its inspector: the cell's time and price, each event's sentence of its own passport (n / N of F, B-RX-REGION)
  function mxCellTip(F, h) {
    const t0 = F.f + 15 * h.b0, p0 = F.u2p(h.k0 / 10), p1 = F.u2p((h.k0 + 1) / 10), key = h.k0 + '|' + h.b0;
    const line = ev => { const c = F._mx[ev].at.get(key); return c ? '<div class="is" style="color:' + cfg[ev] + '">' + ev + ' · ' + sentence(mxCellPass(F, ev, { k: h.k0, b: h.b0, n: c.n })) + (F._mx[ev].keySet.has(key) ? ' — сильнейшая и в своей строке SD, и в своём окне' : '') + '</div>' : ''; };
    return '<div class="ih">' + band(h.k0, h.k0 + 1) + ' SD × ' + clk(t0) + '–' + clk(t0 + 15) + '</div><div class="is">' + px(Math.min(p0, p1)) + '–' + px(Math.max(p0, p1)) + '</div>' + line('X') + line('R');
  }
  // the panel with the layer on: the key cells by time, where the zone list stood; the family switch and the undetermined stay
  zonesHtml = (prev => function (F, ctx) {
    if (!F || !F._mx || !mxCellsOn()) return prev(F, ctx);
    const out = ['<div class="p21-h second">Главные клетки по времени' + scopeSwitch() + '</div>'], sl = sliceOf(ctx), Rch = reachOf(F, ctx), rows = [];
    for (const ev of ['R', 'X']) for (const q of F._mx[ev].key) rows.push({ ev, q, s: mxCellState(Rch, ev, q.k, q.b) });
    rows.sort((a, z) => a.q.b - z.q.b || z.q.n - a.q.n);
    if (!rows.length) out.push('<div class="p21-note">Ни одна клетка не выделяется: нет клетки из ' + MX_KEY_MIN + '+ сессий, сильнейшей и в строке, и в окне</div>');
    let sep = false;
    const nowLine = () => '<div class="p24-now"><span></span>' + (sl >= F.end ? 'блок закончен' : 'сейчас ' + clk(sl)) + '<span></span></div>';
    for (const r of rows) {
      const t0 = F.f + 15 * r.q.b, p = mxCellPass(F, r.ev, r.q), top = r.q.n === F._mx[r.ev].max;
      if (!sep && t0 + 15 > sl) { sep = true; out.push(nowLine()); }
      out.push(link({ k: 'mcell', ev: r.ev, k0: r.q.k, b0: r.q.b }, '<span class="t"><span><span class="zt">' + clk(t0) + '–' + clk(t0 + 15) + '</span> <i class="zn" style="color:' + cfg[r.ev] + '">' + r.ev + '</i></span>' +
        '<span class="p21-sub">' + lbl('EST:B-ZONE-' + r.ev, 'sub', { band: band(r.q.k, r.q.k + 1), status: zst(r.s) }) + '</span></span><b class="zp' + (top ? ' big' : '') + '" style="color:' + (r.s === 'IMPOSSIBLE' ? 'rgba(140,146,157,.8)' : cfg[r.ev]) + ';opacity:1">' + ppTxt(p) + '</b>', 'mc zst-' + r.s, p, plainTitle(p)));
    }
    if (!sep) out.push(nowLine());
    for (const ev of ['X', 'R']) {
      const D = F.ev[ev], tag = '<i style="color:' + cfg[ev] + '">' + ev + '</i>';
      if (D.unknown + D.none) { const u = undPass(F, ev, 'BOTH'); out.push(link({ k: 'evrow', ev }, prow(lbl('EST:B-RX-UNDETERMINED-' + ev, 'row', { ev: tag }), ppTxt(u)), 'dim', u, plainTitle(u))); }
    }
    return out.join('');
  })(zonesHtml);
  // for the checks (tests/matrix235_page.mjs): the switch and the table of any family
  window.__mx235 = { set: o => { Object.assign(MX, o); render(true); }, state: () => Object.assign({}, MX), table: F => ({ R: mxTable(F, 'R'), X: mxTable(F, 'X') }), zoneCell: mxZoneCell,
    cells: on => { if (on != null) { st.L.cells = !!on; render(true); } return mxCellsOn(); }, drawnCells: () => (V && V.mxCells || []).map(q => [q.k, q.b]), alpha: mxAlpha, keyMin: MX_KEY_MIN };

  // ---------- DR-LAB-TP-1.1 on 23.5: the semantic core of 03.11.2026 on the same drawing ----------
  // The core: the project «dr», document «DR-LAB-TP-1.1 · Смысловое ядро созвездий» (docs/DR-LAB-23-5-TP.md here). The
  // family of the screen F (all its sessions, the scene's family) keeps only the DR outcome, one 100 %. Everything else
  // is built from T, the family's sessions whose DR held (the author's «only true scenarios»; lab/tp11.py, flag ':held'):
  // - the band (time): the clock of T's pullbacks R before the top (per 15 minutes, share of |T|), every bunch drawn
  //   brighter with its share, the lines of the median and of the 70 % mark, and in the place of the zone capsules the
  //   windows: W1 (first bunch → median), W2 (median → 70 %), «позже» after 70 % and «до окна» before W1; X is the selected
  //   window's sessions in the same manner (operator 04.11: «так же самое можно и X показывать»): its bunches brighter with
  //   their shares and its median and 70 % lines (the median is the author's «max extension median time»), its last 15
  //   minutes apart («ход не кончился до закрытия», never a place);
  // - the price column and the constellations: the sessions of one window T_W (flag ':held:tw=W1'), its price bands as
  //   the places of R, the price bands of all their tops over 0.2-SD cells as the places of X (the author's «cluster of
  //   extension… next big cluster»; zone rule TP_BANDS, tp-bands-3; core 1.4), under the mouse «дошли до» its lower edge;
  //   at rest W1, a window under the mouse on the band shows its sessions, a click fixes it.
  // - the other windows' places of R (operator 05.11), always on the chart in their own hours, quieter and named by their
  //   window («W2 · R1»), each its share of its own window; a window under the mouse marks its peak 15 minutes and says
  //   when inside it (tpWinPeak, tpWinTip).
  // The drawing and the colours of 23.5 stay as they were (operator 03.11: «все ценовые, все цветовые, как у нас были»).
  // «Сейчас» (NOW-1.0) stays on the whole family F: its move to T is a separate task (core §6).
  // DR-LAB-TP-2.0 (operator 10.11: «реализуй спецификацию (на все шесть вопросов — ответ — да»; meaning/25-tp-2-0-specifikaciya.md):
  // - one measure per colour: an amber number (a bunch, a window, a place of R, the rows «без отката до вершины» and «вне
  //   мест») is the share of the WHOLE family F (EST:TP-MASS-R on the family of the screen: DR held and R before the top in
  //   the region); the share inside the window is in the inspector (C1); a blue number is «дошли до» among the window's
  //   sessions (EST:B-RX-BAND-X from the place's near edge), «кончили здесь» in the inspector;
  // - only mass: a bunch or a place needs max(4, ceil(0.05 N)) sessions, N of the whole family (server and page alike);
  // - the price column marks the levels 70 % and 50 % of the window's sessions reached (tpReachMarks);
  // - the window on screen follows today: a pinned window, else the window of today's deepest point so far (tpToday),
  //   else W1;
  // - the summary says how the DR ended for the family's sessions that by this clock had gone as deep (tpDepthRow,
  //   EST:TP-DR-AT-DEPTH on CS:TP-DEPTH-AT-CUT-1).
  // T and T_W are named as what they are (CS:TP-TRUE-1, CS:TP-WINDOW-1: subgroups chosen by their future; C1 words).
  // '#tp=0' in the address shows the previous meaning (the table of 30.10) for comparison, and so does '#cells=1' (the layer
  // «Клетки» of 30.10 is a view of that table: its shortcut «DR Lab 23.5 · клетки» keeps opening it); '#tpw=W2' fixes a window.
  const TP = { on: !/(?:^|[#&])(?:tp=0|cells=1)(?:&|$)/.test(location.hash), pin: (/(?:^|[#&])tpw=(BEFORE|W1|W2|LATE)(?:&|$)/.exec(location.hash) || [])[1] || null, last: null };
  const TP_WINDOWS = ['BEFORE', 'W1', 'W2', 'LATE'];
  // operator 15.12: the window after 70 % is called «late» wherever he reads its name (the band, 70 / 50 words, 🔒, TV:,
  // the tips, the panel); its logic is unchanged
  const TP_NAME = { BEFORE: 'до окна', W1: 'W1', W2: 'W2', LATE: 'late' };
  const tpOn = () => TP.on;
  const tpFlags = w => ':rpre:held' + (w ? ':tw=' + w : '');
  const tpKey = (D, s, w) => famKey(D, s, 'conf') + '|tp|' + (w || 'T');
  function tpRequest(fk, s, w) {
    if (A.pending.has(fk)) return;
    A.pending.add(fk);
    const at = s.live ? Math.floor(NOW / 5) * 5 : s.obs;
    getJ('/api/d24/family?instrument=' + A.inst + '&session=' + s.k + '&at=' + at + (A.src === 'hist' ? '&date=' + A.date : '') + '&view=conf' + (st.scope === 'all' ? ':all' : '') + tpFlags(w))
      .then(r => r.json()).then(r => { r._fk = fk; r._ctx = 'tp|' + (A.respSeq = (A.respSeq || 0) + 1); A.fams.set(fk, r); if (A.fams.size > 64) A.fams.delete(A.fams.keys().next().value); })
      .catch(() => { const e = { status: 'error', message: 'Локальный сервер не ответил, спрашиваю снова' }; A.fams.set(fk, e); forget(A.fams, fk, e); })
      .finally(() => { A.pending.delete(fk); redraw(true); });
  }
  // the rule of lab/tp11.py, written again on the page: the page counts T's clock from the members it received (the server
  // keeps its own to select T_W; the same definitions twice: a window family whose sessions are not the page's window is
  // withheld, tpCheck)
  const tpNeed = n => Math.max(4, Math.ceil(n / 20));
  function tpRegions(c) {
    const n = c.length, higher = (j, i) => c[j] > c[i] || (c[j] === c[i] && j < i), keep = [], out = [];
    const apex = [];
    for (let i = 0; i < n; i++) if (c[i] > 0 && (i === 0 || c[i] >= c[i - 1]) && (i === n - 1 || c[i] >= c[i + 1]) && !(i > 0 && c[i - 1] === c[i])) apex.push(i);
    for (const i of apex) {
      const base = [];
      for (const step of [-1, 1]) {
        let j = i + step, low = c[i];
        while (j >= 0 && j < n && !higher(j, i)) { low = Math.min(low, c[j]); j += step; }
        base.push(j >= 0 && j < n ? low : 0);
      }
      if (2 * (c[i] - Math.max(...base)) >= c[i]) keep.push(i);
    }
    const lowest = (a, b) => { let m = a; for (let j = a; j <= b; j++) if (c[j] < c[m]) m = j; return m; };
    keep.forEach((i, a) => {
      const left = a === 0 ? 0 : lowest(keep[a - 1], i) + 1, right = a === keep.length - 1 ? n - 1 : lowest(i, keep[a + 1]) - 1;
      let lo = i, hi = i;
      while (lo - 1 >= left && 2 * c[lo - 1] >= c[i]) lo--;
      while (hi + 1 <= right && 2 * c[hi + 1] >= c[i]) hi++;
      out.push([lo, hi, i]);
    });
    return out;
  }
  const tpQuant = (ts, a, b) => { const K = ts.length; if (!K) return null; const k = Math.floor((a * K + b - 1) / b); return { t: ts[k - 1], k, K }; };
  function tpMarks(M, ev, f) {
    const ts = M.filter(m => m[ev].s === 'known').map(m => m[ev].t).sort((a, b) => a - b), cells = new Map();
    for (const t of ts) { const b = Math.floor((t - f) / 15); cells.set(b, (cells.get(b) || 0) + 1); }
    return { ts, cells: [...cells.entries()].sort((a, b) => a[0] - b[0]), unknown: M.filter(m => m[ev].s === 'unknown').length, none: M.filter(m => m[ev].s === 'none').length };
  }
  function tpClock(F, NB) {
    const f = F.f, win = Math.floor((F.r.key.window[0] - f) / 15), bLo = win, bHi = Math.floor((F.end - 5 - f) / 15), N = F.N, m = tpMarks(F.M, 'R', f);
    const at = new Map(m.cells), c = [];
    for (let b = bLo; b <= bHi; b++) c.push(at.get(b) || 0);
    const bunches = [];
    for (const [lo, hi, top] of tpRegions(c)) { let n = 0; for (let j = lo; j <= hi; j++) n += c[j]; if (n >= tpNeed(NB)) bunches.push({ b0: bLo + lo, b1: bLo + hi + 1, n, peak: bLo + top }); }
    const median = tpQuant(m.ts, 1, 2), p70 = tpQuant(m.ts, 7, 10), W = { BEFORE: null, W1: null, W2: null, LATE: null };
    if (median) {
      const bm = Math.floor((median.t - f) / 15), bp = Math.floor((p70.t - f) / 15), first = bunches.find(u => u.b0 <= bm), s0 = first ? first.b0 : bLo;
      W.W1 = [s0, bm + 1];
      if (s0 > bLo) W.BEFORE = [bLo, s0];
      if (bp > bm) W.W2 = [bm + 1, bp + 1];
      if (bp < bHi) W.LATE = [bp + 1, bHi + 1];
    }
    return { version: 'tp-2.0', N, known: m.ts.length, unknown: m.unknown, none: m.none, cells: m.cells, bunches, median, p70, windows: W, need: tpNeed(NB), n_base: NB, step: 15, range: [bLo, bHi + 1] };
  }
  // the family of a window: every member's R in the window that the page counted on T, as many as T has there; its own X
  // marks counted here (the response publishes no clock, lab/scene24.py: its numbers have no declared meaning in SC-1.1)
  function tpCheck(G, w, T) {
    if (!w) return null;
    const W = T.tpc.windows[w];
    if (!W || G.M.some(q => q.R.s !== 'known' || Math.floor((q.R.t - G.f) / 15) < W[0] || Math.floor((q.R.t - G.f) / 15) >= W[1])) return 'сессии окна ' + TP_NAME[w];
    if (G.N !== tpCount(T.tpc, W[0], W[1])) return 'число сессий окна ' + TP_NAME[w];
    return null;
  }
  // the clock of the window's tops X (the bunch rule of lab/tp11.py): bunches over the block without its last 15 minutes,
  // the median, the tops of the last 15 minutes apart (a move cut by the close: never a bunch, never a place)
  function tpXClock(G, NB) {
    const f = G.f, bLo = Math.floor((G.r.key.window[0] - f) / 15), bHi = Math.floor((G.end - 5 - f) / 15), m = tpMarks(G.M, 'X', f), at = new Map(m.cells), c = [];
    for (let b = bLo; b < bHi; b++) c.push(at.get(b) || 0);
    const bunches = [];
    for (const [lo, hi, top] of tpRegions(c)) { let n = 0; for (let j = lo; j <= hi; j++) n += c[j]; if (n >= tpNeed(NB)) bunches.push({ b0: bLo + lo, b1: bLo + hi + 1, n, peak: bLo + top }); }
    return { cells: m.cells, bunches, median: tpQuant(m.ts, 1, 2), close: at.get(bHi) || 0, bLo, bHi, need: tpNeed(NB) };
  }
  // every place of X is a price band of the window's tops on the 0.2-SD grid (lab/tp11.py::xbands) and never holds a top
  // of the last 15 minutes; the contract re-derives the bands themselves (ref_tp_xbands)
  function tpXCheck(G) {
    const xc = G.tpxc, Z = (G.zones.X || { zones: [] }).zones;
    for (const z of Z)
      if (z.cell_mask.some(q => q[1] >= xc.bHi || q[0] < z.price_low || q[0] >= z.price_high) || z.price_low % 2 || z.price_high % 2) return 'места вершины ' + z.label;
    return null;
  }
  function tpXMarks(G) { const m = tpMarks(G.M, 'X', G.f); return { median: tpQuant(m.ts, 1, 2), p70: tpQuant(m.ts, 7, 10), known: m.ts.length, unknown: m.unknown, none: m.none, cells: m.cells }; }
  // one family of TP: its response checked like the family of the screen (snapOf), then built by the same buildSnap
  const TP_KEY = ['instrument', 'session', 'weekday', 'direction', 'event', 'window', 'cutoff', 'scope'];
  function tpSnap(D, s, w, T, Fb) {          // Fb: the family of the screen (never name it A: A is the page's state)
    const fk = tpKey(D, s, w), r = A.fams.get(fk);
    if (!r) { tpRequest(fk, s, w); return null; }
    if (r.status !== 'ok' || r.view !== 'conf' || (r.key.scope || 'weekday') !== st.scope || r.key.r_event !== 'R_BEFORE_X' || r.key.cohort !== 'HELD' ||
      r.key.zone_rule !== (w ? 'TP_BANDS' : 'TP_NONE') || (r.key.tp_window || null) !== (w || null) || !r.today || r.today.c0 !== s.conf || r.today.side !== s.side) return null;
    if (r._refused === undefined) {
      r._refused = regFault(r.contract) || (!r.contract.bundles ? 'конверт контракта без опубликованных чисел' : null);
      if (r._refused) kViolate(r._refused, null, r._ctx);
      else if (r.contract.status !== 'CONFORMANT') kViolate('сервер: ' + ((r.contract.violations || []).map(v => v.message).join('; ') || r.contract.status), null, r._ctx);
    }
    if (r._refused) return null;
    if (w && !T) return null;
    if (!w && !Fb) return null;                                  // T's threshold is counted from N of the whole family
    if (!r._F) {
      const B = w ? T : Fb;
      if (TP_KEY.some(k => JSON.stringify(r.key[k]) !== JSON.stringify(B.r.key[k]))) { r._refused = 'набор не из той же семьи'; kViolate(r._refused, null, r._ctx); return null; }
      const G = buildSnap(r, s, 'conf');
      G.req.view = 'conf' + (r.key.scope === 'all' ? ':all' : '') + tpFlags(w);
      G.tpw = w || null;
      const NB = w ? T.tpc.n_base : Fb.N;                      // TP-2.0 §3: the mass threshold from N of the whole family
      if (w) { G.tpx = tpXMarks(G); G.tpxc = tpXClock(G, NB); } else G.tpc = tpClock(G, NB);   // T: its clock; T_W: the clock of its tops
      const bad = G.held.has('family') ? 'счёт страницы не совпал с пакетом сервера (' + G.mismatch.join(', ') + ')' : tpCheck(G, w, T) || (w ? tpXCheck(G) : null);
      if (bad) { r._refused = G.held.has('family') ? bad : 'страница пересчитала другое: ' + bad; kViolate(r._refused, null, r._ctx); return null; }
      r._F = G;
    }
    return r._F;
  }
  // the view of the screen: the window family T_W with T and F at hand. A window under the mouse on the band (or its row in
  // the panel is clicked) shows its sessions; at rest the fixed window, else W1
  function tpView(D, s, F0, cx) {
    if (!F0) return null;
    const T = tpSnap(D, s, null, null, F0);
    if (!T) return null;
    // a window is shown only with sessions in it (a window of the clock may hold none: a tiny family, today's point late)
    const tp = T.tpc, h = st.hover, has = w => !!(w && tp.windows[w] && tpCount(tp, tp.windows[w][0], tp.windows[w][1]));
    const byW = {};                                                         // every window's family at once: a hover switches without waiting
    for (const w of TP_WINDOWS) if (has(w)) byW[w] = tpSnap(D, s, w, T);   // (and the earlier windows' 70 / 50 stay: tpPrior)
    // TP-2.0 §6.3: a pinned window; else the window of today's deepest point so far (it becomes the pullback before the
    // top if the move makes a new top); else W1
    const today = tpToday(F0, Object.assign({ D }, cx || {}), tp), rest = has(TP.pin) ? TP.pin : today && has(today.w) ? today.w : has('W1') ? 'W1' : TP_WINDOWS.find(has) || null;
    // 15.12: the window at rest without a press — the one the voice and TradingView take (tpVoice), to show beside a pressed one
    const auto = today && has(today.w) ? today.w : has('W1') ? 'W1' : TP_WINDOWS.find(has) || null;
    const want = h && h.k === 'tpwin' && h.src === 'strip' && has(h.id) ? h.id : rest;
    let w = want, G = w ? tpSnap(D, s, w, T) : T;
    if (!G && w !== rest) { w = rest; G = w ? tpSnap(D, s, w, T) : T; }
    if (!G) return null;
    if (TP.last !== w) { TP.last = w; if (st.pin && ['pt', 'zone', 'mcell'].includes(st.pin.k)) st.pin = null; }
    const why = has(TP.pin) && w === TP.pin ? 'pin' : today && w === today.w ? 'today' : 'none';
    const hover = w !== rest;          // a window under the mouse: shown, never handed to the voice (operator 04.12)
    const key = G.r.snapshot_id + '|' + T.r.snapshot_id + '|' + F0.r.snapshot_id + '|' + why + '|' + hover + '|' + rest + '|' + (today ? today.T + ':' + today.lo : '') + '|' + TP_WINDOWS.map(k => byW[k] ? 1 : 0).join('');
    if (G._tpv && G._tpv._tpKey === key) return G._tpv;
    return (G._tpv = Object.assign({}, G, { _tp: { T, A: F0, clock: tp, w, x: w ? G.tpx : null, xc: w ? G.tpxc : null, today, why, hover, rest, auto, byW }, _tpKey: key }));
  }
  // today's deepest point against the activation so far, from today's closed M5 after it (TP-2.0 §2.6, point D): its
  // level u, the open of the first M5 that reached it and the window of T's clock it falls in; none while the prefix is
  // incomplete or before the first M5 after the activation
  function tpToday(F0, ctx, tp) {
    if (!ctx.D || ctx.obs == null) return null;
    // only the M5 of the block: after its end nothing belongs to the session (the cut stops at the block end)
    const sl = Math.min(sliceOf(ctx), F0.end), rows = todayRows(F0, ctx).filter(r => r.T <= sl);
    if (!rows.length || rows.length !== Math.max(0, (sl - F0.act0) / 5)) return null;
    let j = 0;
    for (let i = 1; i < rows.length; i++) if (rows[i].lo < rows[j].lo) j = i;
    const t = rows[j].T - 5, b = Math.floor((t - F0.f) / 15), w = tp ? TP_WINDOWS.find(k => tp.windows[k] && b >= tp.windows[k][0] && b < tp.windows[k][1]) || null : null;
    return { lo: rows[j].lo, T: rows[j].T, t, u: rows[j].lo / F0.w0t, w, sl, rows };
  }
  // what the panel says while a TP family is missing or refused
  function tpStatus(ctx) {
    const s = ctx.s, rT = A.fams.get(tpKey(ctx.D, s, null));
    if (!rT) return 'Собираю true-сессии семьи…';
    if (rT.status !== 'ok') return (rT.message || rT.status) + '';
    if (rT._refused) return 'Числа не публикуются: ' + rT._refused;
    if (!rT.N) return 'Ни у одной сессии семьи DR не устоял до конца: часов отката и мест нет.';
    const w = TP.last || 'W1', rW = A.fams.get(tpKey(ctx.D, s, w));
    if (!rW) return 'Собираю сессии окна ' + TP_NAME[w] + '…';
    if (rW.status !== 'ok') return (rW.message || rW.status) + '';
    if (rW._refused) return 'Числа не публикуются: ' + rW._refused;
    return 'Собираю семью…';
  }
  const tpWinT = (F, w) => { const W = F._tp.clock.windows[w]; return W ? [F.f + 15 * W[0], F.f + 15 * W[1]] : null; };
  const tpCount = (tp, b0, b1) => tp.cells.filter(([b]) => b >= b0 && b < b1).reduce((s, q) => s + q[1], 0);
  // ---------- TP-2.0: the mass of the whole family (EST:TP-MASS-R on the family of the screen F, its N) ----------
  // the family's sessions whose DR held and whose R before the top lies in the region (cells; null = open); part NO_R: DR
  // held, R before the top not determined. Verified by the server (lab/contract.py::ref_tp_mass) like any passport.
  function tpMass(F, o) {
    const Fb = F._tp && F._tp.A;
    if (!Fb) return { pct: null, N: 0, yes_count: 0, unknown_count: 0 };
    const inb = (x, lo, hi) => (lo == null || x >= lo) && (hi == null || x < hi), nb = o.not_bands || [];
    const part = o.part || 'KNOWN', params = { k0: o.k0 == null ? null : o.k0, k1: o.k1 == null ? null : o.k1, b0: o.b0 == null ? null : o.b0, b1: o.b1 == null ? null : o.b1, part, not_bands: nb };
    const n = part === 'NO_R' ? Fb.M.filter(m => m.outcome === 'held' && m.R.s !== 'known').length
      : Fb.ev.R.pts.filter(q => q.m.outcome === 'held' && inb(q.k, params.k0, params.k1) && inb(q.b, params.b0, params.b1) && !nb.some(z => q.k >= z[0] && q.k < z[1])).length;
    const where = part === 'NO_R' ? '' : (params.b0 != null ? 'в ' + clk(Fb.f + 15 * params.b0) + '–' + clk(Fb.f + 15 * params.b1) : '') + (params.k0 != null ? ' · ' + band(params.k0, params.k1) + ' SD' : '') + (nb.length ? ' · вне мест' : '');
    return pp(Fb, { estimand: 'EST:TP-MASS-R', params, event_id: 'R', region_kind: part === 'NO_R' ? 'unknown' : params.k0 != null ? 'joint' : 'time_band',
      exact_price_bounds: params.k0 != null ? [params.k0, params.k1] : null, time_bounds: params.b0 != null ? [Fb.f + 15 * params.b0, Fb.f + 15 * params.b1] : null,
      start_rule: Fb.from, end_rule: 'до ' + clk(Fb.end), yes_count: n, display_scope: 'tp',
      phrase: lbl('EST:TP-MASS-R', part === 'NO_R' ? 'phrase_none' : 'phrase', { where }), horizon: hzOf(Fb) });
  }
  // the share of a stretch of T's clock: the family's sessions whose DR held and whose R before the top was in it (TP-2.0
  // Ч2, Ч3); the same count as T's clock or the number is withheld
  function tpShare(F, b0, b1) {
    const p = tpMass(F, { b0, b1 });
    if (p.pct != null && p.yes_count !== tpCount(F._tp.clock, b0, b1)) kViolate('the family mass of ' + clk(F.f + 15 * b0) + '–' + clk(F.f + 15 * b1) + ' is not T\'s count', p);
    return p;
  }
  // a place of R of window w: its share of the whole family (TP-2.0 Ч4); the same sessions as the place or withheld
  function tpMassPlace(F, w, z) {
    const W = F._tp.clock.windows[w];
    if (!W) return { pct: null, N: 0, yes_count: 0, unknown_count: 0 };
    const p = tpMass(F, { k0: z.price_low, k1: z.price_high, b0: W[0], b1: W[1] });
    if (p.pct != null && p.yes_count !== z.n_zone) kViolate('the family mass of the place ' + z.label + ' is not its sessions', p);
    return p;
  }
  // the reach of a place of X: of the window's sessions, those whose top got to its near edge or further (EST:B-RX-BAND-X
  // from the edge up; a top of the last 15 minutes reached its level too)
  function tpReachPass(F, z) {
    const D = F.ev.X, n = D.pts.filter(q => q.k >= z.price_low).length;
    return pp(F, { estimand: 'EST:B-RX-BAND-X', params: { k0: z.price_low, k1: 100000 }, event_id: 'X', region_kind: 'price_band', exact_price_bounds: [z.price_low, 100000], time_bounds: null, start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: n, unknown_count: D.unknown, no_event_count: D.none, display_scope: 'inspector', phrase: lbl('EST:B-RX-BAND-X', 'phrase', { name: F.names.X.toLowerCase(), ev: 'X', what: F.what.X, band: '≥ ' + sd(z.price_low / 10) }), horizon: hzOf(F) });
  }
  // the number and the name a place carries on the chart (app.js::zoneMark): R — the family share; X — «дошли»
  function tpMarkPass(F, ev, z) {
    if (ev === 'R') return { p: tpMassPlace(F, F._tp.w, z), name: z.label };
    return { p: tpReachPass(F, z), name: z.label + ' · дошли' };
  }
  // the inspector's head of a place (app.js::zoneTip): F is the family on screen (or another window's, tagged _tpg)
  function tpZoneHead(F, ev, z, pw) {
    const S = F._tp ? F : F._tpg.F, w = F._tp ? S._tp.w : F._tpg.w, W = S._tp.clock.windows[w], nw = F.N;
    const win = W ? clk(S.f + 15 * W[0]) + '–' + clk(S.f + 15 * W[1]) : '', inW = 'из ' + nw + ' сессий с откатом в ' + win + ' (DR устоял)';
    if (ev === 'R') {
      const p = tpMassPlace(S, w, z);
      return '<div class="ibig" style="color:#F0F5FF">' + ppTxt(p) + '<span>семьи</span></div>' +
        '<div class="is">' + lbl('EST:TP-MASS-R', 'place', { n: p.yes_count, N: p.N, pct: ppTxt(p), t0: win.split('–')[0], t1: win.split('–')[1], band: band(z.price_low, z.price_high) }) + '</div>' +
        '<div class="ir">' + inW + ' — в этой полосе ' + z.n_zone + '<b>' + ppTxt(pw) + '</b></div>';
    }
    const r = tpReachPass(F, z);
    return '<div class="ibig" style="color:#F0F5FF">' + ppTxt(r) + '<span>дошли до ' + sd(z.price_low / 10) + ' SD</span></div>' +
      '<div class="is" style="color:' + cfg.X + '">дошли до ' + sd(z.price_low / 10) + ' SD: ' + r.yes_count + ' ' + inW + '</div>' +
      '<div class="ir">ход кончился в этой полосе: ' + z.n_zone + ' из ' + nw + '<b>' + ppTxt(pw) + '</b></div>';
  }
  // ---------- TP-2.0 Ч12: the levels the window's sessions reached, 70 % and 50 % ----------
  // L_q: the highest level of the 0.1-SD grid that at least ceil(q |T_W|) of the window's sessions reached (their top at it
  // or further; EST:B-RX-BAND-X from L up)
  function tpLevels(F) {
    const N = F.N, ks = F.ev.X.pts.map(q => q.k).sort((a, b) => b - a), out = [];
    if (!N) return out;
    for (const [q, den] of [[70, 100], [50, 100]]) {
      const need = Math.ceil(q * N / den);
      if (ks.length < need) continue;
      const k = ks[need - 1];                                      // the need-th highest cell: that many tops at k or above
      out.push({ q, k, p: tpReachPass(F, { price_low: k }) });
    }
    return out;
  }
  // operator 07.12 (night): «если при V1 были достигнуты уже 50-70 … я должен видеть, что 70%, пускай тускло, но что они
  // светятся, что они были перебиты первичным V1 … и также там для позже V1 и V2 линии» — when the window on screen is a
  // later one (W2, «позже»: today's deepest point moved on, or a pin / hover), the 70 % / 50 % of every EARLIER window that
  // price already traded at today (from the session start, as tpBorn) stay: dim, thin, short dash, named by their window
  // in the price column. A level never touched is not kept (it says nothing achieved); one at the price of a line already
  // drawn is not drawn twice (the earlier window first).
  // strict (for the bridge): null while an earlier window's family is still loading, so a page just opened does not tell
  // TradingView «none» for a moment (07.12 night: every reload flickered the dim line off and on)
  function tpPrior(F, ctx, strict) {
    const tp = F && F._tp;
    if (!tp || !tp.w || !tp.byW || !ctx) return [];
    const seen = new Set(tpLevels(F).map(L => L.k)), out = [];
    for (const w of TP_WINDOWS.slice(0, Math.max(0, TP_WINDOWS.indexOf(tp.w)))) {
      const G = tp.byW[w];
      if (!G) { if (strict && w in tp.byW) return null; continue; }
      for (const L of tpLevels(G)) {
        if (seen.has(L.k) || tpLvlHit(G, ctx, L) == null) continue;
        seen.add(L.k); out.push(Object.assign({ w, G }, L));
      }
    }
    return out;
  }
  const tpPriorText = (L, nar) => nar ? TP_NAME[L.w] + ' ' + L.q + '%' : TP_NAME[L.w] + ' · ' + L.q + '% · ' + sd(L.k / 10);
  // the same levels over the whole chart (operator 24.11: «чтобы она переходила прямо на весь график»), in the column's
  // dash; a level already reached today is not carried over the chart
  let TP_LBL = [];   // the places' name boxes of the last frame (app.js render); unused since 07.12 (tpReachLines draws through)
  // operator 07.12: with no column (projW 0) the lines were drawn here in the old 24.11 manner (cfg.X, 50 % short dash,
  // a reached level dropped) and never turned dashed on a touch; now one drawing for both cases: tpReachLines
  function tpReachChart(c, ctx) {
    const F = ctx.F;
    if (!F._tp || !F._tp.w || V.projW) return;                    // with the column, app.js calls tpReachLines itself
    tpReachLines(c, F, ctx);
  }
  // the voice of these levels (operator 24.11: «уведомления про достижение 70 % и 50 %»): the page hands the levels it
  // shows for the running session to the local server, whose minute poll says when the price reaches them
  // (lab/dr_voice.py; a level reached before it was handed over is not said)
  let TP_VOICE = { sig: null, t: 0 }, TP_VOICE_PAGE = null;
  function tpVoice(ctx) {
    let F = ctx.F;
    // operator 16.12 (the choice left to us: «я хочу, чтобы решения принимали вы»): the voice and TradingView take their
    // levels and window points ONLY from the hidden voice page (lab/voice_page.mjs, its own Edge profile marks itself
    // with drlab.voice235 = 1); the operator's own tabs draw as before and hand over nothing, so two pages that see the
    // day differently (15.12 21:05: TradingView flipped between 26 089,25 and 26 036,95) can no longer fight
    if (TP_VOICE_PAGE === null) { try { TP_VOICE_PAGE = localStorage.getItem('drlab.voice235') === '1'; } catch (e) { TP_VOICE_PAGE = false; } }
    if (!TP_VOICE_PAGE) return;
    if (!F || A.src !== 'live' || st.rp != null || !ctx.s) return;
    // operator 07.12 (later): «50-70 не удаляется, даже если DR сломан … остаются до конца временного окна» — after the
    // break the page hands over the lines kept from before it (tpKeep), so TradingView keeps them too until the session
    // end (lab/tv_bridge.py removes them then); the voice still stops counting at the break (lab/dr_voice.py). A page on
    // «Исходная» after the break hands over nothing (the break-view pages and the hidden voice page do), and while the
    // kept family is still loading nothing is sent, so TradingView keeps what it has.
    if (ctx.s.failed) { if (!F.brk) return; F = ctx.keep && ctx.keep.G; if (!F) return; }
    if (!F._tp || !F._tp.w || F.brk) return;
    // operator 04.12: the voice says the 70 % / 50 % of the window at rest (today's window, else W1) whoever looks: a hovered
    // or pinned window is the operator's look, not the voice's, so every page (his and the hidden voice page,
    // lab/voice_page.mjs) hands over the same levels
    if (F._tp.hover || F._tp.why === 'pin') return;
    // operator 07.12: «перенеси на бейс» — the bridge draws them on TradingView as here: dashed whole once touched (hit)
    const levels = tpLevels(F).filter(L => L.p.pct != null).map(L => ({ q: L.q, price: F.u2p(L.k / 10), hit: tpLvlHit(F, ctx, L) != null }));
    // operator 04.12: the voice also says when the family's pullback window W1 begins and ends (day minutes, as the server's)
    const W1 = F._tp.clock && F._tp.clock.windows.W1, w1 = W1 ? [F.f + 15 * W1[0], F.f + 15 * W1[1]] : null;
    // operator 07.12 (night): the earlier windows' levels price already reached (tpPrior) go to TradingView too, dim and
    // named by their window; never said by the voice (they are reached already)
    const pr = tpPrior(F, ctx, true), prior = pr ? pr.map(L => ({ w: L.w, q: L.q, price: L.G.u2p(L.k / 10) })) : undefined;   // undefined: not sent
    // operator 15.12: «если мы инвалидируем V2 … голосом … на всех инструментах» — the active window's hold (its name and the
    // high / low of the M5 holding today's deepest pullback, as the window's mark on the chart, tpHoldMarks) and the
    // windows' clock in day minutes; the server says once when a closed M5 goes beyond it in another window
    const tdy = F._tp.today, hb = tdy && tdy.w && tpHoldPts(F, tdy)[tdy.w], hbar = hb != null ? ctx.D.bars.find(q => q.t + 5 === hb) : null;
    const hold = hbar ? { w: tdy.w, t: hbar.t, price: F.d0 < 0 ? hbar.h : hbar.l } : null;
    const wins = {};
    for (const w of TP_WINDOWS) { const W = F._tp.clock && F._tp.clock.windows[w]; if (W) wins[w] = [F.f + 15 * W[0], F.f + 15 * W[1]]; }
    const body = JSON.stringify({ instrument: A.inst, session: ctx.s.k, side: F.side, edge: F.e0, width: F.w0, levels, w1, prior, hold, wins }), t = Date.now();
    if (body === TP_VOICE.sig && t - TP_VOICE.t < 60000) return;
    TP_VOICE = { sig: body, t };
    fetch('/api/voice/levels', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-DRLab-Voice': '1' }, body }).catch(() => { /* no voice, the chart stays */ });
  }
  // operator 04.12: «яркость сделай синего цвета больше … более визуально привлекателен, насыщенный» — the 70 % / 50 % lines
  // and their words in a saturated, brighter blue of their own (the band's X columns keep cfg.X)
  const TP_BLUE = '#2F8CFF';
  function tpReachMarks(c, F, A_, top0, bot0, ctx_) {
    const f = tpFade(F), nm = G => G && G._tp && G._tp.w ? TP_NAME[G._tp.w] : null;   // 15.12: the window at rest, the hovered beside
    if (f.base) { tpReachMarksOf(c, f.base, A_, top0, bot0, ctx_, 1, true, null); tpReachMarksOf(c, F, A_, top0, bot0, ctx_, f.fa, false, nm(F)); }
    else { tpReachMarksOf(c, F, A_, top0, bot0, ctx_, 1, true, null); if (f.ghost) tpReachMarksOf(c, f.ghost, A_, top0, bot0, ctx_, f.ga, false, nm(f.ghost)); }
    // operator 15.12: a pressed window is easy to forget — the column says so at its top, and what TradingView and the voice
    // show instead when that is another window
    const P = F && F._tp;
    if (P && TP.pin && P.byW && P.byW[TP.pin]) {
      const nar = A_.w < 80, t1 = '🔒 ' + TP_NAME[TP.pin], t2 = P.auto && P.auto !== TP.pin ? 'TV: ' + TP_NAME[P.auto] : '';
      c.save(); c.textBaseline = 'top'; c.font = (nar ? '700 9.5px ' : '700 10.5px ') + FONT;
      const w1 = c.measureText(t1).width; c.font = (nar ? '600 9px ' : '600 10px ') + FONT;
      const w2 = t2 ? c.measureText(t2).width : 0, tw = Math.max(w1, w2), tx = nar ? A_.x + 3 : A_.x + A_.w - tw - 6, ty = top0 + 3;
      c.fillStyle = 'rgba(11,12,16,.88)'; c.fillRect(tx - 3, ty - 1, tw + 6, t2 ? 27 : 14);
      c.font = (nar ? '700 9.5px ' : '700 10.5px ') + FONT; c.fillStyle = 'rgba(240,245,255,0.95)'; c.fillText(t1, tx, ty);
      if (t2) { c.font = (nar ? '600 9px ' : '600 10px ') + FONT; c.fillStyle = rgba(TP_BLUE, 0.7); c.fillText(t2, tx, ty + 13); }
      c.restore();
    }
  }
  function tpReachMarksOf(c, F, A_, top0, bot0, ctx_, fa, prior, wname) {
    for (const L of tpLevels(F)) {
      const y = Math.round(V.Y(F.u2p(L.k / 10)));                 // 2 px wide: on the pixel edge (operator 25.11: bolder)
      if (y < top0 || y > bot0) continue;
      const hit = ctx_ && tpLvlHit(F, ctx_, L) != null;                // touched: a little dimmer
      // operator 03.12 (later): one solid line from the chart through the price scale into this column, no gap, no dash
      // operator 04.12: dashed here too once touched, so the line reads the same from the chart into the column
      c.save(); c.strokeStyle = rgba(TP_BLUE, (hit ? 0.75 : 1) * fa); c.lineWidth = 2; c.setLineDash(hit ? [6, 4] : []);
      c.beginPath(); c.moveTo(Math.min(V.plot.w, A_.x + 2), y); c.lineTo(A_.x + A_.w - 2, y); c.stroke(); c.restore();
      // operator 24.11: the words UNDER their line, on a dark plate, never over the bars' numbers (drawProjRX keeps
      // their rows free: tpReachRows)
      // operator 03.12 (evening): in the narrow column the words fit inside it, from its left edge
      // operator 04.12: the words bigger (were 8.5 / 9.5 px)
      const nar = A_.w < 80;
      c.font = (nar ? '700 10px ' : '700 11.5px ') + FONT; c.textBaseline = 'top';
      // the hovered window's words carry its name (in the narrow column without the SD, as the earlier windows' words)
      const t = wname ? (nar ? wname + ' ' + L.q + '%' : wname + ' · ' + L.q + '% · ' + sd(L.k / 10)) : L.q + '% · ' + sd(L.k / 10), tw = c.measureText(t).width, tx = nar ? A_.x + 3 : A_.x + A_.w - tw - 6;
      c.fillStyle = 'rgba(11,12,16,' + (0.88 * fa) + ')'; c.fillRect(tx - 3, y + 1, tw + 6, nar ? 13 : 15);
      // operator 03.12 (later): no circle here — circles are only for STD steps of different sessions that meet
      c.fillStyle = rgba(TP_BLUE, (hit ? 0.7 : 1) * fa); c.fillText(t, tx, y + 2);
    }
    // the earlier windows' levels price already reached (tpPrior): dim, their window's name first
    for (const L of ctx_ && prior ? tpPrior(F, ctx_) : []) {
      const y = Math.round(V.Y(L.G.u2p(L.k / 10)));
      if (y < top0 || y > bot0) continue;
      c.save(); c.strokeStyle = rgba(TP_BLUE, 0.6); c.lineWidth = 1.5; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(Math.min(V.plot.w, A_.x + 2), y); c.lineTo(A_.x + A_.w - 2, y); c.stroke(); c.restore();
      const nar = A_.w < 80;
      c.font = (nar ? '600 9.5px ' : '600 10.5px ') + FONT; c.textBaseline = 'top';
      const t = tpPriorText(L, nar), tw = c.measureText(t).width, tx = nar ? A_.x + 3 : A_.x + A_.w - tw - 6;
      c.fillStyle = 'rgba(11,12,16,.85)'; c.fillRect(tx - 3, y + 1, tw + 6, nar ? 12 : 14);
      // operator 07.12 (night): «этот V1 … 70% … помещать в красную рамочку … будет мне напоминать о том, что есть ещё другие
      // линии» — a small red frame (the red of an overtaken window, cfg.missC) round the earlier window's word
      c.strokeStyle = rgba(cfg.missC, 0.95); c.lineWidth = 1.2; c.strokeRect(Math.round(tx - 3) + 0.5, Math.round(y + 1) + 0.5, Math.round(tw + 6), nar ? 12 : 14);
      c.fillStyle = rgba(TP_BLUE, 0.75); c.fillText(t, tx, y + 2);
    }
  }
  // the rows the level words take in the price column, so its percentages there step aside
  // 15.12: while another window is hovered, the rows of the window at rest (drawn beside) and not that window's earlier ones
  const tpRestOf = F => F && F._tp && F._tp.hover && F._tp.rest && F._tp.byW ? F._tp.byW[F._tp.rest] || null : null;
  const tpReachRows = (F, top0, bot0, ctx_) => tpLevels(F).map(L => Math.round(V.Y(F.u2p(L.k / 10))) + 7)
    .concat(tpRestOf(F) ? tpLevels(tpRestOf(F)).map(L => Math.round(V.Y(tpRestOf(F).u2p(L.k / 10))) + 7) : [])
    .concat(ctx_ ? tpPrior(tpRestOf(F) || F, ctx_).map(L => Math.round(V.Y(L.G.u2p(L.k / 10))) + 7) : []).filter(y => y > top0 && y < bot0);
  // the same levels across the whole chart, under the candles (operator 24.11: the lines do not stop at the column)
  // operator 03.12: as every other level of 23.5 — solid while the level is still ahead (valid), dashed from the M5 that
  // traded at it, the same width but a little dimmer; 70 % and 50 % are told apart by brightness and their words in the
  // price column, no longer by the dash. Born with the window of today's pullback (its start), so a touch before the
  // window does not count.
  // operator 07.12: «цена коснулась, но не отображается» (NQ: touched at 04:20 in W1, then today's deepest point fell into
  // W2 and the touch, before W2's start, was dropped) — a touch counts from the session start, whatever window is shown
  function tpBorn(F) { return F.f; }
  // operator 07.12 (later): «когда ломается DR … удаляются 50-70 … Нет, не удаляем, они остаются до конца временного окна
  // … своей сессии» — after the break the screen shows the break family, which has no 70 % / 50 %; the lines of the
  // confirmation family stay as they stood on the last M5 before the breaking one (its window at rest, as the voice hands
  // them over: no pin, no hover), across the chart, solid until price trades at them, dashed after — until the session
  // ends. Read on the session's own family (one per session, famKey), so nothing new is asked of the server once the
  // page has seen the session confirmed.
  function tpKeep(D, s) {
    if (!s || !s.failed || !tpOn()) return null;
    const obs = s.failed - 5, s1 = sess(D, s.k, obs, false);
    if (!s1 || s1.failed || !s1.conf || s1.side !== s.side) return null;
    const last = TP.last, pin = st.pin, tpin = TP.pin, lc = LBLC1.on;
    let G = null;
    try {
      TP.pin = null; LBLC1.on = true;
      const F1 = snapOf(D, s1, true);
      G = F1 && !F1.brk ? tpView(D, s1, F1, { live: false, obs }) : null;
    } finally { TP.last = last; st.pin = pin; TP.pin = tpin; LBLC1.on = lc; }
    return G && G._tp && G._tp.w ? { G } : null;
  }
  const tpLvlHit = (F, ctx, L) => reachT(ctx, F.u2p(L.k / 10), tpBorn(F));
  // operator 15.12: «когда активно моим нажатием позже, чтобы V1 или V2, на который я перевяжу мышку, чтобы они проявлялись
  // как бы из пустоты … медленнее, и потом становились ярко, чтобы я видел именно саму динамику» (answers of the same
  // morning: to see where the target moves; the pressed window's lines stay bright; ~1 s; off the window they fade out
  // ~0.5 s; only the 70 % / 50 % lines and their words; at rest too). While the mouse is on another window than the one at
  // rest (pressed, else today's), the window at rest keeps its 70 % / 50 % as they are and the hovered window's come up
  // beside them from nothing, named by their window («W2 · 70% · +1,4»); off it they fade out. Frames are asked only while
  // a fade runs. Only the drawing: the voice and TradingView still take the window at rest (tpVoice).
  // operator 15.12 (later): «они не просто проявляются, они пульсируют … те, которые не в замочке … чтобы я именно видел,
  // на которые я держу мышку, но не кликаю» — once come up, the hovered window's lines breathe between full and
  // 1 − TP_PULSE_DEPTH every TP_PULSE_MS while the mouse stays; the pressed (or at rest) window's lines stay steady
  const TP_FADE_IN = 1000, TP_FADE_OUT = 500, TP_PULSE_MS = 1200, TP_PULSE_DEPTH = 0.45;
  let TP_FADE = { w: null, G: null, dir: null, t0: 0, a0: 0 };
  const tpEase = x => x * x * (3 - 2 * x);
  function tpFadeA(now) {
    const f = TP_FADE;
    if (f.dir === 'in') return f.a0 + (1 - f.a0) * tpEase(Math.min(1, (now - f.t0) / (TP_FADE_IN * (1 - f.a0) || 1)));
    if (f.dir === 'out') return f.a0 * (1 - tpEase(Math.min(1, (now - f.t0) / (TP_FADE_OUT * f.a0 || 1))));
    return 0;
  }
  // { base: the family at rest drawn beside (hover), F: the family drawn as the main one, fa: its alpha, ghost: a hovered
  // family fading out, ga: its alpha }
  function tpFade(F) {
    const tp = F && F._tp, now = performance.now(), base = tp && tp.hover && tp.rest && tp.byW && tp.byW[tp.rest];
    if (base) {
      if (TP_FADE.w !== tp.w || TP_FADE.dir !== 'in') {
        const a = TP_FADE.w === tp.w ? tpFadeA(now) : 0;           // back on the same window while it fades out: from where it is
        TP_FADE = { w: tp.w, G: F, dir: 'in', t0: now, a0: a };
      }
      TP_FADE.G = F;
      let fa = tpFadeA(now);
      const up = TP_FADE.t0 + TP_FADE_IN * (1 - TP_FADE.a0);              // come up by then; from then on it pulses
      if (now >= up) fa = 1 - TP_PULSE_DEPTH * (1 - Math.cos(2 * Math.PI * (now - up) / TP_PULSE_MS)) / 2;
      TP_FADE.last = fa;
      requestAnimationFrame(() => redraw());                              // frames only while the mouse is on the window
      return { base, fa, ghost: null };
    }
    if (TP_FADE.dir === 'in') TP_FADE = { w: TP_FADE.w, G: TP_FADE.G, dir: 'out', t0: now, a0: TP_FADE.last != null ? TP_FADE.last : tpFadeA(now) };
    if (TP_FADE.dir === 'out') {
      const ga = tpFadeA(now);
      if (ga > 0.002 && TP_FADE.G && TP_FADE.G !== F) { requestAnimationFrame(() => redraw()); return { base: null, fa: 1, ghost: TP_FADE.G, ga }; }
      TP_FADE = { w: null, G: null, dir: null, t0: 0, a0: 0 };
    }
    return { base: null, fa: 1, ghost: null };
  }
  function tpReachLines(c, F, ctx) {
    const f = tpFade(F);
    if (f.base) { tpReachLinesOf(c, f.base, ctx, 1, true); tpReachLinesOf(c, F, ctx, f.fa, false); }
    else { tpReachLinesOf(c, F, ctx, 1, true); if (f.ghost) tpReachLinesOf(c, f.ghost, ctx, f.ga, false); }
  }
  function tpReachLinesOf(c, F, ctx, fa, prior) {
    for (const L of tpLevels(F)) {
      const y = Math.round(V.Y(F.u2p(L.k / 10)));                 // 2 px wide: on the pixel edge (operator 25.11: bolder)
      if (y < 0 || y > V.plot.h) continue;
      const a = (L.q === 70 ? 1 : 0.8) * fa, lw = LW(2);
      const col = TP_BLUE;   // operator 03.12: blue as its 70 % / 50 % even on a STD step («к чему эта линия относится»)
      // operator 03.12 (later): across the whole scene, no gap; operator 04.12: «когда их инструмент пересекает, они
      // становятся пунктиром … а не сплошными, когда были до этого» — the 03.12 rule is back: solid up to the M5 that traded
      // at the level, dashed from it on (same width, a little dimmer); never touched — solid to the edge
      // operator 07.12: «чтобы они тоже вставали штрих-пунктиром, а не сплошные» — once touched, the WHOLE line is dashed,
      // from the left edge too (before: solid up to the touch, dashed after); never touched — solid to the edge
      const hit = tpLvlHit(F, ctx, L) != null;
      c.save(); c.lineWidth = lw; c.strokeStyle = rgba(col, LA(hit ? a * 0.75 : a)); c.setLineDash(hit ? [6, 4] : []);
      c.beginPath(); c.moveTo(0, y); c.lineTo(V.plot.w, y); c.stroke();
      c.restore();
    }
    // operator 07.12 (night): the earlier windows' levels price already reached stay, dim (tpPrior) — of the window at rest
    for (const L of prior ? tpPrior(F, ctx) : []) {
      const y = Math.round(V.Y(L.G.u2p(L.k / 10)));
      if (y < 0 || y > V.plot.h) continue;
      c.save(); c.lineWidth = LW(1.5); c.strokeStyle = rgba(TP_BLUE, LA(L.q === 70 ? 0.6 : 0.48)); c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(0, y); c.lineTo(V.plot.w, y); c.stroke(); c.restore();
    }
  }
  // ---------- TP-2.0 Ч13: how the DR ended for the family's sessions that by this clock had gone as deep ----------
  // CS:TP-DEPTH-AT-CUT-1: eligible at the cut as in «Сейчас» (own activation before it, a complete prefix, the DR still
  // whole) and their deepest point against the activation up to the cut at today's or deeper (exact, integers);
  // EST:TP-DR-AT-DEPTH, one passport per category, re-derived by the server (lab/contract.py::ref_tp_depth_set)
  function tpDepth(F, ctx) {
    const Fb = F._tp.A, today = F._tp.today;
    if (!Fb || !today || !Fb.grid) return null;
    const sl = today.sl, rt = today.lo, wt = Fb.w0t, set = [];
    for (const m of Fb.M) {
      const pre = [];
      for (let j = 0; j < Fb.grid.length; j++) if (Fb.grid[j] > m.act && Fb.grid[j] <= sl) pre.push(m.path[j]);
      if (!pre.length || pre.some(q => q == null) || pre.some(q => q[2] < m.oppv)) continue;
      if (Math.min(...pre.map(q => q[0])) * wt <= rt * m.w) set.push(m);
    }
    const cnt = { HELD: set.filter(m => m.outcome === 'held').length, BROKEN: set.filter(m => m.outcome === 'broken').length, UNKNOWN: set.filter(m => m.outcome === 'unknown').length, ALL: set.length };
    const pass = {};
    for (const cat of ['ALL', 'HELD', 'BROKEN', 'UNKNOWN'])
      pass[cat] = pp(Fb, { estimand: 'EST:TP-DR-AT-DEPTH', case_set: 'CS:TP-DEPTH-AT-CUT-1', params: { cut: sl, category: cat }, event_id: 'DR', region_kind: 'category', start_rule: Fb.from, end_rule: 'до ' + clk(Fb.end),
        yes_count: cnt[cat], display_scope: 'panel', phrase: '', horizon: hzOf(Fb) });
    return { cut: sl, u: today.u, D: cnt.ALL, held: cnt.HELD, broken: cnt.BROKEN, unknown: cnt.UNKNOWN, pass };
  }
  function tpDepthRow(F, ctx) {
    const d = tpDepth(F, ctx);
    if (!d) return '';
    const held = ['ALL', 'HELD', 'BROKEN', 'UNKNOWN'].some(k => d.pass[k].violation) ? '—' : null, cut = clk(d.cut);
    if (!d.D) return '<div class="p21-note" title="' + esc(lbl('EST:TP-DR-AT-DEPTH', 'title')) + '">' + lbl('EST:TP-DR-AT-DEPTH', 'none', { cut }) + '</div>';
    const txt = held || lbl('EST:TP-DR-AT-DEPTH', 'row', { cut, u: sd(Math.round(100 * d.u) / 100), D: d.D, held: d.held, broken: d.broken }) + (d.unknown ? lbl('EST:TP-DR-AT-DEPTH', 'row_unknown', { unknown: d.unknown }) : '');
    const hp = held ? '—' : pct(100 * d.held / d.D);
    return '<div class="p21-h second"><span title="' + esc(lbl('EST:TP-DR-AT-DEPTH', 'title')) + '">' + txt + (d.D < 20 ? ' · ' + lbl('EST:TP-DR-AT-DEPTH', 'few', { n: d.D }) : '') + '</span><span>устоял ' + hp + '</span></div>';
  }
  // the share of a stretch of the window's tops: EST:B-RX-WINDOW-X on the window family (its N = |T_W|)
  const tpXShare = (F, b0, b1) => { let n = 0; for (const [b, k] of F.ev.X.T) if (b >= b0 && b < b1) n += k; return evPass(F, 'X', 'time_band', null, [F.f + 15 * b0, F.f + 15 * b1], n); };
  // a line of the clock: by the close of its M5 the half (70 %) of the set's known events had happened; its number is the
  // E4 clock of the same family (EST:B-CLOCK, all prices, part EARLIER, cut = that close)
  function tpLines(F) {
    const out = [], P = F._tp;
    for (const [ev, G, mk] of [['R', P.T, P.clock], ['X', F, P.x]]) {
      if (!mk) continue;
      for (const id of ['median', 'p70']) {
        const q = mk[id];
        if (!q) continue;
        const cut = q.t + 5, n = G.ev[ev].pts.filter(p => p.t + 5 <= cut).length;
        out.push({ ev, id, t: q.t, cut, k: q.k, K: q.K, G, p: clockPass(G, ev, { k0: -100000, k1: 100000 }, 'EARLIER', cut, n) });
      }
    }
    return out;
  }
  // ---------- the band of TP (drawBand's place and manner: the same strip, columns, capsules and colours) ----------
  // Display focus only: one existing B-RX-REGION-R cell in the current TP window.
  function tpFocusOf(ctx) {
    const F = ctx.F, P = F && F._tp, W = P && P.clock.windows[P.w];
    if (!W || !F.rbx || st.mode !== 'bounds' || !st.L.zones || !st.L.proj || !st.L.strip || continuationMode() ||
      (typeof ancOn === 'function' && ancOn()) || (typeof antOn === 'function' && antOn()) || ctx.s.failed != null) return null;
    const reach = reachOf(F, ctx);
    if (!reach.known) return null;
    const cells = new Map();
    for (const q of F.ev.R.pts) {
      if (q.b < W[0] || q.b >= W[1]) continue;
      const key = q.k + '|' + q.b;
      const cell = cells.get(key) || { k: q.k, b: q.b, n: 0, ahead: 0, t0: F.f + 15 * q.b, t1: F.f + 15 * (q.b + 1) };
      cell.n++;
      if (q.t + 5 > reach.sl) cell.ahead++;
      cells.set(key, cell);
    }
    const pool = [...cells.values()].filter(q => q.ahead > 0 && reach.okCell('R', q.k, q.b));
    pool.sort((a, b) => b.n - a.n || a.b - b.b || b.k - a.k);
    const q = pool[0];
    if (!q) return null;
    const pass = evPass(F, 'R', 'region', [q.k, q.k + 1], [q.t0, q.t1], q.n);
    // At an interior M5 cut, subtract two verified clock counts on the same price band.
    const clocks = reach.sl > q.t0 && reach.sl < q.t1 ? [reach.sl, q.t1].map(cut => {
      const n = F.ev.R.pts.filter(p => p.k === q.k && p.t + 5 > cut).length;
      return clockPass(F, 'R', { k0: q.k, k1: q.k + 1 }, 'LATER', cut, n);
    }) : [];
    const remaining = clocks.length ? clocks[0].yes_count - clocks[1].yes_count : q.n;
    const shown = !!pass.checked && !pass.violation;
    const count = shown && clocks.every(p => p.checked && !p.violation) && remaining === q.ahead ? remaining : null;
    return { ...q, pass, clocks, count, active: true, shown };
  }
  function tpFocusColor(q) { return q.active ? mixW(cfg.R, 0.38) : cfg.projDoneC; }
  // One active-zone marker across R and X. The clock and today's closed M5 decide visibility.
  function tpPulse(ctx) {
    const el = dom('tp-pulse'), F = ctx.F;
    if (!F?._tp || st.mode !== 'bounds' || !st.L.zones || continuationMode() || ancOn() || antOn() || ctx.s.failed != null) {
      el.hidden = true; return;
    }
    const reach = reachOf(F, ctx), sl = reach.sl;
    if (!F._tp.w || !reach.known || !reach.cur.X || sl >= F.end) { el.hidden = true; return; }
    const activeR = [{ w: F._tp.w, G: F }, ...tpOthers(ctx)].find(({ w }) => {
      const W = tpWinT(F, w);
      return W && sl >= W[0] && sl < W[1];
    });
    const cells = [];
    for (const [ev, G] of [['R', activeR?.G], ['X', F]]) {
      if (!G) continue;
      const r = G === F ? reach : reachOf(G, ctx);
      if (!r.known) continue;
      const zones = G.zones[ev]?.zones || [], status = zoneStatus(G, ctx, ev), counts = new Map(), eligible = new Map();
      for (const q of G.ev[ev].pts) {
        const t0 = G.f + 15 * q.b, key = q.k + '|' + q.b;
        if (q.t + 5 <= sl || sl < t0 || sl >= t0 + 15 || !r.okCell(ev, q.k, q.b)) continue;
        const i = G.zcell[ev].get(key);
        if (i == null || status[i] !== 'POSSIBLE' || zoneHeld(G, ev, i)) continue;
        if (!eligible.has(i)) eligible.set(i, visitState(G, ctx, null, null, zones[i], true).state === 'PENDING');
        if (!eligible.get(i)) continue;
        const cell = counts.get(key) || { ev, G, k: q.k, t0, n: 0 };
        cell.n++; counts.set(key, cell);
      }
      cells.push(...counts.values());
    }
    cells.sort((a, b) => b.n - a.n || a.ev.localeCompare(b.ev) || a.k - b.k);
    for (const q of cells) {
      const [top, bot] = cellY(q.G, q.k, q.k + 1);
      const end = Math.min(q.t0 + 15, q.G.end), x = V.X((sl + end) / 2), y = (top + bot) / 2;
      if (x < 8 || x > V.plot.w - 8 || y < 8 || y > V.plot.h - (V.bandOv || 0) - 8) continue;
      el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = cfg[q.ev];
      el.dataset.event = q.ev; el.hidden = false; return;
    }
    el.hidden = true;
  }
  function tpFocusPlot(c) {
    const q = V.tpFocus;
    if (!q?.shown) return;
    const [top, bot] = cellY(V.ctx.F, q.k, q.k + 1), x0 = V.X(q.t0), x1 = V.X(q.t1);
    const col = tpFocusColor(q);
    c.save();
    // operator 08.12: «1 из 65 дошел … рамка очень яркая … перебивает все свечи»: a thin quiet frame (was 1,5 px, 88 %)
    c.fillStyle = rgba(col, q.active ? 0.05 : 0.025);
    c.strokeStyle = rgba(col, q.active ? 0.42 : 0.22);
    c.lineWidth = 1;
    if (!q.active) c.setLineDash([3, 3]);
    c.fillRect(x0, top, x1 - x0, bot - top);
    c.strokeRect(x0, top, x1 - x0, bot - top);
    c.restore();
  }
  function tpFocusCount(c) {
    const q = V.tpFocus;
    if (q?.count == null) return;
    const [top, bot] = cellY(V.ctx.F, q.k, q.k + 1), x0 = V.X(q.t0), x1 = V.X(q.t1);
    const text = q.count + '/' + q.pass.N, fs = Math.min(9, bot - top - 4);
    if (fs < 7) return;
    c.save();
    c.font = '400 ' + fs + 'px ' + FONT;
    const tw = c.measureText(text).width, w = Math.min(tw, x1 - x0 - 4);
    if (w >= tw * 0.8) {
      const x = (x0 + x1) / 2, y = (top + bot) / 2;
      c.fillStyle = q.active ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.32)';   // operator 08.12: quieter (.76 / .50)
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, x, y, w);
      V.tpFocusCountLabel = text;
    }
    c.restore();
  }
  function tpBand(c, ctx) {
    const F = ctx.F, P = F._tp, T = P.T, tp = P.clock, B0 = V.band, h = hv(), sl = sliceOf(ctx), lk = V.lk, dir = F.d0 > 0 ? { X: -1, R: 1 } : { X: 1, R: -1 };
    const ov = V.bandOv = bandOverlay(ctx), B = { x: B0.x, y: B0.y - ov, w: B0.w, h: B0.h + ov };
    // one lane of capsules on R's side (where the zone capsules stood): the windows
    const LH = 15, lane = { R: 1, X: 0 }, upEv = dir.X < 0 ? 'X' : 'R', dnEv = upEv === 'X' ? 'R' : 'X';
    const top = B.y + 3 + lane[upEv] * (LH + 2) + 2, bot = B.y + B.h - 3 - lane[dnEv] * (LH + 2) - 2;
    const cy = pxY((top + bot) / 2), half = (bot - top) / 2 - 2;
    c.save(); c.beginPath(); c.rect(B.x, B.y, B.w, B.h); c.clip();
    c.fillStyle = '#0A0B0F'; c.fillRect(B0.x, B0.y, B0.w, B0.h);
    if (ov > 0) { const gr = c.createLinearGradient(0, B.y, 0, B0.y); gr.addColorStop(0, 'rgba(10,11,15,0)'); gr.addColorStop(1, 'rgba(10,11,15,.72)'); c.fillStyle = gr; c.fillRect(B.x, B.y, B.w, ov); }
    c.fillStyle = C.grid; c.fillRect(B0.x, B0.y, B0.w, 1);
    drawMidnight(c, B0.y, B0.y + B0.h);
    const focus = V.tpFocus;
    if (focus?.shown) {
      const x0 = V.X(focus.t0), x1 = V.X(focus.t1);
      c.fillStyle = rgba(tpFocusColor(focus), focus.active ? 0.85 : 0.35);
      c.fillRect(x0, B0.y + 1, x1 - x0, 2);
    }
    // TP-2.0: R — T's clock as a share of the whole family (N); X — the window's sessions, share of |T_W|. One scale per
    // colour (rule 3): each half has its own maximum, the halves are never compared by height.
    const nR = new Map(tp.cells), nX = F.ev.X.T, NR = (P.A && P.A.N) || T.N, NX = F.N;
    const mxE = { R: 1e-9, X: 1e-9 };
    for (const n of nR.values()) mxE.R = Math.max(mxE.R, n / NR);
    for (const n of nX.values()) mxE.X = Math.max(mxE.X, n / NX);
    const mx = Math.max(mxE.R, mxE.X), yOf = (ev, s) => cy + dir[ev] * (1 + half * Math.min(1, Math.max(0, s) / mxE[ev]));
    const bunchOf = b => tp.bunches.find(u => b >= u.b0 && b < u.b1), xc = P.xc, xBunchOf = b => xc && xc.bunches.find(u => b >= u.b0 && b < u.b1);
    const Wsel = P.w && tp.windows[P.w];
    const scenario = V.tpScenario;
    V.bandCols = []; V.bandVals = []; V.caps = []; V.hills = []; V.tpCaps = []; V.tpLines = [];
    for (let b = 0; b < F.nb; b++) {
      const t0 = F.f + 15 * b, x0 = V.X(t0) + 1, x1 = V.X(t0 + 15) - 1;
      if (x1 < B.x || x0 > B.x + B.w) continue;
      V.bandCols.push({ b, x0, x1 });
      const past = t0 + 15 <= sl, lit = !!(h && h.k === 'tcell' && b >= h.b0 && b < h.b1) || !!(lk && (lk.b === b || (lk.ties && lk.ties.includes(b))));
      for (const ev of ['X', 'R']) {
        const n = ev === 'R' ? nR.get(b) || 0 : nX.get(b) || 0, share = n / (ev === 'R' ? NR : NX), G = ev === 'R' ? T : F;
        if (!n) continue;
        // a withheld share (its passport «—», SWPC-1.1 M14) draws no column; its place stays empty
        if (ppHeld(G, 'EST:B-RX-WINDOW-' + ev, { b0: b, b1: b + 1 })) continue;
        const inW = ev === 'R' ? !!(Wsel && b >= Wsel[0] && b < Wsel[1]) : true, bu = ev === 'R' ? bunchOf(b) : xBunchOf(b), closeX = ev === 'X' && xc && b === xc.bHi;
        // operator 04.12: in the far view (three windows) only the columns of a bunch — the times where the family's
        // sessions crowd — are drawn; a lone column carries little, it comes back with ↺ or under the mouse
        if (V.far && !bu && !lit) continue;
        let a = 0.12 + 0.26 * Math.pow(share / mxE[ev], 0.7);
        if (past) a *= 0.5;
        if (!inW) a *= 0.6;                                   // outside the selected window: quieter, never hidden
        if (closeX) a *= 0.55;                                // the tops of the last 15 minutes: a move not ended before the close
        if (lit) a = Math.max(a, 0.5);
        if (bu) a = Math.max(a, (past ? 0.3 : 0.5) + 0.45 * share / mxE[ev]);   // a bunch: brighter (the author's darker time mode)
        // operator 25.11: the hue says WHAT (R amber, X blue), grey says the 15 minutes are over; whether the window is
        // still open is said by its capsule (green / grey), not by the columns
        c.fillStyle = rgba(past ? cfg.projDoneC : cfg[ev], Math.min(1, a * cfg.stripA / 80));
        const y = yOf(ev, share);
        c.fillRect(x0, Math.min(cy + dir[ev], y), x1 - x0, Math.abs(y - cy) - 1);
        const visit = ev === 'R' && scenario?.visits.get(b);
        if (visit) {
          const active = scenario.active?.b === b, top = Math.min(cy + dir.R, y), height = Math.abs(y - cy) - 1;
          c.save();
          c.strokeStyle = cfg.visitC;
          if (active && height > 1) { c.lineWidth = 2; c.strokeRect(x0 + 1, top + 1, Math.max(1, x1 - x0 - 2), Math.max(1, height - 2)); }
          if (x1 - x0 >= 12 && height >= 11) {
            c.font = '700 13px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = cfg.visitC;
            c.fillText('✓', (x0 + x1) / 2, top + height / 2);
          }
          c.restore();
        }
        if (closeX && Math.abs(y - cy) > 3) { c.save(); c.strokeStyle = rgba(cfg.X, 0.55); c.lineWidth = 1; c.setLineDash([2, 2]); c.strokeRect(pxX(x0), pxY(Math.min(cy + dir.X, y)), Math.max(1, Math.round(x1 - x0) - 1), Math.max(1, Math.round(Math.abs(y - cy) - 1) - 1)); c.restore(); }

      }
    }
    // the lines of the clock: the median solid, the 70 % mark dashed, each in its event's half
    for (const L of tpLines(F)) {
      const x = pxX(V.X(L.cut));
      if (x < B.x || x > B.x + B.w) continue;
      const y0 = cy + dir[L.ev], y1 = cy + dir[L.ev] * (half + 1), on = !!(h && h.k === 'tpline' && h.ev === L.ev && h.id === L.id), held = L.p.pct == null;
      c.save(); c.strokeStyle = rgba(cfg[L.ev], held ? 0.25 : on ? 1 : 0.85); c.lineWidth = on ? 2 : 1.3; c.setLineDash(L.id === 'p70' ? [4, 3] : []);
      c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); c.restore();
      V.tpLines.push({ ev: L.ev, id: L.id, x, y0: Math.min(y0, y1), y1: Math.max(y0, y1), ly: (y0 + y1) / 2 });
    }
    // the windows in the place of the zone capsules: the selected one outlined, the others a soft fill; «до окна» and «позже»
    // quieter. Each carries its name and its share of T (core §7: «у W % true-сессий откат до вершины был в этом окне»).
    const shares = TP_WINDOWS.filter(w => tp.windows[w]).map(w => ({ w, W: tp.windows[w], p: tpShare(F, tp.windows[w][0], tp.windows[w][1]) }));
    const capMax = Math.max(1e-9, ...shares.map(q => q.p.pct || 0));
    // operator 03.12: after a short confirmation the window capsules (W1, W2, «позже» …) stand at the TOP of the chart, out
    // of the way of the price going down; long — they stay at the bottom, as before. The columns of the band stay.
    const capsTop = F.d0 < 0, later = [];
    // operator 07.12: «W2 появляется только при приближении … когда чуть отдаляю — W1, а потом позже». A window of the clock
    // can be 15–30 minutes (NQ ODR 07.12: W1 04:15–04:45, W2 04:45–05:15), a few pixels in the far view: it was a dot with
    // no name. A capsule too narrow for its name gets the width of its name around its own time, and its neighbours step
    // aside (a long one gives up its edge, two short ones part half each); a capsule wide enough is untouched, so the near
    // view is as before. The time of a window stays in its title, the panel and the columns.
    c.font = '700 10.5px ' + FONT;
    const lay = shares.map(q => {
      const a = V.X(F.f + 15 * q.W[0]) + 1, b = V.X(F.f + 15 * q.W[1]) - 1, need = c.measureText(TP_NAME[q.w]).width + 18;
      if (b - a >= need) return { a, b, long: true };
      const m = (a + b) / 2;
      return { a: m - need / 2, b: m + need / 2, long: false };
    });
    for (let i = 1; i < lay.length; i++) {
      const P_ = lay[i - 1], Q = lay[i], ov = P_.b + 2 - Q.a;
      if (ov <= 0) continue;
      if (Q.long && Q.b - Q.a - ov >= 40) Q.a += ov;
      else if (P_.long && P_.b - P_.a - ov >= 40) P_.b -= ov;
      else { P_.a -= ov / 2; P_.b -= ov / 2; Q.a += ov / 2; Q.b += ov / 2; }
    }
    for (let i = lay.length - 2; i >= 0; i--) {          // a push to the left may now overlap the one before it
      const P_ = lay[i], Q = lay[i + 1], ov = P_.b + 2 - Q.a;
      if (ov > 0) { if (P_.long && P_.b - P_.a - ov >= 40) P_.b -= ov; else { P_.a -= ov; P_.b -= ov; } }
    }
    for (const [qi, { w, W, p }] of shares.entries()) {
      const x0 = lay[qi].a, x1 = lay[qi].b, wd = x1 - x0, y0 = capsTop ? 22 : dir.R < 0 ? B.y + 3 : B.y + B.h - 3 - LH + 2;
      if (x1 < B.x || x0 > B.x + B.w || wd < 4) continue;
      const draw = () => {
      const on = w === P.w, hov = !!(h && (h.k === 'tpwin' || h.k === 'tpzone') && h.id === w), side = w === 'BEFORE' || w === 'LATE', r = Math.pow((p.pct || 0) / capMax, 0.7);
      const hit = tpWindowVisit(F, ctx, w), cc = tpWindowColor(F, ctx, w);
      c.save(); c.globalAlpha = on || hov ? 1 : 0.8;
      c.fillStyle = rgba(cc, Math.min(1, ((on ? 0.3 : 0.1 + 0.16 * r) * (side ? 0.6 : 1) + (hov ? 0.08 : 0)) * cfg.capA / 100)); roundRect(c, x0, y0, wd, LH, LH / 2); c.fill();
      // operator 15.12 (the screen stayed on a pressed «позже» unnoticed): a pressed window wears a bright frame and a lock,
      // unlike one only shown or hovered; a second click on it takes the press off (tpPinWindow)
      const pinned = TP.pin === w;
      if (pinned) { c.strokeStyle = 'rgba(240,245,255,0.95)'; c.lineWidth = 1.6; roundRect(c, x0 + 0.8, y0 + 0.8, wd - 1.6, LH - 1.6, LH / 2); c.stroke(); }
      else if (on || hov) { c.strokeStyle = rgba(cc, on ? 0.75 : 0.5); c.lineWidth = 1; roundRect(c, x0 + 0.5, y0 + 0.5, wd - 1, LH - 1, LH / 2); c.stroke(); }
      c.beginPath(); c.rect(x0 + 2, y0, wd - 4, LH); c.clip();
      c.textBaseline = 'middle';
      let x = x0 + 9;
      if (pinned && wd >= 34) {                                           // the lock: a body and a shackle, 7 × 9 px
        const lx = x0 + 8, ly = y0 + LH / 2 - 1;
        c.strokeStyle = 'rgba(240,245,255,0.95)'; c.fillStyle = 'rgba(240,245,255,0.95)'; c.lineWidth = 1.3;
        c.beginPath(); c.arc(lx + 3.5, ly - 1, 2.4, Math.PI, 0); c.stroke();
        c.fillRect(lx, ly - 1, 7, 5.5);
        x = x0 + 19;
      }
      c.font = '700 10.5px ' + FONT;
      const nw = c.measureText(TP_NAME[w]).width;
      c.font = '700 10.5px ' + FONT; c.fillStyle = rgba(side && !hit ? '#B8BEC9' : mixW(cc, 0.35), Math.min(1, (on ? 1 : 0.85) * cfg.capTxt / 100));
      if (wd >= nw + 14 + (x - x0 - 9)) c.fillText(TP_NAME[w], x, y0 + LH / 2 + 0.5);
      c.restore();
      V.tpCaps.push({ id: w, box: [x0, y0, wd, LH], color: cc, visitedAt: hit?.t ?? null });
      };
      if (capsTop) later.push(draw); else draw();
    }
    // the centre line, the slice, the names of the halves, the unknown mass (R of T, X of the window), as drawBand
    const xF = V.X(F.f), xE = V.X(F.end);
    c.fillStyle = 'rgba(209,212,220,.14)'; c.fillRect(Math.max(B.x, xF), cy, Math.min(B.x + B.w, xE) - Math.max(B.x, xF), 1);
    const xs = pxX(V.X(sl));
    if (xs > B.x && xs < B.x + B.w) { c.strokeStyle = 'rgba(209,212,220,.35)'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(xs, B.y + 1); c.lineTo(xs, B.y + B.h); c.stroke(); c.setLineDash([]); }
    c.textBaseline = 'middle';
    // operator 03.12: the names of the halves left of the band («R откат · доля семьи», «X продолжение · W1») are gone
    V.stripUnk = null;
    const uX = F.ev.X.unknown + F.ev.X.none, uR = T.ev.R.unknown + T.ev.R.none;
    if (uX + uR) {
      const x0 = Math.min(xE + 6, B.x + B.w - 40), w = 14;
      c.fillStyle = 'rgba(160,168,180,.45)';
      for (const [ev, u, n] of [['X', uX, NX], ['R', uR, NR]]) { if (!u) continue; const y = yOf(ev, u / n); c.fillRect(x0, Math.min(y, cy + dir[ev]), w, Math.abs(y - cy) - 1); }
      c.fillStyle = C.text2; c.font = '600 10.5px ' + FONT; c.fillText('?', x0 + w + 4, cy);
      V.stripUnk = [x0, top, w + 14, bot - top];
    }
    c.restore();
    for (const f of later) f();          // the capsules at the top of the chart, outside the band's clip
    tpHoldMarks(c, F, ctx, h);
    V.bandCy = cy;
    c.fillStyle = C.axis; c.fillRect(V.plot.w, B0.y, V.W - V.plot.w, B0.h);
    c.fillStyle = C.grid; c.fillRect(V.plot.w, B0.y, V.W - V.plot.w, 1); c.fillRect(V.plot.w, B0.y, 1, B0.h);
  }
  // operator 15.12: «где будет инвалидирована граница V1, V2 … мне не нужна линия» — the window's own name, small, at the
  // candle that holds its pullback: the M5 that set today's deepest point while that window held it (tpHeldWindows), over
  // its high for a short session, under its low for a long one. Price beyond that point moves the pullback on: the window
  // is overtaken. Only windows that have held today's deepest point have one; coloured by their state (ACTIVE green,
  // OVER dim red as on the band); always shown, brighter while the window is hovered. No line, no frame.
  function tpHoldPts(F, tdy) {
    if (tdy._pts) return tdy._pts;
    const tp = F._tp.clock, f = (F._tp.A || F).f, pts = {};
    let lo = Infinity;
    for (const r of tdy.rows || []) if (r.lo < lo) {
      lo = r.lo;
      const b = Math.floor((r.T - 5 - f) / 15), w = TP_WINDOWS.find(k => tp.windows[k] && b >= tp.windows[k][0] && b < tp.windows[k][1]);
      if (w) pts[w] = r.T;
    }
    return (tdy._pts = pts);
  }
  function tpHoldMarks(c, F, ctx, h) {
    const tdy = F._tp && F._tp.today;
    if (!tdy || !ctx || !ctx.D) return;
    const pts = tpHoldPts(F, tdy), up = F.d0 < 0, ST = TP_STATE_C();
    c.save(); c.beginPath(); c.rect(0, 0, V.plot.w, V.plot.h); c.clip();
    c.textAlign = 'center'; c.textBaseline = up ? 'bottom' : 'top';
    for (const w of TP_WINDOWS) {
      const T = pts[w], S = T != null && tpWindowState(F, ctx, w);
      if (!S || (S.state !== 'ACTIVE' && S.state !== 'OVER')) continue;
      const b = ctx.D.bars.find(q => q.t + 5 === T);
      if (!b) continue;
      const x = V.X(b.t + 2.5), y = up ? V.Y(b.h) - 4 : V.Y(b.l) + 4;
      const hov = !!(h && (h.k === 'tpwin' || h.k === 'tpzone') && h.id === w), act = S.state === 'ACTIVE';
      c.font = (hov ? '700 10px ' : '600 9.5px ') + FONT;
      const t = TP_NAME[w], tw = c.measureText(t).width;
      c.fillStyle = 'rgba(11,12,16,' + (hov ? 0.6 : 0.4) + ')'; c.fillRect(x - tw / 2 - 2, up ? y - 11 : y, tw + 4, 11);
      c.fillStyle = rgba(ST[S.state], hov ? 1 : act ? 0.85 : 0.5);
      c.fillText(t, x, y + 0.5);
    }
    c.restore();
  }
  function tpHit(x, y) {
    const inBox = a => x >= a.box[0] && x <= a.box[0] + a.box[2] && y >= a.box[1] && y <= a.box[1] + a.box[3];
    // a capsule under the mouse holds it a few pixels beyond its edge, so a small tremor of the hand does not flip the
    // screen between the window and a 15-minute column (operator 24.11: «мельтешит»)
    const h0 = st.hover, held = a => h0 && h0.k === 'tpwin' && h0.id === a.id && x >= a.box[0] - 4 && x <= a.box[0] + a.box[2] + 4 && y >= a.box[1] - 8 && y <= a.box[1] + a.box[3] + 8;
    const w = (V.tpCaps || []).find(held) || (V.tpCaps || []).find(inBox);
    if (w) return { k: 'tpwin', id: w.id, src: 'strip' };
    // a line of the clock answers only at its mark («½», «70%»), not along its whole height: passing the mouse across the
    // columns no longer flips between a column and a line (operator 24.11)
    const L = (V.tpLines || []).find(q => x >= q.x - 3 && x <= q.x + 24 && Math.abs(y - q.ly) <= 7);
    if (L) return { k: 'tpline', ev: L.ev, id: L.id, src: 'strip' };
    return null;
  }
  // a click on a window (on the band or its row in the panel) fixes it; a second click lets go (back to W1)
  function tpPinWindow(w) { TP.pin = TP.pin === w ? null : w; st.pin = null; st.hover = null; tip.hidden = true; render(true); }
  // the window's peak 15 minutes: the cell of T's clock inside the window that holds most of its pullbacks (the earliest of
  // equal ones), the time the trader reads off the window (operator 05.11: «в какое время будет этот максимальный откат…
  // не просто как позже, а более уточнённый»)
  function tpWinPeak(F, w) {
    const tp = F._tp.clock, W = tp.windows[w];
    if (!W) return null;
    let best = null;
    for (const [b, n] of tp.cells) if (b >= W[0] && b < W[1] && (!best || n > best.n)) best = { b, n };
    return best && { b: best.b, n: best.n, t0: F.f + 15 * best.b, t1: F.f + 15 * best.b + 15 };
  }
  // Colour reflects an observed visit to a registered R place, never the passage of time alone.
  function tpWindowVisit(F, ctx, w) {
    const G = tpSnap(ctx.D, ctx.s, w, F._tp.T);
    let first = null;
    for (const z of G?.zones.R?.zones || []) {
      const v = visitState(G, ctx, null, null, z, true);
      if (v.state === 'VISITED' && (!first || v.t < first.t)) first = { G, z, t: v.t };
    }
    return first;
  }
  // operator 07.12 (night): «чтобы я постоянно понимал, какой сценарий валиден … когда они активные, они зеленые … V1 и
  // V2 уже не просто серыми быть, а как-то красными». A window's state follows R itself — the deepest point against the
  // move before the top — read on today's candles so far (tpToday):
  //   ACTIVE  the window holds today's deepest pullback so far: its scenario works now (green);
  //   OVER    an earlier window: price later went deeper than its pullback, the scenario moved on (red);
  //   MISSED  its time is over and price never went deeper there (red);
  //   NOW     its time runs: it takes over if price goes deeper than the active pullback (neutral);
  //   AHEAD   its time has not come (neutral).
  // The ✓ of a visited place stays a separate fact (tpWindowVisit); the colour is only this state.
  // the windows that held today's deepest point at some moment of the day (its running minimum on the closed M5), so an
  // earlier window that never held it is «не случилось», not «перебито» (audit 07.12 night: a jump W1 → «позже» left W2
  // red with «откат теперь в позже», as if W2 had once been in force)
  function tpHeldWindows(F, tdy) {
    if (tdy._held) return tdy._held;
    const tp = F._tp.clock, f = (F._tp.A || F).f, held = new Set();
    let lo = Infinity;
    for (const r of tdy.rows || []) if (r.lo < lo) {
      lo = r.lo;
      const b = Math.floor((r.T - 5 - f) / 15), w = TP_WINDOWS.find(k => tp.windows[k] && b >= tp.windows[k][0] && b < tp.windows[k][1]);
      if (w) held.add(w);
    }
    return (tdy._held = held);
  }
  function tpWindowState(F, ctx, w) {
    const W = F._tp.clock.windows[w], tdy = F._tp.today, sl = sliceOf(ctx);
    if (!W) return null;
    const t0 = F.f + 15 * W[0], t1 = F.f + 15 * W[1], i = TP_WINDOWS.indexOf(w);
    if (tdy && tdy.w === w) return { state: 'ACTIVE', at: tdy.t, lo: tdy.lo };
    if (tdy && tdy.w && i < TP_WINDOWS.indexOf(tdy.w)) return tpHeldWindows(F, tdy).has(w) ? { state: 'OVER', by: tdy.w, at: tdy.t } : { state: 'MISSED' };
    if (t1 <= Math.min(sl, F.end)) return { state: 'MISSED' };
    return { state: t0 <= sl ? 'NOW' : 'AHEAD' };
  }
  const TP_STATE_C = () => ({ ACTIVE: cfg.okC, OVER: cfg.missC, MISSED: cfg.missC, NOW: '#9AA3B2', AHEAD: '#7C8594' });
  function tpWindowColor(F, ctx, w) {
    const S = tpWindowState(F, ctx, w);
    return S ? TP_STATE_C()[S.state] : cfg.projDoneC;
  }
  // The candles provide ordered evidence for a visit and a separate extension.
  function tpScenario(ctx) {
    const F = ctx.F;
    if (!F?._tp) return null;
    const cut = Math.min(sliceOf(ctx), F.end), visits = new Map();
    const rows = todayRows(F, ctx).filter(r => r.T <= cut);
    const byTime = new Map(rows.map(r => [r.T, r]));
    const extremes = new Map();
    let high = actClose(F, ctx), complete = high != null;
    for (let t = F.act0 + 5; t <= cut; t += 5) {
      const row = byTime.get(t);
      if (!row || !complete) { complete = false; break; }
      high = Math.max(high, row.hi);
      extremes.set(t, high);
    }
    let active = null;
    for (const w of TP_WINDOWS) {
      if (!F._tp.clock.windows[w]) continue;
      const G = tpSnap(ctx.D, ctx.s, w, F._tp.T);
      for (const z of G?.zones.R?.zones || []) {
        const visit = visitState(G, ctx, null, null, z, true);
        if (visit.state !== 'VISITED') continue;
        const t = visit.t, b = Math.floor((t - 5 - F.f) / 15);
        const threshold = extremes.get(t);
        const extension = threshold == null ? null : rows.find(r => r.T > t && extremes.has(r.T) &&
          (!ctx.s.failed || r.T < ctx.s.failed) && r.hi > threshold)?.T ?? null;
        const evidence = { G, z, w, t, b, extension };
        const prev = visits.get(b);
        if (!prev || (extension != null && prev.extension == null) ||
          ((extension == null) === (prev.extension == null) && t < prev.t)) visits.set(b, evidence);
        if (extension != null && (!active || t > active.t)) active = evidence;
      }
    }
    return { visits, active: complete && !ctx.s.failed && cut < F.end ? active : null };
  }
  // ---------- the pullback places of the other windows, always on the chart (operator 05.11) ----------
  // «Почему… на откат R я вижу только одно созвездие в W1… сделай так, чтобы я видел позже созвездие, тоже откаты, а не
  // так, чтобы я на них наводил мышку… может быть, в другом оформлении». The windows split T's pullbacks by time, so the
  // places of every window lie in its own hours: drawn together they are the whole map of T's pullbacks. The window on
  // screen keeps the full drawing (and its X); every other window's places of R are drawn quieter — a lighter haze, smaller
  // stars, the window's name before the place's — each with its share of ITS window's sessions (EST:B-ZONE-R on that
  // window family, verified like the rest). Under the mouse: the place's words and its hours; a click puts the window on
  // screen. X stays the window's on screen: its tops are the continuation of those sessions only.
  const TPG = { haze: 0.85, thread: 0.8, star: 0.85, starA: 0.85, label: 0.95, size: 0.85 };
  function tpOthers(ctx) {
    const F = ctx.F, P = F && F._tp, out = [];
    if (!P) return out;
    for (const w of TP_WINDOWS) {
      if (w === P.w || !P.clock.windows[w]) continue;
      const G = tpSnap(ctx.D, ctx.s, w, P.T);
      if (G) G._tpg = { F, w };                                        // TP-2.0: its places read the family share of the screen's F
      if (G && G.zones.R && G.zones.R.zones.length) out.push({ w, G });
    }
    return out;
  }
  // phase 'under' (before the candles): haze, threads and names; phase 'over' (after the candles): the stars and, under the
  // mouse, the place's outline
  function tpGhosts(c, ctx, phase) {
    if (phase === 'under') V.tpGhostHit = [];
    if (!ctx.F || !ctx.F._tp || !st.L.zones || st.mode !== 'bounds') return;
    const h = hv(), env = V.zoneEnv, sl = sliceOf(ctx), R0 = 1.7 * cfg.ptSize / 100;
    for (const { w, G } of tpOthers(ctx)) {
      const CL = cloudsOf(G), S = zoneLook(G, ctx, 'R'), wl = !!(h && h.k === 'tpwin' && h.id === w);
      CL.R.forEach((g, i) => {
        if (!g || zoneHeld(G, 'R', i)) return;           // a withheld place's share is «—»: no haze asserts it
        const on = !!(h && h.k === 'tpzone' && h.id === w && h.i === i), k = on || wl ? 1.5 : h && h.k !== 'stripBg' ? 0.6 : 1;
        const col = stateCol(cfg.R, S[i]), imp = expiredLook(S[i]), dim = imp ? 0.6 * cfg.spentA / 100 : S[i] === 'QUIET' ? 0.7 : S[i] === 'HOLDS' ? 1.15 : 1;
        if (phase === 'under') {
          const fa = cfg.cloudA / 100 * TPG.haze, ta = cfg.threadA / 100 * TPG.thread;
          c.save();
          hazeDraw(c, g, rgba(col, 0.5 * Math.min(0.5, 0.17 * k * dim * fa)), rgba(col, 0.5 * Math.min(0.45, 0.13 * k * dim * fa)));   // app.js (07.12 night)
          c.strokeStyle = rgba(col, Math.min(0.35, 0.13 * k * dim * ta)); c.lineWidth = 0.5;
          c.beginPath(); for (const s of g.mst) { c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); } c.stroke();
          c.restore();
          // the name «W2 · R1» and the share of the window's sessions, as the window on screen names its places (zoneMark),
          // smaller and quieter; off the candles it moves up or down in its own hours, never left into the past ('stay')
          if (env) zoneMark(c, ctx, G, 'R', i, g, g.z, S[i], col, h, env, { name: TP_NAME[w] + ' · ' + g.z.label, pass: tpMassPlace(ctx.F, w, g.z), size: TPG.size, alpha: TPG.label, k, stay: true, hit: box => V.tpGhostHit.push({ box, w, i, loops: g.hit }) });
          else V.tpGhostHit.push({ box: [0, 0, 0, 0], w, i, loops: g.hit });
          return;
        }
        if (!st.L.pts) return;
        c.save();
        const core = on ? null : starCore(G.ev.R.pts, ctx, q => pointZone(G, q) === i);   // only the core, as the window on screen (operator 03.12)
        for (const q of G.ev.R.pts) {
          if (pointZone(G, q) !== i || core && !core.has(q)) continue;
          const x = V.X(q.t + 2.5), y = V.Y(q.p);
          if (x < -4 || x > V.plot.w + 4 || y < -4 || y > V.plot.h + 4) continue;
          const a = ((q.t + 5 <= sl ? cfg.pastA : cfg.ptA) / 100) * 1.1 * TPG.starA * (on ? 0.25 : (k < 1 ? 0.6 : 1) * STAR_CORE.a) * dim;
          c.fillStyle = rgba(col, Math.min(1, a)); c.beginPath(); c.arc(x, y, R0 * TPG.star, 0, 6.2832); c.fill();
        }
        if (on) { c.strokeStyle = rgba(col, 0.22); c.lineWidth = 1; loopsPath(c, g.ln); c.stroke(); }
        c.restore();
      });
    }
  }
  // the place of another window under the mouse: its name first, then inside its haze (as the window on screen)
  function tpGhostAt(x, y, inside) {
    for (const q of V.tpGhostHit || []) {
      const ok = inside ? inLoops(q.loops, x, y) : x >= q.box[0] && x <= q.box[0] + q.box[2] && y >= q.box[1] && y <= q.box[1] + q.box[3];
      if (ok) return { k: 'tpzone', ev: 'R', id: q.w, i: q.i };
    }
    return null;
  }
  // under the mouse its whole time window over its prices, as a place of the window on screen (linkOf, 'zone')
  function tpGhostLink(ctx, h) {
    const g = tpOthers(ctx).find(q => q.w === h.id), G = g && g.G, z = G && G.zones.R.zones[h.i];
    if (!z || zoneHeld(G, 'R', h.i)) return;
    const bs = z.cell_mask.map(q => q[1]), ks = z.cell_mask.map(q => q[0]), t0 = G.f + 15 * Math.min(...bs), t1 = G.f + 15 * (Math.max(...bs) + 1);
    const look = zoneStatus(G, ctx, 'R')[h.i], spent = expiredLook(look);
    const tl = targetLook(G, ctx, { t1, look, z });
    V.lk = { ev: 'R', src: 'zone', t0, t1, k0: Math.min(...ks), k1: Math.max(...ks) + 1, sl: sliceOf(ctx), spent, hold: look === 'HOLDS', tl, marker: targetMarker(G, ctx, 'R', z) };
    V.win = Object.assign({ pA: null, pB: null }, V.win || {}, { t0, t1, col: tl.col });
  }
  // a click on such a place puts its window on screen and keeps the place under the inspector
  function tpPinGhost(h) { TP.pin = h.id; st.ev = 'R'; st.pin = null; st.pinZone = h.i + 1; st.hover = null; tip.hidden = true; render(true); }
  // ---------- the words under the mouse ----------
  // the window under the mouse: its share of T, then WHEN inside it (operator 05.11): its peak 15 minutes and by when half
  // of its sessions had their pullback, both over the window's sessions (EST:B-RX-WINDOW-R, EST:B-CLOCK-R on the window
  // family), and its places of R with their shares
  function tpWinTip(F, h, ctx) {
    const P = F._tp, tp = P.clock, W = tp.windows[h.id];
    if (!W) return '';
    const p = tpShare(F, W[0], W[1]), on = P.w === h.id, G = ctx ? tpSnap(ctx.D, ctx.s, h.id, P.T) : null, set = 'сессий окна ' + TP_NAME[h.id];
    const seen = ctx && tpWindowVisit(F, ctx, h.id);
    const S = tpWindowState(F, ctx || V.ctx, h.id), ST = TP_STATE_C();
    const stTxt = !S ? '' : S.state === 'ACTIVE' ? 'Действует: здесь самый глубокий откат сегодня — ' + clk(S.at) + '. Перестанет, если цена уйдёт глубже.'
      : S.state === 'OVER' ? 'Перебито: цена ушла глубже его отката — откат теперь в ' + TP_NAME[S.by] + ' (' + clk(S.at) + ').'
      : S.state === 'MISSED' ? 'Не случилось: время окна прошло, глубже действующего отката цена не зашла.'
      : S.state === 'NOW' ? 'Идёт: станет действующим, если цена уйдёт глубже нынешнего отката.' : 'Впереди: время окна ещё не началось.';
    let when = (stTxt ? '<div class="il" style="color:' + ST[S.state] + '">' + stTxt + '</div>' : '') +
      (seen ? '<div class="il" style="color:' + cfg.visitC + '">Посещено место ' + esc(seen.z.label) + ' · ' + clk(seen.t) + '</div>' : '');
    const pk = tpWinPeak(F, h.id);
    if (G && pk) {
      const n = G.ev.R.T.get(pk.b) || 0, pP = evPass(G, 'R', 'time_cell', null, [pk.t0, pk.t1], n);
      when += '<div class="il" style="color:' + cfg.R + '">Чаще всего откат в истории окна — ' + clk(pk.t0) + '–' + clk(pk.t1) + '</div>' +
        '<div class="ir">в эти 15 минут — у ' + set + '<b>' + ppTxt(pP) + '</b></div>';
      const m = tpMarks(G.M, 'R', G.f), q = tpQuant(m.ts, 1, 2);
      if (q) {
        const cut = q.t + 5, pM = clockPass(G, 'R', { k0: -100000, k1: 100000 }, 'EARLIER', cut, G.ev.R.pts.filter(r => r.t + 5 <= cut).length);
        when += '<div class="ir" title="' + esc(lbl('EST:B-CLOCK-R', 'title')) + '">к ' + clk(cut) + ' (медиана окна) откат уже был — у ' + set + '<b>' + ppTxt(pM) + '</b></div>';
      }
      // its places of R (where in price), each its share of the window's sessions; their hours under the mouse at the place
      (G.zones.R || { zones: [] }).zones.forEach((z, i) => {
        if (!zoneHeld(G, 'R', i)) when += '<div class="ir">место <span style="color:' + cfg.R + '">' + z.label + '</span> ' + band(z.price_low, z.price_high) + ' SD · семьи<b>' + ppTxt(tpMassPlace(F, h.id, z)) + '</b></div>';
      });
    }
    return '<div class="ih">' + TP_NAME[h.id] + ' · ' + clk(F.f + 15 * W[0]) + '–' + clk(F.f + 15 * W[1]) + '</div>' + sentence(p) + when +
      (TP.pin === h.id ? '<div class="il" style="color:#F0F5FF">🔒 Закреплено щелчком. Щелчок ещё раз — снять.' + (P.auto && P.auto !== h.id ? ' TradingView и голос держат ' + TP_NAME[P.auto] + '.' : '') + '</div>' : '') +
      '<div class="if">' + (on ? 'Колонка цены и созвездия — сессии этого окна.' : h.src === 'strip' ? 'Наведено: колонка цены и созвездия — сессии этого окна; щелчок закрепляет.' : 'Щелчок — сессии этого окна на экране.') + ' Доля окна — от всей семьи (DR устоял до ' + clk(F.end) + ', откат до вершины в окне).</div>';
  }
  // a place of another window under the mouse: the place's own words on its window family, which window, and the click
  function tpGhostTip(F, ctx, h) {
    const g = tpOthers(ctx).find(q => q.w === h.id), W = F._tp.clock.windows[h.id];
    if (!g || !W) return '';
    const z = g.G.zones.R.zones[h.i], head = '<div class="ih"><span style="color:' + cfg.R + '">';
    return zoneTip(g.G, ctx, { k: 'zone', ev: 'R', i: h.i }).replace(head + (z ? z.label : '') + '</span>', head + TP_NAME[h.id] + ' · ' + (z ? z.label : '') + '</span>') +
      '<div class="if">Место окна ' + TP_NAME[h.id] + ' (' + clk(F.f + 15 * W[0]) + '–' + clk(F.f + 15 * W[1]) + '): крупное число — доля всей семьи; в строке ниже — доля среди сессий окна. Щелчок — окно ' + TP_NAME[h.id] + ' на экране целиком (колонка цены и места вершины его сессий).</div>';
  }
  function tpLineTip(F, h) {
    const L = tpLines(F).find(q => q.ev === h.ev && q.id === h.id);
    if (!L) return '';
    const what = h.ev === 'R' ? 'откат до вершины' : 'вершина хода', set = h.ev === 'R' ? 'true-сессий' : 'сессий окна ' + TP_NAME[F._tp.w];
    const und = h.ev === 'R' && L.G.ev.R.none ? '<div class="ir">' + lbl('EST:B-RX-UNDETERMINED-R', 'row', { ev: 'R' }) + '<b>' + ppTxt(undPass(L.G, 'R', 'BOTH')) + '</b></div>' : '';
    return '<div class="ih">' + (h.id === 'median' ? 'Медиана' : 'Отметка 70 %') + ' · ' + clk(L.cut) + '</div>' +
      '<div class="is">К закрытию M5 ' + clk(L.t) + '–' + clk(L.cut) + ' ' + what + ' был у ' + (h.id === 'median' ? 'половины' : '70 %') + ' ' + set + ' с известным событием.</div>' +
      '<div class="ir" title="' + esc(lbl('EST:B-CLOCK-' + h.ev, 'title')) + '">' + lbl('EST:B-CLOCK-' + h.ev, 'earlier', { t: clk(L.cut) }) + '<b>' + ppTxt(L.p) + '</b></div>' + und + ifoot(L.G);
  }
  function tpCellTip(F, ctx, h) {
    const P = F._tp, T = P.T, b = h.b0, b1 = h.b1 || b + 1, t0 = F.f + 15 * b, t1 = F.f + 15 * b1, nR = tpCount(P.clock, b, b1);
    let nX = 0;
    for (const [q, n] of F.ev.X.T) if (q >= b && q < b1) nX += n;
    const pR = evPass(T, 'R', 'time_cell', null, [t0, t1], nR), pX = evPass(F, 'X', 'time_cell', null, [t0, t1], nX);
    const u = P.clock.bunches.find(q => b >= q.b0 && b < q.b1), w = TP_WINDOWS.find(k => P.clock.windows[k] && b >= P.clock.windows[k][0] && b < P.clock.windows[k][1]);
    const xu = P.xc && P.xc.bunches.find(q => b >= q.b0 && b < q.b1), close = P.xc && b1 > P.xc.bHi;
    const row = (ev, p, set) => '<div class="ib"><i style="color:' + cfg[ev] + '">' + lbl(p.estimand, 'two_row', { ev, name: (ev === 'R' ? T : F).names[ev].toLowerCase() }) + '</i><span class="k"> ' + set + ' </span><b>' + ppTxt(p) + '</b></div>';
    const s = h.ev !== 'X' && (V.tpScenario?.active?.b === b ? V.tpScenario.active : V.tpScenario?.visits.get(b));
    const observed = s ? '<div class="is">Посещение в ' + clk(s.t) + (s.extension == null ? '' : ' → расширение в ' + clk(s.extension)) + '</div>' : '';
    return '<div class="ih">' + clk(t0) + '–' + clk(t1) + (w ? ' · ' + TP_NAME[w] : '') + (u ? ' · пучок ' + clk(F.f + 15 * u.b0) + '–' + clk(F.f + 15 * u.b1) : '') + '</div>' + observed +
      '<div class="iq">' + lbl('FF:R-BEFORE-X', 'q_window') + '</div>' + row('R', pR, 'true') + row('X', pX, TP_NAME[P.w || 'W1']) +
      (xu ? '<div class="is" style="color:' + cfg.X + '">пучок вершин ' + clk(F.f + 15 * xu.b0) + '–' + clk(F.f + 15 * xu.b1) + '</div>' : '') +
      (close ? '<div class="is">Вершина в последние 15 минут сессии: ход не кончился до закрытия — это не место вершины.</div>' : '') + ifoot(T, lbl('FF:SHARE-STEP', 'foot_time'));
  }
  // the R-side depth under the mouse in the price column (operator 03.11: not drawn, only a number when asked): of the
  // window's sessions, those whose pullback went deeper than this band's lower edge (EST:B-RX-BAND-R over the deeper cells)
  function tpDepthPass(F, k) {
    const D = F.ev.R, n = D.pts.filter(q => q.k < k).length;
    return pp(F, { estimand: 'EST:B-RX-BAND-R', params: { k0: -100000, k1: k }, event_id: 'R', region_kind: 'price_band', exact_price_bounds: [-100000, k], time_bounds: null, start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: n, unknown_count: D.unknown, no_event_count: D.none, display_scope: 'inspector', phrase: lbl('EST:B-RX-BAND-R', 'phrase', { name: F.names.R.toLowerCase(), ev: 'R', what: F.what.R, band: '< ' + sd(k / 10) }), horizon: hzOf(F) });
  }
  function tpDepthLine(F, h) {
    if (!F._tp || (h.ev || st.ev) !== 'R') return '';
    const p = tpDepthPass(F, h.k0);
    return '<div class="ir">глубже ' + sd(h.k0 / 10) + ' SD у сессий окна ' + TP_NAME[F._tp.w || 'W1'] + '<b>' + ppTxt(p) + '</b></div>';
  }
  function tpDrawRDepth(c, ctx, A_, top, bottom) {
    const F = ctx.F, w = F._tp.w, W = tpWinT(F, w), points = F.ev.R.pts;
    if (!W || points.length < 5) return;
    const ks = points.map(q => q.k).sort((a, b) => b - a);
    const k50 = ks[Math.ceil(ks.length / 2) - 1], k70 = ks[Math.ceil(0.7 * ks.length) - 1];
    const y = k => V.Y(F.u2p(k / 10)), near = Math.abs(y(k50) - y(k70)) < 15;
    const windowName = TP_NAME[w];
    // operator 03.12 (evening): shorter words, so they stay inside the narrow column
    const nar = A_.w < 80;
    const marks = near ? [{ k: k70, median: k50, text: nar ? '½·70 R·' + windowName : '½ · 70-й R · ' + windowName }]
      : [{ k: k50, text: '½ R' }, { k: k70, text: nar ? '70 R·' + windowName : '70-й R · ' + windowName }];
    const sl = sliceOf(ctx), reached = reachOf(F, ctx).ext.R, x = A_.x + A_.w - 10;
    V.tpRDepth = [];
    c.save(); c.font = (nar ? '600 8px ' : '600 9px ') + FONT; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (const m of marks) {
      const yy = y(m.k);
      if (yy < top + 7 || yy > bottom - 7) continue;
      const opacity = sl >= W[1] ? 0.40 : sl < W[0] || (reached != null && m.k * F.w0t >= reached) ? 0.60 : 0.96;
      const p = tpDepthPass(F, m.k), median = m.median != null ? tpDepthPass(F, m.median) : null;
      if ((!p.checked && !p.violation) || median && !median.checked && !median.violation) V.tpRDepthPending = true;
      if (!p.checked || p.violation || median && (!median.checked || median.violation)) continue;
      const width = c.measureText(m.text).width, left = x - 11 - width;
      c.fillStyle = C.axis; c.fillRect(left - 2, yy - 6, width + 3, 12);
      c.fillStyle = rgba('#F6C9A6', opacity); c.fillText(m.text, x - 11, yy);
      c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(x - 8, yy); c.lineTo(x, yy); c.stroke();
      if (median && m.median !== m.k && y(m.median) >= top && y(m.median) <= bottom) {
        c.beginPath(); c.moveTo(x - 5, y(m.median)); c.lineTo(x, y(m.median)); c.stroke();
      }
      V.tpRDepth.push({ ...m, p, w, opacity, box: [left - 3, yy - 7, x + 1, yy + 7] });
    }
    c.restore();
  }
  function tpRDepthTip(F, h) {
    const m = (V.tpRDepth || []).find(q => q.k === h.level);
    if (!m) return '';
    const line = (k, p, name) => {
      const known = p.N - p.unknown_count - p.no_event_count;
      return '<div class="ir"><span>' + name + ' · ' + sd(k / 10) + ' SD · ' + px(F.u2p(k / 10)) +
        '</span><b>' + (known - p.yes_count) + ' из ' + known + ' мельче или в этой полосе · ' + p.yes_count + ' глубже</b></div>';
    };
    return '<div class="ih">Глубина ' + TP_NAME[m.w] + '</div>' +
      (m.median != null && m.median !== m.k ? line(m.median, tpDepthPass(F, m.median), '½ R') : '') +
      line(m.k, m.p, m.median === m.k ? '½ · 70-й R' : m.text.startsWith('½') && m.median == null ? '½ R' : '70-й R') +
      '<div class="if">Из сессий выбранного окна, в которых DR устоял и известна глубина отката до вершины.</div>';
  }

  // ---------- the panel: the clock of T, the windows (a row fixes its window), then the places of the window ----------
  function tpPanel(F, ctx) {
    const P = F._tp, T = P.T, tp = P.clock, out = [];
    out.push(tpDepthRow(F, ctx));                                       // TP-2.0 Ч13: the frame by today's depth
    // TP-2.0: every amber number here is a share of the whole family (EST:TP-MASS-R); windows + «без отката до вершины» =
    // the share «устоял»
    out.push('<div class="p21-h second"><span title="' + esc(lbl('EST:TP-MASS-R', 'head_title')) + '">' + lbl('EST:TP-MASS-R', 'head') + '</span><span>' + lbl('EST:TP-MASS-R', 'head_r') + '</span></div>');
    for (const u of tp.bunches) {
      const p = tpShare(F, u.b0, u.b1);
      out.push(link({ k: 'tcell', b0: u.b0, b1: u.b1, src: 'tp' }, prow(lbl('EST:TP-MASS-R', 'bunch', { t0: clk(F.f + 15 * u.b0), t1: clk(F.f + 15 * u.b1) }), ppTxt(p)), 'mc', p, plainTitle(p)));
    }
    if (!tp.bunches.length) out.push('<div class="p21-note">' + lbl('EST:TP-MASS-R', 'none', { need: tp.need }) + '</div>');
    const lines = tpLines(F).filter(L => L.ev === 'R');
    if (lines.length) out.push('<div class="p21-note">' + lines.map(L => '<span title="' + esc(lbl('EST:B-CLOCK-R', 'earlier', { t: clk(L.cut) }) + ': ' + ppTxt(L.p) + ' (из устоявших)') + '">' + (L.id === 'median' ? 'медиана' : '70 %') + ' <b style="color:' + cfg.R + '">' + clk(L.cut) + '</b></span>').join(' · ') + '</div>');
    for (const w of TP_WINDOWS) {
      const W = tp.windows[w];
      if (!W) continue;
      const p = tpShare(F, W[0], W[1]), on = P.w === w;
      out.push(link({ k: 'tpwin', id: w }, '<span class="t"><span><span class="zt">' + clk(F.f + 15 * W[0]) + '–' + clk(F.f + 15 * W[1]) + '</span> <i class="zn" style="color:' + (w === 'BEFORE' || w === 'LATE' ? '#B8BEC9' : cfg.R) + '">' + TP_NAME[w] + '</i>' + (on ? ' <span class="p21-sub">на экране' + (P.why === 'today' ? ' · сегодняшний откат' : P.why === 'pin' ? ' · закреплено' : '') + '</span>' : '') + '</span></span><b>' + ppTxt(p) + '</b>', 'mc' + (on ? ' pinned' : ''), p, plainTitle(p)));
      if (on && F.zones.R) {
        // «вне мест»: the window's sessions whose pullback lies outside its places, a share of the family too
        const nb = F.zones.R.zones.filter((z, i) => !zoneHeld(F, 'R', i)).map(z => [z.price_low, z.price_high]), q = tpMass(F, { b0: W[0], b1: W[1], not_bands: nb });
        out.push('<div class="mc dim" title="' + esc(plainTitle(q)) + '"><span class="t"><span>&nbsp;&nbsp;' + lbl('EST:TP-MASS-R', 'outside') + '</span></span><b>' + ppTxt(q) + '</b></div>');
      }
    }
    const nr = tpMass(F, { part: 'NO_R' });
    if (nr.yes_count) out.push(link({ k: 'evrow', ev: 'R' }, prow(lbl('EST:TP-MASS-R', 'no_r'), ppTxt(nr)), 'dim', nr, plainTitle(nr)));
    // the continuation of the window's sessions: the time lines of their own top X (the ladder is on today's levels)
    const xl = tpLines(F).filter(L => L.ev === 'X'), xc = P.xc;
    if (P.w) {
      const W = tp.windows[P.w], why = P.why === 'today' && P.today ? 'сегодня самая глубокая точка — ' + sd(Math.round(100 * P.today.u) / 100) + ' SD в ' + clk(P.today.t) : P.why === 'pin' ? 'закреплено' : 'отката ещё не было';
      out.push('<div class="p21-h second"><span title="Продолжение сессий с откатом ' + (W ? clk(F.f + 15 * W[0]) + '–' + clk(F.f + 15 * W[1]) : '') + ' (' + why + '): пучки времени вершин, их медиана и 70 %; на графике места вершины — подпись «дошли»: сколько сессий окна дошли до ближнего края; на колонке цены — уровни, до которых дошли 70 % и 50 %.">Продолжение · ' + TP_NAME[P.w] + ' · из сессий окна</span><span>доля окна</span></div>');
      out.push('<div class="p21-note">Продолжение сессий с откатом ' + (W ? clk(F.f + 15 * W[0]) + '–' + clk(F.f + 15 * W[1]) : '') + ' · ' + why + (F.N < 20 ? ' · мало сессий: n=' + F.N : '') + '</div>');
      if (xc) for (const u of xc.bunches) { const p = tpXShare(F, u.b0, u.b1); out.push(link({ k: 'tcell', ev: 'X', b0: u.b0, b1: u.b1, src: 'tpx' }, prow('пучок вершин ' + clk(F.f + 15 * u.b0) + '–' + clk(F.f + 15 * u.b1), ppTxt(p)), 'mc', p, plainTitle(p))); }
      if (xc && !xc.bunches.length) out.push('<div class="p21-note">Пучков вершин нет: ни один отрезок времени не набрал ' + xc.need + ' сессий (5 % семьи, не меньше 4).</div>');
      for (const L of tpLevels(F)) out.push('<div class="mc" title="' + esc(plainTitle(L.p)) + '"><span class="t"><span>дошли до <b style="color:' + cfg.X + '">' + sd(L.k / 10) + ' SD</b> — ' + L.q + ' % окна</span></span><b>' + ppTxt(L.p) + '</b></div>');
      if (xl.length) out.push('<div class="p21-note">' + xl.map(L => '<span title="' + esc(lbl('EST:B-CLOCK-X', 'earlier', { t: clk(L.cut) }) + ': ' + ppTxt(L.p)) + '">' + (L.id === 'median' ? 'медиана вершины' : '70 % вершин') + ' <b style="color:' + cfg.X + '">' + clk(L.cut) + '</b></span>').join(' · ') + '</div>');
      if (xc && xc.close) { const p = tpXShare(F, xc.bHi, xc.bHi + 1); out.push(link({ k: 'tcell', ev: 'X', b0: xc.bHi, b1: xc.bHi + 1, src: 'tpx' }, prow('ход не кончился до закрытия', ppTxt(p)), 'dim', p, plainTitle(p))); }
      if (F.ev.X.unknown + F.ev.X.none) { const u = undPass(F, 'X', 'BOTH'); out.push(link({ k: 'evrow', ev: 'X' }, prow(lbl('EST:B-RX-UNDETERMINED-X', 'row', { ev: '<i style="color:' + cfg.X + '">X</i>' }), ppTxt(u)), 'dim', u, plainTitle(u))); }
    }
    return out.join('');
  }
  // the places of R of the other windows (operator 05.11), each its share of its own window; a row is the place on the chart
  // and a click puts its window on screen
  function tpGhostPanel(F, ctx) {
    const gs = tpOthers(ctx), out = [];
    if (!gs.length) return '';
    out.push('<div class="p21-h second"><span title="' + esc(lbl('EST:TP-MASS-R', 'others_title')) + '">' + lbl('EST:TP-MASS-R', 'others') + '</span><span>' + lbl('EST:TP-MASS-R', 'head_r') + '</span></div>');
    for (const { w, G } of gs) {
      const S = zoneStatus(G, ctx, 'R');
      G.zones.R.zones.forEach((z, i) => {
        if (zoneHeld(G, 'R', i)) return;
        const p = tpMassPlace(F, w, z);
        out.push(link({ k: 'tpzone', ev: 'R', id: w, i }, '<span class="t"><span><span class="zt">' + clk(z.time_start) + '–' + clk(z.time_end) + '</span> <i class="zn" style="color:' + cfg.R + '">' + TP_NAME[w] + ' · ' + z.label + '</i></span>' +
          '<span class="p21-sub">' + lbl('EST:B-ZONE-R', 'sub', { band: band(z.price_low, z.price_high), status: zstOf(G, ctx, z, S[i]) }) + '</span></span><b class="zp">' + ppTxt(p) + '</b>', 'mc zst-' + S[i], p, plainTitle(p)));
      });
    }
    return out.join('');
  }

  // ---------- «Слой от Anthropic»: the candidate DR-LAB-ANT-0.1 over 23.5 (meaning/28-sloj-ot-anthropic.md) ----------
  // Operator 22.11.2026: «сделай рядом, где у меня сверху область и R … слева еще одну … назови его слой от антропика …
  // если я буду нажимать на эту плашку … я буду видеть, что показывают именно твои предложенные изменения». Off — 23.5
  // exactly as TP-2.0; on — over the same drawing, Claude's proposal of 22.11 (PROPOSED, not accepted; its estimands live in
  // the candidate edition DR-LAB-CANDIDATES-1, integration/candidates/registry/97-ant-layer.yaml):
  // - «дошли после {cut}»: of the family's sessions that at today's last closed M5 were like today (CS:ANT-LIKE-NOW-1: own
  //   activation before it, every M5 up to it, the DR whole up to it, the first M5 of the deepest low so far in the window
  //   of T's clock that holds today's, the top so far within a quarter of the IDR width of today's — the tolerance of
  //   «Сейчас»), those that after it got to the level (an M5 high at its 0.1-SD cell or further) before their own DR broke
  //   (EST:ANT-REACH-AHEAD); the farthest levels that 70 % and 50 % of them reached are lines on the price column and over
  //   the hours ahead (only with as many of them as a place needs, TP-2.0 §3), a ladder in the panel;
  // - the window's levels «дошли 70 % / 50 %» (TP-2.0 Ч12) stay, dimmer, named by their condition («если true · W1»),
  //   «пройден» once today's top is at them; the panel says how many of the same sessions ended so (DR held, the pullback
  //   before the top in today's window; EST:ANT-COND-WINDOW).
  // Every number is a passport the server re-derives through the candidate gate (lab/server.py → lab/contract.py::
  // ref_ant_like_now); every word is a registered label of CF:ANT-*. The page's one pass per session (antAhead) is the
  // reference outcome level by level (tests/ant235.py). Never name a variable here after a shared one (tp235.js rule 6).
  const ANT = { on: /(?:^|[#&])ant=1(?:&|$)/.test(location.hash) };
  const ANT_C = '#CDEB6B', ANT_Y = '#F2D25C';   // ANT_Y: the window's levels 70 / 50 while the layer is on (operator 24.11: yellow, not blue)
  const antAvail = () => TP.on && !!REVIEW && !!REVIEW.estimands && !!REVIEW.estimands['EST:ANT-REACH-AHEAD'];
  const antOn = () => ANT.on && antAvail();
  const antPct = (p, n) => p.pct == null || !n ? '—' : pct(100 * p.yes_count / n);
  // one member after the cut: the farthest 0.1-SD cell its M5 highs reached before the first hole and before the M5 that
  // closed beyond its own opposite DR (that M5 not counted), and whether a hole came first. For a level k: top >= k — got
  // there; else a hole — unknown (a break could hide in it); else no (the DR broke first or the block ended).
  function antAhead(Fb, m, cut) {
    let top = null, gap = false;
    for (let j = 0; j < Fb.grid.length; j++) {
      const T = Fb.grid[j];
      if (T <= cut || T > Fb.end) continue;
      const q = m.path[j];
      if (q == null) { gap = true; continue; }
      if (q[2] < m.oppv) break;
      if (!gap) { const k = fdiv(10 * q[1], m.w); if (top == null || k > top) top = k; }
    }
    return { top, gap };
  }
  // the state of the layer at today's cut on the family of the screen (P.A), or why there is none
  function antNow(F) {
    const P = F._tp, Fb = P && P.A, today = P && P.today;
    if (!Fb || !Fb.grid || !Fb.r.today) return { why: 'none' };
    const key = Fb.r.snapshot_id + '|' + P.T.r.snapshot_id + '|' + (today ? today.sl + ':' + today.lo + ':' + today.rows.length : '-');
    if (P._ant && P._ant.key === key) return P._ant;
    const out = { key, why: null };
    P._ant = out;
    if (!today) { out.why = 'wait'; return out; }
    const sl = today.sl, wt = Fb.w0t, rows = today.rows, opp = Fb.side === 1 ? Fb.r.today.drL : Fb.r.today.drH;
    const oppv = Fb.d0 * (tk(opp) - Fb.e0t), xt = Math.max(...rows.map(r => r.hi));
    Object.assign(out, { cut: sl, xt, wt, kt: fdiv(10 * xt, wt) });
    if (sl >= Fb.end) { out.why = 'ended'; return out; }
    if (rows.some(r => r.cl < oppv)) { out.why = 'broken'; return out; }
    const W = today.w && P.clock.windows[today.w];
    if (!W) { out.why = 'nowin'; return out; }
    const [b0, b1] = W, set = [];
    for (const m of Fb.M) {
      const pre = [], at = [];
      for (let j = 0; j < Fb.grid.length; j++) if (Fb.grid[j] > m.act && Fb.grid[j] <= sl) { pre.push(m.path[j]); at.push(j); }
      if (!pre.length || pre.some(q => q == null) || pre.some(q => q[2] < m.oppv)) continue;
      let i = 0;
      for (let a = 1; a < pre.length; a++) if (pre[a][0] < pre[i][0]) i = a;
      const b = Math.floor((Fb.grid[at[i]] - 5 - Fb.f) / 15);
      if (b < b0 || b >= b1) continue;
      const xm = Math.max(...pre.map(q => q[1]));
      if (4 * Math.abs(xm * wt - xt * m.w) > m.w * wt) continue;          // the top so far within ¼ of today's (NOW-1.0 M1X)
      set.push(Object.assign({ m }, antAhead(Fb, m, sl)));
    }
    const n = set.length, need = tpNeed(Fb.N), tops = set.map(q => q.top).filter(v => v != null).sort((a, b) => b - a);
    const params = { cut: sl, b0, b1 };
    const reach = k => {
      const yes = set.filter(q => q.top != null && q.top >= k).length, unk = set.filter(q => !(q.top != null && q.top >= k) && q.gap).length;
      return pp(Fb, { estimand: 'EST:ANT-REACH-AHEAD', case_set: 'CS:ANT-LIKE-NOW-1', params: Object.assign({}, params, { k }), event_id: 'X', region_kind: 'level',
        exact_price_bounds: [k, 100000], time_bounds: [sl, Fb.end], start_rule: 'после ' + clk(sl), end_rule: 'до ' + clk(Fb.end), yes_count: yes, unknown_count: unk, no_event_count: n - yes - unk,
        display_scope: 'panel', phrase: lbl('EST:ANT-REACH-AHEAD', 'row', { lvl: sd(k / 10) }), horizon: lbl('FF:PASSPORT-VIEW', 'horizon_after', { t: clk(sl), end: clk(Fb.end) }) });
    };
    // L_q: the farthest cell above today's top that at least ceil(q n / 100) of them reached (the need-th highest top)
    const lvlOf = q => { const k = Math.ceil(q * n / 100); return n && tops.length >= k && tops[k - 1] > out.kt ? tops[k - 1] : null; };
    const L70 = lvlOf(70), L50 = lvlOf(50);
    const yes = set.filter(q => q.m.outcome === 'held' && q.m.R.s === 'known' && Math.floor((q.m.R.t - Fb.f) / 15) >= b0 && Math.floor((q.m.R.t - Fb.f) / 15) < b1).length;
    const unk = set.filter(q => q.m.outcome === 'unknown' || (q.m.outcome === 'held' && q.m.R.s === 'unknown')).length;
    const cond = n ? pp(Fb, { estimand: 'EST:ANT-COND-WINDOW', case_set: 'CS:ANT-LIKE-NOW-1', params, event_id: 'R', region_kind: 'time_band', exact_price_bounds: null,
      time_bounds: [Fb.f + 15 * b0, Fb.f + 15 * b1], start_rule: Fb.from, end_rule: 'до ' + clk(Fb.end), yes_count: yes, unknown_count: unk, no_event_count: n - yes - unk, display_scope: 'panel',
      phrase: lbl('EST:ANT-COND-WINDOW', 'row', { w: TP_NAME[today.w] }), horizon: hzOf(Fb) }) : null;
    // the ladder: every 0.1 SD from the cell above today's top to the farthest one that at least a tenth of them reached,
    // at most 12 rows (a wider step then, the lines' levels always in)
    const tenth = Math.max(1, Math.ceil(n / 10)), kEnd = n && tops.length >= tenth ? Math.max(out.kt + 1, tops[tenth - 1]) : out.kt + 1, step = Math.max(1, Math.ceil((kEnd - out.kt) / 12));
    const ks = [];
    for (let k = out.kt + 1; k <= kEnd; k += step) ks.push(k);
    for (const k of [L70, L50]) if (k != null && !ks.includes(k)) ks.push(k);
    ks.sort((a, b) => a - b);
    Object.assign(out, { b0, b1, w: today.w, n, need, step, cond, ladder: n ? ks.map(k => ({ k, p: reach(k) })) : [],
      lines: n >= need ? [[70, L70], [50, L50]].filter(([, k]) => k != null).map(([q, k]) => ({ q, k, p: reach(k) })) : [], L70, L50 });
    return out;
  }
  // the price column (app.js::drawProjRX), instead of tpReachMarks while the layer is on: the window's levels named by their
  // condition and dimmer, «пройден» once today's top is at them; then the layer's own lines
  function antMarks(c, F, A_, top0, bot0) {
    const s = antNow(F), w = F._tp.w, used = [];
    // a pair of labels never covers another: the line stays at its level, its words move to the nearest free place
    const place = y => {
      for (const dy of [0, 24, -24, 48, -48, 72, -72]) {
        const m = y + dy, a = m - 13, b = m + 12;
        if (a < top0 - 30 || b > bot0 + 14 || used.some(([u0, u1]) => a < u1 && b > u0)) continue;
        used.push([a, b]); return m;
      }
      return y;
    };
    const two = (y0, a, b, col, aa, ab) => {
      const y = place(y0);
      c.font = '700 9.5px ' + FONT; c.textBaseline = 'bottom'; c.fillStyle = rgba(col, aa);
      c.fillText(a, A_.x + A_.w - c.measureText(a).width - 6, y - 1);
      c.font = '600 8.5px ' + FONT; c.textBaseline = 'top'; c.fillStyle = rgba(col, ab);
      c.fillText(b, A_.x + A_.w - c.measureText(b).width - 6, y + 1);
    };
    for (const L of tpLevels(F)) {
      const y = pxY(V.Y(F.u2p(L.k / 10)));
      if (y < top0 || y > bot0) continue;
      const passed = s.xt != null && 10 * s.xt >= L.k * s.wt;
      c.save(); c.strokeStyle = rgba(ANT_Y, passed ? 0.35 : 0.65); c.lineWidth = 1; c.setLineDash(L.q === 70 ? [] : [3, 3]);   // yellow under the layer (operator 24.11)
      c.beginPath(); c.moveTo(A_.x + 2, y); c.lineTo(A_.x + A_.w - 2, y); c.stroke(); c.restore();
      const cond = lbl('EST:ANT-COND-WINDOW', 'cond', { w: TP_NAME[w] || '' });
      two(y, 'дошли ' + L.q + ' % · ' + sd(L.k / 10), passed ? lbl('EST:ANT-COND-WINDOW', 'passed') + ' · ' + cond : cond, ANT_Y, passed ? 0.45 : 0.7, passed ? 0.4 : 0.6);
    }
    for (const L of s.lines || []) {
      if (L.p.pct == null) continue;                                     // a withheld number draws no line
      const y = pxY(V.Y(F.u2p(L.k / 10)));
      if (y < top0 || y > bot0) continue;
      c.save(); c.strokeStyle = rgba(ANT_C, 0.9); c.lineWidth = 1.3; c.setLineDash(L.q === 70 ? [] : [4, 3]);
      c.beginPath(); c.moveTo(A_.x + 2, y); c.lineTo(A_.x + A_.w - 2, y); c.stroke(); c.restore();
      two(y, lbl('EST:ANT-REACH-AHEAD', 'line_q', { q: L.q, lvl: sd(L.k / 10) }), lbl('EST:ANT-REACH-AHEAD', 'line_when', { cut: clk(s.cut) }), ANT_C, 1, 0.8);
    }
  }
  // over the hours ahead: the layer's lines from the cut to the block end, quiet, with their share at the cut
  function antChart(c, ctx) {
    const F = ctx.F, s = antNow(F);
    if (!s.lines || !s.lines.length) return;
    const x0 = Math.max(0, Math.round(V.X(s.cut))), x1 = Math.min(V.plot.w, Math.round(V.X(F._tp.A.end)));
    if (x1 <= x0) return;
    for (const L of s.lines) {
      if (L.p.pct == null) continue;
      const y = pxY(V.Y(F.u2p(L.k / 10)));
      if (y < 0 || y > V.plot.h) continue;
      c.save(); c.strokeStyle = rgba(ANT_C, 0.55); c.lineWidth = 1; c.setLineDash(L.q === 70 ? [6, 4] : [2, 4]);
      c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.restore();
      c.font = '700 9px ' + FONT; c.textBaseline = 'bottom'; c.fillStyle = rgba(ANT_C, 0.85);
      c.fillText(L.q + ' %', x0 + 4, y - 1);
    }
  }
  // the panel: first under the DR outcome while the layer is on (panel.js)
  function antPanel(F, ctx) {
    // the screen family after a break of DR has no windows: the layer says so in its registered words instead of
    // vanishing from the panel (EST:ANT-REACH-AHEAD «broken»)
    const s = F._tp ? antNow(F) : { why: 'broken' }, out = [], E = 'EST:ANT-REACH-AHEAD', CW = 'EST:ANT-COND-WINDOW', cut = s.cut != null ? clk(s.cut) : clk(sliceOf(ctx));
    out.push('<div class="p21-h second"><span title="' + esc(lbl(E, 'head_title', { cut })) + '" style="color:' + ANT_C + '">' + lbl(E, 'head', { cut }) + '</span><span>' + lbl(E, 'head_r') + '</span></div>');
    if (s.why) return out.join('') + '<div class="p21-note">' + lbl(E, s.why === 'none' ? 'wait' : s.why) + '</div>';
    if (!s.n) return out.join('') + '<div class="p21-note">' + lbl(E, 'none', { cut }) + '</div>';
    const W = F._tp.clock.windows[s.w];
    out.push('<div class="p21-note">' + lbl(E, 'like', { cut, n: s.n, w: TP_NAME[s.w], t0: clk(F.f + 15 * W[0]), t1: clk(F.f + 15 * W[1]), top: sd(Math.round(100 * s.xt / s.wt) / 100) }) +
      (s.n < 20 ? ' · ' + lbl(E, 'few', { n: s.n }) : '') + (s.step > 1 ? ' · ' + lbl(E, 'step', { step: num(s.step / 10, 1) }) : '') + '</div>');
    for (const r of s.ladder) {
      const p = r.p, line = s.lines.find(L => L.k === r.k), tt = lbl(E, 'row_title', { n: s.n, cut, lvl: sd(r.k / 10), yes: p.yes_count, no: p.no_event_count, unknown: p.unknown_count });
      out.push('<div class="p21-link mc" style="cursor:default" title="' + esc(tt) + '">' + prow('<span>' + lbl(E, 'row', { lvl: sd(r.k / 10) }) + (line ? ' <i style="color:' + ANT_C + '">· ' + line.q + ' %</i>' : '') + '</span>',
        line ? '<span style="color:' + ANT_C + '">' + antPct(p, s.n) + '</span>' : antPct(p, s.n)) + '</div>');
    }
    const lv = q => { const k = q === 70 ? s.L70 : s.L50; return k != null ? lbl(E, 'level', { q, lvl: sd(k / 10) }) : lbl(E, 'level_none', { q }); };
    out.push('<div class="p21-note">' + lv(70) + ' · ' + lv(50) + (s.n < s.need ? ' · ' + lbl(E, 'thin', { need: s.need }) : '') + '</div>');
    // the window's own levels (Ч12) and how often days like today ended as those levels assume
    const lvls = tpLevels(F), name = TP_NAME[F._tp.w] || '';
    out.push('<div class="p21-note">' + (lvls.length ? lbl(CW, 'note', { w: name, levels: lvls.map(L => L.q + ' % ' + sd(L.k / 10)).join(' · ') }) : lbl(CW, 'note_none', { w: name })) + '</div>');
    if (s.cond) {
      const p = s.cond;
      out.push('<div class="p21-link mc" style="cursor:default" title="' + esc(lbl(CW, 'row_title', { w: TP_NAME[s.w], n: s.n, cut, yes: p.yes_count, no: p.no_event_count, unknown: p.unknown_count })) + '">' +
        prow('<span>' + lbl(CW, 'row', { w: TP_NAME[s.w] }) + '</span>', antPct(p, s.n)) + '</div>');
    }
    out.push('<div class="p21-note" style="opacity:.8">' + lbl(E, 'check') + '</div>');
    return out.join('');
  }
  // tests/ant235_page.mjs
  function antState(F) {
    const s = F && F._tp && antOn() ? antNow(F) : null;          // nothing is counted while the layer is off
    return { avail: antAvail(), on: antOn(), why: s ? s.why : antOn() ? (F && F.brk ? 'broken' : 'no-tp') : 'off', cut: s && s.cut, n: s && s.n, need: s && s.need, w: s && s.w, kt: s && s.kt,
      L70: s && s.L70, L50: s && s.L50, lines: s && s.lines ? s.lines.map(L => ({ q: L.q, k: L.k, yes: L.p.yes_count, unknown: L.p.unknown_count, no: L.p.no_event_count, held: L.p.pct == null })) : [],
      ladder: s && s.ladder ? s.ladder.map(r => ({ k: r.k, yes: r.p.yes_count, unknown: r.p.unknown_count, no: r.p.no_event_count })) : [],
      cond: s && s.cond ? { yes: s.cond.yes_count, unknown: s.cond.unknown_count, no: s.cond.no_event_count } : null };
  }

  // ---------- «От этой свечи» (MVP v4, operator 25–26.11.2026; not a contract estimand, nothing is sent to /verify) ----------
  // Operator 25.11: «нажимаю и вижу … пятиминутные кластеры … вместо всех вот этих боксов»; then «примени тот же смысл,
  // что в DR-сессии, только в меньшем масштабе … вверх расширение и вниз расширение только считаем … не лесенка».
  // The DR rules of TP-2.0 (meaning/25 §2.4–2.5, lab/tp11.py) on a smaller frame:
  // - the box is the anchor M5 (the last closed one; in replay the chosen one): its high and low play the DR;
  // - the family: every historical session of the same instrument, session and side (all weekdays, the base lab/.runtime
  //   via lab/anchor235_build.py, dates before today) that at the SAME clock M5 was confirmed, had its DR whole and closed
  //   as far from its IDR edge in SD as today (±0,25 SD; ±0,5 when fewer than ANC_MIN) — M of them, one vote each;
  // - two facts per session over the horizon: the extension up (its farthest high beyond the anchor's high, the first M5
  //   reaching it) and the extension down (its farthest low beyond the anchor's low); no extension on a side is its own
  //   row, never a zero; an extreme in the horizon's last M5 is a move cut by the horizon («ещё шли»), not a place;
  // - time: counts of the extremes' M5 → bunches by the TP rule (tpRegions), marks ½ and 70 %;
  // - price: counts per ANC_STEP SD beyond the anchor → places by the same rule; a bunch or a place needs tpNeed(M);
  // - every number is a share of M. History of similar moments, not a forecast.
  // - on the chart (operator 25.11 evening and 26.11: «не нужно показывать звезды … самый максимальный кластер … его
  //   границы протягивались на весь экран налево», «выделяй не весь блок», «более прозрачно», «не надо дублировать»): of
  //   each place only its ONE cluster, the 5 min × 0,1 SD cell with the most ends, translucent, with a faint long
  //   rectangle at its two SD bounds from the left edge up to it and one label at that edge; the place's block is not
  //   drawn (its rows stay in the price column). The rules for agents: spec/ekran-24/19-ot-etoj-svechi-23-5.md.
  const ANC = { on: /(?:^|[#&])anc=1(?:&|$)/.test(location.hash), lib: {}, load: {}, Hs: [6, 12, 0], hi: 1, memo: null };
  // the quiet layer (07.12, on the button since 07.12 night by the operator's word «да, на кнопку»): squares only, over the
  // main map, which stays whole; the button toggles it and remembers it in localStorage drlab.anq. The former full mode
  // (ANC.on: the column, the bands, no places) is no longer on the button; only the address #anc=1 opens it.
  ANC.quiet = (() => { try { return localStorage.getItem('drlab.anq') === '1'; } catch (e) { return false; } })();
  const anqOn = () => ANC.quiet;
  function anqToggle() { ANC.quiet = !ANC.quiet; ANC.memo = null; try { localStorage.setItem('drlab.anq', ANC.quiet ? '1' : '0'); } catch (e) {} }
  const ANC_MIN = 20, ANC_STEP = 0.1;   // the price cell: 0,1 SD of the DR grid, as TP-2.0 (operator 25.11: «уровни, которые относятся к DR»)
  window.__anc = ANC;   // for checks from the console
  const ancOn = () => ANC.on;
  const ancPct = v => (Math.round(v * 1000) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');
  const ancSd = r => (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r).toFixed(1).replace('.', ',');
  const ancHName = () => ANC.Hs[ANC.hi] ? ANC.Hs[ANC.hi] * 5 + ' мин' : 'до конца блока';
  function ancLib(key) {
    if (ANC.lib[key]) return ANC.lib[key];
    if (!ANC.load[key]) ANC.load[key] = fetch('anchor/' + key + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null)
      .then(j => { ANC.lib[key] = j || { err: 1 }; ANC.memo = null; render(true); }).catch(() => { ANC.lib[key] = { err: 1 }; render(true); });
    return null;
  }
  // operator 08.12: the squares of every earlier anchor are kept (anqChart), so each anchor's result is cached by its own
  // key (a closed M5 never changes); T0 = the anchor's slice (default: the last closed M5)
  ANC.cache = new Map();
  function ancNow(ctx, T0) {
    const F = ctx.F;
    if (!F || !ctx.s.conf) return { why: 'Нет подтверждения — не от чего считать' };
    if (ctx.s.failed) return { why: 'DR сегодня сломан — этот режим считает только для целого DR' };
    const lib = ancLib(A.inst + '_' + ctx.s.k);
    if (!lib) return { why: 'Загружаю историю сессий…' };
    if (lib.err) return { why: 'Нет файла истории: запустите python -B lab/anchor235_build.py' };
    const T = T0 != null ? T0 : sliceOf(ctx), j = lib.grid.indexOf(T), b = ctx.D.bars.find(q => q.t + 5 === T);
    if (j < 0 || !b) return { why: 'Срез вне часов сессии' };
    const dir = p => F.d0 * (tk(p) - F.e0t), c0 = dir(b.c), h0 = Math.max(dir(b.h), dir(b.l)), l0 = Math.min(dir(b.h), dir(b.l));
    const u0 = c0 / F.w0t, iso = ctx.D.iso || '9999', H = ANC.Hs[ANC.hi];
    const key = [A.inst, ctx.s.k, T, c0, h0, l0, iso, H, F.d0].join('|');
    if (ANC.memo && ANC.memo.key === key) return ANC.memo;
    const cached = ANC.cache.get(key);
    if (cached) return T0 != null ? cached : (ANC.memo = cached);
    const g1 = H ? Math.min(lib.grid.length - 1, j + H) : lib.grid.length - 1, L = g1 - j, cand = [];
    if (L < 2) return { why: 'До конца блока меньше двух M5' };
    for (const s of lib.sessions) {
      if (s.s !== F.d0 || s.d >= iso || s.c > T) continue;
      const pj = s.p[j];
      if (!pj) continue;
      let broke = false;
      for (let g = 0; g <= j && !broke; g++) { const q = s.p[g]; if (q && lib.grid[g] > s.c && q[2] < s.o) broke = true; }
      if (broke) continue;
      cand.push({ s, dist: Math.abs(pj[2] / s.w - u0) });
    }
    let tol = 0.25, MS = cand.filter(q => q.dist <= tol);
    if (MS.length < ANC_MIN) { tol = 0.5; MS = cand.filter(q => q.dist <= tol); }
    const ev = { X: { pts: [], none: 0, open: 0, unk: 0 }, R: { pts: [], none: 0, open: 0, unk: 0 } };
    for (const { s } of MS) {
      const aH = s.p[j][1], aL = s.p[j][0];
      let hi = null, lo = null, gH = 0, gL = 0, gap = false;
      for (let g = j + 1; g <= g1; g++) {
        const q = s.p[g];
        if (!q) { gap = true; continue; }
        if (hi == null || q[1] > hi) { hi = q[1]; gH = g; }
        if (lo == null || q[0] < lo) { lo = q[0]; gL = g; }
      }
      if (hi == null || gap) { ev.X.unk++; ev.R.unk++; continue; }      // a missing M5 could hold the extreme: unknown
      for (const [e, ext, u, g] of [['X', hi - aH, hi / s.w, gH], ['R', aL - lo, lo / s.w, gL]]) {
        if (ext <= 0) { ev[e].none++; continue; }                        // never beyond the anchor on this side
        if (g === g1) { ev[e].open++; continue; }                        // still going when the horizon ended
        // the end on the session's OWN DR grid (u from its IDR edge in its IDR widths), as the screen's SD levels
        ev[e].pts.push({ u, k: Math.floor(u / ANC_STEP + 1e-9), c: g - j - 1, t: lib.grid[g] - 5, d: s.d });
      }
    }
    const M = MS.length, need = tpNeed(M);
    for (const e of ['X', 'R']) {
      const E = ev[e], tc = new Array(L).fill(0);
      for (const p of E.pts) tc[p.c]++;
      E.tc = tc;
      E.bunches = tpRegions(tc).map(([lo, hi, ap]) => ({ c0: lo, c1: hi + 1, ap, n: tc.slice(lo, hi + 1).reduce((x, y) => x + y, 0) })).filter(u => u.n >= need);
      const ts = E.pts.map(p => p.t).sort((x, y) => x - y);
      E.half = tpQuant(ts, 1, 2); E.p70 = tpQuant(ts, 7, 10);
      const kmin = E.pts.reduce((m, p) => Math.min(m, p.k), Infinity), kmax = E.pts.reduce((m, p) => Math.max(m, p.k), -Infinity);
      const pc = E.pts.length ? new Array(kmax - kmin + 1).fill(0) : [];
      for (const p of E.pts) pc[p.k - kmin]++;
      E.pc = pc; E.kmin = E.pts.length ? kmin : 0;
      E.places = tpRegions(pc).map(([lo, hi, ap]) => {
        const mem = E.pts.filter(p => p.k - E.kmin >= lo && p.k - E.kmin <= hi), ts2 = mem.map(p => p.t).sort((x, y) => x - y);
        // the box's hours: the middle half of its sessions' ends (first and third quarter), so the accent shows
        const q1 = tpQuant(ts2, 1, 4), q3 = tpQuant(ts2, 3, 4);
        // the place's own cluster (operator 25.11 «один самый максимальный кластер»): its 5 min × 0,1 SD cell with the most
        // ends; ties — the earlier time, then the cell nearer the place's apex row
        const occ = new Map();
        for (const p of mem) { const kk = p.t + '|' + p.k; occ.set(kk, (occ.get(kk) || 0) + 1); }
        let top = null;
        for (const [kk, n] of occ) {
          const [t, k] = kk.split('|').map(Number), cand = { t, k, n };
          if (!top || n > top.n || (n === top.n && (t < top.t || (t === top.t && Math.abs(k - E.kmin - ap) < Math.abs(top.k - E.kmin - ap))))) top = cand;
        }
        return { k0: E.kmin + lo, k1: E.kmin + hi + 1, ap: E.kmin + ap, n: mem.length, t0: q1.t, t1: q3.t + 5, tq: tpQuant(ts2, 1, 2), top };
      }).filter(z => z.n >= need).sort((a, b2) => a.k0 - b2.k0);
      E.places.forEach((z, i) => { z.name = e + (i + 1); });
      E.out = E.pts.length - E.places.reduce((x, z) => x + z.n, 0);
      // operator 07.12 (the quiet layer, PROTOTYPE): the squares are the layer's OWN cells — of each place its one 5 min ×
      // 0,1 SD cell with the most ends (as ancChart draws it; operator 07.12: «5-минутные … не больше, чем 1 шаг SD …
      // самый сок»); the number inside = the share of ALL M similar sessions whose price WAS in that cell (their M5 at
      // that column crossed its 0,1 SD row), one denominator for X and R
      E.sq = [];
      for (const z of E.places) {
        if (!z.top) continue;
        const c = (z.top.t - T) / 5, k = z.top.k;
        let was = 0;
        for (const { s } of MS) { const q = s.p[j + 1 + c]; if (q && q[1] / s.w / ANC_STEP >= k && q[0] / s.w / ANC_STEP < k + 1) was++; }
        E.sq.push({ e, k0: k, k1: k + 1, c0: c, c1: c, was: was / M, n: z.top.n, name: z.name });
      }
      // operator 07.12 (later): «таких максимум может быть 3 кластера на каждую линию» — at most three per side, the
      // densest cells first (most session ends in their 5 min × 0,1 SD), then the larger share
      E.sq.sort((a, b) => b.n - a.n || b.was - a.was);
      E.sq = E.sq.slice(0, 3);
    }
    const res = { key, T, j, g1, L, c0, h0, l0, u0, tol, M, need, pool: cand.length, ev, t1: lib.grid[g1], H };
    if (ANC.cache.size > 3000) ANC.cache.clear();
    ANC.cache.set(key, res);
    if (T0 == null) ANC.memo = res;
    return res;
  }
  // a level u of the DR grid (directed SD from today's IDR edge) on today's chart
  const ancY = (F, u) => V.Y(F.u2p(u));
  // the nearest free height for a label [x0, x1] around y (half height hh, step dy), alternating up and down, inside the
  // chart below its header line
  const ancFree = (placed, x0, x1, y, hh, dy) => {
    for (const off of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
      const yy = y + off * dy;
      if (yy < 54 || yy > V.plot.h - 10) continue;
      if (!placed.some(q => x0 < q[2] && x1 > q[0] && yy - hh < q[3] && yy + hh > q[1])) return yy;
    }
    return y;
  };
  const ancWord = (F, e) => (e === 'X') === (F.d0 > 0) ? 'вверх' : 'вниз';
  function ancChart(c, ctx) {
    const F = ctx.F, a = ancNow(ctx);
    V.ancHdr = null;
    c.save();
    c.font = '600 11px ' + FONT; c.textBaseline = 'top'; c.textAlign = 'left';
    const head = a.why || ('От свечи ' + clk(a.T - 5) + '–' + clk(a.T) + ' · похожих ' + a.M + ' · все дни · DR цел · ±' + String(a.tol).replace('.', ',') +
      ' SD · ' + ancHName() + ' ▾' + (a.M < ANC_MIN ? ' · мало сессий' : ''));
    const hw = c.measureText(head).width;
    c.fillStyle = 'rgba(8,9,12,.9)'; c.fillRect(8, 26, hw + 12, 18);
    c.fillStyle = a.why ? '#A3A8B3' : '#E6EAF0'; c.fillText(head, 14, 29);
    V.ancHdr = [8, 26, 20 + hw, 44];
    if (a.why || !a.M) { c.restore(); return; }
    const xA = V.X(a.T), xB = V.X(a.t1);
    // the anchor M5 as the small box: its high and low over the horizon, the line of the anchor
    c.strokeStyle = 'rgba(230,234,240,.45)'; c.setLineDash([2, 3]); c.lineWidth = 1;
    c.beginPath(); c.moveTo(pxX(xA), 0); c.lineTo(pxX(xA), V.plot.h); c.stroke();
    for (const u of [a.h0 / F.w0t, a.l0 / F.w0t]) { const y = pxY(V.Y(F.u2p(u))); c.beginPath(); c.moveTo(V.X(a.T - 5), y); c.lineTo(xB, y); c.stroke(); }
    c.setLineDash([]);
    const placedL = [];
    for (const e of ['R', 'X']) {
      const E = a.ev[e];
      // the places: the band of the extensions' ends × the hours they came, the share of M
      for (const z of E.places) {
        // operator 26.11: not the place's block («со всем блоком я сам разберусь»), only its one main cluster, not bright
        // («более прозрачно, чтобы я видел график»), and a faint long rectangle from the left edge up to it («откуда он
        // выходит и где его ожидать по времени»); one label, no duplicated words
        const T0 = z.top;
        if (!T0) continue;
        const ca = ancY(F, T0.k * ANC_STEP), cb = ancY(F, (T0.k + 1) * ANC_STEP), cy0 = Math.min(ca, cb), ch = Math.max(3, Math.abs(cb - ca));
        const cx0 = V.X(T0.t), cx1 = Math.max(cx0 + 4, V.X(T0.t + 5));
        // the faint rectangle at the cell's two SD bounds, from the left edge to the cell
        c.fillStyle = rgba(cfg[e], 0.07); c.fillRect(0, cy0, cx0, ch);
        c.strokeStyle = rgba(cfg[e], 0.22); c.lineWidth = 1;
        for (const y of [pxY(cy0), Math.round(cy0 + ch) - 0.5]) { c.beginPath(); c.moveTo(0, y); c.lineTo(cx0, y); c.stroke(); }
        // the cluster itself: translucent fill, a thin edge in the role's colour
        c.fillStyle = rgba(cfg[e], 0.28); c.fillRect(cx0, cy0, cx1 - cx0, ch);
        c.strokeStyle = rgba(cfg[e], 0.8); c.lineWidth = 1; c.strokeRect(pxX(cx0), pxY(cy0), Math.round(cx1 - cx0) - 1, Math.round(ch) - 1);
        // its one label at the left edge: the name, the SD, the 5 minutes and its share of M
        const rng = ancSd(T0.k / 10) + '…' + ancSd((T0.k + 1) / 10).replace(/^[+−]/, '');
        const lt = z.name + ' ' + rng + ' · ' + clk(T0.t) + ' · ' + ancPct(T0.n / a.M) + '%';
        c.font = '600 10px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'left';
        const lw = c.measureText(lt).width, ly = ancFree(placedL, 6, 12 + lw, clamp(cy0 + ch / 2, 54, V.plot.h - 8), 7, 15);
        placedL.push([6, ly - 7, 12 + lw, ly + 7]);
        c.fillStyle = 'rgba(8,9,12,.72)'; c.fillRect(6, ly - 7, lw + 6, 14); c.fillStyle = rgba(cfg[e], 0.95); c.fillText(lt, 9, ly);
      }
    }
    c.restore();
  }
  // the time band in 5-minute columns: when the extensions up (X half) and down (R half) ended; bunches framed with their
  // share of M, the marks ½ and 70 %
  function ancBand(c, ctx) {
    const F = ctx.F, a = ancNow(ctx), B = V.band, dir = F.d0 > 0 ? { X: -1, R: 1 } : { X: 1, R: -1 };
    V.bandOv = 0;
    c.save(); c.beginPath(); c.rect(B.x, B.y, B.w, B.h); c.clip();
    c.fillStyle = '#0A0B0F'; c.fillRect(B.x, B.y, B.w, B.h); c.fillStyle = C.grid; c.fillRect(B.x, B.y, B.w, 1);
    const cy = pxY(B.y + B.h / 2), half = B.h / 2 - 4;
    c.fillStyle = C.grid; c.fillRect(B.x, cy, B.w, 1);
    c.font = '600 10px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const e of ['X', 'R']) { c.fillStyle = rgba(cfg[e], 0.9); c.fillText((e === 'X' ? 'X ' : 'R ') + ancWord(F, e) + ' · когда кончилось расширение', B.x + 6, cy + dir[e] * (half - 4)); }
    if (!a.why && a.M) {
      const mx = Math.max(1, ...a.ev.X.tc, ...a.ev.R.tc), cx = i => V.X(lib5(a, i));
      const placedB = [];
      for (const e of ['X', 'R']) {
        const E = a.ev[e], inB = i => E.bunches.some(u => i >= u.c0 && i < u.c1);
        E.tc.forEach((n, i) => {
          if (!n) return;
          const x0 = cx(i) + 1, x1 = cx(i + 1) - 1, hh = Math.max(2, (half - 14) * n / mx), y = dir[e] < 0 ? cy - hh : cy + 1;
          c.fillStyle = rgba(cfg[e], (inB(i) ? 0.55 : 0.22) + 0.35 * n / mx); c.fillRect(x0, y, Math.max(1, x1 - x0), hh);
        });
        for (const u of E.bunches) {
          const x0 = cx(u.c0) + 0.5, x1 = cx(u.c1) - 0.5, yy = dir[e] < 0 ? cy - half + 10 : cy + 2, hh = half - 12;
          c.strokeStyle = rgba(cfg[e], 0.9); c.lineWidth = 1; c.strokeRect(pxX(x0), pxY(yy), Math.round(x1 - x0), Math.round(hh));
          c.font = '700 11px ' + FONT; c.textAlign = 'center'; c.fillStyle = mixW(cfg[e], 0.25);
          const lt = ancPct(u.n / a.M) + '%', lw = c.measureText(lt).width, lx = (x0 + x1) / 2, ly = dir[e] < 0 ? yy + 5 : yy + hh - 6;
          if (placedB.some(q => q[2] === e && Math.abs(q[0] - lx) < (q[1] + lw) / 2 + 3)) continue;   // no number over another
          placedB.push([lx, lw, e]); c.fillText(lt, lx, ly);
        }
        for (const [q, nm] of [[E.half, '½'], [E.p70, '70%']]) {
          if (!q) continue;
          const x = pxX(V.X(q.t + 5));
          c.strokeStyle = rgba(cfg[e], 0.9); c.setLineDash(nm === '½' ? [] : [4, 3]); c.beginPath(); c.moveTo(x, cy + dir[e]); c.lineTo(x, cy + dir[e] * (half + 2)); c.stroke(); c.setLineDash([]);
          c.font = '700 9.5px ' + FONT; c.textAlign = 'left'; c.fillStyle = rgba(cfg[e], 0.95); c.fillText(nm, x + 3, cy + dir[e] * (nm === '½' ? 8 : 18));
        }
      }
    }
    c.restore();
  }
  const lib5 = (a, i) => a.T + 5 * i;   // the open minute of the i-th M5 after the anchor
  // the price column: where the extensions ended, per ANC_STEP SD beyond the anchor (a density, not «хотя бы до»); the
  // rows of a place brighter, its name and share at its apex row
  function ancProj(c, ctx0) {
    const ctx = V.ctx || ctx0, F = ctx.F, a = ancNow(ctx), A_ = V.proj;
    c.fillStyle = C.axis; c.fillRect(A_.x, 0, A_.w, A_.h); c.fillStyle = C.grid; c.fillRect(A_.x, 0, 1, A_.h);
    V.projBars = [];
    c.save(); c.beginPath(); c.rect(A_.x, 0, A_.w, A_.h); c.clip();
    if (!a.why && a.M) {
      const x0 = A_.x + 46, blen = A_.w - 46 - 50;
      for (const e of ['X', 'R']) {
        const E = a.ev[e], mx = Math.max(1, ...E.pc), yE = pxY(ancY(F, e === 'X' ? a.h0 / F.w0t : a.l0 / F.w0t));
        c.strokeStyle = 'rgba(230,234,240,.5)'; c.beginPath(); c.moveTo(A_.x, yE); c.lineTo(A_.x + A_.w, yE); c.stroke();
        E.pc.forEach((n, i) => {
          if (!n) return;
          const k = E.kmin + i, ya = ancY(F, k * ANC_STEP), yb = ancY(F, (k + 1) * ANC_STEP), y0 = Math.min(ya, yb), hh = Math.max(1, Math.abs(yb - ya) - 1);
          if (y0 > A_.h - 38 || y0 + hh < 0) return;
          const z = E.places.find(q => k >= q.k0 && k < q.k1);
          c.fillStyle = rgba(cfg[e], z ? 0.85 : 0.3); c.fillRect(x0, y0, Math.max(1, blen * n / mx), hh);
          if (z && k === z.ap) {
            c.font = '700 10px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = mixW(cfg[e], 0.2);
            c.fillText(z.name + ' ' + ancPct(z.n / a.M) + '%', x0 + blen * n / mx + 3, y0 + hh / 2);
          }
          if (hh >= 9 && (z || n / mx >= 0.5)) { c.font = '500 9px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'right'; c.fillStyle = '#8D93A0'; c.fillText(ancSd(k / 10), A_.x + 42, y0 + hh / 2); }
        });
      }
    }
    // the footer: the count, the horizon (a click changes it) and the rows that are not places
    c.fillStyle = 'rgba(10,11,15,.96)'; c.fillRect(A_.x + 1, A_.h - 52, A_.w - 1, 52);
    c.textBaseline = 'bottom'; c.textAlign = 'left'; c.font = '700 10px ' + FONT; c.fillStyle = '#C9CED8';
    c.fillText(a.why ? 'От этой свечи' : 'От ' + clk(a.T) + ' · похожих ' + a.M, A_.x + 6, A_.h - 36);
    c.font = '500 9.5px ' + FONT; c.fillStyle = '#8D93A0'; c.fillText('горизонт: ' + ancHName() + ' ▾', A_.x + 6, A_.h - 22);
    if (!a.why && a.M) {
      const r = e => { const E = a.ev[e]; return e + ': нет ' + ancPct(E.none / a.M) + '% · ещё шли ' + ancPct(E.open / a.M) + '%'; };
      c.fillText(r('X') + ' · ' + r('R'), A_.x + 6, A_.h - 8);
    }
    V.ancFoot = [A_.x, A_.h - 52, A_.x + A_.w, A_.h];
    c.restore();
  }
  // the quiet layer: the squares under the candles.
  // operator 08.12: «квадратики … не такими яркими … жирные границы, и цифры тоже … чтобы они не перебивали свечи … если я
  // включаю на 5-минутку, я вижу одни квадратики, потом … другая 5-минутка … совсем другие квадратики … я даже не помню,
  // где были предыдущие … хочу понимать, как отрабатывали эти квадратики … статически держать, пока валидно … Те, которые
  // отработали, пускай они отработают». The life of a square:
  // - born: a closed M5 (the anchor) gives it among its ≤ 3 per side; every closed M5 since the confirmation is an anchor;
  // - now: the last anchor gives it — thin solid frame, a light fill by its share, the number inside;
  // - earlier: an earlier anchor gave it, the last one does not, its 5 minutes still ahead — kept, thinner, no fill, its
  //   last number dim: the trader still sees where the price was expected before;
  // - a later anchor that gives the same cell (same 5 min, same 0,1 SD row) renews it: its number is the latest share and
  //   «×N» is not written — the square simply stays «now»;
  // - reached (the price traded in it during its 5 minutes): dash-dot, dim, the number dim, kept to the end of the session;
  // - missed (its 5 minutes over, never reached): a faint dotted frame without number, kept to the end of the session.
  function anqChart(c, ctx) {
    const F = ctx.F, a = ancNow(ctx);
    if (!F || a.why || !a.M) return;
    const bars = ctx.D.bars || [], now = ctx.live ? NOW : sliceOf(ctx), cells = new Map();
    const T1 = a.T, Tc = Math.ceil(((ctx.s.conf || 0) + 5) / 5) * 5;
    for (let T = Math.min(Tc, T1); T <= T1; T += 5) {
      const b = T === T1 ? a : ancNow(ctx, T);
      if (!b || b.why || !b.M) continue;
      for (const e of ['R', 'X']) for (const q of b.ev[e].sq || []) {
        const tA = b.T + 5 * q.c0, key = e + '|' + tA + '|' + q.k0;
        const o = cells.get(key) || { e, tA, tB: b.T + 5 * (q.c1 + 1), k0: q.k0, k1: q.k1 };
        o.was = q.was; o.last = T; cells.set(key, o);
      }
    }
    const list = [...cells.values()];
    for (const o of list) {
      const pa = F.u2p(o.k0 * ANC_STEP), pb = F.u2p(o.k1 * ANC_STEP), lo = Math.min(pa, pb), hi = Math.max(pa, pb);
      o.hit = bars.some(b => b.t >= o.tA && b.t < o.tB && b.h >= lo && b.l <= hi);
      o.over = !o.hit && now >= o.tB;
      o.cur = o.last === T1 && !o.hit && !o.over;
      o.z = o.over ? 0 : o.hit ? 1 : o.cur ? 3 : 2;
    }
    list.sort((p, q) => p.z - q.z);
    // read-only carrier for checks: what the layer draws now (anchor, state, share)
    window.__anq = { T1, anchors: (T1 - Math.min(Tc, T1)) / 5 + 1, cells: list.map(o => ({ e: o.e, t: o.tA, k: o.k0, was: Math.round(o.was * 100), last: o.last, st: o.over ? 'missed' : o.hit ? 'reached' : o.cur ? 'now' : 'earlier' })) };
    c.save();
    for (const o of list) {
      const x0 = V.X(o.tA), x1 = V.X(o.tB);
      if (x1 < 0 || x0 > V.plot.w) continue;
      const ya = ancY(F, o.k0 * ANC_STEP), yb = ancY(F, o.k1 * ANC_STEP), y0 = Math.min(ya, yb), h = Math.max(3, Math.abs(yb - ya)), col = cfg[o.e];
      if (o.cur) { c.fillStyle = rgba(col, 0.04 + 0.1 * o.was); c.fillRect(x0, y0, x1 - x0, h); }
      else if (o.hit) { c.fillStyle = rgba(col, 0.03); c.fillRect(x0, y0, x1 - x0, h); }
      c.strokeStyle = rgba(col, o.cur ? 0.5 : o.hit ? 0.32 : o.over ? 0.13 : 0.28); c.lineWidth = 1;
      c.setLineDash(o.hit ? [4, 2, 1, 2] : o.over ? [1, 3] : []);
      c.strokeRect(pxX(x0), pxY(y0), Math.max(1, Math.round(x1 - x0) - 1), Math.max(1, Math.round(h) - 1)); c.setLineDash([]);
      if (o.over) continue;
      // the number inside when it fits, else small right beside the square (operator 07.12: «в самом квадратике … 41»)
      const num = String(Math.round(o.was * 100)), ins = x1 - x0 >= 20 && h >= 12;
      c.font = (ins ? '500 10px ' : '500 9px ') + FONT; c.textAlign = ins ? 'center' : 'left'; c.textBaseline = 'middle';
      c.fillStyle = rgba(mixW(col, 0.2), o.cur ? 0.7 : o.hit ? 0.38 : 0.36);
      c.fillText(num, ins ? (x0 + x1) / 2 : x1 + 2, y0 + h / 2 + 0.5);
    }
    c.restore();
  }
  // a click on the chart's header or the column's footer: the next horizon (30 / 60 min / to the block end)
  function ancClick(x, y) {
    const inR = r => r && x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
    if (!inR(V.ancHdr) && !inR(V.ancFoot)) return false;
    ANC.hi = (ANC.hi + 1) % ANC.Hs.length; ANC.memo = null; render(true);
    return true;
  }

  // ================= 23.5 · «Съёмы лоу» — the local layer (operator 2026-10-26) =================
  // An overlay over the main map of final R / X, switched by «Слои ▾ → Съёмы лоу». It never changes the main map, its
  // zones, N or percentages. Definition SW-0.1 (docs/DR-LAB-23-5-SWEEPS.md), in the operator's words of 26.10:
  //   the low = the session's deepest point after its confirmation at that moment (for a short, its highest point), that
  //   held at least one M5 (the next M5's low is higher): the low under which a trader keeps his stop;
  //   a sweep = a later M5 goes below that low by at least one tick (a wick counts);
  //   a continuation = after the sweep the session makes a new high (above its high so far), before its block ends.
  // One star = the bottom of the sweep (the deepest point between the sweep and the new high), at the open of its first
  // M5; a thin thread goes to the last held low it took. One session can have several stars; in a constellation it has
  // one vote. The constellations use the zone rule of screen 24 (0.1 SD x 15 minutes, 3 x 3 neighbourhood, half the
  // height of its own peak, support max(4, ceil(N/20))) over unique sessions, as the pullback candidate PB-0.1 does.
  // The data are the family on screen (the same F, N, own IDR scale, M5 paths the server publishes and the page checks);
  // the page computes, lab/sweeps235_ref.py recomputes for the checks. A session with a missing M5 after its
  // activation is unknown, as for R / X; so is one with an M5 that makes both a new low and a new high (no known order, no M1, operator
  // 21.10).
  const SWC = '#B89CFF', SW = { key: null, model: null };
  function swSession(F, m) {
    const bars = [];
    for (let j = 0; j < F.grid.length; j++) {
      const T = F.grid[j];
      if (T <= m.act) continue;
      const q = m.path[j];
      if (!q) return { status: 'UNKNOWN', events: [] };
      bars.push({ T, lo: q[0], hi: q[1] });
    }
    if (!bars.length) return { status: 'NONE', events: [] };
    let HS = -Infinity, LS = Infinity, held = null, pend = null, prevNewLow = null, ambiguous = false;
    const events = [];
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i], newHigh = b.hi > HS, newLow = b.lo < LS;
      // the low that held: the previous M5 made a new session low and this one did not go below it
      if (prevNewLow && b.lo >= prevNewLow.lo) held = { v: prevNewLow.lo, t: prevNewLow.T - 5 };
      const sweeps = newLow && held && b.lo < held.v;
      if (pend && newHigh) {
        if (newLow) ambiguous = true;              // the new low and the new high in one M5: order unknown
        else { events.push({ ...pend, cont: b.T - 5 }); pend = null; }
      }
      if (sweeps && newHigh && !pend && HS > -Infinity) ambiguous = true;
      if (sweeps) {
        if (!pend) pend = { swing: held, bottom: { v: b.lo, t: b.T - 5 } };
        else { pend.swing = held; pend.bottom = { v: b.lo, t: b.T - 5 }; }
      } else if (newLow && pend) pend.bottom = { v: b.lo, t: b.T - 5 };
      prevNewLow = newLow ? b : null;
      if (newLow) LS = b.lo;
      if (newHigh) HS = b.hi;
    }
    if (pend) events.push({ ...pend, cont: null });
    if (ambiguous) return { status: 'UNKNOWN', events: [] };   // an M5 whose order decides the result, as a missing M5
    return { status: 'KNOWN', events };
  }
  function swRegions(byCase, bLo, bHi) {
    let kMin = Infinity, kMax = -Infinity;
    for (const cells of byCase.values()) for (const c of cells) { const k = +c.split('|')[0]; kMin = Math.min(kMin, k); kMax = Math.max(kMax, k); }
    if (!isFinite(kMin) || bHi < bLo) return [];
    const kLo = kMin - 1, nk = kMax + 1 - kLo + 1, nb = bHi - bLo + 1, D = new Int32Array(nk * nb), at = (i, j) => i * nb + j;
    for (const cells of byCase.values()) {
      const dil = new Uint8Array(nk * nb);
      for (const c of cells) {
        const [k, b] = c.split('|').map(Number);
        if (b < bLo || b > bHi) continue;
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const i = k - kLo + di, j = b - bLo + dj;
          if (i >= 0 && i < nk && j >= 0 && j < nb) dil[at(i, j)] = 1;
        }
      }
      for (let x = 0; x < D.length; x++) D[x] += dil[x];
    }
    const peak = [];
    for (let i = 0; i < nk; i++) for (let j = 0; j < nb; j++) {
      const v = D[at(i, j)];
      if (v <= 0) continue;
      let top = true;
      for (let di = -1; di <= 1 && top; di++) for (let dj = -1; dj <= 1; dj++) {
        const a = i + di, c = j + dj;
        if (a >= 0 && a < nk && c >= 0 && c < nb && D[at(a, c)] > v) { top = false; break; }
      }
      if (top) peak.push([i, j, v]);
    }
    const out = [], seen = new Set();
    for (const lam of [...new Set(peak.map(p => p[2] / 2))].sort((a, b) => b - a)) {
      const lab = new Int32Array(nk * nb).fill(-1);
      let n = 0;
      for (let s = 0; s < D.length; s++) {
        if (lab[s] >= 0 || D[s] < lam) continue;
        const stack = [s]; lab[s] = n;
        while (stack.length) {
          const x = stack.pop(), i = Math.floor(x / nb), j = x % nb;
          for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
            const a = i + di, c = j + dj;
            if (a < 0 || a >= nk || c < 0 || c >= nb) continue;
            const y = at(a, c);
            if (lab[y] < 0 && D[y] >= lam) { lab[y] = n; stack.push(y); }
          }
        }
        n++;
      }
      for (const [i, j, v] of peak) {
        if (v !== 2 * lam) continue;
        const L = lab[at(i, j)], key = lam + '|' + L;
        if (seen.has(key)) continue;
        seen.add(key);
        let mx = 0; const cells = [];
        for (let s = 0; s < D.length; s++) if (lab[s] === L) { mx = Math.max(mx, D[s]); cells.push([Math.floor(s / nb) + kLo, s % nb + bLo]); }
        if (mx !== v) continue;
        out.push({ cells, top: v });
      }
    }
    return out;
  }
  function swModel(F) {
    const key = F && F.r && F.r.snapshot_id + '|' + F.view + '|' + F.N;
    if (!key) return null;
    if (SW.key === key) return SW.model;
    const cats = { CONT: 0, NOCONT: 0, NONE: 0, UNKNOWN: 0 }, stars = [], byCase = new Map(), w0 = F.r.key && F.r.key.window;
    F.M.forEach((m, mi) => {
      const s = swSession(F, m);
      if (s.status !== 'KNOWN') { cats[s.status]++; return; }
      const cont = s.events.filter(e => e.cont != null);
      cats[cont.length ? 'CONT' : s.events.length ? 'NOCONT' : 'NONE']++;
      for (const e of cont) {
        const k = Math.floor(10 * e.bottom.v / m.w), b = Math.floor((e.bottom.t - F.f) / 15);
        stars.push({ m, mi, e, k, b, u: e.bottom.v / m.w, us: e.swing.v / m.w, t: e.bottom.t, ts: e.swing.t, brk: m.brk != null && m.brk <= e.bottom.t + 5 });
        if (!byCase.has(m.id)) byCase.set(m.id, new Set());
        byCase.get(m.id).add(k + '|' + b);
      }
    });
    const need = Math.max(4, Math.ceil(F.N / 20)), bLo = w0 ? Math.floor((w0[0] - F.f) / 15) : 0, bHi = Math.floor((F.end - 5 - F.f) / 15);
    const zones = [];
    for (const { cells, top } of swRegions(byCase, bLo, bHi)) {
      const cs = new Set(cells.map(c => c[0] + '|' + c[1])), members = [...byCase].filter(([, s]) => [...s].some(c => cs.has(c))).map(([id]) => id);
      if (members.length < need) continue;
      const kk = cells.map(c => c[0]), bb = cells.map(c => c[1]), inside = stars.filter(q => cs.has(q.k + '|' + q.b) && members.includes(q.m.id));
      const depth = inside.map(q => q.us - q.u).sort((a, b) => a - b);
      zones.push({ cells: cs, top, members, n: members.length, k0: Math.min(...kk), k1: Math.max(...kk) + 1,
        t0: F.f + 15 * Math.min(...bb), t1: F.f + 15 * (Math.max(...bb) + 1), stars: inside, depth: depth[Math.floor((depth.length - 1) / 2)] });
    }
    zones.sort((a, b) => a.t0 - b.t0 || b.n - a.n);
    zones.forEach((z, i) => { z.label = 'С' + (i + 1); });
    const used = new Set(zones.flatMap(z => z.members));
    SW.key = key; SW.model = { cats, stars, zones, need, inZones: used.size, N: F.N };
    return SW.model;
  }
  // the words follow the side: for a short the stop is above the session's high and the continuation is a new low
  const swW = F => F.d0 > 0 ? { low: 'лоу', high: 'хай' } : { low: 'хай', high: 'лой' };
  const swOn = ctx => st.L.sweep && st.mode === 'bounds' && ctx.F && ctx.F.N && !ctx.F.brk;
  function drawSweeps(c, ctx) {
    if (!swOn(ctx)) { V.sw = null; return; }
    const F = ctx.F, M = swModel(F), cut = sliceOf(ctx), geo = [];
    if (!M) return;
    const P = u => V.Y(F.u2p(u)), Xt = t => V.X(t + 2.5), past = q => q.t + 5 <= cut;
    c.save();
    for (const z of M.zones) for (const q of z.stars) {          // the haze of a constellation: its own stars only
      const x = Xt(q.t), y = P(q.u), g = c.createRadialGradient(x, y, 0, x, y, 16);
      g.addColorStop(0, rgba(SWC, past(q) ? 0.05 : 0.12)); g.addColorStop(1, rgba(SWC, 0));
      c.fillStyle = g; c.fillRect(x - 16, y - 16, 32, 32);
    }
    // only the stars of a constellation, as on the main map since the operator's edit of 16.10 (a lone star is noise)
    for (const q of M.zones.flatMap(z => z.stars)) {
      const x = Xt(q.t), y = P(q.u), xs = Xt(q.ts), ys = P(q.us), a = past(q) ? 0.35 : 1;
      c.strokeStyle = rgba(SWC, 0.28 * a); c.lineWidth = 0.8; c.beginPath(); c.moveTo(xs, ys); c.lineTo(x, y); c.stroke();
      c.fillStyle = rgba(SWC, 0.85 * a); c.beginPath(); c.arc(x, y, 1.8, 0, 2 * Math.PI); c.fill();
      if (q.brk) { c.strokeStyle = rgba(SWC, 0.8 * a); c.beginPath(); c.arc(x, y, 3.4, 0, 2 * Math.PI); c.stroke(); }
      geo.push({ x, y, q });
    }
    const lbl_ = [];
    c.font = '600 11px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    M.zones.forEach((z, i) => {
      const xs = z.stars.map(q => Xt(q.t)), ys = z.stars.map(q => P(q.u));
      const x = xs.reduce((a, b) => a + b, 0) / xs.length, y = ys.reduce((a, b) => a + b, 0) / ys.length;
      const t = z.label + ' ' + pct(100 * z.n / M.N), w = c.measureText(t).width;
      c.fillStyle = rgba(SWC, z.t1 <= cut ? 0.35 : 0.7); c.fillText(t, x, y);
      lbl_.push({ i, box: [x - w / 2 - 3, y - 8, w + 6, 16] });
    });
    c.restore();
    V.sw = { geo, lbl: lbl_ };
  }
  function swHit(x, y) {
    if (!V || !V.sw) return null;
    let best = null, bd = 5;
    for (const o of V.sw.geo) { const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = o; } }
    if (best) return { k: 'sw', mi: best.q.mi, t: best.q.t };
    for (const L of V.sw.lbl) if (x >= L.box[0] && x <= L.box[0] + L.box[2] && y >= L.box[1] && y <= L.box[1] + L.box[3]) return { k: 'swzone', i: L.i };
    return null;
  }
  function swInspector(ctx, h) {
    const F = ctx.F, M = F && swModel(F);
    if (!M) return '';
    const P = u => px(F.u2p(u)), W = swW(F);
    if (h.k === 'swzone') {
      const z = M.zones[h.i];
      if (!z) return '';
      return '<div class="ih" style="color:' + SWC + '">' + z.label + ' · съёмы ' + W.low + ' · ' + pct(100 * z.n / M.N) + '</div>' +
        '<div class="is">' + clk(z.t0) + '–' + clk(z.t1) + ' · ' + band(z.k0, z.k1) + ' SD</div>' +
        '<div class="is">У ' + z.n + ' из ' + M.N + ' сессий семьи здесь кончался съём ' + W.low + ', после которого был новый ' + W.high + ' сессии.</div>' +
        '<div class="is">Обычно дальше снятого ' + W.low + ' на ' + sd(z.depth).replace('+', '') + ' SD (медиана).</div>' +
        '<div class="ifoot">История семьи, не прогноз. Локальный слой 23.5, кандидат.</div>';
    }
    const m = F.M[h.mi], q = M.stars.find(s => s.mi === h.mi && s.t === h.t);
    if (!m || !q) return '';
    return '<div class="ih" style="color:' + SWC + '">Съём ' + W.low + ' · ' + esc(m.date) + '</div>' +
      '<div class="is">' + (W.low === 'лоу' ? 'Лоу' : 'Хай') + ' держался: ' + sd(q.us) + ' SD · ' + P(q.us) + ' · ' + clk(q.ts) + '</div>' +
      '<div class="is">Сняли до: ' + sd(q.u) + ' SD · ' + P(q.u) + ' · ' + clk(q.t) + ' · дальше на ' + sd(q.us - q.u).replace('+', '') + ' SD</div>' +
      '<div class="is">Новый ' + W.high + ' сессии: ' + clk(q.e.cont) + (q.brk ? ' · DR к этому моменту сломан' : '') + '</div>' +
      '<div class="ifoot">Точка и нить — эта историческая сессия. Цены — в сегодняшней шкале.</div>';
  }
  function swPanel(F, ctx) {
    if (!swOn(ctx)) return '';
    const M = swModel(F);
    if (!M) return '';
    const W = swW(F), row = (t, n) => '<div class="r"><span class="t"><span>' + t + '</span></span><b>' + pct(100 * n / M.N) + '</b></div>';
    const cut = sliceOf(ctx);
    return '<div class="p24-sweeps"><div class="p21-h second"><span style="color:' + SWC + '">Съёмы ' + W.low + ' · локальный слой' + candTag() + '</span></div>' +
      '<div class="p21-note">' + W.low + ' сессии, который держался, сняли хотя бы на тик — доля всей семьи</div>' +
      row('сняли и потом новый ' + W.high + ' сессии', M.cats.CONT) + row('сняли, нового ' + (W.high === 'хай' ? 'хая' : 'лоя') + ' не было', M.cats.NOCONT) +
      row(W.low + ' не снимали', M.cats.NONE) + row('неизвестно · нет свечи M5', M.cats.UNKNOWN) +
      M.zones.map(z => '<div class="r" style="opacity:' + (z.t1 <= cut ? .55 : 1) + '"><span class="t"><span>' + clk(z.t0) + '–' + clk(z.t1) + ' <i style="color:' + SWC + '">' + z.label + '</i><br><span class="p21-sub">' + band(z.k0, z.k1) + ' SD · обычно дальше ' + W.low + ' на ' + sd(z.depth).replace('+', '') + ' SD</span></span></span><b>' + pct(100 * z.n / M.N) + '</b></div>').join('') +
      (M.zones.length ? '' : '<div class="p21-note">сгущений съёмов нет по правилу зон</div>') + '</div>';
  }
  // for the checks (tests/sweeps235_page.mjs, the browser): the model of the family on screen
  window.__sw235 = () => { const c = cur(); return c.F ? swModel(c.F) : null; };

  // ---------- the usage journal of 23.5 (spec/DR-LAB-23-5-USAGE-TRACKER.md, lab/usage235.py; operator 23.11.2026) ----------
  // What the operator's hand does with this screen, read from the screen's own state, never from the market: an action is
  // a change of the view state (st, A, TP, ANT) that follows his input, named by what changed; a click that changed
  // nothing is «клик без отклика»; a view is an object the interface itself recognised under the mouse (st.hover) shown
  // for at least 800 ms; an open detail is a pinned or open thing and how long it stayed on screen; the trace of the
  // mouse is kept in the screen's semantic coordinates: the region, the window fraction, the minute from the box start,
  // the position against the IDR (0 low, 1 high, an STD step 0.5), the family's SD from the edge in play and the named
  // line within 6 px (operator 23.11: «куда я вожу мышкой» — e.g. along the 70 % level to the left where no line is drawn).
  // No prices, no candles, no page text, no pixels of the chart. The chart never waits for the journal: events are
  // queued in this browser and posted in packets; a failure only delays them.
  const USG = {
    on: !/(?:^|[#&])usage=0(?:&|$)/.test(location.hash), visit: null, seq: 0, q: [], dropped: 0, rejected: 0, fail: 0, busy: false, saved: 0,
    lastInput: 0, idle: false, ptr: { in: false, x: -1, y: -1, el: null }, hov: null, hovGrace: 0, opens: new Map(),
    pending: null, base: null, baseHover: null, gest: null, wheel: null, stroke: null, avail: new Set(), ctxKey: '', inactive: 'hidden', started: false
  };
  const BUILD235 = '71f0bacecc1e';
  // the split screen (operator 02.12): each window keeps its own queue (one shared queue would be overwritten by the others)
  const UQ = 'drlab.usage235.q' + (WIN ? '.w' + WIN : ''), UOFF = 'drlab.usage235.off', HOVER_MS = 800, IDLE_MS = 30000, TICK = 150, QMAX = 4000;
  try { if (localStorage.getItem(UOFF) === '1') USG.on = false; } catch (e) { /* optional */ }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  const uid = v => v == null ? undefined : String(v).replace(/[^A-Za-z0-9_.:+\-|%/<>=]/g, '_').slice(0, 64) || undefined;
  const r2 = (v, q) => v == null || !isFinite(v) ? null : Math.round(v / q) * q;
  const rnd = (v, d) => v == null || !isFinite(v) ? null : +v.toFixed(d);
  function etDate() {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return p;
  }
  function uMode() { return A.src === 'hist' ? 'history' : st.rp != null ? 'replay' : 'live'; }
  function uLayers() {
    const on = Object.keys(st.L).filter(k => st.L[k]);
    if (typeof ANT !== 'undefined' && ANT.on) on.push('ant');
    if (typeof TRIAL !== 'undefined') for (const k of Object.keys(TRIAL)) if (TRIAL[k]) on.push('t.' + k);
    return on.join(',').slice(0, 160);
  }
  function uCtx() {
    const s = V && V.ctx && V.ctx.s, F = V && V.ctx && V.ctx.F;
    return {
      instrument: A.inst, trading_date: A.src === 'hist' ? A.date : etDate(), session: st.session, mode: uMode(),
      at: Math.round(st.rp != null ? st.rp : NOW), status: (s && s.status) || null,
      window: (typeof TP !== 'undefined' && (TP.pin || TP.last)) || null, event: st.ev, view: st.mode,
      layers: uLayers(), map: F ? (F._tp ? 'tp' : F.brk ? 'break' : 'table') : null
    };
  }
  // the object the interface recognised, named by its own identifiers (a window W1, a place R2, a level u2, a cell band)
  function uObj(h) {
    if (!h) return undefined;
    switch (h.k) {
      case 'tpwin': return uid(h.id);
      case 'tpzone': return uid(h.id + '.' + (h.ev || 'R') + (h.i + 1));
      case 'tpline': return uid((h.id || '') + '.' + (h.ev || ''));
      case 'zone': return uid((h.ev || '') + (h.i + 1));
      case 'lvl': return uid(h.id);
      case 'prev': return uid(h.id + '.' + (h.nm || ''));
      case 'pcell': case 'pbpcell': return uid((h.ev || '') + ':k' + h.k0 + '-' + h.k1);
      case 'tcell': case 'pbtcell': return uid((h.ev || '') + ':b' + h.b0 + '-' + h.b1);
      case 'hcell': return uid((h.ev || '') + ':k' + h.kk + 'b' + h.b);
      case 'fcell': case 'col': return uid('j' + h.j);
      case 'order': return uid(h.key);
      default: return uid([h.ev, h.id, h.i, h.j, h.part, h.cat].filter(v => v != null && v !== '').join('.')) || undefined;
    }
  }
  function uEmit(kind, f) {
    if (!USG.on || !USG.visit) return;
    const e = Object.assign({ schema_version: 1, event_id: uuid(), visit_id: USG.visit, seq: USG.seq++, started_at_utc: new Date().toISOString(), kind, build: BUILD235 }, f);
    if (e.feature) e.feature = uid(e.feature);   // an identifier the server accepts (review 23.11: one event refused by its name)
    for (const k of Object.keys(e)) if (e[k] === undefined || e[k] === null) delete e[k];
    if (!e.context) e.context = uCtx();
    USG.q.push(e);
    if (USG.q.length > QMAX) { const n = USG.q.length - QMAX; USG.q.splice(0, n); USG.dropped += n; }
    if (USG.q.length >= 60) uFlush(false);
  }
  function uSave(force) {
    const t = performance.now();
    if (!force && t - USG.saved < 3000) return;
    USG.saved = t;
    try { localStorage.setItem(UQ, JSON.stringify(USG.q)); } catch (e) {
      // the browser's store is full: keep the newer half, say so in the journal
      const n = Math.ceil(USG.q.length / 2); USG.q.splice(0, n); USG.dropped += n;
      try { localStorage.setItem(UQ, JSON.stringify(USG.q)); } catch (x) { /* optional */ }
    }
  }
  function uGapNote() {
    if (USG.dropped || USG.rejected) {
      const d = USG.dropped, r = USG.rejected; USG.dropped = 0; USG.rejected = 0;
      uEmit('gap', { feature: d ? 'queue.overflow' : 'events.rejected', data: { dropped: d, rejected: r } });
    }
  }
  async function uFlush(beacon) {
    if (!USG.q.length) return;
    uGapNote();
    // a packet is bounded by its size, not only by its count: the server refuses a body over 512 000 bytes (a trace of
    // 120 points is ~5 kB), and a beacon carries at most 64 kB (PR #30 review)
    const limit = beacon ? 60000 : 400000, batch = [], url = '/api/usage/23-5/events';
    let size = 40;
    for (const e of USG.q) {
      const n = JSON.stringify(e).length + 1;
      if (batch.length && (batch.length >= (USG.cap || 250) || size + n > limit)) break;
      batch.push(e); size += n;
    }
    const body = JSON.stringify({ schema_version: 1, events: batch });
    if (beacon) {
      // leaving or hiding the page: no answer is awaited; the events stay queued and the next opening resends them (the
      // server ignores an event_id it already has)
      try { navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' })); } catch (e) { /* optional */ }
      uSave(true);
      return;
    }
    if (USG.busy) return;
    USG.busy = true;
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.status === 'ok') {
        const done = new Set(j.accepted || []);
        for (const x of j.rejected || []) if (x.event_id) done.add(x.event_id);
        USG.rejected += (j.rejected || []).length;
        USG.q = USG.q.filter(e => !done.has(e.event_id)); USG.fail = 0; uSave(true);
      } else if (r.status === 400 && batch.length === 1) {
        // one event the server cannot take as a packet at all: drop it alone and note the gap
        USG.q.splice(0, 1); USG.rejected += 1; USG.fail++; uSave(true);
      } else if (r.status === 400) {
        // a refused packet of several events stays queued (valid events are never dropped with it); the next packets
        // are halved until the one the server cannot take is alone
        USG.cap = Math.max(1, Math.floor(batch.length / 2)); USG.fail++;
      } else USG.fail++;
      if (r.ok) USG.cap = 0;
    } catch (e) { USG.fail++; }
    USG.busy = false;
  }

  // ---------- activity: the page visible, focused, the pointer inside it, an input within 30 s ----------
  const uVisible = () => document.visibilityState === 'visible';
  function uActive() {
    if (!uVisible()) return 'hidden';
    if (!document.hasFocus()) return 'blur';
    if (USG.idle) return 'idle';
    return null;
  }
  function uInput(e) {
    USG.lastInput = performance.now();
    if (USG.idle) { USG.idle = false; }
    if (!USG.visit) uBegin();
  }

  // ---------- the state the operator changes: one snapshot, diffed after each of his inputs ----------
  const U_FIELDS = ['inst', 'date', 'src', 'session', 'mode', 'ev', 'scope', 'view', 'tpPin', 'pin', 'area', 'col', 'rp', 'tool', 'ant', 'layers', 'trials', 'detPin', 'stripPin', 'panel', 'menu', 'cfg', 'day', 'auto'];
  const U_NAME = {
    inst: 'instrument', date: 'history.day', src: 'history.source', session: 'session', mode: 'map.mode', ev: 'event.focus', scope: 'family.scope',
    view: 'family.view', tpPin: 'tp.window_pin', pin: 'detail.pin', area: 'area.select', col: 'column.select', rp: 'replay.slice', tool: 'area.tool',
    ant: 'layer.ant', layers: 'layers', trials: 'trials', detPin: 'lower_window.pin', stripPin: 'strip.pin', panel: 'summary.panel',
    menu: 'menu.layers', cfg: 'menu.settings', day: 'menu.history', auto: 'price.autoscale'
  };
  function uSnap() {
    const a = st.area;
    return {
      inst: A.inst, date: A.date || '', src: A.src, session: st.session, mode: st.mode, ev: st.ev, scope: st.scope, view: st.view,
      tpPin: (typeof TP !== 'undefined' && TP.pin) || '', pin: st.pin ? st.pin.k + ':' + (uObj(st.pin) || '') : '',
      area: a ? [isFinite(a.k0) ? a.k0 : '', isFinite(a.k1) ? a.k1 : '', a.b0 ?? '', a.b1 ?? '', a.ev || ''].join('/') : '',
      col: st.col ?? '', rp: st.rp ?? '', tool: !!st.tool, ant: typeof ANT !== 'undefined' && !!ANT.on, layers: Object.keys(st.L).filter(k => st.L[k]).join(','),
      trials: typeof TRIAL !== 'undefined' ? Object.keys(TRIAL).filter(k => TRIAL[k]).join(',') : '', detPin: !!st.detPin, stripPin: !!st.stripPin,
      panel: !root.classList.contains('panel21closed'), menu: !!st.menu, cfg: !dom('cfgp').hidden, day: !dom('dayp').hidden, auto: !!st.auto
    };
  }
  function uValue(k, s, o) {
    if (k === 'layers' || k === 'trials') {
      const a = new Set(String(o[k]).split(',').filter(Boolean)), b = new Set(String(s[k]).split(',').filter(Boolean));
      const on = [...b].filter(x => !a.has(x)), off = [...a].filter(x => !b.has(x));
      return (on.length ? '+' + on.join('+') : '') + (off.length ? '-' + off.join('-') : '');
    }
    if (k === 'pin') return s.pin || 'none';
    if (k === 'rp') return s.rp === '' ? 'live' : 'm' + s.rp;
    const v = s[k];
    return v === true ? 'on' : v === false ? 'off' : v === '' ? 'none' : String(v);
  }
  // the control the operator pressed, named by its identifiers (never its text)
  function uControl(t) {
    if (!t || !t.closest) return null;
    const el = t.closest('button, input, select, summary, a, label, [data-l21], [data-scope], [data-view], [data-clear]');
    if (!el || !root.contains(el)) return null;
    const box = el.closest('#inst, #sess, #mode, #ev, #step21, #nav, #menu, #cfgp, #dayp, #panel, #det, #apibar, #insp');
    const d = el.dataset || {};
    if (box) {
      const b = box.id;
      if (b === 'inst') return ['top.instrument', d.i];
      if (b === 'sess') return ['top.session', d.s];
      if (b === 'mode') return ['top.mode', d.m];
      if (b === 'ev') return ['top.event', d.e];
      if (b === 'step21') return ['top.replay_step', d.step];
      if (b === 'nav') return ['chart.nav', d.z];
      if (b === 'menu') return ['layers.' + (d.l || el.id || 'item')];
      if (b === 'cfgp') return [d.trial ? 'trial.' + d.trial : d.c ? 'settings.' + d.c : d.g ? 'settings.group' : 'settings.' + (el.id || (el.closest('details') || {}).dataset?.g || 'item')];
      if (b === 'dayp') return ['history.' + (el.id || 'item')];
      if (b === 'panel' || b === 'det') {
        if (d.scope) return [b + '.scope', d.scope];
        if (d.view) return [b + '.view', d.view];
        if (d.clear) return [b + '.clear', d.clear];
        if (d.l21 != null && typeof P24 !== 'undefined') { const L = P24.links[+d.l21]; return [b + '.' + (L ? L.k : 'link'), uObj(L)]; }
        return [b + '.' + (el.id || el.tagName.toLowerCase())];
      }
      if (b === 'apibar') return ['top.' + (el.id || 'api')];
    }
    if (el.id) return ['top.' + el.id];
    return null;
  }
  // operator 02.12: 91 clicks on «Профиль дня» (25.11-02.12) were logged as dead clicks, because the box was in no list.
  // Its rows are named here; any other element nobody registered is named by its data attribute, id or first words.
  function uFallback(t) {
    if (!t || !t.closest || t === cv) return null;
    const pr = t.closest('#profbox [data-pk]');
    if (pr) return ['profile.select', (pr.dataset.pi || '') + '.' + pr.dataset.pk];
    for (let el = t; el && el !== root && el !== document.body; el = el.parentElement) {
      if (el === cv) return null;
      const d = el.dataset || {}, k = Object.keys(d)[0];
      // a control is what invites a click: a button, a data attribute, or the hand cursor (a bare id is a container)
      if (!k && el.tagName !== 'BUTTON' && el.getAttribute('role') !== 'button' && getComputedStyle(el).cursor !== 'pointer') continue;
      const box = el.parentElement && el.parentElement.closest('[id]');
      const where = box && box !== root ? box.id : 'page';
      return ['ui.' + where, k ? k + '=' + d[k] : el.id || String(el.textContent || '').trim().slice(0, 24)];
    }
    return null;
  }
  // after an input: what changed is the action; the pending check is re-read once more for a change that lands later
  function uAfter(via, target, region, x, y, delay) {
    clearTimeout(USG.pendingT);
    const ctl = uControl(target) || uFallback(target);
    USG.pending = { via, ctl, region, x, y, t: performance.now(), tries: 0, hov: USG.baseHover, base: USG.base || uSnap() };
    USG.pendingT = setTimeout(uResolve, delay || 90);
  }
  function uResolve() {
    const p = USG.pending; if (!p) return;
    const s = uSnap(), o = p.base;
    const changed = U_FIELDS.filter(k => String(s[k]) !== String(o[k]));
    if (!changed.length && p.tries === 0 && p.ctl) { p.tries = 1; USG.pendingT = setTimeout(uResolve, 700); return; }
    USG.pending = null; USG.base = null;
    const from = p.ctl ? p.ctl[0] : p.region;
    if (changed.length) {
      // the primary function: the first by intent that took a value (clearing a pin after a switch is its consequence)
      const pos = changed.find(k => s[k] !== '' && s[k] !== false && s[k] !== 'none') || changed[0];
      const data = { from, changed: changed.filter(k => k !== pos).map(k => k + '=' + uValue(k, s, o)).slice(0, 8) };
      if (p.region === 'chart' && p.x >= 0) Object.assign(data, uPoint(p.x, p.y, true));
      if (!data.changed.length) delete data.changed;
      uEmit('action', { feature: U_NAME[pos] || pos, object: uid(uValue(pos, s, o)), via: p.via, data });
      uAvailability();
      return;
    }
    if (p.ctl) { uEmit('action', { feature: p.ctl[0], object: uid(p.ctl[1]), via: p.via }); return; }
    if (p.region && p.via === 'mouse') {
      // a click that changed nothing on screen: the place where he expected an answer
      const h = p.hov;
      uEmit('dead_click', { feature: 'click.' + p.region, object: h ? uid(h.k + (uObj(h) ? '.' + uObj(h) : '')) : 'empty', via: 'mouse', data: p.x >= 0 ? uPoint(p.x, p.y, true) : USG.lastXY ? { sx: USG.lastXY[0], sy: USG.lastXY[1] } : undefined });
    }
  }

  // ---------- gestures on the chart: a pan, a zoom of time or price, a reset; one record per finished gesture ----------
  const uView = () => ({ v0: st.v0, v1: st.v1, p0: V ? V.p0 : st.p0, p1: V ? V.p1 : st.p1, auto: !!st.auto });
  function uIdrW() { const s = V && V.ctx && V.ctx.s; return s && s.idrH != null && s.idrH > s.idrL ? s.idrH - s.idrL : null; }
  function uGesture(kind, via, g0, from) {
    const g1 = uView(), w = uIdrW();
    const dl = g1.v0 - g0.v0, ds = (g1.v1 - g1.v0) / Math.max(1, g0.v1 - g0.v0);
    // with the price scale on auto the screen fits the prices itself: only a manual scale is his gesture
    const manual = !(g0.auto && g1.auto);
    const dp = manual && w && g0.p0 != null && g1.p0 != null ? ((g1.p0 + g1.p1) - (g0.p0 + g0.p1)) / 2 / w : null;
    const ps = manual && g0.p0 != null && g1.p0 != null && g0.p1 !== g0.p0 ? (g1.p1 - g1.p0) / (g0.p1 - g0.p0) : null;
    if (Math.abs(dl) < 0.5 && Math.abs(ds - 1) < 0.01 && !(dp && Math.abs(dp) > 0.01) && !(ps && Math.abs(ps - 1) > 0.01) && g0.auto === g1.auto) return false;
    // 23.5 keeps the right edge at the session end: a horizontal drag or the wheel only adds or removes the past on the
    // left (operator 06.10), so the time gesture is named by that: more of the past, less of it
    const time = Math.abs(dl) >= 0.5 || Math.abs(ds - 1) >= 0.01, price = (dp && Math.abs(dp) > 0.01) || (ps && Math.abs(ps - 1) > 0.01) || g0.auto !== g1.auto;
    const f = kind || (time ? 'view.time' : 'view.price');
    const obj = kind ? undefined : time ? (dl < 0 ? 'more_past' : 'less_past') : g1.auto && !g0.auto ? 'auto' : ps && Math.abs(ps - 1) > 0.01 ? (ps > 1 ? 'wider' : 'narrower') : dp > 0 ? 'up' : 'down';
    uEmit('action', { feature: f, object: obj, via,
      data: { from, left_min: rnd(dl, 1), span_x: rnd(ds, 3), price_idr: rnd(dp, 3), price_span_x: rnd(ps, 3), span_min: Math.round(g1.v1 - g1.v0), also_price: time && price ? true : undefined } });
    return true;
  }

  // ---------- where the pointer is: a region of the screen and, over the chart, the method's coordinates ----------
  const U_REG = ['chart', 'price_axis', 'price_column', 'time_axis', 'strip', 'panel', 'lower_window', 'inspector', 'top', 'menu', 'other', 'profile'];
  function uRegion(el, x, y) {
    if (!el || !el.closest) return 'other';
    if (el === cv && V) {
      if (x > V.plot.w && x < V.plot.w + V.axisW && y < V.plot.h) return 'price_axis';
      if (V.projW && x >= V.proj.x && y < V.plot.h) return 'price_column';
      if (y > V.taxisY) return 'time_axis';
      if (y > V.plot.h - (V.stripOn ? V.bandOv || 0 : 0)) return 'strip';
      return 'chart';
    }
    if (el.closest('#profbox')) return 'profile';
    if (el.closest('#det')) return 'lower_window';
    if (el.closest('#panel')) return 'panel';
    if (el.closest('#insp')) return 'inspector';
    if (el.closest('#menu, #cfgp, #dayp')) return 'menu';
    if (el.closest('#tb')) return 'top';
    return 'other';
  }
  function uPoint(x, y, full) {
    // x, y: canvas pixels; returned: minute from the box start, position against the IDR, SD of the family from its
    // edge in play, the named line within 6 px
    if (!V || !V.ctx) return {};
    const s = V.ctx.s, F = V.ctx.F, p = V.P(y), out = {};
    const m = V.T(x) - SESS[st.session].start;
    out.min = r2(m, 1);
    if (s && s.idrH != null && s.idrH > s.idrL) out.idr = rnd((p - s.idrL) / (s.idrH - s.idrL), 2);
    if (F && F.u2p && F.w0) { const u = (p - F.e0) / (F.d0 * F.w0); if (isFinite(u)) out.sd = rnd(u, 2); }
    let best = 6.01, near = null;
    try {
      for (const l of levels(s)) { if (!stdShown(s, l)) continue; const d = Math.abs(V.Y(l.p) - y); if (d < best) { best = d; near = l.id; } }
      if (F && F._tp && typeof tpLevels === 'function') for (const L of tpLevels(F)) { const d = Math.abs(V.Y(F.u2p(L.k / 10)) - y); if (d < best) { best = d; near = 'reach' + L.q; } }
    } catch (e) { /* the family is being rebuilt */ }
    if (near) out.near = near;
    return out;
  }
  // a stroke: the pointer's path while the page is active; a point is [ms spent there, region, x/width, y/height,
  // minute from the box start, position to the IDR, family SD, near line]; consecutive equal points add up their time
  function uTrace(t) {
    const a = uActive() || (!USG.ptr.in ? 'pointer_left_page' : null);
    if (a || !USG.visit) { uStrokeEnd(); return; }
    const P = USG.ptr, reg = uRegion(P.el, P.cx, P.cy);
    let pt = [0, U_REG.indexOf(reg), r2(P.x / innerWidth, 0.01), r2(P.y / innerHeight, 0.01), null, null, null, null];
    if (P.el === cv && (reg === 'chart' || reg === 'strip' || reg === 'price_column' || reg === 'price_axis')) {
      const q = uPoint(P.cx, P.cy);
      pt[4] = reg === 'price_column' || reg === 'price_axis' ? null : q.min ?? null; pt[5] = q.idr ?? null; pt[6] = q.sd ?? null; pt[7] = q.near || null;
    }
    pt = pt.map(v => typeof v === 'number' ? +v.toFixed(2) : v);
    if (!USG.stroke) USG.stroke = { t0: new Date().toISOString(), last: t, tStart: t, p: [], ctx: uCtx() };
    const S = USG.stroke, dt = Math.round(t - S.last); S.last = t;
    const prev = S.p[S.p.length - 1];
    if (prev && prev.slice(1).every((v, i) => v === pt[i + 1])) prev[0] += dt;
    else { if (prev) prev[0] += dt; S.p.push(pt); }
    if (S.p.length >= 120 || t - S.tStart > 30000) uStrokeEnd();
  }
  function uStrokeEnd() {
    const S = USG.stroke; USG.stroke = null;
    if (!S || !S.p.length) return;
    while (S.p.length && S.p[S.p.length - 1][0] === 0) S.p.pop();
    if (!S.p.length) return;
    const ms = S.p.reduce((a, q) => a + q[0], 0);
    if (ms < 100) return;
    uEmit('trace', { feature: 'pointer', started_at_utc: S.t0, duration_ms: ms, context: S.ctx, data: { p: S.p.map(q => { const r = q.slice(); while (r.length > 4 && r[r.length - 1] == null) r.pop(); return r; }) } });
  }

  // ---------- views: an object under the mouse at least 800 ms; an open or pinned detail and how long it stayed ----------
  function uHoverNow() {
    const h = st.hover;
    if (!h || h.k === 'stripBg' || h.k === 'paxis' || h.k === 'taxis') return null;
    const reg = uRegion(USG.ptr.el, USG.ptr.cx, USG.ptr.cy);
    const where = reg === 'lower_window' ? 'lower_window' : reg === 'panel' ? 'panel' : 'chart';
    const feature = where + '.' + h.k, object = uObj(h);
    return { key: feature + '|' + (object || ''), feature, object };
  }
  function uOpensNow() {
    const m = new Map(), add = (feature, object) => m.set(feature + '|' + (object || ''), { feature, object });
    if (st.pin) add('open.pin.' + st.pin.k, uObj(st.pin));
    if (typeof TP !== 'undefined' && TP.pin) add('open.tp_window', uid(TP.pin));
    if (st.area) add('open.area', uid(st.area.b0 != null ? (isFinite(st.area.k0) ? 'price_time' : 'time') : 'price'));
    if (st.col != null) add('open.column', uid('j' + st.col));
    if (st.detPin) add('open.lower_window_pin');
    if (st.menu) add('open.menu.layers');
    if (!dom('cfgp').hidden) add('open.menu.settings');
    if (!dom('dayp').hidden) add('open.menu.history');
    if (typeof ANT !== 'undefined' && ANT.on) add('open.layer.ant');
    return m;
  }
  function uEndView(kind, v, reason, t) {
    const ms = Math.round(t - v.t0);
    if (ms >= HOVER_MS) uEmit(kind, { feature: v.feature, object: v.object, duration_ms: ms, end_reason: reason, started_at_utc: v.wall, context: v.ctx });
  }
  function uViews(t) {
    const inact = uActive();
    const out = inact || (!USG.ptr.in ? 'pointer_left_page' : null);
    // hover: needs the pointer inside the page; a flicker under 200 ms between the same object keeps one episode
    const h = out ? null : uHoverNow();
    const cur = USG.hov;
    if (cur && (!h || h.key !== cur.key)) {
      if (!h && !out && !USG.hovGrace) USG.hovGrace = t;
      if (h || out || t - USG.hovGrace > 200) { uEndView('hover_view', cur, out || (h ? 'replaced' : 'pointer_left_object'), USG.hovGrace && !h && !out ? USG.hovGrace : t); USG.hov = null; USG.hovGrace = 0; }
    } else USG.hovGrace = 0;
    if (h && !USG.hov) USG.hov = Object.assign({ t0: t, wall: new Date().toISOString(), ctx: uCtx() }, h);
    // open details: the page visible, focused, not idle and the pointer inside it (review 23.11: with the pointer gone to
    // another screen the detail's time is not counted; it resumes as a new episode when the pointer returns)
    const now = out ? new Map() : uOpensNow();
    for (const [k, v] of USG.opens) if (!now.has(k)) { uEndView('open_view', v, out || 'closed', t); USG.opens.delete(k); }
    for (const [k, v] of now) if (!USG.opens.has(k)) USG.opens.set(k, Object.assign({ t0: t, wall: new Date().toISOString(), ctx: uCtx() }, v));
  }
  function uEndAll(reason) {
    const t = performance.now();
    if (USG.hov) { uEndView('hover_view', USG.hov, reason, t); USG.hov = null; }
    for (const v of USG.opens.values()) uEndView('open_view', v, reason, t);
    USG.opens.clear();
    uStrokeEnd();
    if (reason !== 'idle') uAwayEnd(reason, t);   // looking at another screen is not idleness of this one
  }
  // the pointer outside the page while the page stays visible and focused: a look at another screen (TradingView on
  // the second monitor); at least 800 ms, at most 5 minutes (then he is not at the screens at all)
  const AWAY_MAX = 300000;
  function uAway(t) {
    const here = uVisible() && document.hasFocus();
    if (USG.away) {
      if (USG.ptr.in) uAwayEnd('returned', t);
      else if (!here) uAwayEnd(uActive() || 'blur', t);
      else if (t - USG.away.t0 > AWAY_MAX) uAwayEnd('idle', USG.away.t0 + AWAY_MAX);
    } else if (USG.visit && here && !USG.ptr.in && USG.ptr.x >= 0 && !USG.awayDone) {
      USG.away = { t0: t, wall: new Date().toISOString(), ctx: uCtx() };
    }
    if (USG.ptr.in) USG.awayDone = false;
  }
  function uAwayEnd(reason, t) {
    const a = USG.away; if (!a) return;
    USG.away = null;
    if (reason === 'idle') USG.awayDone = true;   // one record until the pointer comes back
    const ms = Math.round(t - a.t0);
    if (ms >= HOVER_MS) uEmit('away', { feature: 'pointer.away', duration_ms: ms, end_reason: reason, started_at_utc: a.wall, context: a.ctx });
  }

  // ---------- availability: which functions were on screen and usable, once per visit and context ----------
  function uAvailability() {
    if (!USG.visit) return;
    const c = uCtx(), ck = [c.instrument, c.session, c.mode].join('|');
    const seen = (f) => { const k = f + '|' + ck; if (USG.avail.has(k)) return; USG.avail.add(k); uEmit('available', { feature: f, context: c }); };
    const vis = el => el && !el.hidden && el.offsetParent !== null && !el.disabled;
    for (const el of root.querySelectorAll('#inst button, #sess button, #mode button, #ev button, #step21 button, #nav button')) if (vis(el)) { const ctl = uControl(el); if (ctl) seen(ctl[0]); }
    for (const id of ['areab', 'antb', 'dayb', 'panel21toggle', 'lay', 'cfgb', 'cmp22', 'back', 'refresh21', 'deth']) { const el = dom(id); if (vis(el)) seen('top.' + id); }
    if (st.menu) for (const el of root.querySelectorAll('#menu input[data-l]')) if (vis(el)) seen('layers.' + el.dataset.l);
    // what the chart offers under the mouse right now (the interface's own hit kinds)
    if (V) {
      seen('chart.view');   // the chart's own gestures: a drag, the wheel, a double click, Alt+R
      // a window is pinned and an area selected by a click on the chart itself (no button): their availability is
      // what makes them pressable (review 23.11: «доступность не подтверждена» beside their use)
      if ((V.tpCaps || []).length) { seen('chart.tpwin'); seen('tp.window_pin'); }
      if ((V.zoneHit || []).length) seen('chart.zone');
      if ((V.projBars || []).length) seen('chart.pcell');
      if ((V.projBars || []).length || V.stripOn) seen('area.select');
      if (V.ctx && V.ctx.s && V.ctx.s.drH != null) seen('chart.lvl');
    }
    for (const el of root.querySelectorAll('#panel [data-l21]')) { if (!vis(el) || typeof P24 === 'undefined') continue; const L = P24.links[+el.dataset.l21]; if (L) seen('panel.' + L.k); }
  }

  // ---------- the visit: begins when the page is first visible and focused; a reload is a new visit ----------
  function uBegin() {
    if (USG.visit || !USG.on || !uVisible() || !document.hasFocus()) return;
    // the opening is named in the session the screen shows: wait for its data (at most 10 s), not the default context
    // before loading (review 23.11: «before» and RDR at every opening)
    if (!(V && V.ctx && V.ctx.s) && performance.now() < 10000) return;
    USG.visit = uuid(); USG.seq = 0;
    const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    uEmit('visit', { feature: 'page.open', via: uid(nav.type || 'navigate'), data: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, queued: USG.q.length, win: WIN ? WIN + '/' + WN : '1/1' } });
    uAvailability();
  }
  function uStart() {
    if (USG.started) return;
    USG.started = true;
    try { const q = JSON.parse(localStorage.getItem(UQ) || '[]'); if (Array.isArray(q)) USG.q = q.slice(-QMAX); } catch (e) { /* optional */ }
    const cap = { capture: true, passive: true };
    document.addEventListener('pointermove', e => {
      const inside = e.clientX >= 0 && e.clientY >= 0 && e.clientX < innerWidth && e.clientY < innerHeight;
      USG.ptr.in = inside; USG.ptr.x = e.clientX; USG.ptr.y = e.clientY; USG.ptr.el = e.target;
      if (e.target === cv) { const r = cv.getBoundingClientRect(); USG.ptr.cx = e.clientX - r.left; USG.ptr.cy = e.clientY - r.top; }
      if (inside) uInput(e);
    }, cap);
    document.addEventListener('pointerout', e => { if (!e.relatedTarget) { USG.ptr.in = false; } }, cap);
    document.documentElement.addEventListener('pointerleave', () => { USG.ptr.in = false; }, { passive: true });
    document.addEventListener('pointerdown', e => {
      uInput(e);
      if (e.button !== 0) return;
      // the state before the press (this capture listener runs before the page's own handlers)
      USG.base = uSnap(); USG.baseHover = st.hover;
      USG.gest = { t: e.target, x: e.clientX, y: e.clientY, view: uView() };
      // after the chart's own mousedown st.drag tells the zone of the gesture
      setTimeout(() => { if (USG.gest && st.drag) USG.gest.zone = st.drag.zone; }, 0);
    }, true);
    cv.addEventListener('contextmenu', e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if ((V && V.alHit || []).some(q => Math.abs(q.y - y) <= 6 && x <= V.plot.w)) uEmit('action', { feature: 'alert.del', via: 'right', data: uPoint(x, y) });
    }, true);
    window.addEventListener('pointerup', e => {
      const g = USG.gest; USG.gest = null;
      if (!g || e.button !== 0) return;
      const moved = Math.abs(e.clientX - g.x) + Math.abs(e.clientY - g.y) > 3;
      if (g.t === cv) {
        const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, region = uRegion(cv, g.x - r.left, g.y - r.top);
        if (g.zone && /^al/.test(g.zone)) { setTimeout(() => uEmit('action', { feature: 'alert.' + g.zone.slice(2).toLowerCase(), via: 'mouse', data: uPoint(x, y) }), 60); return; }
        if (moved && ['plot', 'paxis', 'taxis'].includes(g.zone)) { setTimeout(() => uGesture(null, 'drag', g.view, 'chart.view'), 60); return; }
        uAfter('mouse', null, region, x, y);
        return;
      }
      USG.lastXY = [Math.round(e.clientX / innerWidth * 100) / 100, Math.round(e.clientY / innerHeight * 100) / 100];
      if (!moved) uAfter('mouse', g.t, uRegion(g.t, -1, -1), -1, -1);
    }, true);
    document.addEventListener('keydown', e => {
      uInput(e);
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') { USG.base = uSnap(); USG.baseHover = null; uAfter('key', null, 'keyboard', -1, -1); return; }
      if (e.altKey && /^[rRкК]$/.test(e.key)) { const g = uView(); setTimeout(() => uGesture('view.reset', 'key', g, 'chart.view'), 60); }
    }, true);
    document.addEventListener('change', e => { uInput(e); if (e.target && e.target.closest && e.target.closest('#cfgp, #menu, #dayp, #apibar') && e.target.id !== 'usageOn') { USG.base = USG.base || uSnap(); uAfter('mouse', e.target, 'menu', -1, -1, 40); } }, true);
    document.addEventListener('wheel', e => {
      if (e.target !== cv) return;
      uInput(e);
      if (!USG.wheel) USG.wheel = { view: uView() };
      clearTimeout(USG.wheel.t);
      USG.wheel.t = setTimeout(() => { const w = USG.wheel; USG.wheel = null; uGesture(null, 'wheel', w.view, 'chart.view'); }, 300);
    }, { capture: true, passive: true });   // before the chart's own handler: the view before the first notch
    // the view before the chart's own double-click reset (fitSession): a document capture listener runs first (PR #30 review)
    document.addEventListener('dblclick', e => { if (e.target !== cv) return; const g = uView(); setTimeout(() => uGesture('view.reset', 'mouse', g, 'chart.view'), 60); }, { capture: true, passive: true });
    nav.addEventListener('click', () => { /* the nav buttons change the view: recorded as a gesture of the control */ const g = uView(); setTimeout(() => uGesture(null, 'button', g, 'chart.nav'), 60); }, true);
    document.addEventListener('visibilitychange', () => { if (!uVisible()) { uEndAll('hidden'); uFlush(true); } else uBegin(); });
    window.addEventListener('blur', () => { uEndAll('blur'); });
    window.addEventListener('focus', () => uBegin());
    window.addEventListener('pagehide', () => { uEndAll('pagehide'); uFlush(true); });
    setInterval(() => {
      const t = performance.now();
      if (!USG.on) return;
      if (!USG.visit) { uBegin(); return; }
      if (!USG.idle && t - USG.lastInput > IDLE_MS) { uEndAll('idle'); USG.idle = true; }
      // a view, an open detail and a stroke belong to one context: a switch of the instrument, session, mode or day
      // ends them, and they begin again under the new one (review 23.11: a window pinned on NQ was counted 35 s on NQ
      // across switches to ES and YM)
      const vk = [A.inst, st.session, uMode(), A.src === 'hist' ? A.date : ''].join('|');
      if (USG.viewKey && vk !== USG.viewKey) uEndAll('context');
      USG.viewKey = vk;
      uViews(t);
      uAway(t);
      uTrace(t);
      const ck = [A.inst, st.session, uMode(), st.mode].join('|');
      // and again every 5 s: the chart's objects (windows, zones, cells) appear only after the family has loaded, after
      // the switch itself (the check repeats nothing already noted for this context)
      if (ck !== USG.ctxKey || t - (USG.availT || 0) > 5000) { USG.ctxKey = ck; USG.availT = t; uAvailability(); }
    }, TICK);
    // the server unreachable: retry every 15 s, after 20 failures every 2 minutes; the queue waits in this browser
    let skip = 0;
    setInterval(() => { if (USG.on) { uSave(false); if (USG.q.length && (USG.fail < 20 || ++skip % 8 === 0)) uFlush(false); } }, 15000);
    setTimeout(() => { if (USG.q.length) uFlush(false); }, 4000);
    uBegin();
  }
  // the switch outside the chart (⚙ Настройки): stops the journal in this browser; the report opens beside the screen
  function usageSettings() {
    return '<details class="cgd" data-g="usage"><summary class="cg">Запись использования</summary>' +
      '<label class="cr"><span>Записывать, как я пользуюсь экраном</span><input type="checkbox" id="usageOn"' + (USG.on ? ' checked' : '') + '></label>' +
      '<div class="p21-note">Только действия на этом экране, без цен. Журнал: lab/.runtime/usage-23-5.sqlite3' + (USG.q.length ? ' · в очереди ' + USG.q.length : '') + '</div>' +
      '<a href="/23-5/usage/" target="_blank" rel="noopener">Отчёт использования ↗</a></details>';
  }
  function usageToggle(on) {
    if (!on && USG.on) { uEndAll('closed'); uEmit('tracker', { feature: 'tracker.off', via: 'mouse' }); uFlush(false); }
    USG.on = on;
    try { localStorage.setItem(UOFF, on ? '0' : '1'); } catch (e) { /* optional */ }
    if (on) { USG.visit = null; uBegin(); uEmit('tracker', { feature: 'tracker.on', via: 'mouse' }); }
  }
  window.__usage235 = { state: () => USG, flush: () => uFlush(false), snap: () => uSnap() };   // for tests/usage235_page checks
  setTimeout(uStart, 0);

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
    const html = '<div class="hd">Профиль дня · ' + esc(A.inst) + '</div>' +   // operator 07.12: «не обязательно писать … нажмите — показать на графике»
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
      const y = pxY(V.Y(l.p));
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
      const x = pxX(V.X(m));
      if (x > 0 && x < V.plot.w) {
        c.strokeStyle = rgba(base, 0.45); c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x, 18); c.lineTo(x, V.plot.h); c.stroke(); c.setLineDash([]);
        const t = (p.name.split(' · ')[0]) + (p.status === 'broken' ? ' · сломан ' : p.status === 'forming' ? ' · ожидается, ' : ' · сформировался ') + p.at;
        c.font = '11px ' + FONT; const w = c.measureText(t).width + 10, tx = Math.min(x + 4, V.plot.w - w - 4);
        c.fillStyle = 'rgba(8,9,12,.85)'; c.fillRect(tx, 5, w, 15); c.fillStyle = base; c.textBaseline = 'middle'; c.fillText(t, tx + 5, 13);
      }
    }
    c.restore();
  }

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

  // ---------- session highs / lows of TradingView's script «90» (operator 09.12) ----------
  // «в 90-м скрипте есть линии синие … лондонской сессии, нью-йоркской … всегда нью-йоркское время … когда они валидны,
  // и потом, когда их инвалидируют, они красными рисуются … перенести … единственный нюанс … красная становится
  // сплошной. Я же хочу, чтобы 23.5 эта линия оставалась пунктирной». The server counts them with the rules of script
  // 90 (lab/sess90.py, GET /api/day → sess90): LONDON 00–08, NY AM 08–13, NY PM 13–19, ASIA 19–24 New York time, the
  // last 25 completed sessions, a level taken by the first later candle that reaches it. Drawn as script 90 draws them:
  // an untouched level in its blue (#2962FF at 75 %), 3 px, from the session's first candle to the right edge; a taken
  // one in its crimson (#C2185B), 1 px, from the first candle to the candle that took it, here dashed over its whole
  // length (docs/COLORS-FON.md §6.3); the session's name in grey at the end of the high (the session's end, or the
  // candle that took the high). Under the candles, as script 90 (behind_chart). Live only; the layer «Сессии 90».
  // operator 09.12 (afternoon, NQ, two thick blue lines at the bottom): «чтобы он их подписал … что это за линии … previous
  // day high не нужно делать синим … синие цвета на графике это только либо 50-70 уровней, либо вот эти вот сессии …
  // не таким жирным, чуть-чуть послабее». Every line is named where it ends («LONDON low», «NY AM high»): an untouched one
  // above its line near the right edge (clear of the tags at the axis), a taken one after the candle that took it; the
  // untouched blue is 2 px at 55 % (was 3 px at 75 %); a level equal to PDH … PML (yesterday's NY AM high is often the PDH)
  // is not drawn, so that level keeps its own colour and tag.
  const S90_UP = '#2962FF', S90_TAKEN = '#C2185B', S90_NAME = '#898989';
  function sess90Lines(ctx) {
    if (A.src !== 'live' || !A.day || !Array.isArray(A.day.sess90)) return [];
    const by = ctx.live ? NOW + 5 : ctx.obs;   // a replay minute: only what had happened by then
    const R = A.day.refs || {}, tk = (A.day.tick || 0.25) / 2;
    const refs = ['PDH', 'PDL', 'PWH', 'PWL', 'PMH', 'PML'].map(k => R[k]).filter(v => v != null);
    const out = [];
    // operator 09.12 (later): «шрифт меньше … просто High, либо London High, когда это сегодняшний. Вчерашний всегда
    // добавляется previous. А если еще дальше, то уже непосредственно дата, с которого линия тянется»: the trading day of a
    // session runs 18:00–18:00 New York (Asia 19–24 belongs to the next day); today's — «London High», the previous trading
    // day's — «Previous London High», older — «London High 05.12», the calendar date its line starts on
    // (lab/sess90.py gives each line its trading day td and start date d0)
    const today = String(A.day.date || ''), prevDay = A.day.sess90.map(L => L.td).filter(d => d && d < today).sort().pop();
    const title = n => n === 'NY AM' || n === 'NY PM' ? n : n.charAt(0) + n.slice(1).toLowerCase();
    for (const L of A.day.sess90) {
      if (L.end > by) continue;                  // the session had not ended yet
      for (const [p, t, hi] of [[L.hi, L.hiT, true], [L.lo, L.loT, false]]) {
        if (refs.some(r => Math.abs(r - p) < tk)) continue;
        const hit = t != null && t < by ? t : null;
        const base = title(L.name) + (hi ? ' High' : ' Low');
        const name = !L.td || L.td >= today ? base : L.td === prevDay ? 'Previous ' + base : base + ' ' + L.d0;
        out.push({ name, p, x0: L.start, hit, hi, end: L.end });
      }
    }
    return out;
  }
  // the names of the untouched lines for drawTags: at the right edge, on the line's level, in the blue of the line
  function sess90Tags(ctx) {
    if (!st.L.s90) return [];
    return sess90Lines(ctx).filter(z => z.hit == null).map(z => ({ y: V.Y(z.p), text: z.name, col: '#6F93FF', pr: 2, font: '500 9.5px ' + FONT }));
  }
  function drawSess90(c, ctx) {
    if (!st.L.s90) return;
    const nm = [];
    for (const z of sess90Lines(ctx)) {
      const y = pxY(V.Y(z.p)), xa = Math.max(0, V.X(z.x0));
      if (y < 0 || y > V.plot.h || xa >= V.plot.w) continue;
      const xb = z.hit == null ? V.plot.w : Math.min(V.plot.w, V.X(z.hit));
      if (xb > xa) {
        c.save();
        if (z.hit == null) { c.strokeStyle = rgba(S90_UP, LA(0.55)); c.lineWidth = LW(2); c.setLineDash([]); }
        else { c.strokeStyle = rgba(S90_TAKEN, LA(0.95)); c.lineWidth = LW(1); c.setLineDash([6, 4]); }
        c.beginPath(); c.moveTo(xa, y); c.lineTo(xb, y); c.stroke(); c.restore();
        // operator 09.12 (later): «не сверху или не снизу, а именно справа, так как и подписывают RDR … синим»: an untouched
        // line is named at the right edge on its own level among the other names (drawTags, sess90Tags); a taken one here
        if (z.hit != null) nm.push({ x: xb + 4, y, text: z.name, al: 'left', col: rgba(S90_NAME, LA(0.78)) });
      }
    }
    c.save(); c.font = '500 9.5px ' + FONT; c.textBaseline = 'middle';
    for (const q of nm) if (q.x > 0 && q.x < V.plot.w) { c.textAlign = q.al; c.fillStyle = q.col; c.fillText(q.text, q.x, q.y); }
    c.restore();
  }

  // ---------- the strong RIZ of TradingView: yellow and white (operator 18.12.2026, the white ones 23.12) ----------
  // «когда на TradingView есть валидные жёлтые боксы с жёлтыми цифрами … 3х или 4х, либо больше … самые важные валидные
  // ризы … чтобы они … тянулись в бесконечность … показывались цифры, и также на 23.5 … только жёлтые … неважно, это
  // 8 минут, 26 минут, 46 минут, чтобы оно в точности дублировалось на 23.5 и постоянно там в активном дне висело»;
  // 19.12: «он их должен в точности так рисовать, как в TradingView отрисовываются»; 23.12: «которые белые буквы и желтые
  // буквы, чтобы они фактически дублировались на 23,5 экран».
  // 23.5 computes nothing here: the server reads, only reads, what the RIZ scripts have drawn on his TradingView and keeps
  // the strong boxes, yellow (×4 and more) and white (×3) (lab/tv_riz.mjs → lab/riz235.py, GET /api/riz). Each is drawn by the rules of TradingView's own box
  // renderer (read in its script on 23.12; compared with that renderer on made-up yellow zones, and with the picture of his
  // chart on the blue RIZ that stood there: fill and digits within a pixel; no yellow one was on his charts that day):
  // - the frame: its colour, width and style; centred on the zone's top and bottom; its left side in the middle of the
  //   zone's first candle; no left side when the zone began before the candles his chart holds; never a right side: it
  //   runs to the edge («в бесконечность»); the fill reaches the outer edge of the frame;
  // - the digits: his font, size, weight and colour; on the middle of the zone, to the right of the last candle, as many
  //   candles after it as there.
  // One pixel of TradingView is z.dpr screen pixels (Windows scale × the zoom of its window), so a line and a digit are as
  // big on the glass as in TradingView; all is snapped to whole screen pixels as the candles are (PX). Frame and digits lie
  // under the candles, as RIZ (behind_chart); the digits after the family's haze, so it does not cover them.
  // Today only: not in a replayed slice (a RIZ valid now says nothing of that hour) nor on a day of the history. A zone gone
  // from TradingView (broken, grey) is gone here at the next read (every 10 s). The layer «RIZ жёлтые и белые» in ⚙ → Слои, on by
  // default; hidden by the eye of «Кластеры DR».
  const RIZ = { key: '', at: 0, zones: [], names: [] }, RIZ_FONT = "'Trebuchet MS', Roboto, Ubuntu, sans-serif";
  function rizZones(ctx) {
    const day = ctx.D && (ctx.D.iso || ctx.D.d);
    if (!st.L.riz || A.src !== 'live' || !ctx.live || !day || !/^\d{4}-\d\d-\d\d$/.test(day)) return [];
    // the previous trading day stands right before today, also after a weekend: the server counts a start on it from its date
    const prev = (A.day && A.day.prev && A.day.prev.date) || '', key = A.inst + '|' + day + '|' + prev;
    if (key !== RIZ.key || Date.now() - RIZ.at > 10000) {
      if (key !== RIZ.key) RIZ.zones = [];
      RIZ.key = key; RIZ.at = Date.now();
      fetch('/api/riz?instrument=' + A.inst + '&day=' + day + (prev && '&prev=' + prev)).then(r => r.json())
        .then(x => { if (RIZ.key !== key) return; const was = JSON.stringify(RIZ.zones); RIZ.zones = x.zones || []; if (JSON.stringify(RIZ.zones) !== was) render(); }).catch(() => {});
    }
    return RIZ.zones;
  }
  function drawRiz(c, ctx) {
    const rx = PX.x, ry = PX.y, W = Math.round(V.plot.w * rx), H = Math.round(V.plot.h * ry);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (const z of rizZones(ctx)) {
      const lw = Math.max(1, z.dpr < 1 ? Math.round(z.lw * z.dpr) : Math.floor(z.lw * z.dpr)), half = Math.floor(lw / 2), mid = (lw % 2) / 2;
      const top = Math.round(V.Y(z.hi) * ry), h = Math.round(V.Y(z.lo) * ry) - top;
      const x0 = Number.isFinite(z.m1) ? Math.round(V.X(Math.floor(z.m1 / 5) * 5 + 2.5) * rx) : -Infinity, x = Math.max(x0, -lw), w = W + lw - x;
      if (top + h + lw < 0 || top - lw > H || x >= W) continue;
      if (z.fill) { c.fillStyle = z.fill; c.fillRect(x - half, top - half, w + lw, h + lw); }
      if (!z.line) continue;
      c.strokeStyle = z.line; c.lineWidth = lw; c.setLineDash((z.ls === 'dsh' ? [5, 6] : z.ls === 'dot' ? [1, 2] : []).map(v => v * lw));
      c.strokeRect(x + mid, top + mid, w, h);        // the right side (and the left one of an older zone) lies outside the plot
    }
    c.restore();
  }
  // the digits. TradingView's place is k candles after the last one. The candles of 23.5 can be much narrower, so what
  // stands apart there could fall together here; three things keep it readable, the order from left to right stays as there:
  // digits RIZ writes after the last candle never lie on it, digits of one height never lie on each other, and at the right
  // edge they stand before the name of a line of that height (RIZ.names, laid out by drawTags in the frame before)
  function drawRizDigits(c, ctx) {
    const last = ctx.D.bars.length ? ctx.D.bars[ctx.D.bars.length - 1].t + 2.5 : NaN;
    const rx = PX.x, ry = PX.y, W = V.plot.w * rx, H = V.plot.h * ry, xl = Number.isFinite(last) ? V.X(last) * rx : W;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.textAlign = 'right'; c.textBaseline = 'middle';
    const L = rizZones(ctx).flatMap(z => z.caps.map(q => Object.assign({ y: V.Y((z.hi + z.lo) / 2) * ry, h: q.px * z.dpr, off: (1 + q.px / 3) * z.dpr }, q)))
      .filter(q => q.y >= 0 && q.y <= H).sort((a, b) => a.k - b.k);
    const near = (a, b) => Math.abs(a.y - b.y) < (a.h + b.h) * 0.4;
    L.forEach((q, i) => {
      q.font = (q.bold ? '700 ' : '400 ') + q.h + 'px ' + RIZ_FONT; c.font = q.font;
      q.w = c.measureText(q.t).width; q.gap = q.h / 4;
      q.x = xl + V.bs * rx * q.k - q.off;
      if (q.k > 0) q.x = Math.max(q.x, xl + V.bs * rx / 2 + q.w);
      for (const p of L.slice(0, i)) if (near(p, q)) q.x = Math.max(q.x, p.x + q.gap + q.w);
    });
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i];
      q.x = Math.min(q.x, W - 2);
      for (const n of RIZ.names) if (Math.abs(n.y * ry - q.y) < n.h * ry / 2 + q.h * 0.35) q.x = Math.min(q.x, n.x * rx - q.gap);
      for (const p of L.slice(i + 1)) if (near(p, q)) q.x = Math.min(q.x, p.x - p.w - q.gap);
      c.font = q.font; c.fillStyle = q.col; c.fillText(q.t, Math.max(q.x, q.w), q.y + 0.05 * q.h);
    }
    c.restore();
  }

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
  // ---------- the right panel: design 22's place and manner (percentages only, every line a link to the chart) ----------
  // What it holds (spec §10.3): the family and its slice; the chosen event and its unknown mass; the DR outcome of the
  // family (one 100 %); the selected area; the pinned level; the pinned history session. In «Путь семьи»: the family's
  // closes on one M5. No list of «best» places, no targets, no session counts.
  function link(h, html, cls, p, title) {
    const i = P24.links.push(h) - 1;
    return '<div class="p21-link' + (cls ? ' ' + cls : '') + '" data-l21="' + i + '"' + (p ? ' data-pp="' + p.id + '"' : '') + (title ? ' title="' + esc(title) + '"' : '') + '>' + html + '</div>';
  }
  const prow = (text, val) => '<span class="t">' + text + '</span><b>' + val + '</b>';
  const plainTitle = p => (p.phrase + ' · ' + p.horizon + (p.unknown_count ? lbl('FF:PASSPORT-VIEW', 'title_unknown', { pct: pct(100 * p.unknown_count / p.N) }) : '')).replace(/<[^>]+>/g, '');
  // DR-LAB-SC-1.1: a violation of the contract of this scene stands at the top of the panel (all of them in its title);
  // one found on another day, family or cut does not (DR-LAB-SWPC-1.1 M16)
  const scNotice = ctx => { const v = kNow(ctx); return !v.length ? '' : '<div class="p24-sc" title="' + esc(v.join('\n')) + '">Контракт SC-1.1: ' + esc(v[v.length - 1]) + (v.length > 1 ? ' · ещё ' + (v.length - 1) : '') + '</div>'; };
  function statusMsg(ctx) {
    const s = ctx.s, x = A.day;
    if (!x || x.status !== 'ok') return (x && x.message) || (A.src === 'hist' ? 'Загружаю день истории…' : 'Загружаю свечи…');
    if (s.status === 'before') return 'Сессия ещё не началась';
    if (s.status === 'forming') return 'Коробка формируется: семьи ещё нет';
    if (s.status === 'waiting') return 'Подтверждения нет: семьи ещё нет';
    if (s.status === 'noconf') return 'Сессия закончилась без подтверждения';
    const r = A.fams.get(famKey(ctx.D, s, wantView(s)));
    if (!r) return 'Собираю семью…';
    if (r.status === 'ok' && r._refused) return 'Числа не публикуются: ' + r._refused;
    if (r.status === 'ok' && !r.N) return 'В семье нет сессий: процентов нет';
    if (/^contract_/.test(r.status || '')) return r.message || 'нарушение контракта SC-1.1: числа не публикуются';
    if (r.status === 'ok' && tpOn() && wantView(s) === 'conf') return tpStatus(ctx);      // TP-1.1: T or the window still coming
    return 'Семья не собрана' + (r.message ? ': ' + r.message : '');
  }
  // after today's DR break: the break family, or the original confirmation snapshot kept as it was (spec §9.3)
  const viewSwitch = s => '<div class="p24-seg"><button data-view="auto" class="' + (wantView(s) === 'brk' ? 'on' : '') + '">Семья слома · ' + clk(s.failed) + '</button><button data-view="conf" class="' + (wantView(s) === 'brk' ? '' : 'on') + '">Исходная · ' + clk(s.conf) + '</button></div>';
  function panelHtml(ctx) {
    const s = ctx.s, F = ctx.F;
    P24.links = [];
    if(continuationMode()){panel.innerHTML=scNotice(ctx)+continuationPanel(ctx);return;}
    if (!F || !F.N) {
      // no family at this moment: one click opens a history day on which this session had one (spec: the live moment
      // must never block the review)
      const noFam = !F && ['before', 'forming', 'waiting', 'noconf'].includes(s.status) && A.day && A.day.status === 'ok';
      panel.innerHTML = scNotice(ctx) + '<div class="p21-empty">' + esc(F && !F.N ? 'В семье нет сессий: процентов нет' : statusMsg(ctx)) + '</div>' +
        (F && !F.N ? '<div class="p21-note">' + esc(F.cond) + '</div>' : '') + (s.failed && s.conf ? viewSwitch(s) : '') +
        (noFam ? '<button class="p24-btn" data-hist="1">' + (A.src === 'live' ? 'Открыть ' + st.session + ' на истории' : 'Ближайший день с подтверждением ' + st.session) + '</button>' : '') + hhPanel() + ntPanel();   // operator 03.12: the notifications also while a box forms
      return;
    }
    const out = [], sl = sliceOf(ctx), F0 = F._tp ? F._tp.A : F, step = 100 / F0.N, src = F0.r.source || {};   // TP-1.1: the head and the DR outcome of the whole family
    const ttl = lbl('FF:SHARE-STEP', 'head_title', { event: lbl('FF:PASSPORT-VIEW', 'at_act_dr', null, VW(F0)), t: clk(F0.act0), step: pct(step), history: src.history || '2006–2025',
      cutoff: F0.r.key.cutoff, snapshot: F0.r.snapshot_id, family: F0.r.family_id, semantics: F0.r.semantics });
    // operator 03.12 (later): «семья, ODR, четверг, шорт, подтверждение … это я и так вижу … к 8:30 так же глубоко … тоже не
    // надо … оставь только зелёную полоску, день недели, все дни … поменьше, чтобы выиграть место для уведомлений»
    if (s.failed) out.push(viewSwitch(s));
    // operator 03.12: «Сводка» keeps the DR outcome (its share of the family, «день недели / все дни»), the «так же
    // глубоко … устоял» line and the turn of the family after a break; the descriptive rows below it (pullback time, W1,
    // R1, places, continuation, phase, «Сейчас», the other windows) are gone — «я их никогда не читаю». In their place the
    // notifications of the day (notify235.js). The functions stay in the code; nothing on the chart depends on them.
    if (F0.out) out.push('<div class="p24-mini" title="' + esc(ttl + ' · ' + F0.cond) + '">' + outcomeHtml(F0).replace(/<span>[^<]*<\/span><\/div><div class="p24-bar/, scopeSwitch() + '</div><div class="p24-bar').replace('p24-out big', 'p24-out') + '</div>');
    if (antOn() && (F._tp || F.brk)) out.push(antPanel(F, ctx));        // «Слой от Anthropic» (ant235.js): only while it is on
    out.push(hhPanel());                                            // operator 07.12: the 1HH table (hh1235.js)
    out.push(ntPanel());
    if (st.mode === 'path') out.push(columnHtml(F, ctx));
    if (st.area && st.mode === 'bounds') out.push(pullbackMode() ? pbAreaHtml(ctx) : areaHtml(F, ctx));
    const h = st.pin;
    if (h && h.k === 'lvl' && h.l) out.push(levelHtml(F, ctx, h.l));
    if (h && h.k === 'pt' && F.M[h.i]) out.push(memberHtml(F, F.M[h.i]));
    panel.innerHTML = scNotice(ctx) + out.join('');
    // a new selection (area, level, history session) stands at the end of the panel, under the inspector's edge: scroll
    // the panel to it once, when it appears (the layout stays; the panel keeps its own scroll otherwise)
    const sk = (st.area ? [st.area.k0, st.area.k1, st.area.b0, st.area.b1, st.area.ev].join(',') : '') + '|' + pinKey(st.pin);
    if (sk !== P24.selKey) { P24.selKey = sk; const el = panel.querySelector('.p24-sel'); if (el) panel.scrollTop = Math.min(panel.scrollHeight - panel.clientHeight, el.offsetTop - 8); }
    panelMarks();
  }
  // «Профиль дня» moved to its own box under the family's snapshot (prof235.js, operator 25.11)
  // the zone map of the chosen event (zone-map-3): the family scope (weekday by default, all weekdays only by an explicit
  // click), every zone in the order of time with its share of the family and today's status, then the residual. No
  // counts of sessions; a share is never a chance for today.
  const scopeSwitch = () => '<span class="p24-seg sm"><button data-scope="weekday" class="' + (st.scope === 'weekday' ? 'on' : '') + '">день недели</button><button data-scope="all" class="' + (st.scope === 'all' ? 'on' : '') + '">все дни</button></span>';
  function zonesHtml(F, ctx) {
    const sl = sliceOf(ctx), rows = [];
    for (const ev of ['R', 'X']) {
      const Zm = zonesOf(F, ev);
      if (!Zm) continue;
      const S = zoneStatus(F, ctx, ev);
      Zm.zones.forEach((z, i) => rows.push({ ev, z, i, s: S[i] }));
    }
    if (!rows.length && !zonesOf(F, 'R') && !zonesOf(F, 'X')) return '';
    rows.sort((a, b) => a.z.time_start - b.z.time_start || b.z.p_snapshot - a.z.p_snapshot);
    // TP-1.1: the places of the window's pullbacks, each its share of the window (core §4.5)
    const tw = F._tp && F._tp.w && F._tp.clock.windows[F._tp.w];
    const out = [F._tp ? '<div class="p21-h second"><span title="Место отката = окно × полоса цены среди сессий окна; место вершины = полоса цены среди вершин тех же сессий (шаг 0,2 SD, без последних 15 минут); доля — от сессий окна">Места отката и вершины · ' + (tw ? TP_NAME[F._tp.w] + ' ' + clk(F.f + 15 * tw[0]) + '–' + clk(F.f + 15 * tw[1]) : 'окна нет') + '</span>' + scopeSwitch() + '</div>' : '<div class="p21-h second">Зоны по времени' + scopeSwitch() + '</div>'];
    if (!rows.length) out.push('<div class="p21-note">' + lbl('EST:B-ZONE-R', 'none') + '</div>');
    let sep = false;
    for (const r of rows) {
      if (!sep && r.z.time_end > sl) { sep = true; out.push('<div class="p24-now"><span></span>' + (sl >= F.end ? 'блок закончен' : 'сейчас ' + clk(sl)) + '<span></span></div>'); }
      // Historical mass controls its typography; today's status is encoded separately by zst-* opacity/style.
      const p = zonePass(F, r.ev, r.z), v = visitState(F, ctx, null, null, r.z), paint = zonePaint(F, ctx, r.ev, r.z, r.s), big = p.pct >= 15 ? ' big' : '';
      out.push(link({ k: 'zone', ev: r.ev, i: r.i }, '<span class="t"><span><span class="zt">' + clk(r.z.time_start) + '–' + clk(r.z.time_end) + '</span> <i class="zn" style="color:' + cfg[r.ev] + '">' + r.z.label + '</i></span>' +
        '<span class="p21-sub">' + lbl('EST:B-ZONE-' + r.ev, 'sub', { band: band(r.z.price_low, r.z.price_high), status: zstOf(F, ctx, r.z, r.s) }) + '</span></span><b class="zp' + big + '" style="color:' + paint.text + ';opacity:1">' + ppTxt(p) + '</b>', 'mc zst-' + r.s + (visitSettled(v) ? ' p24-settled' : ''), p, plainTitle(p)));
    }
    if (!sep) out.push('<div class="p24-now"><span></span>' + (sl >= F.end ? 'блок закончен' : 'сейчас ' + clk(sl)) + '<span></span></div>');
    // the rest of each event's 100 %: outside the zones, and not determined (never drawn at any price)
    for (const ev of ['X', 'R']) {
      const Zm = zonesOf(F, ev), D = F.ev[ev];
      const tag = '<i style="color:' + cfg[ev] + '">' + ev + '</i>';
      if (Zm) { const r = resPass(F, ev); out.push(link({ k: 'evrow', ev }, prow(lbl('EST:B-ZONE-RESIDUAL-' + ev, 'row', { ev: tag }), ppTxt(r)), 'dim', r, plainTitle(r))); }
      if (D.unknown + D.none) { const u = undPass(F, ev, 'BOTH'); out.push(link({ k: 'evrow', ev }, prow(lbl('EST:B-RX-UNDETERMINED-' + ev, 'row', { ev: tag }), ppTxt(u)), 'dim', u, plainTitle(u))); }
    }
    return out.join('');
  }
  // today's own path after the activation (facts, not shares): the deepest and the farthest closed-M5 point so far
  function todayFacts(F, ctx) {
    const rows = todayRows(F, ctx);
    if (!rows.length) return '';
    let lo = rows[0], hi = rows[0];
    for (const q of rows) { if (q.lo < lo.lo) lo = q; if (q.hi > hi.hi) hi = q; }
    return lbl('FF:TODAY-PREFIX', 'line', { r: sd(lo.lo / F.w0t), rt: clk(lo.T - 5), x: sd(hi.hi / F.w0t), xt: clk(hi.T - 5) }, VW(F));
  }
  // DR-LAB-NOW-1.0 §21: the quiet block «Сейчас» — after the path lived today, how much movement usually remained ahead
  // for comparable states of this family (the time baseline unless a path matcher passed the walk-forward gates). Its
  // support is always shown; it never rewrites the base map; it is not a trade.
  const NOWST = { VALIDATED: 'путь проверен на истории', TIME_BASELINE: 'путь не добавил к базе по времени', NOT_VALIDATED: 'проверка на истории не прогнана',
    NOT_TESTABLE: 'семьи слома малы для проверки пути', UNSTABLE: 'путь неустойчив к порогу', CELL_FALLBACK: 'в этой связке путь хуже базы',
    NOT_VALIDATED_SCOPE: 'путь проверен только для дня недели', STALE: 'паспорт проверки устарел' };
  function nowHtml(F, ctx) {
    const n = nowOf(ctx), head = right => '<div class="p21-h second"><span title="DR-LAB-NOW-1.0: доли считаются заново на каждой закрытой M5 по уже прожитому сегодня пути; базовая карта и её проценты не меняются">Сейчас</span><span>' + right + '</span></div>';
    if (!n) return '<div class="p24-nowblk">' + head('считаю…') + '</div>';
    if (n.status !== 'OK' && n.status !== 'FROZEN_AT_BREAK') return '<div class="p24-nowblk">' + head('') + '<div class="p21-note">' + esc(n.note || n.message || 'нет данных') + '</div></div>';
    const what = F.brk ? 'после слома' : 'после подтверждения', out = [];
    const modes = ['R', 'X'].map(ev => n[ev] && n[ev].mode), path = modes.includes('PATH_CONDITIONED');
    out.push(head('<span title="' + (path ? 'похожий уже прожитый путь' : 'только время ' + what + ': все сессии семьи к этому же часу') + '">' + (path ? 'похожий путь' : 'по времени') + '</span>' + (n.status === 'FROZEN_AT_BREAK' ? ' · на ' : ' · ') + n.cut.cut_clock_et));
    if (n.status === 'FROZEN_AT_BREAK') out.push('<div class="p21-note">исходная семья: заморожено на последней M5 до слома DR</div>');
    for (const ev of ['R', 'X']) {
      const E = n[ev];
      if (E && !E.continuation && E.note) { out.push('<div class="p21-note"><i style="color:' + cfg[ev] + '">' + ev + '</i> ' + esc(E.note) + '</div>'); continue; }
      if (!E || !E.continuation) continue;
      // DR-LAB-SC-1.1 K33: a C1 share of the history, in historical grammar (CF:N-NEW, CF:N-IF-NEW, CF:N-TIME), shown only
      // with its bundle published by the server on this cut
      const C = E.continuation, p = C.p_new_extreme, b = C.p_new_bounds || [], sp = C.support, NE = 'EST:N-NEW-' + ev, bN = nowBundle(n, NE, 'MAIN', C);
      const val = !bN ? '—' : C.support.N_match_unknown ? pct(100 * b[0]) + '–' + pct(100 * b[1]) : p == null ? '—' : pct(100 * p);
      const name = F.rbx && ev === 'R' ? lbl('FF:R-BEFORE-X', 'now_row', null, VW(F)) : lbl(NE, 'row', { ev: '<i style="color:' + cfg[ev] + '">' + ev + '</i>' }, VW(F));
      const sgn = ev === 'R' ? -1 : 1, u0 = ev === 'R' ? E.state.r_seen : E.state.x_seen, q = C.delta_if_new || {}, tm = C.time_to_new || {};
      const lv = v => num(Math.round(F.u2p(u0 + sgn * v)), 0);   // whole points: a level to watch, not a quote
      const bI = bN && q.q50 != null && p ? nowBundle(n, 'EST:N-IF-NEW-' + ev, 'MAIN') : null, bT = bI && tm.q50_min != null ? nowBundle(n, 'EST:N-TIME-' + ev, 'MAIN') : null;
      const sub = bI ? lbl(F.rbx && ev === 'R' ? 'FF:R-BEFORE-X' : 'EST:N-IF-NEW-' + ev, F.rbx && ev === 'R' ? 'now_sub' : 'sub', { p50: lv(q.q50), p25: lv(q.q25), p75: lv(q.q75) }) + (bT ? lbl('EST:N-TIME-' + ev, 'sub', { min: Math.round(tm.q50_min) }) : '') : '';
      const support = E.mode === 'PATH_CONDITIONED' ? lbl(NE, 'support_path', { m: sp.N_match_total, n: sp.N_eligible, matcher: E.matcher }) : lbl(NE, 'support_b0', { n: sp.N_eligible, N: n.base.N_base });
      // the trial «nowmarks» (operator 2026-10-08): the pullback line as only its number, the words in its title (integration.js)
      if (ev === 'R' && TRIAL.nowmarks && st.mode === 'bounds') { out.push(nowMarkRow(F, n, E, { val, bN, bI, bT, q, tm, sp, u0, sgn, lv })); continue; }
      out.push(link({ k: 'now', ev }, '<span class="t"><span>' + name + '</span>' + (sub ? '<span class="p21-sub">' + sub + '</span>' : '') +
        '<span class="p21-sub">' + support + (E.note ? ' · ' + esc(E.note) : '') + '</span></span><b>' + val + '</b>', 'mc', null, lbl(NE, 'title', { cut: n.cut.cut_clock_et })));
    }
    const v = (n.R && n.R.validation) || {};
    out.push('<div class="if" title="правила ' + esc(n.rules_id || '') + (v.tested_through ? ' · проверено на истории до ' + v.tested_through : '') + '">' + esc(NOWST[v.status] || v.status || '') + ' · не сделка</div>');
    // the spec (§9.3, §21.2) requires the support next to every NOW number: the only place of the panel with session counts
    return '<div class="p24-nowblk">' + out.join('') + '</div>';
  }
  // the DR outcome of the family (spec §5.2): four categories that add up to 100 % of N; one compact bar
  function outcomeHtml(F) {
    const D = 'EST:B-DR', cats = [['held', '#6FB59A'], ['broken', '#E5877F'], ['unknown', '#8C95A3'], ['none', '#5F6877']], P = {};
    for (const [k] of cats) P[k] = drPass(F, k);
    // a withheld category (its passport «—», DR-LAB-SWPC-1.1 M14) leaves its part of the bar empty
    const bar = '<div class="p24-bar">' + cats.filter(([k]) => F.out[k]).map(([k, col]) => '<i style="width:' + (100 * F.out[k] / F.N).toFixed(2) + '%;background:' + (P[k].pct == null ? 'transparent' : col) + '"></i>').join('') + '</div>';
    const rows = cats.filter(([k]) => F.out[k] || k === 'held' || k === 'broken').map(([k, col]) => link({ k: 'out', cat: k }, '<span class="t"><i style="color:' + col + '">■</i> ' + lbl(D, k) + '</span><b>' + ppTxt(P[k]) + '</b>', 'in', P[k], plainTitle(P[k]))).join('');
    return '<div class="p21-h second">' + lbl(D, 'head', { end: clk(F.end) }) + '<span>' + lbl(D, 'head_r') + '</span></div>' + bar + '<div class="p24-out big">' + rows + '</div>';
  }
  function areaHtml(F, ctx) {
    const I = areaInfo(F, ctx), out = ['<div class="p21-h second p24-sel">Выбранная область <span><button class="p24-x" data-clear="area" title="Снять выбор (Esc)">✕</button></span></div>'];
    out.push('<div class="p21-note"><b style="color:#D1D4DC;font-weight:600">' + esc(I.name) + '</b>' + (I.prices ? ' · ' + px(I.prices[0]) + ' – ' + px(I.prices[1]) + ' · ' + esc(where(ctx.s, (I.prices[0] + I.prices[1]) / 2)) : '') + '</div>');
    const tag = '<i style="color:' + cfg[I.ev] + '">' + I.ev + '</i>';
    if (I.band) out.push(link({ k: 'area', part: 'band' }, prow(lbl(I.band.estimand, 'area_row', { ev: tag }), ppTxt(I.band)), '', I.band, plainTitle(I.band)));
    if (I.win) out.push(link({ k: 'area', part: 'window' }, prow(lbl(I.win.estimand, 'area_row', { ev: tag }), ppTxt(I.win)), '', I.win, plainTitle(I.win)));
    if (I.vfull) {
      out.push(link({ k: 'area', part: 'visit' }, prow(lbl('EST:B-VISIT-FULL', 'row'), ppTxt(I.vfull, true)), 'dim', I.vfull, plainTitle(I.vfull)));
      out.push(link({ k: 'area', part: 'visit' }, prow(ctx && sliceOf(ctx) >= F.end ? lbl('EST:B-VISIT-REST', 'row_none') : lbl('EST:B-VISIT-REST', 'row', { t: clk(sliceOf(ctx)) }), ppTxt(I.vrest, true)), 'dim', I.vrest, plainTitle(I.vrest)));
    }
    if (I.today) out.push('<div class="p21-note">' + esc(I.today) + '</div>');
    return out.join('');
  }
  function levelHtml(F, ctx, l) {
    const q = levelQuery(F, ctx, l.p, l.type === 'std' ? l.name : l.full), sl = sliceOf(ctx);
    return '<div class="p21-h second p24-sel">Уровень <span>' + esc(l.type === 'std' ? l.name : l.full) + ' · ' + px(l.p) + ' <button class="p24-x" data-clear="pin" title="Снять (Esc)">✕</button></span></div>' +
      link({ k: 'lvl', id: l.id, l }, prow(lbl('EST:B-LEVEL-FULL', 'row', { dir: dirName(F, q.up) }), ppTxt(q.full, true)), '', q.full, plainTitle(q.full)) +
      link({ k: 'lvl', id: l.id, l }, prow(sl >= F.end ? lbl('EST:B-LEVEL-REST', 'row_none', { dir: dirName(F, q.up) }) : lbl('EST:B-LEVEL-REST', 'row', { dir: dirName(F, q.up), t: clk(sl) }), ppTxt(q.rest, true)), '', q.rest, plainTitle(q.rest)) +
      '<div class="p21-note">' + esc(q.today) + '</div>';
  }
  function memberHtml(F, m) {
    const M_ = 'FF:MEMBER', ev = e => m[e].s === 'known' ? sd(m[e].v / m.w) + ' SD · ' + px(F.u2p(m[e].v / m.w)) + ' · ' + clk(m[e].t) : lbl(M_, 'unknown');
    return '<div class="p21-h second p24-sel">' + lbl(M_, 'panel_head') + ' <span>' + esc(memberLine(F, m)) + ' <button class="p24-x" data-clear="pin" title="Снять (Esc)">✕</button></span></div>' +
      '<div class="p24-mem"><div><i style="color:' + cfg.R + '">R</i> ' + F.names.R.toLowerCase() + ': ' + ev('R') + '</div><div><i style="color:' + cfg.X + '">X</i> ' + F.names.X.toLowerCase() + ': ' + ev('X') + '</div>' +
      '<div class="p21-sub">' + esc(orderText(F, m)) + '</div>' +
      (F.brk ? '' : '<div class="p21-sub">' + (m.outcome === 'broken' ? lbl(M_, 'panel_dr_broken', { t: m.brkKnown ? clk(m.brk) : '' }) : m.outcome === 'held' ? lbl(M_, 'dr_held', { end: clk(F.end) }) : lbl(M_, 'dr_unknown')) + '</div>') +
      '<div class="p21-sub">' + lbl(M_, 'panel_act', { act: lbl('FF:PASSPORT-VIEW', 'act', null, VW(F)), t: clk(m.act) }) + '</div></div>';
  }
  // «Путь семьи» (spec §5.3, §10.2): the closes of the family on ONE M5, a column of its own 100 % (the missing M5 in it).
  // The distribution itself stands right of the price scale, aligned with the prices; the panel names the M5, the cell
  // under the cursor, the missing mass and what today's candle did on the same M5 (no second copy of the column).
  function columnHtml(F, ctx) {
    const cd = colFor(ctx), out = [], h = hv();
    const pinned = st.col === cd.j, hovered = h && (h.k === 'col' || h.k === 'fcell');
    out.push('<div class="p21-h second">Путь семьи · M5 ' + clk(cd.T - 5) + '–' + clk(cd.T) + '<span>' + (hovered ? 'под курсором' : pinned ? 'выбрана' : cd.T === sliceOf(ctx) ? 'на срезе' : '') + '</span></div>');
    if (h && h.k === 'fcell' && h.j === cd.j) {
      const list = cd.cells.get(h.kk) || [], p = closePass(F, cd.j, h.kk, h.kk + 1, list.length);
      out.push(link({ k: 'fcell', j: cd.j, kk: h.kk }, prow(lbl('EST:B-CLOSE', 'row', { band: band(h.kk, h.kk + 1) }) + ' <span class="p21-sub">' + px(Math.min(F.u2p(h.kk / 10), F.u2p((h.kk + 1) / 10))) + '</span>', ppTxt(p)), '', p, plainTitle(p)));
    }
    if (cd.unknown) {
      const p = missPass(F, cd);
      out.push('<div class="p21-link fc dim" data-pp="' + p.id + '" title="' + esc(plainTitle(p)) + '"><span class="t">' + lbl('EST:B-CLOSE-MISSING', 'row') + '</span><b>' + ppTxt(p) + '</b></div>');
    }
    if (cd.pre) {
      const p = pp(F, { estimand: 'EST:B-CLOSE-PREACT', params: { j: cd.j }, event_id: 'close_M5', region_kind: 'M5_phase', start_rule: 'M5 ' + clk(cd.T - 5), end_rule: clk(cd.T), yes_count: cd.pre, display_scope: 'panel' });
      out.push('<div class="p21-note">' + lbl('EST:B-CLOSE-PREACT', 'note', { act: lbl('FF:PASSPORT-VIEW', 'act_gen', null, VW(F)), pct: ppTxt(p) }) + '</div>');
    }
    const tb = ctx.D.bars.find(b => b.t + 5 === cd.T);
    if (tb && cd.T <= sliceOf(ctx)) out.push('<div class="p21-note">' + lbl('FF:TODAY-LEVEL', 'column', { sd: sd(F.d0 * (tk(tb.c) - F.e0t) / F.w0t), price: px(tb.c) }) + '</div>');
    return out.join('');
  }
  function panelMarks() {
    const h = hv();
    for (const el of panel.querySelectorAll('[data-l21]')) {
      const L = P24.links[+el.dataset.l21];
      const on = !!(h && L && pinKey(L) === pinKey(h)) || !!(h && L && h.k === 'fcell' && L.k === 'fcell' && L.kk === h.kk && L.j === h.j);
      el.classList.toggle('on', on);
      el.classList.toggle('pinned', !!(st.pin && L && pinKey(L) === pinKey(st.pin)));
    }
  }

  // ---------- the six windows of the family (bottom; operator 2026-10-01, variant «Окна времени») ----------
  // They slide up when the mouse reaches the bottom edge of the chart and a click on their head pins them. Each window is
  // its own object with its own 100 % or its own nested question, never a repeat of the chart:
  // 1 the passport of what is under the cursor or pinned, else the family's snapshot; 2-3 R and X as price x time cells
  // with the exact cells of their zones; 4 what came first in each session, R or X (its own 100 %); 5 «на уровне или
  // дальше» on today's levels, whole horizon and after the slice (nested, never a 100 %); 6 «Путь семьи», the family's M5
  // closes per common clock M5 (each column its own 100 %), with today's closes on it.
  function detailObj(ctx) {
    const h = hv();
    if (h && ['pt', 'lvl', 'pcell', 'tcell', 'fcell', 'col', 'area', 'out', 'evrow', 'zone', 'arrive', 'pbpt', 'pbzone', 'pbpcell', 'pbtcell', 'pbarea', 'pbunk'].includes(h.k)) return h;
    if (st.area) return { k: pullbackMode() && st.area.ev !== 'X' ? 'pbarea' : 'area', part: 'band' };
    return null;
  }
  const dRow = (k, v) => '<div class="p24-dr"><span>' + k + '</span><b>' + v + '</b></div>';
  function passportRows(p) {
    const b = p.exact_price_bounds, V_ = 'FF:PASSPORT-VIEW';
    return dRow(lbl(V_, 'win_event'), esc(p.phrase)) + dRow(lbl(V_, 'win_horizon'), esc(p.horizon)) +
      (b && b.length === 2 && typeof b[0] === 'number' ? dRow(lbl(V_, 'win_price'), band(b[0], b[1]) + ' SD <span class="k">[' + b[0] + '/10; ' + b[1] + '/10)</span>') : b && b.length === 1 ? dRow(lbl(V_, 'win_level'), sd(p.level_sd) + ' SD <span class="k">' + lbl(V_, 'win_level_k', { u: b[0] }) + '</span>') : '') +
      (p.time_bounds ? dRow(lbl(V_, 'win_time'), clk(p.time_bounds[0]) + '–' + clk(p.time_bounds[1])) : '') +
      dRow(lbl(V_, 'win_share'), ppTxt(p, p.binary) + (p.pct != null ? ' <span class="k">(' + pct2(p.pct) + ')</span>' : '')) +
      (p.unknown_count ? dRow(lbl(V_, 'win_unknown'), pct(100 * p.unknown_count / p.N) + (p.binary ? '' : ' <span class="k">' + lbl(V_, 'win_bound', { pct: pct(100 * (p.yes_count + p.unknown_count) / p.N) }) + '</span>')) : '') +
      dRow(lbl('FF:SHARE-STEP', 'denominator'), lbl('FF:SHARE-STEP', 'denominator_v', { step: pct(100 / p.N) }));
  }
  // the passport of a zone (zone-map-3 §40) and its diagnostics: properties of the zone, never a permission to exist;
  // the study figures are research, not a chance for today
  function zoneRows(F, ctx, ev, i) {
    const Zm = zonesOf(F, ev), z = Zm.zones[i], s = zoneStatus(F, ctx, ev)[i], E = 'EST:B-ZONE-' + ev;
    return dRow(lbl(E, 'zone'), esc(z.label + ' · ' + z.zone_id + ' · ' + z.algorithm_version)) +
      dRow('семья', esc((z.family_scope === 'all' ? 'все дни недели' : 'день недели') + ' · ' + F.cond)) +
      dRow(lbl(E, 'area'), lbl(E, 'area_v', { n: z.cell_mask.length }) + ' <span class="k">' + lbl(E, 'area_k', { band: band(z.price_low, z.price_high), window: clk(z.time_start) + '–' + clk(z.time_end) }) + '</span>') +
      dRow(lbl(E, 'apex'), lbl(E, 'apex_v', { band: band(z.peak_anchor[0], z.peak_anchor[0] + 1), window: clk(F.f + 15 * z.peak_anchor[1]) + '–' + clk(F.f + 15 * z.peak_anchor[1] + 15) })) +
      dRow(F._mx ? lbl('FF:R-BEFORE-X', 'zone_row') : lbl(E, 'row'), ppTxt(zonePass(F, ev, z)) + ' <span class="k">' + lbl(E, 'k', { step: pct(100 / F.N), unknown: ppTxt(undPass(F, ev, 'UNKNOWN')), none: ppTxt(undPass(F, ev, 'NO_PERIOD')), residual: ppTxt(resPass(F, ev)) }) + '</span>') +
      dRow(lbl('FF:TODAY-Z', 'row'), zstOf(F, ctx, z, s) + ' <span class="k">' + lbl('FF:TODAY-Z', 'k', { act: lbl('FF:PASSPORT-VIEW', 'act_gen', null, VW(F)) }) + '</span>') +
      dRow('слепок', esc(z.snapshot_id + ' · семья ' + z.family_id));
  }
  // the zone's diagnostics and study figures: properties of the zone, each shown only with its published bundle
  function zoneDiag(F, ev, z) {
    const g = z.grid_member_jaccard, b = z.bootstrap_recovery, f2 = v => v == null ? '—' : num(v, 2), zid = x => x.zone_id === z.zone_id;
    const G = 'EST:ZD-GRID-' + ev, Bt = 'EST:ZD-BOOT-' + ev, Nl = 'EST:ZD-NULL-' + ev;
    let s = (hasBundle(F, G, zid) ? dRow(lbl(G, 'row'), lbl(G, 'text', { g1: f2(g.price_half), g2: f2(g.time_5), g3: f2(g.time_10) }) + ' <span class="k">' + lbl(G, 'k') + '</span>') : '') +
      (b.mean == null || hasBundle(F, Bt, zid) ? dRow(lbl(Bt, 'row'), lbl(Bt, 'text', { mean: f2(b.mean), share: b.share_ge_half == null ? '—' : pct(100 * b.share_ge_half), of: b.of })) : '');
    if (z.null_status === 'measured') {
      if (hasBundle(F, Nl, zid)) s += dRow(lbl(Nl, 'row'), lbl(Nl, 'text', { p_real: pct(100 * z.p_real_mask), p_null: pct(100 * z.p_null_mask), excess: (z.null_excess >= 0 ? '+' : '−') + num(Math.abs(100 * z.null_excess), 1) }) +
        ' <span class="k">' + lbl(Nl, 'k', { mde: num(100 * z.minimum_detectable_excess, 1) }) + '</span>');
    } else { const m = /^not_applicable: (.*)$/.exec(z.null_status || ''); s += dRow(lbl(Nl, 'row'), '<span class="k">' + (m ? lbl(Nl, 'na', { reason: esc(m[1]) }) : esc(z.null_status)) + '</span>'); }
    if (z.study_refs && hasBundle(F, 'EST:ZM3-STUDY', x => x.event === ev)) s += dRow(lbl('EST:ZM3-STUDY', 'row'), '<span class="k">' + esc(z.study_refs.text) + '</span>');
    return s;
  }
  // window 1: the passport of the object (as the details area of design 24 had it), or the family's snapshot
  function detBody(ctx, o) {
    if(continuationMode())return continuationDetail(ctx);
    if(o && /^pb/.test(o.k))return pbDetail(ctx, o);
    const F = ctx.F;
    const trial = candidateDetails(ctx, o); if (trial) return trial;
    if (!o) {
      const r = F.r, src = r.source || {};
      return { head: 'Слепок семьи', body: dRow('семья', esc(F.cond)) + dRow('ключ', esc(r.key.instrument + ' × ' + r.key.session + ' × ' + WD[r.key.weekday] + ' × ' + (r.key.direction === 'long' ? 'лонг' : 'шорт') + ' × ' + (r.key.event === 'confirmation' ? 'окно подтверждения ' : 'окно слома ') + clk(r.key.window[0]) + '–' + clk(r.key.window[1]))) +
        dRow('история', esc((src.history || '') + ', только дни раньше ' + r.key.cutoff)) + dRow('шкала', esc('u = d·(цена − край)/ширина IDR; край: ' + r.scale.edge + '; ячейки 0,1 SD × 15 мин от ' + clk(r.scale.f))) +
        dRow('начало', esc(r.rules.start)) + dRow('конец', esc(r.rules.end)) + dRow('время события', esc(r.rules.time)) + dRow('атом', esc(r.rules.atom)) +
        dRow('слепок', esc(r.snapshot_id + ' · семья ' + r.family_id + ' · ' + r.semantics)) + dRow(lbl('FF:SHARE-STEP', 'step'), pct(100 / F.N)) };
    }
    if (o.k === 'pt') {
      const m = F.M[o.i], M_ = 'FF:MEMBER';
      const one = e => m[e].s === 'known' ? sd(m[e].v / m.w) + ' SD · ' + clk(m[e].t) + (m[e].ties.length > 1 ? lbl(M_, 'win_same_price', { times: m[e].ties.slice(1).map(clk).join(', ') }) : '') : lbl(M_, 'unknown');
      return { head: 'Сессия ' + memberLine(F, m), body: dRow(F.names.R.toLowerCase() + ' R', one('R')) + dRow(F.names.X.toLowerCase() + ' X', one('X')) +
        dRow(lbl(M_, 'win_order'), esc(orderText(F, m))) + (F.brk ? '' : dRow('DR', m.outcome === 'broken' ? lbl(M_, 'win_broken', { t: m.brkKnown ? clk(m.brk) : '' }) : m.outcome === 'held' ? lbl(M_, 'win_held', { end: clk(F.end) }) : lbl(M_, 'win_dr_unknown'))) +
        dRow(lbl('FF:PASSPORT-VIEW', 'act', null, VW(F)), clk(m.act)) + (m.missing ? dRow(lbl(M_, 'win_missing'), lbl(M_, 'win_missing_v', { n: m.missing })) : '') };
    }
    if (o.k === 'lvl' && o.l) {
      const q = levelQuery(F, ctx, o.l.p, o.l.type === 'std' ? o.l.name : o.l.full);
      return { head: 'Уровень ' + (o.l.type === 'std' ? o.l.name : o.l.full), body: passportRows(q.full) + dRow(lbl('EST:B-LEVEL-REST', 'win_row'), ppTxt(q.rest, true) + ' <span class="k">' + esc(q.rest.horizon) + '</span>') +
        dRow(lbl('EST:B-CROSS-FULL', 'win_row'), ppTxt(q.cross, true) + ' <span class="k">' + lbl('EST:B-CROSS-FULL', 'win_k') + '</span>') + dRow(lbl('FF:TODAY-Z', 'row'), esc(q.today.replace(/^сегодня: /, ''))) };
    }
    if (o.k === 'area' && st.area) {
      const I = areaInfo(F, ctx);
      return { head: 'Область ' + I.name, body: (I.band ? passportRows(I.band) : '') + (I.win ? dRow(lbl(I.win.estimand, 'win_row'), ppTxt(I.win) + ' <span class="k">' + esc(I.win.phrase) + '</span>') : '') +
        (I.vfull ? dRow(lbl('EST:B-VISIT-FULL', 'win_row'), ppTxt(I.vfull, true) + ' ' + lbl('EST:B-VISIT-FULL', 'win_full') + ' · ' + ppTxt(I.vrest, true) + ' ' + esc(I.vrest.horizon)) : '') + (I.today ? dRow(lbl('FF:TODAY-Z', 'row'), esc(I.today.replace(/^сегодня: /, ''))) : '') };
    }
    if (o.k === 'pcell') {
      const ev = o.ev || st.ev;
      return { head: 'Полоса ' + band(o.k0, o.k1) + ' SD', body: passportRows(evPass(F, ev, 'price_cell', [o.k0, o.k1], null, areaCount(F, ev, { k0: o.k0, k1: o.k1 }))) };
    }
    if (o.k === 'tcell' && F._tp) {                                  // TP-1.1: R of T (its clock), X of the window's sessions
      const t0 = F.f + 15 * o.b0, t1 = F.f + 15 * o.b1, nX = [...F.ev.X.T.entries()].filter(([b]) => b >= o.b0 && b < o.b1).reduce((s_, q) => s_ + q[1], 0);
      return { head: clk(t0) + '–' + clk(t1), body: passportRows(evPass(F, 'X', 'time_cell', null, [t0, t1], nX)) + '<div class="p24-sep"></div>' + passportRows(evPass(F._tp.T, 'R', 'time_cell', null, [t0, t1], tpCount(F._tp.clock, o.b0, o.b1))) };
    }
    if (o.k === 'tcell') {
      const t0 = F.f + 15 * o.b0;
      return { head: clk(t0) + '–' + clk(t0 + 15), body: ['X', 'R'].map(ev => passportRows(evPass(F, ev, 'time_cell', null, [t0, t0 + 15], F.ev[ev].T.get(o.b0) || 0))).join('<div class="p24-sep"></div>') };
    }
    if (o.k === 'fcell' || o.k === 'col') {
      const cd = filmOf(F)[o.j];
      if (o.k === 'fcell') {
        const list = cd.cells.get(o.kk) || [];
        return { head: 'M5 ' + clk(cd.T - 5) + '–' + clk(cd.T), body: passportRows(closePass(F, o.j, o.kk, o.kk + 1, list.length)) +
          dRow(lbl('EST:B-RANGE', 'win_row'), ppTxt(rangePass(F, o.j, o.kk)) + ' <span class="k">' + lbl('EST:B-RANGE', 'win_k') + '</span>') };
      }
      return { head: 'M5 ' + clk(cd.T - 5) + '–' + clk(cd.T), body: dRow(lbl('EST:B-CLOSE', 'col'), lbl('EST:B-CLOSE', 'col_v')) + dRow(lbl('EST:B-CLOSE-MISSING', 'win_row'), ppTxt(missPass(F, cd))) };
    }
    if (o.k === 'out' && F._tp && F._tp.A) return detBody({ ...ctx, F: F._tp.A }, o);   // TP-1.1: the DR outcome is the whole family's
    if (o.k === 'out') {
      const D_ = 'EST:B-DR';
      return { head: lbl(D_, 'win_head'), body: dRow(lbl(D_, 'win_cat'), lbl(D_, o.cat)) + dRow(lbl(D_, 'win_share'), ppTxt(drPass(F, o.cat))) + dRow(lbl(D_, 'win_rule'), lbl(D_, 'win_rule_v')) +
        dRow(lbl(D_, 'win_horizon'), lbl('FF:PASSPORT-VIEW', 'horizon', { from: F.from, end: clk(F.end) })) };
    }
    if (o.k === 'zone' && zonesOf(F, o.ev) && zonesOf(F, o.ev).zones[o.i]) {
      const z = zonesOf(F, o.ev).zones[o.i];
      return { head: 'Зона ' + z.label + ' · ' + zoneName(z), body: zoneRows(F, ctx, o.ev, o.i) + '<div class="p24-sep"></div>' + zoneDiag(F, o.ev, z) };
    }
    if (o.k === 'evrow' && F._tp && (o.ev || st.ev) === 'R') return detBody({ ...ctx, F: F._tp.T }, o);   // TP-1.1: R of the panel is T's
    if (o.k === 'evrow') {
      const ev = o.ev || st.ev, D = F.ev[ev], U = 'EST:B-RX-UNDETERMINED-' + ev, KN = 'EST:B-RX-KNOWN-' + ev, PV = 'FF:PASSPORT-VIEW';
      const kn = pp(F, { estimand: KN, params: {}, event_id: ev, region_kind: 'known', start_rule: F.from, end_rule: 'до ' + clk(F.end), yes_count: D.known, unknown_count: D.unknown, no_event_count: D.none, display_scope: 'details' });
      return { head: F.names[ev] + ' ' + ev, body: dRow(lbl(PV, 'win_event'), esc(F.what[ev])) + dRow(lbl(KN, 'row'), ppTxt(kn)) + dRow(lbl(U, 'win_unknown'), ppTxt(undPass(F, ev, 'UNKNOWN')) + ' <span class="k">' + lbl(U, 'win_unknown_k') + '</span>') +
        (D.none ? dRow(lbl(U, 'win_none'), ppTxt(undPass(F, ev, 'NO_PERIOD'))) : '') + dRow(lbl(PV, 'win_horizon'), lbl(PV, 'horizon', { from: F.from, end: clk(F.end) })) };
    }
    return detBody(ctx, null);
  }
  // window 4: what came first in each session, its first R or its first X (spec §8); one 100 %
  function orderHtml(F) {
    const n = orderCounts(F), O = 'EST:B-ORDER';
    const rows = [['X_before_R', cfg.X], ['R_before_X', cfg.R], ['same_M5', '#8C929D'], ['unknown', '#4A505B'], ['no_period', '#353A44']].filter(([k]) => k !== 'no_period' || n[k]);
    const P = rows.map(([k]) => pp(F, { estimand: O, params: { category: k }, event_id: 'order_' + k, region_kind: 'order', exact_price_bounds: null, time_bounds: null, start_rule: F.from, end_rule: 'до ' + clk(F.end),
      yes_count: n[k], display_scope: 'details', phrase: lbl(O, 'phrase', { t: lbl(O, k) }), horizon: hzOf(F) }));
    return '<div class="p24-bar wide">' + rows.map(([k, c], j) => n[k] ? '<i style="width:' + (100 * n[k] / F.N).toFixed(2) + '%;background:' + (P[j].pct == null ? 'transparent' : c) + '"></i>' : '').join('') + '</div>' +
      rows.map(([k, c], j) => '<div class="dq" data-ord="' + k + '" title="' + esc(plainTitle(P[j])) + '"><i style="background:' + c + '"></i><span>' + lbl(O, k) + '</span><b>' + ppTxt(P[j]) + '</b></div>').join('');
  }
  // window 5: «на уровне или дальше» on today's levels (spec §5.4): nested shares, the whole horizon (pale) and after the
  // slice (bright); a level today already reached is marked with its time
  function ladderHtml(F, ctx) {
    const s = ctx.s, play = F.brk ? -s.side : s.side, L = levels(s), sl = sliceOf(ctx), rows = [];
    const along = L.filter(l => l.type === 'std' && l.dir === play && l.j <= 4).sort((a, b) => b.j - a.j);
    const opp = play === 1 ? ['mid', 'idrL', 'drL', 'd1', 'd2'] : ['mid', 'idrH', 'drH', 'u1', 'u2'];
    const list = along.concat(opp.map(id => L.find(l => l.id === id)).filter(Boolean));
    const taken = (s.taken || []).concat(s.takenN || []);
    for (const l of list) {
      const nm = l.type === 'std' ? l.name : l.full, q = levelQuery(F, ctx, l.p, nm), up = q.up, col = up ? cfg.X : cfg.R;
      const tk = l.type === 'std' ? taken.find(z => z.t && z.name === l.name) : null;
      rows.push('<div class="dl" data-lvl="' + l.id + '" title="' + esc(plainTitle(q.full)) + '"><span class="n">' + esc(l.type === 'std' ? 'STD ' + l.name : nm) + (tk ? ' <em>✓ ' + clk(tk.t) + '</em>' : '') + '</span><span class="b"><i style="width:' + (q.full.pct || 0).toFixed(1) + '%;background:' + rgba(col, 0.35) + '"></i><i style="width:' + (q.rest.pct || 0).toFixed(1) + '%;background:' + rgba(col, 0.9) + '"></i></span><b>' + ppTxt(q.full, true) + '</b><span class="r" style="color:' + col + '">' + ppTxt(q.rest, true) + '</span></div>');
    }
    return '<div class="dlh"><span></span><span>' + lbl('EST:B-LEVEL-FULL', 'ladder_head') + '</span><span>' + lbl('EST:B-LEVEL-REST', 'ladder_head', { t: clk(sl) }) + '</span></div>' + rows.join('');
  }
  // windows 2, 3 and 6 are small canvases
  function cardCanvas(id) {
    const cvs = dom(id);
    if (!cvs) return null;
    const r = cvs.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cvs.width = Math.round(r.width * dpr); cvs.height = Math.round(r.height * dpr);
    const c = cvs.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c, W: r.width, H: r.height };
  }
  function drawHeat(id, F, ctx, ev) {
    const K = cardCanvas(id);
    if (!K) return;
    const { c, W, H } = K, cells = [...F.ev[ev].cells.values()], L = 30, T = 4, B = 16, Rm = 4;
    if (!cells.length) return;
    const ks = []; for (const q of cells) for (let i = 0; i < q.list.length; i++) ks.push(q.k);
    ks.sort((a, b) => a - b);
    const k0 = ks[Math.floor(0.03 * (ks.length - 1))], k1 = ks[Math.ceil(0.97 * (ks.length - 1))] + 1, mx = Math.max(...cells.map(q => q.list.length));
    const cw = (W - L - Rm) / F.nb, rh = (H - T - B) / (k1 - k0), X = b => L + b * cw, Y = k => T + (k1 - 1 - k) * rh;
    dom(id)._g = { L, T, cw, rh, k0, k1, n: F.nb, ev };
    for (const q of cells) { if (q.k < k0 || q.k >= k1) continue; c.fillStyle = rgba(cfg[ev], 0.18 + 0.82 * Math.pow(q.list.length / mx, 0.7)); c.fillRect(X(q.b) + 0.5, Y(q.k) + 0.25, Math.max(1, cw - 1), Math.max(1, rh - 0.5)); }
    const Zm = F.zones[ev];
    if (Zm) Zm.zones.forEach((z, i) => {
      if (zoneHeld(F, ev, i)) return;                    // a withheld zone: no outline (DR-LAB-SWPC-1.1 M14)
      const set = new Set(z.cell_mask.map(([k, b]) => k + '|' + b));
      c.strokeStyle = rgba(cfg[ev], 0.95); c.lineWidth = 1; c.beginPath();
      for (const [k, b] of z.cell_mask) {
        if (k < k0 || k >= k1) continue;
        const x0 = X(b), x1 = X(b + 1), y0 = Y(k), y1 = Y(k) + rh;
        if (!set.has((k + 1) + '|' + b)) { c.moveTo(x0, y0); c.lineTo(x1, y0); }
        if (!set.has((k - 1) + '|' + b)) { c.moveTo(x0, y1); c.lineTo(x1, y1); }
        if (!set.has(k + '|' + (b - 1))) { c.moveTo(x0, y0); c.lineTo(x0, y1); }
        if (!set.has(k + '|' + (b + 1))) { c.moveTo(x1, y0); c.lineTo(x1, y1); }
      }
      c.stroke();
      const kk = Math.max(...z.cell_mask.map(q => q[0])), bb = Math.min(...z.cell_mask.filter(q => q[0] === kk).map(q => q[1]));
      c.font = '700 10px ' + FONT; c.fillStyle = cfg[ev]; c.textBaseline = 'bottom'; c.fillText(z.label, X(bb), Math.max(9, Y(kk) - 1));
    });
    const sl = sliceOf(ctx), xs = X((sl - F.f) / 15);
    if (xs > L && xs < W - Rm) { c.strokeStyle = 'rgba(209,212,220,.5)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(xs, T); c.lineTo(xs, H - B); c.stroke(); c.setLineDash([]); }
    c.font = '10px ' + FONT; c.fillStyle = C.text3; c.textBaseline = 'middle'; c.textAlign = 'right';
    c.fillText(sd(k1 / 10), L - 4, T + 4); c.fillText(sd(k0 / 10), L - 4, H - B - 4);
    c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(clk(F.f), L, H - B + 3); c.textAlign = 'right'; c.fillText(clk(F.end), W - Rm, H - B + 3); c.textAlign = 'left';
  }
  function drawFilmMini(id, F, ctx) {
    const K = cardCanvas(id);
    if (!K) return;
    const { c, W, H } = K, film = filmOf(F), L = 30, T = 4, B = 16, Rm = 4, all = [];
    for (const cd of film) for (const [k, l] of cd.cells) for (let i = 0; i < l.length; i++) all.push(k);
    if (!all.length) return;
    all.sort((a, b) => a - b);
    const k0 = all[Math.floor(0.03 * (all.length - 1))], k1 = all[Math.ceil(0.97 * (all.length - 1))] + 1;
    const cw = (W - L - Rm) / film.length, rh = (H - T - B) / (k1 - k0), X = j => L + j * cw, Y = k => T + (k1 - 1 - k) * rh;
    dom(id)._g = { L, T, cw, rh, k0, k1, n: film.length, film: true };
    film.forEach((cd, j) => { for (const [k, l] of cd.cells) { if (k < k0 || k >= k1) continue; c.fillStyle = rgba(cfg.path, Math.min(1, (0.1 + 0.9 * l.length / F.N) * cfg.heatA / 100)); c.fillRect(X(j), Y(k), cw + 0.3, rh + 0.3); } });
    c.fillStyle = '#FFFFFF';
    for (const q of todayRows(F, ctx)) { const j = F.grid.indexOf(q.T), k = 10 * q.cl / F.w0t; if (j < 0 || k < k0 || k >= k1) continue; c.beginPath(); c.arc(X(j) + cw / 2, Y(Math.floor(k)) + rh / 2, 2, 0, 6.2832); c.fill(); }
    const sl = sliceOf(ctx), js = F.grid.indexOf(sl);
    if (js >= 0) { const xs = X(js + 1); c.strokeStyle = 'rgba(209,212,220,.5)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(xs, T); c.lineTo(xs, H - B); c.stroke(); c.setLineDash([]); }
    c.font = '10px ' + FONT; c.fillStyle = C.text3; c.textBaseline = 'middle'; c.textAlign = 'right';
    c.fillText(sd(k1 / 10), L - 4, T + 4); c.fillText(sd(k0 / 10), L - 4, H - B - 4);
    c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(clk(F.grid[0] - 5), L, H - B + 3); c.textAlign = 'right'; c.fillText(clk(F.end), W - Rm, H - B + 3); c.textAlign = 'left';
  }
  function details(ctx) {
    const on = st.L.det;
    det.style.display = on ? '' : 'none';
    if (!on) return;
    const open = st.detPin || st.detOver, F = ctx.F, ok = !!(F && F.N);
    det.classList.toggle('open', open);
    const head = '<span>' + (open ? '▾ ' : '▴ ') + 'Окна семьи' + (ok ? ' · ' + esc(F.cond) + ' · после ' + clk(Math.min(sliceOf(ctx), F.end)) : ' · ' + esc(statusMsg(ctx))) + '</span>' + (st.detPin ? '<span class="k">закреплено</span>' : '');
    const dh = dom('deth');
    if (dh._h !== head) { dh.innerHTML = head; dh._h = head; }
    const g = dom('detg');
    if (!open || !ok) { if (g._k) { g.innerHTML = ''; g._k = ''; } return; }
    const o = detailObj(ctx), key = [F.r.snapshot_id, F.view, sliceOf(ctx), o ? pinKey(o) + '|' + (o.ev || '') : '', det.clientWidth, cfg.R, cfg.X, cfg.path, cfg.heatA, scenePacket()?.context.id || '', TRIAL.paths,continuationMode()?CS.packet?.release_id||CS.error||CS.pending:'',continuationMode()?CS.detail:'',pullbackMode()?[PB.scale,pbPacket(ctx)?.release_id||PB.error||PB.pending].join(':'):''].join('|');
    if (g._k === key) return;
    g._k = key;
    const B = detBody(ctx, o);
    g.innerHTML =
      '<div class="dcard"><div class="dt">' + esc(B.head) + '</div><div class="dbody">' + B.body + '</div></div>' +
      '<div class="dcard"><div class="dt" style="color:' + cfg.R + '">' + F.names.R + ' R · цена × время</div><canvas id="dcR"></canvas></div>' +
      '<div class="dcard"><div class="dt" style="color:' + cfg.X + '">' + F.names.X + ' X · цена × время</div><canvas id="dcX"></canvas></div>' +
      '<div class="dcard"><div class="dt" title="Порядок окончательных R и X до конца сессии; это прежняя самостоятельная статистика, не порядок всех локальных откатов">Что было раньше: R или X</div>' + orderHtml(F) + '</div>' +
      '<div class="dcard"><div class="dt">На уровне или дальше</div>' + ladderHtml(F, ctx) + '</div>' +
      '<div class="dcard"><div class="dt" style="color:' + cfg.path + '">Путь семьи · закрытия M5</div><canvas id="dcF"></canvas></div>';
    // the candidate «Откаты до обновления» draws its own windows 2 and 3 (pullbacks.js); the family's order, levels and path stay
    if (!pbCards(g, ctx)) { drawHeat('dcR', F, ctx, 'R'); drawHeat('dcX', F, ctx, 'X'); }
    drawFilmMini('dcF', F, ctx);
    candidatePaths(ctx);
  }
  function initPanel24() {
    panel.addEventListener('mouseover', e => { const el = e.target.closest('[data-l21]'); if (!el) return; st.hover = P24.links[+el.dataset.l21]; if (st.hover && st.hover.ev) st.ev = st.hover.ev; showTip(st.hover); redraw(); });
    panel.addEventListener('mouseout', e => { const el = e.target.closest('[data-l21]'); if (!el || el.contains(e.relatedTarget)) return; st.hover = null; animStrip(); redraw(); });
    panel.addEventListener('click', e => {
      if (e.target.closest('[data-hist]')) {
        if (A.src === 'live') histFallback();
        else ensureDates().then(list => { const i = list.findIndex(x => x >= A.date), d = list[Math.max(0, (i < 0 ? list.length : i) - 1)]; if (d) openHist(d); });
        return;
      }
      const sc = e.target.closest('[data-scope]');                // the explicit family scope (zone-map-3 §2.2)
      if (sc) { st.scope = sc.dataset.scope; st.area = null; st.pin = null; st.hover = null; st.col = null; render(true); return; }
      const v = e.target.closest('[data-view]');
      if (v) { st.view = v.dataset.view; st.area = null; st.pin = null; st.hover = null; st.col = null; render(true); return; }
      const x = e.target.closest('[data-clear]');
      if (x) { if (x.dataset.clear === 'area') st.area = null; else st.pin = null; st.hover = null; render(true); return; }
      const el = e.target.closest('[data-l21]');
      if (!el) return;
      const L = P24.links[+el.dataset.l21];
      if (L.k === 'tpwin') { tpPinWindow(L.id); return; }           // TP-1.1: the row of a window fixes it (tp235.js)
      if (L.k === 'tpzone') { tpPinGhost(L); return; }              // a place of another window: that window on screen
      if (L.k === 'fcell') { st.col = L.j; render(true); return; }
      if (L.k === 'area') { pin({ k: 'area', part: L.part }); return; }
      pin(L);
    });
    dom('step21').addEventListener('click', e => { const b = e.target.closest('button'); if (b) stepReplay(Number(b.dataset.step)); });
    // operator 02.12 (seventh round): «Сводка» on and off by its button, remembered for this window (the single screen
    // and each window of the split screen apart); a window of the split screen opens without it until he opens it
    {
      const PK = 'drlab.d235.panel' + (WIN ? '.w' + WIN : ''), root_ = dom('dr21-root');
      let closed = !!WIN;
      try { const v = localStorage.getItem(PK); if (v != null) closed = v === 'closed'; } catch (e) { /* optional */ }
      root_.classList.toggle('panel21closed', closed); dom('panel21toggle').setAttribute('aria-pressed', String(!closed));
      dom('panel21toggle').addEventListener('click', () => {
        const c = root_.classList.toggle('panel21closed'); dom('panel21toggle').setAttribute('aria-pressed', String(!c));
        try { localStorage.setItem(PK, c ? 'closed' : 'open'); } catch (e) { /* optional */ }
        render(true);
      });
    }
    det.addEventListener('mouseenter', () => { st.detOver = true; render(false); });
    det.addEventListener('mouseleave', () => { st.detOver = false; if (st.fromDet) { st.hover = null; st.mini = null; st.fromDet = false; } render(false); });
    // operator 2026-10-06: what is under the mouse in a window is lit on the main chart, like a hovered zone: a cell of
    // R / X «цена × время» → that band × 15 minutes framed (its whole constellation if the cell is in a zone); a row of
    // «что было раньше» → the stars of those sessions; a level of «на уровне или дальше» → that level (and the sessions
    // that reached it); a cell of «Путь семьи» → that band on that M5 framed
    det.addEventListener('mousemove', e => {
      const ctx = V && V.ctx, F = ctx && ctx.F;
      if (!F) return;
      let h = null, mini = null;
      const cvs = e.target.closest('canvas'), row = e.target.closest('[data-ord],[data-lvl]');
      if (cvs && cvs._g) {
        const g = cvs._g, r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        const j = Math.floor((x - g.L) / g.cw), k = g.k1 - 1 - Math.floor((y - g.T) / g.rh);
        if (j >= 0 && j < g.n && k >= g.k0 && k < g.k1) {
          if (g.film) { const cd = filmOf(F)[j]; h = { k: 'fcell', j, kk: k }; mini = { k0: k, k1: k + 1, t0: cd.T - 5, t1: cd.T, col: cfg.path }; }
          else {
            const zi = F.zcell[g.ev].get(k + '|' + j);
            h = zi != null ? { k: 'zone', ev: g.ev, i: zi } : { k: 'hcell', ev: g.ev, kk: k, b: j };
            mini = { k0: k, k1: k + 1, t0: F.f + 15 * j, t1: F.f + 15 * j + 15, col: cfg[g.ev] };
          }
        }
      } else if (row && row.dataset.ord) h = { k: 'order', key: row.dataset.ord };
      else if (row && row.dataset.lvl) { const l = levels(ctx.s).find(z => z.id === row.dataset.lvl); if (l) h = { k: 'lvl', id: l.id, l }; }
      const key = JSON.stringify([h, mini]);
      if (key === st.detKey) return;
      st.detKey = key; st.hover = h; st.mini = mini; st.fromDet = !!h;
      if (h && h.ev) st.ev = h.ev;
      redraw();
    });
    dom('deth').addEventListener('click', () => { st.detPin = !st.detPin; render(false); });
    new ResizeObserver(() => redraw(true)).observe(cv);
  }
  // ---------- &geo=1: the screen's geometry for the annotated specification (spec/ekran-24/, tools/annotate.py) ----------
  // Page pixels of every layer and block in this frame, written into <script id="geo" type="application/json"> so a
  // headless browser can dump them next to its screenshot of the same address. Changes nothing on the screen.
  function geoDump(ctx) {
    const F = pbMapContext(ctx).F, r0 = cv.getBoundingClientRect(), ox = r0.left, oy = r0.top, s = ctx.s;
    const P = (x, y) => [Math.round(ox + x), Math.round(oy + y)];
    const rect = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width || r.height ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null; };
    const G = { url: location.hash, W: innerWidth, H: innerHeight, mode: st.mode, view: F ? F.view : null, dom: {}, chart: {}, panel: {}, det: {} };
    for (const id of ['inst', 'sess', 'date', 'mode', 'ev', 'antb', 'areab', 'apibar', 'dayb', 'step21', 'panel21toggle', 'lay', 'cfgb', 'cmp22', 'clock', 'panel', 'insp', 'det', 'deth', 'nav']) G.dom[id] = rect(dom(id));
    const pl = [...panel.children];
    G.panel.blocks = pl.map(el => ({ cls: el.className, text: el.innerText.split('\n')[0].slice(0, 40), r: rect(el) }));
    G.panel.links = [...panel.querySelectorAll('[data-l21]')].map(el => ({ text: el.innerText.split('\n')[0].slice(0, 40), r: rect(el) }));
    G.panel.now = rect(panel.querySelector('.p24-now'));
    G.panel.bar = rect(panel.querySelector('.p24-bar'));
    G.panel.out = rect(panel.querySelector('.p24-out'));
    G.panel.seg = rect(panel.querySelector('.p24-seg'));
    G.panel.notes = [...panel.querySelectorAll('.p21-note')].map(rect);
    G.det.cards = [...document.querySelectorAll('#detg .dcard')].map(el => ({ title: el.querySelector('.dt') ? el.querySelector('.dt').innerText : '', r: rect(el) }));
    const C2 = G.chart;
    C2.plot = [Math.round(ox), Math.round(oy), Math.round(V.plot.w), Math.round(V.plot.h)];
    C2.axis = [Math.round(ox + V.plot.w), Math.round(oy), V.axisW, Math.round(V.plot.h)];
    if (V.projW) C2.proj = [Math.round(ox + V.proj.x), Math.round(oy), V.projW, Math.round(V.plot.h)];
    if (V.projCols) C2.projCols = { R: [Math.round(ox + V.projCols.R[0]), Math.round(ox + V.projCols.R[1])], X: [Math.round(ox + V.projCols.X[0]), Math.round(ox + V.projCols.X[1])] };
    if (V.projBars) { C2.projRow = {}; for (const ev of ['R', 'X']) { const zs = F && F.zones[ev] ? F.zones[ev].zones : []; if (!zs.length) continue; const ks = zs[0].cell_mask.map(q => q[0]), mid = Math.round((Math.min(...ks) + Math.max(...ks)) / 2), b = V.projBars.find(q => q.ev === ev && q.k === mid) || V.projBars.find(q => q.ev === ev); if (b) C2.projRow[ev] = P(V.projCols[ev][0] + 18, (b.top + b.bot) / 2); } }
    C2.band = V.stripOn ? [Math.round(ox), Math.round(oy + V.band.y), Math.round(V.band.w), Math.round(V.band.h)] : null;
    C2.bandCy = V.bandCy != null ? Math.round(oy + V.bandCy) : null;
    C2.taxis = [Math.round(ox), Math.round(oy + V.taxisY), Math.round(V.plot.w), V.timeH];
    C2.legend = P(12, 14);
    C2.status = P(12, 32);
    if (s.drH != null) {
      C2.box = [...P(V.X(s.start), V.Y(s.drH)), Math.round(V.X(s.formed) - V.X(s.start)), Math.round(V.Y(s.drL) - V.Y(s.drH))];
      C2.drH = P(V.X(s.formed) + 120, V.Y(s.drH)); C2.drL = P(V.X(s.formed) + 120, V.Y(s.drL));
      C2.idrH = P(V.X(s.formed) + 200, V.Y(s.idrH)); C2.idrL = P(V.X(s.formed) + 200, V.Y(s.idrL));
      C2.mid = P(V.X(s.formed) + 260, V.Y(s.mid));
      const w = s.idrH - s.idrL, side = s.side || 1;
      C2.std = P(V.plot.w - 140, V.Y((side === 1 ? s.idrH : s.idrL) + side * w));
      C2.axisDR = P(V.plot.w + 40, V.Y(s.drH)); C2.axisIDR = P(V.plot.w + 40, V.Y(s.idrH));
      C2.fracs = P(V.X(s.start) - 14, V.Y(s.idrL + 0.3 * w));
      if (s.priceNow != null) C2.priceNow = P(V.plot.w + 40, V.Y(s.priceNow));
    }
    if (s.conf) { const b = ctx.D.bars.find(q => q.t === s.conf - 5); if (b) C2.pill = P(V.X(b.t + 2.5), s.side === 1 ? V.Y(b.h) - 15 : V.Y(b.l) + 15); }
    if (s.failed) { const b = ctx.D.bars.find(q => q.t === s.failed - 5); if (b) C2.brkPill = P(V.X(b.t + 2.5), s.side === 1 ? V.Y(b.l) + 15 : V.Y(b.h) - 15); }
    C2.slice = P(V.X(sliceOf(ctx)), V.taxisY + 14);
    C2.end = null;
    const lastBar = ctx.D.bars.filter(b => b.t + 5 <= (ctx.live ? NOW : ctx.obs)).pop();
    if (lastBar) C2.candle = P(V.X(lastBar.t + 2.5), V.Y(lastBar.h) - 4);
    if (F && st.mode === 'bounds') {
      const CL = cloudsOf(F);
      C2.zones = (V.zoneHit || []).map(z => { const g = CL[z.ev][z.i]; return { ev: z.ev, i: z.i, label: g.z.label, labelBox: [...P(z.box[0], z.box[1]), Math.round(z.box[2]), Math.round(z.box[3])], spot: P(g.kd.spot.x, g.kd.spot.y), bb: [...P(g.bb[0], g.bb[1]), Math.round(g.bb[2] - g.bb[0]), Math.round(g.bb[3] - g.bb[1])] }; });
      C2.caps = (V.caps || []).map(q => ({ ev: q.ev, i: q.i, box: [...P(q.box[0], q.box[1]), Math.round(q.box[2]), Math.round(q.box[3])] }));
      C2.hills = (V.hills || []).map(q => { const t = q.scr.reduce((a, p) => (q.ev === 'X' ? p[1] < a[1] : p[1] > a[1]) ? p : a, q.scr[0]); return { ev: q.ev, i: q.i, top: P(t[0], t[1] + (q.ev === 'X' ? 6 : -6)) }; });
      if (V.bandCols && V.bandCols.length) { const T = F.ev.X.T, R = F.ev.R.T; let best = null; for (const c of V.bandCols) { const n = (T.get(c.b) || 0) + (R.get(c.b) || 0); if (!best || n > best.n) best = { c, n }; } C2.column = P((best.c.x0 + best.c.x1) / 2, V.bandCy - 10); }
      if (V.stripUnk) C2.unk = P(V.stripUnk[0] + 7, V.stripUnk[1] + V.stripUnk[3] / 2);
      const star = (ev, inZone, broken) => { if(!inZone)return null; const q = F.ev[ev].pts.find(p => pointZone(F,p) != null && (broken == null || (p.m.outcome === 'broken') === broken) && V.X(p.t + 2.5) > V.X(sliceOf(ctx)) + 20 && V.X(p.t + 2.5) < V.plot.w - 80 && V.Y(p.p) > 60 && V.Y(p.p) < V.plot.h - 20); return q ? P(V.X(q.t + 2.5), V.Y(q.p)) : null; };
      C2.stars = { Rzone: star('R', true), Xzone: star('X', true), Rres: null, Xres: null, ring: star('R', true, true) || star('X', true, true) };
      if (V.lk) { const t0 = F.f + 15 * V.lk.b; C2.link = { spot: P(V.lk.x, V.lk.y), line: P((V.X(t0) + V.X(t0 + 15)) / 2, (V.lk.y + V.plot.h) / 2), pill: P(V.X(t0), V.taxisY + 14) }; }
      if (V.win && V.win.pA != null) C2.pricePill = P(V.plot.w + 40, V.Y(V.win.pA));
      const h = hv();
      if (h && h.k === 'pt' && F.M[h.i]) { const m = F.M[h.i], at = e => m[e].s === 'known' ? P(V.X(m[e].t + 2.5), V.Y(F.u2p(m[e].v / m.w))) : null; C2.pair = { R: at('R'), X: at('X') }; const j = F.grid.findIndex(T => T > m.act + 60 && m.path[F.grid.indexOf(T)]); if (j >= 0) C2.pair.path = P(V.X(F.grid[j] - 2.5), V.Y(F.u2p(m.path[j][2] / m.w))); }
      if (st.area && V.areaHit) C2.area = V.areaHit.map(a => ({ part: a.part, box: [...P(a.box[0], a.box[1]), Math.round(a.box[2]), Math.round(a.box[3])] }));
      if (h && h.k === 'lvl' && h.l) C2.level = P(V.plot.w - 300, V.Y(h.l.p));
      if (h && h.k === 'pcell') { const b = (V.projBars || []).find(q => q.ev === h.ev && q.k === h.k0); if (b) C2.hovRow = P(V.projCols[h.ev][0] + 14, (b.top + b.bot) / 2); C2.hovBand = P(V.plot.w * 0.55, (cellY(F, h.k0, h.k1)[0] + cellY(F, h.k0, h.k1)[1]) / 2); }
      if (h && h.k === 'tcell') { const c = (V.bandCols || []).find(q => q.b === h.b0); if (c) { C2.hovCol = P((c.x0 + c.x1) / 2, V.bandCy - 6); C2.hovColChart = P((c.x0 + c.x1) / 2, V.plot.h * 0.3); } }
      if (h && h.k === 'zone') { const g = CL[h.ev][h.i]; C2.zoneCells = P(V.X(F.f + 15 * g.z.cell_mask[0][1] + 7.5), V.Y(F.u2p((g.z.cell_mask[0][0] + 0.5) / 10))); }
    }
    if (F && st.mode === 'path') {
      const film = filmOf(F), j = Math.floor(film.length * 0.6), cd = film[j], k = [...cd.cells.keys()][0];
      if (cd && k != null) C2.filmCell = P(V.X(cd.T - 2.5), (cellY(F, k, k + 1)[0] + cellY(F, k, k + 1)[1]) / 2);
      if (V.projBars && V.projBars.length) { const b = V.projBars[Math.floor(V.projBars.length / 2)]; C2.filmCol = P(V.proj.x + 20, (b.top + b.bot) / 2); }
    }
    let el = document.getElementById('geo');
    if (!el) { el = document.createElement('script'); el.type = 'application/json'; el.id = 'geo'; document.body.appendChild(el); }
    el.textContent = JSON.stringify(G);
  }
  function navTop(height, overlay = 0) {
    const nh = nav._h || 28;
    return Math.round(clamp(height - overlay - nh - 8, 24, height - nh - 4));
  }
  function placeNav() {
    if (!V) return;
    // operator 04.12: − + ↺ stood in the middle of the chart's bottom over the band's columns and showed only with the
    // mouse in the lower half; then the top-left corner — too far: «курсором не вожу в левом верхнем углу … трачу
    // эти секунды». His pointer (usage journal 23.11–04.12) lives right of the middle, in the lower half, by the live
    // candle. So the plate stands just right of the live candle (history: of the last one), right above the band, always
    // there, faint until the mouse is on it; it does not move while the mouse is on it
    if (st.navHover) return;
    // its size is read once (07.12 evening, speed: offsetWidth after the panel's new HTML forced a layout every frame, ~10 ms)
    if (!nav._w && nav.offsetWidth) { nav._w = nav.offsetWidth; nav._h = nav.offsetHeight; }
    const nw = nav._w || 80, ctx = V.ctx;
    const right = (V.projW ? V.proj.x : V.plot.w) - nw - 64;                  // the level names at the right edge stay free
    const t = ctx && ctx.D && ctx.D.bars && ctx.D.bars.length ? Math.min(ctx.live ? NOW : ctx.obs, ctx.D.bars[ctx.D.bars.length - 1].t + 5) : null;
    const x = t != null && isFinite(V.X(t)) ? V.X(t) + 14 : V.plot.w * 0.7;
    const L = Math.round(clamp(x, 8, Math.max(8, right))) + 'px', T = navTop(V.plot.h, V.bandOv) + 'px';
    if (nav.style.left !== L) nav.style.left = L;
    if (nav.style.top !== T) nav.style.top = T;
    if (!nav.classList.contains('show')) nav.classList.add('show');
  }
  // the inspector (operator 2026-10-01): what is under the cursor is read in one fixed place at the bottom right, never
  // over the candles; with nothing under the cursor it shows the pinned object, else the family's snapshot in one line
  function showTip(h) {
    const el = dom('insp');
    if (!el || !V) return;
    const ctx = V.ctx, use = h && h.k !== 'stripBg' ? h : st.pin;
    let html = continuationMode() ? continuationInspector(ctx) : use && /^sw/.test(use.k) ? swInspector(ctx, use) : use && /^pb/.test(use.k) ? pbInspector(ctx, use) : pullbackMode() && use?.k === 'pcell' ? pbRegionInspector(ctx,use) : use ? tipHtml(use, ctx) : '';
    // operator 03.12: «этот слепок семьи мне не надо» — with nothing under the cursor the inspector stays empty («Профиль дня» there)
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  }

  // ---------- interaction (TradingView-like; an area is drawn with «▭ Область» or Shift) ----------
  let raf = 0, fullNext = false;
  const redraw = full => { fullNext = fullNext || !!full; if (!raf) raf = requestAnimationFrame(() => { raf = 0; const f = fullNext; fullNext = false; render(f); }); };

  function animStrip() { redraw(); }
  setInterval(() => { if (A.src === 'live' && A.day && A.day.status === 'ok' && st.rp == null && document.visibilityState === 'visible' && !st.drag) redraw(); }, 1000);
  const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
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
  function volatilityPaint235() {
    const s = VOL235.s || {}, b = dom('volb'), w = dom('volw'), c = s.on && s.call && Date.now() / 1000 - s.call.at < 600 ? s.call : null;
    b.setAttribute('aria-pressed', String(Boolean(s.on)));
    b.classList.toggle('arm', VOL235.arm);
    const word = VOL235.arm ? 'обведите рейндж' : VOL235.err > 2 && s.on ? 'сервер молчит' : s.on ? (s.stale ? 'нет свечей' : c ? c.text.split(' · ').slice(0, 3).join(' · ') : 'жду') : '';
    w.textContent = word; w.hidden = !word;
    w.className = VOL235.err > 2 && s.on || s.on && s.stale ? 'bad' : c ? 'hit' : '';
    if (VOL235.arm) w.className = '';
    dom('volr').setAttribute('aria-pressed', String(VOL235.arm));
    b.title = s.on ? (s.instrument + ' · ' + (s.say || '') + (s.call ? ' Последний раз: ' + s.call.text + '.' : '') + ' Нажмите, чтобы выключить.')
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

  // ── the voice journal (operator 23.12.2026) ──
  // «на 23.5 нажимаю кнопку, к примеру, запись … могу нажать на паузу, либо выключить». The journal is a program of its own on
  // this computer (127.0.0.1:8751); it records with this page closed too, and Ctrl+Ё does the same from any window. The page
  // only shows its state and passes the press on: neither sound nor texts come here. A dim button — the journal does not run.
  const VJ235 = { s: null, miss: 0, tm: 0, busy: false, url: 'http://127.0.0.1:8751/api/' };
  function voicePaint235() {
    const s = VJ235.miss > 1 ? null : VJ235.s, st = s ? s.state : 'none', b = dom('vjb'), p = dom('vjp'), on = st !== 'off' && st !== 'none';
    b.className = st; b.setAttribute('aria-pressed', String(on));
    b.lastChild.textContent = st === 'trouble' ? 'Нет звука' : st === 'paused' ? 'Пауза' : 'Запись';
    p.hidden = !on; p.textContent = st === 'paused' ? '▶' : '❚❚';
    p.title = st === 'paused' ? 'Писать дальше' : 'Пауза: микрофон молчит, пока не нажмёте ещё раз';
    p.setAttribute('aria-label', p.title);
    const since = s && s.since_ms ? new Date(s.since_ms).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
    b.title = !s ? 'Голосовой журнал не запущен'
      : st === 'trouble' ? 'Голосовой журнал: ' + (s.problem || 'звук не приходит') + '. Нажмите, чтобы выключить.'
      : on ? 'Голосовой журнал: ' + (st === 'paused' ? 'на паузе с ' : 'пишет с ') + since + ' · фраз сегодня ' + (s.phrases || 0) + '. Нажмите, чтобы выключить (' + (s.keys || 'клавиши заняты') + ').'
      : 'Голосовой журнал: нажмите и говорите весь день (' + (s.keys || 'клавиши заняты') + ').' + (s.problem ? ' ' + s.problem : '');
  }
  async function voiceAsk235(what) {                      // null — the state only
    try {
      const r = await fetch(VJ235.url + (what || 'status'), what ? { method: 'POST', headers: { 'X-Voice': '1' } } : { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      VJ235.s = await r.json(); VJ235.miss = 0;
    } catch (_) { VJ235.miss += what ? 2 : 1; }
    voicePaint235();
  }
  function voiceNext235() {                               // every 2 s while it answers, every 15 s while it does not run
    clearTimeout(VJ235.tm);
    VJ235.tm = setTimeout(async () => { if (document.visibilityState === 'visible') await voiceAsk235(null); voiceNext235(); }, VJ235.miss > 1 ? 15000 : 2000);
  }
  async function voicePress235(what) {
    if (VJ235.busy) return;
    VJ235.busy = true;
    try { await voiceAsk235(what); } finally { VJ235.busy = false; voiceNext235(); }
  }
  if (WIN > 1) dom('vjb').hidden = dom('vjp').hidden = true;   // two or three windows: one button, in the first
  else {
    dom('vjb').onclick = () => voicePress235(VJ235.s && VJ235.s.state !== 'off' && VJ235.miss < 2 ? 'stop' : 'record');
    dom('vjp').onclick = () => voicePress235(VJ235.s && VJ235.s.state === 'paused' ? 'record' : 'pause');
    voiceAsk235(null).then(voiceNext235);
  }

  // ── Drawing on 23.5 as in TradingView (operator 18.12: «логика нажимания кнопки мышью и управления этими рисунками …
  // чтобы она реализована была точно как в TradingView»; «эти фигуры рисовательные у меня очень примитивно сделаны»).
  // What TradingView does and this file repeats: a tool is chosen, the drawing is made by a press and a drag (or a click,
  // a move and a click), it stays selected and the tool falls back to the cursor; over a selected drawing a floating
  // toolbar (line colour with opacity, background, width, line style, settings, lock, delete, more); a right click on a
  // drawing gives its menu (Settings…, clone, copy, order, hide, lock, remove); a double click opens its settings (Style,
  // Text, Coordinates); Ctrl + drag clones; Ctrl+C / Ctrl+V, Ctrl+Z / Ctrl+Y; the last style chosen for a tool is the
  // style of its next drawing; a drawing belongs to the instrument and stands at its own date and time on every day.
  const annotationTools235 = { select: 'Выбор', ray: 'Горизонтальный луч', fib: 'Фибоначчи', box: 'Прямоугольник',
    vertical: 'Вертикаль', path: 'Траектория', gann: 'Бокс Ганна', short: 'Шорт', long: 'Лонг',
    circle: 'Круг', text: 'Текст', line: 'Линия тренда', arrow: 'Стрелка', oval: 'Овал', pen: 'Карандаш' };
  const annotationSingle235 = ['text','ray','vertical','long','short'];
  // the five buttons of 02.12 keep their order; the arrow joins next to the line (operator 18.12: «стрелы, линия»)
  const annotationButtons235 = { ray:'↦', box:'▭', circle:'○', text:'Т', line:'⟋', arrow:'↗' };
  const annotationPosition235 = q => q.type === 'long' || q.type === 'short';
  const annotationShape235 = q => ['box','circle','oval'].includes(q.type);
  const annotationLineLike235 = q => q.type === 'line' || q.type === 'arrow';
  const annotationFib235 = [0, .236, .382, .5, .618, .786, 1, 1.272, 1.618];
  // v2 (18.12): {v:2, byInst:{NQ:[drawing…]}} with absolute chart minutes (day × 1440 + ET minute of that day), so a
  // drawing made on one day stands at its own date and time on every other day of the instrument (TradingView: drawings
  // belong to the symbol). v1 (per instrument|day, minutes of that day) is read once, converted and kept as it was.
  const annotationStorage235 = 'drlab.d235.drawings.v2', annotationStorageV1235 = 'drlab.d235.drawings.v1';
  const annotationStyleKey235 = 'drlab.d235.drawstyle.v1', annotationBarKey235 = 'drlab.d235.drawbar.v1';
  const annotation235 = { byInst: {}, list: [], inst: '', off: 0, tool: 'select', scope: '', selected: null, hover: null,
    drag: null, edit: null, undo: {}, redo: {}, group: null, dialog: null, defaults: {} };
  const annotationDayMin235 = iso => Date.UTC(+iso.slice(0,4), +iso.slice(5,7)-1, +iso.slice(8,10)) / 60000;
  const annotationPoints235 = (q, f) => {
    const r = structuredClone(q);
    for (const k of ['a','b','stop','target']) if (r[k]) r[k] = f(r[k]);
    if (r.points) r.points = r.points.map(f);
    return r;
  };
  // the style a new drawing of a tool starts with when nothing was chosen yet (the look of 02–17.12: #f4c267, fill 13 %)
  function annotationBase235(type) {
    const y = '#f4c267';
    return { color: y, alpha: 1, width: type === 'text' ? 1 : 2, dash: 'solid',
      fill: { on: ['box','circle','oval'].includes(type), color: y, alpha: type === 'text' ? .85 : .13 },
      ends: { l: 'none', r: type === 'arrow' ? 'arrow' : 'none' }, extL: false, extR: false, mid: false,
      tcolor: y, tsize: type === 'text' ? 14 : 12, bold: type === 'text', italic: false,
      tv: ['box','circle','oval'].includes(type) ? 'middle' : 'top', th: 'center' };
  }
  const annotationMerge235 = (base, over) => {
    const r = structuredClone(base);
    for (const [k,v] of Object.entries(over || {})) r[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...r[k], ...v } : v;
    return r;
  };
  try { annotation235.defaults = JSON.parse(localStorage.getItem(annotationStyleKey235)) || {}; } catch (_) { /* optional */ }
  const annotationStyleFor235 = type => annotationMerge235(annotationBase235(type), annotation235.defaults[type]);
  // a drawing of any age gets a full style: v1 knew only a colour (and drew 1.5 px, fill 13 %)
  function annotationNormal235(q) {
    if (!q.style) {
      const s = annotationBase235(q.type);
      if (q.color) { s.color = s.fill.color = s.tcolor = q.color; s.width = 1.5; s.tsize = 12; }
      q.style = s;
    } else q.style = annotationMerge235(annotationBase235(q.type), q.style);
    delete q.color;
    return q;
  }
  // v1 (02–17.12, per instrument|day) moves into v2 without loss. Not only once: a drawing made later on a screen still
  // built with v1 (the operator's /23-5/ while he checks a preview of the new one) is added on the next opening; each v1
  // drawing is taken one time (its key is kept in v2.v1), so a drawing deleted here does not come back from v1.
  function annotationRead235() {
    let v2 = null;
    try { v2 = JSON.parse(localStorage.getItem(annotationStorage235)); } catch (_) { /* optional */ }
    const ok = v2 && v2.v === 2 && v2.byInst && typeof v2.byInst === 'object';
    const out = ok ? v2.byInst : {}, seen = new Set(ok && Array.isArray(v2.v1) ? v2.v1 : []);
    const have = new Set(Object.values(out).flat().map(q => q && q.id));
    let added = !ok;
    try {
      const v1 = JSON.parse(localStorage.getItem(annotationStorageV1235));
      if (v1 && typeof v1 === 'object' && !Array.isArray(v1)) for (const [key, list] of Object.entries(v1)) {
        const [inst, iso] = key.split('|');
        if (!inst || !/^\d{4}-\d\d-\d\d$/.test(iso || '') || !Array.isArray(list)) continue;
        const off = annotationDayMin235(iso);
        for (const q of list) {
          if (!q || !q.type || !q.a) continue;
          const k = key + '|' + (q.id || JSON.stringify(q.a));
          if (seen.has(k)) continue;
          seen.add(k); added = true;
          if (q.id && have.has(q.id)) continue;
          (out[inst] ||= []).push(annotationNormal235(annotationPoints235(q, p => ({ t: p.t + off, p: p.p }))));
        }
      }
    } catch (_) { /* nothing to move */ }
    annotation235.v1 = [...seen];
    if (added) try { localStorage.setItem(annotationStorage235, JSON.stringify({ v: 2, byInst: out, v1: annotation235.v1 })); } catch (_) { /* kept in memory */ }
    return out;
  }
  annotation235.byInst = annotationRead235();
  const annotationList235 = () => annotation235.list;
  const annotationSel235 = () => annotation235.selected ? annotation235.list.find(d => d.id === annotation235.selected) || null : null;
  // the working list is the instrument's drawings in minutes of the day on screen; it goes back to absolute minutes on save
  function annotationLoad235() {
    const a = annotation235, off = a.off;
    a.list = (a.byInst[a.inst] || []).map(q => annotationNormal235(annotationPoints235(q, p => ({ t: p.t - off, p: p.p }))));
    if (a.selected && !a.list.some(d => d.id === a.selected)) a.selected = null;
  }
  const annotationAbs235 = () => annotation235.list.map(q => annotationPoints235(q, p => ({ t: p.t + annotation235.off, p: p.p })));
  function annotationSave235() {
    const a = annotation235;
    if (!a.inst) return false;
    a.byInst[a.inst] = annotationAbs235();
    if (!a.byInst[a.inst].length) delete a.byInst[a.inst];
    volatilitySaved235();                                   // the Volatility rectangle may have been moved (volatility235.js)
    try { localStorage.setItem(annotationStorage235, JSON.stringify({ v: 2, byInst: a.byInst, v1: a.v1 || [] })); dom('draw235-status').textContent = ''; return true; }
    catch (_) {
      dom('draw235-status').textContent = 'Браузер не сохранил изменения.';
      dom('draw235-object-panel').hidden = false;
      dom('draw235-objects').setAttribute('aria-expanded','true');
      return false;
    }
  }
  // undo / redo (TradingView: Ctrl+Z, Ctrl+Y): the instrument's whole list before each change; one entry per gesture
  function annotationSnap235(group) {
    const a = annotation235;
    if (!a.inst) return;
    if (group && group === a.group) return;
    a.group = group || null;
    const u = (a.undo[a.inst] ||= []);
    u.push(JSON.stringify(annotationAbs235())); if (u.length > 60) u.shift();
    a.redo[a.inst] = [];
  }
  function annotationRestore235(from, to) {
    const a = annotation235, s = (from[a.inst] || []).pop();
    if (s == null) return false;
    (to[a.inst] ||= []).push(JSON.stringify(annotationAbs235()));
    a.byInst[a.inst] = JSON.parse(s); a.group = null;
    annotationLoad235(); annotationSave235(); annotationUI235(); redraw();
    return true;
  }
  function annotationChange235(fn, group) {
    annotationSnap235(group);
    fn(); annotationSave235(); annotationUI235(); redraw();
  }
  // the split screen (operator 02.12): drawings saved by another window are taken here, so this window's next save keeps them
  addEventListener('storage', e => {
    if (e.key !== annotationStorage235 && e.key !== annotationStorageV1235) return;   // v1: a window still built with v1 drew
    annotation235.byInst = annotationRead235();
    if (!annotation235.drag && !annotation235.dialog) { annotationLoad235(); annotationUI235(); redraw(); }
  });

  // ── DOM: tool buttons, the floating toolbar, a popover, the menu, the settings dialog, the object list ─────────────
  const annotationEl235 = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k,v] of Object.entries(props)) {
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el[k] = v; else el.setAttribute(k, v);
    }
    el.append(...kids.filter(Boolean)); return el;
  };
  const annotationIcon235 = {
    lock: '<svg viewBox="0 0 18 18" width="16" height="16"><rect x="4" y="8" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.2 8V6a2.8 2.8 0 0 1 5.6 0v2" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    unlock: '<svg viewBox="0 0 18 18" width="16" height="16"><rect x="4" y="8" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.2 8V6a2.8 2.8 0 0 1 5.4-1" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    trash: '<svg viewBox="0 0 18 18" width="16" height="16"><path d="M4 5.5h10M7 5.5V4h4v1.5M5.3 5.5l.7 9h6l.7-9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    gear: '<svg viewBox="0 0 18 18" width="16" height="16"><circle cx="9" cy="9" r="2.4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 2.5v2M9 13.5v2M2.5 9h2M13.5 9h2M4.4 4.4l1.4 1.4M12.2 12.2l1.4 1.4M4.4 13.6l1.4-1.4M12.2 5.8l1.4-1.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    eye: '<svg viewBox="0 0 18 18" width="16" height="16"><path d="M1.8 9s2.6-4.5 7.2-4.5S16.2 9 16.2 9s-2.6 4.5-7.2 4.5S1.8 9 1.8 9z" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="9" cy="9" r="2" fill="currentColor"/></svg>',
    eyeOff: '<svg viewBox="0 0 18 18" width="16" height="16"><path d="M1.8 9s2.6-4.5 7.2-4.5S16.2 9 16.2 9s-2.6 4.5-7.2 4.5S1.8 9 1.8 9z" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".5"/><path d="M3 15L15 3" stroke="currentColor" stroke-width="1.4"/></svg>',
    pen: '<svg viewBox="0 0 18 18" width="16" height="16"><path d="M3.5 14.5l1-3.5 7.5-7.5 2.5 2.5-7.5 7.5z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    bucket: '<svg viewBox="0 0 18 18" width="16" height="16"><path d="M3.5 8.5l5-5 5.5 5.5-5 5zM3.5 8.5h10.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M15 11.5s1.2 1.6 1.2 2.4a1.2 1.2 0 0 1-2.4 0c0-.8 1.2-2.4 1.2-2.4z" fill="currentColor"/></svg>',
  };
  const annotationDashSvg235 = (dash, w = 2) => '<svg viewBox="0 0 34 10" width="34" height="10"><line x1="2" y1="5" x2="32" y2="5" stroke="currentColor" stroke-width="' + w + '"' +
    (dash === 'dash' ? ' stroke-dasharray="6 4"' : dash === 'dot' ? ' stroke-dasharray="1.5 3" stroke-linecap="round"' : '') + '/></svg>';
  const annotationMenu235 = dom('draw235-menu'), annotationText235 = dom('draw235-text');
  const annotationBar235 = annotationEl235('div', { id: 'draw235-bar', role: 'toolbar', 'aria-label': 'Панель рисунка', hidden: '' });
  const annotationPop235 = annotationEl235('div', { id: 'draw235-pop', hidden: '' });
  const annotationDlg235 = annotationEl235('div', { id: 'draw235-dlg', role: 'dialog', 'aria-label': 'Настройки рисунка', hidden: '' });
  root.append(annotationBar235, annotationPop235, annotationDlg235);
  const annotationHideFloat235 = () => { annotationPop235.hidden = true; annotationMenu235.hidden = true; };

  // palette as in TradingView: a grey row, ten hues in shades, then the colour's opacity
  const annotationHex235 = (r,g,b) => '#' + [r,g,b].map(v => Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
  const annotationMix235 = (hex, to, k) => { const p = rgb(hex), q = rgb(to); return annotationHex235(...p.map((v,i) => v + (q[i]-v)*k)); };
  const annotationPalette235 = (() => {
    const hues = ['#F23645','#FF9800','#FFEB3B','#4CAF50','#089981','#00BCD4','#2962FF','#673AB7','#9C27B0','#E91E63'];
    const rows = [['#FFFFFF','#D1D4DC','#B2B5BE','#9598A1','#787B86','#5D606B','#434651','#2A2E39','#131722','#000000']];
    for (const k of [.8,.6,.4,.2]) rows.push(hues.map(h => annotationMix235(h,'#FFFFFF',k)));
    rows.push(hues);
    for (const k of [.3,.55]) rows.push(hues.map(h => annotationMix235(h,'#000000',k)));
    return rows;
  })();
  // a colour picker under a button: pick(hex) and alpha(0..1) change the drawing at once (live, as TradingView)
  function annotationColorPop235(anchor, get, set) {
    const group = 'color:' + Math.random();
    const cur = get();
    const grid = annotationEl235('div', { class: 'd235-pal' });
    for (const row of annotationPalette235) for (const hex of row) {
      const b = annotationEl235('button', { type: 'button', title: hex, 'data-c': hex });
      b.style.background = hex;
      if (hex.toLowerCase() === (cur.color || '').toLowerCase()) b.classList.add('on');
      b.onclick = () => { set({ color: hex }, group); annotationColorPop235(anchor, get, set); };
      grid.append(b);
    }
    const custom = annotationEl235('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(cur.color) ? cur.color : '#f4c267', 'aria-label': 'Свой цвет' });
    custom.oninput = () => set({ color: custom.value }, group);
    const pct = annotationEl235('span', { class: 'd235-pct', text: Math.round((cur.alpha ?? 1) * 100) + '%' });
    const slider = annotationEl235('input', { type: 'range', min: '0', max: '100', value: String(Math.round((cur.alpha ?? 1) * 100)), 'aria-label': 'Непрозрачность' });
    slider.oninput = () => { pct.textContent = slider.value + '%'; set({ alpha: +slider.value / 100 }, group); };
    const parts = [grid, annotationEl235('label', { class: 'd235-row' }, document.createTextNode('Свой цвет'), custom)];
    if (cur.alpha != null) parts.push(annotationEl235('div', { class: 'd235-row' }, document.createTextNode('Непрозрачность'), slider, pct));
    annotationShowPop235(anchor, parts);
  }
  function annotationShowPop235(anchor, kids) {
    annotationPop235.replaceChildren(...kids);
    annotationPop235.hidden = false;
    const r = anchor.getBoundingClientRect();
    annotationPop235.style.left = clamp(r.left, 4, innerWidth - annotationPop235.offsetWidth - 4) + 'px';
    const below = r.bottom + 4, above = r.top - annotationPop235.offsetHeight - 4;
    annotationPop235.style.top = (below + annotationPop235.offsetHeight <= innerHeight - 4 || above < 4 ? clamp(below, 4, innerHeight - annotationPop235.offsetHeight - 4) : above) + 'px';
  }
  function annotationListPop235(anchor, items, current, pick) {
    annotationShowPop235(anchor, items.map(([value, html]) => {
      const b = annotationEl235('button', { type: 'button', class: 'd235-opt' + (value === current ? ' on' : ''), html });
      b.onclick = () => { pick(value); annotationPop235.hidden = true; };
      return b;
    }));
  }
  // style edits from the toolbar and the dialog: the drawing changes, and its tool remembers it for the next drawing
  function annotationStyle235(q, patch, group) {
    annotationChange235(() => { q.style = annotationMerge235(q.style, patch); annotationRemember235(q); }, group);
  }
  function annotationRemember235(q) {
    const a = annotation235;
    a.defaults[q.type] = structuredClone(q.style);
    try { localStorage.setItem(annotationStyleKey235, JSON.stringify(a.defaults)); } catch (_) { /* optional */ }
  }

  // the floating toolbar of the selected drawing (TradingView keeps it where it was dragged; first time: top centre)
  let annotationBarPos235 = null;
  try { annotationBarPos235 = JSON.parse(localStorage.getItem(annotationBarKey235)); } catch (_) { /* optional */ }
  function annotationBarRender235() {
    const a = annotation235, q = annotationSel235();
    const show = q && !a.edit && !(a.drag && a.drag.draft);
    if (!show) { annotationBar235.hidden = true; if (!annotationPop235.hidden && !annotationDlg235.contains(annotationPop235)) annotationPop235.hidden = true; return; }
    const s = q.style, isText = q.type === 'text';
    const sw = (hex, alpha) => { const i = annotationEl235('i', { class: 'sw' }); i.style.background = rgba(hex, alpha ?? 1); return i; };
    const btn = (key, title, html, extra) => { const b = annotationEl235('button', { type: 'button', 'data-b': key, title, 'aria-label': title, html }); if (extra) b.append(extra); return b; };
    const kids = [annotationEl235('span', { class: 'grip', title: 'Перетащить панель', text: '⋮⋮' })];
    if (isText) kids.push(btn('line', 'Цвет текста', '<b class="tglyph">T</b>', sw(s.color, s.alpha)), btn('fill', 'Фон', annotationIcon235.bucket, sw(s.fill.color, s.fill.on ? s.fill.alpha : 0)),
      btn('size', 'Размер текста', String(s.tsize)));
    else {
      kids.push(btn('line', 'Цвет линии', annotationIcon235.pen, sw(s.color, s.alpha)));
      if (annotationShape235(q)) kids.push(btn('fill', 'Цвет фона', annotationIcon235.bucket, sw(s.fill.color, s.fill.on ? s.fill.alpha : 0)));
      if (!annotationPosition235(q)) kids.push(btn('width', 'Толщина линии', s.width + 'px'), btn('dash', 'Стиль линии', annotationDashSvg235(s.dash)));
    }
    kids.push(btn('settings', 'Настройки', annotationIcon235.gear), btn('lock', q.locked ? 'Открепить' : 'Закрепить', q.locked ? annotationIcon235.lock : annotationIcon235.unlock),
      btn('remove', 'Удалить', annotationIcon235.trash), btn('more', 'Ещё', '⋯'));
    annotationBar235.replaceChildren(...kids);
    annotationBar235.querySelector('[data-b=lock]').setAttribute('aria-pressed', String(Boolean(q.locked)));
    annotationBar235.hidden = false;
    const r = cv.getBoundingClientRect(), w = annotationBar235.offsetWidth, h = annotationBar235.offsetHeight;
    const left = annotationBarPos235 ? annotationBarPos235.fx * innerWidth : r.left + r.width / 2 - w / 2;
    const top = annotationBarPos235 ? annotationBarPos235.fy * innerHeight : r.top + 8;
    annotationBar235.style.left = clamp(left, 2, innerWidth - w - 2) + 'px';
    annotationBar235.style.top = clamp(top, 2, innerHeight - h - 2) + 'px';
  }
  annotationBar235.addEventListener('pointerdown', e => {
    if (!e.target.closest('.grip')) return;
    e.preventDefault();
    const r = annotationBar235.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    annotationPop235.hidden = true;
    const move = ev => {
      annotationBar235.style.left = clamp(ev.clientX - dx, 2, innerWidth - r.width - 2) + 'px';
      annotationBar235.style.top = clamp(ev.clientY - dy, 2, innerHeight - r.height - 2) + 'px';
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      const b = annotationBar235.getBoundingClientRect();
      annotationBarPos235 = { fx: b.left / innerWidth, fy: b.top / innerHeight };
      try { localStorage.setItem(annotationBarKey235, JSON.stringify(annotationBarPos235)); } catch (_) { /* optional */ }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  annotationBar235.addEventListener('click', e => {
    const b = e.target.closest('button'), q = annotationSel235();
    if (!b || !q) return;
    const k = b.dataset.b;
    if (!annotationPop235.hidden && annotationPop235.dataset.for === k) { annotationPop235.hidden = true; return; }
    annotationPop235.dataset.for = k;
    if (k === 'line') annotationColorPop235(b, () => ({ color: q.style.color, alpha: q.style.alpha }),
      (p, g) => annotationStyle235(q, { ...(p.color ? { color: p.color } : {}), ...(p.alpha != null ? { alpha: p.alpha } : {}) }, g));
    else if (k === 'fill') annotationColorPop235(b, () => ({ color: q.style.fill.color, alpha: q.style.fill.on ? q.style.fill.alpha : 0 }),
      (p, g) => {
        const f = q.style.fill;
        // a colour switches the background on; opacity 0 % switches it off and keeps the last opacity for next time
        const fill = p.color ? { on: true, color: p.color } : p.alpha > 0 ? { on: true, alpha: p.alpha } : { on: false };
        annotationStyle235(q, { fill }, g);
        if (!f.on && p.color && !(f.alpha > 0)) annotationStyle235(q, { fill: { alpha: .2 } }, g);
      });
    else if (k === 'width') annotationListPop235(b, [1,2,3,4].map(w => [w, annotationDashSvg235('solid', w) + '<span>' + w + 'px</span>']), q.style.width, w => annotationStyle235(q, { width: w }));
    else if (k === 'dash') annotationListPop235(b, [['solid','Сплошная'],['dash','Пунктир'],['dot','Точки']].map(([d,n]) => [d, annotationDashSvg235(d) + '<span>' + n + '</span>']), q.style.dash, d => annotationStyle235(q, { dash: d }));
    else if (k === 'size') annotationListPop235(b, [10,11,12,14,16,20,24,28,36].map(z => [z, '<span>' + z + '</span>']), q.style.tsize, z => annotationStyle235(q, { tsize: z }));
    else if (k === 'settings') { annotationPop235.hidden = true; annotationDialog235(q); }
    else if (k === 'lock') { annotationPop235.hidden = true; annotationChange235(() => { q.locked = !q.locked; }); }
    else if (k === 'remove') { annotationPop235.hidden = true; annotationDelete235(q.id); }
    else if (k === 'more') { annotationPop235.hidden = true; const r = b.getBoundingClientRect(); annotationMenuOpen235(q, r.left, r.bottom + 4, false); }
  });

  // the menu of a drawing (right click, or ⋯ on the toolbar)
  function annotationMenuOpen235(q, cx, cy, withSettings = true) {
    const item = (label, key, fn, cls) => { const b = annotationEl235('button', { type: 'button', role: 'menuitem', class: cls || '' },
      annotationEl235('span', { text: label }), key ? annotationEl235('kbd', { text: key }) : null);
      b.onclick = () => { annotationMenu235.hidden = true; fn(); }; return b; };
    const hr = () => annotationEl235('hr');
    const kids = [];
    if (withSettings) kids.push(item('Настройки…', '', () => annotationDialog235(q)));
    if (q.type === 'text') kids.push(item('Изменить текст', '', () => annotationEditText235(q)));
    kids.push(item('Клонировать', 'Ctrl + тянуть', () => annotationClone235(q)), item('Копировать', 'Ctrl+C', () => annotationCopy235(q)), hr(),
      item('На передний план', '', () => annotationOrder235(q, 1)), item('На задний план', '', () => annotationOrder235(q, -1)), hr(),
      item(q.locked ? 'Открепить' : 'Закрепить', '', () => annotationChange235(() => { q.locked = !q.locked; })),
      item('Скрыть', '', () => annotationChange235(() => { q.hidden = true; if (annotation235.selected === q.id) annotation235.selected = null; })), hr(),
      item('Удалить', 'Del', () => annotationDelete235(q.id), 'danger'));
    annotationMenu235.replaceChildren(...kids);
    annotationMenu235.hidden = false;
    annotationMenu235.style.left = clamp(cx, 0, innerWidth - annotationMenu235.offsetWidth - 4) + 'px';
    annotationMenu235.style.top = clamp(cy, 0, innerHeight - annotationMenu235.offsetHeight - 4) + 'px';
    annotationMenu235.querySelector('button').focus({ preventScroll: true });
  }
  function annotationNewId235() { return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); }
  // a copy a little to the right and down, as TradingView's clone (its copy can be dragged on at once)
  function annotationShifted235(q, dx = 12, dy = 12) {
    const k = annotationPoints235(q, pt => { const [x,y] = annotationPixel235(pt); return { t: V.T(x + dx), p: V.P(y + dy) }; });
    k.id = annotationNewId235(); delete k.locked; delete k.hidden;
    return k;
  }
  function annotationClone235(q) {
    const k = annotationShifted235(q);
    annotationChange235(() => { annotation235.list.push(k); annotation235.selected = k.id; });
  }
  let annotationClip235 = null;
  function annotationCopy235(q) {
    annotationClip235 = annotationPoints235(q, p => ({ t: p.t + annotation235.off, p: p.p }));
    try { localStorage.setItem('drlab.d235.drawclip.v1', JSON.stringify(annotationClip235)); } catch (_) { /* this window only */ }
  }
  function annotationPaste235() {
    let c = annotationClip235;
    try { c = JSON.parse(localStorage.getItem('drlab.d235.drawclip.v1')) || c; } catch (_) { /* this window's */ }
    if (!c || !annotation235.inst || !V) return false;
    const local = annotationNormal235(annotationPoints235(c, p => ({ t: p.t - annotation235.off, p: p.p })));
    const k = annotationShifted235(local);
    annotationChange235(() => { annotation235.list.push(k); annotation235.selected = k.id; });
    return true;
  }
  function annotationOrder235(q, dir) {
    annotationChange235(() => {
      const l = annotation235.list, i = l.indexOf(q);
      if (i < 0) return;
      l.splice(i, 1);
      if (dir > 0) l.push(q); else l.unshift(q);
    });
  }

  // the settings dialog (double click, «Настройки…», ⚙): Style · Text · Coordinates; changes show at once, «Отмена» undoes
  const annotationFmtT235 = t => {
    const abs = Math.round(t + annotation235.off), day = Math.floor(abs / 1440), m = abs - day * 1440;
    return new Date(day * 86400000).toISOString().slice(0,10) + 'T' + String(Math.floor(m / 60)).padStart(2,'0') + ':' + String(m % 60).padStart(2,'0');
  };
  const annotationParseT235 = s => {
    const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/.exec(s || '');
    return m ? annotationDayMin235(m[1]) + +m[2] * 60 + +m[3] - annotation235.off : null;
  };
  function annotationDialog235(q) {
    const a = annotation235;
    annotationFinishText235(true);
    annotationHideFloat235();
    a.dialog = { q, before: JSON.stringify(annotationAbs235()), orig: structuredClone(q), tab: a.dialog?.tab || 'style' };
    a.selected = q.id;
    annotationDialogRender235();
    annotationUI235(); redraw();
  }
  function annotationDialogClose235(ok) {
    const a = annotation235, d = a.dialog;
    if (!d) return;
    a.dialog = null; annotationDlg235.hidden = true; annotationPop235.hidden = true;
    if (!ok) {
      const i = a.list.indexOf(d.q);
      for (const k of Object.keys(d.q)) if (!(k in d.orig)) delete d.q[k];   // a key the dialog added (the text) goes too
      if (i >= 0) a.list[i] = Object.assign(d.q, structuredClone(d.orig));
    } else if (JSON.stringify(annotationAbs235()) !== d.before) {
      (a.undo[a.inst] ||= []).push(d.before); a.redo[a.inst] = []; a.group = null;
      annotationRemember235(d.q);
    }
    annotationSave235(); annotationUI235(); redraw();
  }
  function annotationDialogRender235() {
    const a = annotation235, d = a.dialog, q = d.q, s = q.style;
    const live = () => { annotationSave235(); redraw(); };
    const set = patch => { q.style = annotationMerge235(q.style, patch); live(); annotationDialogRender235(); };
    const swatch = (title, get, put) => {
      const c = get(), b = annotationEl235('button', { type: 'button', class: 'd235-sw', title, 'aria-label': title });
      b.style.setProperty('--c', rgba(c.color, c.alpha ?? 1));
      b.onclick = () => annotationColorPop235(b, get, p => { put(p); live(); const n = get(); b.style.setProperty('--c', rgba(n.color, n.alpha ?? 1)); });
      return b;
    };
    const select = (title, options, value, pick) => {
      const el = annotationEl235('select', { 'aria-label': title });
      for (const [v, label] of options) { const o = annotationEl235('option', { value: String(v), text: label }); if (String(v) === String(value)) o.selected = true; el.append(o); }
      el.onchange = () => pick(el.value); return el;
    };
    const check = (label, value, pick) => {
      const c = annotationEl235('input', { type: 'checkbox' }); c.checked = Boolean(value); c.onchange = () => pick(c.checked);
      return annotationEl235('label', { class: 'd235-chk' }, c, document.createTextNode(' ' + label));
    };
    const row = (label, ...kids) => annotationEl235('div', { class: 'd235-frow' }, annotationEl235('span', { class: 'd235-flbl', text: label }), annotationEl235('div', { class: 'd235-fval' }, ...kids));
    const widths = [1,2,3,4].map(w => [w, w + ' px']); if (!widths.some(([w]) => w === s.width)) widths.unshift([s.width, s.width + ' px']);
    const lineRow = (label) => row(label, swatch('Цвет', () => ({ color: q.style.color, alpha: q.style.alpha }), p => { q.style = annotationMerge235(q.style, p); }),
      select('Толщина', widths, s.width, v => set({ width: +v })),
      select('Стиль линии', [['solid','Сплошная'],['dash','Пунктир'],['dot','Точки']], s.dash, v => set({ dash: v })));
    const fillRow = (label) => row(label, check('', s.fill.on, v => set({ fill: { on: v } })),
      swatch('Цвет фона', () => ({ color: q.style.fill.color, alpha: q.style.fill.alpha }), p => { q.style = annotationMerge235(q.style, { fill: { ...p, on: true } }); }));
    const textBlock = () => {
      const isText = q.type === 'text';
      const ta = annotationEl235('textarea', { rows: '3', 'aria-label': 'Текст', placeholder: 'Текст' });
      ta.value = isText ? (q.text || '') : (q.label || '');
      ta.oninput = () => { if (isText) { if (ta.value.trim()) q.text = ta.value; } else q.label = ta.value; live(); };
      const bold = annotationEl235('button', { type: 'button', class: 'd235-tog', 'aria-pressed': String(Boolean(s.bold)), html: '<b>Ж</b>', title: 'Жирный' });
      bold.onclick = () => set({ bold: !q.style.bold });
      const ital = annotationEl235('button', { type: 'button', class: 'd235-tog', 'aria-pressed': String(Boolean(s.italic)), html: '<i>К</i>', title: 'Курсив' });
      ital.onclick = () => set({ italic: !q.style.italic });
      const out = [row('Текст', isText ? swatch('Цвет текста', () => ({ color: q.style.color, alpha: q.style.alpha }), p => { q.style = annotationMerge235(q.style, p); })
        : swatch('Цвет текста', () => ({ color: q.style.tcolor, alpha: null }), p => { if (p.color) q.style = annotationMerge235(q.style, { tcolor: p.color }); }),
        select('Размер', [10,11,12,14,16,20,24,28,36].map(z => [z, String(z)]), s.tsize, v => set({ tsize: +v })), bold, ital), ta];
      if (annotationShape235(q)) out.push(row('Положение', select('По вертикали', [['top','Сверху'],['middle','Посередине'],['bottom','Снизу']], s.tv, v => set({ tv: v })),
        select('По горизонтали', [['left','Слева'],['center','По центру'],['right','Справа']], s.th, v => set({ th: v }))));
      else if (!isText) out.push(row('Положение', select('Над или под линией', [['top','Над линией'],['bottom','Под линией']], s.tv === 'bottom' ? 'bottom' : 'top', v => set({ tv: v })),
        select('Вдоль линии', [['left','В начале'],['center','По центру'],['right','В конце']], s.th, v => set({ th: v }))));
      return out;
    };
    let body = [];
    if (d.tab === 'style') {
      if (q.type === 'text') body = [...textBlock(), fillRow('Фон')];
      else {
        body.push(lineRow(annotationShape235(q) ? 'Граница' : 'Линия'));
        if (annotationShape235(q)) body.push(fillRow('Фон'));
        if (q.type === 'box') body.push(row('', check('Средняя линия', s.mid, v => set({ mid: v })), check('Продлить влево', s.extL, v => set({ extL: v })), check('Продлить вправо', s.extR, v => set({ extR: v }))));
        if (annotationLineLike235(q)) {
          body.push(row('Концы линии', select('Начало', [['none','Начало: обычное'],['arrow','Начало: стрелка']], s.ends.l, v => set({ ends: { l: v } })),
            select('Конец', [['none','Конец: обычный'],['arrow','Конец: стрелка']], s.ends.r, v => set({ ends: { r: v } }))));
          body.push(row('', check('Продлить влево', s.extL, v => set({ extL: v })), check('Продлить вправо', s.extR, v => set({ extR: v }))));
        }
      }
    } else if (d.tab === 'text') body = textBlock();
    else {
      const keys = annotationPosition235(q) ? ['a','b'] : annotationSingle235.includes(q.type) ? ['a'] : q.points ? [] : ['a','b'];
      if (!keys.length) body.push(annotationEl235('p', { class: 'd235-note', text: 'Точки траектории меняются мышью на графике.' }));
      keys.forEach((k, i) => {
        const price = annotationEl235('input', { type: 'number', step: 'any', value: String(+q[k].p.toFixed(2)), 'aria-label': 'Цена ' + (i+1) });
        price.onchange = () => { const v = parseFloat(price.value); if (isFinite(v)) { q[k] = { ...q[k], p: v }; live(); } };
        const time = annotationEl235('input', { type: 'datetime-local', step: '60', value: annotationFmtT235(q[k].t), 'aria-label': 'Время ' + (i+1) });
        time.onchange = () => { const t = annotationParseT235(time.value); if (t != null) { q[k] = { ...q[k], t }; live(); } };
        body.push(row('Точка ' + (i+1), annotationEl235('span', { class: 'd235-sub', text: 'Цена' }), price, annotationEl235('span', { class: 'd235-sub', text: 'Время' }), time));
      });
      if (annotationPosition235(q)) for (const [k, n] of [['target','Цель'],['stop','Стоп']]) {
        const price = annotationEl235('input', { type: 'number', step: 'any', value: String(+q[k].p.toFixed(2)), 'aria-label': n });
        price.onchange = () => { const v = parseFloat(price.value); if (isFinite(v)) { q[k] = { ...q[k], p: v }; live(); } };
        body.push(row(n, price));
      }
    }
    const tabs = [['style','Стиль'], ...(q.type !== 'text' && !annotationPosition235(q) && q.type !== 'fib' && q.type !== 'gann' ? [['text','Текст']] : []), ['coords','Координаты']];
    if (!tabs.some(([t]) => t === d.tab)) d.tab = 'style';
    const head = annotationEl235('div', { class: 'd235-head' }, annotationEl235('strong', { text: annotationTools235[q.type] || 'Рисунок' }),
      annotationEl235('button', { type: 'button', class: 'd235-x', 'aria-label': 'Закрыть', text: '×', onclick: () => annotationDialogClose235(false) }));
    const tabBar = annotationEl235('div', { class: 'd235-tabs', role: 'tablist' }, ...tabs.map(([t, n]) => annotationEl235('button', { type: 'button', role: 'tab',
      'aria-selected': String(t === d.tab), text: n, onclick: () => { d.tab = t; annotationPop235.hidden = true; annotationDialogRender235(); } })));
    const tpl = annotationEl235('button', { type: 'button', class: 'd235-tpl', text: 'Шаблон ▾' });
    tpl.onclick = () => annotationListPop235(tpl, [['save','Сохранить как стиль по умолчанию'],['reset','Стандартный стиль']], null, v => {
      if (v === 'save') annotationRemember235(q);
      else { q.style = annotationBase235(q.type); live(); annotationDialogRender235(); }
    });
    const foot = annotationEl235('div', { class: 'd235-foot' }, tpl, annotationEl235('span', { class: 'sp' }),
      annotationEl235('button', { type: 'button', text: 'Отмена', onclick: () => annotationDialogClose235(false) }),
      annotationEl235('button', { type: 'button', class: 'ok', text: 'Ок', onclick: () => annotationDialogClose235(true) }));
    const wasHidden = annotationDlg235.hidden;
    annotationDlg235.replaceChildren(head, tabBar, annotationEl235('div', { class: 'd235-body' }, ...body), foot);
    annotationDlg235.hidden = false;
    if (wasHidden) {
      annotationDlg235.style.left = Math.max(4, (innerWidth - annotationDlg235.offsetWidth) / 2) + 'px';
      annotationDlg235.style.top = Math.max(4, (innerHeight - annotationDlg235.offsetHeight) / 3) + 'px';
      annotationDlg235.querySelector('[role=tab][aria-selected=true]')?.focus({ preventScroll: true });
    }
  }
  annotationDlg235.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!annotationPop235.hidden) annotationPop235.hidden = true; else annotationDialogClose235(false); }
    else if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') { e.preventDefault(); e.target.blur?.(); annotationDialogClose235(true); }
  });
  annotationDlg235.addEventListener('pointerdown', e => {
    if (!e.target.closest('.d235-head') || e.target.closest('button')) return;
    e.preventDefault();
    const r = annotationDlg235.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = ev => { annotationDlg235.style.left = clamp(ev.clientX - dx, 0, innerWidth - r.width) + 'px'; annotationDlg235.style.top = clamp(ev.clientY - dy, 0, innerHeight - 40) + 'px'; };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });

  // the object list («Объекты»): every drawing of the instrument, with its eye, lock and ×
  const annotationName235 = q => {
    const base = q.type === 'text' ? '«' + q.text + '»' : annotationTools235[q.type] || q.type;
    if (!q.a) return base;
    const t = annotationFmtT235(q.a.t);
    return base + ' · ' + t.slice(8,10) + '.' + t.slice(5,7) + ' ' + t.slice(11,16);
  };
  function annotationUI235() {
    const a = annotation235;
    volatilityTool235();
    for (const b of dom('draw235-tools').children) b.setAttribute('aria-pressed', String(a.tool === b.dataset.draw));
    annotationBarRender235();
    if (dom('draw235-object-panel').hidden) return;
    const list = annotationList235();
    dom('draw235-count').textContent = 'Объекты · ' + list.length;
    dom('draw235-list').replaceChildren(...[...list].reverse().map(q => {
      const row = annotationEl235('div', { class: q.hidden ? 'off' : '' });
      const pick = annotationEl235('button', { type: 'button', text: annotationName235(q), 'data-pick': q.id, 'aria-pressed': String(q.id === a.selected) });
      const eye = annotationEl235('button', { type: 'button', 'data-eye': q.id, title: q.hidden ? 'Показать' : 'Скрыть', 'aria-label': (q.hidden ? 'Показать ' : 'Скрыть ') + pick.textContent, html: q.hidden ? annotationIcon235.eyeOff : annotationIcon235.eye });
      const lock = annotationEl235('button', { type: 'button', 'data-lock': q.id, title: q.locked ? 'Открепить' : 'Закрепить', 'aria-pressed': String(Boolean(q.locked)), html: q.locked ? annotationIcon235.lock : annotationIcon235.unlock });
      const del = annotationEl235('button', { type: 'button', 'data-remove': q.id, text: '×', 'aria-label': 'Удалить ' + pick.textContent });
      row.append(pick, eye, lock, del); return row;
    }));
  }
  // operator 09.12: «инструмент линия работает только в том окне, в котором он … горит активным, а не кросс-оконный»:
  // the chosen drawing tool is one for every 23.5 window and tab (the cursor's channel): picked in ES, it draws in YM
  // or NQ at once; once a drawing is finished (the tool falls back to «select») it falls back everywhere. The drawings
  // themselves stay with their own instrument.
  const annotationTell235 = tool => { try { if (XBC) XBC.postMessage({ drlab235: 'dtool', tool }); } catch (_) { /* optional */ } };
  if (XBC) XBC.addEventListener('message', e => {
    const m = e.data;
    if (!m || m.drlab235 !== 'dtool' || !annotationTools235[m.tool] || annotation235.tool === m.tool) return;
    if (annotation235.drag) return;   // this window is in the middle of its own drawing
    annotationHideFloat235();
    annotation235.tool = m.tool; annotation235.selected = null; annotationUI235(); redraw();
  });
  function annotationTool235(tool) {
    annotationHideFloat235();
    annotation235.tool = tool; annotation235.drag = null; annotation235.selected = null;
    cv.style.cursor = 'crosshair'; annotationUI235(); redraw();
    annotationTell235(tool);
  }
  for (const [id, symbol] of Object.entries(annotationButtons235)) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = symbol; b.dataset.draw = id;
    b.title = annotationTools235[id]; b.setAttribute('aria-label', b.title);
    b.onclick = () => annotationTool235(annotation235.tool === id ? 'select' : id);
    dom('draw235-tools').append(b);
  }
  dom('draw235-objects').onclick = () => {
    const list = dom('draw235-object-panel');
    list.hidden = !list.hidden;
    dom('draw235-objects').setAttribute('aria-expanded', String(!list.hidden));
    annotationUI235();
  };
  dom('draw235-list').onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    const q = annotationList235().find(d => d.id === (t.dataset.pick || t.dataset.eye || t.dataset.lock || t.dataset.remove));
    if (!q) return;
    if (t.dataset.pick) {
      annotation235.tool = 'select'; annotation235.drag = null;
      annotation235.selected = q.hidden ? null : q.id; annotationUI235(); redraw();
    }
    else if (t.dataset.eye) annotationChange235(() => { q.hidden = !q.hidden; if (q.hidden && annotation235.selected === q.id) annotation235.selected = null; });
    else if (t.dataset.lock) annotationChange235(() => { q.locked = !q.locked; });
    else if (t.dataset.remove) annotationDelete235(q.id);
  };
  function annotationDelete235(id) {
    const a = annotation235;
    annotationHideFloat235();
    annotationChange235(() => {
      a.list = a.list.filter(d => d.id !== id);
      if (a.selected === id) a.selected = null;
    });
  }
  document.addEventListener('pointerdown', e => {
    if (!annotationMenu235.contains(e.target)) annotationMenu235.hidden = true;
    if (!annotationPop235.contains(e.target) && !e.target.closest?.('#draw235-bar button, .d235-sw, .d235-tpl')) annotationPop235.hidden = true;
  });

  // ── geometry and drawing on the canvas ───────────────────────────────────────────────────────────────────────────
  const annotationPixel235 = a => [V.X(a.t), V.Y(a.p)];
  const annotationPoint235 = (x,y) => ({ t: V.T(clamp(x,0,V.plot.w)), p: V.P(clamp(y,0,V.plot.h)) });
  const annotationInside235 = (x,y) => V && x >= 0 && x < V.plot.w && y >= 0 && y < V.plot.h-(V.stripOn ? V.bandOv || 0 : 0);
  // a segment carried on to the edges of the chart (extend left / right of a trend line, as TradingView)
  function annotationExtend235(x,y,u,v,left,right) {
    const dx = u-x, dy = v-y, far = (V.plot.w + V.plot.h) * 4 / (Math.hypot(dx,dy) || 1);
    if (!dx && !dy) return [x,y,u,v];
    return [left ? x - dx*far : x, left ? y - dy*far : y, right ? u + dx*far : u, right ? v + dy*far : v];
  }
  function annotationLines235(q, a, b) {
    const [x,y] = a, [u,v] = b;
    if (q.type === 'ray') return [[x,y,V.plot.w,y]];
    if (q.type === 'vertical') return [[x,0,x,V.plot.h]];
    if (q.type === 'fib') return annotationFib235.map(f => [Math.min(x,u),y+(v-y)*f,q.extend ? V.plot.w : Math.max(x,u),y+(v-y)*f,f]);
    if (q.type === 'gann') return [0,.25,.5,.75,1].flatMap(f => [
      [x,y+(v-y)*f,u,y+(v-y)*f], [x+(u-x)*f,y,x+(u-x)*f,v],
    ]);
    if (q.type === 'pen' || q.type === 'path') {
      const p = q.points.map(annotationPixel235);
      return p.slice(1).map(([j,k],i) => [...p[i],j,k]);
    }
    if (annotationLineLike235(q)) return [annotationExtend235(x,y,u,v,q.style?.extL,q.style?.extR)];
    return [[x,y,u,v]];
  }
  function annotationAnchors235(q) {
    if (q.type === 'pen') return [];
    if (q.type === 'path') return q.points.map((point,index) => [index,point]);
    const keys = annotationPosition235(q) ? ['a','b','stop','target'] :
      annotationSingle235.includes(q.type) ? ['a'] : ['a','b'];
    return keys.map(key => [key,q[key]]);
  }
  // operator 03.12: «полностью как в TradingView». The handles a drawing offers, in screen pixels, with the cursor each
  // shows: a rectangle has eight (four corners, four middles of the sides — a middle moves one side only); a circle has its
  // centre (drags the whole circle) and the point on its edge (drags the radius, the centre stays); a line its two ends;
  // a ray its point. k = what the handle moves: an anchor name, a path index, or {x, y} = which point's time / price.
  function annotationHandles235(q) {
    if (q.type === 'box' || q.type === 'oval') {
      const [xa,ya] = annotationPixel235(q.a), [xb,yb] = annotationPixel235(q.b), xm = (xa+xb)/2, ym = (ya+yb)/2;
      const diag = (x,y) => (x-xm)*(y-ym) > 0 ? 'nwse-resize' : 'nesw-resize';
      return [
        {k:{x:'a',y:'a'},x:xa,y:ya,cur:diag(xa,ya)}, {k:{x:'b',y:'b'},x:xb,y:yb,cur:diag(xb,yb)},
        {k:{x:'a',y:'b'},x:xa,y:yb,cur:diag(xa,yb)}, {k:{x:'b',y:'a'},x:xb,y:ya,cur:diag(xb,ya)},
        {k:{x:null,y:'a'},x:xm,y:ya,cur:'ns-resize'}, {k:{x:null,y:'b'},x:xm,y:yb,cur:'ns-resize'},
        {k:{x:'a',y:null},x:xa,y:ym,cur:'ew-resize'}, {k:{x:'b',y:null},x:xb,y:ym,cur:'ew-resize'}];
    }
    return annotationAnchors235(q).map(([k,point]) => {
      const [x,y] = annotationPixel235(point);
      return {k,x,y,cur: q.type === 'circle' && k === 'a' ? 'move' : 'pointer'};
    });
  }
  const annotationHandleAt235 = (q,x,y) => q && !q.hidden ? annotationHandles235(q).find(h => Math.hypot(h.x-x,h.y-y) <= 8) : null;
  // what the mouse is over (TradingView: the handles show on hover, the cursor tells what a press will do)
  function annotationHover235(x,y) {
    const a = annotation235;
    if (a.drag) return null;
    if (!a.scope || !annotationInside235(x,y)) { if (a.hover) { a.hover = null; redraw(); } return null; }
    if (a.tool !== 'select') return 'crosshair';
    const sel = annotationSel235();
    let h = annotationHandleAt235(sel,x,y), q = h ? sel : null;
    if (!q) { q = annotationAt235(x,y) || null; h = annotationHandleAt235(q,x,y); }
    const id = q ? q.id : null;
    if (id !== a.hover) { a.hover = id; redraw(); }
    if (q && q.locked) return 'default';
    return h ? h.cur : q ? 'pointer' : null;
  }
  const annotationFont235 = s => (s.italic ? 'italic ' : '') + (s.bold ? '600 ' : '400 ') + s.tsize + 'px ' + FONT;
  function annotationDash235(c, s) {
    const w = s.width;
    c.lineCap = s.dash === 'dot' ? 'round' : 'butt';
    c.setLineDash(s.dash === 'dash' ? [w*4+2, w*3+1] : s.dash === 'dot' ? [0.1, w*2+2] : []);
  }
  // TradingView's line end «arrow»: an open head of two strokes at that end
  function annotationArrow235(c, x0,y0,x1,y1, w) {
    const ang = Math.atan2(y1-y0, x1-x0), len = 10 + w * 3;   // longer than the handle's circle, so it shows while selected
    c.save(); c.setLineDash([]); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x1 - len*Math.cos(ang - .45), y1 - len*Math.sin(ang - .45)); c.lineTo(x1, y1);
    c.lineTo(x1 - len*Math.cos(ang + .45), y1 - len*Math.sin(ang + .45));
    c.stroke(); c.restore();
  }
  function annotationTextLines235(c, lines, x, y, align, baseline, s, color, halo) {
    c.font = annotationFont235(s); c.textAlign = align; c.textBaseline = 'alphabetic';
    const lh = Math.round(s.tsize * 1.25), n = lines.length;
    const top = baseline === 'top' ? y + s.tsize : baseline === 'middle' ? y - (n-1) * lh / 2 + s.tsize * .35 : y - (n-1) * lh;
    lines.forEach((t, i) => {
      if (halo) { c.lineWidth = 3; c.strokeStyle = C.bg; c.setLineDash([]); c.strokeText(t, x, top + i*lh); }
      c.fillStyle = color; c.fillText(t, x, top + i*lh);
    });
  }
  function annotationLabel235(c, q, a, b) {
    const s = q.style, text = (q.label || '').trim();
    if (!text) return;
    const lines = text.split('\n');
    if (annotationShape235(q)) {
      let x0, x1, y0, y1;
      if (q.type === 'circle') { const r = Math.hypot(b[0]-a[0], b[1]-a[1]); x0 = a[0]-r; x1 = a[0]+r; y0 = a[1]-r; y1 = a[1]+r; }
      else { x0 = Math.min(a[0],b[0]); x1 = Math.max(a[0],b[0]); y0 = Math.min(a[1],b[1]); y1 = Math.max(a[1],b[1]); }
      const pad = 5, x = s.th === 'left' ? x0 + pad : s.th === 'right' ? x1 - pad : (x0 + x1) / 2;
      const y = s.tv === 'top' ? y0 + pad : s.tv === 'bottom' ? y1 - pad : (y0 + y1) / 2;
      annotationTextLines235(c, lines, x, y, s.th === 'left' ? 'left' : s.th === 'right' ? 'right' : 'center', s.tv, s, s.tcolor, false);
      return;
    }
    // along a line (ray: along its horizontal), above or below it, read left to right
    const [x0,y0] = a, [x1,y1] = q.type === 'ray' ? [V.plot.w, a[1]] : b;
    const f = s.th === 'left' ? 0 : s.th === 'right' ? 1 : .5;
    let ang = Math.atan2(y1-y0, x1-x0); const flip = Math.abs(ang) > Math.PI/2; if (flip) ang += Math.PI;
    const px = x0 + (x1-x0)*f, py = y0 + (y1-y0)*f;
    const align = s.th === 'center' ? 'center' : (s.th === 'left') !== flip ? 'left' : 'right';
    c.save(); c.translate(px, py); c.rotate(ang);
    const dx = align === 'left' ? 6 : align === 'right' ? -6 : 0;
    annotationTextLines235(c, lines, dx, s.tv === 'bottom' ? 4 : -5, align, s.tv === 'bottom' ? 'top' : 'bottom', s, s.tcolor, true);
    c.restore();
  }
  function drawAnnotations235(c, ctx) {
    const a = annotation235, scope = ctx.D?.iso ? A.inst + '|' + ctx.D.iso : '';
    if (a.scope !== scope) {
      a.scope = scope; a.selected = a.drag = a.edit = null; a.hover = null;
      if (a.dialog) { a.dialog = null; annotationDlg235.hidden = true; }
      a.inst = scope ? A.inst : ''; a.off = scope ? annotationDayMin235(ctx.D.iso) : 0;
      annotationLoad235();
      annotationMenu235.hidden = annotationText235.hidden = annotationPop235.hidden = true; annotationUI235();
    }
    if (!scope) return;
    c.save();
    c.beginPath(); c.rect(0, 0, V.plot.w, V.plot.h); c.clip();    // TradingView: drawings stay inside the pane
    for (const q of [...annotationList235(), ...(a.drag?.draft ? [a.drag.draft] : [])]) {
      if (q.hidden || q.id === a.edit?.q.id) continue;
      const s = q.style, active = a.selected === q.id, p = annotationPixel235(q.a), b = annotationPixel235(q.b || q.a);
      const [x,y] = p, [u,v] = b, line = rgba(s.color, s.alpha ?? 1);
      c.strokeStyle = line; c.fillStyle = line; c.lineWidth = s.width; c.lineJoin = 'miter';
      annotationDash235(c, s);
      if (q.type === 'text') {
        const lines = String(q.text || '').split('\n');
        if (s.fill.on) {
          c.font = annotationFont235(s);
          const w = Math.max(...lines.map(t => c.measureText(t).width)), lh = Math.round(s.tsize * 1.25);
          c.fillStyle = rgba(s.fill.color, s.fill.alpha); c.fillRect(x, y - lh * lines.length - 4, w + 10, lh * lines.length + 6);
        }
        annotationTextLines235(c, lines, x + 5, y - 3, 'left', 'bottom', s, line, !s.fill.on);
      } else if (annotationPosition235(q)) {
        c.setLineDash([]);
        for (const [point,color] of [[q.target,'#52ba8b'],[q.stop,'#e3737f']]) {
          const [,edge] = annotationPixel235(point);
          c.fillStyle = color; c.globalAlpha = .23; c.fillRect(x,y,u-x,edge-y); c.globalAlpha = 1;
          c.fillRect(Math.min(x,u),edge,Math.abs(u-x),1);
        }
        c.fillStyle = line; c.fillRect(Math.min(x,u),y,Math.abs(u-x),1);
        if (active) {
          const risk = Math.abs(q.a.p-q.stop.p), reward = Math.abs(q.target.p-q.a.p);
          c.font = '600 12px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'bottom';
          if (risk > 0) c.fillText('R:R ' + (reward/risk).toFixed(2),Math.min(x,u)+4,y-4);
        }
      } else if (annotationShape235(q)) {
        c.beginPath();
        if (q.type === 'box') {
          const x0 = s.extL ? -10 : Math.min(x,u), x1 = s.extR ? V.plot.w + 10 : Math.max(x,u);
          c.rect(x0, Math.min(y,v), x1 - x0, Math.abs(v-y));
        }
        else if (q.type === 'circle') c.arc(x,y,Math.hypot(u-x,v-y),0,2*Math.PI);
        else c.ellipse((x+u)/2,(y+v)/2,Math.abs(u-x)/2,Math.abs(v-y)/2,0,0,2*Math.PI);
        if (s.fill.on) { c.fillStyle = rgba(s.fill.color, s.fill.alpha); c.fill(); }
        if (s.width > 0) c.stroke();
        if (q.type === 'box' && s.mid) {
          const x0 = s.extL ? 0 : Math.min(x,u), x1 = s.extR ? V.plot.w : Math.max(x,u), ym = (y+v)/2;
          c.save(); c.setLineDash([4,4]); c.lineWidth = 1; c.beginPath(); c.moveTo(x0, ym); c.lineTo(x1, ym); c.stroke(); c.restore();
        }
        annotationLabel235(c, q, p, b);
      } else {
        const labelY = [];
        for (const [x1,y1,x2,y2,f] of annotationLines235(q,p,b)) {
          c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
          if (f != null && labelY.every(y => Math.abs(y-y1) >= 11)) {
            labelY.push(y1); c.font = '10px ' + FONT; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(String(f),Math.max(x1+3,3),y1-2);
          }
        }
        if (annotationLineLike235(q) && Math.hypot(u-x, v-y) > 1) {
          if (s.ends.r === 'arrow' && !s.extR) annotationArrow235(c, x,y,u,v, s.width);
          if (s.ends.l === 'arrow' && !s.extL) annotationArrow235(c, u,v,x,y, s.width);
        }
        if (annotationLineLike235(q) || q.type === 'ray') annotationLabel235(c, q, p, b);
      }
      // round handles, as TradingView's: full on the selected drawing, fainter on the one under the mouse
      if ((active || a.hover === q.id) && q.id !== a.drag?.draft?.id) for (const h of annotationHandles235(q)) {
        c.setLineDash([]);
        c.beginPath(); c.arc(h.x,h.y,4.5,0,2*Math.PI); c.fillStyle = C.bg; c.fill();
        c.lineWidth = 1.5; c.strokeStyle = q.locked ? 'rgba(160,168,180,.8)' : rgba(s.color, active ? 1 : 0.6); c.stroke();
      }
    }
    c.restore();
  }
  function annotationHit235(q,x,y) {
    if (q.hidden) return false;
    const s = q.style, [a,b] = [annotationPixel235(q.a),annotationPixel235(q.b || q.a)];
    const [u,v] = a, [w,h] = b, near = 5 + (s.width || 1) / 2;
    if (annotationPosition235(q)) {
      const levels = [q.stop,q.target].map(point => annotationPixel235(point)[1]);
      return x >= Math.min(u,w)-4 && x <= Math.max(u,w)+4 && y >= Math.min(...levels)-4 && y <= Math.max(...levels)+4;
    }
    if (q.type === 'box') {
      const x0 = s.extL ? 0 : Math.min(u,w), x1 = s.extR ? V.plot.w : Math.max(u,w), y0 = Math.min(v,h), y1 = Math.max(v,h);
      const inBox = x >= x0-near && x <= x1+near && y >= y0-near && y <= y1+near;
      // TradingView: a rectangle with a background is taken anywhere inside, without one only at its border
      if (!inBox) return false;
      if (s.fill.on || (q.label || '').trim()) return true;
      return Math.abs(x-x0) <= near || Math.abs(x-x1) <= near || Math.abs(y-y0) <= near || Math.abs(y-y1) <= near;
    }
    if (q.type === 'gann') return x >= Math.min(u,w)-4 && x <= Math.max(u,w)+4 && y >= Math.min(v,h)-4 && y <= Math.max(v,h)+4;
    if (q.type === 'circle') {
      const r = Math.hypot(w-u,h-v), d = Math.hypot(x-u,y-v);
      return s.fill.on || (q.label || '').trim() ? d <= r + near : Math.abs(d - r) <= near;
    }
    if (q.type === 'oval') {
      const rx = Math.abs(w-u)/2, ry = Math.abs(h-v)/2, cx = (u+w)/2, cy = (v+h)/2;
      const out = ((x-cx)/(rx+near))**2 + ((y-cy)/(ry+near))**2 <= 1;
      if (s.fill.on || (q.label || '').trim()) return out;
      return out && ((x-cx)/Math.max(1,rx-near))**2 + ((y-cy)/Math.max(1,ry-near))**2 >= 1;
    }
    if (q.type === 'text') {
      g2.save(); g2.font = annotationFont235(s);
      const lines = String(q.text || '').split('\n'), width = Math.max(...lines.map(t => g2.measureText(t).width)); g2.restore();
      const lh = Math.round(s.tsize * 1.25);
      return x >= u-5 && x <= u+width+12 && y >= v-lh*lines.length-6 && y <= v+5;
    }
    return annotationLines235(q,a,b).some(([x0,y0,x1,y1]) => {
      const dx=x1-x0, dy=y1-y0, k=clamp(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(x-x0-k*dx,y-y0-k*dy)<Math.max(7, near);
    });
  }
  const annotationAt235 = (x,y) => annotationInside235(x,y) &&
    [...annotationList235()].reverse().find(q => annotationHit235(q,x,y));

  // ── the mouse and the keyboard ───────────────────────────────────────────────────────────────────────────────────
  function annotationContext235(e,x,y) {
    const q = annotationAt235(x,y);
    if (!q) return false;
    e.preventDefault();
    annotationFinishText235(true);
    annotation235.tool = 'select'; annotation235.drag = null; annotation235.selected = q.id;
    annotationUI235(); redraw();
    annotationPop235.hidden = true;
    annotationMenuOpen235(q, e.clientX, e.clientY);
    return true;
  }
  function annotationDown235(x,y,e) {
    const a = annotation235;
    if (!a.scope || !annotationInside235(x,y)) return false;
    if (a.dialog) annotationDialogClose235(true);
    annotationFinishText235(true);
    annotationHideFloat235();
    const p = annotationPoint235(x,y);
    if (a.tool === 'select') {
      // a handle of the selected drawing first, then a handle or the body of the drawing under the mouse (TradingView:
      // a handle shown on hover can be dragged at once, without selecting first)
      const prior = annotationSel235();
      let hnd = annotationHandleAt235(prior,x,y), q = hnd ? prior : null;
      if (!q) { const under = annotationAt235(x,y) || annotationList235().find(d => d.id === a.hover && annotationHandleAt235(d,x,y)); hnd = annotationHandleAt235(under,x,y); q = under || null; }
      const anchor = hnd ? hnd.k : undefined;
      if (!q && !a.selected) return false;
      // TradingView: Ctrl (⌘) + drag makes a copy and drags the copy; the original stays where it was
      let clone = false;
      if (q && !hnd && (e?.ctrlKey || e?.metaKey)) {
        const k = annotationPoints235(q, pt => ({ ...pt })); k.id = annotationNewId235(); delete k.locked; delete k.hidden;
        annotationSnap235(); a.list.push(k); q = k; clone = true;
      }
      a.selected = q?.id || null;
      if (q) a.drag = { q, x, y, start:p, anchor, original:structuredClone(q), before: clone ? null : JSON.stringify(annotationAbs235()), clone };
      annotationUI235(); redraw(); return Boolean(q);
    }
    if (a.drag?.waiting) { a.drag.waiting = false; return true; }
    const type = a.tool;
    a.drag = { x, y, draft: { id: annotationNewId235(), type, a: p, b: p, style: annotationStyleFor235(type) } };
    annotationUI235();
    return true;
  }
  function annotationMove235(x,y,shiftKey) {
    const d = annotation235.drag;
    if (!d) return false;
    const p = annotationPoint235(x,y);
    if (d.draft) {
      const q = d.draft;
      const [left,top] = annotationPixel235(q.a), dx = x-left, dy = y-top;
      if (shiftKey && q.type === 'box') {
        const side = Math.min(Math.abs(dx),Math.abs(dy));
        q.b = annotationPoint235(left+Math.sign(dx)*side,top+Math.sign(dy)*side);
      } else if (shiftKey && annotationLineLike235(q)) {
        const angle = Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4, length = Math.hypot(dx,dy);
        q.b = annotationPoint235(left+Math.cos(angle)*length,top+Math.sin(angle)*length);
      } else q.b = p;
    } else {
      if (d.q.locked) { cv.style.cursor = 'not-allowed'; return true; }   // TradingView: a locked drawing does not move
      if (!d.moved && Math.hypot(x-d.x,y-d.y)<2) return true;
      d.moved = true;
      const shift = a => ({t:a.t+p.t-d.start.t,p:a.p+p.p-d.start.p});
      cv.style.cursor = d.anchor == null ? 'move' : (annotationHandles235(d.q).find(h => JSON.stringify(h.k) === JSON.stringify(d.anchor))?.cur || 'move');
      if (typeof d.anchor === 'number') d.q.points[d.anchor] = p;
      // a side or corner of a rectangle: only the time and / or price that handle owns
      else if (d.anchor && typeof d.anchor === 'object') {
        if (d.anchor.x) d.q[d.anchor.x] = { ...d.q[d.anchor.x], t: p.t };
        if (d.anchor.y) d.q[d.anchor.y] = { ...d.q[d.anchor.y], p: p.p };
      }
      // the centre of a circle carries the whole circle (TradingView), its edge point the radius
      else if (d.anchor === 'a' && d.q.type === 'circle') { d.q.a = shift(d.original.a); d.q.b = shift(d.original.b); }
      else if (d.anchor && annotationPosition235(d.q)) {
        const q = d.q;
        if (d.anchor === 'b') {
          q.b.t = q.stop.t = q.target.t = p.t;
        } else if (d.anchor === 'a') {
          q.a = p; q.b.p = p.p;
          q.stop.p = d.original.stop.p+p.p-d.original.a.p;
          q.target.p = d.original.target.p+p.p-d.original.a.p;
        } else if ((p.p-q.a.p)*(d.original[d.anchor].p-d.original.a.p) > 0) q[d.anchor].p = p.p;
      } else if (d.anchor) d.q[d.anchor] = p;
      else {
        d.q.a = shift(d.original.a); if (d.original.b) d.q.b = shift(d.original.b);
        if (d.original.points) d.q.points = d.original.points.map(shift);
        if (d.original.stop) { d.q.stop = shift(d.original.stop); d.q.target = shift(d.original.target); }
      }
    }
    redraw(); return true;
  }
  function annotationCommit235(q) {
    const a = annotation235;
    if (!a.inst) return;
    const was = a.tool, vol = VOL235.arm && was === 'box' && q.type === 'box';
    if (!q.style) q.style = annotationStyleFor235(q.type);
    annotationNormal235(q);
    q.id ||= annotationNewId235();
    a.drag = null; a.tool = 'select';
    annotationChange235(() => { a.list.push(q); a.selected = q.id; });
    if (was !== 'select') annotationTell235('select');
    if (vol) volatilityBox235(q);                           // operator 23.12: this rectangle is the range for Volatility
  }
  function annotationUp235(x,y,shiftKey) {
    const a = annotation235, d = a.drag;
    if (!d || d.waiting) return false;
    annotationMove235(x,y,shiftKey);
    if (d.draft) {
      const q = d.draft;
      a.hover = null;                 // the new drawing is selected; nothing else stays lit
      if (!annotationSingle235.includes(q.type) && Math.hypot(x-d.x,y-d.y)<4) {
        d.waiting = true; redraw(); return true;
      }
      if (q.type === 'text') {
        a.drag = null; annotationTool235('select'); annotationEditText235(q,true);
      } else annotationCommit235(q);
      return true;
    }
    a.drag = null;
    if (d.clone && !d.moved) {        // Ctrl + click without a drag makes no copy
      a.list = a.list.filter(q => q !== d.q); a.selected = null; (a.undo[a.inst] || []).pop();
    } else if (d.clone) { annotationSave235(); }
    else if (d.moved && !d.q.locked) {
      (a.undo[a.inst] ||= []).push(d.before); a.redo[a.inst] = []; a.group = null;
      annotationSave235();
    } else if (d.q.locked) Object.assign(d.q, d.original);
    annotationUI235(); redraw(); return true;
  }
  function annotationKey235(e) {
    const a = annotation235, ctrl = e.ctrlKey || e.metaKey, code = e.code;
    if (e.key === 'Escape') {
      if (a.dialog) { annotationDialogClose235(false); e.preventDefault(); return true; }
      if (!annotationPop235.hidden || !annotationMenu235.hidden) { annotationHideFloat235(); e.preventDefault(); return true; }
      if (a.tool === 'select' && !a.drag && !a.selected) return false;
      const d = a.drag;
      if (d?.q) { Object.assign(d.q,d.original); if (d.clone) { a.list = a.list.filter(q => q !== d.q); (a.undo[a.inst] || []).pop(); annotationSave235(); } }
      annotationTool235('select'); e.preventDefault(); return true;
    }
    if (a.dialog || a.edit) return false;
    if ((e.key === 'Delete' || e.key === 'Backspace') && a.selected) {
      annotationDelete235(a.selected); e.preventDefault(); return true;
    }
    if (ctrl && code === 'KeyC' && annotationSel235()) { annotationCopy235(annotationSel235()); e.preventDefault(); return true; }
    if (ctrl && code === 'KeyV' && a.scope) { if (annotationPaste235()) { e.preventDefault(); return true; } return false; }
    if (ctrl && ((code === 'KeyZ' && e.shiftKey) || code === 'KeyY')) { if (annotationRestore235(a.redo, a.undo)) { e.preventDefault(); return true; } return false; }
    if (ctrl && code === 'KeyZ') { if (annotationRestore235(a.undo, a.redo)) { e.preventDefault(); return true; } return false; }
    return false;
  }
  function annotationEditText235(q,newObject=false) {
    const [x,y] = annotationPixel235(q.a), rect = cv.getBoundingClientRect();
    annotation235.edit = {q,newObject};
    annotationHideFloat235(); annotationBar235.hidden = true;
    annotationText235.value = q.text || '';
    annotationText235.hidden = false;
    annotationText235.style.left = clamp(rect.left+x,0,innerWidth-annotationText235.offsetWidth-4)+'px';
    annotationText235.style.top = clamp(rect.top+y-22,0,innerHeight-annotationText235.offsetHeight-4)+'px';
    annotationText235.focus({preventScroll:true}); annotationText235.select(); redraw();
  }
  function annotationFinishText235(save) {
    const edit = annotation235.edit;
    if (!edit) return;
    annotation235.edit = null; annotationText235.hidden = true;
    const value = annotationText235.value.trim();
    if (save && value && edit.newObject) { edit.q.text = value; annotationCommit235(edit.q); return; }
    if (save && value && value !== edit.q.text) { annotationChange235(() => { edit.q.text = value; }); return; }
    annotationUI235(); redraw();
  }
  annotationText235.onblur = () => annotationFinishText235(true);
  annotationText235.onkeydown = e => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault(); annotationFinishText235(e.key === 'Enter');
    }
  };
  // a double click: a text is edited in place; any other drawing opens its settings (TradingView)
  function annotationDouble235(x,y,e) {
    const q = annotationAt235(x,y);
    if (!q) return false;
    if (q.type === 'text') { annotationEditText235(q); return true; }
    annotationDialog235(q);
    return true;
  }
  // the «+» at the price scale puts a horizontal ray at a price (operator 03.12), in the ray's own last style
  function annotationAddRay235(p) {
    if (!annotation235.scope || !V) return;
    annotationCommit235({ id: annotationNewId235(), type: 'ray', a: { t: V.T(0), p }, b: { t: V.T(0), p } });
  }

  // an area from a drag on the chart: price cells x 15-minute cells, snapped to the grid of the distributions
  function areaFromDrag(F, x0, y0, x1, y1) {
    const ka = F.cellOfP(V.P(y0)), kb = F.cellOfP(V.P(y1)), clampB = b => clamp(b, 0, F.nb - 1);
    const ba = clampB(Math.floor((V.T(x0) - F.f) / 15)), bb = clampB(Math.floor((V.T(x1) - F.f) / 15));
    return { k0: Math.min(ka, kb), k1: Math.max(ka, kb) + 1, b0: Math.min(ba, bb), b1: Math.max(ba, bb) + 1 };
  }
  // the steady hover (operator 24.11.2026: «когда веду мышь от W1 к W2 по коричневым кластерам, блоки прыгают и
  // мельтешат»). A place under the mouse (a zone, another window's place) or a window capsule on the band is «heavy»: it
  // draws its whole time window or switches the price column and the places of X. Inside a place, an STD line within 3.5 px
  // or a star within 5 px used to take the hover for a few pixels and the place's block vanished and came back; between two
  // places, or across the 2 px gap between the capsules W1 and W2, the screen flipped to the default window and back. Now a
  // heavy hover keeps the screen while the mouse is still on it; anything else under the mouse inside it (a line, a star,
  // an overlapping place) takes over only after the mouse rests there HOLD.stay ms; off it, the next thing (another place,
  // a capsule, nothing) takes over after HOLD.leave ms. What each hover shows is unchanged; only when it changes.
  const HOLD = { stay: 300, leave: 150 };
  const hoverKey = o => JSON.stringify(o && Object.assign({}, o, { q: undefined, l: undefined, v: undefined, P: undefined, same: undefined }));
  const heavyHover = h => !!h && (h.k === 'tpwin' || h.k === 'tpzone' || (h.k === 'zone' && h.src !== 'strip'));
  function stillOn(h, x, y) {
    const inB = b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];
    if (h.k === 'zone') { const z = (V.zoneHit || []).find(q => q.ev === h.ev && q.i === h.i); return !!z && (inB(z.box) || inLoops(z.loops, x, y)); }
    if (h.k === 'tpzone') { const z = (V.tpGhostHit || []).find(q => q.w === h.id && q.i === h.i); return !!z && (inB(z.box) || inLoops(z.loops, x, y)); }
    if (h.k === 'tpwin') { const c = (V.tpCaps || []).find(q => q.id === h.id); return !!c && inB([c.box[0] - 4, c.box[1] - 6, c.box[2] + 8, c.box[3] + 12]); }
    return false;
  }
  // the place the mouse is in, whatever lighter thing (an STD line, a star, a line of the clock) the hit gives there: hit's
  // order of places; on the band, the window capsule
  // a window capsule standing at the top of the chart (after a short confirmation, tpBand)
  function topCapAt(x, y) {
    const c = (V.tpCaps || []).find(q => q.box[1] < V.plot.h / 2 && x >= q.box[0] && x <= q.box[0] + q.box[2] && y >= q.box[1] - 4 && y <= q.box[1] + q.box[3] + 4);
    return c ? { k: 'tpwin', id: c.id, src: 'strip' } : null;
  }
  function placeAt(x, y) {
    const inB = b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];
    { const cap = topCapAt(x, y); if (cap) return cap; }
    if (y > V.plot.h - (V.stripOn ? V.bandOv || 0 : 0)) {           // on the band: the capsule of a window, its row a little wider
      const c = (V.tpCaps || []).find(q => x >= q.box[0] && x <= q.box[0] + q.box[2] && y >= q.box[1] - 8 && y <= q.box[1] + q.box[3] + 8);
      return c ? { k: 'tpwin', id: c.id, src: 'strip' } : null;
    }
    for (const z of V.zoneHit || []) if (inB(z.box)) return { k: 'zone', ev: z.ev, i: z.i };
    for (const q of V.tpGhostHit || []) if (inB(q.box)) return { k: 'tpzone', ev: 'R', id: q.w, i: q.i };
    for (const z of V.zoneHit || []) if (inLoops(z.loops, x, y)) return { k: 'zone', ev: z.ev, i: z.i };
    for (const q of V.tpGhostHit || []) if (inLoops(q.loops, x, y)) return { k: 'tpzone', ev: 'R', id: q.w, i: q.i };
    return null;
  }
  const steady = { rest: null, restAt: 0, next: null, nextAt: 0, timer: 0, cx: 0, cy: 0 };
  function steadyHover(raw, x, y) {
    clearTimeout(steady.timer);
    const cur = st.hover, now = performance.now(), kr = hoverKey(raw), on = heavyHover(cur) && stillOn(cur, x, y);
    // what shows without waiting: the heavy hover the mouse is still on, else the place under the mouse, else the hit
    const base = on ? cur : (!heavyHover(raw) && placeAt(x, y)) || raw;
    // the hit itself (a line, a star, an overlapping place) wins over that only when the mouse rests on it
    if (steady.rest !== kr) { steady.rest = kr; steady.restAt = now; }
    const rested = now - steady.restAt >= HOLD.stay, want = kr === hoverKey(base) || rested ? raw : base, kw = hoverKey(want);
    let out = want, wait = kr !== hoverKey(base) && !rested ? HOLD.stay - (now - steady.restAt) : Infinity;
    // off a heavy hover, the next thing takes over only after a short pause (a gap between places or capsules)
    if (heavyHover(cur) && kw !== hoverKey(cur) && !on) {
      if (steady.next !== kw) { steady.next = kw; steady.nextAt = now; }
      if (now - steady.nextAt < HOLD.leave) { out = cur; wait = Math.min(wait, HOLD.leave - (now - steady.nextAt)); }
    } else steady.next = null;
    // the mouse may stop here: look again when the wait is over (a move of the mouse in between looks again itself)
    if (isFinite(wait)) steady.timer = setTimeout(() => { if (st.mx >= 0 && !st.drag) cv.dispatchEvent(new MouseEvent('mousemove', { clientX: steady.cx, clientY: steady.cy })); }, wait + 5);
    return out;
  }
  cv.addEventListener('mousemove', e => {
    const [x, y] = local(e);
    if (annotationMove235(x, y, e.shiftKey)) return;
    st.mx = x; st.my = y;
    xhairTell();                      // the other windows first: they paint on their own layer (operator 07.12)
    steady.cx = e.clientX; steady.cy = e.clientY;
    const d = st.drag;
    if (d) {
      const dx = x - d.x, dy = y - d.y, F = V.ctx.F;
      if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
      if (d.zone === 'alDrag' && d.moved) { const a = alList().find(q => q.id === d.al); if (a) a.p = Math.round(V.P(y) / alTick()) * alTick(); redraw(true); return; }
      if (d.zone === 'plot') {
        // operator 2026-10-06: the right edge never leaves the session end; a horizontal drag only adds or removes history
        if (st.free) panFree(d.v0 - dx * (d.v1 - d.v0) / V.plot.w, d.v1 - d.v0);
        else anchorRight(d.v0 - dx * (d.v1 - d.v0) / V.plot.w);
        if (Math.abs(y - d.y) > 2 || !st.auto) { const ps = d.p1 - d.p0; st.auto = false; st.p0 = d.p0 + dy * ps / V.plot.h; st.p1 = d.p1 + dy * ps / V.plot.h; }
      } else if (d.zone === 'paxis' || d.zone === 'proj') {
        const f = Math.exp(dy * 0.006), m = (d.p0 + d.p1) / 2, half = (d.p1 - d.p0) / 2 * f;
        st.auto = false; st.p0 = m - half; st.p1 = m + half;
      } else if (d.zone === 'taxis') {
        anchorRight(rightEdge() - (d.v1 - d.v0) * Math.exp(-dx * 0.005));
      }
      if (['plot', 'paxis', 'proj', 'taxis'].includes(d.zone)) gestureStep();
      cv.style.cursor = d.zone === 'plot' ? 'grabbing' : d.zone === 'paxis' || d.zone === 'proj' ? 'ns-resize' : d.zone === 'taxis' ? 'ew-resize' : 'crosshair';
      tip.hidden = true;
      redraw();
      return;
    }
    const h = steadyHover(hit(x, y), x, y), key = hoverKey;
    const was = key(st.hover);
    st.hover = h && !['paxis', 'taxis', 'stripBg'].includes(h.k) ? h : (h && h.k === 'stripBg' ? h : null);
    if (st.hover && st.hover.ev) st.ev = st.hover.ev;      // the event in focus: what the panel and the area speak of
    cv.style.cursor = st.tool ? 'crosshair' : !h ? 'crosshair' : h.k === 'paxis' ? 'ns-resize' : h.k === 'taxis' ? 'ew-resize' : ['pcell', 'pbpcell'].includes(h.k) ? 'ns-resize' : ['pt', 'area', 'col', 'fcell', 'unk', 'pbpt', 'pbzone', 'pbpcell', 'pbtcell', 'pbarea', 'tpwin', 'tpzone'].includes(h.k) ? 'pointer' : 'crosshair';
    if (alPlusAt(x, y)) cv.style.cursor = 'pointer';
    else { const al = alNear(x, y); if (al) cv.style.cursor = Math.abs(x - al.x) <= 8 ? 'pointer' : 'ns-resize'; }
    { const ac = annotationHover235(x, y); if (ac) cv.style.cursor = ac; }   // drawings: handles and body (TradingView)
    showTip(st.hover);
    if (key(st.hover) !== was) { animStrip(); redraw(true); return; }
    // operator 07.12 (speed): only the cursor moved — the chart is the same unless an alert's × lights up or goes out
    // (drawAlerts) or a focus tag stands on the time axis (drawTimeAxis keeps it out of the cursor's way); then a render
    alPlusBox();
    const fk = alHotId() + '|' + (V.tpFocus?.shown && !V.win ? snapT(V.T(st.mx)) : '');
    if (fk !== V.fastKey || raf) redraw(); else xovPaint();
  });
  cv.addEventListener('mouseleave', () => { st.mx = -1; st.my = -1; xhairTell(); clearTimeout(steady.timer); steady.rest = steady.next = null; if (!st.drag) { st.hover = null; tip.hidden = true; animStrip(); } redraw(true); });
  // operator 02.12: a right click on an alert line removes it
  cv.addEventListener('contextmenu', e => {
    const [x, y] = local(e);
    if (annotationContext235(e,x,y)) return;
    if (alPlusAt(x, y)) { e.preventDefault(); plusMenu(e.clientX, e.clientY, V.P(y)); return; }
    const al = alNear(x, y);
    if (!al) return;
    e.preventDefault(); ALERTS[A.inst] = alList().filter(q => q.id !== al.id); alSave(); redraw(true);
  });
  cv.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (annotationDown235(...local(e), e)) { e.preventDefault(); return; }   // e: Ctrl + drag clones (TradingView)
    const [x, y] = local(e), F = V.ctx.F;
    let zone = x > V.plot.w && x < V.plot.w + V.axisW && y < V.plot.h ? 'paxis' : V.projW && x >= V.proj.x && y < V.plot.h ? 'proj' : y > V.taxisY ? 'taxis' : y > V.plot.h - (V.stripOn ? V.bandOv || 0 : 0) ? (V.stripOn && x <= V.plot.w ? 'strip' : 'none') : 'plot';
    // operator 07.12 (evening): the selected area («Выбранная область», its 0 %) is gone — «оно мне не нужно»; a vertical drag
    // over the column of clusters stretches the price scale as the scale itself does («масштаб … вверх или вниз»)
    let al = null;
    if (alPlusAt(x, y)) zone = 'alAdd';
    else if ((al = alNear(x, y))) zone = Math.abs(x - al.x) <= 12 ? 'alDel' : 'alDrag';
    st.drag = { x, y, zone, v0: st.v0, v1: st.v1, p0: V.p0, p1: V.p1, moved: false, h: st.hover, al: al && al.id };
    e.preventDefault();
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0 && annotationUp235(...local(e),e.shiftKey)) return;
    const d = st.drag;
    if (!d) return;
    st.drag = null; cv.style.cursor = 'crosshair';
    if (d.zone === 'alAdd') { plusMenu(e.clientX, e.clientY, V.P(d.y)); return; }
    if (d.zone === 'alDel') { ALERTS[A.inst] = alList().filter(q => q.id !== d.al); alSave(); redraw(true); return; }
    if (d.zone === 'alDrag') { const a = alList().find(q => q.id === d.al); if (a && d.moved) { a.fired = null; alBase(a); alSave(); } redraw(true); return; }
    if (d.moved && d.area) { st.area = d.area; st.hover = null; render(true); return; }
    if (d.moved) { redraw(); return; }
    const [x, y] = local(e);
    click(x, y, d);
  });
  function click(x, y, d) {
    if (ancOn() && ancClick(x, y)) return;                          // «От этой свечи»: the horizon (anc235.js)
    const h = hit(x, y), F = V.ctx.F;
    if (h && h.k === 'fcell' && d.zone === 'proj') { st.col = h.j; render(true); return; }
    if (h && h.k === 'tpwin') { tpPinWindow(h.id); return; }           // TP-1.1: a window fixes the price column and constellations
    if (h && h.k === 'tpzone') { tpPinGhost(h); return; }              // a place of another window: that window on screen
    if (h && h.k === 'tpline') return;
    if (h && ['pbzone','pbpcell','pbtcell','pbarea','pbunk'].includes(h.k)) { pin(h); return; }
    if (h && h.k === 'zone' && d.zone === 'strip') { pin(h); return; }
    if (d.zone !== 'plot' && d.zone !== 'draw') return;
    if (h && h.k === 'pt') { pin(h); return; }
    if (h && (h.k === 'pbpt' || h.k === 'pbzone')) { pin(h); return; }
    if (h && (h.k === 'col' || h.k === 'fcell')) { st.col = st.col === h.j ? null : h.j; render(true); return; }
    if (h && h.k === 'area') { pin({ k: 'area', part: h.part }); return; }
    if (h && h.k === 'zone') { pin(h); return; }
    if (d.zone === 'strip') return;
    const b = barAt(V.ctx, V.T(x));
    if (b && y >= V.Y(b.h) - 6 && y <= V.Y(b.l) + 6 && b.t + 5 <= NOW) { replayAt(b.t + 5); return; }
    if (h && ['lvl', 'prev', 'pstd', 'vib'].includes(h.k)) { pin(h); return; }
    if (st.pin) { st.pin = null; st.hover = null; render(true); }
  }
  // R and X are on screen together: the event is part of the key (zone R2 is not zone X2), and so are the band, the
  // window and the cell, so the passport of the first bottom window follows what is under the cursor
  const pinKey = h => h ? [h.k, h.ev, h.i, h.id, h.j, h.part, h.cat, h.t, h.p, h.k0, h.b0, h.kk].join('|') : '';
  function pin(h) { st.pin = pinKey(st.pin) === pinKey(h) ? null : h; st.hover = null; tip.hidden = true; render(true); }
  cv.addEventListener('dblclick', e => {
    const [x, y] = local(e);
    if (annotationDouble235(x,y,e)) return;
    if (x > V.plot.w && x < V.plot.w + V.axisW && y < V.plot.h) { st.auto = true; redraw(); }
    else if (y > V.taxisY && y < V.taxisY + V.timeH) { fitSession(st.session); redraw(); }
    // operator 03.12: a double click on an empty place of the chart (no line, zone, capsule or drawing under the mouse)
    // goes between the windows and one chart, as ⤢ / ⤡ does: in 2–3 windows this window opens on the whole page, opened —
    // back to all windows; on the single screen — the three windows YM · ES · NQ
    // operator 03.12 (later): «в рандомное место … кнопка пускай будет тоже сама по себе, а это ещё один способ» — in the
    // windows any place of the chart counts (lines and zones cover most of it); a drawing's own double click stays first
    else if (WIN && WN > 1 && x >= 0 && x < V.plot.w && y >= 0 && y < V.plot.h && !st.tool) winTell({ drlab235: 'focus', win: WIN });
    else if (x >= 0 && x < V.plot.w && y >= 0 && y < V.plot.h - (V.stripOn ? V.bandOv || 0 : 0) && !st.tool && !hit(x, y)) {
      if (WIN && WN > 1) winTell({ drlab235: 'focus', win: WIN });
      else if (!WIN) { fsAuto(true); Promise.race([fsSet(true), new Promise(r => setTimeout(r, 400))]).then(() => { const L = layoutGet(); L.n = 3; layoutSet(L); location.reload(); }); }
    }
  });
  // Ctrl held is also remembered from the keyboard, in case a wheel event comes without its ctrlKey
  let ctrlDown = false;
  addEventListener('keydown', e => { if (e.key === 'Control') ctrlDown = true; }, true);
  addEventListener('keyup', e => { if (e.key === 'Control') ctrlDown = false; }, true);
  addEventListener('blur', () => { ctrlDown = false; });
  cv.addEventListener('wheel', e => {
    const [x] = local(e);
    e.preventDefault();
    if (x > V.plot.w) {
      const f = Math.exp(e.deltaY * 0.0015), m = (V.p0 + V.p1) / 2, half = (V.p1 - V.p0) / 2 * f;
      st.auto = false; st.p0 = m - half; st.p1 = m + half;
    } else if (e.ctrlKey || ctrlDown || (st.free && !e.shiftKey && Math.abs(e.deltaY) >= Math.abs(e.deltaX))) {
      // Ctrl + wheel: close in on the time under the cursor (TradingView); once closer than the session view, the plain
      // wheel goes on from there the same way until the session view is back
      zoomAt(V.T(x), Math.exp(e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)));
    } else if (st.free) {
      panFree(st.v0 + (e.deltaX || e.deltaY) * (st.v1 - st.v0) / V.plot.w * 0.6, st.v1 - st.v0);
    } else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      anchorRight(st.v0 + (e.deltaX || e.deltaY) * (st.v1 - st.v0) / V.plot.w * 0.6);
    } else {
      // design 22 (operator 2026-09-29): the right edge stays at the session end + rightPad minutes; the wheel only adds or
      // removes history on the left; zooming in stops at the «↺» view (box start .. session end)
      anchorRight(rightEdge() - (rightEdge() - st.v0) * Math.exp(e.deltaY * 0.0012));   // the same left limit as every gesture
    }
    gestureStep();
    redraw();
  }, { passive: false });
  nav.addEventListener('mouseenter', () => { st.navHover = true; placeNav(); });
  nav.addEventListener('mouseleave', () => { st.navHover = false; placeNav(); });
  nav.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const z = +b.dataset.z;
    if (z === 0) { fitSession(st.session); if (st.session === 'RDR') { st.v0 = 545; st.v1 = rightEdge(); halfAhead(); } }
    else anchorRight(rightEdge() - (st.v1 - st.v0) * (z > 0 ? 1.35 : 1 / 1.35));
    redraw();
  });
  function stepReplay(dt) {
    const t0 = st.rp != null ? st.rp : Math.floor(NOW / 5) * 5, t = t0 + dt;
    if (t >= NOW) backLive();
    else if (sessOf(t)) { const intent = ICFG.enabled && st.pin && (st.pin.k === 'arrive' || (pullbackMode() && /^pb/.test(st.pin.k))) && sessOf(t) === st.session ? st.pin : null; st.rp = t; if (sessOf(t) !== st.session) { st.session = sessOf(t); st.area = null; st.col = null; st.view = 'auto'; } st.pin = intent; render(true); }
  }
  window.addEventListener('keydown', e => {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (annotationKey235(e)) return;
    if (e.key === 'Escape') { if (st.nt) st.nt = null; else if (st.drag) st.drag = null; else if (st.pin) st.pin = null; else if (st.area) st.area = null; else if (st.tool) st.tool = false; else if (st.stripPin) st.stripPin = false; else if (st.rp != null && A.src === 'live') backLive(); animStrip(); render(true); }
    else if (e.altKey && (e.key === 'r' || e.key === 'R' || e.key === 'к' || e.key === 'К')) { e.preventDefault(); fitSession(st.session); if (st.session === 'RDR') { st.v0 = 545; st.v1 = rightEdge(); halfAhead(); } redraw(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); stepReplay(e.key === 'ArrowLeft' ? -5 : 5); }
  });
  root.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#sess button')) { st.userSession = true; selSession(t.closest('button').dataset.s); }
    else if (t.closest('#inst button')) {
      A.inst = t.closest('button').dataset.i; A.day = null; A.D = null; A.fams.clear(); st.area = null; st.pin = null; st.view = 'auto';
      if (WIN) {                        // the split screen keeps each window's instrument, here and in the top page
        winTell({ drlab235: 'inst', win: WIN, inst: A.inst });
        if (A.src !== 'hist') try { history.replaceState(null, '', '#inst=' + A.inst + winHash()); } catch (e) { /* optional */ }
      }
      if (A.src === 'hist') { A.jump = true; try { history.replaceState(null, '', '#date=' + A.date + '&inst=' + A.inst + '&session=' + st.session + winHash()); } catch (e) { /* optional */ } }
      loadDay(false);
    }
    else if (t.closest('#mode button')) { st.mode = t.closest('button').dataset.m; st.hover = null; st.pin = null; if(continuationMode()&&!CS.target)st.tool=true; render(true); }
    else if (t.closest('#ev button')) { if (st.mode === 'bounds') { st.ev = t.closest('button').dataset.e; st.hover = null; if (st.pin && st.pin.k === 'pt') st.pin = null; render(true); } }
    else if (t.id === 'areab') { st.tool = !st.tool; render(true); }
    else if (t.closest('#antb')) { ANT.on = !ANT.on; st.hover = null; tip.hidden = true; render(true); }
    else if (t.closest('#clb')) clToggle();                          // «Кластеры DR» (clusters235.js, operator 09.12)
    else if (t.closest('#clw [data-w]')) clWeek(+t.closest('[data-w]').dataset.w);   // its weeks (operator 10.12)
    else if (t.closest('#ancb')) { if (ANC.on) ANC.on = false; else anqToggle(); st.hover = null; tip.hidden = true; render(true); }   // the quiet layer (operator 07.12 night)
    else if (t.id === 'refresh21') loadDay(true);
    else if (t.id === 'back') backLive();
    else if (t.id === 'lay2') { st.menu = true; dom('menu').hidden = false; dom('cfgp').hidden = true; dom('cfgb').classList.remove('on'); dom('dayp').hidden = true; }
    else if (t.closest('[data-aldel]')) { const id = t.closest('[data-aldel]').dataset.aldel; ALERTS[A.inst] = alList().filter(q => q.id !== id); alSave(); cfgPanel(); redraw(true); }
    else if (t.id === 'alclear') { ALERTS[A.inst] = []; alSave(); cfgPanel(); redraw(true); }
    else if (t.id === 'lay') { st.menu = !st.menu; dom('menu').hidden = !st.menu; t.classList.toggle('on', st.menu); dom('cfgp').hidden = true; dom('cfgb').classList.remove('on'); dom('dayp').hidden = true; }
    // the split screen (operator 02.12): ▥ opens «1 · 2 · 3 окна»; a choice in a window goes to the top page, which
    // rebuilds the windows; from the single screen the choice is kept and the page reopens as windows
    else if (t.id === 'winb') {
      const m = dom('winmenu'), o = m.hidden;
      if (o) m.innerHTML = [1, 2, 3].map(n => '<button type="button" role="menuitemradio" aria-checked="' + (n === WN) + '" data-wn="' + n + '"' + (n === WN ? ' class="on"' : '') + '><i>' + '<b></b>'.repeat(n) + '</i>' + n + (n === 1 ? ' окно' : ' окна') + '</button>').join('')
        + '<button type="button" id="fsb" class="fs">' + (fsOn() ? '<i>⤡</i>Выйти · Esc' : '<i>⛶</i>Весь экран') + '</button>';
      m.hidden = !o; t.classList.toggle('on', o); t.setAttribute('aria-expanded', String(o));
    }
    else if (t.closest('[data-wn]')) {
      const n = +t.closest('[data-wn]').dataset.wn;
      dom('winmenu').hidden = true; dom('winb').classList.remove('on'); dom('winb').setAttribute('aria-expanded', 'false');
      if (n !== WN) {
        // two or three windows: full screen at once (from a window) or at the first click after the page reopens
        fsAuto(n > 1);
        // never wait on the browser for long: an embedded browser may leave the request unanswered
        const p = Promise.race([fsSet(n > 1), new Promise(r => setTimeout(r, 400))]);
        if (WIN) p.then(() => { if (n > 1 && fsOn()) fsAuto(false); winTell({ drlab235: 'layout', n, inst: A.inst, win: WIN }); });
        else p.then(() => { const L = layoutGet(); L.n = n; layoutSet(L); location.reload(); });
      }
    }
    else if (t.id === 'focb') winTell({ drlab235: 'focus', win: WIN });
    // operator 02.12: full screen in one click, and out of it with the same click (Esc works too)
    else if (t.id === 'fsq') { fsAuto(false); fsSet(!fsOn()); }
    else if (t.closest('#fsb')) {
      dom('winmenu').hidden = true; dom('winb').classList.remove('on'); dom('winb').setAttribute('aria-expanded', 'false');
      fsAuto(false); fsSet(!fsOn());
    }
    else if (t.id === 'cfgb') { const o = dom('cfgp').hidden; if (o) cfgPanel(); dom('cfgp').hidden = !o; t.classList.toggle('on', o); st.menu = false; dom('menu').hidden = true; dom('lay').classList.remove('on'); dom('dayp').hidden = true; }
    else if (t.id === 'dayb' || t.closest('#modeb')) {
      // operator 24.11.2026: the clock's pill (LIVE / Повтор / История) opens the same picker under itself
      const at = t.id !== 'dayb', p = dom('dayp'), o = p.hidden || p.classList.contains('atclock') !== at;
      if (o) dayPicker(); p.hidden = !o; p.classList.toggle('atclock', at);
      dom('dayb').classList.toggle('on', o && !at); st.menu = false; dom('menu').hidden = true; dom('lay').classList.remove('on'); dom('cfgp').hidden = true; dom('cfgb').classList.remove('on'); ensureDates();
    }
    else if (t.id === 'dlive') { dom('dayp').hidden = true; dom('dayb').classList.remove('on'); if (A.src === 'live') backLive(); else openLive(); }
    else if (t.id === 'dprev' || t.id === 'dnext' || t.id === 'drand') {
      ensureDates().then(list => {
        if (!list.length) return;
        const cur_ = dom('dinput').value || A.date || list[list.length - 1];
        let d;
        if (t.id === 'drand') d = list[Math.floor(Math.random() * list.length)];
        else { const i = list.findIndex(x => x >= cur_); d = t.id === 'dprev' ? list[Math.max(0, (i < 0 ? list.length : i) - 1)] : list[Math.min(list.length - 1, i < 0 ? list.length - 1 : list[i] === cur_ ? i + 1 : i)]; }
        dom('dinput').value = d; openHist(d);
      });
    }
    else {
      if (!t.closest('#menu') && st.menu) { st.menu = false; dom('menu').hidden = true; dom('lay').classList.remove('on'); }
      if (!t.closest('#cfgp') && !dom('cfgp').hidden) { dom('cfgp').hidden = true; dom('cfgb').classList.remove('on'); }
      if (!t.closest('#dayp') && !dom('dayp').hidden) { dom('dayp').hidden = true; dom('dayb').classList.remove('on'); }
      if (!t.closest('#winmenu') && !dom('winmenu').hidden) { dom('winmenu').hidden = true; dom('winb').classList.remove('on'); dom('winb').setAttribute('aria-expanded', 'false'); }
    }
  });
  dom('dayp').addEventListener('change', e => { if (e.target.id === 'dinput' && e.target.value) openHist(e.target.value); });
  dom('apibar').addEventListener('change', e => { if (e.target.id === 'auto21') { A.auto = e.target.checked; try { localStorage.setItem('drlab.auto', A.auto ? '1' : '0'); } catch (x) { /* optional */ } schedule(); } });
  dom('menu').addEventListener('change', e => {
    const k = e.target.dataset.l;
    if (k) { st.L[k] = e.target.checked; if (k === 'det') { st.detPin = false; } render(true); }
  });
  // the settings panel: built from SCHEMA; every change redraws at once and is kept in this browser
  // operator 02.12: «Слои ▾» left the top bar; it opens from here. The alert lines of this instrument are listed here too,
  // each with ×, and «убрать все» (he had no way to remove them by hand that he could find).
  function cfgTop() {
    const al = alList();
    return '<div class="cfgtop"><button type="button" id="lay2">Слои ▾</button>' +
      (al.length ? al.map(a => '<button type="button" data-aldel="' + a.id + '" title="убрать линию">' + A.inst + ' ' + px(a.p) + ' ×</button>').join('') +
        (al.length > 1 ? '<button type="button" id="alclear">Убрать все линии</button>' : '') : '') + '</div>';
  }
  function cfgPanel() {
    const row = ([k, n, type, a, b, step]) => {
      const v = cfg[k];
      if (type === 'color') return '<label class="cr"><span>' + n + '</span><input type="color" data-c="' + k + '" value="' + v + '"></label>';
      if (type === 'boxfill') return '<label class="cr"><span>' + n + '</span><select data-c="' + k + '">' + Object.keys(BOXFILL).map(d => '<option value="' + d + '"' + (d === v ? ' selected' : '') + '>' + BOXFILL[d] + '</option>').join('') + '</select></label>';
      if (type === 'sel') return '<label class="cr"><span>' + n + '</span><select data-c="' + k + '">' + Object.keys(a).map(d => '<option value="' + d + '"' + (String(d) === String(v) ? ' selected' : '') + '>' + a[d] + '</option>').join('') + '</select></label>';
      if (type === 'dash') return '<label class="cr"><span>' + n + '</span><select data-c="' + k + '">' + Object.keys(DASH).map(d => '<option value="' + d + '"' + (d === v ? ' selected' : '') + '>' + DASH_NAMES[d] + '</option>').join('') + '</select></label>';
      return '<label class="cr"><span>' + n + '</span><input type="range" data-c="' + k + '" min="' + a + '" max="' + b + '" step="' + (step || 1) + '" value="' + v + '"><em>' + v + '</em></label>';
    };
    let open = {};
    try { open = JSON.parse(localStorage.getItem('drlab.d235.cfgOpen') || '{}'); } catch (e) { /* optional */ }
    dom('cfgp').innerHTML = '<div class="ch"><b>Настройки</b><button id="cfgReset">Сбросить</button></div>' + cfgTop() + SCHEMA.map(([t, rows]) => '<details class="cgd"' + (open[t] ? ' open' : '') + ' data-g="' + t + '"><summary class="cg">' + t + '</summary>' + rows.map(row).join('') + '</details>').join('') + integrationSettings() + usageSettings();
  }
  dom('cfgp').addEventListener('input', e => {
    if (e.target.dataset.trial) { setTrial(e.target.dataset.trial, e.target.checked); return; }
    if (e.target.id === 'usageOn') { usageToggle(e.target.checked); return; }      // the usage journal (usage235.js)
    const k = e.target.dataset.c;
    if (!k) return;
    const d = DEF[k];
    cfg[k] = typeof d === 'number' ? +e.target.value : e.target.value;
    const em = e.target.parentNode.querySelector('em'); if (em) em.textContent = e.target.value;
    saveCfg(); redraw(true);
  });
  dom('cfgp').addEventListener('toggle', e => {
    const d = e.target;
    if (!d || d.tagName !== 'DETAILS') return;
    let open = {};
    try { open = JSON.parse(localStorage.getItem('drlab.d235.cfgOpen') || '{}'); } catch (x) { /* optional */ }
    open[d.dataset.g] = d.open;
    try { localStorage.setItem('drlab.d235.cfgOpen', JSON.stringify(open)); } catch (x) { /* optional */ }
  }, true);
  dom('cfgp').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.id === 'cfgReset') { Object.assign(cfg, DEF); saveCfg(); cfgPanel(); redraw(true); } });
  window.addEventListener('resize', () => redraw(true));

  // ---------- data: the live day from the server (refreshed after every M5 close while a session runs), or a history day ----------
  function etMinute() {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date());
    const g = t => +p.find(x => x.type === t).value;
    return (g('hour') % 24) * 60 + g('minute') + g('second') / 60;
  }
  function running() { const k = sessionNow(); return A.src === 'live' && A.day && A.day.status === 'ok' && NOW >= SESS[k].start && NOW < SESS[k].end; }
  // operator 16.12: «когда 1 минута заканчивается … 5 минут сама свечка не отрисовывается так быстро … задержка в полминуты,
  // а то и больше. Мне нужно моментально». The page took the day once a minute at :03 and with refresh=1, i.e. one more
  // TradingView read queued behind the server's own (lab/live.py reads every 5 s, at :00.6 after the minute), so the forming
  // M5 stood still for up to a minute and a closed minute came seconds late. Now the page takes the server's saved day
  // at :02.2 and :04.5 after each minute and then every 5 s (just after the server's reads land): a closed minute shows
  // in the M5 at ≈ :02–:05 and the forming M5 follows within 5 s. No refresh=1 on schedule (the server keeps the file fresh; a day older than
  // 3 min still asks for one, see loadDay). A hidden tab keeps the old once-a-minute pace.
  function schedule() {
    clearTimeout(A.timer);
    if (!A.auto || A.src !== 'live') return;
    // marks in ms after the minute: the server's read after a minute's close lands at ≈ :02–:05, so :02.2 and :04.5 both
    // look, then every 5 s
    const now = Date.now(), hidden = document.visibilityState !== 'visible', m0 = now - now % 60000;
    const marks = hidden ? [2200] : [2200, 4500, 7200, 12200, 17200, 22200, 27200, 32200, 37200, 42200, 47200, 52200, 57200];
    const next = [...marks.map(x => m0 + x), m0 + 60000 + marks[0]].find(t => t > now + 500);
    const wait = next - now;
    A.timer = setTimeout(() => loadDay(false), A.error ? Math.max(5000, wait) : wait);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && A.auto && A.src === 'live' && !A.busy) loadDay(false); });
  window.addEventListener('online', () => { if (A.auto && A.src === 'live') loadDay(true); });
  function takeDay(x, first) {
    A.day = x;
    if (x.status !== 'ok') return;
    NOW = A.src === 'hist' ? 1020 : Math.floor(x.now);
    PREV = x.prev ? { k: 'PREV', name: x.prev.name, start: -870, formed: -810, drH: x.prev.drH, drL: x.prev.drL, idrH: x.prev.idrH, idrL: x.prev.idrL, open: x.prev.open, close: x.prev.close } : null;
    if (A.src === 'live') {
      if (!st.userSession && (first || st.rp == null)) st.session = sessionNow();
      if (first) { fitSession(st.session); if (st.session === 'RDR' && st.rp == null) { st.v0 = 545; st.v1 = rightEdge(); halfAhead(); } wideIfWins(); }
    }
  }
  // the scene (family, «Сейчас», candidates) is asked again only when what it is built from changed: another day, or
  // another closed prefix up to the cut; a minute's refresh inside the same M5 keeps it (operator 2026-10-20)
  function prefixSig() { const D = day(), cut = Math.floor((A.src === 'hist' ? 1020 : NOW) / 5) * 5; return A.inst + '|' + (D.iso || '') + '|' + D.bars.filter(b => b.t + 5 <= cut).map(b => [b.t, b.o, b.h, b.l, b.c].join(',')).join(';'); }
  function freshScene() { if (!ICFG.enabled) return; const g = prefixSig(); if (g === IS.sig) return; IS.sig = g; IS.epoch++; IS.key = null; IS.packet = null; IS.error = null; }
  // the refresh failed: say the real cause in the trader's words (operator 02.12: «висят сообщения — разберись»).
  // A file busy for a moment («[WinError 5] Отказано в доступе») is no news: the next minute's refresh takes it, so nothing
  // is said; TradingView without a chart of this instrument says so instead of «не отвечает»
  function liveErr(m) {
    if (/WinError|Отказано в доступе|Permission|занят другим/.test(m)) return null;
    // the reader takes a chart of the instrument on M1 or M5 that has finished loading (50 candles at least); a chart on
    // another timeframe or still loading is not ready — never «не открыт» (operator 02.12: «у меня было открыто YM»)
    // operator 03.12: the reader now tries twice and names the cause (a pane loading, a window that did not answer)
    if (/Нет готовой панели/.test(m)) { const why = (m.match(/TradingView \(([^)]+)\)/) || [])[1]; return 'TradingView не отдал ' + A.inst + (why ? ' (' + why + ')' : ' (нужен график M1 или M5)') + ': свечи прошлого обновления'; }
    if (/не обновил свечи/.test(m)) return 'TradingView не обновил ' + A.inst + ': свечи прошлого обновления';
    if (/CDP|9222|TradingView|время ожидания/.test(m)) return 'TradingView не отвечает: свечи прошлого обновления';
    return m.slice(0, 80);
  }
  async function loadDay(refresh) {
    if (ICFG.enabled && !A.day) { IS.epoch++; IS.key = null; IS.packet = null; IS.error = null; IS.sig = null; }
    // DR-LAB-SWPC-1.1 M02 (W01): only the answer to the latest request may become the day on screen — a late answer for
    // the day, instrument or minute asked before is dropped, never drawn under the new name
    const seq = A.daySeq = (A.daySeq || 0) + 1;
    A.busy = true; A.error = null; toolbar(cur());
    const first = !A.day;
    try {
      const q = '/api/d24/day?instrument=' + A.inst + (A.src === 'hist' ? '&date=' + A.date : '');
      const request = url => fetch(url, { signal: AbortSignal.timeout(25000) }).then(r => r.json());
      let x = await request(q);
      if (seq !== A.daySeq) return;
      if (A.src === 'live') {
        const stale = x.status !== 'ok' || Date.now() - Date.parse(x.fetched_at) > 180000;
        if (refresh || stale) {
          if (x.status === 'ok' && first) { takeDay(x, true); render(true); }      // the saved day at once, the refresh after
          const y = await request(q + '&refresh=1');
          if (seq !== A.daySeq) return;
          if (y.status === 'error') A.error = liveErr(y.message || ''); else x = y;
        }
        takeDay(x, first && !A.day);
      } else A.day = x;
      if (A.src === 'hist' && x.status === 'ok') {
        NOW = 1020;
        PREV = x.prev ? { k: 'PREV', name: x.prev.name, start: -870, formed: -810, drH: x.prev.drH, drL: x.prev.drL, idrH: x.prev.idrH, idrL: x.prev.idrL, open: x.prev.open, close: x.prev.close } : null;
        if (A.jump) {
          // a history day opens at the confirmation of the chosen session: the family's snapshot as it was fixed then
          A.jump = false;
          const s = sess(day(), st.session, 1020, false);
          if (st.rpWanted != null) { st.rp = st.rpWanted; st.rpWanted = null; } else st.rp = s.conf || null;
          fitSession(st.session);
          if (st.session === 'RDR') { st.v0 = 545; st.v1 = rightEdge(); halfAhead(); }
          wideIfWins();
        }
      }
    } catch (e) { if (seq !== A.daySeq) return; A.error = 'Локальный сервер не ответил'; }
    A.busy = false;
    freshScene();
    render(true);
    if (A.src === 'live') alCheck();
    schedule();
  }
  // ---------- price alerts (operator 2026-10-06): as in TradingView, a «+» at the price under the cursor sets a line; when
  // the price crosses it the screen chimes and shows a note (and a system notification if the tab is hidden). The price
  // comes with the data (every minute with a 1- or 5-minute pane in TradingView, else every 5 minutes), so an alert may be
  // late by that much: decisions are taken on the M5 close anyway. One-shot; a crossed line turns grey until moved or
  // removed. Kept in this browser, per instrument; drag a line to move it (re-arms), × at its right end removes it.
  const AL_KEY = 'drlab.d235.alerts';
  let ALERTS = {};
  try { ALERTS = JSON.parse(localStorage.getItem(AL_KEY) || '{}') || {}; } catch (e) { ALERTS = {}; }
  for (const k of Object.keys(ALERTS)) ALERTS[k] = (ALERTS[k] || []).filter(a => !a.fired);   // lines that already worked
  // the split screen: alert lines saved by another window are taken here before this one saves its own
  addEventListener('storage', e => { if (e.key === AL_KEY) { try { ALERTS = JSON.parse(e.newValue || '{}') || {}; } catch (x) { ALERTS = {}; } redraw(true); } });
  const alSave = () => { try { localStorage.setItem(AL_KEY, JSON.stringify(ALERTS)); } catch (e) { /* not kept */ } };
  const alList = () => (ALERTS[A.inst] = ALERTS[A.inst] || []);
  const alTick = () => (A.day && A.day.tick) || 0.25;
  function alBase(a) {
    const D = day(), b = D.bars[D.bars.length - 1];
    a.date = A.day && A.day.date; a.bt = b ? b.t : -1e9; a.bh = b ? b.h : -1e12; a.bl = b ? b.l : 1e12; a.ref = b ? b.c : a.p;
  }
  // operator 03.12: «+» at the price scale no longer sets an alert at once (he set them by accident while moving over the
  // screen); as in TradingView a click (or a right click) on «+» opens a menu: an alert at that price, or a horizontal ray
  // there; nothing happens until an item is chosen; Esc or a click elsewhere closes it
  const PM = dom('alplus-menu');
  function plusMenu(cx, cy, p) {
    const q = Math.round(p / alTick()) * alTick();
    PM.querySelector('[data-a="alert"]').textContent = 'Оповещение на ' + px(q);
    PM.querySelector('[data-a="ray"]').textContent = 'Горизонтальный луч на ' + px(q);
    PM.dataset.p = String(q); PM.hidden = false;
    PM.style.left = clamp(cx - PM.offsetWidth - 6, 0, innerWidth - PM.offsetWidth - 4) + 'px';
    PM.style.top = clamp(cy - 10, 0, innerHeight - PM.offsetHeight - 4) + 'px';
    PM.querySelector('[data-a="alert"]').focus({ preventScroll: true });
  }
  PM.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const p = +PM.dataset.p; PM.hidden = true;
    if (b.dataset.a === 'alert') alAdd(p);
    else if (b.dataset.a === 'ray') annotationAddRay235(p);
  });
  addEventListener('pointerdown', e => { if (!PM.hidden && !PM.contains(e.target)) PM.hidden = true; }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !PM.hidden) { PM.hidden = true; e.stopPropagation(); } }, true);
  function alAdd(p) {
    const a = { id: Date.now().toString(36), p: Math.round(p / alTick()) * alTick(), fired: null };
    alBase(a); alList().push(a); alSave(); audioOn(); notifyAsk(); redraw(true);
  }
  function alCheck() {
    if (A.src !== 'live' || !A.day || A.day.status !== 'ok') return;
    const D = day(), last = D.bars[D.bars.length - 1], hits = [];
    if (!last) return;
    for (const a of alList()) {
      if (a.fired) continue;
      if (a.date !== A.day.date) { alBase(a); continue; }       // a new day: only prices from now on count
      const up = a.p > a.ref;
      for (const b of D.bars) {
        if (b.t < a.bt) continue;
        const ok = b.t > a.bt ? (up ? b.h >= a.p : b.l <= a.p) : (up ? b.h > a.bh && b.h >= a.p : b.l < a.bl && b.l <= a.p);
        if (ok) { a.fired = { t: b.t }; hits.push(a); break; }
      }
      // not crossed: the forming candle's extremes become the baseline, so the next check counts only new prices
      if (!a.fired) { if (last.t > a.bt) { a.bt = last.t; a.bh = last.h; a.bl = last.l; } else if (last.t === a.bt) { a.bh = Math.max(a.bh, last.h); a.bl = Math.min(a.bl, last.l); } }
    }
    // operator 02.12: a line that has worked is removed, not left grey; the note and the chime tell what happened
    if (hits.length) ALERTS[A.inst] = alList().filter(a => !a.fired);
    alSave();
    if (hits.length) alFire(hits);
  }
  let AC = null;
  function audioOn() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { /* no sound */ } }
  window.addEventListener('pointerdown', audioOn, { once: true });   // the browser allows sound after the first click
  function chime() {
    if (!AC || !+cfg.alSound || cfg.alVol <= 0) return;
    const peak = 0.95 * cfg.alVol / 100, t0 = AC.currentTime + 0.02; // Leave headroom for overlapping notes.
    [[0, 880], [0.16, 1320], [0.5, 880], [0.66, 1320], [1, 880], [1.16, 1320]].forEach(([d, f]) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.linearRampToValueAtTime(peak, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.38);
      o.connect(g); g.connect(AC.destination); o.start(t0 + d); o.stop(t0 + d + 0.42);
    });
  }
  function notifyAsk() { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* optional */ } }
  function alFire(list) {
    chime();
    const txt = list.map(a => A.inst + ' ' + px(a.p) + ' · ' + clk(a.fired.t + 5)).join(', ');
    try { if ('Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') new Notification('DR Lab · цена дошла до линии', { body: txt }); } catch (e) { /* optional */ }
    let el = document.getElementById('alToast');
    if (!el) { el = document.createElement('div'); el.id = 'alToast'; el.title = 'закрыть'; document.body.appendChild(el); el.addEventListener('click', () => { el.hidden = true; }); }
    el.textContent = 'Цена дошла до линии: ' + txt; el.hidden = false;
    clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 120000);
    redraw(true);
  }
  function drawAlerts(c) {
    V.alHit = [];
    for (const a of alList()) {
      const y = pxY(V.Y(a.p));
      if (y < 0 || y > V.plot.h) continue;
      const col = a.fired ? '#8C929D' : cfg.alC, xx = V.plot.w - 12;
      c.strokeStyle = rgba(col, a.fired ? 0.45 : 0.85); c.lineWidth = 1; c.setLineDash(a.fired ? [2, 4] : [6, 4]);
      c.beginPath(); c.moveTo(0, y); c.lineTo(xx - 9, y); c.stroke(); c.setLineDash([]);
      // operator 02.12: the line must be easy to remove — a clear round button with × at its right end (or a right click)
      const hot = Math.abs(st.my - y) <= 6 && Math.abs(st.mx - xx) <= 12;
      c.fillStyle = hot ? '#F23645' : rgba(col, 0.95); c.beginPath(); c.arc(xx, y, 7.5, 0, 2 * Math.PI); c.fill();
      c.strokeStyle = '#0B0C10'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(xx - 3, y - 3); c.lineTo(xx + 3, y + 3); c.moveTo(xx + 3, y - 3); c.lineTo(xx - 3, y + 3); c.stroke();
      V.alHit.push({ id: a.id, y, x: xx });
    }
  }
  // the alert whose × is under the cursor (drawAlerts lights it): a change needs a render
  const alHotId = () => { const q = (V.alHit || []).find(a => Math.abs(st.my - a.y) <= 6 && Math.abs(st.mx - a.x) <= 12); return q ? q.id : ''; };
  const alNear = (x, y) => (V.alHit || []).find(q => Math.abs(q.y - y) <= 6 && x <= V.plot.w);
  const alPlusAt = (x, y) => V.alPlus && x >= V.alPlus[0] && x <= V.alPlus[0] + V.alPlus[2] && y >= V.alPlus[1] && y <= V.alPlus[1] + V.alPlus[3];
  window.__d24 = { st, A, render, tpKeep: (D, s) => tpKeep(D, s), mxZoneCell, alerts: () => ALERTS, alAdd, alCheck, stdKnots, drKnots, prevEdges, refLevels, pastStd, sd10Rays, levels, stdState, nowOf, phaseOf, reachOf, zoneLook, zoneClock, visitState, visitPaint, zonePaint, bandPaint, markerPaint, targetMarker, colorBindings: COLOR235, cur, hit: (x, y) => hit(x, y), get V() { return V; }, passports: () => P24.list.slice(), links: () => P24.links.slice(), openHist, openLive, filmOf, levelQuery, areaInfo, areaCount, zonesOf, zoneStatus,
    timeSd:()=>({data:tsData(cur()),trace:TS_TRACE.slice(),profile:'DR-LAB-TIME-SD-1.0'}),emphOf,
    preOf, arriveOf, arriveBundle, candidateSelection, integration: () => ({ enabled: ICFG.enabled, trials: {...TRIAL}, ...IS, packet: scenePacket() }), setTrial,
    continuations:()=>({...CS,packet:continuationPacket(cur())}),pinContinuation,verifyContinuation,
    pullbacks:()=>({...PB,packet:pbPacket(cur()),mode:pullbackMode()}),pbHit:(x,y)=>pbHit(x,y),pbGeom:()=>{const c=cur(),r=pbPacket(c);return r?pbGeom(c,r):null;},mapContext:()=>pbMapContext(cur()),timeHills:()=>{const c=pbMapContext(cur());return c.F?{R:bandHills(c.F,c,'R'),X:bandHills(c.F,c,'X')}:null;},
    // DR-LAB-SC-1.1: the page's registry, its violations, and the reference check of its passports (tests/ui_check24.js)
    // violations: those of the scene on screen (SWPC-1.1 M16); all: every one found since the page opened
    contract: () => ({ edition: SC11 && SC11.edition, registry_hash: SC11 && SC11.registry_hash, violations: V ? kNow(V.ctx) : [], all: K.list.map(v => v.msg), integrity: V ? integrity(V.ctx) : [], unchecked: P24.list.filter(p => !p.checked && !p.violation).length }),
    verify: () => verifyNow(), lbl, cfg,
    // TP-1.1 (tp235.js): the state of the core on screen, for tests/tp235_page.mjs
    tp: () => { const F = V && V.ctx && V.ctx.F, P = F && F._tp; return { on: TP.on, pin: TP.pin, w: P ? P.w : null, N: P ? { F: P.A && P.A.N, T: P.T.N, W: F.N } : null, clock: P ? P.clock : null, x: P ? P.x : null, xc: P ? P.xc : null,
      xzones: F && F.zones && F.zones.X ? F.zones.X.zones.map(z => ({ label: z.label, cells: z.cell_mask, n: z.n_zone, price: [z.price_low, z.price_high] })) : [],
      zones: F && F.zones ? { R: (F.zones.R || { zones: [] }).zones.length, X: (F.zones.X || { zones: [] }).zones.length } : null, caps: (V && V.tpCaps || []).map(q => q.id), lines: (V && V.tpLines || []).map(q => q.ev + ':' + q.id),
      // 05.11: the pullback places of the other windows on the chart, and the window peaks on the band
      others: P ? tpOthers(V.ctx).map(q => ({ w: q.w, N: q.G.N, places: q.G.zones.R.zones.filter((z, i) => !zoneHeld(q.G, 'R', i)).length })) : [],
      ghosts: (V && V.tpGhostHit || []).map(q => ({ w: q.w, i: q.i, box: q.box })), peaks: P ? TP_WINDOWS.filter(w => P.clock.windows[w]).map(w => ({ w, W: P.clock.windows[w], pk: tpWinPeak(F, w) })) : [] }; },
    tpHit: (x, y) => tpHit(x, y),
    // «Слой от Anthropic» (ant235.js): its state on screen, for tests/ant235_page.mjs
    ant: () => antState(V && V.ctx && V.ctx.F) };
  initPanel24();
  // a window of the split screen: its bar may wrap to two rows in a third of the screen; the chart, the panel and the
  // menus start under the bar as tall as it is now
  if (WIN && window.ResizeObserver) {
    const tb_ = dom('tb'), setH = () => { document.documentElement.style.setProperty('--tb-h', tb_.offsetHeight + 'px'); redraw(true); };
    new ResizeObserver(setH).observe(tb_); setH();
  }
  // the address: #date=2025-12-17 (a history day) &inst=NQ &session=RDR &at=11:50 (replay) &ev=X &mode=path
  //              &area=3:6[:b0:b1] (price cells [3, 6) x time cells [b0, b1)) &hist=1 (details open)
  {
    const q = new URLSearchParams(location.hash.slice(1));
    A.auto = true;   // operator 02.12: the screen always refreshes itself; the «Авто» switch is gone
    if (['NQ', 'ES', 'YM'].includes(q.get('inst'))) A.inst = q.get('inst');
    if (SESS[q.get('session')]) { st.session = q.get('session'); st.userSession = true; }
    if (q.get('ev') === 'X') st.ev = 'X';
    // operator 02.12: the map mode switch is gone, «Границы хода» always; #mode=path is ignored
    if (q.get('view') === 'conf') st.view = 'conf';
    // a link that asks for the lower window («&det=1») shows it even though it is off by default since 02.12
    if (q.get('det')) { st.L.det = true; st.detPin = true; }
    // the replay slice is always the close of an M5 (AGENTS.md rule 6, SC-1.1 CUT:LAST-CLOSED-M5-1): «&at=22:31» shows 22:30;
    // a minute between closes made the page and the reference count the clock of the family differently (SWPC-1.1 M03)
    const at = q.get('at') ? (() => { const [hh, mm] = q.get('at').split(':').map(Number); return Math.floor((hh * 60 + mm - (hh >= 18 ? 1440 : 0)) / 5) * 5; })() : null;
    if (q.get('area')) { const a = q.get('area').split(':').map(Number); st.area = a.length >= 4 ? { k0: a[0], k1: a[1], b0: a[2], b1: a[3] } : { k0: a[0], k1: a[1] }; }
    if (q.get('pt') != null && q.get('pt') !== '') st.pin = { k: 'pt', i: +q.get('pt') };      // &pt=5: the 6th session of the family pinned
    if (q.get('lvl')) st.pinLvl = q.get('lvl');                                               // &lvl=u2: a level pinned (drH, idrL, mid, u1 … d6)
    if (q.get('col') != null && q.get('col') !== '') st.col = +q.get('col');                   // &col=12: an M5 column of «Путь семьи» pinned
    if (q.get('scope') === 'all') st.scope = 'all';                                         // &scope=all: the all-weekdays family
    if (q.get('zone')) st.pinZone = +q.get('zone');                                         // &zone=2: the second zone of the chosen event pinned
    if (q.get('geo')) st.geo = true;
    if (q.get('cells')) st.L.cells = true;                                                   // &cells=1: the layer «Клетки» (matrix235.js)                                                         // &geo=1: geometry for spec/ekran-24
    // &tp=0: the previous meaning (the table of 30.10); &tpw=W2: that window fixed (tp235.js, read at its start)
    if (q.get('hov')) { const a = q.get('hov').split(':'); st.hover = a[0] === 'pcell' ? { k: 'pcell', ev: a[1], k0: +a[2], k1: +a[2] + 1, src: 'proj' } : a[0] === 'tcell' ? { k: 'tcell', b0: +a[1], b1: +a[1] + 1, src: 'strip' } : null; if (st.hover && st.hover.ev) st.ev = st.hover.ev; }   // review snapshots
    cfgPanel();
    if (/^\d{4}-\d\d-\d\d$/.test(q.get('date') || '')) { A.src = 'hist'; A.date = q.get('date'); A.jump = true; st.rpWanted = at; }
    else if (at != null) { st.rp = at; st.session = sessOf(at) || st.session; st.userSession = true; fitSession(st.session); }
    render(true); loadDay(false);
  }
})();
