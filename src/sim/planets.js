// @ts-check
// Map generation.
// 2 players: port of create_planets.gml (8 random planets on the right half, mirrored to the left).
// 3-8 players: the same idea with rotational symmetry — planets are generated in one wedge and copied
// to every player's wedge, so every player starts with an identical neighbourhood.
import { GAME } from './data.js';
import { pdist, ldx, ldy } from './gm.js';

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
    this.team = 0; // 0 neutral, 1..8 owner, -1 contested
    this.mass = GAME.planetMass;
    this.range = GAME.planetRange;
    this.pushRange = GAME.planetPushRange;
    this.frame = Math.floor(rng.random(3));
    this.angle = rng.random(360);
  }
}

/**
 * @param {Rng} rng
 * @param {()=>number} nextId
 * @param {number} players
 * @returns {{planets:Planet[], W:number, H:number, spawns:{x:number,y:number}[], winNumber:number}}
 */
export function createMap(rng, nextId, players) {
  if (players <= 2) return createDuelMap(rng, nextId);
  return createRadialMap(rng, nextId, players);
}

function createDuelMap(rng, nextId) {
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
  return {
    planets: [...right, ...left], W, H,
    spawns: [{ x: W * 0.4, y: H / 2 }, { x: W * 0.6, y: H / 2 }],
    winNumber: GAME.winNumber,
  };
}

function createRadialMap(rng, nextId, n) {
  const perPlayer = GAME.planetsPerPlayerRadial;
  // radius chosen so the total planet area per player stays close to the duel map
  const R = 1500 + 450 * n;
  const W = 2 * R + 600, H = W;
  const cx = W / 2, cy = H / 2;
  const wedge = 360 / n;
  const dMin = GAME.planetsMinSpace;
  const bAvg = GAME.buildingSpots / GAME.planetsPerSide;
  /** @type {{x:number,y:number,size:number,mb:number}[]} */
  const placed = [];
  /** @type {Planet[]} */
  const planets = [];

  const fits = (x, y, size, relax) => {
    if (Math.hypot(x - cx, y - cy) + size / 2 > R) return false;
    for (const p of placed) if (pdist(x, y, p.x, p.y) - size / 2 - p.size / 2 < dMin * relax) return false;
    return true;
  };

  for (let i = 0; i < perPlayer; i++) {
    const dev = Math.round(rng.random(GAME.buildingPDev));
    const mb = i % 2 === 0 ? bAvg + dev : bAvg - dev;
    const size = (mb * GAME.buildingCirc) / Math.PI;
    for (let attempt = 0; attempt < 4000; attempt++) {
      const relax = attempt > 2000 ? 0.4 : 1;
      const a = rng.random(wedge);
      const r = 350 + size / 2 + rng.random(R - 350 - size);
      const copies = [];
      let ok = true;
      for (let k = 0; k < n && ok; k++) {
        const x = cx + ldx(r, a + k * wedge), y = cy + ldy(r, a + k * wedge);
        if (!fits(x, y, size, relax)) ok = false;
        // copies of the same planet must not overlap each other either
        for (const c of copies) if (pdist(x, y, c.x, c.y) - size < dMin * relax) ok = false;
        copies.push({ x, y, size, mb });
      }
      if (ok) { placed.push(...copies); break; }
    }
  }
  for (const p of placed) planets.push(new Planet(nextId(), p.x, p.y, p.size, p.mb, rng));
  const spawns = [];
  for (let k = 0; k < n; k++) spawns.push({ x: cx + ldx(R * 0.55, k * wedge + wedge / 2), y: cy + ldy(R * 0.55, k * wedge + wedge / 2) });
  const winNumber = Math.ceil(planets.length * GAME.winShareRadial);
  return { planets, W, H, spawns, winNumber };
}
