// Headless AI-vs-AI match. Usage: node tests/ai_match.mjs [players] [minutes] [levels...]
import { World } from '../src/sim/world.js';
import { AIPlayer } from '../src/sim/ai.js';
import { makeConfig, ONLINE_MENU_ORDER } from '../src/sim/data.js';
const n = +(process.argv[2] || 3), minutes = +(process.argv[3] || 5);
const levels = process.argv.slice(4).length ? process.argv.slice(4) : ['easy', 'medium', 'hard'];
const w = new World({ seed: 79, players: n, cfg: makeConfig(), mapStyle: 'random', menuOrder: ONLINE_MENU_ORDER });
const ais = w.pilots.map((p, i) => new AIPlayer(p.team, /** @type {any} */ (levels[i % levels.length]), 1000 + i));
const t0 = Date.now();
let jet = 0;
for (let f = 0; f < minutes * 3600 && !w.winner; f++) {
  w.step(ais.map((a) => a.think(w)));
  jet += w.pilots.filter((p) => p.jetpack).length;
  if (f % 3600 === 0 || f === minutes * 3600 - 1) {
    console.log(`t=${Math.round(f / 60)}s`, w.pilots.map((p, i) => `${ais[i].level}: planets=${p.planets} bld=${w.structures.filter((s) => s.team === p.team).length} res=${Math.round(p.res)} ${p.state}`).join(' | '));
  }
}
console.log(`map ${w.W}x${w.H}, ${w.planets.length} planets, win at ${w.winNumber}; winner=${w.winner}; ships=${w.ships.length}; jetpack-frames=${jet}; ${Date.now() - t0}ms`);
