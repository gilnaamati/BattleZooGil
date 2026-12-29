// @ts-check
// Online client: WebSocket connection, lobby state, and snapshot interpolation into a ViewModel.
import { makeConfig, ONLINE_MENU_ORDER } from '../sim/data.js?v=25bf874';
import { SHIP_TYPES, BULLET_TYPES, ANIMS, STATES, packInput, decodeCar } from '../net/protocol.js?v=25bf874';
import { placeNebulaCircles } from '../sim/nebula.js?v=25bf874';

/** @typedef {import('./viewmodel.js').ViewModel} ViewModel */

/** Public game server (Render, Frankfurt, free plan — sleeps when idle, ~1 min to wake). */
export const PUBLIC_SERVER = 'wss://battlezoo.onrender.com/ws';

const INTERP_FRAMES = 7; // render ~117 ms behind the newest server state (snapshots come every 3 frames)

const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => { let d = ((b - a) % 360 + 540) % 360 - 180; return a + d * t; };

/** Work out the WebSocket URL: ?server=..., saved setting, or the page's own host. */
export function defaultServerUrl() {
  const q = new URLSearchParams(location.search).get('server');
  if (q) return normalizeServer(q);
  const saved = localStorage.getItem('bz.server');
  if (saved && saved !== 'undefined') return saved;
  if (location.hostname.endsWith('github.io') || location.protocol === 'file:') return PUBLIC_SERVER;
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}
export function normalizeServer(s) {
  s = s.trim();
  if (!s) return '';
  if (!/^wss?:\/\//.test(s)) s = (s.startsWith('localhost') || /^\d/.test(s) ? 'ws://' : 'wss://') + s;
  if (!/\/ws$/.test(s)) s = s.replace(/\/$/, '') + '/ws';
  return s;
}

export class NetClient {
  constructor() {
    /** @type {WebSocket|null} */
    this.ws = null;
    this.url = '';
    this.status = 'offline'; // offline | connecting | online | error
    this.error = '';
    this.id = '';
    this.token = sessionStorage.getItem('bz.token') || '';
    this.lastMessageAt = 0;
    this.name = localStorage.getItem('bz.name') || '';
    /** @type {any} */
    this.room = null;
    this.team = 0;
    /** @type {any} */
    this.init = null;
    /** @type {any[]} decoded snapshots, oldest first */
    this.snaps = [];
    this.offset = NaN; // server frame - local frame clock
    this.ping = 0;
    this.pendingEvents = [];
    /** @type {any} */
    this.end = null;
    this.lastInput = '';
    this.lastInputAt = 0;
    this.onChange = () => {};
    this.planetsStatic = [];
    this.matchId = 0;
    /** @type {{text:string, at:number}|null} a short message to show (e.g. parameters changed) */
    this.notice = null;
  }

  connect(url, name) {
    this.url = url;
    this.name = name;
    localStorage.setItem('bz.name', name);
    if (this.ws) { this.ws.onclose = null; this.ws.close(); }
    this.status = 'connecting';
    this.error = '';
    this.onChange();
    let ws;
    try { ws = new WebSocket(url); } catch (e) { this.status = 'error'; this.error = 'Bad server address.'; this.onChange(); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.status = 'online';
      this.send({ t: 'hello', name, token: this.token || undefined });
      this.onChange();
    };
    ws.onclose = () => {
      if (this.status === 'online' && this.room) {
        // try to get back into the same seat
        this.status = 'connecting';
        this.onChange();
        setTimeout(() => { if (this.ws === ws) this.connect(this.url, this.name); }, 1500);
        return;
      }
      this.status = 'error';
      this.error = this.error || 'Could not reach the server.';
      this.onChange();
    };
    ws.onmessage = (e) => this.onMessage(JSON.parse(e.data));
    this.lastMessageAt = performance.now();
    clearInterval(/** @type {any} */ (this.pingTimer));
    this.pingTimer = setInterval(() => {
      this.send({ t: 'ping', c: performance.now() });
      // a connection can die without the browser noticing (proxies, sleep, another tab taking the seat):
      // if nothing at all arrived for 7 s, reconnect — the token puts us back into the same room/seat
      if (this.ws === ws && ws.readyState === 1 && performance.now() - this.lastMessageAt > 7000) {
        ws.onclose = null;
        try { ws.close(); } catch { /* ignore */ }
        this.connect(this.url, this.name);
      }
    }, 2000);
  }

  disconnect() {
    this.room = null;
    this.init = null;
    if (this.ws) { this.ws.onclose = null; this.ws.close(); }
    this.ws = null;
    this.status = 'offline';
    clearInterval(/** @type {any} */ (this.pingTimer));
  }

  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }

  onMessage(m) {
    this.lastMessageAt = performance.now();
    switch (m.t) {
      case 'welcome':
        this.id = m.id; this.token = m.token;
        sessionStorage.setItem('bz.token', m.token);
        break;
      case 'room':
        this.room = m.code ? m : null;
        if (!m.code) { this.init = null; }
        break;
      case 'cfg': // the host changed the parameters during the match
        const was = this.cfg?.game?.buildMode;
        this.cfg = m.cfg;
        this.notice = { text: was && was !== m.cfg.game.buildMode ? `Building: ${m.cfg.game.buildMode === 'carousel' ? 'one button' : 'classic menu'}` : 'The host changed the parameters', at: performance.now() };
        break;
      case 'start':
        this.matchId = (this.matchId || 0) + 1; // a restart arrives as a new start while we're already playing
        this.team = m.team;
        this.init = m.init;
        this.end = null;
        this.snaps = [];
        this.offset = NaN;
        this.pendingEvents = [];
        this.cfg = m.init.cfg || makeConfig();
        this.applyMap(m.init);
        break;
      case 'map': this.applyMap(m); return;
      case 's': this.addSnapshot(m); return; // no UI change needed
      case 'end': this.end = m; break;
      case 'error': this.error = m.msg; break;
      case 'pong': this.ping = Math.round(performance.now() - m.c); return;
    }
    this.onChange();
  }

  /** static map data (planet sizes etc.); positions come with every snapshot */
  applyMap(m) {
    this.map = { W: m.W, H: m.H, cornerR: m.cornerR || 0, winNumber: m.winNumber, players: m.players, mv: m.mv,
      galaxy: !!m.gx, nebulae: (m.nb || []).map(([d, a0, r, id]) => ({ d, a0, r, id, x: 0, y: 0 })),
      sides: m.sd || {}, shared: !!m.se };
    const old = new Map((this.planetsStatic || []).map((p) => [p.id, p]));
    this.planetsStatic = m.planets.map(([id, x, y, size, frame, angle, maxBuilding, genStart, genCount]) => {
      const o = old.get(id);
      const gen = { maxBuilding: maxBuilding || 0, genStart: genStart || 0, genCount: genCount ?? -1 };
      return o ? Object.assign(o, { size, frame }, gen) : { id, x, y, size, frame, angle, team: 0, ...gen };
    });
  }

  get playing() { return !!(this.init && this.room && this.room.state === 'playing'); }

  addSnapshot(m) {
    const now = performance.now() * 0.06; // local clock in frames
    const sample = m.f - now;
    this.offset = Number.isNaN(this.offset) ? sample : this.offset + (sample - this.offset) * 0.05;
    if (sample > this.offset) this.offset += (sample - this.offset) * 0.3; // snapshots arriving "early" pull the clock forward faster
    const byId = (arr) => { const o = new Map(); for (const e of arr) o.set(e[0], e); return o; };
    this.snaps.push({ f: m.f, pl: m.pl, sh: byId(m.sh), st: m.st, pr: byId(m.pr), mm: m.mm, pp: m.pp || [], cd: m.cd, ck: m.ck || [], tl: m.tl ?? -1, co: m.co || null });
    while (this.snaps.length > 30) this.snaps.shift();
    for (const e of m.ev) this.pendingEvents.push({ f: m.f, e });
  }

  /** Send our input (only when it changed, plus a keep-alive). */
  sendInput(inp) {
    const packed = packInput(inp);
    const key = packed.join(',');
    const now = performance.now();
    if (key !== this.lastInput || now - this.lastInputAt > 250) {
      this.send({ t: 'in', i: packed });
      this.lastInput = key;
      this.lastInputAt = now;
    }
  }

  /** nebula circles where the turning galaxy has carried them at (render) frame f */
  nebulaeAt(f, cfg) {
    const list = this.map?.nebulae || [];
    if (list.length) placeNebulaCircles(list, f, this.map.W / 2, this.map.H / 2, cfg.game, this.map.galaxy);
    return list;
  }

  /**
   * Interpolated view model for "now", plus the events whose time has come.
   * @returns {{vm: ViewModel|null, events: any[]}}
   */
  view() {
    if (!this.init || !this.snaps.length) return { vm: null, events: [] };
    const rf = performance.now() * 0.06 + this.offset - INTERP_FRAMES;
    let a = this.snaps[0], b = a;
    for (let i = this.snaps.length - 1; i >= 0; i--) {
      if (this.snaps[i].f <= rf) { a = this.snaps[i]; b = this.snaps[i + 1] || a; break; }
    }
    const t = b.f > a.f ? Math.max(0, Math.min(1, (rf - a.f) / (b.f - a.f))) : 0;

    const events = [];
    while (this.pendingEvents.length && this.pendingEvents[0].f <= rf) events.push(this.pendingEvents.shift().e);

    const cfg = this.cfg;
    const names = {};
    for (const p of this.room?.players || []) if (p.team) names[p.team] = p.name;
    const pilots = b.pl.map((q) => {
      const p = a.pl.find((x) => x[0] === q[0]) || q;
      const g = q[17];
      const shipRow = q[8] ? b.sh.get(q[8]) : null;
      return {
        team: q[0], name: names[q[0]], x: lerp(p[1], q[1], t), y: lerp(p[2], q[2], t), imageAngle: lerpAngle(p[3], q[3], t),
        facing: q[4], anim: ANIMS[q[5]], animFrame: q[6], state: STATES[q[7]], onShip: !!q[8],
        res: q[9], resMax: q[10], resRate: q[11], resSupply: q[12], resUsage: q[13], prodState: q[14], planets: q[15],
        selected: q[16], ghost: g ? { x: g[0], y: g[1], angle: g[2] } : null,
        ship: shipRow ? { name: SHIP_TYPES[shipRow[1]], hp: shipRow[6] } : null,
        counts: q[0] === this.team ? (b.ck || []).map((c) => ({ n: c[0], ships: c[1] })) : undefined,
        costs: q[0] === this.team && b.co ? b.co : undefined,
        jetpack: q[18] ?? -1, callShip: q[19] || 0, jetAim: q[20] ?? -1, hold: q[22] ? q[21] / 100 : null, holdKind: q[22] === 1 ? 'build' : q[22] === 2 ? 'scroll' : '', tree: q[23] || null, car: decodeCar(q[24]), wrecking: !!q[25],
      };
    });
    const ships = [];
    for (const q of b.sh.values()) {
      const p = a.sh.get(q[0]) || q;
      ships.push({ id: q[0], def: cfg.ships[SHIP_TYPES[q[1]]], team: q[2], x: lerp(p[3], q[3], t), y: lerp(p[4], q[4], t),
        angle: lerpAngle(p[5], q[5], t), hp: q[6], pilotTeam: q[7], loaded: q[8], aura: !!q[9], charge: q[10] >= 0 ? q[10] / 100 : -1 });
    }
    const projectiles = [];
    for (const q of b.pr.values()) {
      const p = a.pr.get(q[0]) || q;
      projectiles.push({ def: cfg.bullets[BULLET_TYPES[q[1]]], team: q[2], x: lerp(p[3], q[3], t), y: lerp(p[4], q[4], t),
        direction: lerpAngle(p[5], q[5], t), wiggle: q[6] });
    }
    const stA = new Map(a.st.map((q) => [q[0], q]));
    const structures = b.st.map((q) => {
      const o = stA.get(q[0]);
      const c0 = o ? o[9] : q[9], c1 = q[9] ?? 0; // production clock: interpolate, but jump when it wraps around
      return { id: q[0], def: cfg.buildings[q[1]], team: q[2], x: q[3], y: q[4], angle: q[5], hp: q[6],
        active: !!q[7], gunDir: q[8], clock: (c1 >= c0 ? lerp(c0, c1, t) : c1) / 100, prodFactor: q[10] ? 2 : 1, powered: !q[11] };
    });
    // planets drift and spin: interpolate their positions too
    this.planetsStatic.forEach((p, i) => {
      const q = b.pp[i], o = a.pp[i] || q;
      if (!q) return;
      p.x = lerp(o[0], q[0], t); p.y = lerp(o[1], q[1], t); p.angle = lerpAngle(o[2], q[2], t); p.team = q[3];
    });
    return {
      events,
      vm: {
        W: this.map.W, H: this.map.H, players: this.map.players, winNumber: this.map.winNumber, sides: this.map.sides, shared: this.map.shared,
        cfg, cornerR: this.map.cornerR, menuOrder: this.init.menuOrder || ONLINE_MENU_ORDER,
        planets: this.planetsStatic, pilots, ships, structures, projectiles, nebulae: this.nebulaeAt(rf, cfg),
        minimap: b.mm.map((m) => ({ x: m[0] * 20, y: m[1] * 20, team: m[2] })),
        countdown: b.cd ? { team: b.cd[0], count: b.cd[1] } : null,
        timeLeft: b.tl ?? -1,
      },
    };
  }
}
