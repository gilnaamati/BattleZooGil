// @ts-check
// Port of obj_planet_structure + init_structure / get_vars_b.
import { STRUCTURE_RADIUS } from './data.js?v=25bf874';
import { pdir, pdist, angleDiff } from './gm.js?v=25bf874';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./data.js').BuildingDef} BuildingDef */

export class Structure {
  /** @param {BuildingDef} def */
  constructor(id, def, team, planet, angle, x, y, g) {
    this.g = g;
    this.id = id;
    this.kind = 'structure';
    this.def = def;
    this.team = team;
    this.planet = planet;
    this.angle = angle; // my_a: outward direction on the planet
    this.relAngle = angle - planet.angle; // fixed position on the (rotating) planet
    this.x = x; this.y = y;
    this.hp = def.hp;
    this.active = true;
    this.powered = true; // needGenerator: a generator of my side stands on this planet (World.updatePower)
    this.prodFactor = 1;
    this.clock = 0; // own production clock 0..1 (factories: next ship, towers: next shot), starts when built
    this.paid = 0; // energy paid for it, including the buildings it was upgraded from (build-tree mode: sell for half)
    this.radius = STRUCTURE_RADIUS;
    this.dead = false;
    // factory
    this.spawnTimer = def.buildUnit ? Math.max(1, Math.floor(def.buildTime / 10)) : 0;
    // gun
    this.gunDir = angle;
    this.aimDir = angle;
    this.tar = null;
    this.shootFlag = false;
    this.targetTimer = this.g.hitTestInterval;
    this.fireTimer = def.fireRate;
  }

  alarms(/** @type {World} */ world) {
    const d = this.def;
    // Spawning / firing is driven by the team-wide production clock (World.tickProduction).
    if (d.isGun) {
      if (!this.powered) { this.shootFlag = false; this.tar = null; return; }
      if (--this.targetTimer <= 0) {
        this.targetTimer = this.g.hitTestInterval;
        this.shootFlag = false;
        if (!this.tar || this.tar.dead) this.tar = world.findEnemy(this, d.targets, d.radarRange);
        if (this.tar && !this.tar.dead) {
          if (pdist(this.x, this.y, this.tar.x, this.tar.y) > d.radarRange || (this.tar.kind === 'ship' && !world.canSee(this, this.tar))) this.tar = null;
          else { this.aimDir = pdir(this.x, this.y, this.tar.x, this.tar.y); this.shootFlag = true; }
        }
      }
      // visual gun turn (was in the draw event)
      this.gunDir += angleDiff(this.gunDir, this.aimDir) / 3;
    }
  }

  /** Follow the planet's drift and rotation. */
  followPlanet() {
    const p = this.planet;
    this.angle = p.angle + this.relAngle;
    this.x = p.x + Math.cos(this.angle * Math.PI / 180) * p.size / 2;
    this.y = p.y - Math.sin(this.angle * Math.PI / 180) * p.size / 2;
  }

  /** Called when this building type's production clock completes a cycle. */
  produce(/** @type {World} */ world) {
    if (this.def.buildUnit) world.spawnShip(this.def.buildUnit, this.team, this.x, this.y, this, true);
    else if (this.def.isGun && this.shootFlag) world.shoot(this, this.aimDir);
  }

  endStep(/** @type {World} */ world) {
    if (this.hp <= 0) world.killStructure(this);
  }
}
