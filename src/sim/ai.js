// @ts-check
// Computer players. An AI only produces key presses (the same PlayerInput a human sends), so it plays by
// exactly the same rules. Runs on the server for online games.
//
// Difficulty (easy / medium / hard) is how WELL it plays: reaction time, hesitation, mistakes.
// Style is WHAT it wants (see AI_STYLES in data.js): Economy, Aggressive, Technology, Leader, Land-grabber,
// Saboteur. An AI plays one style or blends two; a blend averages the styles' numbers, and the scripted moves
// (leading a raid, saving for abominations, stealing planets late) happen with the blend's share as chance.
// It also has a target personality: it picks on the closest enemy, the weakest one, or whoever is winning.
// It never stands still: with nothing to do it runs back and forth, and a long wait for energy sends it to
// another planet.
import { Rng, pdir, pdist, compareAngles, angleDiff } from './gm.js?v=25bf874';
import { GAME, AI_STYLES, AI_STYLE_LABELS, aiStylesFor, BUILD_TREE, treeParent } from './data.js?v=25bf874';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./pilot.js').Pilot} Pilot */
/** @typedef {import('./planets.js').Planet} Planet */
/** @typedef {import('./pilot.js').PlayerInput} PlayerInput */
/** @typedef {'easy'|'medium'|'hard'} Level */
/** @typedef {'closest'|'weakest'|'leader'} Targeting */
/** @typedef {typeof AI_STYLES.economy} Dials */

const NONE = () => ({ up: false, down: false, left: false, right: false, jump: false, shoot: false, sx: 0, sy: 0 });
const STYLE_NAMES = /** @type {(keyof typeof AI_STYLES)[]} */ (Object.keys(AI_STYLES));
const TARGETINGS = /** @type {Targeting[]} */ (['closest', 'weakest', 'leader']);
const ARMY = ['eye_factory', 'dog_factory', 'turret', 'bird_factory', 'octo_factory'];
const WEIGHT_KEY = { eye_factory: 'eye', dog_factory: 'dog', turret: 'turret', bird_factory: 'bird', octo_factory: 'octo' };

/**
 * Pick a style: one (pure) or a blend of two. `force` = style name or {name: weight}.
 * @param {Rng} rng @param {any} game @param {any} [force]
 * @returns {Record<string, number>} weights summing to 1
 */
export function pickStyle(rng, game, force) {
  if (typeof force === 'string') return { [force]: 1 };
  if (force && typeof force === 'object') return force;
  const a = STYLE_NAMES[Math.floor(rng.random(STYLE_NAMES.length))];
  if (rng.random(1) < game.aiPureStyleChance) return { [a]: 1 };
  let b = a;
  while (b === a) b = STYLE_NAMES[Math.floor(rng.random(STYLE_NAMES.length))];
  const lo = Math.min(0.5, game.aiBlendMin);
  const wa = Math.round((lo + rng.random(1 - 2 * lo)) * 10) / 10;
  return { [a]: wa, [b]: Math.round((1 - wa) * 10) / 10 };
}

/** "Aggressive 70 / Leader 30" */
export function styleLabel(weights) {
  return Object.entries(weights).sort((x, y) => y[1] - x[1])
    .map(([n, w]) => (w >= 1 ? AI_STYLE_LABELS[n] : `${AI_STYLE_LABELS[n]} ${Math.round(w * 100)}`)).join(' / ');
}

/** average the styles' numbers by weight */
function blendDials(styles, weights) {
  const out = /** @type {any} */ ({});
  for (const [name, w] of Object.entries(weights)) {
    const d = styles[name] || AI_STYLES[name];
    if (!d) continue;
    for (const [k, v] of Object.entries(d)) out[k] = (out[k] || 0) + v * w;
  }
  return /** @type {Dials} */ (out);
}

export class AIPlayer {
  /**
   * @param {number} team @param {Level} level @param {number} seed
   * @param {{cfg?: import('./data.js').Config, style?: any, targeting?: Targeting, players?: number, flexibility?: number}} [opts]
   *   players: match size (picks the tuning set when aiTuningSet is 'auto')
   */
  constructor(team, level, seed, opts = {}) {
    this.team = team;
    this.level = level;
    this.rng = new Rng(seed);
    const game = opts.cfg?.game || GAME;
    /** @type {Record<string, number>} */
    this.style = pickStyle(this.rng, game, opts.style);
    /** @type {Targeting} */
    this.targeting = opts.targeting || TARGETINGS[Math.floor(this.rng.random(TARGETINGS.length))];
    this.styleTable = opts.cfg ? aiStylesFor(opts.cfg, opts.players ?? 2) : AI_STYLES;
    this.dials = blendDials(this.styleTable, this.style);
    // flexibility: how far the AI may move away from its own style when the situation calls for it (0 = never)
    this.flexibility = opts.flexibility ?? game.aiFlexibility;
    if (level === 'easy') this.flexibility = 0;
    else if (level === 'medium') this.flexibility *= 0.6;
    /** the blend it was born with; `this.style` is the blend it plays right now */
    this.home = { ...this.style };
    this.response = /** @type {string|null} */ (null); // the style it is leaning towards, and why
    this.responseReason = '';
    this.responseSince = 0;
    this.adaptTimer = 0;
    this.planetHistory = /** @type {[number, number][]} */ ([]);
    this.forceEnemy = 0;
    this.labelChanged = false;
    this.updateLabel();
    this.timer = 0;
    /** @type {any} */
    this.plan = { kind: 'wait' };
    /** 'normal' | raid steps ('pickup', 'fly') | 'hold' (fortify a conquered planet) | 'return' */
    this.mode = 'normal';
    this.modeTimer = 0;
    /** @type {any} */
    this.raidTarget = null;
    this.raidCooldown = 0;
    this.raidFails = 0;
    this.tap = /** @type {string|null} */ (null); // key to press for exactly one frame
    this.tapCooldown = 0;
    this.jetHold = false;
    this.buildDelay = 0;
    this.waitFrames = 0; // how long we have been waiting for energy
    this.idleDir = this.rng.random(1) < 0.5 ? -1 : 1;
    this.idleLeft = 0;
    this.enemy = 0; // target team
    this.enemyTimer = 0;
    this.savingOcto = false;
    this.threatChoice = /** @type {{planet:any, hold:boolean, until:number}|null} */ (null);
    this.shootCooldown = 0;
    /** counters for the balancing runs */
    this.stats = { raids: 0, pickups: 0, ejects: 0, still: 0, frames: 0, changes: 0 };
    this.onPlanet = false;
  }

  reaction(world) {
    const g = world.cfg.game;
    return this.level === 'easy' ? g.aiEasyReaction : this.level === 'hard' ? g.aiHardReaction : g.aiMediumReaction;
  }

  /** a chance roll scaled by the blend (e.g. raid with 30 % Leader → 30 %) */
  roll(p) { return this.rng.random(1) < p; }

  // ------------------------------------------------------------------ world reading
  /** live structure counts per planet and per type for every team, computed once per decision */
  survey(world) {
    const perPlanet = new Map(); // planet -> {total, mine, enemy, myGuns, myEyes, enemyGuns, byTeam}
    const mineByType = {};
    for (const s of world.structures) {
      if (s.dead) continue;
      let e = perPlanet.get(s.planet);
      if (!e) { e = { total: 0, mine: 0, enemy: 0, myGuns: 0, myEyes: 0, enemyGuns: 0, myGens: 0 }; perPlanet.set(s.planet, e); }
      e.total++;
      if (s.team !== this.team && world.allied(s.team, this.team)) { // an ally's
        e.ally = (e.ally || 0) + 1;
        if (s.def.name === 'generator') e.allyGens = (e.allyGens || 0) + 1;
        continue;
      }
      if (s.team === this.team) {
        e.mine++;
        if (s.def.isGun) e.myGuns++;
        if (s.def.name === 'eye_factory') e.myEyes++;
        if (s.def.name === 'generator') e.myGens++;
        mineByType[s.def.name] = (mineByType[s.def.name] || 0) + 1;
      } else {
        e.enemy++;
        if (s.def.isGun) e.enemyGuns++;
      }
    }
    const myShips = {};
    for (const s of world.ships) if (s.team === this.team) myShips[s.def.name] = (myShips[s.def.name] || 0) + 1;
    return { perPlanet, mineByType, myShips };
  }

  info(sv, P) { return sv.perPlanet.get(P) || { total: 0, mine: 0, enemy: 0, myGuns: 0, myEyes: 0, enemyGuns: 0, myGens: 0 }; }

  /** generator spots: free generator spots on P (all free spots when generators go anywhere) */
  freeGenSlots(world, P, free = this.freeSlots(world, P)) {
    return world.cfg.game.genMode === 'spots' ? free.filter((k) => P.isGenSlot(k)) : free;
  }

  /** needGenerator: do my buildings work on P (a generator of mine or an ally's there)? */
  powered(world, sv, P) {
    if (!world.cfg.game.needGenerator) return true;
    const i = this.info(sv, P);
    return i.myGens + (i.allyGens || 0) > 0;
  }

  /** choose the enemy to pick on (re-checked every few seconds) */
  chooseEnemy(world, me) {
    if (this.forceEnemy && world.pilots.some((p) => p.team === this.forceEnemy)) { this.enemy = this.forceEnemy; return; }
    if (--this.enemyTimer > 0 && world.pilots.some((p) => p.team === this.enemy)) return;
    this.enemyTimer = 300 / Math.max(1, this.reaction(world));
    const foes = world.pilots.filter((p) => !world.allied(p.team, this.team));
    if (!foes.length) { this.enemy = 0; return; }
    const distTo = (team) => {
      let d = Infinity;
      for (const pl of world.planets) if (pl.team === team) d = Math.min(d, pdist(pl.x, pl.y, me.x, me.y));
      const p = world.pilots.find((q) => q.team === team);
      return Math.min(d, p ? pdist(p.x, p.y, me.x, me.y) : Infinity);
    };
    let best = foes[0], bs = Infinity;
    for (const f of foes) {
      const d = distTo(f.team);
      const s = this.targeting === 'closest' ? d : this.targeting === 'weakest' ? f.planets * 4000 + d : -f.planets * 4000 + d;
      if (s < bs) { bs = s; best = f; }
    }
    this.enemy = best.team;
  }

  /** distance from a point to the target enemy's nearest planet (or its pilot) */
  enemyDist(world, x, y) {
    let d = Infinity;
    for (const pl of world.planets) if (pl.team === this.enemy) d = Math.min(d, pdist(pl.x, pl.y, x, y));
    if (d === Infinity) { const p = world.pilots.find((q) => q.team === this.enemy); if (p) d = pdist(p.x, p.y, x, y); }
    return d === Infinity ? 0 : d;
  }

  threatened(world, P) {
    const r = world.cfg.game.aiThreatRange + P.size / 2;
    for (const s of world.ships) if (!world.allied(s.team, this.team) && Math.abs(s.x - P.x) < r && Math.abs(s.y - P.y) < r && pdist(s.x, s.y, P.x, P.y) < r) return true;
    return false;
  }

  /** free building slot indices on a planet (exact) */
  freeSlots(world, P) {
    const g = world.cfg.game;
    const free = [];
    const near = world.structures.filter((s) => !s.dead && s.planet === P);
    for (let k = 0; k < P.maxBuilding; k++) {
      const a = P.angle + k * P.buildingArc;
      const x = P.x + Math.cos(a * Math.PI / 180) * P.size / 2, y = P.y - Math.sin(a * Math.PI / 180) * P.size / 2;
      if (!near.some((s) => pdist(x, y, s.x, s.y) <= g.structureRadius + 2)) free.push(k);
    }
    return free;
  }

  // ------------------------------------------------------------------ per-frame control
  /** @param {World} world @returns {PlayerInput} */
  think(world) {
    const me = world.pilots.find((p) => p.team === this.team);
    const out = NONE();
    if (!me || world.winner) return out;
    this.onPlanet = me.state === 'on_planet' && !me.ship;

    if (this.tapCooldown > 0) this.tapCooldown--;
    if (this.shootCooldown > 0) this.shootCooldown--;
    if (this.raidCooldown > 0) this.raidCooldown--;
    const press = (key) => {
      if (this.tap || this.tapCooldown > 0) return false;
      this.tap = key;
      return true;
    };

    if (me.ship) {
      if (this.mode === 'pickup') { this.setMode('fly', 45 * 60); this.stats.pickups++; } // a ship picked us up: lead the raid
      if (this.mode === 'fly') this.flyShip(world, me, out, press);
      else press('jump'); // only Leaders fly ships, on a raid
      return this.emitTap(out);
    }
    if (this.mode === 'pickup') {
      if (this.waitForPickup(world, me, out, press)) return this.emitTap(out);
    }
    if (this.mode === 'fly') this.setMode('hold', 25 * 60); // the ship is gone: fortify where we are

    if (--this.timer <= 0) {
      this.timer = this.reaction(world);
      this.replan(world, me);
    }

    const plan = this.plan;
    if (me.state === 'on_planet' && me.pusher) {
      this.jetHold = false;
      const P = me.pusher;
      if (plan.kind === 'build' && plan.planet === P && world.cfg.game.buildMode === 'tree') {
        this.treeBuild(world, me, P, plan, out, press);
      } else if (plan.kind === 'build' && plan.planet === P && world.cfg.game.buildMode === 'carousel') {
        this.carouselBuild(world, me, P, plan, out, press);
      } else if (plan.kind === 'build' && plan.planet === P) {
        const slotAngle = P.angle + plan.slot * P.buildingArc;
        const d = angleDiff(pdir(P.x, P.y, me.x, me.y), slotAngle);
        const tolerance = P.buildingArc * 0.3;
        const cost = world.costOf(this.team, world.cfg.buildings[plan.menu - 1]);
        const waitSecs = me.res >= cost ? 0 : (cost - me.res) / Math.max(0.1, me.resRate);
        if (waitSecs > 1.5) {
          // energy is far away: don't stand at the slot, run back and forth around it
          this.waitFrames++;
          this.idleRun(world, me, out);
        } else if (Math.abs(d) > tolerance) {
          if (d > 0) out.left = true; else out.right = true; // "right" walks clockwise
        } else if (me.selected !== plan.menu && !(world.cfg.game.genMode === 'spots' && world.cfg.buildings[plan.menu - 1]?.name === 'generator')) {
          // (generator spots: generators aren't in the menu — on a generator spot the build button builds one)
          press(this.menuDirection(me, plan.menu));
        } else if (me.res >= cost && me.canBuild(world)) {
          if (!press('shoot')) return this.emitTap(out);
          this.plan = { kind: 'wait' };
          this.waitFrames = 0;
          this.timer = Math.min(this.timer, 4);
          this.buildDelay = this.level === 'easy' ? 120 + Math.floor(this.rng.random(240)) : this.level === 'medium' ? 30 : 0;
        } else {
          this.idleRun(world, me, out); // a moment from affording it: keep moving
        }
      } else if (plan.kind === 'expand' && plan.from === P && plan.launched) {
        // jumped but fell back onto the same planet: try again, give up after three tries
        plan.launched = false;
        plan.tries = (plan.tries || 0) + 1;
        if (plan.tries >= 3) this.plan = { kind: 'wait' };
        this.idleRun(world, me, out);
      } else if (plan.kind === 'expand' && plan.from === P) {
        // walk to the side of the planet that faces the target, then jump
        const want = pdir(P.x, P.y, plan.target.x, plan.target.y);
        const d = angleDiff(pdir(P.x, P.y, me.x, me.y), want);
        if (Math.abs(d) > 12) { if (d > 0) out.left = true; else out.right = true; }
        else if (press(world.cfg.game.buildMode === 'tree' ? 'up' : 'jump')) plan.launched = true; // tree mode: Up jumps
      } else {
        this.idleRun(world, me, out);
      }
    } else if (plan.kind === 'expand' && plan.target) {
      this.steerInAir(world, me, plan.target, out, press);
    }
    return this.emitTap(out);
  }

  /**
   * Build-tree mode: the plan names the building it wants. A root (generator / eye factory) is built on the free
   * slot with its button; anything else is an upgrade: walk to one of our buildings it grows from on this planet
   * and press its button — or, if there is none, build that parent on the free slot first.
   */
  treeBuild(world, me, P, plan, out, press) {
    const B = world.cfg.buildings, want = B[plan.menu - 1];
    const parentName = treeParent(want.name);
    const parents = parentName ? world.structures.filter((s) => !s.dead && s.planet === P && s.team === this.team && s.def.name === parentName) : [];
    let angle, key, cost, onParent = null;
    if (parentName && parents.length) {
      onParent = parents.reduce((x, y) => (pdist(me.x, me.y, y.x, y.y) < pdist(me.x, me.y, x.x, x.y) ? y : x));
      angle = pdir(P.x, P.y, onParent.x, onParent.y);
      key = BUILD_TREE[parentName].indexOf(want.name) === 0 ? 'shoot' : 'jump';
      cost = want.cost;
    } else {
      const rootName = parentName || want.name;
      angle = P.angle + plan.slot * P.buildingArc;
      key = BUILD_TREE.root.indexOf(rootName) === 0 ? 'shoot' : 'jump';
      cost = world.costOf(this.team, B.find((b) => b.name === rootName) || want);
    }
    const d = angleDiff(pdir(P.x, P.y, me.x, me.y), angle);
    const waitSecs = me.res >= cost ? 0 : (cost - me.res) / Math.max(0.1, me.resRate);
    const o = me.treeOpt;
    const there = o && (onParent ? o.target === onParent : !o.target);
    if (waitSecs > 1.5) { this.waitFrames++; this.idleRun(world, me, out); }
    else if (Math.abs(d) > P.buildingArc * 0.3 || !there) { if (d > 0) out.left = true; else out.right = true; }
    else if (me.res >= cost) {
      if (!press(key)) return;
      this.plan = { kind: 'wait' };
      this.waitFrames = 0;
      this.timer = Math.min(this.timer, 4);
      this.buildDelay = this.level === 'easy' ? 120 + Math.floor(this.rng.random(240)) : this.level === 'medium' ? 30 : 0;
    } else this.idleRun(world, me, out);
  }

  /**
   * One-button build: walk to the slot, press build until the spot shows the building we want (it cycles, skipping
   * what we can't afford), then step off — that pays for it and finishes it.
   */
  carouselBuild(world, me, P, plan, out, press) {
    const want = world.cfg.buildings[plan.menu - 1];
    const cost = world.costOf(this.team, want);
    const c = me.carousel, pend = me.pend;
    if (pend && pend.planet === P && pend.k === plan.slot && pend.def === want) {
      // done choosing: step off the spot (to the side we came from) and the building is paid and finished
      if (plan.dir == null) plan.dir = this.rng.random(1) < 0.5 ? 1 : -1;
      if (plan.dir > 0) out.right = true; else out.left = true;
      plan.leaving = true;
      return;
    }
    if (plan.leaving) { // it's built (or someone took the spot): next decision
      this.plan = { kind: 'wait' };
      this.waitFrames = 0;
      this.timer = Math.min(this.timer, 4);
      this.buildDelay = this.level === 'easy' ? 120 + Math.floor(this.rng.random(240)) : this.level === 'medium' ? 30 : 0;
      return;
    }
    const slotAngle = P.angle + plan.slot * P.buildingArc;
    const d = angleDiff(pdir(P.x, P.y, me.x, me.y), slotAngle);
    const waitSecs = me.res >= cost ? 0 : (cost - me.res) / Math.max(0.1, me.resRate);
    if (waitSecs > 1.5 && !pend) { this.waitFrames++; this.idleRun(world, me, out); return; }
    if (!c || c.k !== plan.slot || c.target) {
      if (Math.abs(d) < 1 && c && c.target) { this.plan = { kind: 'wait' }; return; } // the spot was taken
      if (d > 0) out.left = true; else out.right = true;
      return;
    }
    if (me.res < cost) { this.idleRun(world, me, out); return; }
    plan.presses = (plan.presses || 0) + (press('shoot') ? 1 : 0);
    if (plan.presses > 8) this.plan = { kind: 'wait' }; // the cycle never reached it
  }

  /** nothing to do on a planet: run back and forth (never stand still) */
  idleRun(world, me, out) {
    const g = world.cfg.game;
    if (this.idleLeft <= 0) {
      this.idleDir = -this.idleDir;
      this.idleLeft = g.aiIdleRunMin + this.rng.random(Math.max(0, g.aiIdleRunMax - g.aiIdleRunMin));
    }
    this.idleLeft -= g.playerMoveSpeed;
    if (this.idleDir > 0) out.right = true; else out.left = true;
  }

  /** in the air: steer towards the target, jetpack away from the wrong planet */
  steerInAir(world, me, T, out, press) {
    const vdir = pdir(0, 0, me.hspeed, me.vspeed);
    const c = compareAngles(vdir, pdir(me.x, me.y, T.x, T.y));
    if (c > 3) out.right = true; else if (c < -3) out.left = true;
    const nearest = world.nearestPlanetSurface(me);
    const lvl = this.level === 'hard' ? 0.6 : this.level === 'medium' ? 1 : 2;
    const reserve = this.dials.jetReserve * lvl;
    if (nearest && nearest !== T && me.res > reserve && me.state !== 'jumping') {
      if (!this.jetHold) { if (press('jump')) this.jetHold = true; } // a fresh press starts the jetpack
      else out.jump = true;
    } else {
      this.jetHold = false;
    }
  }

  emitTap(out) {
    // standing still on a planet (for the balancing runs; should be close to 0)
    if (this.onPlanet) { this.stats.frames++; if (!this.tap && !out.left && !out.right) this.stats.still++; }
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

  setMode(mode, frames = 0) { this.mode = mode; this.modeTimer = frames; }

  // ------------------------------------------------------------------ Leader raids
  /** floating after the jump: hold Up so a ship of ours comes and picks us up */
  waitForPickup(world, me, out, press) {
    if (this.plan.kind === 'launch' && me.state === 'on_planet') {
      if (press('jump')) this.plan = { kind: 'wait' }; // jump off the planet, then call a ship
      return true;
    }
    if (--this.modeTimer <= 0 || me.state === 'on_planet' && this.modeTimer < 200) {
      // nobody came: try again later, or give up raiding for a while
      this.raidFails++;
      this.raidCooldown = this.raidFails >= 3 ? 60 * 60 : 15 * 60;
      this.setMode('normal');
      return false;
    }
    if (me.state === 'in_space') {
      out.up = true;
      // the nearest own ship: steer towards it a little
      let best = null, bd = Infinity;
      for (const s of world.ships) {
        if (s.team !== this.team || s.pilotRef) continue;
        const d = pdist(s.x, s.y, me.x, me.y);
        if (d < bd) { bd = d; best = s; }
      }
      if (best) {
        const c = compareAngles(pdir(0, 0, me.hspeed, me.vspeed), pdir(me.x, me.y, best.x, best.y));
        if (c > 3) out.right = true; else if (c < -3) out.left = true;
      }
    }
    return true;
  }

  /** in a ship: lead the army to the raid target, eject over it */
  flyShip(world, me, out, press) {
    const ship = me.ship;
    let T = this.raidTarget;
    if (!T || T.team !== this.enemy && T.team !== -1) T = this.raidTarget = this.pickRaidTarget(world, me);
    if (!T || --this.modeTimer <= 0) { press('jump'); this.setMode('hold', 20 * 60); return; }
    const want = pdir(ship.x, ship.y, T.x, T.y);
    const diff = compareAngles(ship.angle, want);
    if (diff > 4) out.left = true; else if (diff < -4) out.right = true;
    // keep a pace the escort can follow (birds are slower than dogs)
    if (Math.abs(diff) < 40 && ship.speed < 3.6) out.up = true;
    // fire at enemies ahead
    if (this.shootCooldown <= 0) {
      const e = world.findEnemy(ship, ship.def.targets, ship.def.stopDistance * 2);
      if (e && Math.abs(compareAngles(ship.angle, pdir(ship.x, ship.y, e.x, e.y))) < 15) { press('shoot'); this.shootCooldown = 8; }
    }
    if (pdist(ship.x, ship.y, T.x, T.y) - T.size / 2 < 220) {
      press('jump'); // eject: we fall onto the target planet and fortify it
      this.stats.ejects++;
      this.setMode('hold', 25 * 60);
    }
  }

  /** the target enemy's planet nearest to us, preferring weakly defended ones */
  pickRaidTarget(world, me) {
    const sv = this.survey(world);
    let best = null, bs = Infinity;
    for (const T of world.planets) {
      if (T.team !== this.enemy && T.team !== -1) continue;
      const i = this.info(sv, T);
      if (!i.enemy) continue;
      const s = pdist(T.x, T.y, me.x, me.y) + i.enemyGuns * 900 + i.enemy * 60;
      if (s < bs) { bs = s; best = T; }
    }
    return best;
  }

  // ------------------------------------------------------------------ flexibility
  updateLabel() {
    const target = this.targeting === 'leader' ? 'leader' : this.targeting;
    let l = `${styleLabel(this.home)} · picks on the ${target}`;
    if (this.response && (this.style[this.response] || 0) > (this.home[this.response] || 0) + 0.04) l += ` → leaning ${AI_STYLE_LABELS[this.response]} ${Math.round((this.style[this.response] || 0) * 100)} % (${this.responseReason})`;
    if (l !== this.label) { this.label = l; this.labelChanged = true; }
  }

  /** what the situation calls for right now: [style, reason] or null */
  assess(world, me) {
    const g = world.cfg.game;
    const now = world.frame;
    this.planetHistory.push([now, me.planets]);
    while (this.planetHistory.length && this.planetHistory[0][0] < now - 40 * 60) this.planetHistory.shift();
    const lost = Math.max(0, ...this.planetHistory.map((h) => h[1])) - me.planets;
    const foes = world.pilots.filter((p) => !world.allied(p.team, this.team));
    if (!foes.length) return null;
    const sp = (p) => world.sidePlanets(world.sideOf(p.team)); // planets of a whole side (team battles)
    const best = foes.reduce((a, b) => (sp(b) > sp(a) ? b : a));
    // 1. someone is close to winning by planet share: everybody gangs up on them
    if (world.winByShare && sp(best) >= world.winNumber * 0.8 && sp(best) > sp(me)) return ['aggressive', 'stop the leader', best.team];
    // 2. losing planets, or several of ours under attack: dig in
    const mine = world.planets.filter((p) => p.team === this.team);
    // a planet counts as attacked when 3+ enemy fighters / bombers are close (one passing ship isn't an attack)
    const r0 = g.aiThreatRange;
    const attacked = mine.filter((p) => {
      let n = 0;
      for (const s of world.ships) {
        if (world.allied(s.team, this.team) || s.def.name === 'eye_ship') continue;
        if (Math.abs(s.x - p.x) < r0 && Math.abs(s.y - p.y) < r0 && ++n >= 3) return true;
      }
      return false;
    }).length;
    if (lost >= 2 || (mine.length >= 2 && attacked >= Math.max(2, mine.length / 2))) return ['technology', 'under attack'];
    // 3. a big enemy fleet near our planets: anti-air
    let fleet = 0;
    const r = g.aiThreatRange;
    for (const s of world.ships) {
      if (world.allied(s.team, this.team) || s.def.name === 'eye_ship') continue;
      if (mine.some((p) => Math.abs(s.x - p.x) < r && Math.abs(s.y - p.y) < r)) fleet++;
    }
    if (fleet >= 8) return ['technology', 'enemy fleet nearby'];
    // 4. behind on planets with the clock running out: grab what we can
    if (g.winByTime && world.timeLeft >= 0 && world.timeLeft < world.timeLimitFrames * 0.35 && best.planets > me.planets) return ['landgrab', 'behind on time'];
    // 5. an enemy richer than us that hardly defends: bomb its economy
    const myGens = world.owned(this.team).generator || 0;
    for (const f of foes) {
      const o = world.owned(f.team);
      const defence = (o.turret || 0) + (o.eye_factory || 0);
      if ((o.generator || 0) >= Math.max(10, myGens * 1.3) && defence <= f.planets) return ['saboteur', 'rich, open enemy', f.team];
    }
    // 6. comfortably ahead: grow and protect the lead
    const second = foes.reduce((a, b) => Math.max(a, b.planets), 0);
    if (me.planets >= 4 && me.planets >= second * 1.5) return ['economy', 'ahead'];
    return null;
  }

  /** every few seconds: lean towards the style the situation calls for (at most `flexibility` / 2 of the blend) */
  adapt(world, me) {
    if (this.flexibility <= 0) return;
    const g = world.cfg.game;
    if (--this.adaptTimer > 0) return;
    const period = g.aiAdaptSeconds * 60 * (this.level === 'medium' ? 2 : 1);
    this.adaptTimer = period / Math.max(1, this.reaction(world));
    let a = this.assess(world, me);
    if (a && (this.home[a[0]] || 0) >= 0.5) a = null; // already mostly that style: nothing to change
    const want = a ? a[0] : null;
    // stick with a response for a while, so it doesn't flip-flop
    if (want !== this.response && world.frame - this.responseSince >= g.aiAdaptCommitSeconds * 60) {
      this.response = want;
      this.responseReason = a ? a[1] : '';
      this.responseSince = world.frame;
      this.forceEnemy = a && a[2] ? a[2] : 0;
      if (want) this.stats.changes++;
    }
    // move the blend gradually: home style × (1 − s) + response × s, s = flexibility / 2
    const s = this.response ? this.flexibility / 2 : 0;
    const target = {};
    for (const [n, w] of Object.entries(this.home)) target[n] = w * (1 - s);
    if (this.response) target[this.response] = (target[this.response] || 0) + s;
    const step = g.aiAdaptRate * (period / 3600); // share per minute → per check
    const next = {};
    for (const n of new Set([...Object.keys(target), ...Object.keys(this.style)])) {
      const cur = this.style[n] || 0, t = target[n] || 0;
      const v = cur + Math.max(-step, Math.min(step, t - cur));
      if (v > 0.005) next[n] = v;
    }
    const sum = Object.values(next).reduce((x, y) => x + y, 0) || 1;
    for (const n of Object.keys(next)) next[n] /= sum;
    this.style = next;
    this.dials = blendDials(this.styleTable, this.style);
    if (!this.response && Object.entries(this.home).every(([n, w]) => Math.abs((this.style[n] || 0) - w) < 0.01)) this.style = { ...this.home };
    this.updateLabel();
  }

  // ------------------------------------------------------------------ decisions
  replan(world, me) {
    this.adapt(world, me);
    this.chooseEnemy(world, me);
    if (this.buildDelay > 0) { this.buildDelay -= this.reaction(world); return; }
    if (me.state !== 'on_planet' || !me.pusher) return; // keep the current plan while flying
    const D = this.dials;
    const P = me.pusher;
    const sv = this.survey(world);
    const here = this.info(sv, P);
    const free = this.freeSlots(world, P);
    const plan = this.plan;

    // waited too long for energy: go somewhere useful meanwhile (never stand around)
    if (this.waitFrames > world.cfg.game.aiWaitJumpSeconds * 60) {
      this.waitFrames = 0;
      const T = this.expansionTarget(world, me, P, sv, false);
      if (T) { this.plan = { kind: 'expand', from: P, target: T, launched: false }; return; }
    }
    // stick to a plan that is still valid (otherwise the AI would change its mind every reaction)
    if (plan.kind === 'build' && plan.planet === P && free.includes(plan.slot)) return;
    if (plan.kind === 'expand' && plan.from === P) return;

    // ---- modes (Leader raids, fortify, return home)
    if (this.mode === 'hold') {
      // fortify a conquered/raided planet with eyes, then go home
      if (--this.modeTimer <= 0 || here.myEyes >= Math.max(3, Math.round(D.frontierEyes)) || !free.length) {
        this.setMode('return');
      } else if (free.length) {
        const eye = world.cfg.buildings.find((b) => b.name === 'eye_factory');
        if (eye && this.planBuild(world, me, P, free, eye.menu)) return;
      }
    }
    if (this.mode === 'return') {
      this.setMode('normal');
      const home = this.homePlanet(world, sv, P);
      if (home && home !== P) { this.plan = { kind: 'expand', from: P, target: home, launched: false }; return; }
    }
    if (this.mode === 'normal' && this.raidCooldown <= 0 && D.raid > 0 && me.res > 20) {
      const army = world.ships.filter((s) => s.team === this.team && (s.def.name === 'dog_ship' || s.def.name === 'bird_ship')
        && pdist(s.x, s.y, me.x, me.y) < 2200).length;
      if (army >= D.raidSize) {
        this.raidCooldown = 10 * 60;
        if (this.roll(D.raid)) {
          this.raidTarget = this.pickRaidTarget(world, me);
          if (this.raidTarget) {
            this.setMode('pickup', 6 * 60);
            this.stats.raids++;
            this.plan = { kind: 'launch' };
            return;
          }
        }
      }
    }

    // ---- under attack: defend or leave
    if (here.mine >= 2 && this.threatened(world, P) && here.myGuns + here.myEyes < D.defMin) {
      if (!this.threatChoice || this.threatChoice.planet !== P || world.frame > this.threatChoice.until) {
        this.threatChoice = { planet: P, hold: this.roll(D.hold), until: world.frame + 20 * 60 };
      }
      if (this.threatChoice.hold && free.length) {
        const menu = this.defenceBuilding(world, me);
        if (menu && this.planBuild(world, me, P, free, menu)) return;
      } else if (!this.threatChoice.hold) {
        const T = this.expansionTarget(world, me, P, sv, false, true);
        if (T) { this.plan = { kind: 'expand', from: P, target: T, launched: false }; return; }
      }
    }

    // ---- generator spots: a planet only works for us with our generator on it
    const genFree = this.freeGenSlots(world, P, free);
    const spots = world.cfg.game.genMode === 'spots';
    if (!this.powered(world, sv, P)) {
      if (genFree.length && this.planBuild(world, me, P, free, this.menuOf(world, 'generator'))) return;
      const T = this.expansionTarget(world, me, P, sv, false); // no generator spot left for us here: go elsewhere
      if (T) { this.plan = { kind: 'expand', from: P, target: T, launched: false }; return; }
    }

    // ---- expand?
    const myPlanets = me.planets;
    const filled = P.maxBuilding ? (P.maxBuilding - free.length) / P.maxBuilding : 1;
    const gensFirst = here.myGens < Math.round(D.gensPerPlanet) && genFree.length > 0;
    // expand chance is per half second, whatever the reaction time
    const pExpand = 1 - Math.pow(1 - Math.min(0.99, D.expand), this.reaction(world) / 30);
    // while the economy is below target, stay and build (moving costs time) — unless this style spreads out
    const ecoFirst = me.resRate < D.ecoSpare && !this.roll(D.spread);
    const wantsExpand = !free.length || (!gensFirst && !ecoFirst && here.mine > 0 && filled >= D.fill && this.roll(pExpand * (this.level === 'easy' ? 0.4 : 1)));
    if (wantsExpand) {
      const capped = myPlanets >= D.maxPlanets;
      const T = this.expansionTarget(world, me, P, sv, capped);
      if (T) { this.plan = { kind: 'expand', from: P, target: T, launched: false }; return; }
    }
    if (free.length) {
      let menu = gensFirst ? this.menuOf(world, 'generator') : this.chooseBuilding(world, me, P, sv);
      if (spots && menu === this.menuOf(world, 'generator') && !genFree.length) {
        // we want more power but this planet's generator spots are full: find one elsewhere, or build an eye meanwhile
        const T = this.expansionTarget(world, me, P, sv, false, false, false, true);
        if (T && this.roll(0.6)) { this.plan = { kind: 'expand', from: P, target: T, launched: false }; return; }
        menu = this.menuOf(world, 'eye_factory');
      }
      // attack factories belong where their ships reach the enemy: go forward first (Aggressive, Saboteur)
      const def = world.cfg.buildings[menu - 1];
      if (def && def.buildUnit && def.name !== 'eye_factory' && D.forwardArmy > 0) {
        const reach = (world.cfg.ships[def.buildUnit]?.radarRange || 3000) * 0.8;
        if (this.enemyDist(world, P.x, P.y) > reach && this.roll(D.forwardArmy)) {
          const T = this.expansionTarget(world, me, P, sv, false, false, true);
          if (T && this.enemyDist(world, T.x, T.y) < this.enemyDist(world, P.x, P.y) - 300) {
            this.plan = { kind: 'expand', from: P, target: T, launched: false };
            return;
          }
        }
      }
      if (menu && this.planBuild(world, me, P, free, menu)) return;
    }
    this.plan = { kind: 'wait' };
  }

  menuOf(world, name) { return world.cfg.buildings.find((b) => b.name === name)?.menu || 0; }

  /** plan to build `menu` on the nearest free slot that may take it; false if there is none */
  planBuild(world, me, P, free, menu) {
    const def = world.cfg.buildings[menu - 1];
    const ok = def ? free.filter((k) => world.slotAllows(P, k, def)) : free;
    if (!ok.length) return false;
    const cur = pdir(P.x, P.y, me.x, me.y) - P.angle;
    let bestK = ok[0], bestD = Infinity;
    for (const k of ok) {
      const d = Math.abs(angleDiff(cur, k * P.buildingArc));
      if (d < bestD) { bestD = d; bestK = k; }
    }
    this.plan = { kind: 'build', planet: P, slot: bestK, menu };
    return true;
  }

  /** the planet with most of our buildings, as far from the enemy as possible */
  homePlanet(world, sv, P) {
    let best = null, bs = -Infinity;
    for (const T of world.planets) {
      const i = this.info(sv, T);
      if (!i.mine) continue;
      const s = i.mine * 200 + this.enemyDist(world, T.x, T.y) * 0.3 + (i.total < T.maxBuilding ? 300 : 0);
      if (s > bs) { bs = s; best = T; }
    }
    return best;
  }

  /**
   * Where to go next. capped: only own planets with room, or one frontier planet (Technology / Leader).
   * safe: running away from an attack (prefer planets far from the enemy).
   */
  expansionTarget(world, me, P, sv, capped, safe = false, forward = false, wantGen = false) {
    const D = this.dials;
    const g = world.cfg.game;
    const late = g.winByTime && world.timeLeft >= 0 && world.timeLeft < world.timeLimitFrames * 0.3;
    const stealing = D.steal > 0 && (late || !world.planets.some((T) => T.team === 0 && this.info(sv, T).total < T.maxBuilding));
    const eHere = this.enemyDist(world, P.x, P.y);
    // push towards the enemy while the economy is healthy, consolidate in safer places while it is not
    const frontier = forward ? 1.5 : me.resRate >= D.ecoSpare ? D.frontier : D.frontier * 0.2;
    let best = null, bs = Infinity;
    for (const T of world.planets) {
      if (T === P) continue;
      const i = this.info(sv, T);
      if (i.total >= T.maxBuilding) continue; // full
      const d = pdist(P.x, P.y, T.x, T.y) - P.size / 2 - T.size / 2;
      if (d > 3500) continue;
      if (T.team > 0 && T.team !== this.team && world.allied(T.team, this.team)) continue; // an ally's planet: theirs to fill
      if (g.genMode === 'spots' && (wantGen || (g.needGenerator && !this.powered(world, sv, T))) && !this.freeGenSlots(world, T).length) continue; // no generator spot for us there
      let s = d;
      if (T.team === 0) s /= D.neutral;
      else if (T.team === this.team) s *= capped ? 0.5 : 1.4;
      else if (stealing && i.enemy <= 3 && !i.enemyGuns) s *= 0.6; // weakly held: take it
      else s *= 1.3;
      if (capped && !i.mine && !(T.team === 0 && this.enemyDist(world, T.x, T.y) < eHere && this.roll(0.5))) continue;
      const gain = eHere - this.enemyDist(world, T.x, T.y); // > 0: closer to the enemy
      s -= (safe ? -1 : 1) * Math.max(-1500, Math.min(1500, gain)) * (safe ? 0.8 : frontier * 0.8);
      s += i.enemyGuns * 700;
      s /= 0.6 + T.maxBuilding / 25; // bigger planets are worth more (a giant ~2× as attractive as a normal one)
      if (s < bs) { bs = s; best = T; }
    }
    return best;
  }

  defenceBuilding(world, me) {
    const D = this.dials;
    const turret = world.cfg.buildings.find((b) => b.name === 'turret');
    const eye = world.cfg.buildings.find((b) => b.name === 'eye_factory');
    const spare = me.resRate;
    const useTurret = turret && this.rng.random(D.defEye + D.defTurret) >= D.defEye;
    if (useTurret && me.res + spare * 3 >= world.costOf(this.team, turret)) return turret.menu;
    if (eye && spare + eye.supply >= 0) return eye.menu;
    return turret ? turret.menu : 0;
  }

  /** what to build next on planet P (menu number) */
  chooseBuilding(world, me, P, sv) {
    const D = this.dials;
    const B = world.cfg.buildings;
    const byName = (n) => B.find((b) => b.name === n);
    const gen = byName('generator');
    const spare = me.resRate; // energy/s after upkeep
    const count = (n) => sv.mineByType[n] || 0;
    if (!gen) return B[0].menu;
    if (me.prodState !== 0 || spare < 2) return gen.menu;
    // easy AIs sometimes just pick something
    if (this.level === 'easy' && this.roll(0.25)) {
      const b = B[Math.floor(this.rng.random(B.length))];
      return spare + b.supply >= 0 ? b.menu : gen.menu;
    }
    const affordUpkeep = (b) => spare + b.supply >= (this.level === 'hard' ? 1 : 0.5);
    // frontier planet (closer to the enemy than our home): eyes first (Technology / Leader)
    const here = this.info(sv, P);
    const home = this.homePlanet(world, sv, P);
    const frontier = home && home !== P && this.enemyDist(world, P.x, P.y) < this.enemyDist(world, home.x, home.y) - 300;
    const eye = byName('eye_factory');
    if (frontier && eye && here.myEyes < Math.round(D.frontierEyes) && affordUpkeep(eye)) return eye.menu;
    // Aggressive: get the first dog factory out early
    const dog = byName('dog_factory');
    if (dog && !count('dog_factory') && spare >= 10 && this.roll(D.firstDog)) return dog.menu;
    // economy first
    if (spare < D.ecoSpare || me.planets < D.armyPlanets || this.roll(D.genAbove)) return gen.menu;
    // army mix, with unlocks
    const options = [];
    for (const name of ARMY) {
      const b = byName(name);
      if (!b) continue;
      let w = D[WEIGHT_KEY[name]];
      if (name === 'bird_factory' && (spare < D.birdSpare || count('dog_factory') < Math.round(D.birdDogs))) w = 0;
      if (name === 'octo_factory' && (spare < D.octoSpare || me.planets < D.octoPlanets)) w = 0;
      if (w > 0 && affordUpkeep(b)) options.push([b, w]);
    }
    // Technology: save up for an abomination instead of spending on smaller things
    const octo = byName('octo_factory');
    if (octo && options.some(([b]) => b === octo)) {
      if (!this.savingOcto && this.roll(D.saveOcto)) this.savingOcto = true;
      if (this.savingOcto) { this.savingOcto = false; return octo.menu; }
    }
    if (!options.length) return gen.menu;
    let total = 0;
    for (const [, w] of options) total += w;
    let r = this.rng.random(total);
    for (const [b, w] of options) { if ((r -= w) <= 0) return b.menu; }
    return options[options.length - 1][0].menu;
  }
}
