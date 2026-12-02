// Headless AI balancing runs (default circular map and win conditions).
//
//   node tests/ai_balance.mjs duels  [games per pair] [minutes]   every pure style against every other, 1-vs-1
//   node tests/ai_balance.mjs ffa    [games] [minutes]            6-player free-for-alls, one seat per style
//   node tests/ai_balance.mjs blends [games] [minutes]            blends of two styles against each of their parts, + FFA
//   node tests/ai_balance.mjs flex   [games] [minutes]            the same style with / without flexibility (1-vs-1 and FFA)
//
// Options (anywhere on the line):
//   --part i/n          only every n-th game (to split a run over n processes); results are printed as JSON
//   --set 1|2|auto      AI tuning set (default: auto = set 1 for 2 players, set 2 for 3+)
//   --ov '<json>'       parameter overrides, e.g. '{"aiSet2":{"economy":{"ecoSpare":45}}}'
//   --level hard        AI difficulty
//   --flex x            flexibility of every AI (default: the parameter)
// Summaries: node tests/ai_report.mjs <output files…>
import { World } from '../src/sim/world.js';
import { AIPlayer } from '../src/sim/ai.js';
import { makeConfig, ONLINE_MENU_ORDER, AI_STYLES, AI_STYLE_LABELS } from '../src/sim/data.js';

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); if (i < 0) return def; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const part = opt('part', '0/1').split('/').map(Number);
const set = opt('set', 'auto');
const ov = JSON.parse(opt('ov', '{}'));
const level = /** @type {any} */ (opt('level', 'hard'));
const flexOpt = opt('flex', undefined);
const [mode = 'duels', a1, a2] = argv;
const STYLES = Object.keys(AI_STYLES);
const L = (s) => (typeof s === 'string' ? AI_STYLE_LABELS[s] : Object.entries(s).map(([n, w]) => `${AI_STYLE_LABELS[n]} ${Math.round(w * 100)}`).join(' / '));
let gameNo = 0;
const mine = () => gameNo++ % part[1] === part[0];

/** Play one match. seats: [{style, flex?}] */
function play(seats, seed, minutes) {
  const cfg = makeConfig({ ...ov, game: { timeLimitMinutes: minutes, aiTuningSet: set, ...(ov.game || {}) } });
  const w = new World({ seed, players: seats.length, cfg, mapStyle: 'circular', menuOrder: ONLINE_MENU_ORDER });
  const ais = w.pilots.map((p, i) => new AIPlayer(p.team, level, seed * 31 + i, {
    cfg, style: seats[i].style, players: seats.length,
    flexibility: seats[i].flex ?? (flexOpt !== undefined ? +flexOpt : undefined),
  }));
  const income = ais.map(() => 0);
  let samples = 0;
  for (let f = 0; f < minutes * 3600 + 3600 && !w.winner; f++) {
    w.step(ais.map((a) => a.think(w)));
    if (f % 600 === 0) { samples++; w.pilots.forEach((p, i) => { income[i] += p.resSupply + 1; }); }
  }
  return {
    winner: w.winner, reason: w.winReason, frames: w.frame,
    players: w.pilots.map((p, i) => ({ planets: p.planets, income: income[i] / samples, stats: ais[i].stats, label: ais[i].label })),
  };
}

const out = { mode, set, ov };

if (mode === 'duels') {
  const seeds = +(a1 || 8), minutes = +(a2 || 8);
  const table = {}, games = {}, agg = {}, reasons = {};
  for (let i = 0; i < STYLES.length; i++) for (let j = i + 1; j < STYLES.length; j++) {
    for (let s = 0; s < seeds; s++) {
      if (!mine()) continue;
      const [a, b] = s % 2 ? [STYLES[j], STYLES[i]] : [STYLES[i], STYLES[j]]; // swap sides
      const r = play([{ style: a }, { style: b }], 1000 + s * 17 + i * 101 + j * 7, minutes);
      reasons[r.reason || 'none'] = (reasons[r.reason || 'none'] || 0) + 1;
      for (const [x, y, idx] of [[a, b, 0], [b, a, 1]]) {
        (table[x] ||= {})[y] = (table[x][y] || 0) + (r.winner === idx + 1 ? 1 : 0);
        (games[x] ||= {})[y] = (games[x][y] || 0) + 1;
        const g = (agg[x] ||= { n: 0, planets: 0, income: 0, still: 0, secs: 0 });
        const p = r.players[idx];
        g.n++; g.planets += p.planets; g.income += p.income; g.still += p.stats.still / Math.max(1, p.stats.frames); g.secs += r.frames / 60;
      }
      console.error(`${a} vs ${b}: winner ${r.winner ? (r.winner === 1 ? a : b) : 'none'} (${r.reason || '-'}, ${Math.round(r.frames / 60)} s)`);
    }
  }
  Object.assign(out, { table, games, agg, reasons });
} else if (mode === 'ffa') {
  const n = +(a1 || 12), minutes = +(a2 || 10);
  const wins = {}, seats = {}, reasons = {}, planets = {};
  for (let g = 0; g < n; g++) {
    if (!mine()) continue;
    const order = [...STYLES];
    for (let i = order.length - 1; i > 0; i--) { const j = (g * 7 + i * 13) % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const r = play(order.map((style) => ({ style })), 5000 + g * 37, minutes);
    order.forEach((s, i) => { seats[s] = (seats[s] || 0) + 1; planets[s] = (planets[s] || 0) + r.players[i].planets; if (r.winner === i + 1) wins[s] = (wins[s] || 0) + 1; });
    reasons[r.reason || 'none'] = (reasons[r.reason || 'none'] || 0) + 1;
    console.error(`game ${g}: winner ${r.winner ? order[r.winner - 1] : 'none'} (${r.reason || '-'}, ${Math.round(r.frames / 60)} s) ${r.players.map((p, i) => order[i].slice(0, 4) + ':' + p.planets).join(' ')}`);
  }
  Object.assign(out, { wins, seats, reasons, planets });
} else if (mode === 'blends') {
  // a blend of (a, b) against pure a and pure b: is the mix better than its parts?
  const n = +(a1 || 30), minutes = +(a2 || 8);
  const res = []; // [blend label, opponent, blendWon]
  for (let g = 0; g < n; g++) {
    const i = g % STYLES.length, j = (i + 1 + (Math.floor(g / STYLES.length) % (STYLES.length - 1))) % STYLES.length;
    const wa = [0.5, 0.7, 0.3][g % 3];
    const blend = { [STYLES[i]]: wa, [STYLES[j]]: Math.round((1 - wa) * 10) / 10 };
    for (const opp of [STYLES[i], STYLES[j]]) {
      if (!mine()) continue;
      const swap = g % 2;
      const seats = swap ? [{ style: opp }, { style: blend }] : [{ style: blend }, { style: opp }];
      const r = play(seats, 7000 + g * 41 + (opp === STYLES[i] ? 0 : 3), minutes);
      const won = r.winner === (swap ? 2 : 1);
      res.push([L(blend), opp, won ? 1 : 0, STYLES[i], STYLES[j]]);
      console.error(`${L(blend)} vs ${L(opp)}: ${won ? 'blend wins' : r.winner ? 'pure wins' : 'none'} (${r.reason || '-'})`);
    }
  }
  // free-for-all: 3 blends + 3 pure styles
  const ffaN = Math.max(2, Math.round(n / 3));
  const ffa = { blendWins: 0, pureWins: 0, none: 0 };
  for (let g = 0; g < ffaN; g++) {
    if (!mine()) continue;
    const seats = [];
    for (let k = 0; k < 6; k++) {
      const a = STYLES[(g + k) % 6], b = STYLES[(g + k + 2) % 6];
      seats.push(k % 2 ? { style: a } : { style: { [a]: 0.6, [b]: 0.4 } });
    }
    const r = play(seats, 9000 + g * 53, 10);
    if (!r.winner) ffa.none++; else if ((r.winner - 1) % 2) ffa.pureWins++; else ffa.blendWins++;
    console.error(`blend FFA ${g}: winner ${r.winner ? L(seats[r.winner - 1].style) : 'none'}`);
  }
  Object.assign(out, { res, ffa });
} else if (mode === 'flex') {
  // the same style flexible (1) and fixed (0) against the same fixed opponents on the same maps
  const n = +(a1 || 2), minutes = +(a2 || 8);
  const duel = {}; // `${style}|${flex}` -> [wins, games]
  for (const s of STYLES) for (const opp of STYLES) for (let g = 0; g < n; g++) {
    if (s === opp || !mine()) continue;
    for (const flex of [1, 0]) {
      const swap = g % 2;
      const me = { style: s, flex }, them = { style: opp, flex: 0 };
      const r = play(swap ? [them, me] : [me, them], 11000 + g * 29 + STYLES.indexOf(s) * 7 + STYLES.indexOf(opp) * 3, minutes);
      const k = `${s}|${flex}`;
      (duel[k] ||= [0, 0]); duel[k][0] += r.winner === (swap ? 2 : 1) ? 1 : 0; duel[k][1]++;
    }
    console.error(`${s} vs ${opp} game ${g} done`);
  }
  const ffa = { flexWins: 0, fixedWins: 0, none: 0, changes: 0 };
  const ffaN = Math.max(2, n * 6);
  for (let g = 0; g < ffaN; g++) {
    if (!mine()) continue;
    const order = [...STYLES];
    for (let i = order.length - 1; i > 0; i--) { const j = (g * 5 + i * 11) % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const seats = order.map((style, k) => ({ style, flex: (k + g) % 2 ? 1 : 0 }));
    const r = play(seats, 13000 + g * 31, 10);
    if (!r.winner) ffa.none++; else if (seats[r.winner - 1].flex) ffa.flexWins++; else ffa.fixedWins++;
    ffa.changes += r.players.reduce((a, p) => a + (p.stats.changes || 0), 0);
    console.error(`flex FFA ${g}: winner ${r.winner ? `${order[r.winner - 1]}${seats[r.winner - 1].flex ? ' (flexible)' : ' (fixed)'}` : 'none'}`);
  }
  Object.assign(out, { duel, ffa });
}
console.log('JSON ' + JSON.stringify(out));
