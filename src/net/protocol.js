// @ts-check
// Wire format shared by server (encode) and browser (decode). JSON with compact arrays.
//
// client -> server
//   {t:'hello', name, token?}              identify (token = rejoin after a disconnect)
//   {t:'create'} | {t:'join', code} | {t:'leave'} | {t:'start', params?}   params = host's parameter overrides
//   {t:'addAI', level:'easy'|'medium'|'hard'} | {t:'removeAI', id}      (host only; works mid-game too)
//   {t:'in', i:[bits, sx, sy]}             input; bits: up,down,left,right,jump,shoot,menuUp,menuDown
//   {t:'ping', c}
// server -> client
//   {t:'welcome', id, token}
//   {t:'room', code, host, state, players:[{id,name,team,on}]}
//   {t:'start', team, init}                init = config + map (see encodeInit)
//   {t:'map', ...}                         the map grew (a player joined mid-game), see encodeMap
//   {t:'s', ...snapshot}                   see encodeSnapshot
//   {t:'end', winner, stats}
//   {t:'error', msg} | {t:'pong', c}
import { SHIPS, BULLETS } from '../sim/data.js?v=25bf874';

export const SHIP_TYPES = Object.keys(SHIPS);
export const BULLET_TYPES = Object.keys(BULLETS);
export const ANIMS = ['stand', 'run', 'jump', 'drop'];
export const STATES = ['on_planet', 'jumping', 'in_space', 'on_ship'];
export const SNAPSHOT_EVERY = 3; // ticks (60/3 = 20 snapshots per second)
export const VIEW_MARGIN = 700; // world px around a player's camera that we send entities for

const r1 = (v) => Math.round(v * 10) / 10;
const r0 = Math.round;

/** input bits <-> object */
export function packInput(i) {
  const bits = (i.up ? 1 : 0) | (i.down ? 2 : 0) | (i.left ? 4 : 0) | (i.right ? 8 : 0) |
    (i.jump ? 16 : 0) | (i.shoot ? 32 : 0) | (i.menuUp ? 64 : 0) | (i.menuDown ? 128 : 0);
  return [bits, r1(i.sx || 0), r1(i.sy || 0)];
}
export function unpackInput(a) {
  const b = (Array.isArray(a) ? a[0] : 0) | 0;
  return {
    up: !!(b & 1), down: !!(b & 2), left: !!(b & 4), right: !!(b & 8), jump: !!(b & 16), shoot: !!(b & 32),
    menuUp: !!(b & 64), menuDown: !!(b & 128),
    sx: clampAxis(a?.[1]), sy: clampAxis(a?.[2]),
  };
}
const clampAxis = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);

/** Map description (static planet data; positions/angles also come with every snapshot). @param {import('../sim/world.js').World} w */
export function encodeMap(w) {
  return {
    t: 'map', mv: w.mapVersion, players: w.players, W: w.W, H: w.H, cornerR: w.map.cornerR, winNumber: w.winNumber,
    planets: w.planets.map((p) => [p.id, r0(p.x), r0(p.y), r1(p.size), p.frame, r0(p.angle), p.maxBuilding, p.genStart, p.genCount]),
    // nebula circles in polar form around the centre (the client turns them by the frame number) + 'galaxy turns'
    nb: w.nebulae.map((c) => [r0(c.d), Math.round(c.a0 * 1e5) / 1e5, r0(c.r), c.id]),
    gx: w.galaxy ? 1 : 0,
    // team battles: side of every player (empty in a free-for-all) and whether allies share their energy
    sd: w.sides, se: w.sharedEconomy ? 1 : 0,
  };
}

/** Everything a client needs at the start: the game's parameters, build-menu order and the map. @param {import('../sim/world.js').World} w */
export function encodeInit(w) {
  return { ...encodeMap(w), cfg: w.cfg, menuOrder: w.menuOrder || null };
}

/**
 * Snapshot for one player. Entities are culled to that player's view; pilots, planet owners and a coarse
 * ship list for the minimap are always included.
 * @param {import('../sim/world.js').World} w
 * @param {number} team
 * @param {any[]} events events gathered since the previous snapshot
 * @param {{x:number,y:number,hw:number,hh:number}|null} [view] spectator camera (centre + half size); default: own pilot
 */
export function encodeSnapshot(w, team, events, view = null) {
  const me = w.pilots.find((p) => p.team === team);
  const cx = view ? view.x : me ? me.x : w.W / 2, cy = view ? view.y : me ? me.y : w.H / 2;
  const hw = (view ? view.hw : 960) + VIEW_MARGIN, hh = (view ? view.hh : 540) + VIEW_MARGIN;
  const near = (x, y) => Math.abs(x - cx) < hw && Math.abs(y - cy) < hh;
  return {
    t: 's',
    f: w.frame,
    pl: w.pilots.map((p) => {
      const g = w.ghostFor(p);
      return [p.team, r1(p.x), r1(p.y), r0(p.imageAngle), p.facing, ANIMS.indexOf(p.anim), r1(p.animFrame),
        STATES.indexOf(p.state), p.ship ? p.ship.id : 0, r0(p.res), r0(p.resMax), r1(p.resRate), p.resSupply,
        p.resUsage, p.prodState, p.planets, p.selected, g ? [r0(g.x), r0(g.y), r0(g.angle)] : 0,
        p.jetpack ? r0(p.jetpackDir) : -1, p.callShip ? p.callShip.id : 0, r0(p.jetAim), Math.round(p.holdShown * 100), p.holding === 'build' ? 1 : p.holding === 'scroll' ? 2 : 0, treeRow(w, p), carRow(w, p), p.wrecking ? 1 : 0];
    }),
    sh: w.ships.filter((s) => near(s.x, s.y)).map((s) => [s.id, SHIP_TYPES.indexOf(s.def.name), s.team, r1(s.x), r1(s.y),
      r0(s.angle), r0(s.hp), s.pilotRef ? s.pilotRef.team : 0, s.loaded, s.inAura ? 1 : 0, s.charging ? Math.round(s.chargeShown * 100) : -1]),
    st: w.structures.filter((s) => near(s.x, s.y)).map((s) => [s.id, s.def.menu - 1, s.team, r0(s.x), r0(s.y), r0(s.angle),
      r0(s.hp), s.active ? 1 : 0, r0(s.gunDir), Math.round(s.clock * 100), s.prodFactor === 2 ? 1 : 0, s.powered === false ? 1 : 0]),
    pr: w.projectiles.filter((b) => near(b.x, b.y)).map((b) => [b.id, BULLET_TYPES.indexOf(b.def.name), b.team, r1(b.x), r1(b.y),
      r0(b.direction), r1(b.wiggle)]),
    // minimap: enemy ships hidden in nebulae don't show
    mm: w.ships.filter((s) => w.allied(s.team, team) || !w.nebulae.length || !w.inNebula(s.x, s.y)).map((s) => [r0(s.x / 20), r0(s.y / 20), s.team]),
    mv: w.mapVersion,
    pp: w.planets.map((p) => [r0(p.x), r0(p.y), r0(p.angle), p.team]),
    ck: countsFor(w, team).map((c) => [c.n, c.ships]),
    co: w.cfg.buildings.map((b) => w.costOf(team, b)), // what each building costs me now
    cd: w.countdown ? [w.countdown.team, w.countdown.count] : 0,
    tl: w.timeLeft < 0 ? -1 : Math.ceil(w.timeLeft / 60), // match clock in seconds, -1 = no time limit
    ev: events.filter((e) => e.type === 'message' ? e.team === team || e.team === 0 : near(e.x, e.y))
      .map((e) => e.type === 'message' ? e : { ...e, x: r0(e.x), y: r0(e.y) }),
  };
}

/** build-tree mode: what the two buttons would do for this pilot: [building A, building B (cfg.buildings index or
 * -1), cost A, cost B, sell refund, 1 = standing on own building] — or 0 */
export function treeRow(w, p) {
  const o = p.treeOpt;
  if (!o) return 0;
  const idx = (d) => (d ? w.cfg.buildings.indexOf(d) : -1);
  return [idx(o.defs[0]), idx(o.defs[1]), r0(o.costs[0] || 0), r0(o.costs[1] || 0), o.sell, o.target ? 1 : 0];
}

const DOWN_KINDS = ['', 'demolish', 'cancel', 'wreck'];
/**
 * One-button build: the pilot's spot and what's going on there — [current building, unfinished building (or -1),
 * spot x, y, angle, building being changed (id or 0), price if I step off now, Down hold 0..100, Down kind,
 * what one press would put on the empty spot (or -1), "can't afford" flash, generator spot, enemy building] — or 0
 * (not in this mode); [current building] alone when not on a spot.
 */
export function carRow(w, p) {
  if (w.cfg.game.buildMode !== 'carousel') return 0;
  const B = w.cfg.buildings, idx = (d) => (d ? B.indexOf(d) : -1);
  const sel = B.findIndex((b) => b.name === p.carSel);
  const o = p.carousel;
  if (!o) return [sel];
  return [sel, idx(o.pend && o.pend.def), r0(o.x), r0(o.y), r0(o.angle), o.target ? o.target.id : 0, r0(o.cost),
    Math.round(p.downShown * 100), DOWN_KINDS.indexOf(p.downKind), idx(o.next), w.frame - p.cantAfford < 40 ? 1 : 0, o.gen ? 1 : 0, o.foe ? 1 : 0];
}

/** @returns {{sel:number, pend:number, x:number, y:number, angle:number, target:number, cost:number, down:number, downKind:string, next:number, flash:boolean, gen:boolean, foe:boolean, at:boolean}|null} */
export function decodeCar(q) {
  if (!q) return null;
  if (q.length < 2) return { sel: q[0], pend: -1, x: 0, y: 0, angle: 0, target: 0, cost: 0, down: 0, downKind: '', next: -1, flash: false, gen: false, foe: false, at: false };
  return { sel: q[0], pend: q[1], x: q[2], y: q[3], angle: q[4], target: q[5], cost: q[6], down: q[7] / 100, downKind: DOWN_KINDS[q[8]] || '',
    next: q[9], flash: !!q[10], gen: !!q[11], foe: !!q[12], at: true };
}

/** Per building type (cfg.buildings order): how many I own, and how many of its ships I have flying. */
export function countsFor(w, team) {
  return w.cfg.buildings.map((b) => ({
    n: w.structures.reduce((k, s) => k + (s.team === team && s.def.name === b.name && !s.dead ? 1 : 0), 0),
    ships: b.buildUnit ? w.ships.reduce((k, s) => k + (s.team === team && s.def.name === b.buildUnit && !s.dead ? 1 : 0), 0) : 0,
  }));
}

