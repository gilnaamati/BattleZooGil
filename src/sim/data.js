// @ts-check
// Game data, ported 1:1 from legacy/Battlezoo186.gmx/datafiles/bz_data.txt
// plus the macros in Configs/Default.config.gmx. Times are in frames (60 fps).

export const GAME = {
  fps: 60,
  maxPlayers: 8,
  // ---- classic map (the original mirrored 2-player map)
  arenaWidth: 6000,
  arenaHeight: 2000,
  planetsPerSide: 8,
  buildingSpots: 104,
  buildingPDev: 6,
  winNumber: 11,
  // ---- random map (built from one rectangular area per player)
  couchMapStyle: 'classic', // 'classic' | 'circular' | 'rectangle'
  onlineMapStyle: 'circular', // 'circular' | 'rectangle' | 'classic' (2 players only)
  // ---- circular map: a circle of territory per player, arranged on the edge of a common circle
  // (value = base + perPlayer × number of players, where a parameter has a per-player part)
  playerCircleRadiusMin: 1150, // radius of each player's starting territory (the same for all players)
  playerCircleRadiusMax: 1400,
  playerCircleRadiusPerPlayer: -40, // more players -> smaller territories
  playerCircleRadiusFloor: 700,
  playerCircleGap: 250, // min gap between neighbouring player territories
  commonRadiusMin: 500, // radius of the common circle the territories sit on (grows with players)
  commonRadiusMax: 900,
  commonRadiusPerPlayer: 220,
  commonPlanetsMin: 1, // neutral planets in the common area
  commonPlanetsMax: 3,
  commonPlanetsPerPlayer: 0.75,
  commonSpotsBase: 20, // building spots in the common area
  commonSpotsPerPlayer: 8,
  planetJitterMin: 250, // every planet is then moved a random distance in a random direction (organic look)
  planetJitterMax: 900,
  mapEdgeMargin: 1000, // the round map encloses the farthest planet plus this margin
  spotsPerPlayer: 104, // building spots created for every player (the original had 104 per side)
  planetsPerPlayerMin: 6,
  planetsPerPlayerMax: 10,
  spotsPerPlanetMin: 6,
  spotsPerPlanetMax: 20,
  areaWidthMin: 2600, // each player's rectangle
  areaWidthMax: 3400,
  areaHeightMin: 1800,
  areaHeightMax: 2400,
  mapAspect: 1.8, // preferred width:height when arranging the player rectangles
  mapCornerRadius: 700,
  planetsMinSpace: 300, // min gap between planet surfaces when generating
  edgeMinSpace: 250, // min gap between a planet and the map edge when generating
  winShareRandom: 0.65, // share of all planets to hold for the win countdown (random maps)
  allowJoinMidGame: true,
  // ---- planets
  buildingCirc: 80, // surface length per building spot (planet size = spots * this / PI)
  planetMass: 50,
  planetRange: 1000,
  planetSpriteSize: 250,
  planetPushRange: 10, // "atmosphere"
  planetRotationMax: 0.01, // degrees per frame (each planet gets a random speed up to this, either direction)
  planetFactoryPush: 0.002, // push of each factory towards its planet's centre
  planetRepelDistance: 350, // planets closer than this (surface gap) push each other apart
  planetRepelForce: 0.01,
  edgeRepelDistance: 250, // planets closer than this to the map edge are pushed inwards
  edgeRepelForce: 0.01,
  planetWeight: 10, // force / weight = acceleration (scaled by planet size)
  planetDrag: 0.98,
  planetMaxSpeed: 0.2, // px per frame
  winCountdownSeconds: 10,
  winByShare: true, // win by holding winShareRandom of the planets (classic map: winNumber) for winCountdownSeconds
  winByTime: true, // when the time limit runs out, whoever holds the most planets wins (a tie plays on until it breaks)
  timeLimitMinutes: 10,
  // ---- HUD
  energyBarTop: 200, // online HUD: energy at the top of the building menu (one scale for all energy bars)
  // ---- economy
  resStart: 100,
  resMaxStart: 100,
  resMaxMax: 400, // RES_MAX_MAX macro
  resMaxRate: 0.4, // RES_MAX_RATE macro (per second)
  resRate: 1, // base income per second
  // ---- pilot
  playerMoveSpeed: 5,
  playerSpaceMoveSpeed: 30,
  jumpFrames: 30, // every jump pushes for this many frames, however long the key is held
  ySelfPushAdd: 25,
  yPushFactor: 0.5,
  ySlowDownFactor: 0.4,
  ySlowDownAddition: 5,
  jetpackForce: 0.3, // acceleration per frame while the jetpack fires
  jetpackCost: 0.6, // reserve energy per frame (36 per second)
  jetpackDirection: 'feet', // 'feet' = away from your feet when you press (fixed while held), 'planet' = always away from the nearest planet, 'screen' = up on screen
  shipPickupRadius: 80,
  drag: 0.99,
  // ---- ships
  turnDrag: 0.8,
  minSpeed: 0.05,
  playerSpeedFactor: 1.2,
  playerTurnFactor: 0.8,
  roomMinWrap: 300, // ships further than this outside the arena die
  hitTestInterval: 3,
  structureRadius: 40, // min distance between buildings
  pickupOrderRange: 500,
  followOrderRange: 500,
  // ---- AI players (frames between decisions; lower = faster)
  aiEasyReaction: 50,
  aiMediumReaction: 22,
  aiHardReaction: 8,
  // ---- couch views / sound
  viewWidth: 960,
  viewHeight: 1080,
  maxSoundDist: 1200,
};

/** @typedef {{name:string, menu:number, cost:number, supply:number, hp:number, buildTime:number,
 *  fireRate:number, buildUnit:string|null, bullet:string|null, isGun:boolean, radarRange:number,
 *  targets:string|null, explosionSize:number, explosionTime:number, sprite:string, label:string}} BuildingDef */

/** @type {BuildingDef[]} in menu order (1..6) */
export const BUILDINGS = [
  { name: 'generator', label: 'Power generator', menu: 1, cost: 20, supply: 3, hp: 1000, buildTime: 0, fireRate: 0, buildUnit: null, bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 20, sprite: 'spr_house' },
  { name: 'eye_factory', label: 'Eye fighter factory', menu: 2, cost: 10, supply: -1, hp: 1000, buildTime: 180, fireRate: 0, buildUnit: 'eye_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 20, sprite: 'spr_fly_factory' },
  { name: 'dog_factory', label: 'Dog fighter factory', menu: 3, cost: 40, supply: -4, hp: 1000, buildTime: 500, fireRate: 0, buildUnit: 'dog_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 20, sprite: 'spr_fish_factory' },
  { name: 'turret', label: 'Defense tower', menu: 4, cost: 60, supply: 0, hp: 1000, buildTime: 0, fireRate: 80, buildUnit: null, bullet: 'turret_bullet', isGun: true, radarRange: 800, targets: 'air', explosionSize: 30, explosionTime: 20, sprite: 'spr_elephant' },
  { name: 'bird_factory', label: 'Bird bomber factory', menu: 5, cost: 60, supply: -10, hp: 1000, buildTime: 700, fireRate: 0, buildUnit: 'bird_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 20, sprite: 'spr_bird_factory' },
  { name: 'octo_factory', label: 'Abomination factory', menu: 6, cost: 120, supply: -40, hp: 1000, buildTime: 1200, fireRate: 0, buildUnit: 'octo_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 20, sprite: 'spr_octo_factory' },
];

/** @typedef {{name:string, accel:number, bullet:string, targets:string, fireRate:number, hp:number,
 * lifespan:number, radarRange:number, repairRate:number, patrolRate:number, stopDistance:number,
 * maxSpeed:number, turnAccel:number, turnMax:number, buildUnit:string|null, buildRate:number,
 * maxLoaded:number, explosionSize:number, explosionTime:number, patrolRange:number, sprite:string,
 * radius:number, sound:string|null}} ShipDef */

/** @type {Record<string, ShipDef>} */
export const SHIPS = {
  octo_fighter: { name: 'octo_fighter', accel: 0.3, bullet: 'fighter_bullet', targets: 'all', fireRate: 20, hp: 50, lifespan: 500, radarRange: 1000, repairRate: 0.3, patrolRate: 30, stopDistance: 40, maxSpeed: 5, turnAccel: 3, turnMax: 6, buildUnit: null, buildRate: 0, maxLoaded: 5, explosionSize: 5, explosionTime: 5, patrolRange: 120, sprite: 'spr_bat', radius: 9, sound: null },
  bird_ship: { name: 'bird_ship', accel: 0.5, bullet: 'bird_bullet', targets: 'ground', fireRate: 130, hp: 150, lifespan: 2500, radarRange: 4000, repairRate: 0.1, patrolRate: 1000, stopDistance: 800, maxSpeed: 4, turnAccel: 0.2, turnMax: 5, buildUnit: null, buildRate: 0, maxLoaded: 2, explosionSize: 30, explosionTime: 20, patrolRange: 3000, sprite: 'spr_bird', radius: 20, sound: 'bird_created' },
  dog_ship: { name: 'dog_ship', accel: 0.3, bullet: 'dog_bullet', targets: 'all', fireRate: 35, hp: 250, lifespan: 1500, radarRange: 3000, repairRate: 0.02, patrolRate: 1000, stopDistance: 250, maxSpeed: 7, turnAccel: 1, turnMax: 3, buildUnit: null, buildRate: 0, maxLoaded: 5, explosionSize: 25, explosionTime: 15, patrolRange: 2000, sprite: 'spr_fish', radius: 20, sound: 'dog_created' },
  eye_ship: { name: 'eye_ship', accel: 0.11, bullet: 'eye_bullet', targets: 'air', fireRate: 20, hp: 100, lifespan: 1000, radarRange: 1500, repairRate: 0.005, patrolRate: 120, stopDistance: 150, maxSpeed: 7, turnAccel: 0.8, turnMax: 2.5, buildUnit: null, buildRate: 0, maxLoaded: 10, explosionSize: 15, explosionTime: 10, patrolRange: 1000, sprite: 'spr_fly', radius: 14, sound: 'eye_created1' },
  octo_ship: { name: 'octo_ship', accel: 0.11, bullet: 'octo_bullet', targets: 'all', fireRate: 180, hp: 600, lifespan: 3000, radarRange: 5000, repairRate: 0.01, patrolRate: 3000, stopDistance: 500, maxSpeed: 1.8, turnAccel: 0.5, turnMax: 1, buildUnit: 'octo_fighter', buildRate: 30, maxLoaded: 1, explosionSize: 50, explosionTime: 40, patrolRange: 3000, sprite: 'spr_octo', radius: 32, sound: null },
};

/** @typedef {{name:string, type:'bullet'|'missile'|'laser', damage:number, lifespan:number, speed:number,
 * targets:string, radius:number, spread:number, radarRange:number, explosionSize:number, explosionTime:number,
 * laserRadius:number, wiggle:number, glow:number, laserRange:number, sprite:string|null}} BulletDef */

/** @type {Record<string, BulletDef>} */
export const BULLETS = {
  fighter_bullet: { name: 'fighter_bullet', type: 'laser', damage: 5, lifespan: 5, speed: 6, targets: 'air', radius: 10, spread: 3, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 5, wiggle: 2, glow: 5, laserRange: 80, sprite: null },
  bird_bullet: { name: 'bird_bullet', type: 'missile', damage: 20, lifespan: 200, speed: 10, targets: 'ground', radius: 80, spread: 0, radarRange: 0, explosionSize: 180, explosionTime: 20, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_bomb' },
  dog_bullet: { name: 'dog_bullet', type: 'bullet', damage: 50, lifespan: 180, speed: 6, targets: 'all', radius: 10, spread: 0, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_bullet' },
  eye_bullet: { name: 'eye_bullet', type: 'bullet', damage: 30, lifespan: 25, speed: 6, targets: 'air', radius: 10, spread: 0, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_bullet' },
  // NOTE: legacy sprite map used the key "octo_laser" (bug) - lasers are drawn procedurally anyway.
  octo_bullet: { name: 'octo_bullet', type: 'laser', damage: 3, lifespan: 50, speed: 0, targets: 'all', radius: 0, spread: 60, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 75, wiggle: 3, glow: 50, laserRange: 600, sprite: null },
  turret_bullet: { name: 'turret_bullet', type: 'missile', damage: 12, lifespan: 250, speed: 20, targets: 'air', radius: 50, spread: 0, radarRange: 250, explosionSize: 120, explosionTime: 20, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_missile' },
};

/** Couch build menu (matches the original dashboard art), top to bottom, as menu numbers. */
export const COUCH_MENU_ORDER = [1, 2, 3, 4, 5, 6];
/** Online build menu, top to bottom: most expensive at the top, cheapest at the bottom
 *  (cost, then upkeep as tie-break). */
export const menuOrderFor = (buildings) => [...buildings]
  .sort((a, b) => b.cost - a.cost || a.supply - b.supply)
  .map((b) => b.menu);
export const ONLINE_MENU_ORDER = menuOrderFor(BUILDINGS);

/**
 * @typedef {{game: typeof GAME, buildings: BuildingDef[], ships: Record<string, ShipDef>,
 *   bullets: Record<string, BulletDef>}} Config
 */

/**
 * A full, independent copy of all game parameters with `overrides` applied. Overrides look like
 * { game: {key: value}, buildings: {generator: {cost: 25}}, ships: {...}, bullets: {...} }.
 * Unknown keys and values of the wrong type are ignored, numbers must be finite.
 * @returns {Config}
 */
export function makeConfig(overrides = {}) {
  const cfg = JSON.parse(JSON.stringify({ game: GAME, buildings: BUILDINGS, ships: SHIPS, bullets: BULLETS }));
  const apply = (target, src) => {
    if (!src || typeof src !== 'object') return;
    for (const [k, v] of Object.entries(src)) {
      if (!(k in target) || k === 'name' || k === 'menu') continue;
      const cur = target[k];
      if (typeof cur === 'number' && typeof v === 'number' && Number.isFinite(v)) target[k] = v;
      else if (typeof cur === 'boolean' && typeof v === 'boolean') target[k] = v;
      else if (typeof cur === 'string' && typeof v === 'string' && v.length < 40) target[k] = v;
    }
  };
  apply(cfg.game, overrides.game);
  for (const b of cfg.buildings) apply(b, overrides.buildings?.[b.name]);
  for (const [n, d] of Object.entries(cfg.ships)) apply(d, overrides.ships?.[n]);
  for (const [n, d] of Object.entries(cfg.bullets)) apply(d, overrides.bullets?.[n]);
  return cfg;
}

export const STRUCTURE_RADIUS = 25; // hit radius of buildings
