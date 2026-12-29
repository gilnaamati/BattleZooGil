// @ts-check
// The parameters page: every game parameter in foldable sections, saved as overrides in this browser.
import { AI_TUNING_SETS, AI_STYLE_LABELS, makeConfig, setKind } from '../sim/data.js?v=25bf874';
import { loadOverrides, saveOverrides, countChanged, setOf } from './params.js?v=25bf874';
import { VERSION } from './version.js?v=25bf874';

/** [title, [key, label, help][]] — sections of the general game parameters
 * @type {[string, string[][]][]} */
const SECTIONS = [
  ['Circular map (default online)', [
    ['playerCircleRadiusMin', 'Player territory radius — min', 'Every player gets a circle of the same radius, chosen at random between min and max …'],
    ['playerCircleRadiusMax', 'Player territory radius — max', ''],
    ['playerCircleRadiusPerPlayer', 'Territory radius per player', '… plus this × number of players (negative: more players = smaller territories)'],
    ['playerCircleRadiusFloor', 'Territory radius — never below', ''],
    ['playerCircleGap', 'Gap between neighbouring territories', ''],
    ['commonRadiusMin', 'Common circle radius — min', 'Territories are centred on the edge of this circle: random between min and max …'],
    ['commonRadiusMax', 'Common circle radius — max', ''],
    ['commonRadiusPerPlayer', 'Common circle radius per player', '… plus this × players; never smaller than needed for equally spaced, non-overlapping territories'],
    ['commonPlanetsMin', 'Common planets — min', 'Neutral planets in the shared middle: random between min and max …'],
    ['commonPlanetsMax', 'Common planets — max', ''],
    ['commonPlanetsPerPlayer', 'Common planets per player', '… plus this × players (added to both)'],
    ['commonSpotsBase', 'Common building spots — base', 'Total spots on the common planets: base + per player × players'],
    ['commonSpotsPerPlayer', 'Common building spots per player', ''],
    ['centerPlanetDensity', 'Middle: planets per million px²', 'Neutral planets filling the empty middle inside the ring of player territories, by area (0 = none)'],
    ['centerFillRadius', 'Middle: how far out', 'Share of the way from the centre to the territories that counts as the middle'],
    ['centerSpotsMin', 'Middle planets: spots — min', ''],
    ['centerSpotsMax', 'Middle planets: spots — max', ''],
    ['giantPlanetsMin', 'Giant planets — min', 'Huge planets near the centre (part of the middle planets), always guarded by neutral towers'],
    ['giantPlanetsMax', 'Giant planets — max', ''],
    ['giantSpotsMin', 'Giant planets: spots — min', ''],
    ['giantSpotsMax', 'Giant planets: spots — max', ''],
    ['giantTurretsMin', 'Towers on each giant — min', ''],
    ['giantTurretsMax', 'Towers on each giant — max', ''],
    ['planetJitterMin', 'Random planet shift — min', 'After placing, every planet moves this far in a random direction, so the map looks organic'],
    ['planetJitterMax', 'Random planet shift — max', ''],
    ['planetMaxGap', 'Longest gap to a neighbour', 'When the map is made, a planet further than this from its nearest neighbour is pulled closer, so none is cut off'],
    ['mapEdgeMargin', 'Map edge margin', 'The round map encloses the planet farthest from the centre plus this margin'],
  ]],
  ['Player territories & rectangle map', [
    ['onlineMapStyle', 'Online map style', '"circular" = player territories around a common centre (see the Circular map section). "rectangle" = one rectangular area per player. "classic" = original mirrored map, 2 players only'],
    ['spotsPerPlayer', 'Building spots per player', 'Every player\'s territory (circle or rectangle) gets this many building spots in total (the original had 104 per side)'],
    ['planetsPerPlayerMin', 'Planets per player — min', 'The spots are split over a random number of planets in this range'],
    ['planetsPerPlayerMax', 'Planets per player — max', ''],
    ['spotsPerPlanetMin', 'Spots per planet — min', 'Smallest planet (planet size grows with its spots)'],
    ['spotsPerPlanetMax', 'Spots per planet — max', 'Biggest planet'],
    ['areaWidthMin', 'Player area width — min', 'Rectangle map: each player adds a rectangle of random size'],
    ['areaWidthMax', 'Player area width — max', ''],
    ['areaHeightMin', 'Player area height — min', ''],
    ['areaHeightMax', 'Player area height — max', ''],
    ['mapAspect', 'Preferred map shape (width : height)', 'Used to arrange the player areas in rows, and to decide where a mid-game player\'s area is added'],
    ['mapCornerRadius', 'Map corner rounding', ''],
    ['planetsMinSpace', 'Distance between planets', 'Minimum gap between planet surfaces when the map is made (also used by the classic map)'],
    ['edgeMinSpace', 'Distance to the map edge', 'Minimum gap between a planet and the map edge when the map is made'],
    ['winShareRandom', 'Planets needed to win (share, 2 players)', 'Share of all planets you must hold for the countdown with 2 players, e.g. 0.65 = 65 %'],
    ['winSharePerPlayer', 'Share change per extra player', '-0.05 = 5 % less for every player beyond 2 (4 players 55 %, 6 players 45 %)'],
    ['winShareMin', 'Share never below', ''],
    ['allowJoinMidGame', 'Allow joining a running match', 'A player (or AI) joining mid-game adds one more player area to the map'],
  ]],
  ['Classic map (couch / 2 players)', [
    ['couchMapStyle', 'Couch map style', '"classic" = the original mirrored map, "circular" or "rectangle" = the online map generators'],
    ['arenaWidth', 'Arena width', ''], ['arenaHeight', 'Arena height', ''],
    ['planetsPerSide', 'Planets per side', ''], ['buildingSpots', 'Building spots per side', ''],
    ['buildingPDev', 'Planet size variation (spots)', ''], ['winNumber', 'Planets needed to win', ''],
  ]],
  ['Nebulae', [
    ['nebulaeBase', 'Nebula strips — base', 'Number of strips = base + per player × players. Long winding clouds that turn with the galaxy and flow around planets. Ships fly slowly inside, and ships and towers can\'t target a ship inside a nebula or behind one'],
    ['nebulaePerPlayer', 'Nebula strips — per player', ''],
    ['nebulaLengthMin', 'Length — min', ''],
    ['nebulaLengthMax', 'Length — max', ''],
    ['nebulaWidthMin', 'Half-width — min', 'Strips narrow near planets and at their ends'],
    ['nebulaWidthMax', 'Half-width — max', ''],
    ['nebulaPlanetRepelDistance', 'Pushes planets within', ''],
    ['nebulaPlanetRepelForce', 'Push strength', ''],
    ['nebulaShipSpeed', 'Ship speed inside', '0.5 = half speed'],
    ['nebulaHides', 'Hides ships', ''],
    ['nebulaSafeDistance', 'Not this close to a start', ''],
  ]],
  ['Neutral towers', [
    ['neutralTurretShare', 'Share of far planets with towers', 'Planets away from every start that begin with neutral defence towers (0 = none). They shoot every player\'s ships, and a planet with one can\'t be owned until it is destroyed'],
    ['neutralTurretsMin', 'Towers per planet — min', ''],
    ['neutralTurretsMax', 'Towers per planet — max', ''],
    ['neutralTurretSafeDistance', 'Not this close to a start', ''],
  ]],
  ['Planets', [
    ['buildingCirc', 'Surface per building spot', 'Planet diameter = spots × this ÷ π'],
    ['planetMass', 'Gravity mass', ''], ['planetRange', 'Gravity range', ''], ['planetPushRange', 'Atmosphere height', 'How close a pilot must be to stand on the planet'],
    ['planetRotationMax', 'Rotation speed — max (°/frame)', 'Each planet turns at a random speed up to this, either direction'],
    ['planetFactoryPush', 'Factory push', 'Each factory pushes its planet towards the planet\'s centre (away from the factory\'s side)'],
    ['planetRepelDistance', 'Planet repel distance', 'Planets closer than this push each other apart'],
    ['planetRepelForce', 'Planet repel force', ''],
    ['edgeRepelDistance', 'Edge repel distance', 'Planets closer than this to the map edge are pushed back in'],
    ['edgeRepelForce', 'Edge repel force', ''],
    ['planetWeight', 'Weight', 'Higher = forces move planets less'],
    ['planetSizeWeightPower', 'Weight grows with size ^', 'Weight = Weight × (size / 300) ^ this: 0 = all planets equally heavy, 1.5 = small planets much lighter than big ones'],
    ['planetGravitySizePower', 'Pilot gravity grows with size ^', '0 = every planet pulls pilots the same; 1 = bigger planets pull harder'],
    ['planetDrag', 'Drag', 'Velocity kept per frame (0.99996 = almost none; the slow loss of speed makes the galaxy contract)'],
    ['planetMaxSpeed', 'Max speed (px/frame)', ''],
    ['boxMapPlanetDrag', 'Rectangle / classic maps: drag', 'Those maps don\'t swirl: planets only drift, pushed by factories and each other'],
    ['boxMapPlanetMaxSpeed', 'Rectangle / classic maps: max speed', ''],
    ['planetCenterPull', 'Pull to the centre (round maps)', 'Every planet is pulled towards the map centre, the same for every size (px/frame² at 1000 px from the centre; 0 = off)'],
    ['planetCenterPullPower', 'Pull grows with distance ^', '0.5 = gently stronger further out; 1 = like a spring. Below 1 inner planets circle faster than outer ones, so planets keep passing each other'],
    ['planetOrbitSpeed', 'Start circling at', 'Planets start moving sideways at this share of the speed that keeps them circling the centre (0 = they fall straight in and pile up; 1 = no contraction except from drag)'],
  ]],
  ['Rules & economy', [
    ['winByShare', 'Win by holding a share of the planets', 'Hold the share (Planets needed to win) for the win countdown. Also on the title screen and in the lobby: Win conditions'],
    ['winCountdownSeconds', 'Win countdown (seconds)', ''],
    ['winByTime', 'Win by time limit', 'When the time runs out, whoever holds the most planets wins; a tie plays on (overtime) until it breaks. If both win conditions are off, the share stays on'],
    ['timeLimitMinutes', 'Time limit (minutes)', ''],
    ['maxPlayers', 'Max players', ''],
    ['resStart', 'Starting energy', ''], ['resMaxStart', 'Starting max energy', ''], ['resMaxMax', 'Max energy cap', ''],
    ['resMaxRate', 'Max energy growth / second', ''], ['resRate', 'Base income / second', ''],
    ['towersIgnoreProduction', 'Towers ignore production', 'Defence towers fire at full rate even in low or no production (they have no upkeep). Off = they slow down and stop with the factories, like the original'],
  ]],
  ['Pilot, jump & jetpack', [
    ['playerMoveSpeed', 'Walk speed', ''], ['playerSpaceMoveSpeed', 'Jump sideways angle (°)', 'Jumping while walking tilts the jump by this much'],
    ['jumpFrames', 'Jump length (frames)', 'Every jump pushes this long, however long jump is held'],
    ['ySelfPushAdd', 'Jump push', ''], ['yPushFactor', 'Jump release from the ground', ''],
    ['ySlowDownFactor', 'Jump push decay', ''], ['ySlowDownAddition', 'Jump push base', ''],
    ['jetpackForce', 'Jetpack push / frame', 'Press jump again in the air and hold it'],
    ['jetpackCost', 'Jetpack energy / frame', '× 60 = energy per second'],
    ['jetpackDirection', 'Jetpack direction', '"feet" = away from your feet (the planet you are falling to) at the moment you press, kept while you hold; "planet" = always away from the nearest planet; "screen" = straight up on screen'],
    ['shipPickupRadius', 'Grab-a-ship distance', ''], ['drag', 'Pilot drag', ''],
  ]],
  ['Ships (general)', [
    ['turnDrag', 'Turn drag', ''], ['minSpeed', 'Min speed', ''], ['playerSpeedFactor', 'Piloted speed bonus', ''],
    ['playerTurnFactor', 'Piloted turn factor', ''], ['roomMinWrap', 'Lost outside the map after', ''],
    ['hitTestInterval', 'Hit test every (frames)', ''], ['structureRadius', 'Min distance between buildings', ''],
    ['pickupOrderRange', 'Pick-up call range', ''], ['followOrderRange', 'Escort range', ''],
  ]],
  ['Building methods, changing & wrecking', [
    ['showControlOptions', 'Offer other building methods', 'true: the game setup card also offers the one-button build and the build tree (and C in the pause / Esc menu switches during a match). false: always the classic menu'],
    ['changeBuildings', 'Change your own buildings', 'true: build on your own building to change it into the selected one — you pay only the difference when the new one costs more; a cheaper one is free (nothing back)'],
    ['pilotWreck', 'Wreck enemy buildings by hand', 'true: hold build next to enemy buildings to wreck them; it burns reserve energy like the jetpack'],
    ['wreckHoldSeconds', 'Wreck: hold before it starts (s)', 'A quicker press still builds'],
    ['wreckSeconds', 'Wreck: seconds for the toughest building', 'Seconds of wrecking that destroy the building type with the most health (2000-health generators in the generator-spot set, 1000 otherwise); every enemy building in reach loses the same health'],
    ['wreckEnergy', 'Wreck: energy per frame', 'Reserve energy burnt per frame while wrecking (0.6 = 36/s, like the jetpack)'],
    ['wreckRadius', 'Wreck: reach (px)', 'Enemy buildings this close to your pilot get wrecked'],
  ]],
  ['Generator spots & one-button build', [
    ['genSpotShare', 'Generator spots per planet (share)', 'Generator-spot matches: about this share of a planet\'s spots are generator spots, side by side (random, so bigger planets get more). Every player\'s territory gets the same number'],
    ['genSpotsMax', 'Most generator spots on a planet', ''],
    ['genSpotsGiantMax', 'Most generator spots on a giant planet', ''],
    ['needGenerator', 'A planet needs your generator', 'true: your buildings on a planet only work (and the planet is only yours) while one of your — or an ally\'s — generators stands on it'],
    ['carouselTapSeconds', 'One button: Down tap (s)', 'Down released sooner than this = back one building; held longer = take your building down'],
    ['demolishSeconds', 'One button: take down your building (s)', 'Hold Down this long on your own building to remove it (no refund), or to drop an unfinished change'],
  ]],
  ['Player aura', [
    ['auraRadius', 'Aura radius', 'Your own ships within this distance of you are boosted (0 = no aura)'],
    ['auraFireRateBonus', 'Aura fire-rate bonus', '0.1 = ships inside fire 10 % faster'],
    ['auraStopsAgeing', 'Ships inside don\'t age', 'Ships normally die of old age after their lifespan'],
    ['auraResetLifeOnExit', 'Full life again when leaving', 'true: a ship leaving the aura gets its whole lifespan back; false: it ages on from where it was when it entered'],
  ]],
  ['Online HUD', [
    ['buildHoldWheel', 'Hold build to choose', 'On: hold the build button and the wheel turns to the next building every few tenths of a second; release to build the one in the ring (jumping cancels). Off: pressing build builds at once'],
    ['buildHoldStepSeconds', 'Hold-to-choose speed (s per building)', 'While build is held: how long the pointer takes to reach the next building'],
    ['buildMenuStyle', 'Building choice display', 'What shows around your pilot when you choose a building: row = a row of buildings above you, column = a column beside you, ring = the wheel around you with the power gauge. F2 cycles them during a game (for testing)'],
    ['buildWheelRadius', 'Build wheel radius (buildings, px)', 'How far from your pilot the buildings sit on the wheel'],
    ['powerWheelRadius', 'Power wheel radius (px)', 'How far from your pilot the power + energy gauge is drawn (around the buildings)'],
    ['buildWheelPointer', 'Build wheel pointer (clock hour)', 'Where the pointer of the round building display around your pilot sits: 3 = right, 2 = up-right, 12 = top'],
    ['energyBarTop', 'Energy at the top of the building menu', 'Scale of the energy bars on the right: a bar reaching the top of the menu = this much energy'],
  ]],
  ['AI players', [
    ['aiEasyReaction', 'Easy — frames between decisions', ''], ['aiMediumReaction', 'Medium — frames between decisions', ''],
    ['aiHardReaction', 'Hard — frames between decisions', ''],
    ['aiTuningSet', 'AI tuning set', '"auto" = set 1 (tuned for 1-vs-1) with 2 players, set 2 (tuned for free-for-all) with 3 or more; or always "1" / "2". Each set has its own style tables below'],
    ['aiFlexibility', 'Flexibility', '0 = an AI keeps its style all match; 1 = up to half of its blend can shift towards what the situation calls for (dig in when attacked, gang up on a near-winner, bomb a rich open enemy, grab planets when behind on time, grow when ahead). Easy AIs never adapt, medium ones less and slower'],
    ['aiAdaptSeconds', 'Re-assess every (s)', ''],
    ['aiAdaptRate', 'Shift speed (share per minute)', ''],
    ['aiAdaptCommitSeconds', 'Keep a response at least (s)', ''],
    ['aiPureStyleChance', 'Chance of a pure style', 'Each AI plays one style (Economy, Aggressive, Technology, Leader, Land-grabber, Saboteur) or blends two; the style tables are under "AI styles"'],
    ['aiBlendMin', 'Blend — smallest share', '0.2 = a blend is somewhere between 20/80 and 80/20'],
    ['aiIdleRunMin', 'Idle run — shortest (px)', 'An AI with nothing to do runs back and forth on its planet'],
    ['aiIdleRunMax', 'Idle run — longest (px)', ''],
    ['aiWaitJumpSeconds', 'Wait before moving on (s)', 'Waiting longer than this for energy: go to another planet meanwhile'],
    ['aiThreatRange', 'Threat distance', 'Enemy ships this close to a planet count as an attack on it'],
  ]],
];
const CHOICES = { buildMenuStyle: ['row', 'column', 'ring'], onlineMapStyle: ['circular', 'rectangle', 'classic'], couchMapStyle: ['classic', 'circular', 'rectangle'], jetpackDirection: ['feet', 'planet', 'screen'], aiTuningSet: ['auto', '1', '2'] };
const SKIP_TABLE_KEYS = new Set(['name', 'menu', 'sprite', 'label', 'sound', 'buildUnit', 'bullet', 'targets', 'type']);

let ov = loadOverrides();
const $ = (s) => /** @type {HTMLElement} */ (document.querySelector(s));
// Three parameter sets: "generators everywhere" at the top level, "generator spots" under ov.spots and the build-tree
// mode under ov.tree (their defaults are the first set's with a few changes, see SPOTS_DEFAULTS / TREE_DEFAULTS).
// The page edits the set picked at the top (ov.editSet, by default the one the game setup card uses).
const editSet = () => ov.editSet || setKind(ov);
const defaultsOf = (k) => makeConfig(k === 'tree' ? { buildMode: 'tree' } : k === 'spots' ? { genMode: 'spots' } : {});
/** defaults of the set being edited */
let D = defaultsOf(editSet());
const AI_DEF = (id) => D.aiSets[id];

function getOv(group, sub, key) {
  const k = editSet(), o = k === 'tree' ? ov.tree || {} : k === 'spots' ? ov.spots || {} : ov;
  return sub ? o[group]?.[sub]?.[key] : o[group]?.[key];
}
function setOv(group, sub, key, value) {
  const o = setOf(ov, editSet());
  if (sub) { o[group] ||= {}; o[group][sub] ||= {}; if (value === undefined) delete o[group][sub][key]; else o[group][sub][key] = value; }
  else { o[group] ||= {}; if (value === undefined) delete o[group][key]; else o[group][key] = value; }
  saveOverrides(ov);
  ov = loadOverrides();
  refreshCounts();
}

/** one parameter row */
function row(group, sub, key, def, label, help) {
  const r = document.createElement('div');
  r.className = 'row';
  const id = `p-${group}-${sub || ''}-${key}`;
  const lab = document.createElement('label');
  lab.htmlFor = id;
  lab.innerHTML = `${label || key}<span class="key">${key}</span>`;
  let input;
  if (typeof def === 'boolean') {
    input = document.createElement('select');
    for (const v of ['true', 'false']) input.add(new Option(v, v));
  } else if (CHOICES[key]) {
    input = document.createElement('select');
    for (const v of CHOICES[key]) input.add(new Option(v, v));
  } else {
    input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
  }
  input.id = id;
  const cur = getOv(group, sub, key);
  input.value = String(cur ?? def);
  const mark = () => r.classList.toggle('changed', getOv(group, sub, key) !== undefined);
  input.addEventListener('change', () => {
    let v = typeof def === 'boolean' ? input.value === 'true' : typeof def === 'number' ? Number(input.value) : input.value;
    if (typeof def === 'number' && !Number.isFinite(v)) v = def;
    setOv(group, sub, key, v === def ? undefined : v);
    input.value = String(v);
    mark();
  });
  const reset = document.createElement('button');
  reset.className = 'reset';
  reset.title = `reset to ${def}`;
  reset.textContent = '↺';
  reset.onclick = () => { setOv(group, sub, key, undefined); input.value = String(def); mark(); };
  const h = document.createElement('div');
  h.className = 'help';
  h.innerHTML = `${help || ''} <span class="def">default ${def}</span>`;
  r.append(lab, input, reset, h);
  mark();
  return r;
}

function section(title, rows, nested = false) {
  const d = document.createElement('details');
  const s = document.createElement('summary');
  s.innerHTML = `<span>${title}</span><span class="n"></span><span class="sp"></span>`;
  const box = document.createElement('div');
  box.className = 'rows';
  rows.forEach((r) => box.append(r));
  d.append(s, box);
  if (nested) d.classList.add('nested');
  return d;
}

function table(title, group, entries, labelOf) {
  const outer = section(title, []);
  for (const [name, def] of entries) {
    const rows = Object.entries(def)
      .filter(([k, v]) => !SKIP_TABLE_KEYS.has(k) && (typeof v === 'number' || typeof v === 'boolean'))
      .map(([k, v]) => row(group, name, k, v, k, ''));
    outer.querySelector('.rows')?.append(section(labelOf(name, def), rows, true));
  }
  return outer;
}

const SET_NOTES = {
  everywhere: '<b>Generators anywhere.</b> The parameters for matches where power generators can go on any building spot — with the classic menu or the one-button build (both chosen on the game setup card, on the title screen or in the lobby).',
  spots: '<b>Generator spots.</b> The parameters for matches where generators can only go on each planet\'s generator spots (a few, side by side) and a planet works for you only with one of your generators on it. A separate set: it starts as a copy of the first one with stronger, tougher generators that don\'t get dearer.',
  tree: '<b>Build tree mode.</b> On a planet: <b>X</b> / <b>Z</b> (or your two buttons) build a power generator or an eye factory on a free spot; standing on your own building they upgrade it (eye factory → dog / bird, generator → tower / abomination). <b>↑</b> jumps, <b>↓</b> sells the building you stand on for half of everything it cost, <b>Space</b> shows the tree. A separate set: it starts as a copy of the first one (upgrades cost less — the building they grow from is already paid — and the first generator costs 10).',
};

function build() {
  const k = editSet();
  D = defaultsOf(k);
  const G = D.game;
  /** @type {any} */ ($('#editSet')).value = k;
  $('#modeNote').innerHTML = SET_NOTES[k] + (k === setKind(ov) ? ' <i>(the set your game setup uses now)</i>' : '');
  const root = $('#sections');
  root.innerHTML = '';
  const listed = new Set(['buildMode', 'genMode']); // chosen on the game setup card
  for (const [title, keys] of SECTIONS) {
    root.append(section(title, keys.filter(([k]) => !listed.has(k)).map(([k, label, help]) => { listed.add(k); return row('game', null, k, G[k], label, help); })));
  }
  const other = Object.keys(G).filter((k) => !listed.has(k));
  if (other.length) root.append(section('Other', other.map((k) => row('game', null, k, G[k], k, ''))));
  root.append(table('Buildings', 'buildings', D.buildings.map((b) => [b.name, b]), (n, d) => d.label));
  root.append(table('Ships', 'ships', Object.entries(D.ships), (n) => n.replace('_', ' ')));
  root.append(table('Weapons', 'bullets', Object.entries(D.bullets), (n) => n.replace('_', ' ')));
  for (const [id, set] of Object.entries(AI_TUNING_SETS)) {
    root.append(table(`AI styles — ${set.label}`, 'aiSet' + id, Object.entries(AI_DEF(id)), (n) => AI_STYLE_LABELS[n] || n));
  }
  refreshCounts();
}
$('#editSet').addEventListener('change', () => {
  ov.editSet = /** @type {any} */ ($('#editSet')).value;
  saveOverrides(ov);
  ov = loadOverrides();
  build();
});

/** changed-value counters on every section header */
function refreshCounts() {
  const n = countChanged(ov, editSet());
  $('#count').textContent = n ? `${n} changed` : 'all defaults';
  document.querySelectorAll('details').forEach((d) => {
    const k = d.querySelectorAll('.row.changed').length;
    const span = d.querySelector(':scope > summary .n');
    if (span) span.textContent = k ? `${k} changed` : '';
  });
}
document.addEventListener('change', () => setTimeout(refreshCounts, 0));
document.addEventListener('click', (e) => { if (/** @type {HTMLElement} */ (e.target).classList?.contains('reset')) setTimeout(refreshCounts, 0); });

$('#resetAll').onclick = () => {
  const k = editSet();
  if (!countChanged(ov, k)) return;
  if (!confirm(`Put every parameter of the "${{ everywhere: 'generators anywhere', spots: 'generator spots', tree: 'build tree' }[k]}" set back to its default?`)) return;
  if (k === 'tree') ov.tree = {};
  else if (k === 'spots') ov.spots = {};
  else ov = { buildMode: ov.buildMode, genMode: ov.genMode, editSet: ov.editSet, tree: ov.tree, spots: ov.spots };
  saveOverrides(ov); ov = loadOverrides(); build();
};
$('#expand').onclick = () => {
  const open = $('#expand').textContent === 'open all';
  document.querySelectorAll('details').forEach((d) => { /** @type {HTMLDetailsElement} */ (d).open = open; });
  $('#expand').textContent = open ? 'close all' : 'open all';
};
$('#export').onclick = async () => {
  const txt = JSON.stringify(ov, null, 1);
  try { await navigator.clipboard.writeText(txt); $('#export').textContent = 'copied!'; } catch { prompt('Copy these parameters:', txt); }
  setTimeout(() => { $('#export').textContent = 'export'; }, 1500);
};
$('#import').onclick = () => {
  const txt = prompt('Paste exported parameters (JSON):');
  if (!txt) return;
  try { ov = JSON.parse(txt) || {}; saveOverrides(ov); ov = loadOverrides(); build(); } catch { alert('That is not valid parameter JSON.'); }
};

build();
document.title = `Battlezoo parameters (version ${VERSION})`;

// shown inside the game (mid-match overlay): the game has its own close button
if (window.self !== window.top) for (const a of document.querySelectorAll('a.btn')) if (a.getAttribute('href') === 'index.html') /** @type {HTMLElement} */ (a).style.display = 'none';
