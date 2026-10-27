  // ================= 23.5 · DR-LAB-23.5-SEM-1.0 (operator 2026-10-27, docs/DR-LAB-23-5-SEM-1.0.md) =================
  // What a zone's facts of today rest on, so the computed area (the zone-map-3 cell mask) can be checked, not only its
  // frame or its haze: the exact cells per 15-minute window (adjacent cells joined into runs, holes kept), the cell a visit
  // touched, and what decided today's status — the cell of today's extreme (HOLDS), the set of cells still admissible
  // (POSSIBLE), or why none is left (IMPOSSIBLE: price, time, the block's end — a property of the set, not of one cell).
  // The same rules as zoneStatus and visitState; the words are FF:SEM235-* of the candidate edition. Shown in the zone's
  // details window only, never over the candles (operator 2026-10-06).
  function semRuns(cells) {
    const by = new Map();
    for (const [k, b] of cells) { if (!by.has(b)) by.set(b, []); by.get(b).push(k); }
    return [...by].sort((a, c) => a[0] - c[0]).map(([b, ks]) => {
      ks.sort((x, y) => x - y);
      const runs = [];
      for (const k of ks) { const r = runs[runs.length - 1]; if (r && r[1] === k) r[1] = k + 1; else runs.push([k, k + 1]); }
      return { b, runs };
    });
  }
  const semWin = (F, b) => clk(F.f + 15 * b) + '–' + clk(F.f + 15 * b + 15);
  const semCellsText = (F, cells) => semRuns(cells).map(w => semWin(F, w.b) + ': ' + w.runs.map(r => band(r[0], r[1])).join('; ')).join(' · ');
  const semCell = (F, k, b) => band(k, k + 1) + ' SD × ' + semWin(F, b);
  // the identity of a final event: «итоговый R (откат)»; the trader's word stays its gloss (SEM-1.0 §6)
  const semIdent = (F, ev) => REVIEW ? lbl('FF:SEM235-STAR', 'ident', { ev, name: F.names[ev].toLowerCase() }) : F.names[ev].toLowerCase();
  const semCap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const zst235 = (s, ev) => s === 'WITHHELD' ? '—' : REVIEW ? lbl('FF:SEM235-TODAY-Z', s, { ev }) : zst(s);
  // today's extreme and the cells of the zone sorted by what still admits today's final event there (zoneStatus's rules)
  function semToday(F, ctx, ev, z) {
    const i = F.zones[ev].zones.indexOf(z), s = zoneStatus(F, ctx, ev)[i];
    const sl = sliceOf(ctx), rows = todayRows(F, ctx), w = F.w0t, last = F.end - 5;
    let q = null, v10 = null;
    if (rows.length) {
      let j = 0;
      for (let n = 1; n < rows.length; n++) if (ev === 'R' ? rows[n].lo < rows[j].lo : rows[n].hi > rows[j].hi) j = n;
      const v = ev === 'R' ? rows[j].lo : rows[j].hi;
      q = [fdiv(10 * v, w), Math.floor((rows[j].T - 5 - F.f) / 15)]; v10 = 10 * v;
    }
    const open = b => F.f + 15 * b + 10 >= sl && F.f + 15 * b <= last;
    const further = k => q == null || (ev === 'R' ? k * w < v10 : (k + 1) * w > v10);
    const ok = [], price = [], time = [];
    for (const [k, b] of z.cell_mask) (further(k) ? (open(b) ? ok : time) : price).push([k, b]);
    return { s, q, ok, price, time, over: sl > last, total: z.cell_mask.length };
  }
  function semWhy(F, ctx, ev, z) {
    const T = 'FF:SEM235-TODAY-Z', d = semToday(F, ctx, ev, z);
    if (d.s === 'HOLDS' && d.q) return lbl(T, 'why_holds', { ev, cell: semCell(F, d.q[0], d.q[1]) });
    if (d.s === 'POSSIBLE') return lbl(T, 'why_possible', { n: d.ok.length, total: d.total, cells: semCellsText(F, d.ok) });
    if (d.s === 'IMPOSSIBLE') {
      const r = [];
      if (d.over) r.push(lbl(T, 'reason_block'));
      else {
        if (d.price.length) r.push(lbl(T, 'reason_price_' + ev, { n: d.price.length }));
        if (d.time.length) r.push(lbl(T, 'reason_time', { n: d.time.length }));
      }
      return lbl(T, 'why_impossible', { reasons: r.join(', ') });
    }
    if (d.s === 'STATUS_UNKNOWN') return lbl(T, 'why_unknown', { act: lbl('FF:PASSPORT-VIEW', 'act_gen', null, VW(F)) });
    return '';
  }
  // the cell of the mask today's closed M5 touched first (the same cell targetMarker puts its mark on)
  function semVisitCell(F, ctx, z) {
    const v = visitState(F, ctx, null, null, z);
    if (v.state !== 'VISITED') return null;
    const row = todayRows(F, ctx).find(r => r.T === v.t), b = Math.floor((v.t - 5 - F.f) / 15), w = F.w0t;
    const c = row && z.cell_mask.find(([k, bb]) => bb === b && 10 * row.lo < (k + 1) * w && 10 * row.hi >= k * w);
    return c ? { k: c[0], b: c[1], t: v.t } : null;
  }
  // the zone's details: its number, the meaning of its time, its exact cells (SEM-1.0 §8, §10, §14)
  function semMaskRows(F, ev, z) {
    if (!REVIEW) return '';
    const M = 'FF:SEM235-MASK';
    return dRow(lbl(M, 'number'), esc(lbl(M, 'number_v', { label: z.label }))) +
      dRow(lbl(M, 'time'), esc(lbl(M, 'time_v', { ev }))) +
      dRow(lbl(M, 'cells'), '<span class="sem-cells">' + esc(semCellsText(F, z.cell_mask)) + '</span> <span class="k">' + lbl(M, 'cells_k') + '</span>');
  }
  function semWhyRow(F, ctx, ev, z) {
    if (!REVIEW || !ctx) return '';
    const vc = semVisitCell(F, ctx, z), why = semWhy(F, ctx, ev, z);
    if (!why && !vc) return '';
    return dRow(lbl('FF:SEM235-TODAY-Z', 'row_why'), '<span class="sem-why">' + esc(why) + '</span>' +
      (vc ? ' · <span class="sem-visit-cell">' + esc(lbl('FF:SEM235-MASK', 'visit_cell', { cell: semCell(F, vc.k, vc.b) })) + '</span>' : ''));
  }
  // the zone-map-3 study figure (EST:ZM3-STUDY) names the same three machine states; in 23.5 with their 23.5 words. The
  // numbers are the server's; if its sentence ever changes shape, the server's own text stays
  const semStudy = t => {
    const m = /сбывалась в ([\d,]+ \/ [\d,]+ \/ [\d,]+) %, «возможна» — в ([\d,]+ \/ [\d,]+ \/ [\d,]+) %/.exec(t || '');
    return REVIEW && m ? lbl('FF:SEM235-TODAY-Z', 'study', { holds: m[1], possible: m[2] }) : t;
  };
  window.__sem235 = { semRuns, semCellsText, semToday, semVisitCell, semStudy };
