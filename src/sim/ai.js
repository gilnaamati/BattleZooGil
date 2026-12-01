// @ts-check
// Computer players. An AI only produces key presses (the same PlayerInput a human sends), so it plays by
// exactly the same rules. Runs on the server for online games.
//
//   easy   — slow reactions, random building choices, only leaves a planet when it is full
//   medium — balanced economy, expands once it has a foothold, uses the jetpack to escape a planet
//   hard   — fast, keeps the economy healthy, expands aggressively, builds bombers/abominations and
//            defence towers when enemy ships are around
import { Rng, pdir, pdist, compareAngles, angleDiff } from './gm.js';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./pilot.js').Pilot} Pilot */
/** @typedef {import('./pilot.js').PlayerInput} PlayerInput */
/** @typedef {'easy'|'medium'|'hard'} Level */

const NONE = () => ({ up: false, down: false, left: false, right: false, jump: false, shoot: false, sx: 0, sy: 0 });

export class AIPlayer {
  /** @param {number} team @param {Level} level @param {number} seed */
  constructor(team, level, seed) {
    this.team = team;
    this.level = level;
    this.rng = new Rng(seed);
    this.timer = 0;
    /** @type {{kind:'build', planet:any, slot:number, menu:number} | {kind:'expand', from:any, target:any, launched:boolean} | {kind:'wait'}} */
    this.plan = { kind: 'wait' };
    this.tap = /** @type {string|null} */ (null); // key to press for exactly one frame
    this.tapCooldown = 0;
    this.lastPressed = '';
    this.jetHold = false;
    this.buildDelay = 0;
  }

  reaction(world) {
    const g = world.cfg.game;
    return this.level === 'easy' ? g.aiEasyReaction : this.level === 'hard' ? g.aiHardReaction : g.aiMediumReaction;
  }

  /** @param {World} world @returns {PlayerInput} */
  think(world) {
    const me = world.pilots.find((p) => p.team === this.team);
    const out = NONE();
    if (!me || world.winner) return out;

    // one-frame key presses (menu, build, jump): press, then release for at least one frame
    if (this.tapCooldown > 0) this.tapCooldown--;
    const press = (key) => {
      if (this.tap || this.tapCooldown > 0) return false;
      this.tap = key;
      return true;
    };

    if (me.ship) { press('jump'); return this.emitTap(out); } // AIs don't fly ships: hop out

    if (--this.timer <= 0) {
      this.timer = this.reaction(world);
      this.replan(world, me);
    }

    const plan = this.plan;
    if (me.state === 'on_planet' && me.pusher) {
      this.jetHold = false;
      const P = me.pusher;
      if (plan.kind === 'build' && plan.planet === P) {
        const slotAngle = P.angle + plan.slot * P.buildingArc;
        const cur = pdir(P.x, P.y, me.x, me.y);
        const d = angleDiff(cur, slotAngle);
        const tolerance = P.buildingArc * 0.3;
        if (Math.abs(d) > tolerance) {
          // walking "right" moves clockwise (towards smaller angles)
          if (d > 0) out.left = true; else out.right = true;
        } else if (me.selected !== plan.menu) {
          press(this.menuDirection(me, plan.menu));
        } else if (me.res >= world.cfg.buildings[plan.menu - 1].cost && me.canBuild(world)) {
          if (!press('shoot')) return this.emitTap(out);
          this.plan = { kind: 'wait' };
          this.timer = Math.min(this.timer, 4);
          this.buildDelay = this.level === 'easy' ? 120 + Math.floor(this.rng.random(240)) : this.level === 'medium' ? 30 : 0;
        }
      } else if (plan.kind === 'expand' && plan.from === P) {
        // walk to the side of the planet that faces the target, then jump
        const want = pdir(P.x, P.y, plan.target.x, plan.target.y);
        const cur = pdir(P.x, P.y, me.x, me.y);
        const d = angleDiff(cur, want);
        if (Math.abs(d) > 12) { if (d > 0) out.left = true; else out.right = true; }
        else if (press('jump')) plan.launched = true;
      }
    } else if (plan.kind === 'expand' && plan.target) {
      // in the air: steer towards the target, use the jetpack to climb away from the wrong planet
      const T = plan.target;
      const vdir = pdir(0, 0, me.hspeed, me.vspeed);
      const tdir = pdir(me.x, me.y, T.x, T.y);
      const c = compareAngles(vdir, tdir);
      if (c > 3) out.right = true; else if (c < -3) out.left = true;
      // jetpack until the target is the planet pulling us in (then gravity lands us there)
      const nearest = world.nearestPlanetSurface(me);
      const reserve = this.level === 'hard' ? 15 : this.level === 'medium' ? 30 : 70;
      if (nearest && nearest !== T && me.res > reserve && me.state !== 'jumping') {
        if (!this.jetHold) { if (press('jump')) this.jetHold = true; } // a fresh press starts the jetpack
        else out.jump = true; // keep holding
      } else {
        this.jetHold = false;
      }
    }
    return this.emitTap(out);
  }

  emitTap(out) {
    if (this.tap) {
      out[this.tap] = true;
      this.tap = null;
      this.tapCooldown = 2; // released for a couple of frames so the next press is a new press
    }
    return out;
  }

  menuDirection(me, menu) {
    const ord = me.menuOrder, n = ord.length;
    const i = ord.indexOf(me.selected), j = ord.indexOf(menu);
    return ((j - i + n) % n) <= n / 2 ? 'down' : 'up';
  }

  /** free building slot indices on a planet */
  freeSlots(world, P) {
    const g = world.cfg.game;
    const free = [];
    for (let k = 0; k < P.maxBuilding; k++) {
      const a = P.angle + k * P.buildingArc;
      const x = P.x + Math.cos(a * Math.PI / 180) * P.size / 2, y = P.y - Math.sin(a * Math.PI / 180) * P.size / 2;
      let taken = false;
      for (const s of world.structures) if (!s.dead && pdist(x, y, s.x, s.y) <= g.structureRadius + 2) { taken = true; break; }
      if (!taken) free.push(k);
    }
    return free;
  }

  /** what to build next (menu number) */
  chooseBuilding(world, me) {
    const B = world.cfg.buildings;
    const gen = B.find((b) => b.name === 'generator');
    const supply = me.resSupply + 1, usage = -me.resUsage;
    const byName = (n) => B.find((b) => b.name === n);
    const affordUpkeep = (b) => supply - usage + b.supply >= (this.level === 'hard' ? 1 : 0);
    if (me.prodState !== 0 || supply - usage < 2) return gen.menu;
    let options;
    if (this.level === 'easy') options = ['eye_factory', 'dog_factory', 'generator', 'eye_factory'];
    else if (this.level === 'medium') options = ['eye_factory', 'dog_factory', 'dog_factory', 'bird_factory', 'turret', 'generator'];
    else {
      const P = me.pusher;
      const enemyShipsNear = world.ships.some((s) => s.team !== this.team && pdist(s.x, s.y, me.x, me.y) < 1800);
      const towersHere = P ? world.structures.filter((s) => s.planet === P && s.team === this.team && s.def.isGun).length : 0;
      if (enemyShipsNear && towersHere < 2) options = ['turret'];
      else options = ['dog_factory', 'eye_factory', 'bird_factory', 'turret', 'octo_factory', 'dog_factory'];
    }
    const pick = byName(options[Math.floor(this.rng.random(options.length))]);
    if (!pick) return gen.menu;
    return affordUpkeep(pick) ? pick.menu : gen.menu;
  }

  replan(world, me) {
    if (this.buildDelay > 0) { this.buildDelay -= this.reaction(world); return; }
    if (me.state !== 'on_planet' || !me.pusher) return; // keep the current plan while flying
    const P = me.pusher;
    const free = this.freeSlots(world, P);
    // stick to a plan that is still valid (otherwise the AI would change its mind every reaction)
    const plan = this.plan;
    if (plan.kind === 'build' && plan.planet === P && free.includes(plan.slot)) return;
    if (plan.kind === 'expand' && plan.from === P && this.freeSlots(world, plan.target).length) return;
    const mineHere = world.structures.filter((s) => s.planet === P && s.team === this.team).length;
    const expandAfter = this.level === 'easy' ? Infinity : this.level === 'medium' ? 3 : 4;
    const wantsExpand = !free.length || (mineHere >= expandAfter && this.rng.random(1) < (this.level === 'hard' ? 0.5 : 0.35));

    if (wantsExpand) {
      // nearest planet with free slots that isn't fully mine; neutral ones first
      let best = null, bestScore = Infinity;
      for (const T of world.planets) {
        if (T === P) continue;
        if (!this.freeSlots(world, T).length) continue;
        const d = pdist(P.x, P.y, T.x, T.y) - P.size / 2 - T.size / 2;
        const score = d * (T.team === 0 ? 1 : T.team === this.team ? 1.6 : 1.3);
        if (score < bestScore) { bestScore = score; best = T; }
      }
      if (best) { this.plan = { kind: 'expand', from: P, target: best, launched: false }; return; }
    }
    if (free.length) {
      const menu = this.chooseBuilding(world, me);
      const cur = pdir(P.x, P.y, me.x, me.y) - P.angle;
      let bestK = free[0], bestD = Infinity;
      for (const k of free) {
        const d = Math.abs(angleDiff(cur, k * P.buildingArc));
        if (d < bestD) { bestD = d; bestK = k; }
      }
      this.plan = { kind: 'build', planet: P, slot: bestK, menu };
    } else {
      this.plan = { kind: 'wait' };
    }
  }
}
