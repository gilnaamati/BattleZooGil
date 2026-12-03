// @ts-check
// Port of obj_u_ship_01 + init_ship / apply_controls / set_move_ship / ai_* scripts.
import { ldx, ldy, pdir, pdist, compareAngles } from './gm.js?v=b292873';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./pilot.js').Pilot} Pilot */

/** px/frame a charging bomber may drift at and still count as standing still */
const CREEP = 0.6;

export class Ship {
  /** @param {string} type */
  /** @param {import('./data.js').Config} cfg */
  constructor(id, type, team, x, y, creator, cfg) {
    const d = cfg.ships[type];
    this.g = cfg.game;
    this.id = id;
    this.kind = 'ship';
    this.def = d;
    this.team = team;
    this.x = x; this.y = y;
    this.angle = 0; // image_angle
    this.direction = 0; // movement direction (only updated while thrusting)
    this.speed = 0;
    this.tSpeed = 0;
    this.hp = d.hp;
    this.maxSpeed = d.maxSpeed;
    this.turnMax = d.turnMax;
    this.loaded = d.maxLoaded;
    this.state = 'ready';
    /** @type {any} */
    this.tar = null;
    this.xPatrol = 0; this.yPatrol = 0;
    /** @type {any} */
    this.creator = creator;
    /** @type {Pilot|null} */
    this.pilotRef = null;
    this.ctl = { up: false, down: false, left: false, right: false, shoot: false };
    this.fireTimer = 1;
    this.patrolTimer = d.patrolRate;
    this.buildTimer = d.buildRate > 0 ? d.buildRate : 0;
    this.lifeTimer = d.lifespan;
    this.inAura = false; // inside its pilot's aura this frame (see World.updateAuras)
    this.dead = false;
    this.explodeOnDeath = true;
    this.radius = d.radius;
    // bombers (def.chargeFrames > 0): stop, open the mouth and charge before each shot
    this.charge = 0; // frames charged so far
    this.chargeNeed = d.chargeFrames; // frames this shot needs (shorter when re-aiming at the same target)
    /** @type {any} */
    this.chargeTar = null; // the target the charge is for
    this.charging = false; // mouth open (drawn), in the firing band
    this.recoil = 0; // frames left gliding back after a shot
    this.inBand = false; // reached the middle of the firing band (holds there until pushed past its far edge)
  }

  /** charge progress 0..1 while the mouth is open, -1 otherwise (for drawing) */
  get chargeShown() { return this.charging ? Math.min(1, this.charge / Math.max(1, this.chargeNeed)) : -1; }

  /** Begin step: AI state machine or player controls. */
  beginStep(/** @type {World} */ world) {
    this.ctl = { up: false, down: false, left: false, right: false, shoot: false };
    const pilot = this.pilotRef;
    if (pilot) {
      this.maxSpeed = this.def.maxSpeed * this.g.playerSpeedFactor;
      this.turnMax = this.def.turnMax * this.g.playerTurnFactor;
      const c = pilot.ctl;
      const raw = pilot.in;
      if (Math.hypot(raw.sx, raw.sy) > 0.5) {
        // analog: point the stick where you want to fly
        const stickAngle = pdir(0, 0, raw.sx, raw.sy);
        const d = compareAngles(stickAngle, this.angle);
        this.ctl.up = true;
        if (d > 5) this.ctl.right = true; else if (d < -5) this.ctl.left = true;
      } else {
        this.ctl.up = c.up; this.ctl.down = c.down; this.ctl.left = c.left; this.ctl.right = c.right;
      }
      if (pilot.pressed.shoot && this.loaded > 0) { world.shoot(this); this.loaded--; }
    } else {
      this.maxSpeed = this.def.maxSpeed;
      this.turnMax = this.def.turnMax;
      // a target that slipped into (or behind) a nebula is lost
      if (this.state === 'attacking' && this.tar && this.tar.kind === 'ship' && !world.canSee(this, this.tar)) { this.tar = null; this.state = 'ready'; }
      switch (this.state) {
        case 'ready': this.aiReady(world); break;
        case 'attacking': this.aiAttack(world); break;
        case 'patrolling': this.aiPatrol(world); break;
        case 'following': this.aiFollow(world); break;
        case 'picking_up': this.aiPickup(world); break;
      }
    }
    if (world.nebulae.length && world.inNebula(this.x, this.y)) this.maxSpeed *= this.g.nebulaShipSpeed; // slow inside a nebula
    if (world.outsideArena(this.x, this.y, this.g.roomMinWrap)) this.hp = -100;
  }

  /** Alarms (fire / patrol / carrier build / lifespan). */
  alarms(/** @type {World} */ world) {
    // the aura speeds up the fire timer (fractional, so +10 % really is +10 %)
    this.fireTimer -= this.inAura ? 1 + this.g.auraFireRateBonus : 1;
    if (this.fireTimer <= 0) {
      this.fireTimer = Math.max(this.fireTimer + this.def.fireRate, 0.5);
      if (this.loaded < this.def.maxLoaded) this.loaded++;
      if (!this.pilotRef && this.ctl.shoot && this.loaded > 0) { world.shoot(this); this.loaded--; }
    }
    if (--this.patrolTimer <= 0) { this.patrolTimer = this.def.patrolRate; this.state = 'ready'; }
    if (this.def.buildRate > 0 && --this.buildTimer <= 0) {
      this.buildTimer = this.def.buildRate;
      if (this.def.buildUnit) world.spawnShip(this.def.buildUnit, this.team, this.x, this.y, this);
    }
    if (!(this.inAura && this.g.auraStopsAgeing) && --this.lifeTimer <= 0) {
      if (!this.pilotRef && this.hp > 0) { this.explodeOnDeath = false; this.hp = -1000; }
      else this.lifeTimer = Math.floor(this.def.lifespan / 3);
    }
  }

  /** Step: apply_controls + set_move_ship, then GM motion. */
  step() {
    const d = this.def;
    const c = this.ctl;
    if (c.up) { this.speed += d.accel; this.direction = this.angle; }
    if (c.down) { this.speed -= d.accel; this.direction = this.angle; }
    if (c.left) { this.tSpeed += d.turnAccel; if (this.tSpeed > 0) this.tSpeed += this.tSpeed * 0.5; }
    if (c.right) { this.tSpeed -= d.turnAccel; if (this.tSpeed < 0) this.tSpeed += this.tSpeed * 0.5; }

    this.angle += this.tSpeed;
    this.tSpeed *= this.g.turnDrag;
    if (this.tSpeed > this.turnMax) this.tSpeed = this.turnMax;
    if (this.tSpeed < -this.turnMax) this.tSpeed = -this.turnMax;
    if (Math.abs(this.speed) < this.g.minSpeed) this.speed = 0; else this.speed *= this.g.drag;
    if (this.speed > this.maxSpeed) this.speed = this.maxSpeed;
    if (this.speed < -this.maxSpeed) this.speed = -this.maxSpeed;
    this.angle = ((this.angle % 360) + 360) % 360;

    this.x += ldx(this.speed, this.direction);
    this.y += ldy(this.speed, this.direction);
  }

  endStep(/** @type {World} */ world) {
    if (this.hp < this.def.hp && this.hp > 0) this.hp = Math.min(this.def.hp, this.hp + this.def.repairRate);
    if (this.hp <= 0) world.killShip(this);
  }

  // ---------------- AI ----------------
  captain(world) { return world.pilots.find((p) => p.team === this.team) || null; }

  steerTo(tx, ty, threshold) {
    const a = pdir(this.x, this.y, tx, ty);
    const diff = compareAngles(this.angle, a);
    if (diff > threshold) this.ctl.left = true;
    else if (diff < -threshold) this.ctl.right = true;
    return { diff, dist: pdist(this.x, this.y, tx, ty) };
  }

  aiReady(world) {
    this.xPatrol = 0; this.yPatrol = 0;
    const tar = world.findEnemy(this, this.def.targets, this.def.radarRange, this.def.prefer);
    if (!tar) this.state = 'patrolling';
    else { this.state = 'attacking'; this.tar = tar; }
  }

  aiAttack(world) {
    if (this.def.chargeFrames > 0) { this.aiCharge(world); return; }
    const tar = this.tar;
    if (tar && !tar.dead) {
      const { diff, dist } = this.steerTo(tar.x, tar.y, this.def.turnAccel / 3);
      if (Math.abs(diff) < 5) this.ctl.up = true;
      if (dist < this.def.stopDistance) this.ctl.up = false;
      this.ctl.down = dist < this.def.stopDistance / 2;
      // legacy quirk kept: "diff < 10" is not abs(), so ships also fire when the target is off to one side
      this.ctl.shoot = dist < this.def.stopDistance * 2 && diff < 10;
      if (dist > this.def.radarRange || tar.hp <= 0 || world.allied(tar.team, this.team)) this.state = 'ready';
    } else {
      this.state = 'ready';
    }
    if (this.checkPickup(world) && !this.ctl.shoot) this.state = 'picking_up';
  }

  /**
   * Bombers: fly into the firing band (fireBandMin..fireBandMax from the target), stop, face it and charge; the charge
   * only grows while the bird is still. A new target needs chargeFrames, another shot at the same one reaimFrames.
   * Each shot kicks the bird back (recoilSpeed, gliding for recoilFrames) — it stays in the band unless it was near the
   * far edge, then it flies back in. Leaving the band pauses the charge, a new target restarts it.
   */
  aiCharge(world) {
    const d = this.def, tar = this.tar;
    this.charging = false;
    if (!tar || tar.dead || tar.hp <= 0 || world.allied(tar.team, this.team)) { this.state = 'ready'; return; }
    if (tar !== this.chargeTar) { this.chargeTar = tar; this.charge = 0; this.chargeNeed = d.chargeFrames; }
    const { diff, dist } = this.steerTo(tar.x, tar.y, d.turnAccel / 3);
    if (dist > d.radarRange) { this.state = 'ready'; return; }
    if (this.recoil > 0) { this.recoil--; return; } // thrown back by the shot: glide
    // fly in to the middle of the band; once there, hold anywhere inside it (so the recoil doesn't push it out)
    if (dist > d.fireBandMax) this.inBand = false;
    if (!this.inBand && dist <= (d.fireBandMin + d.fireBandMax) / 2) this.inBand = true;
    if (!this.inBand) {
      if (Math.abs(diff) < 5) this.ctl.up = true;
    } else if (dist < d.fireBandMin) {
      if (Math.abs(diff) < 30) this.ctl.down = true; // back off, still facing it
    } else {
      // in the band: keep facing the target and hover; drift back towards the middle at a creep (so recoils don't
      // add up), otherwise brake. Creeping still counts as standing still for the charge.
      const mid = (d.fireBandMin + d.fireBandMax) / 2;
      const want = dist > mid + 15 && Math.abs(diff) < 10 ? CREEP : 0;
      const dv = want - this.speed;
      this.speed += Math.sign(dv) * Math.min(Math.abs(dv), d.accel);
      this.direction = this.angle;
      this.charging = true;
      if (Math.abs(this.speed) <= CREEP + 0.05 && Math.abs(diff) < 6) this.charge += this.inAura ? 1 + this.g.auraFireRateBonus : 1;
      if (this.charge >= this.chargeNeed) {
        world.shoot(this);
        this.charge = 0;
        this.chargeNeed = d.reaimFrames;
        this.speed = -d.recoilSpeed; this.direction = this.angle;
        this.recoil = d.recoilFrames;
        this.charging = false;
        world.emit({ type: 'sound', name: 'shoot', x: this.x, y: this.y, vol: 0.8 });
      }
    }
    if (this.checkPickup(world)) this.state = 'picking_up';
  }

  aiPatrol(world) {
    if (this.xPatrol === 0 && this.yPatrol === 0) {
      let origin = this.creator && !this.creator.dead ? this.creator : this;
      if (origin.x >= world.W || origin.x <= 0 || origin.y >= world.H || origin.y <= 0) origin = this;
      for (let i = 0; i < 5; i++) {
        const a = world.rng.random(360);
        const d = world.rng.random(this.def.patrolRange);
        this.xPatrol = origin.x + ldx(d, a);
        this.yPatrol = origin.y + ldy(d, a);
        if (this.xPatrol > 0 && this.xPatrol < world.W && this.yPatrol > 0 && this.yPatrol < world.H) break;
      }
    }
    const { diff, dist } = this.steerTo(this.xPatrol, this.yPatrol, this.def.turnAccel);
    if (Math.abs(diff) < 5) this.ctl.up = true;
    if (dist < this.def.stopDistance) { this.ctl.up = false; this.state = 'ready'; }
    if (this.checkFollow(world)) this.state = 'following';
    if (this.checkPickup(world)) this.state = 'picking_up';
  }

  aiFollow(world) {
    const cap = this.captain(world);
    if (!cap) { this.state = 'ready'; return; }
    const { diff } = this.steerTo(cap.x, cap.y, this.def.turnAccel);
    if (Math.abs(diff) < 5) this.ctl.up = true;
    if (!this.checkFollow(world)) { this.ctl.up = false; this.state = 'ready'; }
  }

  /** Fly to the pilot who called me: aim where they will be, and brake near them so I don't overshoot. */
  aiPickup(world) {
    const cap = this.captain(world);
    if (!cap || !this.checkPickup(world)) { this.state = 'ready'; return; }
    const d = this.def;
    const dist0 = pdist(this.x, this.y, cap.x, cap.y);
    const closing = Math.max(2, this.speed + Math.hypot(cap.hspeed, cap.vspeed));
    const t = Math.min(30, dist0 / closing); // lead: where the pilot will be when we meet
    const tx = cap.x + cap.hspeed * t, ty = cap.y + cap.vspeed * t;
    const { diff, dist } = this.steerTo(tx, ty, d.turnAccel);
    const stop = (this.speed * this.speed) / (2 * Math.max(0.05, d.accel)) + 40; // braking distance + margin
    const slowFor = Math.abs(diff) > 45 && this.speed > 2; // slow down to turn tighter
    if ((dist < stop || slowFor) && this.speed > 1.5) this.ctl.down = true;
    else if (Math.abs(diff) < 15 && this.speed < d.maxSpeed) this.ctl.up = true;
  }

  /** ai_check_follow: my captain is flying a ship fast nearby -> escort it */
  checkFollow(world) {
    const cap = this.captain(world);
    return !!(cap && cap.ship && cap.ship !== this && pdist(cap.x, cap.y, this.x, this.y) < this.g.followOrderRange && cap.ship.speed > 1);
  }

  /** ai_check_pickup: my captain floats in space holding Up -> come and get him */
  checkPickup(world) {
    const cap = this.captain(world);
    return !!(cap && cap.callShip === this && !cap.ship && cap.ctl && cap.ctl.up);
  }
}
