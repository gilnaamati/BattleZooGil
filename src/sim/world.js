// @ts-check
// The simulation. No DOM, no rendering: step(inputs) advances one 60 Hz frame.
// Event order mirrors GameMaker: begin step -> alarms -> step -> motion -> end step.
import { GAME, BULLETS } from './data.js';
import { Rng, pdist, ldx, ldy } from './gm.js';
import { createPlanets } from './planets.js';
import { Pilot, EMPTY_INPUT } from './pilot.js';
import { Ship } from './ship.js';
import { Structure } from './structure.js';
import { Projectile, Blast } from './weapons.js';

/** @typedef {import('./pilot.js').PlayerInput} PlayerInput */
/** @typedef {{type:string, [k:string]:any}} SimEvent */

export class World {
  /** @param {{seed?:number, players?:number}} [opts] */
  constructor(opts = {}) {
    this.seed = opts.seed ?? (Date.now() >>> 0);
    this.rng = new Rng(this.seed);
    this._id = 1;
    this.frame = 0;
    /** @type {SimEvent[]} events produced during the last step (sounds, explosions, messages) */
    this.events = [];
    this.planets = createPlanets(this.rng, () => this._id++);
    /** @type {Pilot[]} */
    this.pilots = [];
    /** @type {Ship[]} */
    this.ships = [];
    /** @type {Structure[]} */
    this.structures = [];
    /** @type {Projectile[]} */
    this.projectiles = [];
    /** @type {Blast[]} */
    this.blasts = [];
    /** @type {{team:number, count:number, timer:number}|null} */
    this.countdown = null;
    /** @type {number} 0 = still playing */
    this.winner = 0;
    this.stats = { 1: { shipsBuilt: 0, shipsLost: 0, buildingsBuilt: 0, buildingsLost: 0 }, 2: { shipsBuilt: 0, shipsLost: 0, buildingsBuilt: 0, buildingsLost: 0 } };

    const players = opts.players ?? 2;
    const W = GAME.arenaWidth, H = GAME.arenaHeight;
    this.pilots.push(new Pilot(this._id++, 1, W * 0.4, H / 2));
    if (players > 1) this.pilots.push(new Pilot(this._id++, 2, W * 0.6, H / 2));
  }

  nextId() { return this._id++; }

  /** @param {SimEvent} e */
  emit(e) { this.events.push(e); }

  /** @param {PlayerInput[]} inputs indexed by player (team-1) */
  step(inputs) {
    this.events = [];
    if (this.winner) return;
    this.frame++;

    // ---- begin step
    for (const p of this.pilots) p.beginStep(this, inputs[p.team - 1] || EMPTY_INPUT);
    for (const s of this.ships) s.beginStep(this);
    for (const b of this.blasts) b.step(this);

    // ---- alarms
    for (const s of this.ships) s.alarms(this);
    for (const s of this.structures) s.alarms(this);

    // ---- step + motion
    for (const p of this.pilots) p.step(this);
    for (const s of this.ships) s.step();
    for (const pr of this.projectiles) pr.step(this);

    // ---- end step
    this.updatePlanetOwnership();
    for (const p of this.pilots) p.endStep(this);
    for (const s of this.ships) s.endStep(this);
    for (const s of this.structures) s.endStep(this);
    this.updateCountdown();

    this.ships = this.ships.filter((s) => !s.dead);
    this.structures = this.structures.filter((s) => !s.dead);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    this.blasts = this.blasts.filter((b) => !b.dead);
  }

  // ---------------- queries ----------------
  nearestPlanetSurface(e) {
    let best = null, bd = Infinity;
    for (const p of this.planets) {
      const d = pdist(e.x, e.y, p.x, p.y) - p.size / 2;
      if (d <= bd) { bd = d; best = p; }
    }
    return best;
  }

  /** Any ship (either team) within radius — pilots may grab enemy ships too. */
  nearestShip(x, y, radius) {
    let best = null, bd = Infinity;
    for (const s of this.ships) {
      const d = pdist(x, y, s.x, s.y);
      if (d < radius + s.radius && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /** @param {string|null} targets 'air' | 'ground' | 'all' */
  enemiesOf(targets) {
    if (targets === 'air') return this.ships;
    if (targets === 'ground') return this.structures;
    return [...this.ships, ...this.structures];
  }

  /** find_enemy: nearest enemy of the given class within radar range */
  findEnemy(me, targets, range) {
    let best = null, bd = Infinity;
    for (const e of this.enemiesOf(targets)) {
      if (e.team === me.team || e.dead || e.hp <= 0) continue;
      const d = pdist(e.x, e.y, me.x, me.y);
      if (d < bd && d < range) { bd = d; best = e; }
    }
    return best;
  }

  nearestEnemyInRadius(me, targets, radius) {
    let best = null, bd = Infinity;
    for (const e of this.enemiesOf(targets)) {
      if (e.team === me.team || e.dead) continue;
      const d = pdist(e.x, e.y, me.x, me.y);
      if (d < radius + e.radius && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // ---------------- actions ----------------
  /** @param {Pilot} pilot @param {import('./data.js').BuildingDef} def */
  buildStructure(pilot, def) {
    const slot = pilot.buildSlot();
    if (!slot) return;
    const s = new Structure(this.nextId(), def, pilot.team, slot.planet, slot.angle, slot.x, slot.y);
    this.structures.push(s);
    pilot.res -= def.cost;
    this.stats[pilot.team].buildingsBuilt++;
    this.emit({ type: 'sound', name: 'build', x: s.x, y: s.y });
  }

  spawnShip(type, team, x, y, creator, sound = false) {
    const s = new Ship(this.nextId(), type, team, x, y, creator);
    this.ships.push(s);
    this.stats[team] && this.stats[team].shipsBuilt++;
    if (sound && s.def.sound) this.emit({ type: 'sound', name: s.def.sound, x, y });
    return s;
  }

  /** shoot_bullet. Ships fire along their nose, turrets along aimDir. */
  shoot(src, dir) {
    const name = src.kind === 'ship' ? src.def.bullet : src.def.bullet;
    const def = BULLETS[name];
    if (!def) return;
    const direction = dir ?? src.angle;
    let speed = def.speed;
    if (src.speed > 0) speed += src.speed;
    this.projectiles.push(new Projectile(this.nextId(), def, src.team, src.x, src.y, direction, speed, src));
    if (src.kind === 'ship' && src.pilotRef) this.emit({ type: 'sound', name: 'shoot', x: src.x, y: src.y, vol: 0.4 });
  }

  addBlast(x, y, team, targets, damage, radius, life) {
    this.blasts.push(new Blast(x, y, team, targets, damage, radius, life));
    this.emit({ type: 'explosion', x, y, size: radius, life });
  }

  /** @param {Pilot} pilot @param {Ship} ship */
  boardShip(pilot, ship) {
    pilot.ship = ship;
    pilot.state = 'on_ship';
    ship.pilotRef = pilot;
    // Boarding an enemy ship captures it (legacy did this on the first shot fired).
    if (ship.team !== pilot.team) {
      ship.team = pilot.team;
      ship.state = 'ready';
      ship.tar = null;
      this.emit({ type: 'message', team: pilot.team, text: 'SHIP CAPTURED', color: 'green' });
    }
    pilot.x = ship.x; pilot.y = ship.y;
    this.emit({ type: 'sound', name: 'grab_ship', x: ship.x, y: ship.y });
  }

  /** @param {Pilot} pilot */
  leaveShip(pilot) {
    const s = pilot.ship;
    if (!s) return;
    s.pilotRef = null;
    s.state = 'ready';
    pilot.ship = null;
    pilot.hspeed = ldx(s.speed, s.direction) * 0.5;
    pilot.vspeed = ldy(s.speed, s.direction) * 0.5;
  }

  killShip(s) {
    if (s.dead) return;
    s.dead = true;
    if (s.pilotRef) { const p = s.pilotRef; this.leaveShip(p); }
    this.stats[s.team] && this.stats[s.team].shipsLost++;
    if (s.explodeOnDeath) {
      this.emit({ type: 'explosion', x: s.x, y: s.y, size: s.def.explosionSize, life: s.def.explosionTime });
      this.emit({ type: 'sound', name: 'explode' + (1 + Math.floor(this.rng.random(3))), x: s.x, y: s.y });
    }
  }

  killStructure(s) {
    if (s.dead) return;
    s.dead = true;
    this.stats[s.team].buildingsLost++;
    this.emit({ type: 'explosion', x: s.x, y: s.y, size: s.def.explosionSize * 2, life: s.def.explosionTime * 2 });
    this.emit({ type: 'sound', name: 'explode' + (1 + Math.floor(this.rng.random(3))), x: s.x, y: s.y });
    this.emit({ type: 'message', team: s.team, text: 'WARNING! BUILDINGS DESTROYED!', color: 'red' });
  }

  updatePlanetOwnership() {
    for (const p of this.planets) {
      let t1 = false, t2 = false;
      for (const s of this.structures) {
        if (s.planet !== p || s.dead) continue;
        if (s.team === 1) t1 = true; else if (s.team === 2) t2 = true;
      }
      const team = t1 && t2 ? 3 : t1 ? 1 : t2 ? 2 : 0;
      if (team !== p.team) {
        const old = p.team;
        p.team = team;
        if (team === 1 || team === 2) this.emit({ type: 'message', team, text: 'PLANET CONQUERED', color: 'green' });
        if (old === 1 || old === 2) if (team !== old) this.emit({ type: 'message', team: old, text: 'PLANET LOST', color: 'red' });
      }
    }
  }

  updateCountdown() {
    const win = GAME.winNumber;
    const leader = this.pilots.find((p) => p.planets >= win);
    if (!this.countdown) {
      if (leader) this.countdown = { team: leader.team, count: GAME.winCountdownSeconds, timer: 60 };
      return;
    }
    const holder = this.pilots.find((p) => p.team === this.countdown?.team);
    if (!holder || holder.planets < win) { this.countdown = null; return; }
    if (--this.countdown.timer <= 0) {
      this.countdown.timer = 60;
      this.countdown.count--;
      if (this.countdown.count <= 0) {
        this.winner = holder.team;
        this.emit({ type: 'win', team: holder.team });
      }
    }
  }
}
