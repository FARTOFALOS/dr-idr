// DR-LAB-23.5-SEM-1.0 (operator 2026-10-27) on the page: invariants that must hold on ANY real scene, so the check does
// not depend on hunting for convenient historical days (the logic scenes F1, F2, F3, F6 are synthetic: tests/sem235.py;
// SW F7, F8: tests/sweeps235.py). docs/DR-LAB-23-5-SEM-1.0.md.
// node tests/sem235_page.mjs [http://127.0.0.1:8735]   (a running 23.5 server with --integration)
import fs from 'node:fs';
import { startChrome, evaluate } from './trace_page.mjs';
const base = process.argv[2] || 'http://127.0.0.1:8735', b = await startChrome(), errors = [], out = 'lab/.runtime/sem235-page';
fs.mkdirSync(out, { recursive: true });
const map = JSON.parse(fs.readFileSync('integration/profile235-bindings.json', 'utf8'));
const allowed = [...new Set([...map.bindings.flatMap(x => x.estimands), ...map.accepted_inherited])];
let n = 0;
const pause = ms => new Promise(r => setTimeout(r, ms));
const ck = (ok, name) => { if (!ok) throw Error(name); n++; console.log('PASS ' + name); };
b.cdp.on('Runtime.exceptionThrown', e => errors.push(e.exceptionDetails.exception?.description || e.exceptionDetails.text));
// long and short, RDR and ODR; each at its cut and two later cuts of the same day (the BASE map must not move)
const scenes = [['NQ', 'RDR', '2025-12-17', ['11:10', '12:30', '15:00']], ['ES', 'RDR', '2025-11-12', ['11:00', '13:00', '15:30']],
  ['YM', 'ODR', '2025-10-20', ['04:30', '06:00', '07:30']], ['YM', 'RDR', '2025-12-18', ['11:00', '12:45', '15:45']]];
async function ready() {
  for (let i = 0; i < 400; i++) {
    const s = await evaluate(b.cdp, () => { const d = window.__d24, c = d?.cur(); return { ready: !!(c?.F?.N && c.F.zones && d.V?.plot && !d.contract().unchecked) }; });
    if (s.ready) return;
    await pause(150);
  }
  throw Error('23.5 did not settle');
}
try {
  await b.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const [inst, sess, date, cuts] of scenes) {
    const maps = [];
    for (const at of cuts) {
      const tag = `${inst} ${sess} ${date} ${at}`;
      await b.cdp.send('Page.navigate', { url: 'about:blank' });
      await b.cdp.send('Page.navigate', { url: `${base}/23-5/#date=${date}&inst=${inst}&session=${sess}&at=${at}` });
      await ready();
      const s = await evaluate(b.cdp, async allowed => {
        const d = window.__d24, c = d.cur(), F = c.F, S = window.__sem235, wait = ms => new Promise(r => setTimeout(r, ms));
        d.st.L.det = true; d.st.detPin = true; d.render(true); await wait(200);
        const res = { N: F.N, view: F.view, snap: F.r.snapshot_id, zones: [], violations: d.contract().violations.length };
        res.zones = ['R', 'X'].flatMap(ev => F.zones[ev].zones.map(z => [ev, z.label, z.zone_id, z.n_zone].join(':')));
        // 1. the status words and the visit are separate parts of each zone row; no «держится»
        const rows = [...document.querySelectorAll('#panel .p24-status')].map(e => ({ status: e.dataset.status, text: e.textContent, visit: e.nextElementSibling && e.nextElementSibling.classList.contains('p24-visit') }));
        res.rows = rows.length; res.rowsSplit = rows.every(r => r.visit); res.nZones = res.zones.length;
        res.holdsWord = /держится|зона невозможна|отработа/.test(document.body.innerText);
        res.statusWords = rows.every(r => (r.status === 'HOLDS' && /пока в зоне/.test(r.text)) || (r.status === 'POSSIBLE' && /ещё возможен/.test(r.text)) || (r.status === 'IMPOSSIBLE' && /уже исключён/.test(r.text)) || (r.status === 'STATUS_UNKNOWN' && /неизвестен/.test(r.text)) || r.status === 'WITHHELD');
        res.states = rows.map(r => r.status);
        // 2. what decided today's status rests on the exact mask: HOLDS its extreme's cell, POSSIBLE a non-empty admissible
        //    set, IMPOSSIBLE an empty one; a visit names a cell of the mask
        res.decided = true; res.visited = 0; res.emptyCellVisits = 0;
        for (const ev of ['R', 'X']) F.zones[ev].zones.forEach((z, i) => {
          const t = S.semToday(F, c, ev, z), s0 = d.zoneStatus(F, c, ev)[i], key = q => q[0] + '|' + q[1], mask = new Set(z.cell_mask.map(key));
          if (t.s !== s0) res.decided = false;
          if (s0 === 'HOLDS' && !(t.q && mask.has(key(t.q)))) res.decided = false;
          if (s0 === 'POSSIBLE' && !t.ok.length) res.decided = false;
          if (s0 === 'IMPOSSIBLE' && t.ok.length && !t.over) res.decided = false;
          if (t.ok.length + t.price.length + t.time.length !== z.cell_mask.length) res.decided = false;
          const vc = S.semVisitCell(F, c, z);
          if (vc) { res.visited++; if (!mask.has(vc.k + '|' + vc.b)) res.decided = false;
            if (!F.ev[ev].pts.some(q => q.k === vc.k && q.b === vc.b)) res.emptyCellVisits++; }
          // 3. the listed cells are exactly the mask: runs cover every cell, and nothing between the runs
          const cover = new Set(); for (const w of S.semRuns(z.cell_mask)) for (const [k0, k1] of w.runs) for (let k = k0; k < k1; k++) cover.add(k + '|' + w.b);
          if (cover.size !== mask.size || [...cover].some(x => !mask.has(x))) res.decided = false;
        });
        // 4. the zone's window lists its cells and what decided today's status
        if (F.zones.R.zones.length) {
          d.st.pin = { k: 'zone', ev: 'R', i: 0 }; d.render(true); await wait(250);
          const cells = document.querySelector('#detg .sem-cells'), z = F.zones.R.zones[0];
          res.maskText = !!cells && cells.textContent === S.semCellsText(F, z.cell_mask);
          res.whyRow = !!document.querySelector('#detg .sem-why') || d.zoneStatus(F, c, 'R')[0] === 'WITHHELD';
          res.number = /не стадия движения и не номер цели/.test(document.getElementById('detg').innerText);
          res.detWords = !/держится|зона невозможна|отработа/.test(document.getElementById('detg').innerText);
          // 5. hovering a zone never lights the other event's stars: R and X zones are two maps, not a route
          res.noRoute = ['R', 'X'].every(ev => F.zones[ev].zones.every((zz, i) => F.ev[ev === 'R' ? 'X' : 'R'].pts.every(q => d.emphOf(q, { k: 'zone', ev, i }, F, c) !== true)));
          d.st.pin = null; d.render(true); await wait(150);
        } else { res.maskText = res.whyRow = res.number = res.noRoute = res.detWords = true; }
        // 6. every witness of every drawn point is reachable: the lists of the points cover the drawn sessions
        const drawn = new Set((d.V.stars || []).map(q => q.ev + q.q.i)), reach = new Set();
        let stacked = 0;
        for (const st of d.V.stars || []) { const h = d.hit(st.x, st.y); if (h && h.k === 'pt') { for (const [e, i] of h.same) reach.add(e + i); if (h.same.length > 1) stacked++; } }
        res.reach = [...drawn].every(x => reach.has(x)); res.stacked = stacked;
        // 7. a star tells the first M5 of its final price and the horizon its finality rests on
        const s0 = (d.V.stars || [])[0];
        if (s0) { d.st.hover = d.hit(s0.x, s0.y); d.render(true); await wait(150); const t = document.getElementById('insp').innerText;
          res.star = /Итоговый (R|X)/.test(t) && /цена впервые достигнута/.test(t) && /итог по всему горизонту/.test(t); d.st.hover = null; d.render(true); }
        else res.star = true;
        // 8. history outside the zones stays visible as mass
        const panel = document.getElementById('panel').innerText;
        res.residual = /R вне зон/.test(panel) && /X вне зон/.test(panel) && (!(F.ev.R.unknown + F.ev.R.none) || /R не определено/.test(panel));
        // 9. every number on the page belongs to the 23.5 map's carriers (no former time x SD or PB carrier)
        const ests = [...new Set(d.passports().map(p => p.estimand))];
        res.foreign = ests.filter(e => !allowed.includes(e));
        res.zonePass = !F.zones.R.zones.length || ests.includes('EST:B-ZONE-R');
        return res;
      }, allowed);
      maps.push({ at, view: s.view, N: s.N, snap: s.snap, zones: s.zones });
      ck(s.violations === 0, tag + ': no contract violation on the page');
      ck(!s.holdsWord && s.detWords, tag + ': no «держится», «зона невозможна» or «отработала» on the page, nor in the zone window');
      ck(s.rows === s.nZones && s.rowsSplit && s.statusWords, tag + `: every zone row says today's final event and its visit as two parts (${s.states.join(', ') || 'no zones'})`);
      ck(s.decided, tag + `: what decided each status rests on the exact cells (${s.visited} visited, ${s.emptyCellVisits} of them an empty cell)`);
      ck(s.maskText && s.whyRow && s.number, tag + ': the zone window lists its exact cells, what decided today\'s status, and what its number means');
      ck(s.noRoute, tag + ': a zone lights only its own event: no R→X route');
      ck(s.reach, tag + `: every drawn session is reachable from its point (${s.stacked} points hold several)`);
      ck(s.star, tag + ': a star names the first M5 of its final price and the whole horizon');
      ck(s.residual, tag + ': history outside the zones and the undetermined stay visible');
      ck(!s.foreign.length && s.zonePass, tag + ': every number on the page is a carrier of the 23.5 map' + (s.foreign.length ? ' — not: ' + s.foreign.join(', ') : ''));
    }
    // within one family view: after a DR break the screen shows the break family — another activation and question,
    // by design — so the comparison is per view
    for (const view of [...new Set(maps.map(m => m.view))]) {
      const g = maps.filter(m => m.view === view);
      ck(g.every(m => m.N === g[0].N && m.snap === g[0].snap && JSON.stringify(m.zones) === JSON.stringify(g[0].zones)),
        `${inst} ${sess} ${date} (${view}): F, N and every zone's share are the same at ${g.map(m => m.at).join(', ')} — today's path does not rewrite BASE`);
    }
  }
  // 10. the click walks a point's sessions in order and then lets go (first, second, …, off)
  await b.cdp.send('Page.navigate', { url: 'about:blank' });
  await b.cdp.send('Page.navigate', { url: `${base}/23-5/#date=2025-12-17&inst=NQ&session=RDR&at=11:10` });
  await ready();
  const cyc = await evaluate(b.cdp, async () => {
    const d = window.__d24, wait = ms => new Promise(r => setTimeout(r, ms)); d.render(true); await wait(200);
    const s = (d.V.stars || []).find(q => { const h = d.hit(q.x, q.y); return h && h.same && h.same.length > 1; });
    if (!s) return { none: true };
    const same = d.hit(s.x, s.y).same, cv = document.getElementById('cv'), r = cv.getBoundingClientRect(), seq = [];
    const fire = type => cv.dispatchEvent(new MouseEvent(type, { clientX: r.left + s.x, clientY: r.top + s.y, bubbles: true }));
    for (let i = 0; i <= same.length; i++) { fire('mousedown'); fire('mouseup'); await wait(200); seq.push(d.st.pin ? d.st.pin.ev + d.st.pin.i : null); }
    return { same: same.map(([e, i]) => e + i), seq };
  });
  ck(cyc.none || JSON.stringify(cyc.seq) === JSON.stringify([...cyc.same, null]), 'a click walks the sessions of one point in order, then lets go' + (cyc.none ? ' (no stacked point here)' : ' (' + cyc.same.join(' → ') + ' → off)'));
  const shot = await b.cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(out + '/last.png', Buffer.from(shot.data, 'base64'));
  ck(!errors.length, 'no page exceptions');
  console.log('ALL GOOD · ' + n + ' checks');
} catch (e) {
  console.log('FAIL ' + e.message); if (errors.length) console.log(errors.join('\n')); process.exitCode = 1;
} finally { await b.close?.(); }
