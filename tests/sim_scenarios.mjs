// Scenario checks for core mechanics. Usage: node tests/sim_scenarios.mjs
import { World } from '../src/sim/world.js';
import { BUILDINGS } from '../src/sim/data.js';
const mk = (o = {}) => ({ up: false, down: false, left: false, right: false, jump: false, shoot: false, sx: 0, sy: 0, ...o });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// 1. pilots land on planets
let w = new World({ seed: 7 });
for (let i = 0; i < 400; i++) w.step([mk(), mk()]);
ok(w.pilots.every(p => p.state === 'on_planet'), 'both pilots land on a planet: ' + w.pilots.map(p => p.state));

// 2. building: generator + eye factory -> eye ships spawn
const press = (key, team = 1) => { const a = [mk(), mk()]; a[team - 1][key] = true; w.step(a); w.step([mk(), mk()]); };
const walk = (n, team = 1) => { for (let i = 0; i < n; i++) { const a = [mk(), mk()]; a[team - 1].right = true; w.step(a); } };
press('shoot'); // generator (menu 1)
walk(20);
press('down'); press('shoot'); // eye factory
const p1 = w.pilots[0];
ok(w.structures.filter(s => s.team === 1).length === 2, 'P1 built generator + eye factory: ' + w.structures.map(s => s.def.name));
for (let i = 0; i < 400; i++) w.step([mk(), mk()]);
ok(w.ships.some(s => s.team === 1 && s.def.name === 'eye_ship'), 'eye ship spawned, P1 prodState=' + p1.prodState + ' planets=' + p1.planets);

// 3. jump: holding jump launches pilot off the planet
const before = p1.pusher;
for (let i = 0; i < 30; i++) w.step([mk({ jump: true }), mk()]);
ok(p1.state !== 'on_planet', 'P1 left the planet after jumping, state=' + p1.state);
for (let i = 0; i < 900 && p1.state !== 'on_planet'; i++) w.step([mk(), mk()]);
ok(p1.state === 'on_planet', 'P1 lands again' + (p1.pusher === before ? ' (same planet)' : ' (new planet)'));

// 4. boarding an enemy ship captures it, and the pilot can fly it
w = new World({ seed: 9 });
const pil = w.pilots[0];
const enemy = w.spawnShip('dog_ship', 2, pil.x + 20, pil.y, null);
w.step([mk({ up: true }), mk()]);
ok(pil.ship === enemy && enemy.team === 1, 'P1 boards and captures a red dog ship');
const x0 = enemy.x;
for (let i = 0; i < 60; i++) w.step([mk({ up: true }), mk()]);
ok(Math.abs(enemy.x - x0) > 50 && Math.abs(pil.x - enemy.x) < 12, 'piloted ship moves with thrust, pilot rides it');
w.step([mk({ jump: true }), mk()]);
ok(!pil.ship && !enemy.pilotRef, 'jump leaves the ship');

// 5. combat: red eye ships vs blue eye ships shoot each other
w = new World({ seed: 11 });
for (let i = 0; i < 8; i++) { w.spawnShip('dog_ship', 1, 2800, 1000 + i * 10, null); w.spawnShip('dog_ship', 2, 3200, 1000 + i * 10, null); }
let lost = 0;
for (let i = 0; i < 1500; i++) { w.step([mk(), mk()]); }
ok(w.stats[1].shipsLost + w.stats[2].shipsLost > 0, 'ships destroy each other: lost blue ' + w.stats[1].shipsLost + ' red ' + w.stats[2].shipsLost);

// 6. bird bombers destroy buildings
w = new World({ seed: 12 });
for (let i = 0; i < 300; i++) w.step([mk(), mk()]);
const p2 = w.pilots[1];
w.buildStructure(p2, BUILDINGS[0]);
const target = w.structures[0];
for (let i = 0; i < 4; i++) w.spawnShip('bird_ship', 1, target.x - 900, target.y, null);
for (let i = 0; i < 2500 && !target.dead; i++) w.step([mk(), mk()]);
ok(target.dead, 'bird bombers destroy a red generator');

// 6b. production clock: buildings of one type produce together; menu wraps around
w = new World({ seed: 21 });
for (let i = 0; i < 300; i++) w.step([mk(), mk()]);
{
  const p = w.pilots[0];
  p.res = 999;
  w.buildStructure(p, BUILDINGS[0]); // generator
  for (let k = 0; k < 2; k++) { p.selected = 2; const s = p.buildSlot(); w.buildStructure(p, BUILDINGS[1]); w.structures.at(-1).x += 60 * (k + 1); }
  const before = w.ships.length;
  let firstWave = -1;
  for (let f = 0; f < 200 && firstWave < 0; f++) { w.step([mk(), mk()]); if (w.ships.length > before) firstWave = w.ships.length - before; }
  ok(firstWave === 2 && w.clocks[1].eye_factory < 0.2, `two eye factories spawn on the same frame (wave=${firstWave})`);
  p.selected = 6; w.step([mk({ down: true }), mk()]);
  const wrapDown = p.selected; w.step([mk(), mk()]); w.step([mk({ up: true }), mk()]);
  ok(wrapDown === 1 && p.selected === 6, `build menu wraps (down from 6 -> ${wrapDown}, up from 1 -> ${p.selected})`);
}

// 7. win condition
w = new World({ seed: 13 });
for (const p of w.planets.slice(0, 11)) {
  const s = { def: BUILDINGS[0] }; // fake ownership via real structures
  w.structures.push(new (w.structures.constructor === Array ? Object : Object)());
}
w.structures = [];
import('../src/sim/structure.js').then(({ Structure }) => {
  for (const p of w.planets.slice(0, 11)) w.structures.push(new Structure(w.nextId(), BUILDINGS[0], 1, p, 0, p.x + p.size / 2, p.y));
  let f = 0;
  for (; f < 1200 && !w.winner; f++) w.step([mk(), mk()]);
  ok(w.winner === 1 && f > 590 && f < 700, `blue wins after holding 11 planets for 10s (frames=${f})`);
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
});
