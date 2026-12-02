// Galaxy motion check: node tests/galaxy_motion.mjs '<overrides json>' [players] [minutes] [withAI 1/0] [seed]
import { World } from '../src/sim/world.js';
import { AIPlayer } from '../src/sim/ai.js';
import { makeConfig, ONLINE_MENU_ORDER } from '../src/sim/data.js';
const ov = JSON.parse(process.argv[2] || '{}');
const players = +(process.argv[3] || 6), minutes = +(process.argv[4] || 10), withAI = (process.argv[5] ?? '1') === '1', seed = +(process.argv[6] || 77);
const cfg = makeConfig({ ...ov, game: { winByShare: false, timeLimitMinutes: minutes, ...(ov.game || {}) } });
const w = new World({ seed, players, cfg, mapStyle: 'circular', menuOrder: ONLINE_MENU_ORDER });
const ais = w.pilots.map((p, i) => new AIPlayer(p.team, 'hard', 5 + i, { cfg, players }));
const P = w.planets, n = P.length, cx = w.W / 2, cy = w.H / 2;
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) - a.size / 2 - b.size / 2;
const meanR = () => P.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / n;
const pos0 = P.map((p) => [p.x, p.y]);
const pairD = () => { const d = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) d.push(Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y)); return d; };
const nn = () => P.map((a, i) => { let b = -1, bd = Infinity; P.forEach((q, j) => { if (j !== i) { const g = gap(a, q); if (g < bd) { bd = g; b = j; } } }); return b; });
const d0 = pairD(), nn0 = nn();
const close = new Map(); // pair -> start frame
const durations = []; let touches = 0, speedSum = 0, speedN = 0, maxSpeed = 0;
const R = [meanR()];
const STEP = 30;
for (let f = 1; f <= minutes * 3600; f++) {
  w.step(withAI ? ais.map((a) => a.think(w)) : []);
  if (f % STEP) continue;
  for (const p of P) { const s = Math.hypot(p.vx, p.vy); speedSum += s; speedN++; maxSpeed = Math.max(maxSpeed, s); }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const g = gap(P[i], P[j]), k = i * 1000 + j;
    if (g < 30) touches++;
    if (g < 200) { if (!close.has(k)) close.set(k, f); }
    else if (close.has(k)) { durations.push((f - close.get(k)) / 60); close.delete(k); }
  }
  if (f % 7200 === 0) R.push(meanR());
}
for (const st of close.values()) durations.push((minutes * 3600 - st) / 60);
durations.sort((a, b) => a - b);
const d1 = pairD(), nn1 = nn();
const meanD0 = d0.reduce((a, b) => a + b, 0) / d0.length;
const change = d1.reduce((s, d, i) => s + Math.abs(d - d0[i]), 0) / d1.length / meanD0;
const nnChanged = nn1.filter((b, i) => b !== nn0[i]).length / n;
const lonely = P.filter((a) => P.every((q) => q === a || gap(a, q) > 1500)).length;
const moved = P.reduce((s, p, i) => s + Math.hypot(p.x - pos0[i][0], p.y - pos0[i][1]), 0) / n;
const q = (x) => durations.length ? durations[Math.min(durations.length - 1, Math.floor(x * durations.length))].toFixed(1) : '-';
console.log(JSON.stringify(ov.game || {}));
console.log(`  ${n} planets, map ${w.W}; mean distance from centre by 2 min: ${R.map((r) => Math.round(r)).join(' → ')} (${Math.round(100 * R[R.length - 1] / R[0])} %)`);
console.log(`  close passes (<200 gap): ${durations.length} (${(durations.length / minutes).toFixed(1)}/min), time spent close: median ${q(0.5)} s, 90 % ${q(0.9)} s, max ${q(0.999)} s; touching samples ${touches}`);
console.log(`  layout change: pair distances ${Math.round(change * 100)} %, nearest neighbour changed for ${Math.round(nnChanged * 100)} %, avg moved ${Math.round(moved)} px; speed avg ${(speedSum / speedN * 60).toFixed(0)} px/s, max ${(maxSpeed * 60).toFixed(0)} px/s; isolated planets at the end ${lonely}`);
