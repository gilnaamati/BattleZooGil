// @ts-check
// The simulation. No DOM, no rendering: step(inputs) advances one 60 Hz frame.
// Event order mirrors GameMaker: begin step -> alarms -> step -> motion -> end step.
import { makeConfig } from './data.js?v=25bf874';
import { Rng, pdist, ldx, ldy } from './gm.js?v=25bf874';
import { createMap, expandMap, roundedRectSdf, assignGenSpots } from './planets.js?v=25bf874';
import { growNebulae, placeNebulaCircles } from './nebula.js?v=25bf874';
import { Pilot, EMPTY_INPUT } from './pilot.js?v=25bf874';
import { Ship } from './ship.js?v=25bf874';
import { Structure } from './structure.js?v=25bf874';
import { Projectile, Blast } from './weapons.js?v=25bf874';

/** @typedef {import('./pilot.js').PlayerInput} PlayerInput */
/** @typedef {{type:string, [k:string]:any}} SimEvent */

export class World {
  /**
   * @param {{seed?:number, players?:number, menuOrder?:number[], cfg?:import('./data.js').Config,
   *   mapStyle?:'classic'|'circular'|'rectangle'|'random', sides?:Record<number, number>, sharedEconomy?:boolean}} [opts]
   */
  constructor(opts = {}) {
    /** all parameters for this game (see data.js makeConfig) */
    this.cfg = opts.cfg || makeConfig();
    const g = this.cfg.game;
    this.menuOrder = opts.menuOrder;
    this.seed = opts.seed ?? (Date.now() >>> 0);
    this.rng = new Rng(this.seed);
    this._id = 1;
    this.frame = 0;
    /** @type {Record<number, Record<string, number>>|null} */
    this.ownedCache = null;
    this.ownedFrame = -1;
    /** @type {SimEvent[]} events produced during the last step (sounds, explosions, messages) */
    this.events = [];
    const players = Math.max(1, Math.min(g.maxPlayers, opts.players ?? 2));
    this.players = players;
    /**
     * Team battles: sides[team] = the side (alliance) a player is on; allies never fight, hold planets together and
     * win together. Without sides every player is their own side (free-for-all).
     * @type {Record<number, number>}
     */
    this.sides = { ...(opts.sides || {}) };
    /** allies share one energy pool and one production state (one army, several leaders) */
    this.sharedEconomy = !!opts.sharedEconomy && Object.keys(this.sides).length > 0;
    /** @type {Record<number, {res:number, resMax:number, leader:number, n:number}>} shared energy per side */
    this.pools = {};
    const map = createMap(this.rng, () => this._id++, players, this.cfg, /** @type {any} */ (opts.mapStyle || g.couchMapStyle));
    this.map = map;
    this.planets = map.planets;
    // generator spots: a separate random stream, so the rest of the map (and every other test seed) stays the same
    this.genRng = new Rng((this.seed ^ 0x5bd1e995) >>> 0);
    /** generator spots per starting territory (genMode 'spots'), kept for players joining later */
    this.genTarget = g.genMode === 'spots' ? assignGenSpots(this.planets, this.genRng, g) : 0;
    this.mapVersion = 1; // bumps whenever planets are added (players joining mid-game)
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
    this.winnerSide = 0;
    /** @type {number[]} */
    this.winners = [];
    /** @type {'share'|'time'|''} how the match was won */
    this.winReason = '';
    /** @type {Record<number, {shipsBuilt:number, shipsLost:number, buildingsBuilt:number, buildingsLost:number}>} */
    this.stats = {};
    for (let t = 1; t <= players; t++) this.addPilot(t, map.spawns[t - 1]);
    /** @type {import('./nebula.js').NebulaCircle[]} nebula strips (chains of circles) */
    this.nebulae = [];
    /** @type {import('./nebula.js').NebulaBox[]} */
    this.nebulaBoxes = [];
    this.placeNebulae();
    this.placeNeutralTurrets();
    this.startOrbits(this.planets);
  }

  /** neutral defence towers on some planets far from every start; a planet with one can't be owned until it falls */
  placeNeutralTurrets() {
    const g = this.cfg.game;
    const def = this.cfg.buildings.find((b) => b.name === 'turret');
    if (!def) return;
    // shared planets only (not in anyone's starting territory on round maps), and not close to any start
    const far = this.planets.filter((p) => !p.territory && this.pilots.every((q) => pdist(p.x, p.y, q.x, q.y) - p.size / 2 > g.neutralTurretSafeDistance));
    const count = (lo, hi) => lo + Math.floor(this.rng.random(Math.max(0, hi - lo) + 1));
    for (const p of this.planets) {
      // giants are always guarded; other shared planets far from the starts sometimes
      if (!p.giant && (!far.includes(p) || this.rng.random(1) >= g.neutralTurretShare)) continue;
      const n = Math.min(p.maxBuilding, p.giant ? count(g.giantTurretsMin, g.giantTurretsMax) : count(g.neutralTurretsMin, g.neutralTurretsMax));
      const first = Math.floor(this.rng.random(p.maxBuilding));
      for (let k = 0; k < n; k++) {
        const slot = (first + Math.round((k * p.maxBuilding) / n)) % p.maxBuilding; // spread around the planet
        const a = p.angle + slot * p.buildingArc;
        const x = p.x + Math.cos(a * Math.PI / 180) * p.size / 2, y = p.y - Math.sin(a * Math.PI / 180) * p.size / 2;
        this.structures.push(new Structure(this.nextId(), def, 0, p, a, x, y, g));
      }
    }
  }

  /** nebula strips winding through the galaxy (see nebula.js) */
  placeNebulae() {
    const g = this.cfg.game;
    const n = Math.max(0, Math.round(g.nebulaeBase + g.nebulaePerPlayer * this.players));
    const cx = this.W / 2, cy = this.H / 2;
    let outer = 0;
    for (const p of this.planets) outer = Math.max(outer, pdist(p.x, p.y, cx, cy) + p.size / 2);
    this.nebulae = growNebulae(this.rng, g, this.planets, this.pilots, cx, cy, outer, n);
    this.updateNebulae();
  }

  /** move the nebula circles to where the turning galaxy has carried them by now */
  updateNebulae() {
    if (!this.nebulae.length) { this.nebulaBoxes = []; return; }
    this.nebulaBoxes = placeNebulaCircles(this.nebulae, this.frame, this.W / 2, this.H / 2, this.cfg.game, this.galaxy);
  }

  /** is (x, y) inside a nebula? */
  inNebula(x, y) {
    for (const b of this.nebulaBoxes) {
      if (x < b.minX || x > b.maxX || y < b.minY || y > b.maxY) continue;
      for (const c of this.nebulae) {
        if (c.id !== b.id) continue;
        const dx = x - c.x, dy = y - c.y;
        if (dx * dx + dy * dy < c.r * c.r) return true;
      }
    }
    return false;
  }

  /** can `a` see ship `b`? Not if either is inside a nebula, or a nebula lies between them */
  canSee(a, b) {
    if (!this.nebulae.length || !this.cfg.game.nebulaHides) return true;
    if (this.inNebula(a.x, a.y) || this.inNebula(b.x, b.y)) return false;
    const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x), minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
    const vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy || 1;
    for (const box of this.nebulaBoxes) {
      if (box.maxX < minX || box.minX > maxX || box.maxY < minY || box.minY > maxY) continue;
      for (const c of this.nebulae) {
        if (c.id !== box.id) continue;
        let t = ((c.x - a.x) * vx + (c.y - a.y) * vy) / len2;
        t = Math.max(0, Math.min(1, t));
        const px = a.x + vx * t - c.x, py = a.y + vy * t - c.y;
        if (px * px + py * py < c.r * c.r) return false;
      }
    }
    return true;
  }

  /** planets start circling the map centre (planetOrbitSpeed of the circular-orbit speed), all the same way round */
  startOrbits(planets) {
    const g = this.cfg.game;
    if (!g.planetOrbitSpeed || !g.planetCenterPull || !this.galaxy) return;
    const cx = this.W / 2, cy = this.H / 2;
    for (const p of planets) {
      const d = pdist(p.x, p.y, cx, cy);
      if (d < 1) continue;
      const v = Math.sqrt(this.centerPull(d) * d) * g.planetOrbitSpeed;
      // perpendicular to the radius (counter-clockwise on screen)
      p.vx += ((p.y - cy) / d) * v;
      p.vy += (-(p.x - cx) / d) * v;
    }
  }

  /** round maps move like a galaxy (pull to the centre, circling); rectangle / classic maps only drift */
  get galaxy() { return this.map.style === 'circular'; }

  /** acceleration towards the map centre at distance d */
  centerPull(d) {
    const g = this.cfg.game;
    return g.planetCenterPull * Math.pow(Math.max(0, d) / 1000, g.planetCenterPullPower);
  }

  get W() { return this.map.W; }
  get H() { return this.map.H; }
  /** share of all planets needed for the share win: depends on the number of players */
  /** the side a team is on (itself in a free-for-all; 0 neutral and -1 contested stay as they are) */
  sideOf(team) { return team > 0 ? (this.sides[team] ?? team) : team; }
  /** same player, or players on the same side */
  allied(a, b) { return a === b || (a > 0 && b > 0 && this.sideOf(a) === this.sideOf(b)); }
  /** the players on a side */
  sideTeams(side) { return this.pilots.filter((p) => this.sideOf(p.team) === side).map((p) => p.team); }
  /** how many sides are playing */
  get sideCount() { return new Set(this.pilots.map((p) => this.sideOf(p.team))).size; }
  /** planets held by a side (all its players together) */
  sidePlanets(side) { return this.pilots.reduce((n, p) => n + (this.sideOf(p.team) === side ? p.planets : 0), 0); }

  get winShare() {
    const g = this.cfg.game;
    const n = Object.keys(this.sides).length ? this.sideCount : this.players; // team battles: per side
    return Math.min(1, Math.max(g.winShareMin, g.winShareRandom + g.winSharePerPlayer * (n - 2)));
  }
  /** planets needed for the share win (the classic duel map keeps its fixed number) */
  get winNumber() {
    return this.map.style === 'classic' ? this.map.winNumber : Math.max(1, Math.ceil(this.planets.length * this.winShare));
  }

  addPilot(team, sp) {
    this.stats[team] = { shipsBuilt: 0, shipsLost: 0, buildingsBuilt: 0, buildingsLost: 0 };
    const pilot = new Pilot(this._id++, team, sp.x, sp.y, this.cfg);
    if (this.menuOrder) pilot.menuOrder = this.menuOrder;
    if (this.sharedEconomy) { // allies pour their starting energy into one pool
      const side = this.sideOf(team), g = this.cfg.game;
      const pool = (this.pools[side] ||= { res: 0, resMax: 0, leader: team, n: 0 });
      pool.n++; pool.res += g.resStart; pool.resMax += g.resMaxStart;
      pilot.pool = pool;
    }
    this.pilots.push(pilot);
    return pilot;
  }

  /** A player joins a running game: the map grows by one player area with that player's planets.
   * @param {number} [side] team battles: the side they join */
  addPlayer(side = 0) {
    const team = this.pilots.reduce((m, p) => Math.max(m, p.team), 0) + 1;
    if (team > this.cfg.game.maxPlayers) return null;
    if (side && Object.keys(this.sides).length) this.sides[team] = side;
    const before = new Set(this.planets);
    const { spawn, dx, dy } = expandMap(this.rng, () => this._id++, this.cfg, this.map);
    if (dx || dy) this.shiftAll(dx, dy);
    this.startOrbits(this.planets.filter((p) => !before.has(p)));
    if (this.cfg.game.genMode === 'spots') assignGenSpots(this.planets.filter((p) => !before.has(p)), this.genRng, this.cfg.game, this.genTarget || null);
    this.players = Math.max(this.players, team);
    this.mapVersion++;
    this.emit({ type: 'message', team: 0, text: 'A NEW PLAYER JOINED — THE MAP GREW', color: 'yellow' });
    return this.addPilot(team, spawn);
  }

  /** move everything except planets (the map generator already moved those) — used when a round map grows */
  shiftAll(dx, dy) {
    for (const list of [this.pilots, this.ships, this.projectiles, this.blasts]) for (const e of list) { e.x += dx; e.y += dy; }
    if (this.ships) for (const s of this.ships) { if (s.xPatrol || s.yPatrol) { s.xPatrol += dx; s.yPatrol += dy; } }
    for (const s of this.structures) s.followPlanet();
  }

  /** true if (x,y) is more than `margin` outside the (rounded) arena */
  outsideArena(x, y, margin = 0) {
    return roundedRectSdf(x, y, this.W, this.H, this.map.cornerR).d > margin;
  }

  /**
   * Planets drift and spin very slowly: factories push their planet (towards its centre, i.e. away from the
   * factory's side), planets push each other and the map edge away, and a high weight + max speed keep it calm.
   */
  movePlanets() {
    const g = this.cfg.game;
    const fx = new Map(), fy = new Map();
    for (const p of this.planets) { fx.set(p, 0); fy.set(p, 0); }
    if (g.planetFactoryPush) {
      for (const s of this.structures) {
        if (s.dead || !s.def.buildUnit) continue;
        fx.set(s.planet, fx.get(s.planet) + ldx(g.planetFactoryPush, s.angle + 180));
        fy.set(s.planet, fy.get(s.planet) + ldy(g.planetFactoryPush, s.angle + 180));
      }
    }
    const ps = this.planets;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        const d = Math.max(1, pdist(a.x, a.y, b.x, b.y));
        const gap = d - a.size / 2 - b.size / 2;
        if (gap >= g.planetRepelDistance) continue;
        const f = g.planetRepelForce * (1 - gap / g.planetRepelDistance);
        const ux = (a.x - b.x) / d, uy = (a.y - b.y) / d;
        fx.set(a, fx.get(a) + ux * f); fy.set(a, fy.get(a) + uy * f);
        fx.set(b, fx.get(b) - ux * f); fy.set(b, fy.get(b) - uy * f);
      }
      const e = roundedRectSdf(a.x, a.y, this.W, this.H, this.map.cornerR);
      const edgeGap = -e.d - a.size / 2;
      if (edgeGap < g.edgeRepelDistance) {
        const f = g.edgeRepelForce * (1 - edgeGap / g.edgeRepelDistance);
        fx.set(a, fx.get(a) - e.nx * f); fy.set(a, fy.get(a) - e.ny * f);
      }
    }
    // nebula strips push planets away (planets flow around them)
    if (this.nebulae.length && g.nebulaPlanetRepelForce) {
      for (const p of ps) {
        // only the deepest-overlapping cloud pushes (a strip is many overlapping circles)
        let best = 0, bx = 0, by = 0;
        for (const c of this.nebulae) {
          const reach = c.r + p.size / 2 + g.nebulaPlanetRepelDistance;
          const dx = p.x - c.x, dy = p.y - c.y;
          if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
          const d = Math.max(1, Math.hypot(dx, dy));
          const gap = d - c.r - p.size / 2;
          if (gap >= g.nebulaPlanetRepelDistance) continue;
          const f = g.nebulaPlanetRepelForce * Math.min(2, 1 - gap / g.nebulaPlanetRepelDistance);
          if (f > best) { best = f; bx = dx / d; by = dy / d; }
        }
        if (best) { fx.set(p, fx.get(p) + bx * best); fy.set(p, fy.get(p) + by * best); }
      }
    }
    const cx = this.W / 2, cy = this.H / 2;
    for (const p of ps) {
      const weight = Math.max(0.001, g.planetWeight * Math.pow(p.size / 300, g.planetSizeWeightPower));
      let ax = fx.get(p) / weight, ay = fy.get(p) / weight;
      if (g.planetCenterPull && this.galaxy) {
        // pull towards the centre: the same for every planet (not divided by weight), stronger further out
        const d = pdist(p.x, p.y, cx, cy);
        if (d > 1) { const a = this.centerPull(d); ax += ((cx - p.x) / d) * a; ay += ((cy - p.y) / d) * a; }
      }
      const drag = this.galaxy ? g.planetDrag : g.boxMapPlanetDrag, max = this.galaxy ? g.planetMaxSpeed : g.boxMapPlanetMaxSpeed;
      p.vx = (p.vx + ax) * drag;
      p.vy = (p.vy + ay) * drag;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > max) { p.vx *= max / sp; p.vy *= max / sp; }
      p.dx = p.vx; p.dy = p.vy; p.dAngle = p.rotSpeed;
      p.x += p.vx; p.y += p.vy;
      p.angle = (p.angle + p.rotSpeed + 360) % 360;
    }
    for (const s of this.structures) s.followPlanet();
  }

  nextId() { return this._id++; }

  /** Where the pilot would build right now (for the ghost preview), or null. */
  ghostFor(p) {
    if (this.cfg.game.buildMode === 'carousel') { // an empty spot: what one press would put there
      const o = p.carousel;
      if (!o || o.pend || o.target || !o.next) return null;
      return { x: o.x, y: o.y, angle: o.angle, sprite: o.next.sprite };
    }
    if (this.cfg.game.buildMode === 'tree') { // the empty spot you're standing at (drawn as a silhouette)
      const o = p.treeOpt;
      if (!o || o.target) return null;
      const s = p.buildSlot();
      return s ? { x: s.x, y: s.y, angle: s.angle, sprite: o.defs[0].sprite } : null;
    }
    if (p.state !== 'on_planet') return null;
    if (!p.canBuild(this)) {
      const t = p.changeTarget(this); // standing on my building with another one selected: what it would become
      return t ? { x: t.s.x, y: t.s.y, angle: t.s.angle, sprite: t.def.sprite } : null;
    }
    const s = p.buildSlot();
    return s ? { x: s.x, y: s.y, angle: s.angle, sprite: p.buildDef(this).sprite } : null;
  }

  /** @param {SimEvent} e */
  emit(e) { this.events.push(e); }

  /** Player aura: mark own-team ships within auraRadius of their pilot; a ship leaving it may get its life back. */
  updateAuras() {
    const g = this.cfg.game, r = g.auraRadius;
    for (const s of this.ships) {
      const was = s.inAura;
      s.inAura = false;
      if (r > 0 && !s.pilotRef) {
        for (const p of this.pilots) {
          if (p.team === s.team && Math.abs(p.x - s.x) < r && Math.abs(p.y - s.y) < r && pdist(p.x, p.y, s.x, s.y) < r) { s.inAura = true; break; }
        }
      }
      if (was && !s.inAura && g.auraStopsAgeing && g.auraResetLifeOnExit) s.lifeTimer = s.def.lifespan;
    }
  }

  /** @param {PlayerInput[]} inputs indexed by player (team-1) */
  step(inputs) {
    this.events = [];
    if (this.winner) return;
    this.frame++;
    this.updateNebulae();

    // ---- begin step
    for (const p of this.pilots) p.beginStep(this, inputs[p.team - 1] || EMPTY_INPUT);
    for (const s of this.ships) s.beginStep(this);
    for (const b of this.blasts) b.step(this);

    // ---- alarms
    this.updatePower();
    this.updateAuras();
    for (const s of this.ships) s.alarms(this);
    for (const s of this.structures) s.alarms(this);
    this.tickProduction();

    // ---- step + motion
    this.movePlanets();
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

  /** Seconds-per-cycle of a building type (null if it has no production clock). */
  static cycleFrames(def) {
    if (def.buildUnit) return def.buildTime;
    if (def.isGun) return def.fireRate;
    return null;
  }

  /**
   * Every factory and tower has its own production clock (Structure.clock, 0..1) that starts when it is built:
   * a factory spawns a ship when its clock fills, a tower fires. Half production = half speed, no production =
   * frozen (towers keep going when towersIgnoreProduction). Neutral towers always run at full speed.
   */
  tickProduction() {
    const owner = new Map(this.pilots.map((p) => [p.team, p]));
    for (const s of this.structures) {
      if (s.dead) continue;
      const frames = World.cycleFrames(s.def);
      if (!frames) continue;
      const p = owner.get(s.team);
      if (p && !s.powered) continue; // no generator of mine on this planet: switched off
      const free = !p || (s.def.isGun && this.cfg.game.towersIgnoreProduction); // neutral, or a tower without upkeep
      if (!free && p.prodState === 2) continue; // no production: frozen
      s.clock += 1 / (frames * (free ? 1 : p.prodFactor)); // half production: half speed
      if (s.clock >= 1) { s.clock -= 1; s.produce(this); }
    }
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

  /** The pilot's nearest own, unpiloted ship within range (for calling a pick-up). */
  nearestOwnShip(pilot, range) {
    let best = null, bd = range;
    for (const s of this.ships) {
      if (s.team !== pilot.team || s.pilotRef || s.dead || s.hp <= 0) continue;
      const d = pdist(pilot.x, pilot.y, s.x, s.y);
      if (d < bd) { bd = d; best = s; }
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
  /** nearest visible enemy within range; with `prefer`, a ship of that type in range wins over anything nearer */
  findEnemy(me, targets, range, prefer = '') {
    if (prefer) {
      let pb = null, pd = Infinity;
      for (const e of this.ships) {
        if (e.def.name !== prefer || this.allied(e.team, me.team) || e.dead || e.hp <= 0) continue;
        const d = pdist(e.x, e.y, me.x, me.y);
        if (d < pd && d < range && this.canSee(me, e)) { pd = d; pb = e; }
      }
      if (pb) return pb;
    }
    let best = null, bd = Infinity;
    for (const e of this.enemiesOf(targets)) {
      if (this.allied(e.team, me.team) || e.dead || e.hp <= 0) continue;
      const d = pdist(e.x, e.y, me.x, me.y);
      if (d < bd && d < range && (e.kind !== 'ship' || this.canSee(me, e))) { bd = d; best = e; }
    }
    return best;
  }

  nearestEnemyInRadius(me, targets, radius) {
    let best = null, bd = Infinity;
    for (const e of this.enemiesOf(targets)) {
      if (this.allied(e.team, me.team) || e.dead) continue;
      const d = pdist(e.x, e.y, me.x, me.y);
      if (d < radius + e.radius && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** how many live buildings of each type a team owns (recounted when something is built or destroyed) */
  owned(team) {
    if (this.ownedFrame !== this.frame || !this.ownedCache) {
      this.ownedCache = {};
      for (const s of this.structures) {
        if (s.dead) continue;
        const t = (this.ownedCache[s.team] ||= {});
        t[s.def.name] = (t[s.def.name] || 0) + 1;
      }
      this.ownedFrame = this.frame;
    }
    return this.ownedCache[team] || {};
  }

  /** what a building costs this team right now: base cost + costStep for every one it already owns */
  costOf(team, def) {
    if (!def.costStep) return def.cost;
    // a shared economy counts the whole side's buildings (generators get dearer for everyone)
    const teams = this.sharedEconomy ? this.sideTeams(this.sideOf(team)) : [team];
    const n = teams.reduce((k, t) => k + (this.owned(t)[def.name] || 0), 0);
    return def.cost + def.costStep * n;
  }

  /**
   * needGenerator: a building works only on a planet with a generator of its side on it (generators always work,
   * neutral towers too). Sets planet.genSides and structure.powered.
   */
  updatePower() {
    const need = this.cfg.game.needGenerator;
    for (const p of this.planets) p.genSides = null;
    if (need) {
      for (const s of this.structures) {
        if (s.dead || s.team <= 0 || s.def.name !== 'generator') continue;
        (s.planet.genSides ||= new Set()).add(this.sideOf(s.team));
      }
    }
    for (const s of this.structures) {
      s.powered = !need || s.team <= 0 || s.def.name === 'generator' || !!(s.planet.genSides && s.planet.genSides.has(this.sideOf(s.team)));
    }
  }

  /** the building standing on spot k of planet p (or null) */
  structureAtSlot(p, k) {
    for (const s of this.structures) if (!s.dead && s.planet === p && p.slotAt(s.angle) === k) return s;
    return null;
  }

  /** may this building go on spot k of planet p? (generator spots take generators only, and only they do) */
  slotAllows(p, k, def) {
    if (this.cfg.game.genMode !== 'spots') return true;
    return p.isGenSlot(k) === (def.name === 'generator');
  }

  // ---------------- actions ----------------
  /** a new building on spot k of planet p (the caller pays) */
  placeAt(team, def, p, k, paid = 0) {
    const a = p.angle + k * p.buildingArc;
    const s = new Structure(this.nextId(), def, team, p, a, p.x + ldx(p.size / 2, a), p.y + ldy(p.size / 2, a), this.cfg.game);
    s.paid = paid;
    s.powered = true;
    this.structures.push(s);
    this.ownedFrame = -1;
    if (this.stats[team]) this.stats[team].buildingsBuilt++;
    this.emit({ type: 'sound', name: 'build', x: s.x, y: s.y });
    return s;
  }

  /** one-button build: a building becomes another type (same spot, same share of its health, a fresh clock) */
  replaceStructure(old, def, paid = 0) {
    const s = new Structure(this.nextId(), def, old.team, old.planet, old.angle, old.x, old.y, this.cfg.game);
    s.hp = Math.max(1, Math.round(def.hp * Math.min(1, old.hp / old.def.hp)));
    s.paid = paid;
    s.powered = old.powered;
    old.dead = true; // removed quietly
    this.structures = this.structures.filter((x) => x !== old);
    this.structures.push(s);
    this.ownedFrame = -1;
    if (this.stats[s.team]) this.stats[s.team].buildingsBuilt++;
    this.emit({ type: 'sound', name: 'build', x: s.x, y: s.y });
    return s;
  }

  /**
   * changing a building into another: only the difference when the new one costs more (measured against what the
   * old one cost), free when it's cheaper — no refunds
   */
  changeCost(team, old, def) {
    return Math.max(0, this.costOf(team, def) - (old.paid || old.def.cost));
  }

  /** classic menu: the pilot changes their building into another (see changeCost) */
  changeStructure(pilot, old, def) {
    const cost = this.changeCost(pilot.team, old, def);
    pilot.res -= cost;
    return this.replaceStructure(old, def, this.costOf(pilot.team, def));
  }

  /** one-button build: the owner takes a building down (no refund) */
  demolish(s) {
    s.dead = true;
    this.structures = this.structures.filter((x) => x !== s);
    this.ownedFrame = -1;
    this.emit({ type: 'explosion', x: s.x, y: s.y, size: 25, life: 18 });
    this.emit({ type: 'sound', name: 'explode1', x: s.x, y: s.y, vol: 0.6 });
  }

  /** @param {Pilot} pilot @param {import('./data.js').BuildingDef} def */
  buildStructure(pilot, def) {
    const slot = pilot.buildSlot();
    if (!slot) return;
    const cost = this.costOf(pilot.team, def);
    const s = new Structure(this.nextId(), def, pilot.team, slot.planet, slot.angle, slot.x, slot.y, this.cfg.game);
    s.paid = cost;
    this.structures.push(s);
    this.ownedFrame = -1; // recount
    pilot.res -= cost;
    this.stats[pilot.team].buildingsBuilt++;
    this.emit({ type: 'sound', name: 'build', x: s.x, y: s.y });
  }

  /** build-tree mode: replace a building by one of its upgrades (same spot, a fresh production clock) */
  upgradeStructure(pilot, old, def, cost) {
    const s = new Structure(this.nextId(), def, pilot.team, old.planet, old.angle, old.x, old.y, this.cfg.game);
    s.paid = (old.paid || 0) + cost;
    old.dead = true; // removed quietly (no explosion, not "lost")
    this.structures = this.structures.filter((x) => x !== old);
    this.structures.push(s);
    this.ownedFrame = -1;
    pilot.res -= cost;
    this.stats[pilot.team].buildingsBuilt++;
    this.emit({ type: 'sound', name: 'build', x: s.x, y: s.y });
  }

  /** build-tree mode: take a building down and get half of what it cost (all its tiers) back */
  sellStructure(pilot, s) {
    const refund = Math.floor((s.paid || 0) / 2);
    s.dead = true;
    this.structures = this.structures.filter((x) => x !== s);
    this.ownedFrame = -1;
    pilot.res = Math.min(Math.max(pilot.res, pilot.resMax), pilot.res + refund);
    this.emit({ type: 'explosion', x: s.x, y: s.y, size: 20, life: 15 });
    this.emit({ type: 'sound', name: 'explode1', x: s.x, y: s.y, vol: 0.5 });
  }

  spawnShip(type, team, x, y, creator, sound = false) {
    const s = new Ship(this.nextId(), type, team, x, y, creator, this.cfg);
    this.ships.push(s);
    if (this.stats[team]) this.stats[team].shipsBuilt++;
    if (sound && s.def.sound) this.emit({ type: 'sound', name: s.def.sound, x, y });
    return s;
  }

  /** shoot_bullet. Ships fire along their nose, turrets along aimDir. */
  shoot(src, dir) {
    const name = src.kind === 'ship' ? src.def.bullet : src.def.bullet;
    const def = this.cfg.bullets[name];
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
    // Boarding an enemy ship captures it (legacy did this on the first shot fired); an ally's ship is only borrowed.
    if (!this.allied(ship.team, pilot.team)) {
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
    if (this.stats[s.team]) this.stats[s.team].shipsLost++;
    if (s.explodeOnDeath) {
      this.emit({ type: 'explosion', x: s.x, y: s.y, size: s.def.explosionSize, life: s.def.explosionTime });
      this.emit({ type: 'sound', name: 'explode' + (1 + Math.floor(this.rng.random(3))), x: s.x, y: s.y });
    }
  }

  killStructure(s) {
    if (s.dead) return;
    s.dead = true;
    this.ownedFrame = -1; // recount
    if (this.stats[s.team]) this.stats[s.team].buildingsLost++;
    this.emit({ type: 'explosion', x: s.x, y: s.y, size: s.def.explosionSize * 2, life: s.def.explosionTime * 2 });
    this.emit({ type: 'sound', name: 'explode' + (1 + Math.floor(this.rng.random(3))), x: s.x, y: s.y });
    this.emit({ type: 'message', team: s.team, text: 'WARNING! BUILDINGS DESTROYED!', color: 'red' });
  }

  /**
   * A planet belongs to the player whose buildings are on it; buildings of two sides make it contested (-1). In team
   * battles allies can build on the same planet without contesting it: it counts for their side, held by the ally
   * with the most buildings there (the current holder keeps it on a tie).
   */
  updatePlanetOwnership() {
    this.updatePower(); // buildings placed or lost this frame
    for (const p of this.planets) {
      let team = 0, neutralGuns = false;
      /** @type {Record<number, number>} */
      const count = {};
      for (const s of this.structures) {
        if (s.planet !== p || s.dead) continue;
        if (s.team === 0) { neutralGuns = true; continue; }
        if (!s.powered) continue; // needGenerator: buildings without a generator of their side here don't hold it
        count[s.team] = (count[s.team] || 0) + 1;
        if (team === 0) team = s.team;
        else if (team > 0 && !this.allied(team, s.team)) team = -1; // contested
      }
      if (team > 0) { // one side: the ally with the most buildings holds it
        for (const [t, n] of Object.entries(count)) if (n > (count[team] || 0) || (n === count[team] && +t === p.team)) team = +t;
      }
      if (neutralGuns && team > 0) team = -1; // a neutral tower still stands: nobody owns this planet yet
      if (team !== p.team) {
        const old = p.team;
        p.team = team;
        const handover = team > 0 && old > 0 && this.allied(team, old); // between allies: no news
        if (team > 0 && !handover) this.emit({ type: 'message', team, text: 'PLANET CONQUERED', color: 'green' });
        if (old > 0 && !handover) this.emit({ type: 'message', team: old, text: 'PLANET LOST', color: 'red' });
      }
    }
  }

  /** both win conditions off would never end a match: the planet share then stays on */
  get winByShare() { return this.cfg.game.winByShare || !this.cfg.game.winByTime; }
  get timeLimitFrames() { return this.cfg.game.winByTime ? Math.max(1, Math.round(this.cfg.game.timeLimitMinutes * 3600)) : 0; }
  /** frames left on the match clock (0 = time is up / overtime), or -1 without a time limit */
  get timeLeft() { const t = this.timeLimitFrames; return t ? Math.max(0, t - this.frame) : -1; }
  /** time is up and the top planet count is shared: play on until it breaks */
  get overtime() { return this.timeLeft === 0 && !this.winner; }

  /** @param {number} team @param {'share'|'time'} reason — in team battles the whole side wins */
  declareWinner(team, reason) {
    this.winner = team;
    this.winReason = reason;
    this.winnerSide = this.sideOf(team);
    /** @type {number[]} every player who won (the whole side) */
    this.winners = this.sideTeams(this.winnerSide);
    this.emit({ type: 'win', team, reason, teams: this.winners });
  }

  updateCountdown() {
    // everything is counted per side (a side is one player in a free-for-all)
    const sides = [...new Set(this.pilots.map((p) => this.sideOf(p.team)))];
    const lead = (side) => this.pilots.find((p) => this.sideOf(p.team) === side); // the side's first player
    if (this.timeLeft === 0) {
      // time limit: most planets wins; a tie plays on until someone leads
      const sorted = sides.map((s) => [s, this.sidePlanets(s)]).sort((a, b) => b[1] - a[1]);
      if (sorted.length && (sorted.length === 1 || sorted[0][1] > sorted[1][1])) {
        this.declareWinner(lead(sorted[0][0]).team, 'time');
        return;
      }
    }
    const win = this.winNumber, share = this.winByShare;
    // which win (if any) this side is holding right now
    const holding = (p) => (share && this.sidePlanets(this.sideOf(p.team)) >= win ? 'share' : '');
    if (!this.countdown) {
      const leader = this.pilots.find((p) => holding(p));
      if (leader) this.countdown = { team: lead(this.sideOf(leader.team)).team, count: this.cfg.game.winCountdownSeconds, timer: 60 };
      return;
    }
    const holder = this.pilots.find((p) => p.team === this.countdown?.team);
    const how = holder ? holding(holder) : '';
    if (!how) { this.countdown = null; return; }
    if (--this.countdown.timer <= 0) {
      this.countdown.timer = 60;
      this.countdown.count--;
      if (this.countdown.count <= 0) this.declareWinner(holder.team, /** @type {any} */ (how));
    }
  }
}
