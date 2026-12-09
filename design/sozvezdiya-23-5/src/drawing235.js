  const annotationTools235 = { select: 'Выбор', ray: 'Луч вправо', fib: 'Фибоначчи', box: 'Прямоугольник',
    vertical: 'Вертикаль', path: 'Траектория', gann: 'Бокс Ганна', short: 'Шорт', long: 'Лонг',
    circle: 'Круг', text: 'Текст', line: 'Линия тренда', oval: 'Овал', pen: 'Карандаш' };
  const annotationSingle235 = ['text','ray','vertical','long','short'];
  const annotationButtons235 = { ray:'↦', box:'▭', circle:'○', text:'Т', line:'⟋' };
  const annotationPosition235 = q => q.type === 'long' || q.type === 'short';
  const annotationFib235 = [0, .236, .382, .5, .618, .786, 1, 1.272, 1.618];
  const annotationStorage235 = 'drlab.d235.drawings.v1';
  const annotationMenu235 = dom('draw235-menu'), annotationText235 = dom('draw235-text');
  const annotation235 = { byDay: {}, tool: 'select', scope: '', selected: null, drag: null, edit: null };
  try {
    const stored = JSON.parse(localStorage.getItem(annotationStorage235));
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) annotation235.byDay = stored;
  } catch (_) { /* optional browser storage */ }
  // the split screen (operator 02.12): drawings saved by another window are taken here, so this window's next save keeps them
  addEventListener('storage', e => {
    if (e.key !== annotationStorage235) return;
    try { const v = JSON.parse(e.newValue); annotation235.byDay = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { /* keep */ }
    if (!annotation235.drag) { annotationUI235(); redraw(); }
  });
  const annotationDay235 = ctx => ctx.D?.iso ? A.inst + '|' + ctx.D.iso : '';
  const annotationList235 = () => annotation235.byDay[annotation235.scope] || [];
  function annotationSave235() {
    try { localStorage.setItem(annotationStorage235, JSON.stringify(annotation235.byDay)); return true; }
    catch (_) {
      dom('draw235-status').textContent = 'Браузер не сохранил изменения.';
      dom('draw235-object-panel').hidden = false;
      dom('draw235-objects').setAttribute('aria-expanded','true');
      return false;
    }
  }
  function annotationUI235() {
    const a = annotation235;
    for (const b of dom('draw235-tools').children) b.setAttribute('aria-pressed', String(a.tool === b.dataset.draw));
    if (dom('draw235-object-panel').hidden) return;
    const list = annotationList235();
    dom('draw235-count').textContent = 'Объекты · ' + list.length;
    dom('draw235-list').replaceChildren(...list.map((q, i) => {
      const row = document.createElement('div'), pick = document.createElement('button'), del = document.createElement('button');
      pick.textContent = q.type === 'text' ? q.text : annotationTools235[q.type] + ' ' + (i+1);
      pick.setAttribute('aria-pressed', String(q.id === a.selected)); pick.dataset.pick = q.id;
      del.textContent = '×'; del.dataset.remove = q.id; del.setAttribute('aria-label', 'Удалить ' + pick.textContent);
      row.append(pick, del); return row;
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
    annotationMenu235.hidden = true;
    annotation235.tool = m.tool; annotation235.selected = null; annotationUI235(); redraw();
  });
  function annotationTool235(tool) {
    annotationMenu235.hidden = true;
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
    if (e.target.dataset.pick) {
      annotation235.tool = 'select'; annotation235.drag = null; annotation235.selected = e.target.dataset.pick; annotationUI235(); redraw();
    }
    if (e.target.dataset.remove) annotationDelete235(e.target.dataset.remove);
  };
  function annotationDelete235(id) {
    const a = annotation235;
    annotationMenu235.hidden = true;
    a.byDay[a.scope] = annotationList235().filter(d => d.id !== id);
    if (a.selected === id) a.selected = null;
    if (!a.byDay[a.scope].length) delete a.byDay[a.scope];
    annotationUI235(); annotationSave235(); redraw();
  }
  dom('draw235-color').onchange = e => {
    const q = annotationList235().find(d => d.id === annotation235.selected);
    if (q) { q.color = e.target.value; annotationSave235(); redraw(); }
  };
  dom('draw235-remove').onclick = () => {
    if (annotation235.selected) annotationDelete235(annotation235.selected);
  };
  document.addEventListener('pointerdown', e => {
    if (!annotationMenu235.contains(e.target)) annotationMenu235.hidden = true;
  });
  const annotationPixel235 = a => [V.X(a.t), V.Y(a.p)];
  const annotationPoint235 = (x,y) => ({ t: V.T(clamp(x,0,V.plot.w)), p: V.P(clamp(y,0,V.plot.h)) });
  const annotationInside235 = (x,y) => V && x >= 0 && x < V.plot.w && y >= 0 && y < V.plot.h-(V.stripOn ? V.bandOv || 0 : 0);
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
  const annotationHandleAt235 = (q,x,y) => q ? annotationHandles235(q).find(h => Math.hypot(h.x-x,h.y-y) <= 8) : null;
  // what the mouse is over (TradingView: the handles show on hover, the cursor tells what a press will do)
  function annotationHover235(x,y) {
    const a = annotation235;
    if (a.drag) return null;
    if (!a.scope || !annotationInside235(x,y)) { if (a.hover) { a.hover = null; redraw(); } return null; }
    if (a.tool !== 'select') return 'crosshair';
    const sel = annotationList235().find(d => d.id === a.selected);
    let h = annotationHandleAt235(sel,x,y), q = h ? sel : null;
    if (!q) { q = annotationAt235(x,y) || null; h = annotationHandleAt235(q,x,y); }
    const id = q ? q.id : null;
    if (id !== a.hover) { a.hover = id; redraw(); }
    return h ? h.cur : q ? 'pointer' : null;
  }
  function drawAnnotations235(c, ctx) {
    const a = annotation235, scope = annotationDay235(ctx);
    if (a.scope !== scope) {
      a.scope = scope; a.selected = a.drag = a.edit = null;
      annotationMenu235.hidden = annotationText235.hidden = true; annotationUI235();
    }
    if (!scope) return;
    c.save();
    for (const q of [...annotationList235(), ...(a.drag?.draft ? [a.drag.draft] : [])]) {
      const active = a.selected === q.id, p = annotationPixel235(q.a), b = annotationPixel235(q.b);
      const [x,y] = p, [u,v] = b;
      // as in TradingView the selected drawing keeps its width; it shows its handles instead
      c.strokeStyle = c.fillStyle = q.color; c.lineWidth = 1.5;
      c.setLineDash([]); c.textAlign = 'left'; c.textBaseline = 'bottom'; c.font = '600 12px ' + FONT;
      if (q.id === a.edit?.q.id) continue;
      if (q.type === 'text') {
        c.strokeStyle = C.bg; c.lineWidth = 3; c.strokeText(q.text,x+3,y); c.fillText(q.text,x+3,y);
      } else if (annotationPosition235(q)) {
        for (const [point,color] of [[q.target,'#52ba8b'],[q.stop,'#e3737f']]) {
          const [,edge] = annotationPixel235(point);
          c.fillStyle = color; c.globalAlpha = .23; c.fillRect(x,y,u-x,edge-y); c.globalAlpha = 1;
          c.fillRect(Math.min(x,u),edge,Math.abs(u-x),1);
        }
        c.fillStyle = q.color; c.fillRect(Math.min(x,u),y,Math.abs(u-x),1);
        if (active) {
          const risk = Math.abs(q.a.p-q.stop.p), reward = Math.abs(q.target.p-q.a.p);
          if (risk > 0) c.fillText('R:R ' + (reward/risk).toFixed(2),Math.min(x,u)+4,y-4);
        }
      } else if (['box','oval','circle'].includes(q.type)) {
        c.beginPath();
        if (q.type === 'box') c.rect(Math.min(x,u),Math.min(y,v),Math.abs(u-x),Math.abs(v-y));
        else if (q.type === 'circle') c.arc(x,y,Math.hypot(u-x,v-y),0,2*Math.PI);
        else c.ellipse((x+u)/2,(y+v)/2,Math.abs(u-x)/2,Math.abs(v-y)/2,0,0,2*Math.PI);
        c.globalAlpha = .13; c.fill(); c.globalAlpha = 1; c.stroke();
      } else {
        const labelY = [];
        for (const [x1,y1,x2,y2,f] of annotationLines235(q,p,b)) {
          c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke();
          if (f != null && labelY.every(y => Math.abs(y-y1) >= 11)) {
            labelY.push(y1); c.font = '10px ' + FONT; c.fillText(String(f),Math.max(x1+3,3),y1-2);
          }
        }
      }
      // round handles, as TradingView's: full on the selected drawing, fainter on the one under the mouse
      if ((active || a.hover === q.id) && q.id !== a.drag?.draft?.id) for (const h of annotationHandles235(q)) {
        c.beginPath(); c.arc(h.x,h.y,4.5,0,2*Math.PI); c.fillStyle = C.bg; c.fill();
        c.lineWidth = 1.5; c.strokeStyle = rgba(q.color, active ? 1 : 0.6); c.stroke();
      }
    }
    c.restore();
  }
  function annotationHit235(q,x,y) {
    const [a,b] = [annotationPixel235(q.a),annotationPixel235(q.b)];
    const [u,v] = a, [w,h] = b;
    if (annotationPosition235(q)) {
      const levels = [q.stop,q.target].map(point => annotationPixel235(point)[1]);
      return x >= Math.min(u,w)-4 && x <= Math.max(u,w)+4 && y >= Math.min(...levels)-4 && y <= Math.max(...levels)+4;
    }
    if (q.type === 'box' || q.type === 'gann') return x >= Math.min(u,w)-4 && x <= Math.max(u,w)+4 && y >= Math.min(v,h)-4 && y <= Math.max(v,h)+4;
    if (q.type === 'circle') return Math.hypot(x-u,y-v) <= Math.hypot(w-u,h-v)+4;
    if (q.type === 'oval') return ((x-(u+w)/2)/(Math.abs(w-u)/2+4))**2 + ((y-(v+h)/2)/(Math.abs(h-v)/2+4))**2 <= 1;
    if (q.type === 'text') {
      g2.save(); g2.font = '600 12px ' + FONT;
      const width = g2.measureText(q.text).width; g2.restore();
      return x >= u-5 && x <= u+width+8 && y >= v-15 && y <= v+5;
    }
    return annotationLines235(q,a,b).some(([x0,y0,x1,y1]) => {
      const dx=x1-x0, dy=y1-y0, k=clamp(((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(x-x0-k*dx,y-y0-k*dy)<7;
    });
  }
  const annotationAt235 = (x,y) => annotationInside235(x,y) &&
    [...annotationList235()].reverse().find(q => annotationHit235(q,x,y));
  function annotationContext235(e,x,y) {
    const q = annotationAt235(x,y);
    if (!q) return false;
    e.preventDefault();
    annotationFinishText235(true);
    annotation235.tool = 'select'; annotation235.drag = null; annotation235.selected = q.id;
    dom('draw235-edit').hidden = q.type !== 'text';
    dom('draw235-color').value = q.color;
    annotationMenu235.hidden = false;
    annotationMenu235.style.left = clamp(e.clientX,0,innerWidth-annotationMenu235.offsetWidth-4)+'px';
    annotationMenu235.style.top = clamp(e.clientY,0,innerHeight-annotationMenu235.offsetHeight-4)+'px';
    annotationUI235(); redraw(); dom('draw235-remove').focus({preventScroll:true});
    return true;
  }
  function annotationDown235(x,y) {
    const a = annotation235;
    if (!a.scope || !annotationInside235(x,y)) return false;
    annotationFinishText235(true);
    const p = annotationPoint235(x,y);
    if (a.tool === 'select') {
      // a handle of the selected drawing first, then a handle or the body of the drawing under the mouse (TradingView:
      // a handle shown on hover can be dragged at once, without selecting first)
      const prior = annotationList235().find(d => d.id === a.selected);
      let hnd = annotationHandleAt235(prior,x,y), q = hnd ? prior : null;
      if (!q) { const under = annotationAt235(x,y) || annotationList235().find(d => d.id === a.hover && annotationHandleAt235(d,x,y)); hnd = annotationHandleAt235(under,x,y); q = under || null; }
      const anchor = hnd ? hnd.k : undefined;
      if (!q && !a.selected) return false;
      a.selected = q?.id || null;
      if (q) a.drag = { q, x, y, start:p, anchor, original:structuredClone(q) };
      annotationUI235(); redraw(); return Boolean(q);
    }
    if (a.drag?.waiting) { a.drag.waiting = false; return true; }
    a.drag = { x, y, draft:{ id:crypto.randomUUID(), type:a.tool, a:p,b:p,color:'#f4c267' } };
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
      } else if (shiftKey && q.type === 'line') {
        const angle = Math.round(Math.atan2(dy,dx)/(Math.PI/4))*Math.PI/4, length = Math.hypot(dx,dy);
        q.b = annotationPoint235(left+Math.cos(angle)*length,top+Math.sin(angle)*length);
      } else q.b = p;
    } else {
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
        d.q.a = shift(d.original.a); d.q.b = shift(d.original.b);
        if (d.original.points) d.q.points = d.original.points.map(shift);
        if (d.original.stop) { d.q.stop = shift(d.original.stop); d.q.target = shift(d.original.target); }
      }
    }
    redraw(); return true;
  }
  function annotationCommit235(q) {
    const a = annotation235;
    const was = a.tool;
    a.drag = null; (a.byDay[a.scope] ||= []).push(q); a.selected = q.id; a.tool = 'select';
    annotationUI235(); annotationSave235(); redraw();
    if (was !== 'select') annotationTell235('select');
  }
  function annotationUp235(x,y,shiftKey) {
    const a = annotation235, d = a.drag;
    if (!d || d.waiting) return false;
    annotationMove235(x,y,shiftKey);
    if (d.draft) {
      const q = d.draft;
      if (!annotationSingle235.includes(q.type) && Math.hypot(x-d.x,y-d.y)<4) {
        d.waiting = true; redraw(); return true;
      }
      if (q.type === 'text') {
        annotationTool235('select'); annotationEditText235(q,true);
      } else annotationCommit235(q);
      return true;
    }
    a.drag = null;
    if (d.moved) annotationSave235();
    redraw(); return true;
  }
  function annotationKey235(e) {
    if (e.key === 'Escape') {
      if (!annotationMenu235.hidden) { annotationMenu235.hidden = true; e.preventDefault(); return true; }
      if (annotation235.tool === 'select' && !annotation235.drag && !annotation235.selected) return false;
      const d = annotation235.drag;
      if (d?.q) Object.assign(d.q,d.original);
      annotationTool235('select'); e.preventDefault(); return true;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && annotation235.selected && !annotation235.edit) {
      annotationDelete235(annotation235.selected); e.preventDefault(); return true;
    }
    return false;
  }
  function annotationEditText235(q,newObject=false) {
    const [x,y] = annotationPixel235(q.a), rect = cv.getBoundingClientRect();
    annotation235.edit = {q,newObject};
    annotationMenu235.hidden = true;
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
    if (save && value) {
      edit.q.text = value;
      if (edit.newObject) { annotationCommit235(edit.q); return; }
      annotationSave235(); annotationUI235();
    }
    redraw();
  }
  annotationText235.onblur = () => annotationFinishText235(true);
  annotationText235.onkeydown = e => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault(); annotationFinishText235(e.key === 'Enter');
    }
  };
  dom('draw235-edit').onclick = () => {
    const q = annotationList235().find(d => d.id === annotation235.selected);
    if (q?.type === 'text') annotationEditText235(q);
  };
  // a double click: a text is edited in place; any other drawing opens its menu (TradingView opens its settings there)
  function annotationDouble235(x,y,e) {
    const q = annotationAt235(x,y);
    if (!q) return false;
    if (q.type === 'text') { annotationEditText235(q); return true; }
    return e ? annotationContext235(e,x,y) : false;
  }
