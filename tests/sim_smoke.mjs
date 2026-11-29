// Headless smoke test: run the sim with scripted/random inputs and print a summary.
// Usage: node tests/sim_smoke.mjs [frames] [seed]
import { World } from '../src/sim/world.js';
const frames = +(process.argv[2] || 36000), seed = +(process.argv[3] || 42);
const w = new World({ seed });
let r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
const mk = () => ({ up: false, down: false, left: false, right: false, jump: false, shoot: false, sx: 0, sy: 0 });
const ins = [mk(), mk()];
let maxShips = 0, t0 = Date.now();
for (let f = 0; f < frames && !w.winner; f++) {
  for (const i of ins) {
    if (f % 30 === 0) { i.left = rnd() < 0.3; i.right = !i.left && rnd() < 0.4; i.up = rnd() < 0.2; i.down = rnd() < 0.2; i.jump = rnd() < 0.08; }
    i.shoot = f % 20 < 2;
  }
  w.step(ins);
  maxShips = Math.max(maxShips, w.ships.length);
  for (const p of w.pilots) if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error('pilot NaN at ' + f);
  if (f % 6000 === 0) console.log(f, w.pilots.map(p => `t${p.team} ${p.state} res=${p.res|0}/${p.resMax|0} rate=${p.resRate.toFixed(1)} planets=${p.planets} (${p.x|0},${p.y|0})`).join(' | '), 'ships', w.ships.length, 'bld', w.structures.length, 'proj', w.projectiles.length);
}
console.log('done frames', w.frame, 'winner', w.winner, 'maxShips', maxShips, 'ms', Date.now() - t0, JSON.stringify(w.stats));
