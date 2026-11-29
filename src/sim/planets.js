// @ts-check
// Port of create_planets.gml + init_planet.gml: 8 random planets on the right half, mirrored to the left.
import { GAME } from './data.js';
import { pdist } from './gm.js';

/** @typedef {import('./gm.js').Rng} Rng */

export class Planet {
  constructor(id, x, y, size, maxBuilding, rng) {
    this.id = id;
    this.kind = 'planet';
    this.x = x;
    this.y = y;
    this.size = size; // diameter
    this.maxBuilding = maxBuilding;
    this.buildingArc = 360 / maxBuilding;
    this.team = 0; // 0 neutral, 1/2 owner, 3 contested
    this.mass = GAME.planetMass;
    this.range = GAME.planetRange;
    this.pushRange = GAME.planetPushRange;
    this.frame = Math.floor(rng.random(3));
    this.angle = rng.random(360);
  }
}

/** @param {Rng} rng @returns {Planet[]} */
export function createPlanets(rng, nextId) {
  const W = GAME.arenaWidth, H = GAME.arenaHeight;
  const perSide = GAME.planetsPerSide;
  const bAvg = GAME.buildingSpots / perSide;
  const dMin = GAME.planetsMinSpace;
  const rCenter = W / 2;
  /** @type {Planet[]} */
  const right = [];

  const place = (maxBuilding) => {
    const size = (maxBuilding * GAME.buildingCirc) / Math.PI;
    for (let attempt = 0; ; attempt++) {
      const px = dMin / 4 + rCenter + size / 2 + Math.round(rng.random(W / 2 - dMin / 2 - size / 2));
      const py = size / 2 + Math.round(rng.random(H - dMin / 2 - size / 2));
      let dist = Infinity;
      for (const p of right) dist = Math.min(dist, pdist(px, py, p.x, p.y) - size / 2 - p.size / 2);
      // legacy loops forever; we relax the spacing after many attempts so generation always ends
      if (dist >= dMin * (attempt > 2000 ? 0.3 : 1)) {
        right.push(new Planet(nextId(), px, py, size, maxBuilding, rng));
        return;
      }
    }
  };

  for (let i = 0; i < perSide; i += 2) {
    const dev = Math.round(rng.random(GAME.buildingPDev));
    place(bAvg + dev);
    place(bAvg - dev);
  }
  const left = right.map((p) => new Planet(nextId(), rCenter - (p.x - rCenter), p.y, p.size, p.maxBuilding, rng));
  return [...right, ...left];
}
