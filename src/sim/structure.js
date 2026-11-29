// @ts-check
// Port of obj_planet_structure + init_structure / get_vars_b.
import { GAME, STRUCTURE_RADIUS } from './data.js';
import { pdir, pdist, angleDiff } from './gm.js';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./data.js').BuildingDef} BuildingDef */

export class Structure {
  /** @param {BuildingDef} def */
  constructor(id, def, team, planet, angle, x, y) {
    this.id = id;
    this.kind = 'structure';
    this.def = def;
    this.team = team;
    this.planet = planet;
    this.angle = angle; // my_a: outward direction on the planet
    this.x = x; this.y = y;
    this.hp = def.hp;
    this.active = true;
    this.prodFactor = 1;
    this.radius = STRUCTURE_RADIUS;
    this.dead = false;
    // factory
    this.spawnTimer = def.buildUnit ? Math.max(1, Math.floor(def.buildTime / 10)) : 0;
    // gun
    this.gunDir = angle;
    this.aimDir = angle;
    this.tar = null;
    this.shootFlag = false;
    this.targetTimer = GAME.hitTestInterval;
    this.fireTimer = def.fireRate;
  }

  alarms(/** @type {World} */ world) {
    const d = this.def;
    if (d.buildUnit && --this.spawnTimer <= 0) {
      if (this.active) {
        world.spawnShip(d.buildUnit, this.team, this.x, this.y, this, true);
        this.spawnTimer = d.buildTime * this.prodFactor;
      } else {
        this.spawnTimer = d.buildTime;
      }
    }
    if (d.isGun) {
      if (--this.targetTimer <= 0) {
        this.targetTimer = GAME.hitTestInterval;
        this.shootFlag = false;
        if (!this.tar || this.tar.dead) this.tar = world.findEnemy(this, d.targets, d.radarRange);
        if (this.tar && !this.tar.dead) {
          if (pdist(this.x, this.y, this.tar.x, this.tar.y) > d.radarRange) this.tar = null;
          else { this.aimDir = pdir(this.x, this.y, this.tar.x, this.tar.y); this.shootFlag = true; }
        }
      }
      if (--this.fireTimer <= 0) {
        if (this.shootFlag) world.shoot(this, this.aimDir);
        this.fireTimer = d.fireRate * this.prodFactor;
      }
      // visual gun turn (was in the draw event)
      this.gunDir += angleDiff(this.gunDir, this.aimDir) / 3;
    }
  }

  endStep(/** @type {World} */ world) {
    if (this.hp <= 0) world.killStructure(this);
  }
}
