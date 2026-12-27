// Scenario checks for core mechanics. Usage: node tests/sim_scenarios.mjs
import { World } from '../src/sim/world.js';
import { BUILDINGS, makeConfig, aiStylesFor } from '../src/sim/data.js';
import { AIPlayer } from '../src/sim/ai.js';
import { Structure } from '../src/sim/structure.js';
import { pdist, pdir, angleDiff } from '../src/sim/gm.js';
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
pil.x = -200; pil.y = -200; // open space, away from every planet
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

// 6b. every factory has its own production clock, starting when it is built; menu wraps around
w = new World({ seed: 21 });
for (let i = 0; i < 300; i++) w.step([mk(), mk()]);
{
  const p = w.pilots[0];
  p.res = 999;
  w.buildStructure(p, BUILDINGS[0]); // generator
  w.buildStructure(p, BUILDINGS[1]); const fa = w.structures.at(-1); fa.x += 60;
  for (let f = 0; f < 60; f++) w.step([mk(), mk()]);
  w.buildStructure(p, BUILDINGS[1]); const fb = w.structures.at(-1); fb.x += 120;
  const spawns = [];
  const before = new Set(w.ships.map((s) => s.id));
  for (let f = 0; f < 260; f++) { w.step([mk(), mk()]); for (const s of w.ships) if (!before.has(s.id)) { before.add(s.id); spawns.push(f + 60); } }
  const cyc = BUILDINGS[1].buildTime;
  ok(spawns.length === 2 && Math.abs(spawns[0] - cyc) <= 2 && Math.abs(spawns[1] - (cyc + 60)) <= 2,
    `each eye factory spawns a full cycle (${cyc} frames) after it was built: ships at frames ${spawns.join(', ')} (built at 0 and 60)`);
  p.selected = 6; w.step([mk({ down: true }), mk()]); w.step([mk(), mk()]); // a tap moves on when released
  const wrapDown = p.selected; w.step([mk({ up: true }), mk()]); w.step([mk(), mk()]);
  ok(wrapDown === 1 && p.selected === 6, `build menu wraps (down from 6 -> ${wrapDown}, up from 1 -> ${p.selected})`);
}

// 8. every jump is the same length, however long jump is held
{
  const height = (holdFrames) => {
    const ww = new World({ seed: 31 });
    for (let i = 0; i < 400; i++) ww.step([mk(), mk()]);
    const pp = ww.pilots[0], P = pp.pusher;
    let best = 0;
    for (let f = 0; f < 60; f++) {
      ww.step([mk({ jump: f < holdFrames }), mk()]);
      best = Math.max(best, Math.hypot(pp.x - P.x, pp.y - P.y) - P.size / 2);
    }
    return Math.round(best);
  };
  const tap = height(1), hold = height(50);
  ok(tap > 150 && tap === hold, `tap and hold jump equally high (${tap} vs ${hold} px)`);
}

// 9. jetpack: press again in the air, hold; burns energy; after running dry it needs a fresh press
{
  const ww = new World({ seed: 32 });
  const pp = ww.pilots[0];
  pp.x = -300; pp.y = -300; pp.res = 30; // in open space
  ww.step([mk({ jump: true }), mk()]);
  const used1 = 30 - pp.res;
  let frames = 0;
  for (let f = 0; f < 200; f++) { ww.step([mk({ jump: true }), mk()]); if (pp.jetpack) frames++; }
  ok(used1 > 0 && !pp.jetpackArmed && frames > 40 && frames < 60, `jetpack burns energy fast (${frames} frames from 30 energy) and stops when it runs out`);
  pp.res = 50; pp.x = -300; pp.y = -300; pp.hspeed = pp.vspeed = 0;
  for (let f = 0; f < 10; f++) ww.step([mk({ jump: true }), mk()]);
  ok(pp.res >= 50 && !pp.jetpack, 'with energy back, still holding jump does not restart the jetpack');
  ww.step([mk(), mk()]); ww.step([mk({ jump: true }), mk()]);
  ok(pp.res < 50 && pp.jetpack, 'a fresh press restarts it');
}

// 9b. jetpack direction is fixed when it starts ('feet' mode): away from the planet you were falling to
{
  const ww = new World({ seed: 33, cfg: makeConfig({ game: { jetpackDirection: 'feet' } }) });
  const pp = ww.pilots[0];
  const pl = ww.planets[0];
  pp.x = pl.x + pl.size / 2 + 250; pp.y = pl.y; pp.res = 100; pp.state = 'in_space'; // to the right of planet 0
  ww.step([mk({ jump: true }), mk()]);
  const d0 = pp.jetpackDir;
  pp.x = pl.x; pp.y = pl.y - pl.size / 2 - 250; // teleport above it: 'feet' keeps the first direction
  for (let f = 0; f < 5; f++) ww.step([mk({ jump: true }), mk()]);
  const kept = pp.jetpackDir;
  ww.step([mk(), mk()]); ww.step([mk({ jump: true }), mk()]); // release and press again: new direction from the feet
  ok(Math.abs(d0) < 20 || Math.abs(d0 - 360) < 20, `jetpack pushes away from the planet below the feet (${Math.round(d0)}°)`);
  ok(kept === d0 && Math.abs(pp.jetpackDir - 90) < 20, `direction stays ${Math.round(kept)}° while held, a fresh press pushes against the new feet (${Math.round(pp.jetpackDir)}°)`);
}

// 9c. 'smart' jetpack (default): when it starts, away from the planet you jumped from (or from the one you're
// falling into); then fixed until jump is released
{
  const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const awayFrom = (pl, x, y) => Math.atan2(-(y - pl.y), x - pl.x) * 180 / Math.PI;
  let launchOk = 0, runs = 0, jetFrames = 0, turned = 0;
  for (let seed = 1; seed <= 12; seed++) for (const steer of ['left', '', 'right']) {
    const ww = new World({ seed, players: 3, mapStyle: 'random' });
    const pp = ww.pilots[0];
    pp.res = 400; pp.resMax = 400;
    for (let f = 0; f < 60; f++) ww.step([mk(), mk(), mk()]);
    const A = pp.pusher;
    if (!A) continue;
    runs++;
    let first = true, d0 = null;
    for (let f = 0; f < 60 * 6; f++) {
      ww.step([f === 0 ? mk({ jump: true, [steer || 'up']: !!steer }) : f < 8 ? mk() : mk({ jump: true }), mk(), mk()]);
      if (!pp.jetpack) continue;
      jetFrames++;
      if (first) { first = false; d0 = pp.jetpackDir; if (angDiff(pp.jetpackDir, awayFrom(A, pp.x, pp.y)) < 20) launchOk++; }
      if (pp.jetpackDir !== d0) turned++;
      if (f > 20 && pp.state === 'on_planet') break;
    }
  }
  ok(launchOk === runs, `smart jetpack: first push is away from the planet you jumped from (${launchOk}/${runs} jumps)`);
  ok(turned === 0 && jetFrames > 0, `smart jetpack: keeps the direction it started with while jump is held (${jetFrames} frames, ${turned} turned)`);
  // falling into another planet: the push turns to point away from it
  const ww = new World({ seed: 34 });
  const pp = ww.pilots[0];
  const [A, B] = ww.planets;
  pp.res = 200; pp.jetFrom = A; pp.state = 'in_space';
  pp.x = B.x + B.size / 2 + 150; pp.y = B.y; pp.hspeed = -3; pp.vspeed = 0; // 150 px right of B, falling into it
  ww.step([mk({ jump: true }), mk()]);
  for (let f = 0; f < 25; f++) ww.step([mk({ jump: true }), mk()]);
  ok(pp.jetFrom === B && angDiff(pp.jetpackDir, awayFrom(B, pp.x, pp.y)) < 25, `falling into another planet: the jetpack pushes away from it (${Math.round(angDiff(pp.jetpackDir, awayFrom(B, pp.x, pp.y)))}° off)`);
}

// 9e. calling a ship: hold Up in the air → your nearest ship comes (only that one), you float, a line shows it;
// nothing comes until Up is pressed
{
  let boarded = 0, runs = 0, cameEarly = 0, others = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const ww = new World({ seed, players: 2 });
    ww.structures = []; ww.ships = [];
    const pp = ww.pilots[0];
    for (let f = 0; f < 60; f++) ww.step([mk(), mk()]);
    const pl = pp.pusher;
    if (!pl) continue;
    const up = Math.atan2(pp.y - pl.y, pp.x - pl.x);
    const a = up + (ww.rng.random(2) - 1) * 1.2, r = 300 + ww.rng.random(500);
    const sx = pp.x + Math.cos(a) * r, sy = pp.y + Math.sin(a) * r;
    const fx = pp.x + Math.cos(a) * (r + 900), fy = pp.y + Math.sin(a) * (r + 900);
    if (ww.outsideArena(sx, sy, 0) || ww.outsideArena(fx, fy, 0)) continue;
    const near = ww.spawnShip('dog_ship', 1, sx, sy, null);
    const far = ww.spawnShip('dog_ship', 1, fx, fy, null); // further away along the same line: must stay put
    runs++;
    for (let f = 0; f < 20; f++) { ww.step([mk(), mk()]); if (near.state === 'picking_up') cameEarly++; }
    for (let f = 0; f < 60 * 8 && !pp.ship; f++) {
      ww.step([f === 0 ? mk({ jump: true }) : mk({ up: true }), mk()]);
      if (far.state === 'picking_up') others++;
      if (f > 10 && pp.state === 'on_planet') break;
    }
    if (pp.ship) boarded++;
  }
  ok(cameEarly === 0, 'ships do not come before Up is pressed');
  ok(others === 0, 'only the called (nearest) ship comes');
  ok(boarded >= runs * 0.8, `jump + hold Up: boarded the called ship ${boarded}/${runs} times (ships 300–800 px away)`);
}

// 9f. hold build to choose: the selection moves on every buildHoldStepSeconds, release builds it, jumping cancels;
// a tap builds the current one; with the option off, pressing builds at once
{
  const setup = (on) => {
    const ww = new World({ seed: 41, cfg: makeConfig({ game: { buildHoldWheel: on } }) });
    for (let f = 0; f < 300; f++) ww.step([mk(), mk()]);
    const pp = ww.pilots[0];
    pp.res = 999; pp.resMax = 999; pp.selected = pp.menuOrder[0];
    return { ww, pp };
  };
  const built = (ww, team) => ww.structures.filter((x) => x.team === team);
  {
    const { ww, pp } = setup(true);
    const step = Math.round(ww.cfg.game.buildHoldStepSeconds * 60);
    const start = pp.menuOrder.indexOf(pp.selected);
    for (let f = 0; f < step * 2 + step / 2; f++) ww.step([mk({ shoot: true }), mk()]);
    const midBuilt = built(ww, 1).length;
    const want = pp.menuOrder[(start + 2) % pp.menuOrder.length];
    ww.step([mk(), mk()]); // release
    const b = built(ww, 1);
    ok(midBuilt === 0 && pp.selected === want && b.length === 1 && b[0].def.menu === want,
      `hold build ${(2.5 * step / 60).toFixed(1)} s: the wheel moved 2 buildings on, release built it (${b[0]?.def.name})`);
    ww.step([mk({ shoot: true }), mk()]); ww.step([mk(), mk()]); // a tap
    // (no room right here after building: walk away first)
  }
  {
    const { ww, pp } = setup(true);
    ww.step([mk({ shoot: true }), mk()]); ww.step([mk(), mk()]);
    ok(built(ww, 1).length === 1 && built(ww, 1)[0].def.menu === pp.menuOrder[0], 'a quick tap builds the selected building on release');
  }
  {
    const { ww } = setup(true);
    for (let f = 0; f < 20; f++) ww.step([mk({ shoot: true }), mk()]);
    ww.step([mk({ shoot: true, jump: true }), mk()]);
    for (let f = 0; f < 5; f++) ww.step([mk({ shoot: true }), mk()]);
    ww.step([mk(), mk()]);
    for (let f = 0; f < 120; f++) ww.step([mk(), mk()]);
    ok(built(ww, 1).length === 0, 'jumping while holding build cancels it');
  }
  {
    // Down / Up: a tap moves one building on when released; held, it keeps turning (clockwise / counter-clockwise)
    // and never builds
    const { ww, pp } = setup(true);
    const step = Math.round(ww.cfg.game.buildHoldStepSeconds * 60);
    const ord = pp.menuOrder, at = () => ord.indexOf(pp.selected);
    const s0 = at();
    ww.step([mk({ down: true }), mk()]);
    const onPress = at();
    ww.step([mk(), mk()]);
    const afterTap = at();
    for (let f = 0; f < step * 2 + step / 2; f++) ww.step([mk({ down: true }), mk()]);
    ww.step([mk(), mk()]);
    const afterHold = at();
    for (let f = 0; f < step + step / 2; f++) ww.step([mk({ up: true }), mk()]);
    ww.step([mk(), mk()]);
    const afterUp = at();
    const n = ord.length;
    ok(onPress === s0 && afterTap === (s0 + 1) % n && afterHold === (s0 + 3) % n && afterUp === (s0 + 2) % n && built(ww, 1).length === 0,
      `Down tap: +1 on release; Down held 2.5 steps: +2 more; Up held 1.5 steps: −1; nothing built (${s0} → ${afterTap} → ${afterHold} → ${afterUp})`);
  }
  {
    const { ww } = setup(false);
    ww.step([mk({ shoot: true }), mk()]);
    ok(built(ww, 1).length === 1, 'with hold-to-choose off, pressing build builds at once');
  }
}

// 9g. team battles: allies don't fight, share planets without contesting them and win together; with a shared
// economy they also share one energy pool and one production state
{
  const sides = { 1: 1, 2: 1, 3: 2, 4: 2 };
  const tw = new World({ seed: 51, players: 4, mapStyle: 'random', sides });
  for (let f = 0; f < 30; f++) tw.step([mk(), mk(), mk(), mk()]);
  tw.structures = tw.structures.filter((x) => x.team === 0 && false);
  const P = tw.planets.filter((q) => q.maxBuilding >= 8)[0];
  const put = (team, def, k) => { const a = P.angle + k * P.buildingArc; const st = new Structure(tw.nextId(), def, team, P, a, P.x + Math.cos(a * Math.PI / 180) * P.size / 2, P.y - Math.sin(a * Math.PI / 180) * P.size / 2, tw.cfg.game); tw.structures.push(st); return st; };
  ok(tw.allied(1, 2) && tw.allied(3, 4) && !tw.allied(1, 3) && !tw.allied(0, 1), 'sides: 1+2 against 3+4');
  // a tower of player 1 next to an ally's ship and an enemy's ship
  const tower = put(1, BUILDINGS[3], 0);
  const ally = tw.spawnShip('dog_ship', 2, tower.x + 200, tower.y, null), foe = tw.spawnShip('dog_ship', 3, tower.x - 200, tower.y, null);
  ally.hp = foe.hp = 1e6;
  for (const sh of [ally, foe]) { sh.state = 'ready'; }
  for (let f = 0; f < 240; f++) { tw.step([mk(), mk(), mk(), mk()]); ally.x = tower.x + 200; ally.y = tower.y; foe.x = tower.x - 200; foe.y = tower.y; ally.speed = foe.speed = 0; }
  ok(ally.hp === 1e6 && foe.hp < 1e6, `towers shoot enemies, not allies (ally ${ally.hp === 1e6 ? 'untouched' : 'hit'}, enemy lost ${Math.round(1e6 - foe.hp)} hp)`);
  // a planet with buildings of two allies is held (by the one with more buildings), an enemy building contests it
  put(2, BUILDINGS[0], 2); put(2, BUILDINGS[0], 4);
  tw.step([mk(), mk(), mk(), mk()]);
  const heldBy = P.team;
  put(3, BUILDINGS[0], 6);
  tw.step([mk(), mk(), mk(), mk()]);
  ok(heldBy === 2 && P.team === -1, `allies share a planet without contesting it (held by ${heldBy}); an enemy building contests it (${P.team})`);
  // joint win: neither ally reaches the share alone, together they do
  const tw2 = new World({ seed: 52, players: 4, mapStyle: 'random', sides });
  tw2.structures = [];
  const need = tw2.winNumber, half = Math.ceil(need / 2);
  tw2.planets.slice(0, need).forEach((q, i) => { const team = i < half ? 1 : 2; const a = q.angle; tw2.structures.push(new Structure(tw2.nextId(), BUILDINGS[0], team, q, a, q.x + Math.cos(a * Math.PI / 180) * q.size / 2, q.y - Math.sin(a * Math.PI / 180) * q.size / 2, tw2.cfg.game)); });
  for (let f = 0; f < 60 * 12 && !tw2.winner; f++) tw2.step([mk(), mk(), mk(), mk()]);
  ok(tw2.winnerSide === 1 && tw2.winners.join() === '1,2' && Math.max(tw2.pilots[0].planets, tw2.pilots[1].planets) < need,
    `joint win: ${tw2.pilots[0].planets} + ${tw2.pilots[1].planets} planets (need ${need}, share ${Math.round(tw2.winShare * 100)} % for 2 sides) → side 1 (players ${tw2.winners.join(' + ')}) wins`);
  // shared economy: one pool, one production state
  const ew = new World({ seed: 53, players: 4, mapStyle: 'random', sides, sharedEconomy: true });
  const [p1, p2, p3] = ew.pilots;
  const r0 = p1.res;
  p1.res -= 50;
  ok(p1.pool === p2.pool && p1.pool !== p3.pool && p2.res === r0 - 50 && r0 === 2 * ew.cfg.game.resStart && p3.res === 2 * ew.cfg.game.resStart,
    `shared economy: allies have one pool (start ${r0} = 2 × ${ew.cfg.game.resStart}); player 1 spends 50 → player 2 has ${p2.res}`);
  ew.structures = [];
  const Q = ew.planets.filter((q) => q.maxBuilding >= 8)[0];
  const putE = (team, def, k) => { const a = Q.angle + k * Q.buildingArc; ew.structures.push(new Structure(ew.nextId(), def, team, Q, a, Q.x + Math.cos(a * Math.PI / 180) * Q.size / 2, Q.y - Math.sin(a * Math.PI / 180) * Q.size / 2, ew.cfg.game)); };
  putE(1, BUILDINGS[0], 0); putE(1, BUILDINGS[0], 1); // player 1: 2 generators (+6)
  putE(2, BUILDINGS[2], 3); // player 2: a dog factory (-4) and nothing else
  ew.step([mk(), mk(), mk(), mk()]);
  ok(p2.prodState === 0 && p1.prodState === 0, `shared economy: the ally's generators run my factory at full speed (state ${p2.prodState})`);
  const solo = new World({ seed: 53, players: 4, mapStyle: 'random', sides });
  solo.structures = [];
  const Q2 = solo.planets.filter((q) => q.maxBuilding >= 8)[0];
  const a2 = Q2.angle + 3 * Q2.buildingArc;
  solo.structures.push(new Structure(solo.nextId(), BUILDINGS[2], 2, Q2, a2, Q2.x + Math.cos(a2 * Math.PI / 180) * Q2.size / 2, Q2.y - Math.sin(a2 * Math.PI / 180) * Q2.size / 2, solo.cfg.game));
  solo.step([mk(), mk(), mk(), mk()]);
  ok(solo.pilots[1].prodState === 2, 'own economies: the same factory alone has no power (stopped)');
}

// 9h. build-tree mode: X/Z build a power station / an eye factory on an empty spot, upgrade an own building to
// one of its two children, Down sells it for half of everything paid, Up jumps (and that Up doesn't call a ship)
{
  const cfg = makeConfig({ buildMode: 'tree' });
  const ww = new World({ seed: 61, cfg });
  const p = ww.pilots[0];
  for (let f = 0; f < 400 && p.state !== 'on_planet'; f++) ww.step([mk(), mk()]);
  ww.structures = ww.structures.filter((s) => s.team !== 1);
  p.resMax = 1000; p.res = 500;
  ww.step([mk(), mk()]);
  const tap = (o) => { ww.step([mk(o), mk()]); ww.step([mk(), mk()]); };
  const mine = () => ww.structures.filter((s) => s.team === 1 && !s.dead);
  const o0 = p.treeOpt;
  ok(p.state === 'on_planet' && o0 && !o0.target && o0.defs.map((d) => d.name).join() === 'generator,eye_factory',
    `tree mode: on an empty spot the two options are ${o0 && o0.defs.map((d) => d.name).join(' / ')}`);
  const r0 = p.res;
  tap({ shoot: true });
  const g = mine()[0];
  ok(mine().length === 1 && g.def.name === 'generator' && p.res === r0 - g.paid, `X builds a power station (paid ${g && g.paid})`);
  const o1 = p.treeOpt;
  ok(o1 && o1.target === g && o1.defs.map((d) => d.name).join() === 'turret,octo_factory', `standing on it: options ${o1 && o1.defs.map((d) => d.name).join(' / ')}`);
  tap({ shoot: true });
  const tur = mine()[0];
  ok(mine().length === 1 && tur.def.name === 'turret' && tur.paid === g.paid + cfg.buildings.find((b) => b.name === 'turret').cost,
    `X again upgrades it to a turret in place (paid ${tur.paid} in all)`);
  const r1 = p.res;
  tap({ down: true });
  ok(mine().length === 0 && p.res === r1 + Math.floor(tur.paid / 2), `Down sells it: +${p.res - r1} (half of ${tur.paid})`);
  tap({ jump: true });
  ok(mine().length === 1 && mine()[0].def.name === 'eye_factory', 'Z builds an eye factory');
  ww.step([mk({ up: true }), mk()]);
  for (let f = 0; f < 30; f++) ww.step([mk({ up: true }), mk()]);
  ok(p.state !== 'on_planet' && !p.callShip, `Up jumps (state ${p.state}) and keeping it held doesn't call a ship`);
}

// 9i. generator spots + one-button build: generator spots in a row, equal per territory; a planet works for you
// only with your generator on it; the build button cycles what a spot becomes, paid in full when you step off
{
  const eq = new World({ seed: 7, players: 4, mapStyle: 'circular', cfg: makeConfig({ genMode: 'spots' }) });
  const per = {};
  for (const pl of eq.planets) if (pl.territory) per[pl.territory] = (per[pl.territory] || 0) + pl.genCount;
  const giants = eq.planets.filter((pl) => pl.giant);
  ok(new Set(Object.values(per)).size === 1 && eq.planets.every((pl) => pl.genCount >= 1 && pl.genCount <= (pl.giant ? 10 : 7) && pl.genCount < pl.slots),
    `generator spots: every territory has ${Object.values(per).join(' / ')}, 1–7 per planet (giants: ${giants.map((g) => g.genCount + ' of ' + g.slots).join(', ')})`);

  const cfg = makeConfig({ genMode: 'spots', buildMode: 'carousel' });
  const ww = new World({ seed: 61, cfg });
  const p = ww.pilots[0];
  for (let f = 0; f < 400 && p.state !== 'on_planet'; f++) ww.step([mk(), mk()]);
  ww.structures = ww.structures.filter((s) => s.team !== 1);
  const pl = p.pusher;
  const give = (n) => { p.res = n; p.resMax = Math.max(p.resMax, n); };
  give(300);
  const tap = (o) => { ww.step([mk(o), mk()]); ww.step([mk(), mk()]); };
  const walkTo = (pred) => { for (let f = 0; f < 900; f++) { if (p.carousel && pred(p.carousel)) return true; ww.step([mk({ right: true }), mk()]); } return false; };
  const mine = () => ww.structures.filter((s) => s.team === 1 && !s.dead);
  walkTo((c) => !c.gen && !c.target);
  const k0 = p.carousel.k;
  tap({ shoot: true });
  const first = p.pend && p.pend.def.name;
  tap({ shoot: true });
  const second = p.pend && p.pend.def.name;
  ok(first === 'eye_factory' && second === 'dog_factory' && mine().length === 0, `one press: ${first}, again: ${second}, nothing built or paid while I stand there`);
  const r0 = p.res;
  walkTo((c) => c.k !== k0);
  const dog = mine()[0];
  ok(dog && dog.def.name === 'dog_factory' && Math.abs(r0 - p.res - cfg.buildings.find((b) => b.name === 'dog_factory').cost) < 2 && p.carSel === 'dog_factory',
    `stepping off builds it and pays (${Math.round(r0 - p.res)}); the next empty spot gets a ${p.carSel}`);
  ww.step([mk(), mk()]);
  ok(!dog.powered && pl.team === 0, 'without a generator on the planet it is switched off and the planet is not mine');
  walkTo((c) => c.gen && !c.target);
  tap({ shoot: true });
  ok(p.pend && p.pend.def.name === 'generator', 'a generator spot only takes a generator');
  walkTo((c) => !c.gen);
  ww.step([mk(), mk()]);
  ok(dog.powered && pl.team === 1, 'with my generator there the dog factory works and the planet is mine');
  // change the dog factory: pay only the difference when the new one costs more (cheaper = free), damage kept;
  // unaffordable when stepping off → undone
  const C = (n) => cfg.buildings.find((b) => b.name === n).cost;
  walkTo((c) => c.target === dog);
  dog.hp = 500;
  give(C('turret') - C('dog_factory') + 5);
  tap({ shoot: true }); // dog → turret
  const pendName = p.pend && p.pend.def.name;
  const r1 = p.res;
  walkTo((c) => c.target !== dog && c.k !== dog.planet.slotAt(dog.angle));
  const tur = mine().find((s) => s.def.name === 'turret');
  ok(pendName === 'turret' && tur && tur.hp === 500 && Math.round(r1 - p.res) === C('turret') - C('dog_factory'),
    `changing a dog factory into a tower pays only the difference (${Math.round(r1 - p.res)}) and keeps the damage (${tur && tur.hp} hp)`);
  walkTo((c) => c.target === tur);
  give(5);
  tap({ shoot: true }); // tower → bird
  ok(p.pend && p.pend.def.name === 'bird_factory', `the cycle doesn't skip what I can't afford: tower → ${p.pend && p.pend.def.name}`);
  tap({ up: true }); // → abomination (dearer)
  const want = p.pend && p.pend.def.name;
  give(0);
  walkTo((c) => c.target !== tur);
  ok(want === 'octo_factory' && mine().some((s) => s === tur && !s.dead) && !mine().some((s) => s.def.name === want),
    `no energy left when stepping off: the change to ${want} is undone`);
  walkTo((c) => c.target === tur);
  give(0);
  tap({ shoot: true }); tap({ shoot: true }); tap({ shoot: true }); // tower → bird → abomination → eye (cheaper: free)
  const r2 = p.res;
  walkTo((c) => c.target !== tur);
  const eyeF = mine().find((s) => s.def.name === 'eye_factory');
  ok(tur.dead && eyeF && p.res >= r2 && p.res - r2 < 8, `changing it into something cheaper is free and gives nothing back (${r2.toFixed(1)} → ${p.res.toFixed(1)}, income only)`);
  // hold Down 2 s on my building: it comes down
  walkTo((c) => c.target === eyeF);
  let f = 0;
  while (!eyeF.dead && f < 400) { ww.step([mk({ down: true }), mk()]); f++; }
  ww.step([mk(), mk()]);
  ok(eyeF.dead && Math.abs(f / 60 - (cfg.game.demolishSeconds + cfg.game.carouselTapSeconds)) < 0.1, `holding Down took my building down after ${(f / 60).toFixed(2)} s`);
}

// 9j. wrecking (every build method): hold build next to an enemy building — it burns energy like the jetpack, and
// wreckSeconds of it destroy the toughest building type (a 2000-health generator in the generator-spot set)
for (const [bm, gm] of [['classic', 'spots'], ['classic', 'everywhere'], ['carousel', 'spots'], ['tree', 'everywhere']]) {
  const cfg = makeConfig({ buildMode: bm, genMode: gm });
  const ww = new World({ seed: 61, cfg });
  const p = ww.pilots[0];
  for (let f = 0; f < 400 && p.state !== 'on_planet'; f++) ww.step([mk(), mk()]);
  const pl = p.pusher;
  let k = p.buildSlot() ? pl.slotAt(p.buildSlot().angle) : 0;
  if (gm === 'spots') k = pl.genStart; // put the enemy generator on a generator spot, and the pilot next to it
  const gen = ww.placeAt(2, cfg.buildings.find((b) => b.name === 'generator'), pl, k);
  for (let f = 0; f < 600 && pdist(p.x, p.y, gen.x, gen.y) > 25; f++) {
    const d = angleDiff(pdir(pl.x, pl.y, p.x, p.y), pdir(pl.x, pl.y, gen.x, gen.y));
    ww.step([mk(d > 0 ? { left: true } : { right: true }), mk()]);
  }
  p.resMax = 400; p.res = 400;
  const r0 = p.res;
  let f = 0;
  while (!gen.dead && f < 900) { ww.step([mk({ shoot: true }), mk()]); f++; }
  const top = Math.max(...cfg.buildings.map((b) => b.hp));
  const expect = cfg.game.wreckHoldSeconds + 5 * gen.def.hp / top;
  ok(gen.dead && Math.abs(f / 60 - expect) < 0.2 && r0 - p.res > 0.8 * (f / 60 - cfg.game.wreckHoldSeconds) * 36 * 0.9,
    `${bm} / ${gm}: holding build wrecked an enemy generator (${gen.def.hp} hp) in ${(f / 60).toFixed(1)} s, burning ${Math.round(r0 - p.res)} energy`);
}

// 9k. classic menu: build on your own building to change it (pay the difference if dearer, free if cheaper)
{
  const cfg = makeConfig({});
  const ww = new World({ seed: 61, cfg });
  const p = ww.pilots[0];
  for (let f = 0; f < 400 && p.state !== 'on_planet'; f++) ww.step([mk(), mk()]);
  p.resMax = 400; p.res = 300;
  const C = (n) => cfg.buildings.find((b) => b.name === n);
  const sel = (n) => { p.selected = C(n).menu; };
  const tapS = () => { ww.step([mk({ shoot: true }), mk()]); ww.step([mk(), mk()]); };
  sel('dog_factory'); tapS();
  const d0 = ww.structures.find((s) => s.team === 1 && !s.dead);
  sel('octo_factory');
  const r0 = p.res;
  tapS();
  const o = ww.structures.find((s) => s.team === 1 && !s.dead);
  ok(d0 && d0.dead && o && o.def.name === 'octo_factory' && Math.round(r0 - p.res) === C('octo_factory').cost - C('dog_factory').cost,
    `dog factory → abomination factory on the same spot for the difference (${Math.round(r0 - p.res)})`);
  sel('eye_factory');
  const r1 = p.res;
  tapS();
  const e = ww.structures.find((s) => s.team === 1 && !s.dead);
  ok(o.dead && e && e.def.name === 'eye_factory' && p.res - r1 < 1, 'abomination → eye factory is free, nothing back');
}

// 9d. player aura: own ships near their pilot don't age and fire faster; leaving resets their life (or not)
for (const reset of [true, false]) {
  const cfg = makeConfig({ game: { auraResetLifeOnExit: reset } });
  const ww = new World({ seed: 36, cfg });
  const pp = ww.pilots[0];
  const near = ww.spawnShip('eye_ship', 1, pp.x + 100, pp.y, null);
  const far = ww.spawnShip('eye_ship', 1, pp.x + 3000, pp.y, null);
  const enemy = ww.spawnShip('eye_ship', 2, pp.x + 120, pp.y, null);
  near.lifeTimer -= 50; // it has aged a bit before it comes into the aura
  const l0 = near.lifeTimer;
  for (let f = 0; f < 100; f++) { near.x = pp.x + 100; near.y = pp.y; near.speed = 0; enemy.x = pp.x + 120; enemy.y = pp.y; ww.step([mk(), mk()]); }
  const kept = near.lifeTimer === l0 && near.inAura && !far.inAura && far.lifeTimer < l0 && !enemy.inAura;
  near.x = pp.x + 3000; near.y = pp.y + 400; // leave the aura
  for (let f = 0; f < 3; f++) { ww.step([mk(), mk()]); near.x = pp.x + 3000; near.y = pp.y + 400; }
  const after = near.lifeTimer;
  ok(kept && (reset ? after === near.def.lifespan - 3 : after === l0 - 3), `aura: no ageing inside, ${reset ? 'full life again' : 'ages on from where it was'} after leaving (life ${l0} → ${after})`);
}
{
  const ww = new World({ seed: 37 });
  const pp = ww.pilots[0];
  const s = ww.spawnShip('dog_ship', 1, pp.x + 100, pp.y, null);
  let shots = 0;
  for (let f = 0; f < 35 * 20; f++) { s.x = pp.x + 100; s.y = pp.y; s.speed = 0; const before = s.fireTimer; ww.step([mk(), mk()]); if (s.fireTimer > before) shots++; }
  ok(shots === 22, `aura: +10 % fire rate (${shots} reloads in the time of 20)`);
}

// 9e. generators get dearer the more you own (costStep)
{
  const ww = new World({ seed: 38 });
  const gen = ww.cfg.buildings.find((b) => b.name === 'generator');
  const c0 = ww.costOf(1, gen);
  for (let k = 0; k < 3; k++) ww.structures.push(new Structure(ww.nextId(), gen, 1, ww.planets[0], k * 30, ww.planets[0].x, ww.planets[0].y, ww.cfg.game));
  ww.step([mk(), mk()]);
  ok(c0 === gen.cost && ww.costOf(1, gen) === gen.cost + 3 * gen.costStep && ww.costOf(2, gen) === gen.cost, `generator cost ${c0} -> ${ww.costOf(1, gen)} after owning 3 (the other player still pays ${ww.costOf(2, gen)})`);
}

// 9f. AI tuning sets and flexibility settings
{
  const cfg = makeConfig({ aiSet2: { economy: { ecoSpare: 77 } } });
  const s1 = aiStylesFor(cfg, 2), s2 = aiStylesFor(cfg, 6);
  const forced = aiStylesFor(makeConfig({ game: { aiTuningSet: '1' } }), 6);
  ok(s1 === cfg.aiSets['1'] && s2 === cfg.aiSets['2'] && s2.economy.ecoSpare === 77 && s1.economy.ecoSpare !== 77 && forced.economy.ecoSpare === s1.economy.ecoSpare,
    'tuning sets: auto = set 1 for 2 players, set 2 for 6; overrides only touch their own set');
  const easy = new AIPlayer(1, 'easy', 1, { cfg }), hard = new AIPlayer(1, 'hard', 1, { cfg }), fixed = new AIPlayer(1, 'hard', 1, { cfg, flexibility: 0 });
  ok(easy.flexibility === 0 && hard.flexibility === cfg.game.aiFlexibility && fixed.flexibility === 0, 'flexibility: easy AIs never adapt, the parameter sets the rest');
}

// 9g. galaxy: round maps contract slowly, planets keep moving and never touch
{
  const ww = new World({ seed: 39, players: 6, mapStyle: 'circular' });
  const cx = ww.W / 2, cy = ww.H / 2;
  const meanR = () => ww.planets.reduce((s, p) => s + Math.hypot(p.x - cx, p.y - cy), 0) / ww.planets.length;
  const r0 = meanR(), pos0 = ww.planets.map((p) => [p.x, p.y]);
  let minGap = Infinity;
  for (let f = 0; f < 3 * 3600; f++) {
    ww.step([]);
    if (f % 120) continue;
    for (let i = 0; i < ww.planets.length; i++) for (let j = i + 1; j < ww.planets.length; j++) {
      const a = ww.planets[i], b = ww.planets[j];
      minGap = Math.min(minGap, Math.hypot(a.x - b.x, a.y - b.y) - a.size / 2 - b.size / 2);
    }
  }
  const moved = ww.planets.reduce((s, p, i) => s + Math.hypot(p.x - pos0[i][0], p.y - pos0[i][1]), 0) / ww.planets.length;
  ok(meanR() < r0 && moved > 100 && minGap > 0, `galaxy: contracted to ${Math.round(100 * meanR() / r0)} % in 3 min, planets moved ${Math.round(moved)} px on average, closest gap ${Math.round(minGap)} px`);
}

// 9h. neutral towers and nebulae (towers are off by default for now: switched back on here)
{
  const ww = new World({ seed: 40, players: 4, mapStyle: 'circular', cfg: makeConfig({ game: { neutralTurretShare: 0.4, giantTurretsMin: 6, giantTurretsMax: 8 } }) });
  const towers = ww.structures.filter((s) => s.team === 0);
  const farOk = towers.every((s) => ww.pilots.every((p) => Math.hypot(p.x - s.planet.x, p.y - s.planet.y) - s.planet.size / 2 > ww.cfg.game.neutralTurretSafeDistance));
  ok(towers.length > 0 && farOk, `${towers.length} neutral towers, all far from the starts`);
  const P = towers[0].planet;
  ww.structures.push(new Structure(ww.nextId(), BUILDINGS[0], 1, P, P.angle + 90, P.x, P.y, ww.cfg.game));
  ww.step([mk(), mk(), mk(), mk()]);
  const blocked = P.team === -1;
  for (const s of towers.filter((s) => s.planet === P)) s.hp = 0;
  ww.step([mk(), mk(), mk(), mk()]); ww.step([mk(), mk(), mk(), mk()]);
  ok(blocked && P.team === 1, 'a planet with a neutral tower can\'t be owned until the tower is destroyed');
  const n = ww.nebulae[0];
  ok(ww.nebulae.length > 0 && ww.inNebula(n.x, n.y) && !ww.canSee({ x: n.x - n.r - 300, y: n.y }, { x: n.x + n.r + 300, y: n.y, kind: 'ship' }),
    `${new Set(ww.nebulae.map((c) => c.id)).size} nebulae; ships can't see through them`);
  const s = ww.spawnShip('dog_ship', 1, n.x, n.y, null);
  s.speed = 10; s.beginStep(ww); s.step();
  ok(s.speed <= s.def.maxSpeed * ww.cfg.game.nebulaShipSpeed + 1e-9, `ships are slower inside a nebula (${s.speed.toFixed(2)} px/frame)`);
}

// 9c. time limit: most planets wins when time runs out; a tie plays on (overtime)
{
  const cfg = makeConfig({ game: { winByShare: false, winByTime: true, timeLimitMinutes: 0.05 } }); // 3 s
  const ww = new World({ seed: 34, cfg });
  ww.structures.push(new Structure(ww.nextId(), BUILDINGS[0], 1, ww.planets[0], 0, ww.planets[0].x, ww.planets[0].y, ww.cfg.game));
  ww.structures.push(new Structure(ww.nextId(), BUILDINGS[0], 2, ww.planets[1], 0, ww.planets[1].x, ww.planets[1].y, ww.cfg.game));
  let f = 0;
  for (; f < 400 && !ww.winner; f++) ww.step([mk(), mk()]);
  const tie = !ww.winner && ww.overtime;
  ww.structures.push(new Structure(ww.nextId(), BUILDINGS[0], 2, ww.planets[2], 0, ww.planets[2].x, ww.planets[2].y, ww.cfg.game));
  for (f = 0; f < 10 && !ww.winner; f++) ww.step([mk(), mk()]);
  ok(tie && ww.winner === 2 && ww.winReason === 'time', `time limit: a 1–1 tie goes to overtime, then the leader (team 2) wins`);
  const cfg2 = makeConfig({ game: { winByShare: true, winByTime: false } });
  ok(new World({ seed: 35, cfg: cfg2 }).timeLeft === -1, 'no clock when the time limit is off');
}

// 10. planets: turn slowly, factories push them, they keep apart and stay inside the map
{
  const ww = new World({ seed: 33, players: 4, mapStyle: 'random' });
  const P = ww.planets[0], a0 = P.angle, x0 = P.x, y0 = P.y;
  ok(ww.planets.length >= 4 * ww.cfg.game.planetsPerPlayerMin, `random 4-player map: ${ww.planets.length} planets, ${ww.W}x${ww.H}`);
  const asym = ww.planets.some((p) => !ww.planets.some((q) => Math.abs(q.x - (ww.W - p.x)) < 2 && Math.abs(q.y - p.y) < 2));
  ok(asym, 'map is not mirror-symmetric');
  // put 3 factories on one side of planet 0
  for (let k = 0; k < 3; k++) {
    const ang = P.angle + k * P.buildingArc;
    ww.structures.push(new Structure(ww.nextId(), BUILDINGS[1], 1, P, ang, P.x, P.y, ww.cfg.game));
  }
  let minGap = Infinity, outside = 0;
  for (let f = 0; f < 3600; f++) {
    ww.step([mk(), mk(), mk(), mk()]);
    if (f % 60 === 0) for (let i = 0; i < ww.planets.length; i++) {
      const a = ww.planets[i];
      if (ww.outsideArena(a.x, a.y, -a.size / 2)) outside++;
      for (let j = i + 1; j < ww.planets.length; j++) { const b = ww.planets[j]; minGap = Math.min(minGap, Math.hypot(a.x - b.x, a.y - b.y) - a.size / 2 - b.size / 2); }
    }
  }
  const moved = Math.hypot(P.x - x0, P.y - y0), turned = Math.abs(((P.angle - a0 + 540) % 360) - 180);
  const fac = ww.structures.find((s) => s.planet === P);
  const onSurface = Math.abs(Math.hypot(fac.x - P.x, fac.y - P.y) - P.size / 2) < 1;
  ok(moved > 0 && moved < ww.cfg.game.boxMapPlanetMaxSpeed * 3600 + 1, `factory-pushed planet drifted ${Math.round(moved)} px in a minute (max speed respected)`);
  ok(turned > 0 && turned <= ww.cfg.game.planetRotationMax * 3600 + 0.01, `planet turned ${turned.toFixed(1)}° in a minute`);
  ok(onSurface, 'buildings stay on the moving planet surface');
  ok(minGap > 0 && outside === 0, `planets never overlap (min gap ${Math.round(minGap)} px) and stay inside the map`);
}

// 11. circular map: equal territories, every player the same spots, legal spacing, well-connected starts, no strays
{
  for (const n of [2, 5, 8]) {
    const ww = new World({ seed: 40 + n, players: n, mapStyle: 'circular' });
    const m = ww.map, g = ww.cfg.game;
    const spots = [...Array(n)].map((_, k) => ww.planets.filter((p) => p.territory === k + 1).reduce((s, p) => s + p.maxBuilding, 0));
    let minGap = Infinity, beyond = 0;
    for (let i = 0; i < ww.planets.length; i++) {
      const a = ww.planets[i];
      if (Math.hypot(a.x - m.cx, a.y - m.cy) + a.size / 2 > m.W / 2 - g.mapEdgeMargin + 1) beyond++;
      for (let j = i + 1; j < ww.planets.length; j++) { const b = ww.planets[j]; minGap = Math.min(minGap, Math.hypot(a.x - b.x, a.y - b.y) - a.size / 2 - b.size / 2); }
    }
    // every start is on the player's own territory, close to other planets; no planet is cut off
    const gapOf = (a) => Math.min(...ww.planets.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y) - a.size / 2 - b.size / 2));
    const outermost = m.spawns.every((sp, k) => sp.planet.territory === k + 1 && gapOf(sp.planet) <= g.planetsMinSpace * 1.5)
      && ww.planets.every((a) => gapOf(a) <= g.planetMaxGap + 1);
    ok(spots.every((s) => s === g.spotsPerPlayer) && minGap >= g.planetsMinSpace - 1 && beyond === 0 && outermost && m.W === m.H && m.cornerR === m.W / 2,
      `circular map, ${n} players: ${spots[0]} spots each, min gap ${Math.round(minGap)}, ${ww.planets.length} planets in a round map of ${m.W}, well-connected starts, no planet cut off`);
  }
  const ww = new World({ seed: 50, players: 3, mapStyle: 'circular' });
  const w0 = ww.W;
  ww.addPlayer();
  ok(ww.W > w0 && ww.planets.filter((p) => p.territory === 4).reduce((s, p) => s + p.maxBuilding, 0) === ww.cfg.game.spotsPerPlayer, `circular map grows when a player joins (${w0} -> ${ww.W})`);
}

// 7. win condition
w = new World({ seed: 13 });
for (const p of w.planets.slice(0, 11)) {
  const s = { def: BUILDINGS[0] }; // fake ownership via real structures
  w.structures.push(new (w.structures.constructor === Array ? Object : Object)());
}
w.structures = [];
import('../src/sim/structure.js').then(({ Structure }) => {
  for (const p of w.planets.slice(0, 11)) w.structures.push(new Structure(w.nextId(), BUILDINGS[0], 1, p, 0, p.x + p.size / 2, p.y, w.cfg.game));
  let f = 0;
  for (; f < 1200 && !w.winner; f++) w.step([mk(), mk()]);
  ok(w.winner === 1 && f > 590 && f < 700, `blue wins after holding 11 planets for 10s (frames=${f})`);

  // 7b. the share needed to win shrinks with more players (down to winShareMin)
  const shares = [2, 4, 6, 8].map((n) => new World({ seed: 3, players: n, mapStyle: 'random' }).winShare);
  ok(Math.abs(shares[0] - 0.65) < 1e-9 && Math.abs(shares[1] - 0.55) < 1e-9 && Math.abs(shares[2] - 0.45) < 1e-9 && shares[3] < shares[2],
    `win share by players: ${shares.map((x) => x.toFixed(2)).join(' / ')}`);
  const floor = new World({ seed: 3, players: 8, mapStyle: 'random', cfg: makeConfig({ game: { winShareMin: 0.5 } }) });
  ok(floor.winShare === 0.5, `win share never drops below winShareMin (${floor.winShare})`);


  // 8. production states: full / low (half speed, half upkeep) / none (factories stop) — towers keep firing
  const prodRun = (eyeFactories, opts = {}) => {
    const pw = new World({ seed: 5, players: 2, cfg: makeConfig({ game: opts }) });
    pw.structures = []; pw.ships = [];
    const pl = pw.planets.filter((q) => q.maxBuilding >= 12)[0];
    const put = (def, k) => { const a = pl.angle + k * pl.buildingArc; pw.structures.push(new Structure(pw.nextId(), def, 1, pl, a, pl.x + Math.cos(a * Math.PI / 180) * pl.size / 2, pl.y - Math.sin(a * Math.PI / 180) * pl.size / 2, pw.cfg.game)); };
    put(BUILDINGS[0], 0); // one generator: +3
    for (let k = 0; k < eyeFactories; k++) put(BUILDINGS[1], 1 + k); // -1 each
    put(BUILDINGS[3], 11); // a tower
    const enemy = () => { pw.spawnShip('eye_ship', 2, pl.x + pl.size / 2 + 300, pl.y, null); const d = pw.ships[pw.ships.length - 1]; d.hp = 1e9; return d; };
    const dog = enemy();
    let rockets = 0;
    for (let f = 0; f < 1800; f++) {
      pw.step([mk(), mk()]);
      dog.x = pl.x + pl.size / 2 + 300; dog.y = pl.y; dog.speed = 0;
      for (const pr of pw.projectiles) if (pr.def.name === 'turret_bullet' && !pr._c) { pr._c = 1; rockets++; }
    }
    const p1 = pw.pilots[0];
    return { state: p1.prodState, rate: p1.resRate, eyes: pw.stats[1]?.shipsBuilt ?? pw.ships.filter((x) => x.team === 1).length, rockets };
  };
  const full = prodRun(2), low = prodRun(4), none = prodRun(7), noneOld = prodRun(7, { towersIgnoreProduction: false });
  ok(full.state === 0 && low.state === 1 && none.state === 2, `production states: 2 factories full, 4 low, 7 none (${full.state}/${low.state}/${none.state})`);
  ok(Math.abs(low.rate - 2) < 1e-9, `low production halves upkeep: income 1 + 3 − 4/2 = ${low.rate}`);
  ok(Math.abs(low.eyes / 4 - full.eyes / 2 / 2) <= 1 && low.eyes > 0 && none.eyes === 0, `half speed in low production, nothing in none (eyes per factory: full ${(full.eyes / 2).toFixed(1)}, low ${(low.eyes / 4).toFixed(1)}, none ${none.eyes})`);
  ok(none.rockets > 0 && Math.abs(none.rockets - full.rockets) <= 1 && noneOld.rockets === 0, `towers fire whatever the production (full ${full.rockets}, none ${none.rockets}; with towersIgnoreProduction off: ${noneOld.rockets})`);

  // 9. birds stop in the firing band, charge, fire, recoil, and fire again sooner at the same target
  {
    const bw = new World({ seed: 6, players: 2 });
    bw.structures = []; bw.ships = [];
    const pl = bw.planets.filter((q) => q.maxBuilding >= 9)[0];
    const a0 = pl.angle;
    bw.structures.push(new Structure(bw.nextId(), BUILDINGS[0], 1, pl, a0, pl.x + Math.cos(a0 * Math.PI / 180) * pl.size / 2, pl.y - Math.sin(a0 * Math.PI / 180) * pl.size / 2, bw.cfg.game));
    const tgt = bw.structures[0];
    tgt.hp = 1e9; // keep the target alive
    const ang = Math.atan2(bw.H / 2 - pl.y, bw.W / 2 - pl.x);
    let bxy = [0, 0];
    for (const da of [0, 60, -60, 120, -120, 180]) { // 2000 px out, inside the arena
      const aa = ang + da * Math.PI / 180;
      bxy = [tgt.x + Math.cos(aa) * 2000, tgt.y + Math.sin(aa) * 2000];
      if (!bw.outsideArena(bxy[0], bxy[1], 0)) break;
    }
    bw.spawnShip('bird_ship', 2, bxy[0], bxy[1], null);
    const bird = bw.ships[bw.ships.length - 1];
    const d = bird.def;
    const shots = [], dists = [];
    let firstStill = -1;
    for (let f = 0; f < 60 * 25; f++) {
      const before = bw.projectiles.length;
      bw.step([mk(), mk()]);
      const dist = Math.hypot(bird.x - tgt.x, bird.y - tgt.y);
      if (firstStill < 0 && bird.charging && Math.abs(bird.speed) <= 0.3) firstStill = f;
      if (bw.projectiles.some((pr) => pr.def.name === 'bird_bullet' && !pr._c)) { for (const pr of bw.projectiles) pr._c = 1; shots.push(f); dists.push(Math.round(dist)); }
    }
    const gaps = shots.slice(1).map((s, i) => s - shots[i]);
    ok(shots.length >= 3 && shots[0] - firstStill >= d.chargeFrames - 2 && dists.every((x) => x >= d.fireBandMin - 5 && x <= d.fireBandMax + 5),
      `bird: first shot ${shots[0] - firstStill} frames after it stopped in the band (charge ${d.chargeFrames}), shots from ${dists.join(', ')} px`);
    ok(gaps.length >= 2 && gaps.every((g) => g >= d.reaimFrames && g <= d.reaimFrames + d.recoilFrames + 60) && gaps[0] / 60 <= 4,
      `bird: next shots at the same target every ${gaps.map((g) => (g / 60).toFixed(1)).join(' / ')} s (re-aim ${d.reaimFrames} + recoil)`);
  }
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
});
