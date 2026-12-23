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
