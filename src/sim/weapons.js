// @ts-check
// Port of obj_u_bullet_01, obj_missile, obj_laser and obj_explosion (damage part).
import { GAME } from './data.js';
import { ldx, ldy, pdir, pdist, compareAngles } from './gm.js';

/** @typedef {import('./world.js').World} World */
/** @typedef {import('./data.js').BulletDef} BulletDef */

export class Projectile {
  /** @param {BulletDef} def */
  constructor(id, def, team, x, y, direction, speed, source) {
    this.id = id;
    this.kind = def.type; // 'bullet' | 'missile' | 'laser'
    this.def = def;
    this.team = team;
    this.x = x; this.y = y;
    this.direction = direction;
    this.speed = speed;
    this.source = source;
    this.life = def.lifespan;
    this.hitTimer = GAME.hitTestInterval;
    this.dead = false;
    this.wiggle = 0; // laser visual jitter
  }

  step(/** @type {World} */ world) {
    const d = this.def;
    if (d.type === 'laser') {
      const s = this.source;
      if (!s || s.dead) { this.dead = true; return; }
      this.x = s.x; this.y = s.y;
      this.direction = s.angle;
      this.wiggle = world.rng.random(d.wiggle * 2) - d.wiggle;
      const spread = d.spread;
      for (const e of world.enemiesOf(d.targets)) {
        if (e.team === this.team) continue;
        if (pdist(e.x, e.y, this.x, this.y) < d.laserRange) {
          const a = pdir(this.x, this.y, e.x, e.y);
          if (Math.abs(compareAngles(a, this.direction)) < spread / 2) e.hp -= d.damage;
        }
      }
    } else {
      this.x += ldx(this.speed, this.direction);
      this.y += ldy(this.speed, this.direction);
      if (--this.hitTimer <= 0) {
        this.hitTimer = GAME.hitTestInterval;
        const hit = world.nearestEnemyInRadius(this, d.targets, d.radius);
        if (hit) {
          if (d.type === 'missile') {
            world.addBlast(this.x, this.y, this.team, d.targets, d.damage, d.explosionSize, d.explosionTime);
          } else {
            hit.hp -= d.damage;
            world.emit({ type: 'hit', x: this.x, y: this.y, vx: ldx(hit.speed || 0, hit.direction || 0), vy: ldy(hit.speed || 0, hit.direction || 0) });
          }
          this.dead = true;
        }
      }
    }
    if (--this.life <= 0) this.dead = true;
  }
}

/** Missile explosion: damages every enemy (of the given target class) inside radius, every frame. */
export class Blast {
  constructor(x, y, team, targets, damage, radius, life) {
    this.x = x; this.y = y; this.team = team; this.targets = targets;
    this.damage = damage; this.radius = radius; this.life = life; this.dead = false;
  }
  step(/** @type {World} */ world) {
    // Legacy damaged friend and foe alike; we only hurt enemies (the team field was set but unused).
    for (const e of world.enemiesOf(this.targets)) {
      if (e.team !== this.team && pdist(e.x, e.y, this.x, this.y) < this.radius) e.hp -= this.damage;
    }
    if (--this.life <= 0) this.dead = true;
  }
}
