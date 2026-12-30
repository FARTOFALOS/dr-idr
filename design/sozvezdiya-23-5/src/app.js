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
    ['rb', 'Откат одной полосой ½ R … 70 R (снять — прежние зелёные строки)', '#F6C9A6'],   // operator 30.12, on, kept in this browser; rblock235.js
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
  const SC11 = /*__SC11__*/null;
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
        // 30.12: a number of a family the server no longer builds (yesterday's RDR left on a page open overnight: «before»)
        // can never be proven and is not on screen; asked again and again it counted as a failure and slowed the check of
        // the new window's numbers to once a minute (its depth mark and frame wait for it). It is dropped; drawn again, it is counted anew.
        if (r.status && r.status !== 'ok' && !r.error && !(V && ctxKeys(V.ctx).has(sid))) {
          for (const p of list) P24.byKey.delete(p.key);
          P24.list = P24.list.filter(p => !list.includes(p)); continue;
        }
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
    L: { pts: true, zones: true, proj: true, strip: true, std: true, prev: true, pstd: true, vib: true, det: false, sweep: false, cells: false, s90: true, riz: true, rb: true },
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
      for (const k of [...tpLevels(ctx.F).map(L => L.k), ...rbFit(ctx)]) { const p = ctx.F.u2p(k / 10); if (isFinite(p)) { lo = Math.min(lo, p); hi = Math.max(hi, p); } }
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
    V.rb = rbOf(ctx);                 // the strip of the pullback (operator 30.12, rblock235.js), null while its layer is off
    if (rbOn()) V.tpFocus = null;     // … and it stands instead of the frame of one cell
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
    rbPlot(c);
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
    if (F && !continuationMode() && !rbOn()) drawNowMarks(c, ctx);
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
  // where the names stand in the right column: the more important first, each as near its line as its neighbours let it.
  // Six pushes can run in a circle between two neighbours; a name still in the way is then left out. Operator 28.12
  // («Поправить подпись PDL»: on ES the PDL, one point under today's DR low and the NY AM low, was a line without a name):
  // a level of the higher timeframes (PDH … PML, 'flag') is never left out. It stands on its own line, left of the names
  // that took its place (dx), also when the line runs at the very edge of the chart (inside = false). It comes after all
  // the others, so no other name moves or disappears because of it. Check: tests/line_names235.mjs
  function tagPlaces(vis, hOf, wOf, inside, height) {
    const placed = [], left = [], gap = (a, b) => (hOf(a) + hOf(b)) / 2;
    for (const q of vis.slice().sort((a, b) => b.pr - a.pr)) {
      if (!inside(q)) { left.push(q); continue; }
      let y = q.y;
      for (let tries = 0; tries < 6 && placed.some(p => Math.abs(p.y - y) < gap(p.q, q)); tries++) {
        const hit_ = placed.find(p => Math.abs(p.y - y) < gap(p.q, q));
        y = q.y >= hit_.y ? hit_.y + gap(hit_.q, q) : hit_.y - gap(hit_.q, q);
      }
      if (placed.some(p => Math.abs(p.y - y) < gap(p.q, q) - 1)) { if (q.shape === 'flag') left.push(q); continue; }
      placed.push({ y, q, dx: 0 });
    }
    for (const q of left) {
      const h = hOf(q), y = clamp(q.y, h / 2, height - h / 2), near = placed.filter(p => Math.abs(p.y - y) < gap(p.q, q) - 1);
      placed.push({ y, q, dx: Math.max(0, ...near.map(p => p.dx + wOf(p.q) + 5)) });
    }
    return placed;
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
    // a name needs room above and below its line; a line of PDH … PML is named up to the very edge (tagPlaces)
    const inside = q => q.y > 8 && q.y < V.plot.h - 6;
    for (const q of items.filter(q => inside(q) || (q.shape === 'flag' && q.y >= 0 && q.y <= V.plot.h)).sort((a, b) => a.y - b.y)) {
      const m = vis[vis.length - 1];
      // one tag for one place, but only within one family (same shape, same state): a hexagon never swallows a pill
      if (m && Math.abs(m.y - q.y) < 3 && !m.big && !q.big && (m.shape || '') === (q.shape || '') && !!m.reached === !!q.reached) { m.text += ' · ' + q.text; m.pr = Math.max(m.pr, q.pr); m.fs = Math.max(m.fs || 0, q.fs || 0) || undefined; continue; }
      vis.push(Object.assign({}, q));
    }
    // the room a label needs is its own height: a tag is fs + 5 px tall (9:30 is 17), a plain name 12
    const hOf = q => q.shape ? Math.round((q.fs || 10) + 5) + 1 : (CMP() ? 10 : 12);
    // 'flag' (PDH … PML, operator 03.12): a plate whose left end points at its line
    const tagPath = (shape, x, y, w, h) => {
      if (shape !== 'flag') return roundRect(c, x, y, w, h, shape === 'pill' ? h / 2 : shape === 'rect' ? 2 : 3);
      const k = h / 2; c.beginPath(); c.moveTo(x, y + k); c.lineTo(x + k, y); c.lineTo(x + w - 2, y); c.quadraticCurveTo(x + w, y, x + w, y + 2);
      c.lineTo(x + w, y + h - 2); c.quadraticCurveTo(x + w, y + h, x + w - 2, y + h); c.lineTo(x + k, y + h); c.closePath();
    };
    c.textBaseline = 'middle'; c.textAlign = 'right';
    const fontOf = q => q.font || ((q.big ? '600 ' + cfg.lineLbl + 'px ' : cfg.prevLbl + 'px ') + FONT);
    // a round badge is about as wide as it is tall; a plate keeps room on both sides of its word
    const tagW = (q, tw0, th) => q.shape === 'pill' ? Math.max(th + 2, tw0 + 9) : q.shape === 'flag' ? tw0 + 8 + th / 2 : tw0 + (q.shape === 'rect' ? 8 : 10);
    // the room a name takes in the column, from the price scale to its left end
    const wOf = q => {
      c.font = fontOf(q); if (q.tight) c.letterSpacing = '-0.3px';
      const tw0 = c.measureText(q.text).width; c.letterSpacing = '0px';
      return q.shape ? tagW(q, tw0, Math.round((q.fs || 10) + 5)) : tw0 + (q.ring ? 10 : 2);
    };
    const placed = tagPlaces(vis, hOf, wOf, inside, V.plot.h);
    // first every gap cut out of the lines, then the tags and names: a neighbour's gap never eats a tag (sixth round)
    RIZ.names = [];                  // the names' places, for the digits of the strong RIZ in the next frame (riz235.js)
    for (const { y, q, dx } of placed) {
      const w = wOf(q), x = xr - dx - w - 2, tw0 = w - (q.ring ? 10 : 2);
      c.fillStyle = C.bg;
      RIZ.names.push({ y, h: hOf(q), x });
      if (q.shape) c.fillRect(x, Math.round(q.y) - 2, V.plot.w - x, 4);
      else c.fillRect(xr - tw0 - 4, Math.round(q.y) - 1.5, V.plot.w - (xr - tw0 - 4), 3);
    }
    for (const { y, q, dx } of placed) {
      c.font = fontOf(q);
      const w = c.measureText(q.text).width + 6;
      if (q.shape) {                   // a filled tag on its line; greyed once the price has been at the level (sixth round)
        if (q.tight) c.letterSpacing = '-0.3px';
        const th = Math.round((q.fs || 10) + 5), tw = tagW(q, c.measureText(q.text).width, th), xt = xr - dx;
        tagPath(q.shape, xt - tw + 0.5, y - th / 2 + 0.5, tw - 1, th - 1);
        c.fillStyle = q.reached ? (q.shape === 'flag' ? rgba(q.col, 0.6) : rgba(mixHex(q.col, '#5F6672', 0.55), 0.8)) : rgba(q.col, q.shape === 'flag' ? 1 : 0.85); c.fill();
        c.fillStyle = q.reached ? 'rgba(11,12,16,.85)' : '#0B0C10';
        c.textAlign = 'center'; c.fillText(q.text, xt - (q.shape === 'flag' ? (tw - th / 2) / 2 : tw / 2), y + 0.5); c.textAlign = 'right';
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
    // confirmation and the break stay on the closed M5; the windows W1 / W2 with their voice and 70 / 50 follow the forming
    // M5 too since 29.12 (tp235.js::tpToday).
    const fm = ctx.live && ctx.D.bars.some(b => b.t === sl && b.t + 5 > F.act0) && sl < F.end ? reachOf(F, ctx, true) : null;
    const okRowLive = (ev, k) => !fm || (F._mx && PV[ev].get(k) ? fm.okCell0(ev, k, PV[ev].get(k).b) : fm.okK0(ev, k));
    const preRow = (ev, k) => ev === 'R' && F.rbx && Rch.preQ && Rch.preQ.k === k && !okRow(ev, k);
    // audit 2026-10-06: a band where today's final event can no longer lie (today's R is already deeper, today's X already
    // further) is faded whole and its label grey: this is what «the level has traded today» means
    const labels = [], focus = V.tpFocus?.shown && F === V.ctx.F ? V.tpFocus : null;
    const focusRow = (ev, k) => ev === 'R' && focus?.k === k;
    const RB = F === V.ctx.F ? V.rb : null, rbRow = ev => !!RB && ev === 'R' && info.R.hzi == null;   // the strip of the pullback (rblock235.js); a place under the mouse shows its rows as before
    let preY = null;                                                         // where «R 10:40», the time of today's pullback, stands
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
        const inRb = rbRow(ev) && RB.live && rbIn(RB, k), offRb = rbRow(ev) && RB.n >= RB_MIN && !inRb;
        if (inRb) a = Math.max(a, RB.few ? 0.5 : 0.8); else if (offRb) a *= 0.35;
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
          c.strokeStyle = rgba(cfg.okC, offRb ? 0.2 : 0.55); c.lineWidth = 1; c.beginPath();
          for (let s = -hh; s < len; s += 4) { c.moveTo(x + s, top + 0.5 + hh); c.lineTo(x + s + hh, top + 0.5); }
          c.stroke(); c.restore();
        }
        if (preRow(ev, k)) {                                               // the pullback before the top: a frame and its time
          c.strokeStyle = 'rgba(209,212,220,.7)'; c.lineWidth = 1; c.strokeRect(Math.round(x) + 0.5, Math.round(top) + 0.5, Math.max(4, Math.round(len) - 1), Math.max(2, Math.round(hh) - 1));
          if (Rch.preQ.T != null) { c.save(); c.font = '600 9px ' + FONT; c.textBaseline = 'middle'; c.fillStyle = 'rgba(209,212,220,.8)'; c.fillText('R ' + clk(Rch.preQ.T - 5), x + len + 3, (top + bot) / 2); c.restore(); preY = (top + bot) / 2; }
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
        if (rbRow(ev) && !on) { x += len; continue; }                       // its number is under the mouse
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
    // the two lines of a window without places of its own (drawn last, below): not beside a solid strip of the pullback, and
    // the strip's words keep clear of them (rblock235.js)
    const fewY = F._tp && F._tp.w && F._tp.why !== 'none' && F.zones.R && !F.zones.R.zones.length && !(RB && RB.n >= RB_FEW) ? (NAR ? 26 : 18) + (out.X[0] + out.R[0] ? 11 : 0) : null;
    if (RB) rbColumn(c, A_, top0, bot0, (y, fs, xa, xb) => free(y, fs, xa, xb) && (fewY == null || y - fs / 2 > fewY + 21) && (preY == null || Math.abs(y - preY) >= fs + 1), used);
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
    if (rDepth && !rbOn()) tpDrawRDepth(c, ctx, A_, top0, bot0);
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
    // operator 30.12: a window in force whose few sessions make no place of its own (tp-bands-4) left the chart empty, as if
    // its clusters were late; the column says so in two short lines, only then
    if (fewY != null) {
      const y = fewY;
      c.font = (NAR ? '600 9px ' : '600 10px ') + FONT; c.textBaseline = 'top'; c.fillStyle = tpWindowColor(F, ctx, F._tp.w);
      c.fillText(TP_NAME[F._tp.w] + ' мало', A_.x + (NAR ? 3 : 5), y); c.fillText('сессий: ' + F.N, A_.x + (NAR ? 3 : 5), y + 10);
    }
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
    if (ctx.solo || clOn()) return vcHit(ctx, x, y);        // under an eye of the clusters only what it draws answers the mouse (clusters235.js)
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
    if (h.k === 'vib' && h.v.week != null) return vcTip(h.v);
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
  // DR-LAB-SWPC-1.1 §8.4 (W01, A1): the cut is never hidden — when the clock's pill would leave the window (a break
  // day's longer event names at 1600 px) the event names of the toolbar fold, as they already do below 1500 px
  // measured only when what decides it changes (the window, the clock, the event names), so a full render forces no layout
  // 28.12: first the words of Volatility's quiet caption (slim), and only when that is not enough the date and the names (tight)
  function toolbarFit() {
    const tbar = dom('tb'), pillEl = dom('clock').querySelector('.pill'), fit = [window.innerWidth, dom('clock').textContent, dom('ev').textContent, dom('dayb').textContent,TRIAL.continuations,st.mode,clBarKey()].join('|');
    if (fit === P24.fit) return;
    P24.fit = fit; tbar.classList.remove('slim', 'tight');
    for (const step of ['slim', 'tight']) if (pillEl && pillEl.getBoundingClientRect().right > window.innerWidth) tbar.classList.add(step);
  }
  function toolbar(ctx) {
    const F = ctx.F;
    dom('sess').innerHTML = ORDER.map(k => '<button data-s="' + k + '" class="' + (k === st.session ? 'on' : '') + '">' + k + '</button>').join('');
    dom('inst').innerHTML = ['NQ', 'ES', 'YM'].map(k => '<button data-i="' + k + '" class="' + (k === A.inst ? 'on' : '') + '">' + k + '</button>').join('');
    for (const b of dom('mode').querySelectorAll('button')) b.classList.toggle('on', b.dataset.m === st.mode);
    const vw = F ? VW(F) : ctx.s.failed ? 'BRK' : 'CONF', nm = F ? F.names : { R: lbl('FF:PASSPORT-VIEW', 'name_R', null, vw), X: lbl('FF:PASSPORT-VIEW', 'name_X', null, vw) };
    // A freehand area belongs to the event currently in focus. Make that semantic choice explicit before the drag.
    const an = dom('antb');                                         // «Слой от Anthropic» (ant235.js): with TP and the candidate registry
    if (an) { an.hidden = !antAvail(); an.classList.toggle('on', antOn()); an.setAttribute('aria-pressed', antOn() ? 'true' : 'false'); }
    clToolbar(ctx);                                                  // «Кластеры DR» (clusters235.js, operator 09.12)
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
    if (FR.note) dom('apibar').insertAdjacentHTML('beforeend', frBar());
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
    toolbarFit();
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

  /*__INTEGRATION24__*/
  /*__PANEL24__*/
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
  /*__DRAWING235__*/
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
    else if (t.closest('#vcb')) vcToggle();                          // «Кластеры VI» (clusters235.js, operator 28.12)
    else if (t.closest('#vcw [data-w]')) vcWeek(+t.closest('[data-w]').dataset.w);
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
    if (k) { st.L[k] = e.target.checked; if (k === 'det') { st.detPin = false; } if (k === 'rb') rbKeep(st.L.rb); render(true); }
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
    // operator 30.12 («говорит W2 active, а кластеры ещё W1»): a read that landed just after a fixed mark waited for the next
    // one, up to 5.7 s behind the voice. While the server's reads come every 5 s the page follows them instead: the next look
    // is 0.4 s after the next read is due; an answer that has not moved though a read was due (it may come from the
    // server's 2 s memo) is asked again in 1.2 s, at most three times. The two looks after a minute's close stay; the other marks serve when the reads are late. The number of looks is the same.
    const got = A.day && A.day.fetched_at || '', due = Date.parse(got) + 5400;
    A.again = got === A.gotAt && now >= due ? (A.again || 0) + 1 : 0; A.gotAt = got;
    let at = next;
    if (!hidden && now - due < 10000 && A.again <= 3) {
      const near = [m0 + marks[0], m0 + marks[1], m0 + 60000 + marks[0]].find(t => t > now + 500);
      at = Math.min(near, Math.max(due, now + 1200));
    }
    const wait = at - now;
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
    frRestore();                                                     // the view kept over a reload to a new build (fresh235.js)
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
    st.L.rb = q.get('rb') != null ? q.get('rb') !== '0' : rbSaved();                          // the strip of the pullback as he left it; &rb=0 / &rb=1 for this visit only (rblock235.js)
    if (q.get('cells')) st.L.cells = true;                                                   // &cells=1: the layer «Клетки» (matrix235.js)                                                         // &geo=1: geometry for spec/ekran-24
    // &tp=0: the previous meaning (the table of 30.10); &tpw=W2: that window fixed (tp235.js, read at its start)
    if (q.get('hov')) { const a = q.get('hov').split(':'); st.hover = a[0] === 'pcell' ? { k: 'pcell', ev: a[1], k0: +a[2], k1: +a[2] + 1, src: 'proj' } : a[0] === 'tcell' ? { k: 'tcell', b0: +a[1], b1: +a[1] + 1, src: 'strip' } : null; if (st.hover && st.hover.ev) st.ev = st.hover.ev; }   // review snapshots
    cfgPanel();
    if (/^\d{4}-\d\d-\d\d$/.test(q.get('date') || '')) { A.src = 'hist'; A.date = q.get('date'); A.jump = true; st.rpWanted = at; }
    else if (at != null) { st.rp = at; st.session = sessOf(at) || st.session; st.userSession = true; fitSession(st.session); }
    frBoot(); render(true); loadDay(false); frStart();
  }
})();
