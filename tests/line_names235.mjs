// where the names of the lines stand in the right column of 23.5 (design/sozvezdiya-23-5/src/app.js::tagPlaces, operator
// 28.12.2026 «Поправить подпись PDL»). No server, no browser, no market data: the function is cut out of the source.
// Asserts: the case of ES 28.12 (PDL a point under «DR» and «NY AM Low», also when it runs along the chart's lower edge)
// keeps all four names; on 20 000 made-up columns every other name stands exactly where the rule before 28.12 put it, every
// line of PDH … PML has its tag, a tag that found its place taken stands on its own line, on nothing and whole in the chart.
// Run: node tests/line_names235.mjs
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(ROOT, 'design/sozvezdiya-23-5/src/app.js'), 'utf8');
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
const tagPlaces = new Function('clamp', cut(src, 'function tagPlaces(') + '\nreturn tagPlaces;')((v, a, b) => Math.max(a, Math.min(b, v)));

// the rule as it was before 28.12: a name still in the way after six pushes was dropped, whatever it was
function before(vis, gap) {
  const placed = [];
  for (const q of vis.slice().sort((a, b) => b.pr - a.pr)) {
    let y = q.y;
    for (let tries = 0; tries < 6 && placed.some(p => Math.abs(p.y - y) < gap(p.q, q)); tries++) {
      const hit = placed.find(p => Math.abs(p.y - y) < gap(p.q, q));
      y = q.y >= hit.y ? hit.y + gap(hit.q, q) : hit.y - gap(hit.q, q);
    }
    if (placed.some(p => Math.abs(p.y - y) < gap(p.q, q) - 1)) continue;
    placed.push({ y, q });
  }
  return placed;
}

let ok = 0; const bad = [];
const check = (name, cond, detail) => { if (cond) ok++; else bad.push('FAIL ' + name + (detail === undefined ? '' : ': ' + JSON.stringify(detail))); };
// the heights of drawTags: one chart, and 2–3 charts side by side (names a fifth smaller); a width by the number of letters
const rows = compact => { const hOf = q => q.shape ? Math.round((q.fs || 10) + 5) + 1 : (compact ? 10 : 12); return { hOf, gap: (a, b) => (hOf(a) + hOf(b)) / 2 }; };
const wOf = q => q.text.length * 5.5 + (q.shape ? 16 : 2);
const insideOf = height => q => q.y > 8 && q.y < height - 6;
const at = (P, text) => { const p = P.find(q => q.q.text === text); return p && { y: Math.round(p.y), dx: Math.round(p.dx) }; };

// ---------- ES, 28.12.2026: the lines as they stood on the screen, in pixels ----------
const es = shift => [
  { text: 'IDR', y: 548.4 + shift, pr: 3, big: 1 }, { text: 'DR', y: 562.5 + shift, pr: 3, big: 1 },
  { text: 'NY AM Low', y: 562.5 + shift, pr: 2 }, { text: 'PDL', y: 572 + shift, pr: 2, shape: 'flag', fs: 11 },
];
const one = rows(false), H = 651;
check('the old rule loses the PDL', !before(es(0), one.gap).some(p => p.q.text === 'PDL'));
let P = tagPlaces(es(0), one.hOf, wOf, insideOf(H), H);
check('four lines, four names', P.length === 4, P.map(p => p.q.text));
check('the PDL on its own line, left of the names beside it', at(P, 'PDL').y === 572 && at(P, 'PDL').dx >= wOf(es(0)[2]), at(P, 'PDL'));
// the usual view: today's DR low is the lowest price of the frame and the PDL runs along the lower edge of the chart
P = tagPlaces(es(H - 574), one.hOf, wOf, insideOf(H), H);
check('named at the very edge too, whole inside the chart', P.length === 4 && at(P, 'PDL').y === Math.round(H - 8.5) && at(P, 'PDL').dx > 0, at(P, 'PDL'));
P = tagPlaces([{ text: 'PDH', y: 2, pr: 2, shape: 'flag', fs: 11 }], one.hOf, wOf, insideOf(H), H);
check('alone at the edge it stays at the price scale', at(P, 'PDH').y === 9 && at(P, 'PDH').dx === 0, at(P, 'PDH'));

// ---------- made-up columns ----------
let seed = 235; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
let lost = 0, edge = 0;
const wrong = { moved: 0, unnamed: 0, off: 0, overlap: 0, outside: 0 };
for (let k = 0; k < 20000; k++) {
  const compact = rnd() < 0.5, { hOf, gap } = rows(compact), height = 300 + Math.round(rnd() * 500), inside = insideOf(height), vis = [];
  const mid = 20 + rnd() * (height - 40), n = 3 + Math.floor(rnd() * 14);
  for (let i = 0; i < n; i++) {
    const y = Math.min(height - 7, Math.max(9, rnd() < 0.6 ? mid + (rnd() - 0.5) * 70 : 9 + rnd() * (height - 16))), r = rnd();
    vis.push(r < 0.3 ? { text: 'F' + i, y: rnd() < 0.1 ? (rnd() < 0.5 ? rnd() * 8 : height - rnd() * 6) : y, pr: rnd() < 0.3 ? 3 : 2, shape: 'flag', fs: compact ? 9 : [11, 12, 12.5][i % 3] }
      : r < 0.45 ? { text: 'P' + i, y, pr: 2, shape: rnd() < 0.5 ? 'pill' : 'rect', fs: 9.5 } : { text: 'N' + 'n'.repeat(i) + i, y, pr: 1 + Math.floor(rnd() * 3) });
  }
  vis.sort((a, b) => a.y - b.y);
  const A = before(vis.filter(inside), gap), B = tagPlaces(vis, hOf, wOf, inside, height);
  if (A.some((p, i) => !B[i] || B[i].q !== p.q || B[i].y !== p.y || B[i].dx !== 0)) wrong.moved++;
  if (B.slice(A.length).some(p => p.q.shape !== 'flag')) wrong.moved++;
  const on = new Set(B.map(p => p.q)), old = new Set(A.map(p => p.q));
  for (const q of vis) if (q.shape === 'flag') { if (!on.has(q)) wrong.unnamed++; if (!old.has(q)) { if (inside(q)) lost++; else edge++; } }
  B.forEach((p, i) => {
    if (i < A.length) return;
    const h = hOf(p.q);
    if (Math.abs(p.y - p.q.y) > (inside(p.q) ? 1 : h / 2)) wrong.off++;
    if (p.y < h / 2 || p.y > height - h / 2) wrong.outside++;
    // two names may stand at one height only side by side
    if (B.some((o, j) => j < i && Math.abs(o.y - p.y) < gap(o.q, p.q) - 1 && p.dx < o.dx + wOf(o.q))) wrong.overlap++;
  });
}
check('no other name moved or disappeared', wrong.moved === 0, wrong);
check('every line of PDH … PML has its tag', wrong.unnamed === 0, wrong);
check('a tag that found its place taken stands on its own line', wrong.off === 0, wrong);
check('and covers no other name', wrong.overlap === 0, wrong);
check('and is whole inside the chart', wrong.outside === 0, wrong);
check('the sample has both cases', lost > 500 && edge > 500, { lost, edge });

for (const b of bad) console.log(b);
console.log((bad.length ? 'FAILED ' + bad.length : 'ALL GOOD') + ' · ' + ok + ' checks · tags the old rule lost: ' + lost + ' among other names, ' + edge + ' at the edge');
process.exit(bad.length ? 1 : 0);
