// @ts-check
// The renderer draws a "view model": plain objects with only what's needed on screen.
// Local (couch) games build it straight from the World; online games build it from snapshots.
import { countsFor, treeRow, carRow, decodeCar } from '../net/protocol.js?v=25bf874';
import { COUCH_MENU_ORDER } from '../sim/data.js?v=25bf874';

/**
 * @typedef {{x:number,y:number,size:number,frame:number,angle:number,team:number,maxBuilding?:number,genStart?:number,genCount?:number}} VPlanet
 * @typedef {{team:number,name?:string,x:number,y:number,imageAngle:number,facing:number,anim:string,animFrame:number,
 *   state:string,onShip:boolean,res:number,resMax:number,resRate:number,resSupply:number,resUsage:number,
 *   prodState:number,planets:number,selected:number,ghost:{x:number,y:number,angle:number}|null,
 *   ship?:{name:string,hp:number}|null, counts?:{n:number,ships:number}[], jetpack?:number, costs?:number[],
 *   callShip?:number, jetAim?:number, hold?:number|null, holdKind?:string, tree?:number[]|null, car?:ReturnType<typeof decodeCar>, wrecking?:boolean}} VPilot
 * @typedef {{id:number,def:any,team:number,x:number,y:number,angle:number,hp:number,pilotTeam:number,loaded:number,aura?:boolean,charge?:number}} VShip
 * @typedef {{id?:number,def:any,team:number,x:number,y:number,angle:number,hp:number,active:boolean,gunDir:number,clock:number,prodFactor:number,powered?:boolean}} VStructure
 * @typedef {{def:any,team:number,x:number,y:number,direction:number,wiggle:number}} VProjectile
 * @typedef {{W:number,H:number,players:number,winNumber:number,sides?:Record<number,number>,shared?:boolean,planets:VPlanet[],pilots:VPilot[],ships:VShip[],
 *   structures:VStructure[],projectiles:VProjectile[],minimap:{x:number,y:number,team:number}[],
 *   countdown:{team:number,count:number}|null, timeLeft:number, names?:Record<number,string>, cfg:import('../sim/data.js').Config,
 *   menuOrder:number[], cornerR:number, nebulae?:{x:number,y:number,r:number,id:number}[]}} ViewModel
 */

/** @param {import('../sim/world.js').World} w @returns {ViewModel} */
export function fromWorld(w) {
  return {
    W: w.W, H: w.H, players: w.players, winNumber: w.winNumber, cfg: w.cfg, cornerR: w.map.cornerR, sides: w.sides, shared: w.sharedEconomy,
    menuOrder: w.menuOrder || COUCH_MENU_ORDER,
    planets: w.planets,
    nebulae: w.nebulae,
    pilots: w.pilots.map((p) => ({
      team: p.team, x: p.x, y: p.y, imageAngle: p.imageAngle, facing: p.facing, anim: p.anim, animFrame: p.animFrame,
      state: p.state, onShip: !!p.ship, res: p.res, resMax: p.resMax, resRate: p.resRate, resSupply: p.resSupply,
      resUsage: p.resUsage, prodState: p.prodState, planets: p.planets, selected: p.selected, ghost: w.ghostFor(p),
      ship: p.ship ? { name: p.ship.def.name, hp: p.ship.hp } : null,
      counts: countsFor(w, p.team),
      costs: w.cfg.buildings.map((b) => w.costOf(p.team, b)),
      jetpack: p.jetpack ? p.jetpackDir : -1,
      callShip: p.callShip ? p.callShip.id : 0, jetAim: p.jetAim, hold: p.holding ? p.holdShown : null, holdKind: p.holding || '', tree: treeRow(w, p) || null, car: decodeCar(carRow(w, p)), wrecking: !!p.wrecking,
    })),
    ships: w.ships.map((s) => ({ id: s.id, def: s.def, team: s.team, x: s.x, y: s.y, angle: s.angle, hp: s.hp,
      pilotTeam: s.pilotRef ? s.pilotRef.team : 0, loaded: s.loaded, aura: !!s.inAura, charge: s.chargeShown })),
    structures: w.structures,
    projectiles: w.projectiles,
    minimap: w.ships,
    countdown: w.countdown ? { team: w.countdown.team, count: w.countdown.count } : null,
    timeLeft: w.timeLeft < 0 ? -1 : Math.ceil(w.timeLeft / 60),
  };
}
