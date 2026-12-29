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
  buildingSpots: 78, // original 104; cut by 25 % on 2 Dec 2026
  buildingPDev: 6,
  winNumber: 11,
  // ---- random map (built from one rectangular area per player)
  couchMapStyle: 'classic', // 'classic' | 'circular' | 'rectangle'
  onlineMapStyle: 'circular', // 'circular' | 'rectangle' | 'classic' (2 players only)
  // ---- circular map: a circle of territory per player, arranged on the edge of a common circle
  // (distances cut by 12 % on 2 Dec 2026, then moved 60 % of the way back: ~5 % shorter than the original values)
  // (value = base + perPlayer × number of players, where a parameter has a per-player part)
  playerCircleRadiusMin: 1094, // radius of each player's starting territory (the same for all players)
  playerCircleRadiusMax: 1332,
  playerCircleRadiusPerPlayer: -38, // more players -> smaller territories
  playerCircleRadiusFloor: 666,
  playerCircleGap: 238, // min gap between neighbouring player territories
  commonRadiusMin: 476, // radius of the common circle the territories sit on (grows with players)
  commonRadiusMax: 856,
  commonRadiusPerPlayer: 210,
  commonPlanetsMin: 1, // neutral planets in the common area
  commonPlanetsMax: 3,
  commonPlanetsPerPlayer: 0.75,
  commonSpotsBase: 18, // building spots in the common area
  commonSpotsPerPlayer: 7,
  centerPlanetDensity: 1.1, // neutral planets per million px² filling the middle, inside the ring of territories (0 = none)
  centerFillRadius: 0.9, // the middle reaches this share of the way out to the territories' centres
  centerSpotsMin: 5, // building spots of each middle planet
  centerSpotsMax: 20,
  giantPlanetsMin: 1, // huge planets near the centre (part of the middle planets), each guarded by neutral towers
  giantPlanetsMax: 2,
  giantSpotsMin: 22,
  giantSpotsMax: 30,
  giantTurretsMin: 0, // neutral towers on every giant planet (was 6–8; off for now, Gil 27 Dec 2026)
  giantTurretsMax: 0,
  planetJitterMin: 238, // every planet is then moved a random distance in a random direction (organic look)
  planetJitterMax: 856,
  mapEdgeMargin: 904,
  planetMaxGap: 600, // no planet starts further than this from its nearest neighbour (strays are pulled in) // the round map encloses the farthest planet plus this margin
  spotsPerPlayer: 78, // building spots created for every player (the original had 104 per side; cut by 25 % on 2 Dec 2026)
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
  planetsMinSpace: 286, // min gap between planet surfaces when generating
  edgeMinSpace: 250, // min gap between a planet and the map edge when generating
  winShareRandom: 0.65, // share of all planets to hold for the win countdown with 2 players (round / rectangle maps) …
  winSharePerPlayer: -0.05, // … plus this for every player beyond 2 (6 players: 65 % − 4 × 5 % = 45 %) …
  winShareMin: 0.3, // … but never less than this
  allowJoinMidGame: true,
  // ---- planets
  buildingCirc: 80, // surface length per building spot (planet size = spots * this / PI)
  planetMass: 50,
  planetRange: 1000,
  planetSpriteSize: 250,
  planetPushRange: 10, // "atmosphere"
  planetRotationMax: 0.004, // degrees per frame (each planet gets a random speed up to this, either direction)
  planetFactoryPush: 0.000012, // push of each factory towards its planet's centre
  planetRepelDistance: 308, // planets closer than this (surface gap) push each other apart
  planetRepelForce: 0.002,
  edgeRepelDistance: 250, // planets closer than this to the map edge are pushed inwards
  edgeRepelForce: 0.01,
  planetWeight: 10, // force / weight = acceleration; weight = planetWeight × (size / 300) ^ planetSizeWeightPower
  planetSizeWeightPower: 1.5, // 0 = all planets equally heavy; > 1 = small planets much lighter than big ones
  planetGravitySizePower: 0, // pilot gravity × (size / 300) ^ this (0 = every planet pulls pilots the same)
  planetDrag: 0.999992, // velocity kept per frame: very little drag, so the slow loss of speed makes the galaxy contract
  planetMaxSpeed: 0.6, // px per frame (all galaxy values were slowed 5× on 2 Dec 2026: speeds ÷ 5, forces ÷ 25)
  boxMapPlanetDrag: 0.98, // rectangle and classic maps: planets only drift (no pull to the centre, no circling)
  boxMapPlanetMaxSpeed: 0.2,
  planetCenterPull: 0.000012, // pull of every planet towards the map centre (px/frame² at 1000 px), the same for all sizes
  planetCenterPullPower: 0.5, // the pull grows with distance ^ this (1 = like a spring)
  planetOrbitSpeed: 0.85, // planets start moving sideways at this share of the speed that would keep them circling the centre
  // ---- nebulae: clouds where ships fly slowly and ships can't see other ships inside or behind them
  nebulaeBase: 1, // number of nebula strips = base + per player × players (rounded)
  nebulaePerPlayer: 0.5,
  nebulaLengthMin: 2500, // each strip winds this far through the galaxy (shorter if it reaches the edge)
  nebulaLengthMax: 5000,
  nebulaWidthMin: 180, // half-width of a strip (it narrows near planets and at its ends)
  nebulaWidthMax: 320,
  nebulaPlanetRepelDistance: 150, // planets closer than this to a strip are pushed away
  nebulaPlanetRepelForce: 0.002,
  nebulaShipSpeed: 0.5, // ships inside fly at this share of their top speed
  nebulaHides: true, // ships and towers can't target a ship inside a nebula, or with a nebula in between
  nebulaSafeDistance: 700, // keep nebulae this far from every player's start
  // ---- neutral towers
  neutralTurretShare: 0, // (was 0.4; off for now, Gil 27 Dec 2026) share of the shared planets (away from every start) that begin with neutral defence towers
  neutralTurretsMin: 1,
  neutralTurretsMax: 2,
  neutralTurretSafeDistance: 1200, // no neutral towers this close to any player's start
  winCountdownSeconds: 10,
  winByShare: true, // win by holding winShareRandom of the planets (classic map: winNumber) for winCountdownSeconds
  winByTime: true, // when the time limit runs out, whoever holds the most planets wins (a tie plays on until it breaks)
  timeLimitMinutes: 10,
  // ---- player aura: own ships near their pilot don't age and fire faster
  auraRadius: 400, // 0 = no aura
  auraFireRateBonus: 0.1, // +10 % fire rate inside the aura
  auraStopsAgeing: true, // ships inside the aura don't age
  auraResetLifeOnExit: true, // true: a ship leaving the aura gets its full lifespan back; false: it ages on from where it was
  // ---- HUD
  buildMenuStyle: 'row', // building choice around your pilot (classic menu): 'row' above you, 'column' beside you, or 'ring' (the wheel with the power gauge); F2 cycles for testing
  buildWheelRadius: 128, // build wheel: radius of the ring of buildings around your pilot (px)
  powerWheelRadius: 215, // build wheel: radius of the power + energy gauge around it (px)
  buildWheelPointer: 2, // the build wheel's pointer sits at this hour on a clock (3 = right, 12 = top)
  showControlOptions: false, // offer the other building methods (one button, build tree) on the game setup card; off = always the classic menu
  buildMode: 'classic', // set on the game setup card (only while showControlOptions): 'classic' = choose from the six (menu / wheel) | 'carousel' = one button: press again on the spot to change what it becomes | 'tree' = two buttons, upgrade buildings
  genMode: 'everywhere', // set on the game setup card (not during a match): 'everywhere' = generators on any spot | 'spots' = only on each planet's generator spots (its own parameter set)
  // ---- generator spots (genMode 'spots')
  genSpotShare: 0.2, // about this share of a planet's spots are generator spots (in one row), bigger planets more
  genSpotsMax: 7, // at most this many generator spots on a planet …
  genSpotsGiantMax: 10, // … or this many on a giant planet
  needGenerator: false, // a planet only works for you (and is only yours) with one of your (or an ally's) generators on it
  // ---- one-button build (buildMode 'carousel')
  carouselTapSeconds: 0.3, // Down released sooner than this = a tap (previous building); held longer = demolish
  demolishSeconds: 2, // hold Down this long on your own building to take it down (or to drop an unfinished change)
  // ---- every build method
  changeBuildings: true, // build on your own building to change it: pay only the difference when the new one costs more; a cheaper one is free (no refunds)
  pilotWreck: true, // hold build next to enemy buildings to wreck them, burning reserve energy like the jetpack
  wreckHoldSeconds: 0.3, // build held this long before wrecking starts (a quick press still builds)
  wreckSeconds: 5, // seconds of wrecking to destroy the toughest building type (all enemy buildings in reach lose the same health)
  wreckEnergy: 0.6, // reserve energy per frame while wrecking (the jetpack uses jetpackCost, 0.6 = 36/s)
  wreckRadius: 60, // enemy buildings this close to the pilot get wrecked
  buildHoldWheel: true, // hold build to turn the wheel, release to build what's selected (off = pressing builds at once)
  buildHoldStepSeconds: 0.45, // while build is held: seconds for the pointer to reach the next building
  energyBarTop: 200, // online HUD: energy at the top of the building menu (one scale for all energy bars)
  // ---- economy
  resStart: 100,
  resMaxStart: 100,
  resMaxMax: 400, // RES_MAX_MAX macro
  resMaxRate: 0.4, // RES_MAX_RATE macro (per second)
  resRate: 1, // base income per second
  towersIgnoreProduction: true, // defence towers fire at full rate whatever the production state (they have no upkeep)
  // ---- pilot
  playerMoveSpeed: 5,
  playerSpaceMoveSpeed: 30,
  jumpFrames: 30, // every jump pushes for this many frames, however long the key is held
  ySelfPushAdd: 25,
  yPushFactor: 0.5,
  ySlowDownFactor: 0.4,
  ySlowDownAddition: 5,
  jetpackForce: 0.43, // acceleration per frame while the jetpack fires
  jetpackCost: 0.6, // reserve energy per frame (36 per second)
  jetpackDirection: 'smart', // 'smart' = chosen when it starts (then fixed until you let go): away from the planet you jumped from, or from the one you're falling into, or towards a called ship; 'feet' = away from your feet when you press (fixed while held); 'planet' = always away from the nearest planet; 'screen' = up on screen
  jetpackSwitchRatio: 0.6, // 'smart': switch to a new planet when its surface is this much closer than the current one's (and you're closing in)
  jetpackSwitchDistance: 250, // 'smart': … or when you're closing in on it and its surface is nearer than this
  shipPickupRadius: 130, // grab a ship this close (was 80)
  callFallFactor: 0.15, // holding Up in the air: gravity is multiplied by this (you float while your ship comes)
  callDamp: 0.97, // … and your speed is multiplied by this every frame
  drag: 0.99,
  // ---- ships
  turnDrag: 0.8,
  minSpeed: 0.05,
  playerSpeedFactor: 1.2,
  playerTurnFactor: 0.8,
  roomMinWrap: 300, // ships further than this outside the arena die
  hitTestInterval: 3,
  structureRadius: 40, // min distance between buildings
  pickupOrderRange: 1500, // holding Up in the air picks your nearest ship within this range; only that ship comes (was 500, any ship)
  followOrderRange: 500,
  // ---- AI players
  aiTuningSet: 'auto', // AI style numbers: 'auto' = set 1 (1-vs-1) with 2 players, set 2 (free-for-all) with 3+; '1'; '2'
  aiFlexibility: 1, // 0 = AIs keep their style; 1 = up to half of the blend can shift towards what the situation calls for
  aiAdaptSeconds: 10, // how often an AI re-assesses the situation
  aiAdaptRate: 0.8, // how fast the blend shifts (share per minute)
  aiAdaptCommitSeconds: 30, // keep a response at least this long
  aiPureStyleChance: 0.4, // chance an AI plays one style only; otherwise it blends two (20–80 % … 80–20 %)
  aiBlendMin: 0.2, // smallest share of the second style in a blend
  aiIdleRunMin: 120, // an AI with nothing to do runs back and forth on its planet: shortest run (px)
  aiIdleRunMax: 420, // longest run (px)
  aiWaitJumpSeconds: 7, // waiting longer than this for energy: go to another planet meanwhile
  aiThreatRange: 1500, // enemy ships this close to a planet count as an attack on it
  // frames between decisions (lower = faster)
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
 *  targets:string|null, explosionSize:number, explosionTime:number, sprite:string, label:string,
 *  costStep:number}} BuildingDef  costStep: the cost rises by this for every one of these you already own */

/** @type {BuildingDef[]} in menu order (1..6) */
export const BUILDINGS = [
  { name: 'generator', label: 'Power generator', menu: 1, cost: 20, costStep: 1, supply: 3, hp: 1000, buildTime: 0, fireRate: 0, buildUnit: null, bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 25, sprite: 'spr_house' },
  { name: 'eye_factory', label: 'Eye fighter factory', menu: 2, cost: 10, costStep: 0, supply: -1, hp: 1000, buildTime: 180, fireRate: 0, buildUnit: 'eye_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 25, sprite: 'spr_fly_factory' },
  { name: 'dog_factory', label: 'Dog fighter factory', menu: 3, cost: 40, costStep: 0, supply: -4, hp: 1000, buildTime: 500, fireRate: 0, buildUnit: 'dog_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 25, sprite: 'spr_fish_factory' },
  { name: 'turret', label: 'Defense tower', menu: 4, cost: 60, costStep: 0, supply: 0, hp: 1000, buildTime: 0, fireRate: 80, buildUnit: null, bullet: 'turret_bullet', isGun: true, radarRange: 800, targets: 'air', explosionSize: 30, explosionTime: 25, sprite: 'spr_elephant' },
  { name: 'bird_factory', label: 'Bird bomber factory', menu: 5, cost: 60, costStep: 0, supply: -10, hp: 1000, buildTime: 700, fireRate: 0, buildUnit: 'bird_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 25, sprite: 'spr_bird_factory' },
  { name: 'octo_factory', label: 'Abomination factory', menu: 6, cost: 120, costStep: 0, supply: -40, hp: 1000, buildTime: 1200, fireRate: 0, buildUnit: 'octo_ship', bullet: null, isGun: false, radarRange: 0, targets: null, explosionSize: 30, explosionTime: 25, sprite: 'spr_octo_factory' },
];

/** @typedef {{name:string, accel:number, bullet:string, targets:string, fireRate:number, hp:number,
 * lifespan:number, radarRange:number, repairRate:number, patrolRate:number, stopDistance:number,
 * maxSpeed:number, turnAccel:number, turnMax:number, buildUnit:string|null, buildRate:number,
 * maxLoaded:number, explosionSize:number, explosionTime:number, patrolRange:number, sprite:string,
 * radius:number, sound:string|null, chargeFrames:number, reaimFrames:number, fireBandMin:number, fireBandMax:number,
 * recoilSpeed:number, recoilFrames:number, prefer:string}} ShipDef */

/** @type {Record<string, ShipDef>} */
export const SHIPS = {
  octo_fighter: { name: 'octo_fighter', accel: 0.3, bullet: 'fighter_bullet', targets: 'all', fireRate: 20, hp: 50, lifespan: 500, radarRange: 1000, repairRate: 0.3, patrolRate: 30, stopDistance: 40, maxSpeed: 5, turnAccel: 3, turnMax: 6, buildUnit: null, buildRate: 0, maxLoaded: 5, explosionSize: 5, explosionTime: 6, patrolRange: 120, chargeFrames: 0, reaimFrames: 0, fireBandMin: 0, fireBandMax: 0, recoilSpeed: 0, recoilFrames: 0, prefer: '', sprite: 'spr_bat', radius: 9, sound: null },
  bird_ship: { name: 'bird_ship', accel: 0.5, bullet: 'bird_bullet', targets: 'ground', fireRate: 130, hp: 300, lifespan: 2500, radarRange: 4000, repairRate: 0.1, patrolRate: 1000, stopDistance: 800, maxSpeed: 4, turnAccel: 0.2, turnMax: 5, buildUnit: null, buildRate: 0, maxLoaded: 2, explosionSize: 30, explosionTime: 25, patrolRange: 3000, chargeFrames: 180, reaimFrames: 120, fireBandMin: 850, fireBandMax: 1150, recoilSpeed: 2.5, recoilFrames: 30, prefer: '', sprite: 'spr_bird', radius: 20, sound: 'bird_created' },
  dog_ship: { name: 'dog_ship', accel: 0.3, bullet: 'dog_bullet', targets: 'all', fireRate: 35, hp: 250, lifespan: 1500, radarRange: 3000, repairRate: 0.02, patrolRate: 1000, stopDistance: 250, maxSpeed: 7, turnAccel: 1, turnMax: 3, buildUnit: null, buildRate: 0, maxLoaded: 5, explosionSize: 25, explosionTime: 19, patrolRange: 2000, chargeFrames: 0, reaimFrames: 0, fireBandMin: 0, fireBandMax: 0, recoilSpeed: 0, recoilFrames: 0, prefer: '', sprite: 'spr_fish', radius: 20, sound: 'dog_created' },
  eye_ship: { name: 'eye_ship', accel: 0.22, bullet: 'eye_bullet', targets: 'air', fireRate: 20, hp: 100, lifespan: 1000, radarRange: 1500, repairRate: 0.005, patrolRate: 120, stopDistance: 150, maxSpeed: 9, turnAccel: 0.8, turnMax: 2.5, buildUnit: null, buildRate: 0, maxLoaded: 10, explosionSize: 15, explosionTime: 13, patrolRange: 1500, chargeFrames: 0, reaimFrames: 0, fireBandMin: 0, fireBandMax: 0, recoilSpeed: 0, recoilFrames: 0, prefer: 'bird_ship', sprite: 'spr_fly', radius: 14, sound: 'eye_created1' },
  octo_ship: { name: 'octo_ship', accel: 0.11, bullet: 'octo_bullet', targets: 'all', fireRate: 180, hp: 600, lifespan: 3000, radarRange: 5000, repairRate: 0.01, patrolRate: 3000, stopDistance: 500, maxSpeed: 1.8, turnAccel: 0.5, turnMax: 1, buildUnit: 'octo_fighter', buildRate: 30, maxLoaded: 1, explosionSize: 50, explosionTime: 50, patrolRange: 3000, chargeFrames: 0, reaimFrames: 0, fireBandMin: 0, fireBandMax: 0, recoilSpeed: 0, recoilFrames: 0, prefer: '', sprite: 'spr_octo', radius: 32, sound: null },
};

/** @typedef {{name:string, type:'bullet'|'missile'|'laser', damage:number, lifespan:number, speed:number,
 * targets:string, radius:number, spread:number, radarRange:number, explosionSize:number, explosionTime:number,
 * laserRadius:number, wiggle:number, glow:number, laserRange:number, sprite:string|null}} BulletDef */

/** @type {Record<string, BulletDef>} */
export const BULLETS = {
  fighter_bullet: { name: 'fighter_bullet', type: 'laser', damage: 5, lifespan: 5, speed: 6, targets: 'air', radius: 10, spread: 3, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 5, wiggle: 2, glow: 5, laserRange: 80, sprite: null },
  bird_bullet: { name: 'bird_bullet', type: 'missile', damage: 12, lifespan: 200, speed: 10, targets: 'ground', radius: 80, spread: 0, radarRange: 0, explosionSize: 230, explosionTime: 25, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_bomb' },
  dog_bullet: { name: 'dog_bullet', type: 'bullet', damage: 50, lifespan: 180, speed: 6, targets: 'all', radius: 10, spread: 0, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_bullet' },
  eye_bullet: { name: 'eye_bullet', type: 'bullet', damage: 30, lifespan: 50, speed: 6, targets: 'air', radius: 10, spread: 0, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_bullet' },
  // NOTE: legacy sprite map used the key "octo_laser" (bug) - lasers are drawn procedurally anyway.
  octo_bullet: { name: 'octo_bullet', type: 'laser', damage: 3, lifespan: 50, speed: 0, targets: 'all', radius: 0, spread: 60, radarRange: 0, explosionSize: 0, explosionTime: 0, laserRadius: 75, wiggle: 3, glow: 50, laserRange: 600, sprite: null },
  turret_bullet: { name: 'turret_bullet', type: 'missile', damage: 10, lifespan: 250, speed: 20, targets: 'air', radius: 50, spread: 0, radarRange: 250, explosionSize: 160, explosionTime: 30, laserRadius: 0, wiggle: 0, glow: 0, laserRange: 0, sprite: 'spr_missile' },
};

/** Couch build menu (matches the original dashboard art), top to bottom, as menu numbers. */
export const COUCH_MENU_ORDER = [1, 2, 3, 4, 5, 6];
/** Online build menu, top to bottom: the original order, power generator first (Gil, 2 Dec 2026; it was most
 *  expensive first). The build wheel around the pilot uses the same order. */
export const menuOrderFor = (buildings) => [...buildings].sort((a, b) => a.menu - b.menu).map((b) => b.menu);
export const ONLINE_MENU_ORDER = menuOrderFor(BUILDINGS);

/**
 * AI play styles. Every AI plays one style or blends two: all numbers below are averaged by the blend weights.
 *   ecoSpare      energy/s surplus wanted before army buildings (a generator gives +3/s)
 *   genAbove      chance to still build a generator once the surplus is reached
 *   fill          share of a planet's spots to fill before moving on
 *   expand        chance per decision to move on once the planet is filled that far
 *   maxPlanets    stop expanding (except to the frontier) at this many planets
 *   frontier      0 = expand close to home, 1 = towards the target enemy
 *   neutral       preference for empty planets over enemy ones (1 = none)
 *   armyPlanets   planets held before any army building
 *   eye … octo    army mix weights
 *   birdSpare/birdDogs   bird factories need this surplus and this many dog factories
 *   octoSpare/octoPlanets  abomination factories need this surplus and planets
 *   defMin        guns + eye factories wanted on a planet that is under attack
 *   defEye/defTurret  defence mix
 *   hold          chance to defend an attacked planet (otherwise leave and build elsewhere)
 *   firstDog      1 = get a dog factory up as soon as the surplus allows
 *   gensPerPlanet build this many generators on each new planet before anything else
 *   jetReserve    energy kept back when using the jetpack
 *   raid          chance to lead the army in a ship once raidSize dogs/birds are around (Leader)
 *   saveOcto      chance to save up for abominations instead of spending on smaller things (Technology)
 *   steal         late in the match, go for weakly held enemy planets (Land-grabber)
 *   frontierEyes  eye factories wanted on a frontier planet before other buildings there
 *   spread        chance to move on even while the economy is below target (Land-grabber)
 *   forwardArmy   chance to first move towards the enemy before building a dog / bird / abomination factory, so its
 *                 ships reach the enemy (they only attack what comes within their radar)
 */
export const AI_STYLES = {
  economy: { ecoSpare: 40, genAbove: 0.25, fill: 1, expand: 0.12, maxPlanets: 99, frontier: 0, neutral: 1.6, armyPlanets: 6,
    eye: 1, dog: 3, turret: 0.6, bird: 2, octo: 1, birdSpare: 18, birdDogs: 2, octoSpare: 70, octoPlanets: 6,
    defMin: 2, defEye: 2, defTurret: 1, hold: 0.8, firstDog: 0, gensPerPlanet: 0, jetReserve: 70, raid: 0, raidSize: 6,
    saveOcto: 0, steal: 0, frontierEyes: 0, spread: 0, forwardArmy: 0 },
  aggressive: { ecoSpare: 30, genAbove: 0.4, fill: 0.9, expand: 0.7, maxPlanets: 99, frontier: 0.8, neutral: 1, armyPlanets: 1,
    eye: 0, dog: 5, turret: 0.3, bird: 3, octo: 0, birdSpare: 12, birdDogs: 2, octoSpare: 999, octoPlanets: 99,
    defMin: 3, defEye: 2, defTurret: 2, hold: 0.8, firstDog: 1, gensPerPlanet: 2, jetReserve: 20, raid: 0.5, raidSize: 5,
    saveOcto: 0, steal: 0, frontierEyes: 2, spread: 0, forwardArmy: 0.5 },
  technology: { ecoSpare: 30, genAbove: 0.35, fill: 1, expand: 0.2, maxPlanets: 5, frontier: 0.4, neutral: 1.3, armyPlanets: 2,
    eye: 2.5, dog: 0, turret: 2, bird: 1, octo: 3, birdSpare: 14, birdDogs: 0, octoSpare: 42, octoPlanets: 3,
    defMin: 3, defEye: 3, defTurret: 2, hold: 1, firstDog: 0, gensPerPlanet: 0, jetReserve: 50, raid: 0, raidSize: 6,
    saveOcto: 1, steal: 0, frontierEyes: 3, spread: 0, forwardArmy: 0.3 },
  leader: { ecoSpare: 30, genAbove: 0.4, fill: 0.8, expand: 0.2, maxPlanets: 6, frontier: 0.2, neutral: 1.3, armyPlanets: 1,
    eye: 1, dog: 3, turret: 1, bird: 2, octo: 0, birdSpare: 12, birdDogs: 1, octoSpare: 999, octoPlanets: 99,
    defMin: 2, defEye: 1, defTurret: 1, hold: 1, firstDog: 0.5, gensPerPlanet: 0, jetReserve: 30, raid: 1, raidSize: 7,
    saveOcto: 0, steal: 0, frontierEyes: 3, spread: 0, forwardArmy: 0 },
  landgrab: { ecoSpare: 30, genAbove: 0.5, fill: 0.15, expand: 0.9, maxPlanets: 99, frontier: 0, neutral: 3, armyPlanets: 3,
    eye: 3, dog: 1.5, turret: 2, bird: 0.5, octo: 0, birdSpare: 16, birdDogs: 2, octoSpare: 999, octoPlanets: 99,
    defMin: 3, defEye: 1, defTurret: 1, hold: 1, firstDog: 0, gensPerPlanet: 2, jetReserve: 15, raid: 0, raidSize: 6,
    saveOcto: 0, steal: 1, frontierEyes: 0, spread: 0.3, forwardArmy: 0 },
  saboteur: { ecoSpare: 30, genAbove: 0.3, fill: 0.6, expand: 0.3, maxPlanets: 99, frontier: 0.5, neutral: 1.2, armyPlanets: 1,
    eye: 1.5, dog: 0.5, turret: 1, bird: 3, octo: 0, birdSpare: 14, birdDogs: 0, octoSpare: 999, octoPlanets: 99,
    defMin: 2, defEye: 1, defTurret: 1, hold: 0.8, firstDog: 0, gensPerPlanet: 0, jetReserve: 30, raid: 0, raidSize: 6,
    saveOcto: 0, steal: 0, frontierEyes: 0, spread: 0, forwardArmy: 0.7 },
};
/** a copy of a style table with some numbers changed */
const withChanges = (base, changes) => {
  const out = JSON.parse(JSON.stringify(base));
  for (const [style, kv] of Object.entries(changes)) Object.assign(out[style], kv);
  return /** @type {typeof base} */ (out);
};

/**
 * Set 2: tuned for free-for-alls (3+ players) — set 1 with these changes. Every style except Economy puts more
 * into its economy before building an army (in a crowd, the others fight each other while a greedy player grows).
 * See docs/09-ai-styles.md.
 */
export const AI_STYLES_FFA = withChanges(AI_STYLES, {
  aggressive: { ecoSpare: 40, genAbove: 0.55, armyPlanets: 2 },
  technology: { ecoSpare: 40, genAbove: 0.5, armyPlanets: 3, maxPlanets: 8, saveOcto: 0.5, octoSpare: 55 },
  leader: { ecoSpare: 40, genAbove: 0.55, armyPlanets: 2 },
  landgrab: { ecoSpare: 45, genAbove: 0.6, armyPlanets: 4, spread: 0.1, gensPerPlanet: 3, fill: 0.5, expand: 0.5, defMin: 4, dog: 2.5, eye: 3.5 },
  saboteur: { ecoSpare: 42, genAbove: 0.45, armyPlanets: 2, forwardArmy: 0.5 },
});

/** AI tuning sets, chosen with GAME.aiTuningSet ('auto' = set 1 for 2 players, set 2 for 3 or more) */
export const AI_TUNING_SETS = {
  1: { label: 'Set 1 — tuned for 1-vs-1', styles: AI_STYLES },
  2: { label: 'Set 2 — tuned for free-for-all', styles: AI_STYLES_FFA },
};

export const AI_STYLE_LABELS = { economy: 'Economy', aggressive: 'Aggressive', technology: 'Technology', leader: 'Leader', landgrab: 'Land-grabber', saboteur: 'Saboteur' };

/**
 * @typedef {{game: typeof GAME, buildings: BuildingDef[], ships: Record<string, ShipDef>,
 *   bullets: Record<string, BulletDef>, aiSets: Record<string, typeof AI_STYLES>}} Config
 */

/** the AI style table to use for a match with this many players */
export function aiStylesFor(cfg, players) {
  const want = String(cfg.game.aiTuningSet);
  const id = want === 'auto' ? (players > 2 ? '2' : '1') : want;
  return cfg.aiSets[id] || cfg.aiSets['1'];
}

/**
 * A full, independent copy of all game parameters with `overrides` applied. Overrides look like
 * { game: {key: value}, buildings: {generator: {cost: 25}}, ships: {...}, bullets: {...} }.
 * Unknown keys and values of the wrong type are ignored, numbers must be finite.
 * @returns {Config}
 */
/**
 * Build-tree mode: on an empty spot the two build buttons make the two roots; standing on your own building they
 * upgrade it to one of its two children. Names are building names.
 */
/** one-button build: the order a spot cycles through (generators only where they may be built) */
export const CAROUSEL_ORDER = ['generator', 'eye_factory', 'dog_factory', 'turret', 'bird_factory', 'octo_factory'];

export const BUILD_TREE = {
  root: ['generator', 'eye_factory'],
  generator: ['turret', 'octo_factory'],
  eye_factory: ['dog_factory', 'bird_factory'],
};
/** the building a building is upgraded from (null for the roots) */
export const treeParent = (name) => Object.keys(BUILD_TREE).find((k) => k !== 'root' && BUILD_TREE[k].includes(name)) || null;

/**
 * Build-tree mode has its own set of parameters: a copy of the classic defaults with these changes, then the
 * player's tree-mode overrides (saved separately, under overrides.tree). Upgrade costs are the classic cost minus
 * the building it's upgraded from; the first power generator is cheaper (they get dearer with every one).
 */
export const TREE_DEFAULTS = {
  game: { buildMode: 'tree' },
  buildings: {
    generator: { cost: 10 },
    eye_factory: { cost: 10 },
    dog_factory: { cost: 30 }, // 40 − eye factory
    bird_factory: { cost: 50 }, // 60 − eye factory
    turret: { cost: 40 }, // 60 − generator
    octo_factory: { cost: 100 }, // 120 − generator
  },
};

/**
 * Generator-spot mode has its own parameter set too: generators can only go on a planet's generator spots (a few,
 * side by side), so each one gives much more; they are tougher (2000 health), don't get dearer, and a planet works
 * for you only with one of your generators on it.
 */
export const SPOTS_DEFAULTS = {
  game: { genMode: 'spots', needGenerator: true },
  buildings: {
    generator: { cost: 25, costStep: 0, hp: 2000, supply: 6 },
  },
};

/** which parameter set a match uses: 'tree' (build-tree mode), 'spots' (generator spots) or 'everywhere' */
export const setKind = (o) => (o?.buildMode === 'tree' ? 'tree' : o?.genMode === 'spots' ? 'spots' : 'everywhere');

/**
 * @param {any} overrides the 'generators everywhere' overrides at the top level, the generator-spot set under
 *   .spots and the build-tree set under .tree; .buildMode ('classic' | 'carousel' | 'tree') and .genMode
 *   ('everywhere' | 'spots') pick the match's build method and which set it uses
 */
export function makeConfig(overrides = {}) {
  const cfg = JSON.parse(JSON.stringify({ game: GAME, buildings: BUILDINGS, ships: SHIPS, bullets: BULLETS,
    aiSets: Object.fromEntries(Object.entries(AI_TUNING_SETS).map(([k, v]) => [k, v.styles])) }));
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
  const applyAll = (o) => {
    if (!o || typeof o !== 'object') return;
    apply(cfg.game, o.game);
    for (const b of cfg.buildings) apply(b, o.buildings?.[b.name]);
    for (const [n, d] of Object.entries(cfg.ships)) apply(d, o.ships?.[n]);
    for (const [n, d] of Object.entries(cfg.bullets)) apply(d, o.bullets?.[n]);
    // per tuning set: o.aiSet1 / aiSet2 (older saved overrides used "aiStyles" = set 1)
    for (const [id, styles] of Object.entries(cfg.aiSets)) {
      for (const [n, d] of Object.entries(styles)) {
        apply(d, o['aiSet' + id]?.[n]);
        if (id === '1') apply(d, o.aiStyles?.[n]);
      }
    }
  };
  const kind = setKind(overrides);
  if (kind === 'tree') applyAll(TREE_DEFAULTS), applyAll(overrides.tree);
  else if (kind === 'spots') applyAll(SPOTS_DEFAULTS), applyAll(overrides.spots);
  else applyAll(overrides);
  cfg.game.buildMode = kind === 'tree' ? 'tree' : overrides.buildMode === 'carousel' ? 'carousel' : 'classic';
  cfg.game.genMode = kind === 'spots' ? 'spots' : 'everywhere';
  // "offer other building methods" counts in whichever set it was switched on
  const sco = [overrides.game, overrides.spots?.game, overrides.tree?.game].find((x) => x && x.showControlOptions !== undefined);
  if (sco) cfg.game.showControlOptions = !!sco.showControlOptions;
  return cfg;
}

/**
 * Change a running match's parameters: rebuild the config from the defaults + overrides and copy it into the
 * existing objects, so everything holding a reference (pilots, ships, buildings) sees the new values at once.
 * Values copied into an object when it was made (a ship's top speed, the map layout…) only change for new ones.
 * @param {Config} cfg @param {any} overrides
 */
export function applyConfig(cfg, overrides) {
  // the build method and generator mode stay as they are (the generator mode is fixed for the match; the build method
  // has its own switch, setBuildMethod)
  const nc = makeConfig({ ...overrides, buildMode: cfg.game.buildMode, genMode: cfg.game.genMode });
  Object.assign(cfg.game, nc.game);
  nc.buildings.forEach((b, i) => { if (cfg.buildings[i]) Object.assign(cfg.buildings[i], b); });
  for (const k of ['ships', 'bullets']) for (const [n, d] of Object.entries(nc[k])) if (cfg[k][n]) Object.assign(cfg[k][n], d);
  for (const [id, styles] of Object.entries(nc.aiSets)) for (const [n, d] of Object.entries(styles)) if (cfg.aiSets[id]?.[n]) Object.assign(cfg.aiSets[id][n], d);
  return cfg;
}

export const STRUCTURE_RADIUS = 25; // hit radius of buildings
