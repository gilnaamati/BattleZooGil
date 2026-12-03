// AI players, host parameters and joining a running match. Usage: node tests/server_features.mjs
import { spawn } from 'node:child_process';
const PORT = 19080 + Math.floor(Math.random() * 500);
const srv = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => srv.stdout.once('data', r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (name) => new Promise((resolve) => {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const c = { ws, last: {}, snaps: 0, send: (o) => ws.send(JSON.stringify(o)) };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); c.last[m.t] = m; if (m.t === 's') c.snaps++; };
  ws.onopen = () => { c.send({ t: 'hello', name }); resolve(c); };
});
let fail = 0; const ok = (b, m) => { console.log((b ? 'PASS ' : 'FAIL ') + m); if (!b) fail++; };

const host = await mk('Gil'); await sleep(150);
host.send({ t: 'create' }); await sleep(150);
host.send({ t: 'addAI', level: 'hard' }); host.send({ t: 'addAI', level: 'easy' }); await sleep(200);
const room = host.last.room;
ok(room.players.length === 3 && room.players.filter((p) => p.ai).length === 2, 'host added 2 AI players: ' + room.players.map((p) => p.name + (p.ai ? `(${p.ai})` : '')).join(', '));
const ai = room.players.find((p) => p.ai === 'easy');
host.send({ t: 'removeAI', id: ai.id }); await sleep(150);
ok(host.last.room.players.length === 2, 'host removed the easy AI');
host.send({ t: 'start', params: { game: { onlineMapStyle: 'rectangle', spotsPerPlayer: 80, planetsPerPlayerMin: 5, planetsPerPlayerMax: 5, bogus: 3 }, buildings: { generator: { cost: 5 } } } });
await sleep(400);
const init = host.last.start?.init;
ok(init && init.cfg.game.spotsPerPlayer === 80 && init.cfg.buildings[0].cost === 5 && init.cfg.game.bogus === undefined, 'host parameters reach the match (unknown keys ignored)');
ok(init && init.planets.length === 10 && init.players === 2, `rectangle map: 2 players x 5 planets = ${init?.planets.length}`);
const spots = init.planets.reduce((a, p) => a + p[6], 0);
ok(spots === 160, `building spots = 2 x 80 = ${spots}`);
await sleep(12000);
const s = host.last.s;
const aiBuildings = s.pl.find((p) => p[0] === 2);
ok(aiBuildings && aiBuildings[15] >= 1, `hard AI owns a planet after 12 s (planets=${aiBuildings?.[15]}, energy=${aiBuildings?.[9]})`);
// a new human joins the running match
const late = await mk('Late'); await sleep(150);
const mvBefore = host.last.s.mv, nBefore = init.planets.length, wBefore = init.W * init.H;
late.send({ t: 'join', code: room.code }); await sleep(600);
ok(late.last.start?.team === 3, 'late player joins the running match as team 3');
ok(host.last.map && host.last.map.planets.length === nBefore + 5 && host.last.map.W * host.last.map.H > wBefore, `map grew: ${nBefore} -> ${host.last.map?.planets.length} planets, ${init.W}x${init.H} -> ${host.last.map?.W}x${host.last.map?.H}`);
ok(host.last.s.mv > mvBefore && host.last.s.pl.length === 3, 'snapshots carry the new map version and 3 pilots');
host.send({ t: 'addAI', level: 'medium' }); await sleep(500);
ok(host.last.room.players.length === 4 && host.last.s.pl.length === 4, 'host adds an AI mid-game');
// the host changes parameters mid-game: everyone gets the new config; a non-host can't
late.send({ t: 'params', params: { game: { jetpackForce: 9 } } }); await sleep(300);
ok(!late.last.cfg, 'a player who is not the host cannot change the parameters');
host.send({ t: 'params', params: { game: { jetpackForce: 0.9 }, buildings: { generator: { cost: 7 } } } }); await sleep(300);
ok(host.last.cfg?.cfg.game.jetpackForce === 0.9 && late.last.cfg?.cfg.game.jetpackForce === 0.9 && late.last.cfg?.cfg.buildings[0].cost === 7,
  'host changed parameters mid-game: both players got the new config');
// the host restarts the match with the same players
const fBefore = host.last.s.f, teamsBefore = host.last.room.players.map((p) => p.team).sort().join();
host.last.start = null; late.last.start = null;
host.send({ t: 'restart' }); await sleep(800);
ok(host.last.start && late.last.start && host.last.s.f < fBefore && host.last.s.pl.length === 4,
  `restart: everyone got a new start, frame ${fBefore} -> ${host.last.s.f}, ${host.last.s.pl.length} pilots`);
ok(host.last.start?.init.cfg.game.jetpackForce === 0.9, 'restart keeps the parameters the host set mid-game');
ok(host.last.room.players.map((p) => p.team).sort().join() === teamsBefore, `same players and teams after the restart (${teamsBefore})`);
// the host starts a NEW room while the old match is still running: only the new match may reach him
await sleep(3000); // let the (restarted) old match run on well past where a new one starts
const oldFrame = host.last.s.f;
host.send({ t: 'create' }); await sleep(200);
host.send({ t: 'addAI', level: 'easy' }); await sleep(150);
host.send({ t: 'start', params: {} }); await sleep(400);
const frames = [];
host.ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.t === 's') frames.push(m.f); });
await sleep(1500);
const mono = frames.every((f, i) => i === 0 || f > frames[i - 1]);
ok(frames.length > 10 && mono && Math.max(...frames) < oldFrame, `after starting a new room only its snapshots arrive (${frames.length} snapshots, frames ${frames[0]}..${frames[frames.length - 1]}, old match was at ${oldFrame})`);
ok(late.last.room.players.every((p) => p.name !== 'Gil'), 'the old room no longer lists the host');
// team battles: the host picks the mode, players / AIs get sides, allies sit next to each other, the match knows the sides
{
  const h = await mk('Teamhost'); await sleep(150);
  h.send({ t: 'create' }); await sleep(150);
  for (const lv of ['easy', 'easy', 'easy']) h.send({ t: 'addAI', level: lv });
  await sleep(200);
  h.send({ t: 'mode', mode: 'shared' }); await sleep(150);
  let r = h.last.room;
  const sidesNow = r.players.map((p) => p.side).join('');
  ok(r.mode === 'shared' && sidesNow === '1212', `team mode: players split into two sides (${sidesNow})`);
  const bot = r.players[1];
  h.send({ t: 'side', id: bot.id, side: 1 }); await sleep(100); // the host moves an AI…
  h.send({ t: 'side', id: r.players[2].id, side: 2 }); await sleep(100);
  h.send({ t: 'side', id: r.players[3].id, side: 2 }); await sleep(150);
  r = h.last.room;
  ok(r.players.map((p) => p.side).join('') === '1122', `the host can move players between sides (${r.players.map((p) => p.side).join('')})`);
  h.send({ t: 'start', params: {} }); await sleep(500);
  const init = h.last.start?.init;
  ok(init && JSON.stringify(init.sd) === JSON.stringify({ 1: 1, 2: 1, 3: 2, 4: 2 }) && init.se === 1, `the match has sides ${JSON.stringify(init?.sd)} and a shared economy (${init?.se})`);
  await sleep(1500);
  const pl = h.last.s.pl;
  ok(pl[0][9] === pl[1][9] && pl[2][9] === pl[3][9], `allies show the same (shared) energy: ${pl.map((q) => q[9]).join(' / ')}`);
}
srv.kill();
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
