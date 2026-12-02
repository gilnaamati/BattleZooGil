// Merge and print the JSON results of tests/ai_balance.mjs runs: node tests/ai_report.mjs out1.txt out2.txt …
import fs from 'node:fs';
import { AI_STYLES, AI_STYLE_LABELS } from '../src/sim/data.js';
const S = Object.keys(AI_STYLES), L = AI_STYLE_LABELS;
const runs = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8').split('\n').find((l) => l.startsWith('JSON ')).slice(5)));
const pad = (s, n) => String(s).padEnd(n), pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const add = (dst, src) => { for (const k in src || {}) { if (typeof src[k] === 'number') dst[k] = (dst[k] || 0) + src[k]; else if (src[k] && typeof src[k] === 'object') add((dst[k] ||= Array.isArray(src[k]) ? [] : {}), src[k]); } return dst; };
const m = runs.reduce((acc, r) => add(acc, r), {});
const mode = runs[0].mode;
if (mode === 'duels') {
  console.log(pad('', 13) + S.map((s) => pad(L[s].slice(0, 10), 11)).join('') + 'total');
  for (const a of S) {
    let w = 0, n = 0;
    console.log(pad(L[a], 13) + S.map((b) => { if (a === b || !m.games[a]?.[b]) return pad('-', 11); w += m.table[a][b]; n += m.games[a][b]; return pad(pct(m.table[a][b], m.games[a][b]) + '%', 11); }).join('') + pct(w, n) + '%');
  }
  for (const a of S) { const g = m.agg[a]; if (g) console.log(`${pad(L[a], 13)} planets ${(g.planets / g.n).toFixed(1)}  income ${(g.income / g.n).toFixed(0)}  still ${pct(g.still, g.n)}%  match ${(g.secs / g.n / 60).toFixed(1)} min`); }
  console.log('ended by', JSON.stringify(m.reasons));
} else if (mode === 'ffa') {
  for (const s of S) console.log(`${pad(L[s], 13)} ${m.wins[s] || 0}/${m.seats[s]} wins, avg planets at the end ${(m.planets[s] / m.seats[s]).toFixed(1)}`);
  console.log('ended by', JSON.stringify(m.reasons));
} else if (mode === 'blends') {
  const res = runs.flatMap((r) => r.res);
  const won = res.reduce((a, r) => a + r[2], 0);
  console.log(`blend vs one of its own parts: blend wins ${won}/${res.length} (${pct(won, res.length)}%)`);
  for (const s of S) { const mineR = res.filter((r) => r[3] === s || r[4] === s); const w = mineR.reduce((a, r) => a + r[2], 0); console.log(`  blends with ${pad(L[s], 13)} ${pct(w, mineR.length)}% of ${mineR.length}`); }
  console.log(`FFA 3 blends + 3 pure: blends won ${m.ffa.blendWins}, pure won ${m.ffa.pureWins}, none ${m.ffa.none}`);
} else if (mode === 'flex') {
  for (const s of S) { const f = m.duel[`${s}|1`] || [0, 0], x = m.duel[`${s}|0`] || [0, 0]; console.log(`${pad(L[s], 13)} flexible ${pct(f[0], f[1])}%  fixed ${pct(x[0], x[1])}%  (${f[1]} games each)`); }
  const tf = S.reduce((a, s) => [a[0] + (m.duel[`${s}|1`]?.[0] || 0), a[1] + (m.duel[`${s}|1`]?.[1] || 0)], [0, 0]);
  const tx = S.reduce((a, s) => [a[0] + (m.duel[`${s}|0`]?.[0] || 0), a[1] + (m.duel[`${s}|0`]?.[1] || 0)], [0, 0]);
  console.log(`all styles: flexible ${pct(tf[0], tf[1])}%, fixed ${pct(tx[0], tx[1])}%`);
  console.log(`FFA (3 flexible + 3 fixed seats): flexible won ${m.ffa.flexWins}, fixed won ${m.ffa.fixedWins}, none ${m.ffa.none}; style changes ${m.ffa.changes}`);
}
