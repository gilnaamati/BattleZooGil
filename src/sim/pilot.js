// @ts-check
// Port of obj_man_2 (the bunny pilot) + player_controls / count_res / add_res / build_structure.
import { COUCH_MENU_ORDER, BUILD_TREE, CAROUSEL_ORDER } from './data.js?v=25bf874';
import { ldx, ldy, pdir, pdist, compareAngles } from './gm.js?v=25bf874';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./planets.js').Planet} Planet */
/** @typedef {import('./ship.js').Ship} Ship */

/**
 * Raw per-tick input for one player. Booleans are "held". stick = analog direction (gamepad),
 * only used when its magnitude > 0.5.
 * @typedef {{up:boolean,down:boolean,left:boolean,right:boolean,jump:boolean,shoot:boolean,
 *            sx:number, sy:number, menuUp?:boolean, menuDown?:boolean}} PlayerInput
 */

export const EMPTY_INPUT = Object.freeze({ up: false, down: false, left: false, right: false, jump: false, shoot: false, sx: 0, sy: 0 });

export class Pilot {
  /** @param {number} id @param {number} team @param {import('./data.js').Config} cfg */
  constructor(id, team, x, y, cfg) {
    this.cfg = cfg;
    this.g = cfg.game;
    this.id = id;
    this.kind = 'pilot';
    this.team = team;
    this.x = x;
    this.y = y;
    this.hspeed = 0;
    this.vspeed = 0;
    this.direction = 0;
    this.imageAngle = 0;
    this.facing = 1; // image_xscale sign
    this.state = 'in_space'; // on_planet | jumping | in_space | on_ship
    /** @type {Planet|null} */
    this.pusher = null;
    this.pushFactor = 0;
    this.xVec = 0; this.yVec = 0;
    this.xSelf = 0; this.ySelf = 0;
    this.selfMoving = false;
    this.jumpAngle = 0;
    this.spaceDownTime = 0;
    this.jumpTimer = 0; // frames of jump push left (every jump is the same)
    this.jetpackArmed = false; // set by a fresh jump press in the air; cleared on release or when energy runs out
    this.jetpack = false; // firing this frame (for drawing)
    /** @type {number|null} push direction fixed when the jetpack started ('feet' mode) */
    this.jetpackLock = null;
    /** @type {Planet|null} 'smart' jetpack: the planet it pushes away from (launch planet, then the one you fall into) */
    this.jetFrom = null;
    /** @type {number|null} push direction, fixed when the jetpack starts, until jump is released */
    this.jetDir = null;
    this.jetWant = 90; // 'smart' aim before smoothing
    this.jetAim = -1; // where the jetpack would push now (degrees), -1 on a planet or ship (for drawing)
    /** @type {Ship|null} the ship called with Up in the air (only it comes to pick you up) */
    this.callShip = null;
    this.upFromJump = false; // build-tree mode: Up was the jump; it calls ships only after a fresh press
    /** @type {any} build-tree mode: what the two build buttons would do here (see treeOptions) */
    this.treeOpt = null;
    // one-button build (buildMode 'carousel')
    this.carSel = 'eye_factory'; // the building the next empty spot gets (the last one built; Up / Down change it)
    /** @type {{planet:Planet, k:number, def:any, target:any}|null} unfinished build or change on the spot I stand on */
    this.pend = null;
    this.downFrames = 0; // Down held on a planet (tap = previous building, hold = demolish / wreck)
    this.downDone = false; // this Down hold already did its thing
    this.downShown = 0; // demolish / wreck progress 0..1 for drawing
    this.downKind = ''; // 'demolish' | 'cancel' | 'wreck'
    this.autoBuild = false; // build held since a press on the ground: empty spots you walk onto get built
    this.cantAfford = 0; // frame of the last press that nothing affordable answered (for a red flash)
    this.wreckFrames = 0; // build held on the ground (wrecking starts after wreckHoldSeconds)
    this.wrecking = false; // burning energy into the enemy buildings next to me this frame
    /** @type {any} for drawing and the protocol: the spot I'm at and what the buttons would do there */
    this.carousel = null;
    /** @type {Ship|null} null = not on a ship (legacy: my_ship = self) */
    this.ship = null;
    this.selected = 1; // building menu 1..6
    /** @type {false|'build'|'scroll'|'wreck'} hold mechanic: build held (builds on release), Down/Up held (only turns), or build held next to enemy buildings (wrecks them) */
    this.holding = false;
    this.holdFrames = 0;
    this.holdDir = 1; // 1 = clockwise (next), -1 = counter-clockwise (previous)
    this.holdMoved = 0; // buildings moved on during this hold
    this.holdShown = 0; // pointer sweep towards the next building, -1..1 (signed), for drawing
    /** build menu order as shown on screen, top to bottom (menu numbers) */
    this.menuOrder = COUCH_MENU_ORDER;
    // economy (in a shared economy res and resMax live in the side's pool — see the accessors below)
    /** @type {{res:number, resMax:number, leader:number, n:number}|null} */
    this.pool = null;
    this._res = this.g.resStart;
    this._resMax = this.g.resMaxStart;
    this.resRate = this.g.resRate;
    this.resSupply = 0;
    this.resUsage = 0;
    this.prodState = 0; // 0 full, 1 low, 2 none
    this.prodFactor = 1;
    this.planets = 0;
    this.resTimer = 60;
    // input
    /** @type {PlayerInput} */
    this.in = EMPTY_INPUT;
    /** @type {PlayerInput} */
    this.prev = EMPTY_INPUT;
    this.pressed = { up: false, down: false, jump: false, shoot: false };
    // animation bookkeeping for the renderer
    this.anim = 'drop';
    this.animFrame = 0;
  }

  get building() { return this.cfg.buildings[this.selected - 1]; }

  /** classic menu: what the build button builds here (on a generator spot always a generator) */
  buildDef(/** @type {World} */ world) {
    if (world.cfg.game.genMode === 'spots') {
      const s = this.buildSlot();
      if (s && s.planet.isGenSlot(s.planet.slotAt(s.angle))) return world.cfg.buildings.find((b) => b.name === 'generator') || this.building;
    }
    return this.building;
  }

  /** Translate raw input (incl. analog stick) into the legacy up/down/left/right flags. */
  readControls(world, /** @type {PlayerInput} */ raw) {
    const c = { up: raw.up, down: raw.down, left: raw.left, right: raw.right, jump: raw.jump, shoot: raw.shoot,
      menuUp: !!raw.menuUp, menuDown: !!raw.menuDown };
    const mag = Math.hypot(raw.sx, raw.sy);
    if (mag > 0.5 && !this.ship) {
      const stickAngle = pdir(0, 0, raw.sx, raw.sy);
      const p = this.state === 'on_planet' && this.pusher ? this.pusher : world.nearestPlanetSurface(this);
      if (p) {
        const fromPlanet = pdir(p.x, p.y, this.x, this.y);
        const d = compareAngles(stickAngle, fromPlanet);
        if (d > 5) c.right = true; else if (d < -5) c.left = true;
      }
      if (this.state !== 'on_planet' && raw.sy < -0.5) c.up = true; // stick up in space = grab a ship
    }
    return c;
  }

  /** Begin step: forces, input, jumping, building, boarding. */
  beginStep(/** @type {World} */ world, /** @type {PlayerInput} */ raw) {
    const prevRaw = this.in;
    const c = this.readControls(world, raw);
    const p = this.prevControls || { up: false, down: false, jump: false, shoot: false, menuUp: false, menuDown: false };
    this.pressed = {
      up: (c.up && !p.up) || (c.menuUp && !p.menuUp),
      down: (c.down && !p.down) || (c.menuDown && !p.menuDown),
      jump: c.jump && !p.jump,
      shoot: c.shoot && !p.shoot,
    };
    this.prevControls = c;
    this.ctl = c;
    this.in = raw;
    void prevRaw;

    this.xVec = 0; this.yVec = 0;
    this.pusher = null;
    this.pushFactor = 0;
    this.xSelf = 0; this.ySelf = 0;
    this.selfMoving = false;

    let xNew = 0, yNew = 0;
    // calculate_pull: all planets in range
    for (const pl of world.planets) {
      const dist = Math.max(1, pdist(this.x, this.y, pl.x, pl.y));
      if (dist < pl.range) {
        const r = pl.mass / (dist * 10);
        const dir = pdir(this.x, this.y, pl.x, pl.y);
        xNew += ldx(r, dir); yNew += ldy(r, dir);
      }
    }
    // calculate_pull_pilot: constant pull towards the nearest surface
    const nearest = world.nearestPlanetSurface(this);
    if (nearest) {
      const r = (nearest.mass / nearest.range) * 4;
      const dir = pdir(this.x, this.y, nearest.x, nearest.y);
      xNew += ldx(r, dir); yNew += ldy(r, dir);
    }
    // calculate_push: inside an atmosphere the planet holds you
    for (const pl of world.planets) {
      let dist = pdist(this.x, this.y, pl.x, pl.y);
      const s = dist - pl.size / 2;
      if (s < pl.pushRange) {
        const npf = Math.min(1, (pl.pushRange - s) / pl.pushRange);
        this.pusher = pl;
        dist = Math.max(2, dist);
        const r = pl.mass / dist;
        const dir = pdir(this.x, this.y, pl.x, pl.y);
        xNew = ldx(r, dir); yNew = ldy(r, dir);
        this.pushFactor = npf;
      }
    }
    this.state = this.pusher ? 'on_planet' : 'in_space';
    this.xVec = xNew; this.yVec = yNew;

    // build-tree mode: on a planet Up jumps, Down sells, and the two buttons (shoot / jump) are build A / B.
    // The Up that made you jump doesn't call a ship until it's released and pressed again.
    const tree = this.g.buildMode === 'tree';
    const grounded = this.state === 'on_planet' && !this.ship;
    const jumpPress = tree && grounded ? this.pressed.up : this.pressed.jump;
    if (tree && grounded && this.pressed.up) this.upFromJump = true;
    if (!c.up) this.upFromJump = false;
    const upHeld = c.up && !this.upFromJump;

    if (c.right) { this.xSelf += this.g.playerMoveSpeed; this.selfMoving = true; }
    if (c.left) { this.xSelf -= this.g.playerMoveSpeed; this.selfMoving = true; }
    if (this.xSelf < 0) this.facing = -1; else if (this.xSelf > 0) this.facing = 1;

    if (jumpPress) {
      if (this.ship) {
        world.leaveShip(this); // this press only leaves the ship
      } else if (this.state === 'on_planet') {
        let a = 0;
        if (c.left) a += this.g.playerSpaceMoveSpeed;
        if (c.right) a -= this.g.playerSpaceMoveSpeed;
        this.jumpAngle = this.imageAngle + 90 + a;
        this.jetFrom = this.pusher; // the jetpack pushes away from the planet you jumped from
        this.jumpTimer = this.g.jumpFrames;
        this.spaceDownTime = 0;
        this.state = 'jumping';
        world.emit({ type: 'sound', name: 'jump', x: this.x, y: this.y });
      } else {
        this.jetpackArmed = true; // a fresh press in the air starts the jetpack
      }
    }

    // build-tree mode: what the two buttons would do here (also drawn above the pilot), then do it
    this.treeOpt = tree ? this.treeOptions(world) : null;
    if (tree && this.state === 'on_planet' && !this.ship) {
      const o = this.treeOpt;
      if (o && o.target && this.pressed.down) world.sellStructure(this, o.target);
      else if (o && (this.pressed.shoot || this.pressed.jump)) {
        const k = this.pressed.shoot ? 0 : 1, def = o.defs[k];
        if (def && this.res >= o.costs[k]) {
          if (o.target) world.upgradeStructure(this, o.target, def, o.costs[k]);
          else world.buildStructure(this, def);
          this.treeOpt = this.treeOptions(world);
        }
      }
    }
    const step = Math.max(1, Math.round(this.g.buildHoldStepSeconds * 60));
    // generator spots: generators aren't in the menu (on a generator spot the build button builds one anyway)
    const B = world.cfg.buildings;
    const ord = this.g.genMode === 'spots' ? this.menuOrder.filter((m) => B[m - 1]?.name !== 'generator') : this.menuOrder;
    const nOrd = ord.length;
    if (!ord.includes(this.selected)) this.selected = ord[0];
    const move = (dir) => { const i = ord.indexOf(this.selected); this.selected = ord[(i + dir + nOrd) % nOrd]; };
    const onGround = this.state === 'on_planet' && !this.ship;
    const carousel = this.g.buildMode === 'carousel';
    if (carousel) this.carouselStep(world, c, onGround);
    else { if (this.pend) this.pend = null; this.carousel = null; this.downShown = 0; }
    if (onGround && !tree && !carousel) {
      // the menu is drawn top-to-bottom, so down = next item (clockwise on the wheel); both directions wrap around
      if (!this.g.buildHoldWheel) {
        if (this.pressed.down) move(1);
        if (this.pressed.up) move(-1);
        if (this.pressed.shoot) this.buildOrChange(world);
      } else if (!this.holding) {
        // next to an enemy building, holding build wrecks it instead of turning the wheel (a quick press still builds)
        if (this.pressed.shoot) { this.holding = this.wreckTargets(world).length ? 'wreck' : 'build'; this.holdFrames = 0; this.holdDir = 1; this.holdMoved = 0; }
        else if (this.pressed.down || this.pressed.up) {
          this.holding = 'scroll'; this.holdFrames = 0; this.holdDir = this.pressed.down ? 1 : -1; this.holdMoved = 0;
        }
      }
    }
    // hold mechanic (buildHoldWheel): while build is held, the wheel's pointer sweeps clockwise to the next building
    // every buildHoldStepSeconds and the selection moves on; releasing builds the selected one. Down / Up work the
    // same way clockwise / counter-clockwise but never build: released before the pointer gets to the first
    // building, the selection still moves one on. Jumping (anything that takes you off the ground) cancels.
    if (this.holding) {
      const held = this.holding === 'build' || this.holding === 'wreck' ? c.shoot : this.holdDir > 0 ? (c.down || c.menuDown) : (c.up || c.menuUp);
      if (!onGround) this.holding = false;
      else if (held) {
        ++this.holdFrames;
        if (this.holding !== 'wreck' && this.holdFrames % step === 0) { move(this.holdDir); this.holdMoved++; }
      } else {
        if (this.holding === 'build') this.buildOrChange(world);
        else if (this.holding === 'wreck' && this.wreckFrames <= Math.round(this.g.wreckHoldSeconds * 60)) this.buildOrChange(world); // a quick press
        else if (this.holdMoved === 0) move(this.holdDir); // a tap: one building on
        this.holding = false;
      }
      if (!this.holding) this.holdFrames = 0;
    }
    // for drawing: how far the pointer has swept towards the next building, signed (negative = counter-clockwise)
    this.holdShown = this.holding && this.holding !== 'wreck' ? this.holdDir * ((this.holdFrames % step) / step) : 0;

    // wrecking (every build method): build held next to enemy buildings burns reserve energy like the jetpack and
    // takes their health — wreckSeconds of it destroys the toughest building type
    this.wrecking = false;
    if (onGround && c.shoot && this.g.pilotWreck) {
      if (++this.wreckFrames > Math.round(this.g.wreckHoldSeconds * 60) && this.res >= this.g.wreckEnergy) {
        const targets = this.wreckTargets(world);
        if (targets.length) {
          const top = Math.max(...world.cfg.buildings.map((b) => b.hp));
          const dmg = top / Math.max(1, this.g.wreckSeconds * 60);
          for (const s of targets) s.hp -= dmg;
          this.res -= this.g.wreckEnergy;
          this.wrecking = true;
        }
      }
    } else this.wreckFrames = 0;

    // every jump is the same: the original push curve runs for jumpFrames frames, held or not
    if (this.jumpTimer > 0) {
      this.jumpTimer--;
      this.spaceDownTime++;
      this.ySelf += this.g.ySelfPushAdd / (this.spaceDownTime * this.g.ySlowDownFactor) + this.g.ySlowDownAddition;
      this.pushFactor *= this.g.yPushFactor;
      this.selfMoving = true;
      this.state = 'jumping';
    }

    // calling a ship: hold Up in the air → your nearest ship (in pickupOrderRange) is picked and comes for you,
    // and you float (less gravity, damped speed). Released, landed or aboard → nobody comes.
    const inAir = !this.ship && this.state !== 'on_planet';
    if (inAir && upHeld) {
      const cs = this.callShip;
      if (!cs || cs.dead || cs.hp <= 0 || cs.pilotRef || cs.team !== this.team ||
        pdist(cs.x, cs.y, this.x, this.y) > this.g.pickupOrderRange * 1.2) this.callShip = world.nearestOwnShip(this, this.g.pickupOrderRange);
      this.xVec *= this.g.callFallFactor; this.yVec *= this.g.callFallFactor;
      this.hspeed *= this.g.callDamp; this.vspeed *= this.g.callDamp;
    } else this.callShip = null;

    // 'smart' jetpack target: away from the planet you jumped from, until you're clearly falling into another one
    // (its surface much closer and you're closing in on it) — then away from that one. Towards a called ship.
    if (inAir) {
      const surf = (pl) => pdist(this.x, this.y, pl.x, pl.y) - pl.size / 2;
      if (!this.jetFrom) this.jetFrom = nearest;
      if (nearest && this.jetFrom && nearest !== this.jetFrom) {
        const closing = (nearest.x - this.x) * this.hspeed + (nearest.y - this.y) * this.vspeed > 0;
        const sn = surf(nearest);
        if (closing && (sn < surf(this.jetFrom) * this.g.jetpackSwitchRatio || sn < this.g.jetpackSwitchDistance)) this.jetFrom = nearest;
      }
      const cs = upHeld ? this.callShip : null;
      this.jetWant = cs ? pdir(this.x, this.y, cs.x, cs.y)
        : this.jetFrom ? pdir(this.jetFrom.x, this.jetFrom.y, this.x, this.y) : 90;
      this.jetAim = this.g.jetpackDirection === 'smart' || cs ? this.jetWant : -1;
    } else {
      this.jetFrom = this.state === 'on_planet' ? this.pusher : null;
      this.jetAim = -1;
    }

    // jetpack: hold jump in the air after a fresh press; burns reserve energy; when the energy runs out
    // it stays off until jump is released and pressed again
    this.jetpack = false;
    if (!c.jump || this.ship) { this.jetpackArmed = false; this.jetpackLock = null; this.jetDir = null; }
    if (this.jetpackArmed && this.state !== 'on_planet') {
      if (this.res <= 0) {
        this.jetpackArmed = false;
        this.jetpackLock = null;
      } else {
        let dir = 90; // screen up
        const mode = this.g.jetpackDirection;
        if (mode === 'smart' || (this.callShip && upHeld)) {
          // the direction is chosen when the jetpack starts and kept until jump is released
          if (this.jetDir == null) this.jetDir = this.jetWant;
          dir = this.jetDir;
        } else {
          // 'feet': push away from the feet as they were when the jetpack started, kept until jump is released
          if (mode !== 'screen' && nearest) dir = pdir(nearest.x, nearest.y, this.x, this.y);
          if (mode === 'feet') { if (this.jetpackLock == null) this.jetpackLock = dir; else dir = this.jetpackLock; }
        }
        this.xVec += ldx(this.g.jetpackForce, dir);
        this.yVec += ldy(this.g.jetpackForce, dir);
        this.res = Math.max(0, this.res - this.g.jetpackCost);
        this.jetpack = true;
        this.jetpackDir = dir;
      }
    } else if (this.state === 'on_planet') {
      this.jetpackLock = null;
    }

    // grab a nearby ship (any team — boarding an enemy captures it): in the air with Up held, jetpack or not
    if (!this.ship && this.state !== 'on_planet' && upHeld) {
      const s = world.nearestShip(this.x, this.y, this.g.shipPickupRadius);
      if (s && s.hp > 0 && !s.pilotRef) { world.boardShip(this, s); this.callShip = null; }
    }
  }

  /**
   * One-button build (buildMode 'carousel'). The build button on an empty spot puts the current building there
   * (`carSel`, the last one built); pressed again on the same spot it changes into the next one, round and round
   * (never skipping one: what I can't afford shows its price in red and simply isn't built if I step off). Up / Down do the same forwards / backwards (and change `carSel` anywhere). Pressed
   * on my own building it starts changing that. Nothing is paid and nothing works until I step off the spot: then
   * the new building is paid (a change pays only the difference when the new one costs more — see changeCost) —
   * or, if I can't pay it any more, it goes back to what was there. Holding build while running builds on every
   * empty spot I reach. Holding Down: my building comes down after demolishSeconds (an unfinished change is dropped
   * instead). (Wrecking enemy buildings — hold build next to them — works in every build method, see beginStep.)
   */
  carouselStep(/** @type {World} */ world, c, onGround) {
    const g = this.g, B = world.cfg.buildings;
    const spots = g.genMode === 'spots';
    const slot = onGround ? this.buildSlot() : null;
    const k = slot ? slot.planet.slotAt(slot.angle) : -1;
    // stepped off the spot (or left the ground): the change is done
    if (this.pend && (!slot || slot.planet !== this.pend.planet || k !== this.pend.k)) this.finishPend(world);
    const here = slot ? world.structureAtSlot(slot.planet, k) : null;
    const mine = here && here.team === this.team ? here : null;
    const foe = here && here.team !== this.team && !(here.team > 0 && world.allied(here.team, this.team)) ? here : null;
    const genSlot = !!slot && spots && slot.planet.isGenSlot(k);
    // the building types this spot can be
    const names = genSlot ? ['generator'] : CAROUSEL_ORDER.filter((n) => !(spots && n === 'generator'));
    const defs = names.map((n) => B.find((b) => b.name === n)).filter(Boolean);
    const free = (d) => (this.pend?.target || mine) && d === (this.pend?.target || mine).def; // back to what's there: costs nothing
    const price = (d) => (this.pend?.target || mine) ? world.changeCost(this.team, this.pend?.target || mine, d) : world.costOf(this.team, d);
    const ok = (d) => free(d) || this.res >= price(d);
    /** the type after `from` (in direction dir), or `from` itself when `incl` — affordable or not */
    const pick = (list, from, dir, incl) => {
      const n = list.length;
      if (!n) return null;
      let i = list.indexOf(from);
      if (i < 0) { i = 0; incl = true; }
      return list[(((i + (incl ? 0 : dir)) % n) + n) % n];
    };
    const normal = CAROUSEL_ORDER.filter((n) => !(spots && n === 'generator')).map((n) => B.find((b) => b.name === n)).filter(Boolean);
    const cur = B.find((b) => b.name === this.carSel) || normal[0];
    const empty = !!slot && !here;
    const start = (def, target) => { if (def) this.pend = { planet: slot.planet, k, def, target }; else this.cantAfford = world.frame; };
    // change what's on this spot (an unfinished one, or start changing my building); elsewhere just the current one
    const turn = (dir) => {
      if (this.pend) { const d = pick(defs, this.pend.def, dir, false); if (d) this.pend.def = d; }
      else if (mine) { const d = pick(defs, mine.def, dir, false); if (d && d !== mine.def) start(d, mine); }
      // the current building follows what I pick (generator spots don't change it)
      if (this.pend) { if (normal.includes(this.pend.def)) this.carSel = this.pend.def.name; }
      else if (!mine) { const d = pick(normal, cur, dir, false); if (d) this.carSel = d.name; }
    };

    if (onGround && slot) {
      if (this.pressed.shoot) {
        this.autoBuild = true;
        if (this.pend) turn(1);
        else if (mine) turn(1);
        else if (empty) start(genSlot ? pick(defs, defs[0], 1, true) : pick(normal, cur, 1, true), null);
      } else if (c.shoot && this.autoBuild && empty && !this.pend) {
        // running with build held: only what I can pay for
        const d = genSlot ? pick(defs, defs[0], 1, true) : pick(normal, cur, 1, true);
        if (d && ok(d)) start(d, null);
      }
      if (this.pressed.up) turn(1);
    }
    if (!c.shoot) this.autoBuild = false;

    // Down: a tap goes back one; held it demolishes / drops / wrecks
    this.downShown = 0; this.downKind = '';
    if (onGround && slot && c.down) {
      this.downFrames++;
      const tap = Math.max(1, Math.round(g.carouselTapSeconds * 60));
      if (!this.downDone) {
        if ((this.pend || mine) && this.downFrames > tap) {
          const need = Math.max(1, Math.round(g.demolishSeconds * 60));
          this.downKind = this.pend ? 'cancel' : 'demolish';
          this.downShown = Math.min(1, (this.downFrames - tap) / need);
          if (this.downFrames - tap >= need) {
            if (this.pend) this.pend = null; else if (mine) world.demolish(mine);
            this.downDone = true;
          }
        }
      }
    } else {
      const tap = Math.max(1, Math.round(g.carouselTapSeconds * 60));
      if (this.downFrames > 0 && this.downFrames <= tap && !this.downDone && onGround) turn(-1);
      this.downFrames = 0; this.downDone = false;
    }

    // for drawing / the protocol
    if (slot) {
      const a = slot.angle;
      const cur2 = B.find((b) => b.name === this.carSel) || normal[0];
      const show = this.pend ? this.pend.def : mine ? null : empty ? (genSlot ? pick(defs, defs[0], 1, true) : pick(normal, cur2, 1, true)) : null;
      this.carousel = { x: slot.x, y: slot.y, angle: a, k, gen: genSlot, pend: this.pend, target: this.pend ? this.pend.target : mine,
        next: show, foe: !!foe, cost: this.pend ? (free(this.pend.def) ? 0 : price(this.pend.def)) : show ? world.costOf(this.team, show) : 0 };
    } else this.carousel = null;
  }

  /** stepped off the spot: pay for the unfinished building / change, or drop it if I can't any more */
  finishPend(/** @type {World} */ world) {
    const o = this.pend;
    this.pend = null;
    if (!o) return;
    const { planet, k, def, target } = o;
    if (target) { if (target.dead || def === target.def) return; }
    else if (world.structureAtSlot(planet, k) || !world.slotAllows(planet, k, def)) return; // somebody built there meanwhile
    const cost = target ? world.changeCost(this.team, target, def) : world.costOf(this.team, def);
    if (this.res < cost) {
      world.emit({ type: 'message', team: this.team, text: target ? 'NOT ENOUGH ENERGY — CHANGE UNDONE' : 'NOT ENOUGH ENERGY — NOT BUILT', color: 'red' });
      return;
    }
    this.res -= cost;
    if (target) world.replaceStructure(target, def, world.costOf(this.team, def));
    else world.placeAt(this.team, def, planet, k, cost);
  }

  /** enemy (and neutral) buildings within wreckRadius */
  wreckTargets(/** @type {World} */ world) {
    if (!this.g.pilotWreck || this.state !== 'on_planet' || this.ship) return [];
    const r = this.g.wreckRadius;
    return world.structures.filter((s) => !s.dead && s.hp > 0 && s.team !== this.team && !(s.team > 0 && world.allied(s.team, this.team))
      && Math.abs(s.x - this.x) < r && Math.abs(s.y - this.y) < r && pdist(s.x, s.y, this.x, this.y) <= r);
  }

  /** classic menu: build the selected building here, or change my building here into it */
  buildOrChange(/** @type {World} */ world) {
    if (this.canBuild(world)) { world.buildStructure(this, this.buildDef(world)); return; }
    const t = this.changeTarget(world);
    if (t) world.changeStructure(this, t.s, t.def);
  }

  /**
   * changeBuildings: my building on the spot I stand on, if the selected building could replace it and I can pay
   * the difference (a cheaper one is free) → {s, def, cost}
   */
  changeTarget(/** @type {World} */ world) {
    if (!this.g.changeBuildings || this.state !== 'on_planet' || !this.pusher || this.ship) return null;
    const slot = this.buildSlot();
    if (!slot) return null;
    const k = slot.planet.slotAt(slot.angle);
    const s = world.structureAtSlot(slot.planet, k);
    const def = this.buildDef(world);
    if (!s || s.team !== this.team || s.def === def || !world.slotAllows(slot.planet, k, def)) return null;
    const cost = world.changeCost(this.team, s, def);
    return this.res >= cost ? { s, def, cost } : null;
  }

  /** Slot on the current planet where a building would go. */
  buildSlot() {
    const p = this.pusher;
    if (!p) return null;
    // slots are fixed on the planet's surface, so they turn with the planet
    const ang = p.angle + p.slotAt(pdir(p.x, p.y, this.x, this.y)) * p.buildingArc;
    return { planet: p, angle: ang, x: p.x + ldx(p.size / 2, ang), y: p.y + ldy(p.size / 2, ang) };
  }

  /**
   * Build-tree mode: standing on your own building → its two upgrades (and Down sells it for half of everything it
   * cost); on a free spot → the two root buildings; next to anyone else's building → nothing.
   * @returns {{target:any, defs:(import('./data.js').BuildingDef|undefined)[], costs:number[], sell:number}|null}
   */
  treeOptions(/** @type {World} */ world) {
    if (this.state !== 'on_planet' || !this.pusher || this.ship) return null;
    let near = null, nd = this.g.structureRadius;
    for (const s of world.structures) {
      if (s.dead) continue;
      const d = pdist(this.x, this.y, s.x, s.y);
      if (d <= nd) { nd = d; near = s; }
    }
    const B = world.cfg.buildings, find = (n) => B.find((b) => b.name === n);
    if (near && near.team !== this.team) return null;
    if (near) {
      const defs = (BUILD_TREE[near.def.name] || []).map(find);
      return { target: near, defs, costs: defs.map((d) => (d ? d.cost : 0)), sell: Math.floor((near.paid || 0) / 2) };
    }
    const defs = BUILD_TREE.root.map(find);
    return { target: null, defs, costs: defs.map((d) => (d ? world.costOf(this.team, d) : 0)), sell: 0 };
  }

  /** dig_legal_check */
  canBuild(world) {
    if (this.state !== 'on_planet' || !this.pusher || this.ship) return false;
    const def = this.buildDef(world);
    if (this.res < world.costOf(this.team, def)) return false;
    const slot = this.buildSlot();
    if (slot && !world.slotAllows(slot.planet, slot.planet.slotAt(slot.angle), def)) return false;
    for (const s of world.structures) {
      if (pdist(this.x, this.y, s.x, s.y) <= this.g.structureRadius) return false;
    }
    return true;
  }

  /** Step: integrate velocity, stick to the surface, ride ships. */
  step(/** @type {World} */ world) {
    const xr = ldx(this.xSelf, this.imageAngle) + ldx(this.ySelf, this.jumpAngle);
    const yr = ldy(this.xSelf, this.imageAngle) + ldy(this.ySelf, this.jumpAngle);
    this.hspeed = (this.hspeed + this.xVec) * this.g.drag;
    this.vspeed = (this.vspeed + this.yVec) * this.g.drag;
    if (this.hspeed !== 0 || this.vspeed !== 0) this.direction = pdir(0, 0, this.hspeed, this.vspeed);
    this.imageAngle = this.direction + 90;
    this.hspeed -= this.hspeed * this.pushFactor;
    this.vspeed -= this.vspeed * this.pushFactor;

    const pl = this.pusher;
    if (pl && (pl.dx || pl.dy || pl.dAngle)) {
      // ride along with the planet's drift and rotation
      const ox = this.x - (pl.x - pl.dx), oy = this.y - (pl.y - pl.dy);
      const r = Math.hypot(ox, oy), a = pdir(0, 0, ox, oy) + pl.dAngle;
      this.x = pl.x + ldx(r, a); this.y = pl.y + ldy(r, a);
    }
    if (!pl) {
      this.x += xr; this.y += yr;
    } else if (pdist(pl.x, pl.y, this.x, this.y) - pl.size / 2 < 2) {
      const a = pdir(pl.x, pl.y, this.x, this.y);
      this.x = pl.x + ldx(pl.size / 2, a) + xr;
      this.y = pl.y + ldy(pl.size / 2, a) + yr;
    }

    if (this.ship) {
      if (this.ship.dead) { this.ship = null; }
      else {
        this.state = 'on_ship';
        this.x = this.ship.x; this.y = this.ship.y;
        this.hspeed = 0; this.vspeed = 0;
        this.imageAngle = this.ship.angle + 90;
      }
    }
    // GM built-in motion
    this.x += this.hspeed;
    this.y += this.vspeed;

    // keep pilots inside a generous play area (legacy used move_wrap, which teleported them)
    const m = 400;
    if (this.x < -m) { this.x = -m; this.hspeed = Math.abs(this.hspeed); }
    if (this.x > world.W + m) { this.x = world.W + m; this.hspeed = -Math.abs(this.hspeed); }
    if (this.y < -m) { this.y = -m; this.vspeed = Math.abs(this.vspeed); }
    if (this.y > world.H + m) { this.y = world.H + m; this.vspeed = -Math.abs(this.vspeed); }

    // animation state (determine_animation_pilot)
    const prevAnim = this.anim;
    if (this.state === 'on_planet') this.anim = this.selfMoving ? 'run' : 'stand';
    else if (this.state === 'jumping') this.anim = 'jump';
    else if (this.state === 'in_space') this.anim = 'drop';
    if (prevAnim !== this.anim && (this.anim === 'jump' || this.anim === 'drop')) this.animFrame = 0;
    this.animFrame += 0.5;
  }

  get res() { return this.pool ? this.pool.res : this._res; }
  set res(v) { if (this.pool) this.pool.res = v; else this._res = v; }
  get resMax() { return this.pool ? this.pool.resMax : this._resMax; }
  set resMax(v) { if (this.pool) this.pool.resMax = v; else this._resMax = v; }

  /** Alarm 0 every second: add_res. In a shared economy every ally adds their own income to the pool; only the
   * side's first player grows its max (up to resMaxMax for each ally). */
  addRes() {
    const k = this.pool ? this.pool.n : 1;
    if (!this.pool || this.pool.leader === this.team) {
      if (this.resMax < this.g.resMaxStart * k) this.resMax = this.g.resMaxStart * k;
      if (this.resMax >= this.g.resMaxMax * k) this.resMax = this.g.resMaxMax * k; else this.resMax += this.g.resMaxRate * k;
    }
    if (this.res <= this.resMax) this.res += this.resRate;
    if (this.res >= this.resMax) this.res = Math.round(this.resMax);
  }

  /** Power generators still needed for half and for full production (0 when already there). */
  generatorsNeeded(/** @type {World} */ world) {
    const per = world.cfg.buildings.find((b) => b.name === 'generator')?.supply || 3;
    const s = this.resSupply, u = this.resUsage; // u is negative (upkeep)
    return { half: Math.max(0, Math.ceil(-(s + u / 2) / per)), full: Math.max(0, Math.ceil(-(s + u) / per)) };
  }

  /** End step: count_res (income, upkeep, production state), ship repair, planet count. */
  endStep(/** @type {World} */ world) {
    if (--this.resTimer <= 0) { this.resTimer = 60; this.addRes(); }

    this.planets = world.planets.filter((p) => p.team === this.team).length;
    this.resUsage = 0;
    this.resSupply = 0;
    let rate = this.g.resRate;
    // production state from my buildings — or, in a shared economy, from the whole side's
    const mine = this.pool ? world.structures.filter((s) => s.team > 0 && world.allied(s.team, this.team)) : world.structures.filter((s) => s.team === this.team);
    if (true) {
      let supply = 0, usage = 0;
      // buildings switched off for want of a generator on their planet cost nothing
      for (const s of mine) { if (s.def.name === 'generator') supply += s.def.supply; else if (s.powered) usage += s.def.supply; }
      this.resSupply = supply; this.resUsage = usage;
      const was = this.prodState;
      if (mine.length) {
        if (supply + usage / 2 < 0) { this.prodState = 2; this.prodFactor = 2; }
        else if (supply + usage < 0) { this.prodState = 1; this.prodFactor = 2; }
        else { this.prodState = 0; this.prodFactor = 1; }
      }
      if (this.prodState !== was) {
        const need = this.generatorsNeeded(world);
        const gens = (n) => `${n} POWER GENERATOR${n === 1 ? '' : 'S'}`;
        const msg = this.prodState === 2 ? [`PRODUCTION STOPPED! BUILD ${gens(need.half)}`, 'red', 'down']
          : this.prodState === 1 ? [`HALF PRODUCTION: ${gens(need.full)} MORE FOR FULL`, 'yellow', was === 0 ? 'down' : 'up']
            : ['FULL PRODUCTION', 'green', 'up'];
        world.emit({ type: 'message', team: this.team, text: msg[0], color: msg[1], alert: msg[2] });
      }
    }
    for (const s of mine) {
      s.active = s.powered && (this.prodState !== 2 || (s.def.isGun && this.g.towersIgnoreProduction));
      s.prodFactor = this.prodFactor;
      if (s.team !== this.team) continue; // income: only my own buildings (allies add theirs to the pool)
      if (s.def.name === 'generator') rate += s.def.supply;
      else if (s.active) rate += s.def.supply / this.prodFactor;
    }
    this.resRate = rate;
    if (this.res < 0) this.res = 0;

    if (this.ship) this.ship.hp = Math.min(this.ship.def.hp, this.ship.hp + this.ship.def.repairRate * 3);
  }
}
