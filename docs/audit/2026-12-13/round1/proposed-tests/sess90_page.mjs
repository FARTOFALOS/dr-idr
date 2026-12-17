// Proposed test (audit 13.12): the page side of «Сессии 90» (design/sozvezdiya-23-5/src/sess90235.js::sess90Lines) on a
// fixed day record of the shape lab/sess90.py gives (GET /api/day → sess90). No server, no browser: the function is cut
// out of the source and run in node:vm with the two globals it reads (A, NOW).
// Asserts: live only; a session not ended by the minute is not drawn; a level within half a tick of PDH … PML is not
// drawn; names «London High» (today), «Previous NY AM Low» (the previous trading day), «Asia High 04.01» (older); a take
// counts only before the minute (live: NOW + 5, replay: the observed minute).
// Run: node sess90_page.mjs            (repo root from DR_IDR_ROOT, else the parent of this file's folder)
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = process.env.DR_IDR_ROOT || resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(ROOT, 'design/sozvezdiya-23-5/src/sess90235.js'), 'utf8');

function cut(text, head) {
  const i = text.indexOf(head);
  if (i < 0) throw new Error('not found: ' + head);
  let depth = 0;
  for (let j = text.indexOf('{', i); j < text.length; j++) {
    if (text[j] === '{') depth++;
    else if (text[j] === '}' && --depth === 0) return text.slice(i, j + 1);
  }
  throw new Error('unbalanced: ' + head);
}

const fn = cut(src, 'function sess90Lines(ctx)');
const ctxVm = vm.createContext({ A: null, NOW: 0 });
vm.runInContext(fn + '\nthis.sess90Lines = sess90Lines;', ctxVm);
const run = (A, NOW, ctx) => { ctxVm.A = A; ctxVm.NOW = NOW; return JSON.parse(JSON.stringify(ctxVm.sess90Lines(ctx))); };

let ok = 0; const bad = [];
const check = (name, cond, detail) => { if (cond) ok++; else bad.push('FAIL ' + name + (detail === undefined ? '' : ': ' + JSON.stringify(detail))); };

const day = {
  date: '2026-01-07', tick: 0.25,
  refs: { PDH: 113, PDL: 80, PWH: null, PWL: null, PMH: null, PML: null },
  sess90: [
    { name: 'ASIA', start: -100000, end: -100000, hi: 115, lo: 85, td: '2026-01-05', d0: '04.01', hiT: null, loT: null },
    { name: 'NY AM', start: -960, end: -660, hi: 113.1, lo: 90, td: '2026-01-06', d0: '06.01', hiT: null, loT: null },
    { name: 'LONDON', start: 0, end: 480, hi: 112, lo: 88, td: '2026-01-07', d0: '07.01', hiT: 660, loT: null },
    { name: 'NY AM', start: 480, end: 780, hi: 113.25, lo: 87, td: '2026-01-07', d0: '07.01', hiT: 840, loT: null },
  ],
};
const brief = r => r.map(z => [z.name, z.p, z.hit]);

check('not live: nothing', run({ src: 'file', day }, 700, { live: true }).length === 0);
check('no sess90 in the day: nothing', run({ src: 'live', day: { ...day, sess90: undefined } }, 700, { live: true }).length === 0);

const live = brief(run({ src: 'live', day }, 700, { live: true }));
check('live 11:40: names, PDH twin skipped, running NY AM not drawn, take before now', JSON.stringify(live) === JSON.stringify([
  ['Asia High 04.01', 115, null], ['Asia Low 04.01', 85, null],
  ['Previous NY AM Low', 90, null],
  ['London High', 112, 660], ['London Low', 88, null]]), live);

const replay = brief(run({ src: 'live', day }, 900, { live: false, obs: 650 }));
check('replay 10:50: the take at 11:00 has not happened yet', JSON.stringify(replay.find(z => z[0] === 'London High')) === JSON.stringify(['London High', 112, null]), replay);
check('replay 10:50: NY AM of today not ended', !replay.some(z => z[0].startsWith('NY AM') && !z[0].startsWith('Previous')), replay);

const after = brief(run({ src: 'live', day }, 900, { live: true }));
check('live 15:00: NY AM high 113.25 is one tick from PDH 113 and is drawn, taken at 14:00', after.some(z => z[0] === 'NY AM High' && z[1] === 113.25 && z[2] === 840), after);

for (const b of bad) console.log(b);
console.log(bad.length ? `sess90_page: ${bad.length} FAILED · ${ok} ok` : `sess90_page: ALL GOOD · ${ok} checks`);
process.exit(bad.length ? 1 : 0);
