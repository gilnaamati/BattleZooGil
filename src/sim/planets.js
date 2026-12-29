// @ts-check
// Map generation.
// 'classic' (2 players): port of create_planets.gml — 8 random planets on the right half, mirrored left.
// 'circular' (default online): see createCircularMap below.
// 'rectangle' (any number of players): every player gets a rectangular area of random size. The areas are
// arranged in rows to form one rectangular map with rounded corners. Each area gets the same number of
// building spots, split over a random number of randomly placed planets, so maps are fair but never
// symmetrical. A player joining mid-game adds one more area as a strip along the right or bottom edge.
import { pdist, ldx, ldy } from './gm.js?v=25bf874';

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
    this.mass = g.planetMass * Math.pow(size / 300, g.planetGravitySizePower || 0); // pilot gravity
    this.range = g.planetRange;
    this.pushRange = g.planetPushRange;
    this.frame = Math.floor(rng.random(3));
    this.angle = rng.random(360);
    // slow drift and spin (see World.movePlanets)
    this.vx = 0; this.vy = 0;
    this.rotSpeed = (rng.random(2) - 1) * g.planetRotationMax;
    this.dx = 0; this.dy = 0; this.dAngle = 0; // movement during the last frame (pilots ride along)
    this.territory = 0; // circular maps: player number whose starting territory this planet is in (0 = common)
    this.center = false; // circular maps: one of the neutral planets filling the middle
    this.giant = false; // circular maps: one of the 1–2 huge planets near the centre (guarded by neutral towers)
    /** @type {any} rectangle maps: the player area this planet was made for */
    this.area = null;
    /** @type {Planet|null} classic map: the mirror image of this planet on the other side */
    this.mirror = null;
    // generator spots (genMode 'spots'): genCount spots in a row, starting at spot genStart
    this.genStart = 0;
    this.genCount = -1; // -1 = not assigned (generators anywhere)
    /** @type {Set<number>|null} needGenerator: sides with a generator here (World.updatePower) */
    this.genSides = null;
  }

  /** number of distinct building spots (classic maps have fractional maxBuilding: the last spot overlaps the first) */
  get slots() { return Math.max(1, Math.round(this.maxBuilding)); }

  /** index (0..slots-1) of the building spot at `angle` (degrees, absolute) */
  slotAt(angle) {
    const n = this.slots, k = Math.round((angle - this.angle) / this.buildingArc);
    return ((k % n) + n) % n;
  }

  /** is spot `k` a generator spot? (always false when generator spots aren't used) */
  isGenSlot(k) {
    if (this.genCount <= 0) return false;
    const n = this.slots;
    return ((k - this.genStart) % n + n) % n < this.genCount;
  }
}

/**
 * Generator spots: every planet gets a row of generator spots, about genSpotShare of its spots (random, bigger
 * planets more), at least 1 and at most genSpotsMax (genSpotsGiantMax on giants), always leaving one normal spot.
 * Every player's starting territory gets the same total (`target`, worked out from the first territories when null);
 * the shared planets in between are left random. Returns the per-territory total used.
 * @param {Planet[]} planets planets still without generator spots
 * @param {{random:(n:number)=>number}} rng
 * @param {any} g
 * @param {number|null} target
 */
export function assignGenSpots(planets, rng, g, target = null) {
  const cap = (p) => Math.max(1, Math.min(p.giant ? g.genSpotsGiantMax : g.genSpotsMax, p.slots - 1));
  const todo = planets.filter((p) => p.genCount < 0 && !p.mirror); // mirrored planets copy theirs below
  for (const p of todo) {
    const want = p.slots * g.genSpotShare * (0.55 + rng.random(0.9));
    p.genCount = Math.max(1, Math.min(cap(p), Math.round(want)));
    p.genStart = Math.floor(rng.random(p.slots));
  }
  // equal totals per starting territory (circular: territory, rectangle: area; classic maps are mirrored below)
  /** @type {Map<any, Planet[]>} */
  const groups = new Map();
  for (const p of todo) {
    const key = p.territory || p.area;
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  const total = (list) => list.reduce((k, p) => k + p.genCount, 0);
  if (target == null && groups.size) target = Math.round([...groups.values()].reduce((k, l) => k + total(l), 0) / groups.size);
  for (const list of groups.values()) {
    for (let guard = 0; guard < 200 && total(list) !== target; guard++) {
      const up = total(list) < target;
      const can = list.filter((p) => (up ? p.genCount < cap(p) : p.genCount > 1));
      if (!can.length) break;
      // grow the biggest planets first, shrink the smallest first (bigger planets keep more generator spots)
      can.sort((a, b) => (up ? b.maxBuilding / (b.genCount + 1) - a.maxBuilding / (a.genCount + 1) : a.maxBuilding / a.genCount - b.maxBuilding / b.genCount));
      can[0].genCount += up ? 1 : -1;
    }
  }
  // classic map: the left side mirrors the right
  for (const p of planets) if (p.mirror && p.mirror.genCount >= 0 && p.genCount < 0) {
    p.genCount = p.mirror.genCount;
    p.genStart = p.mirror.genStart;
  }
  return target ?? 0;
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
 * @param {'classic'|'circular'|'rectangle'|'random'} style  ('random' = old name of 'rectangle')
 */
export function createMap(rng, nextId, players, cfg, style) {
  if (style === 'classic' && players <= 2) return createClassicMap(rng, nextId, cfg);
  if (style === 'rectangle' || style === 'random') return createRandomMap(rng, nextId, players, cfg);
  return createCircularMap(rng, nextId, players, cfg);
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
  left.forEach((q, i) => { q.mirror = right[i]; });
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
  const map = { style: 'rectangle', planets: /** @type {Planet[]} */ ([]), W, H, cornerR: g.mapCornerRadius, areas, spawns: [], winNumber: 0 };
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
    p.area = a;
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
  if (map.style === 'circular') return expandCircularMap(rng, nextId, cfg, map);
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
  return { spawn, dx: 0, dy: 0 };
}

// ======================================================================================================
// Circular map
//  1. every player's starting territory is a circle; all have the same radius (random between min and max,
//     plus a per-player amount so more players get smaller circles)
//  2. the territories are centred, equally spaced, on the edge of a common circle whose radius grows with
//     the player count and is never smaller than needed for the territories not to overlap
//  3. each territory gets the player's building spots over a random number of planets; the common middle
//     (and the gaps between territories) gets a few neutral planets
//  4. every planet is shifted a random distance in a random direction, then spacing is made legal again
//  5. the round map encloses the farthest planet plus a margin; each player starts on the planet of their
//     territory that is farthest from the centre
// ======================================================================================================

const sizeOfSpots = (n, g) => sizeFor(n, g);

/** uniform random point in a disc */
function inDisc(rng, cx, cy, r) {
  const a = rng.random(Math.PI * 2), d = Math.sqrt(rng.random(1)) * Math.max(0, r);
  return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d };
}

/** is a planet of `size` at (x,y) far enough from all `others`? */
function spaced(x, y, size, others, gap) {
  for (const p of others) if (pdist(x, y, p.x, p.y) - size / 2 - p.size / 2 < gap) return false;
  return true;
}

/** split `total` spots over `k` planets (each within the per-planet min/max where possible) */
function splitInto(rng, total, k, g) {
  const lo = Math.max(1, g.spotsPerPlanetMin), hi = Math.max(lo, g.spotsPerPlanetMax);
  k = Math.max(1, Math.min(k, Math.floor(total / Math.min(lo, Math.max(1, Math.floor(total / k))))));
  const spots = new Array(k).fill(Math.min(lo, Math.floor(total / k)));
  let left = total - spots.reduce((a, b) => a + b, 0), guard = 10000;
  while (left > 0 && guard-- > 0) { const i = Math.floor(rng.random(k)); if (spots[i] < hi || guard < 100) { spots[i]++; left--; } }
  return spots.sort((a, b) => b - a);
}

/**
 * Place planets of the given spot counts at random legal positions.
 * @param {(rng:Rng)=>{x:number,y:number}} pick candidate position
 * @param {(x:number,y:number,size:number)=>boolean} allowed extra rule (e.g. "not inside a territory")
 */
function placePlanets(rng, nextId, g, map, spotsList, pick, allowed, owner) {
  const placed = [];
  for (const n of spotsList) {
    const size = sizeOfSpots(n, g);
    let pos = null;
    for (let attempt = 0; attempt < 2000 && !pos; attempt++) {
      const relax = attempt < 1200 ? 1 : 0.5;
      const c = pick(rng);
      if (allowed(c.x, c.y, size) && spaced(c.x, c.y, size, map.planets, g.planetsMinSpace * relax)) pos = c;
    }
    if (!pos) pos = pick(rng); // crowded: place anyway, the spacing pass below sorts it out
    const p = new Planet(nextId(), pos.x, pos.y, size, n, rng, g);
    p.territory = owner;
    map.planets.push(p);
    placed.push(p);
  }
  return placed;
}

/** push overlapping planets apart until every gap is at least the minimum (only `movable` ones move) */
function relaxSpacing(planets, movable, gap, iterations = 80) {
  const canMove = new Set(movable);
  for (let it = 0; it < iterations; it++) {
    let moved = false;
    for (let i = 0; i < planets.length; i++) {
      for (let j = i + 1; j < planets.length; j++) {
        const a = planets[i], b = planets[j];
        const ma = canMove.has(a), mb = canMove.has(b);
        if (!ma && !mb) continue;
        let dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
        if (d < 1e-6) { dx = 1; dy = 0; d = 1; }
        const need = a.size / 2 + b.size / 2 + gap - d;
        if (need <= 0) continue;
        const ux = dx / d, uy = dy / d;
        const sa = ma && mb ? 0.5 : ma ? 1 : 0, sb = ma && mb ? 0.5 : mb ? 1 : 0;
        a.x += ux * need * sa; a.y += uy * need * sa;
        b.x -= ux * need * sb; b.y -= uy * need * sb;
        moved = true;
      }
    }
    if (!moved) break;
  }
}

function jitter(rng, planets, g) {
  for (const p of planets) {
    const d = randRange(rng, g.planetJitterMin, g.planetJitterMax), a = rng.random(Math.PI * 2);
    p.x += Math.cos(a) * d; p.y += Math.sin(a) * d;
  }
}

/** territory radius for n players */
function territoryRadius(rng, g, n) {
  return Math.max(g.playerCircleRadiusFloor, randRange(rng, g.playerCircleRadiusMin, g.playerCircleRadiusMax) + g.playerCircleRadiusPerPlayer * n);
}

/** the planet of a territory farthest from the map centre -> spawn point just outside it */
/**
 * Starting planet: the best-connected planet of the player's territory (smallest gaps to its two nearest planets),
 * so nobody starts out on a lonely outpost; among equals the one further from the centre. The pilot stands on
 * its outer side.
 */
function spawnOnStart(planets, all, cx, cy) {
  let best = planets[0], bs = Infinity;
  for (const p of planets) {
    const gaps = all.filter((q) => q !== p).map((q) => pdist(p.x, p.y, q.x, q.y) - p.size / 2 - q.size / 2).sort((a, b) => a - b);
    const s = (gaps[0] ?? 0) + (gaps[1] ?? 0) - pdist(p.x, p.y, cx, cy) * 0.05;
    if (s < bs) { bs = s; best = p; }
  }
  if (!best) return { x: cx, y: cy };
  const a = Math.atan2(best.y - cy, best.x - cx);
  return { x: best.x + Math.cos(a) * (best.size / 2 + 120), y: best.y + Math.sin(a) * (best.size / 2 + 120), planet: best };
}

/**
 * No planet stays cut off: one whose nearest neighbour is more than planetMaxGap away moves towards it
 * (then the spacing pass keeps everything at least planetsMinSpace apart). Only `movable` planets move.
 */
function pullInStrays(planets, movable, g) {
  if (!g.planetMaxGap) return;
  const canMove = new Set(movable);
  for (let round = 0; round < 6; round++) {
    let moved = false;
    for (const p of planets) {
      if (!canMove.has(p) || p.giant) continue;
      let near = null, gap = Infinity;
      for (const q of planets) {
        if (q === p) continue;
        const d = pdist(p.x, p.y, q.x, q.y) - p.size / 2 - q.size / 2;
        if (d < gap) { gap = d; near = q; }
      }
      if (!near || gap <= g.planetMaxGap) continue;
      const d = pdist(p.x, p.y, near.x, near.y) || 1, k = (gap - g.planetMaxGap * 0.8) / d;
      p.x += (near.x - p.x) * k; p.y += (near.y - p.y) * k;
      moved = true;
    }
    if (!moved) break;
    relaxSpacing(planets, movable, g.planetsMinSpace);
  }
}

/** enclose all planets in a circle (map W = H = 2 R, corners rounded to a circle) and move the centre to (R, R) */
function encloseCircle(map, g) {
  let far = 0;
  for (const p of map.planets) far = Math.max(far, pdist(p.x, p.y, map.cx, map.cy) + p.size / 2);
  const R = Math.ceil(far + g.mapEdgeMargin);
  const dx = R - map.cx, dy = R - map.cy;
  for (const p of map.planets) { p.x += dx; p.y += dy; }
  for (const t of map.territories) { t.x += dx; t.y += dy; }
  map.cx = R; map.cy = R;
  map.W = 2 * R; map.H = 2 * R; map.cornerR = R;
  return { dx, dy };
}

function createCircularMap(rng, nextId, n, cfg) {
  const g = cfg.game;
  const r = territoryRadius(rng, g, n);
  // smallest common radius at which n territories of radius r sit equally spaced without touching
  const needed = n > 1 ? (r + g.playerCircleGap / 2) / Math.sin(Math.PI / n) : 0;
  const Rc = n > 1 ? Math.max(needed, randRange(rng, g.commonRadiusMin, g.commonRadiusMax) + g.commonRadiusPerPlayer * n) : 0;
  const map = { style: 'circular', planets: /** @type {Planet[]} */ ([]), W: 0, H: 0, cornerR: 0, cx: 0, cy: 0,
    r, Rc, territories: /** @type {{x:number,y:number,r:number,angle:number}[]} */ ([]), areas: [], spawns: [], winNumber: 0 };
  const a0 = rng.random(360);
  for (let k = 0; k < n; k++) {
    const ang = a0 + (k * 360) / n;
    map.territories.push({ x: Math.cos(ang * Math.PI / 180) * Rc, y: -Math.sin(ang * Math.PI / 180) * Rc, r, angle: ang });
  }
  const insideTerritory = (x, y, extra) => map.territories.some((t) => pdist(x, y, t.x, t.y) < t.r + extra);

  // players' planets, each inside its own territory
  const perPlayer = map.territories.map((t, k) => placePlanets(rng, nextId, g, map, splitSpots(rng, g),
    (R) => inDisc(R, t.x, t.y, t.r), (x, y, s) => pdist(x, y, t.x, t.y) + s / 2 <= t.r, k + 1));

  // neutral planets in the common middle and the gaps between territories
  const ppn = g.commonPlanetsPerPlayer * n;
  const kCommon = randInt(rng, Math.round(g.commonPlanetsMin + ppn), Math.round(Math.max(g.commonPlanetsMin, g.commonPlanetsMax) + ppn));
  const commonSpots = Math.round(g.commonSpotsBase + g.commonSpotsPerPlayer * n);
  if (kCommon > 0 && commonSpots > 0) {
    placePlanets(rng, nextId, g, map, splitInto(rng, commonSpots, kCommon, g),
      (R) => inDisc(R, 0, 0, Rc + r * 0.4), (x, y, s) => !insideTerritory(x, y, s / 2), 0);
  }

  // fill the middle: the space inside the ring of territories gets neutral planets by area
  if (n > 1 && g.centerPlanetDensity > 0) {
    const R = Rc * g.centerFillRadius;
    const free = (x, y, s) => pdist(x, y, 0, 0) + s / 2 <= R && !insideTerritory(x, y, s / 2 + g.playerCircleGap / 2);
    let inside = 0;
    for (let i = 0; i < 400; i++) { const c = inDisc(rng, 0, 0, R); if (free(c.x, c.y, 0)) inside++; }
    const area = Math.PI * R * R * (inside / 400);
    const k = Math.round((g.centerPlanetDensity * area) / 1e6);
    // one or two giant planets near the very centre (counted among the middle planets), then the rest
    const giants = Math.min(k, randInt(rng, g.giantPlanetsMin, Math.max(g.giantPlanetsMin, g.giantPlanetsMax)));
    const gSpots = [];
    for (let i = 0; i < giants; i++) gSpots.push(randInt(rng, g.giantSpotsMin, Math.max(g.giantSpotsMin, g.giantSpotsMax)));
    for (const c of placePlanets(rng, nextId, g, map, gSpots, (rr) => inDisc(rr, 0, 0, R * 0.4), free, 0)) { c.center = true; c.giant = true; }
    const spots = [];
    for (let i = giants; i < k; i++) spots.push(randInt(rng, g.centerSpotsMin, Math.max(g.centerSpotsMin, g.centerSpotsMax)));
    for (const c of placePlanets(rng, nextId, g, map, spots, (rr) => inDisc(rr, 0, 0, R), free, 0)) c.center = true;
  }

  // organic look: shift everything randomly (giants stay near the centre), then make spacing legal again
  jitter(rng, map.planets.filter((pl) => !pl.giant), g);
  relaxSpacing(map.planets, map.planets, g.planetsMinSpace);
  pullInStrays(map.planets, map.planets, g);

  encloseCircle(map, g);
  map.spawns = perPlayer.map((ps) => spawnOnStart(ps, map.planets, map.cx, map.cy));
  map.winNumber = Math.max(1, Math.ceil(map.planets.length * g.winShareRandom));
  return map;
}

/**
 * A player joins a running circular game: a new territory (same radius as the others) is added just outside
 * the current planets, in the widest angular gap; the map circle grows. Returns the shift applied to all
 * coordinates (the map centre moves so the map stays at 0..W).
 */
function expandCircularMap(rng, nextId, cfg, map) {
  const g = cfg.game;
  const cx = map.cx, cy = map.cy;
  // widest gap between existing territories (by angle around the centre)
  const angs = map.territories.map((t) => ((Math.atan2(-(t.y - cy), t.x - cx) * 180) / Math.PI + 360) % 360).sort((a, b) => a - b);
  let ang = rng.random(360);
  if (angs.length) {
    let best = -1;
    for (let i = 0; i < angs.length; i++) {
      const a = angs[i], b = i + 1 < angs.length ? angs[i + 1] : angs[0] + 360;
      if (b - a > best) { best = b - a; ang = (a + (b - a) / 2) % 360; }
    }
  }
  const outer = map.W / 2 - g.mapEdgeMargin; // current farthest planet edge
  const dist = Math.max(map.Rc, outer + map.r * 0.6);
  const t = { x: cx + Math.cos(ang * Math.PI / 180) * dist, y: cy - Math.sin(ang * Math.PI / 180) * dist, r: map.r, angle: ang };
  map.territories.push(t);
  const before = map.planets.length;
  const mine = placePlanets(rng, nextId, g, map, splitSpots(rng, g), (R) => inDisc(R, t.x, t.y, t.r),
    (x, y, s) => pdist(x, y, t.x, t.y) + s / 2 <= t.r, map.territories.length);
  jitter(rng, mine, g);
  relaxSpacing(map.planets, map.planets.slice(before), g.planetsMinSpace);
  pullInStrays(map.planets, map.planets.slice(before), g);
  // grow the enclosing circle (keeping the same centre), then shift so the centre is at (R, R) again
  let far = 0;
  for (const p of map.planets) far = Math.max(far, pdist(p.x, p.y, cx, cy) + p.size / 2);
  const R = Math.max(map.W / 2, Math.ceil(far + g.mapEdgeMargin));
  const dx = R - cx, dy = R - cy;
  for (const p of map.planets) { p.x += dx; p.y += dy; }
  for (const tt of map.territories) { tt.x += dx; tt.y += dy; }
  map.cx = R; map.cy = R; map.W = 2 * R; map.H = 2 * R; map.cornerR = R;
  const spawn = spawnOnStart(mine, map.planets, map.cx, map.cy);
  map.winNumber = Math.max(1, Math.ceil(map.planets.length * g.winShareRandom));
  return { spawn, dx, dy };
}
