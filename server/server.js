// @ts-check
// Battlezoo game server: serves the static game files and runs authoritative online matches.
//   node server/server.js            (PORT env, default 8080)
// Players open http://<host>:PORT/ (or the GitHub Pages build with ?server=wss://<host>).
// No npm dependencies.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachWebSocket } from './ws.js';
import { World } from '../src/sim/world.js';
import { GAME, makeConfig, menuOrderFor, applyConfig } from '../src/sim/data.js';
import { AIPlayer } from '../src/sim/ai.js';
import { EMPTY_INPUT } from '../src/sim/pilot.js';
import { encodeInit, encodeMap, encodeSnapshot, unpackInput, SNAPSHOT_EVERY } from '../src/net/protocol.js';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const PORT = Number(process.env.PORT || 8080);
const TICK_MS = 1000 / 60;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.mp3': 'audio/mpeg', '.css': 'text/css', '.md': 'text/markdown; charset=utf-8', '.ico': 'image/x-icon' };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------------- static files ----------------
const http = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: clients.size }));
    return;
  }
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT) || /[\\/]\.(git|github)/.test(file) || file.includes(`${ROOT}/legacy`) ) {
    res.writeHead(403); res.end(); return;
  }
  try {
    const s = await stat(file);
    if (!s.isFile()) throw new Error('not a file');
    res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404); res.end('not found');
  }
});

// ---------------- clients & rooms ----------------
/** @typedef {{id:string, token:string, name:string, conn:any, room:Room|null, team:number,
 *   input:any, latch:any, events:any[], lastSeen:number, bot?:string, ai?:AIPlayer, side?:number,
 *   view?:{x:number,y:number,hw:number,hh:number}|null}} Client */
const AI_LEVELS = ['easy', 'medium', 'hard'];
const AI_NAMES = ['Ziggy', 'Moxie', 'Pip', 'Rufus', 'Nova', 'Biscuit', 'Juno', 'Taco'];
/** @type {Map<string, Client>} by id */
const clients = new Map();
/** @type {Map<string, Client>} by token (for reconnects) */
const byToken = new Map();
/** @type {Map<string, Room>} */
const rooms = new Map();

const newCode = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)];
    if (!rooms.has(c)) return c;
  }
};

class Room {
  constructor(code, host) {
    this.code = code;
    /** @type {Client[]} */
    this.members = [];
    this.hostId = host.id;
    /** @type {'lobby'|'playing'|'ended'} */
    this.state = 'lobby';
    /** @type {World|null} */
    this.world = null;
    this.timer = null;
    this.tick = 0;
    this.emptySince = 0;
    /** parameter overrides sent by the host with "start" */
    this.params = {};
    /** @type {'ffa'|'teams'|'shared'} free-for-all, team battle (own economies), team battle (shared economy) */
    this.mode = 'ffa';
  }

  /** the side with the fewest players (new players and AIs join it in team modes) */
  smallestSide() {
    const n = [0, 0, 0, 0, 0];
    for (const m of this.members) if (m.side) n[m.side]++;
    let best = 1;
    for (let s = 2; s <= 2; s++) if (n[s] < n[best]) best = s; // two sides by default; the host can move people to 3 and 4
    return best;
  }

  get humansOnline() { return this.members.some((m) => m.conn && !m.bot); }

  /** host adds a computer player (in the lobby, or into a running match) */
  addAI(level) {
    if (!AI_LEVELS.includes(level)) level = 'medium';
    if (this.members.length >= GAME.maxPlayers) return 'Room is full (8 players).';
    const used = new Set(this.members.map((m) => m.name));
    const nm = AI_NAMES.find((n) => !used.has(`${n} (AI)`)) || 'Bot';
    /** @type {Client} */
    const bot = { id: 'ai-' + randomBytes(3).toString('hex'), token: '', name: `${nm} (AI)`, conn: null, room: this, team: 0,
      input: EMPTY_INPUT, latch: {}, events: [], lastSeen: Date.now(), bot: level, side: this.smallestSide() };
    if (this.state === 'playing') return this.joinRunning(bot);
    this.members.push(bot);
    this.broadcast(this.info());
    return null;
  }

  /** someone (human or AI) joins a match that is already running: the map grows by one player area */
  joinRunning(c) {
    const w = /** @type {World} */ (this.world);
    if (!w.cfg.game.allowJoinMidGame) return 'This match does not allow joining while it runs.';
    if (this.members.length >= w.cfg.game.maxPlayers) return 'Room is full (8 players).';
    if (!c.side) c.side = this.smallestSide();
    const pilot = w.addPlayer(this.mode === 'ffa' ? 0 : c.side);
    if (!pilot) return 'Room is full (8 players).';
    c.team = pilot.team; c.input = EMPTY_INPUT; c.latch = {}; c.events = []; c.room = this;
    if (c.bot) c.ai = new AIPlayer(c.team, /** @type {any} */ (c.bot), (Math.random() * 2 ** 31) | 0, { cfg: w.cfg, players: w.pilots.length });
    this.members.push(c);
    const map = encodeMap(w);
    for (const m of this.members) if (m !== c) m.conn?.send(JSON.stringify(map));
    c.conn?.send(JSON.stringify({ t: 'start', team: c.team, init: encodeInit(w) }));
    this.broadcast(this.info());
    log(`room ${this.code}: ${c.name} joined the running match as team ${c.team}`);
    return null;
  }

  info() {
    return {
      t: 'room', code: this.code, host: this.hostId, state: this.state, max: GAME.maxPlayers,
      players: this.members.map((m) => ({ id: m.id, name: m.name, team: m.team, on: !!m.conn || !!m.bot, ai: m.bot || undefined, st: m.ai?.label, side: m.side || 1 })),
      custom: Object.keys(this.params || {}).length > 0,
      mode: this.mode,
      setup: this.setupLabel(),
    };
  }

  /** "One button · generator spots" — the build method and generator mode of the current / last match */
  setupLabel() {
    const g = this.world?.cfg.game;
    if (!g) return '';
    const b = { classic: 'Classic menu', carousel: 'One button', tree: 'Build tree' }[g.buildMode] || g.buildMode;
    return g.buildMode === 'tree' ? b : `${b} · ${g.genMode === 'spots' ? 'Generator spots' : 'Generators anywhere'}`;
  }

  broadcast(msg) {
    const s = JSON.stringify(msg);
    for (const m of this.members) if (m.room === this) m.conn?.send(s);
  }

  add(c) {
    if (this.members.includes(c)) return;
    c.side = this.smallestSide();
    this.members.push(c);
    c.room = this;
    c.team = 0;
    this.broadcast(this.info());
  }

  /** the player leaves for good (Leave button, or creating / joining another room) */
  leave(c) {
    this.members = this.members.filter((m) => m !== c);
    if (c.room === this) c.room = null;
    if (this.hostId === c.id) {
      const next = this.members.find((m) => m.conn) || this.members[0];
      if (next) this.hostId = next.id;
    }
    this.broadcast(this.info());
  }

  /** the connection dropped: during a match the seat is kept so the player can reconnect */
  remove(c) {
    if (this.state === 'playing') {
      // keep the seat so the player can reconnect; their pilot just idles
      c.input = EMPTY_INPUT;
    } else {
      this.members = this.members.filter((m) => m !== c);
      c.room = null;
    }
    if (this.hostId === c.id) {
      const next = this.members.find((m) => m.conn && m !== c);
      if (next) this.hostId = next.id;
    }
    this.broadcast(this.info());
  }

  start(params) {
    this.params = params && typeof params === 'object' ? params : {};
    const cfg = makeConfig(this.params);
    let seated = this.members.filter((m) => m.conn || m.bot).slice(0, cfg.game.maxPlayers);
    // team battles: players numbered side by side, so allies get neighbouring territories on the map
    const teamsOn = this.mode !== 'ffa' && new Set(seated.map((m) => m.side || 1)).size > 1;
    if (teamsOn) seated = [...seated].sort((a, b) => (a.side || 1) - (b.side || 1));
    this.members = seated;
    /** @type {Record<number, number>} */
    const sides = {};
    seated.forEach((m, i) => { if (teamsOn) sides[i + 1] = m.side || 1; });
    seated.forEach((m, i) => {
      m.team = i + 1; m.input = EMPTY_INPUT; m.latch = {}; m.events = []; m.view = null;
      if (m.bot) m.ai = new AIPlayer(m.team, /** @type {any} */ (m.bot), (Math.random() * 2 ** 31) | 0, { cfg, players: seated.length });
    });
    this.world = new World({ players: seated.length, seed: (Math.random() * 2 ** 32) >>> 0, cfg,
      menuOrder: menuOrderFor(cfg.buildings), mapStyle: /** @type {any} */ (cfg.game.onlineMapStyle),
      sides: teamsOn ? sides : undefined, sharedEconomy: teamsOn && this.mode === 'shared' });
    this.state = 'playing';
    this.tick = 0;
    const init = encodeInit(this.world);
    for (const m of seated) m.conn?.send(JSON.stringify({ t: 'start', team: m.team, init }));
    this.broadcast(this.info());
    log(`room ${this.code}: match started with ${seated.length} players${teamsOn ? ` (${this.mode === 'shared' ? 'team battle, shared economy' : 'team battle'}: sides ${seated.map((m) => m.side).join('')})` : ''}`);
    this.loop();
  }

  /** a new match with the same players (humans keep their seats, AIs keep their level) */
  restart(params) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.world = null;
    for (const m of this.members) m.ai = undefined;
    this.start(params && typeof params === 'object' ? params : this.params);
    log(`room ${this.code}: restarted by the host`);
  }

  loop() {
    let next = performance.now();
    const run = () => {
      if (this.state !== 'playing' || !this.world) return;
      const now = performance.now();
      let n = 0;
      while (now >= next && n < 6) { this.step(); next += TICK_MS; n++; }
      if (now - next > 250) next = now; // we fell far behind (e.g. machine asleep): don't fast-forward
      this.timer = setTimeout(run, Math.max(0, next - performance.now()));
    };
    run();
  }

  step() {
    const w = /** @type {World} */ (this.world);
    const inputs = [];
    for (const m of this.members) {
      if (m.ai) { inputs[m.team - 1] = m.ai.think(w); continue; }
      const i = m.input || EMPTY_INPUT, l = m.latch || {};
      // a key that was pressed and released between two ticks still counts for one tick
      inputs[m.team - 1] = {
        up: i.up || l.up, down: i.down || l.down, left: i.left || l.left, right: i.right || l.right,
        jump: i.jump || l.jump, shoot: i.shoot || l.shoot, menuUp: i.menuUp || l.menuUp, menuDown: i.menuDown || l.menuDown,
        sx: i.sx, sy: i.sy,
      };
      m.latch = {};
    }
    w.step(inputs);
    // an AI changed what it leans towards: refresh the room info (its label shows in spectator view)
    if (this.members.some((m) => m.ai?.labelChanged)) { for (const m of this.members) if (m.ai) m.ai.labelChanged = false; this.broadcast(this.info()); }
    for (const m of this.members) for (const e of w.events) m.events.push(e);
    this.tick++;
    if (this.tick % SNAPSHOT_EVERY === 0 || w.winner) {
      for (const m of this.members) {
        if (!m.conn || m.room !== this) { m.events = []; continue; }
        if (m.conn.backlog > 256 * 1024) continue; // slow connection: skip a snapshot, keep events
        m.conn.send(JSON.stringify(encodeSnapshot(w, m.team, m.events, m.view)));
        m.events = [];
      }
    }
    if (w.winner) {
      this.state = 'ended';
      this.broadcast({ t: 'end', winner: w.winner, winners: w.winners, reason: w.winReason, stats: w.stats, frame: w.frame });
      log(`room ${this.code}: team ${w.winner} won after ${Math.round(w.frame / 60)}s`);
      // back to the lobby so the same group can play again
      this.state = 'lobby';
      this.world = null;
      this.members = this.members.filter((m) => m.conn || m.bot);
      for (const m of this.members) m.ai = undefined;
      this.broadcast(this.info());
    }
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.state = 'ended';
    this.world = null;
  }
}

attachWebSocket(http, '/ws', (conn) => {
  /** @type {Client|null} */
  let c = null;
  conn.on('message', (raw) => {
    try { handle(raw); } catch (e) { log('error handling message:', e && e.stack || e); }
  });
  const handle = (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'hello') {
      const name = String(msg.name || 'Player').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 16) || 'Player';
      const old = typeof msg.token === 'string' ? byToken.get(msg.token) : undefined;
      if (old) {
        c = old;
        const prev = c.conn;
        c.conn = conn; // take over the seat first, so closing the old socket doesn't remove us from the room
        if (prev && prev !== conn) { log(`${c.name} reconnected; closing the previous connection`); prev.close(); }
        c.name = name;
      } else {
        c = { id: randomBytes(4).toString('hex'), token: randomBytes(12).toString('hex'), name, conn, room: null, team: 0,
          input: EMPTY_INPUT, latch: {}, events: [], lastSeen: Date.now() };
        byToken.set(c.token, c);
      }
      clients.set(c.id, c);
      conn.send(JSON.stringify({ t: 'welcome', id: c.id, token: c.token }));
      if (c.room) {
        const r = c.room;
        r.broadcast(r.info());
        if (r.state === 'playing' && r.world) conn.send(JSON.stringify({ t: 'start', team: c.team, init: encodeInit(r.world) }));
      }
      return;
    }
    if (!c) return;
    c.lastSeen = Date.now();
    const room = c.room;

    switch (msg.t) {
      case 'ping': conn.send(JSON.stringify({ t: 'pong', c: msg.c })); break;
      case 'in': {
        const i = unpackInput(msg.i);
        c.input = i;
        for (const k of ['up', 'down', 'left', 'right', 'jump', 'shoot', 'menuUp', 'menuDown']) if (i[k]) c.latch[k] = true;
        break;
      }
      case 'view': {
        // spectator camera: [x, y, halfWidth, halfHeight] in world px, or null to follow the own pilot
        const v = msg.v;
        c.view = Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === 'number' && Number.isFinite(n))
          ? { x: v[0], y: v[1], hw: Math.min(Math.abs(v[2]), 40000), hh: Math.min(Math.abs(v[3]), 40000) } : null;
        break;
      }
      case 'create': {
        if (room) room.leave(c); // leave the old room for good, or its match would keep sending us snapshots
        const r = new Room(newCode(), c);
        rooms.set(r.code, r);
        r.add(c);
        log(`room ${r.code} created by ${c.name}`);
        break;
      }
      case 'join': {
        const r = rooms.get(String(msg.code || '').toUpperCase().trim());
        if (!r) { conn.send(JSON.stringify({ t: 'error', msg: 'No room with that code.' })); break; }
        if (r.members.length >= GAME.maxPlayers && !r.members.includes(c)) { conn.send(JSON.stringify({ t: 'error', msg: 'Room is full (8 players).' })); break; }
        if (room && room !== r) room.leave(c);
        if (r.state === 'playing' && !r.members.includes(c)) {
          const err = r.joinRunning(c);
          if (err) conn.send(JSON.stringify({ t: 'error', msg: err }));
          break;
        }
        r.add(c);
        break;
      }
      case 'leave': {
        if (room) {
          room.leave(c);
          conn.send(JSON.stringify({ t: 'room', code: null }));
        }
        break;
      }
      case 'start': {
        if (room && room.hostId === c.id && room.state === 'lobby') room.start(msg.params);
        break;
      }
      case 'mode': {
        // host: free-for-all / team battle / team battle with a shared economy (in the lobby)
        if (!room || room.hostId !== c.id || room.state !== 'lobby' || !['ffa', 'teams', 'shared'].includes(msg.mode)) break;
        room.mode = msg.mode;
        if (room.mode !== 'ffa' && room.members.every((m) => !m.side || m.side === 1)) room.members.forEach((m, i) => { m.side = (i % 2) + 1; }); // split them up
        room.broadcast(room.info());
        break;
      }
      case 'side': {
        // a player picks their side; the host can move anyone (AIs too). Sides 1–4.
        if (!room || room.state !== 'lobby') break;
        const who = msg.id && room.hostId === c.id ? room.members.find((m) => m.id === msg.id) : c;
        const side = Math.max(1, Math.min(4, Math.round(+msg.side || 1)));
        if (who) { who.side = side; room.broadcast(room.info()); }
        break;
      }
      case 'params': {
        // the host changes parameters during a match: applied at once, everyone gets the new config
        if (!room || room.hostId !== c.id || room.state !== 'playing' || !room.world) break;
        room.params = msg.params && typeof msg.params === 'object' ? msg.params : {};
        applyConfig(room.world.cfg, room.params);
        room.broadcast({ t: 'cfg', cfg: room.world.cfg });
        room.broadcast(room.info());
        log(`room ${room.code}: parameters changed mid-game`);
        break;
      }
      case 'build': {
        // the host switches between the classic menu and the one-button build during a match
        if (!room || room.hostId !== c.id || room.state !== 'playing' || !room.world) break;
        const g = room.world.cfg.game;
        if (g.buildMode === 'tree' || (msg.method !== 'classic' && msg.method !== 'carousel')) break;
        g.buildMode = msg.method;
        room.broadcast({ t: 'cfg', cfg: room.world.cfg });
        room.broadcast(room.info());
        log(`room ${room.code}: build method switched to ${msg.method}`);
        break;
      }
      case 'restart': {
        // the host restarts the match with everyone in the room (and the current parameters)
        if (!room || room.hostId !== c.id || room.state !== 'playing') break;
        room.restart(msg.params);
        break;
      }
      case 'addAI': {
        if (!room || room.hostId !== c.id) break;
        const err = room.addAI(String(msg.level));
        if (err) conn.send(JSON.stringify({ t: 'error', msg: err }));
        break;
      }
      case 'removeAI': {
        if (!room || room.hostId !== c.id || room.state !== 'lobby') break;
        room.members = room.members.filter((m) => !(m.bot && m.id === msg.id));
        room.broadcast(room.info());
        break;
      }
    }
  };
  conn.on('close', () => {
    if (!c || c.conn !== conn) return; // an older connection of a client that already reconnected
    c.conn = null;
    clients.delete(c.id);
    c.room?.remove(c);
  });
});

// housekeeping: drop rooms nobody is connected to
setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) {
    const anyone = r.humansOnline;
    if (anyone) { r.emptySince = 0; continue; }
    if (!r.emptySince) r.emptySince = now;
    if (now - r.emptySince > 120_000) {
      r.stop();
      for (const m of r.members) { m.room = null; byToken.delete(m.token); }
      rooms.delete(code);
      log(`room ${code} closed (empty)`);
    }
  }
  for (const [tok, c] of byToken) if (!c.conn && !c.room && now - c.lastSeen > 600_000) byToken.delete(tok);
}, 10_000);

http.listen(PORT, () => log(`Battlezoo server on http://localhost:${PORT}  (WebSocket at /ws)`));
