// Headless AI balancing runs.
//   node tests/ai_balance.mjs duels [seeds] [minutes] [level]   every pure style against every other, 1-vs-1
//   node tests/ai_balance.mjs ffa [games] [players] [minutes]   free-for-all with random pure styles / blends
//   node tests/ai_balance.mjs part i/n duels ...                run every n-th duel only (to split over processes)
// Matches use the default win conditions (65 % of the planets for 10 s, or the most planets after the time limit)
// on the default online map (circular). Prints a win table and, per style, planets / income / army / raids.
import { World } from '../src/sim/world.js';
import { AIPlayer } from '../src/sim/ai.js';
import { makeConfig, ONLINE_MENU_ORDER, AI_STYLES, AI_STYLE_LABELS } from '../src/sim/data.js';

let args = process.argv.slice(2);
let part = [0, 1];
if (args[0] === 'part') { part = args[1].split('/').map(Number); args = args.slice(2); }
const mode = args[0] || 'duels';
const STYLES = Object.keys(AI_STYLES);

/** play one match; styles = list of style specs (name or {name: weight}) */
function play(styles, seed, minutes, level, overrides = {}) {
  const cfg = makeConfig({ game: { timeLimitMinutes: minutes, ...overrides } });
  const w = new World({ seed, players: styles.length, cfg, mapStyle: 'circular', menuOrder: ONLINE_MENU_ORDER });
  const ais = w.pilots.map((p, i) => new AIPlayer(p.team, level, seed * 31 + i, { cfg, style: styles[i] }));
  const income = ais.map(() => 0), army = ais.map(() => 0);
  let samples = 0;
  for (let f = 0; f < minutes * 3600 + 3600 && !w.winner; f++) {
    w.step(ais.map((a) => a.think(w)));
    if (f % 600 === 0) {
      samples++;
      w.pilots.forEach((p, i) => {
        income[i] += p.resSupply + 1;
        army[i] += w.ships.filter((s) => s.team === p.team).length;
      });
    }
  }
  return {
    winner: w.winner, reason: w.winReason, frames: w.frame,
    players: w.pilots.map((p, i) => ({ planets: p.planets, income: income[i] / samples, army: army[i] / samples, stats: ais[i].stats, label: ais[i].label })),
  };
}

const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const pad = (s, n) => String(s).padEnd(n);

if (mode === 'duels') {
  const seeds = +(args[1] || 4), minutes = +(args[2] || 8), level = args[3] || 'hard';
  const table = {}; // table[a][b] = wins of a against b
  const games = {};
  const agg = {};
  let k = 0;
  const t0 = Date.now();
  for (let i = 0; i < STYLES.length; i++) for (let j = i + 1; j < STYLES.length; j++) {
    for (let s = 0; s < seeds; s++) {
      if (k++ % part[1] !== part[0]) continue;
      const [a, b] = s % 2 ? [STYLES[j], STYLES[i]] : [STYLES[i], STYLES[j]]; // swap sides
      const r = play([a, b], 1000 + s * 17 + i * 101 + j * 7, minutes, level);
      for (const [x, y, idx] of [[a, b, 0], [b, a, 1]]) {
        table[x] ||= {}; games[x] ||= {};
        table[x][y] = (table[x][y] || 0) + (r.winner === idx + 1 ? 1 : 0);
        games[x][y] = (games[x][y] || 0) + 1;
        const ag = (agg[x] ||= { n: 0, planets: 0, income: 0, army: 0, still: 0, raids: 0, pickups: 0, ejects: 0, draws: 0 });
        const p = r.players[idx];
        ag.n++; ag.planets += p.planets; ag.income += p.income; ag.army += p.army; ag.still += p.stats.still / p.stats.frames;
        ag.raids += p.stats.raids; ag.pickups += p.stats.pickups; ag.ejects += p.stats.ejects; if (!r.winner) ag.draws++;
      }
      console.error(`${a} vs ${b}: winner ${r.winner ? (r.winner === 1 ? a : b) : 'none'} (${r.reason || '-'}, ${Math.round(r.frames / 60)} s)`);
    }
  }
  console.log(`\nWIN % (row beat column), ${seeds} games per pair, ${level}, ${minutes} min limit, ${Math.round((Date.now() - t0) / 1000)} s`);
  console.log(pad('', 13) + STYLES.map((s) => pad(AI_STYLE_LABELS[s].slice(0, 10), 11)).join('') + 'total');
  for (const a of STYLES) {
    if (!table[a]) continue;
    let w = 0, n = 0;
    const cells = STYLES.map((b) => {
      if (a === b || !games[a]?.[b]) return pad('-', 11);
      w += table[a][b]; n += games[a][b];
      return pad(pct(table[a][b], games[a][b]) + '%', 11);
    });
    console.log(pad(AI_STYLE_LABELS[a], 13) + cells.join('') + pct(w, n) + '%');
  }
  console.log('\nper style: avg planets at the end · avg income/s · avg ships alive · standing still · raids (picked up / ejected) · draws');
  for (const a of STYLES) {
    const g = agg[a]; if (!g) continue;
    console.log(`${pad(AI_STYLE_LABELS[a], 13)} planets ${pad((g.planets / g.n).toFixed(1), 5)} income ${pad((g.income / g.n).toFixed(1), 5)} ships ${pad((g.army / g.n).toFixed(1), 5)} still ${pad(pct(g.still, g.n) + '%', 4)} raids ${g.raids} (${g.pickups}/${g.ejects}) draws ${g.draws}`);
  }
  console.log('JSON ' + JSON.stringify({ table, games, agg }));
} else if (mode === 'ffa') {
  const n = +(args[1] || 6), players = +(args[2] || 6), minutes = +(args[3] || 10);
  const wins = {}, seats = {};
  for (let g = 0; g < n; g++) {
    if (g % part[1] !== part[0]) continue;
    // a shuffled set of pure styles (all six in a 6-player game)
    const styles = [...STYLES].sort(() => 0).slice(0, players);
    for (let i = styles.length - 1; i > 0; i--) { const j = (g * 7 + i * 13) % (i + 1); [styles[i], styles[j]] = [styles[j], styles[i]]; }
    const r = play(styles, 5000 + g * 37, minutes, 'hard');
    styles.forEach((s, i) => { seats[s] = (seats[s] || 0) + 1; if (r.winner === i + 1) wins[s] = (wins[s] || 0) + 1; });
    console.error(`game ${g}: winner ${r.winner ? styles[r.winner - 1] : 'none'} (${r.reason || '-'}, ${Math.round(r.frames / 60)} s) planets ${r.players.map((p, i) => styles[i].slice(0, 4) + ':' + p.planets).join(' ')}`);
  }
  console.log(`\nFFA wins (${players} players, ${minutes} min):`);
  for (const s of STYLES) if (seats[s]) console.log(`${pad(AI_STYLE_LABELS[s], 13)} ${wins[s] || 0}/${seats[s]}`);
  console.log('JSON ' + JSON.stringify({ wins, seats }));
}
