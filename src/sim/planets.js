// @ts-check
// Map generation.
// 'classic' (2 players): port of create_planets.gml — 8 random planets on the right half, mirrored left.
// 'random' (any number of players): every player gets a rectangular area of random size. The areas are
// arranged in rows to form one rectangular map with rounded corners. Each area gets the same number of
// building spots, split over a random number of randomly placed planets, so maps are fair but never
// symmetrical. A player joining mid-game adds one more area as a strip along the right or bottom edge.
import { pdist, ldx, ldy } from './gm.js';

/** @typedef {import('./gm.js').Rng} Rng */
/** @typedef {import('./data.js').Config} Config */
/** @typedef {{x:number,y:number,w:number,h:number}} Rect */

export class Planet {
  constructor(id, x, y, size, maxBuilding, rng, g) {
    this.id = id;
    this.kind = 'planet';
    this.x = x;
    this.y = y;
    this.size = size; // diameter
    this.maxBuilding = maxBuilding;
    this.buildingArc = 360 / maxBuilding;
    this.team = 0; // 0 neutral, 1..8 owner, -1 contested
    this.mass = g.planetMass;
    this.range = g.planetRange;
    this.pushRange = g.planetPushRange;
    this.frame = Math.floor(rng.random(3));
    this.angle = rng.random(360);
    // slow drift and spin (see World.movePlanets)
    this.vx = 0; this.vy = 0;
    this.rotSpeed = (rng.random(2) - 1) * g.planetRotationMax;
    this.dx = 0; this.dy = 0; this.dAngle = 0; // movement during the last frame (pilots ride along)
  }
}

const sizeFor = (spots, g) => (spots * g.buildingCirc) / Math.PI;
const randRange = (rng, a, b) => a + rng.random(Math.max(0, b - a));
const randInt = (rng, a, b) => Math.floor(randRange(rng, a, b + 1 - 1e-9));

/**
 * Signed distance from (x,y) to the edge of a rounded rectangle (negative inside) and the outward normal.
 * @returns {{d:number, nx:number, ny:number}}
 */
export function roundedRectSdf(x, y, W, H, R) {
  R = Math.max(0, Math.min(R, W / 2, H / 2));
  const cx = Math.min(Math.max(x, R), W - R), cy = Math.min(Math.max(y, R), H - R);
  // inside the "cross" (not in a corner region): plain rectangle distance
  if ((x >= R && x <= W - R) || (y >= R && y <= H - R)) {
    const dl = -x, dr = x - W, dt = -y, db = y - H;
    const d = Math.max(dl, dr, dt, db);
    if (d === dl) return { d, nx: -1, ny: 0 };
    if (d === dr) return { d, nx: 1, ny: 0 };
    if (d === dt) return { d, nx: 0, ny: -1 };
    return { d, nx: 0, ny: 1 };
  }
  const ox = x - cx, oy = y - cy, len = Math.hypot(ox, oy) || 1;
  return { d: len - R, nx: ox / len, ny: oy / len };
}

/**
 * @param {Rng} rng @param {()=>number} nextId @param {number} players @param {Config} cfg
 * @param {'classic'|'random'} style
 */
export function createMap(rng, nextId, players, cfg, style) {
  if (style === 'classic' && players <= 2) return createClassicMap(rng, nextId, cfg);
  return createRandomMap(rng, nextId, players, cfg);
}

function createClassicMap(rng, nextId, cfg) {
  const g = cfg.game;
  const W = g.arenaWidth, H = g.arenaHeight;
  const perSide = g.planetsPerSide;
  const bAvg = g.buildingSpots / perSide;
  const dMin = g.planetsMinSpace;
  const rCenter = W / 2;
  /** @type {Planet[]} */
  const right = [];

  const place = (maxBuilding) => {
    const size = sizeFor(maxBuilding, g);
    for (let attempt = 0; ; attempt++) {
      const px = dMin / 4 + rCenter + size / 2 + Math.round(rng.random(W / 2 - dMin / 2 - size / 2));
      const py = size / 2 + Math.round(rng.random(H - dMin / 2 - size / 2));
      let dist = Infinity;
      for (const p of right) dist = Math.min(dist, pdist(px, py, p.x, p.y) - size / 2 - p.size / 2);
      // legacy loops forever; we relax the spacing after many attempts so generation always ends
      if (dist >= dMin * (attempt > 2000 ? 0.3 : 1)) {
        right.push(new Planet(nextId(), px, py, size, maxBuilding, rng, g));
        return;
      }
    }
  };

  for (let i = 0; i < perSide; i += 2) {
    const dev = Math.round(rng.random(g.buildingPDev));
    place(bAvg + dev);
    place(bAvg - dev);
  }
  const left = right.map((p) => new Planet(nextId(), rCenter - (p.x - rCenter), p.y, p.size, p.maxBuilding, rng, g));
  return {
    style: 'classic', planets: [...right, ...left], W, H, cornerR: 0,
    areas: [{ x: W / 2, y: 0, w: W / 2, h: H }, { x: 0, y: 0, w: W / 2, h: H }],
    spawns: [{ x: W * 0.4, y: H / 2 }, { x: W * 0.6, y: H / 2 }],
    winNumber: g.winNumber,
  };
}

/** Pick rows x cols for n areas: few empty cells, overall shape close to the preferred aspect. */
function chooseGrid(n, avgW, avgH, aspect) {
  let best = { rows: 1, cols: n }, bestScore = Infinity;
  for (let rows = 1; rows <= n; rows++) {
    const cols = Math.ceil(n / rows);
    if ((rows - 1) * cols >= n) continue; // an entirely empty row
    const empty = rows * cols - n;
    const score = empty * 0.8 + Math.abs(Math.log((cols * avgW) / (rows * avgH) / aspect));
    if (score < bestScore) { bestScore = score; best = { rows, cols }; }
  }
  return best;
}

function createRandomMap(rng, nextId, players, cfg) {
  const g = cfg.game;
  const avgW = (g.areaWidthMin + g.areaWidthMax) / 2, avgH = (g.areaHeightMin + g.areaHeightMax) / 2;
  const { rows, cols } = chooseGrid(players, avgW, avgH, g.mapAspect);
  const sizes = [];
  for (let i = 0; i < players; i++) sizes.push({ w: randRange(rng, g.areaWidthMin, g.areaWidthMax), h: randRange(rng, g.areaHeightMin, g.areaHeightMax) });

  // rows of areas; each row as tall as its tallest area, rows narrower than the map are stretched to fill it
  const rowsOf = [];
  for (let r = 0; r < rows; r++) rowsOf.push(sizes.slice(r * cols, (r + 1) * cols));
  const W = Math.round(Math.max(...rowsOf.map((row) => row.reduce((a, c) => a + c.w, 0))));
  /** @type {Rect[]} */
  const areas = [];
  let y = 0;
  for (const row of rowsOf) {
    if (!row.length) continue;
    const rowH = Math.round(Math.max(...row.map((c) => c.h)));
    const total = row.reduce((a, c) => a + c.w, 0);
    let x = 0;
    for (const c of row) {
      const w = (c.w / total) * W;
      areas.push({ x, y, w, h: rowH });
      x += w;
    }
    y += rowH;
  }
  // shuffle which player gets which area so team 1 isn't always top-left
  for (let i = areas.length - 1; i > 0; i--) { const j = Math.floor(rng.random(i + 1)); [areas[i], areas[j]] = [areas[j], areas[i]]; }
  const H = y;
  const map = { style: 'random', planets: /** @type {Planet[]} */ ([]), W, H, cornerR: g.mapCornerRadius, areas, spawns: [], winNumber: 0 };
  for (const a of areas) map.spawns.push(populateArea(rng, nextId, cfg, map, a));
  map.winNumber = Math.max(1, Math.ceil(map.planets.length * g.winShareRandom));
  return map;
}

/** Split a player's building spots over a random number of planets. */
function splitSpots(rng, g) {
  const total = g.spotsPerPlayer;
  const lo = Math.max(1, g.spotsPerPlanetMin), hi = Math.max(lo, g.spotsPerPlanetMax);
  let k = randInt(rng, g.planetsPerPlayerMin, Math.max(g.planetsPerPlayerMin, g.planetsPerPlayerMax));
  k = Math.max(Math.ceil(total / hi), Math.min(k, Math.floor(total / lo))); // keep it feasible
  k = Math.max(1, k);
  const spots = new Array(k).fill(Math.min(lo, Math.floor(total / k)));
  let left = total - spots.reduce((a, b) => a + b, 0);
  let guard = 10000;
  while (left > 0 && guard-- > 0) {
    const i = Math.floor(rng.random(k));
    if (spots[i] < hi) { spots[i]++; left--; }
  }
  return spots.sort((a, b) => b - a); // place big planets first
}

/**
 * Generate one player's planets inside area `a` of `map` (mutates map.planets). Returns the spawn point.
 * @param {Rect} a
 */
export function populateArea(rng, nextId, cfg, map, a) {
  const g = cfg.game;
  /** @type {Planet[]} */
  const mine = [];
  for (const n of splitSpots(rng, g)) {
    const size = sizeFor(n, g);
    let placed = null;
    for (let attempt = 0; attempt < 3000 && !placed; attempt++) {
      const relax = attempt < 1500 ? 1 : attempt < 2500 ? 0.6 : 0.3;
      const m = size / 2 + Math.min(g.planetsMinSpace / 2, g.edgeMinSpace) * relax;
      if (a.w < 2 * m || a.h < 2 * m) break;
      const x = a.x + m + rng.random(a.w - 2 * m), y = a.y + m + rng.random(a.h - 2 * m);
      if (roundedRectSdf(x, y, map.W, map.H, map.cornerR).d > -(size / 2 + g.edgeMinSpace * relax)) continue;
      let ok = true;
      for (const p of map.planets) if (pdist(x, y, p.x, p.y) - size / 2 - p.size / 2 < g.planetsMinSpace * relax) { ok = false; break; }
      if (ok) placed = { x, y };
    }
    // no room left: drop it somewhere in the area anyway, the planets' repulsion will spread them out
    if (!placed) placed = { x: a.x + a.w / 2 + rng.random(200) - 100, y: a.y + a.h / 2 + rng.random(200) - 100 };
    const p = new Planet(nextId(), placed.x, placed.y, size, n, rng, g);
    map.planets.push(p);
    mine.push(p);
  }
  // spawn above this player's biggest planet
  const home = mine[0];
  return home ? { x: home.x, y: home.y - home.size / 2 - 120 } : { x: a.x + a.w / 2, y: a.y + a.h / 2 };
}

/**
 * Grow the map by one player area (a strip on the right or at the bottom, whichever keeps the map closer
 * to the preferred aspect) and fill it with that player's planets. Existing coordinates don't change.
 */
export function expandMap(rng, nextId, cfg, map) {
  const g = cfg.game;
  let a;
  if (map.W / map.H > g.mapAspect) {
    const h = randRange(rng, g.areaHeightMin, g.areaHeightMax);
    a = { x: 0, y: map.H, w: map.W, h };
    map.H += h;
  } else {
    const w = randRange(rng, g.areaWidthMin, g.areaWidthMax);
    a = { x: map.W, y: 0, w, h: map.H };
    map.W += w;
  }
  map.W = Math.round(map.W); map.H = Math.round(map.H);
  map.areas.push(a);
  if (!map.cornerR) map.cornerR = g.mapCornerRadius;
  const spawn = populateArea(rng, nextId, cfg, map, a);
  map.winNumber = Math.max(1, Math.ceil(map.planets.length * (map.style === 'classic' ? g.winNumber / (g.planetsPerSide * 2) : g.winShareRandom)));
  return spawn;
}
