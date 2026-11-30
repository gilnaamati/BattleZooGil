// End-to-end server test with N headless WebSocket clients. Usage: node tests/server_smoke.mjs [players]
import { spawn } from 'node:child_process';
const N = +(process.argv[2] || 3), PORT = 18080 + Math.floor(Math.random() * 1000);
const srv = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => srv.stdout.once('data', r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (name) => new Promise((resolve) => {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const c = { ws, name, msgs: [], last: {}, snaps: 0, bytes: 0, send: (o) => ws.send(JSON.stringify(o)) };
  ws.onmessage = (e) => { const m = JSON.parse(e.data); c.last[m.t] = m; if (m.t === 's') { c.snaps++; c.bytes += e.data.length; } else c.msgs.push(m); };
  ws.onopen = () => { c.send({ t: 'hello', name }); resolve(c); };
});
let fail = 0; const ok = (b, m) => { console.log((b ? 'PASS ' : 'FAIL ') + m); if (!b) fail++; };
const cs = []; for (let i = 0; i < N; i++) cs.push(await mk('bot' + i));
await sleep(200);
cs[0].send({ t: 'create' }); await sleep(200);
const code = cs[0].last.room?.code;
ok(/^[A-Z]{4}$/.test(code || ''), 'room created ' + code);
for (const c of cs.slice(1)) c.send({ t: 'join', code });
await sleep(300);
ok(cs[0].last.room.players.length === N, `lobby shows ${cs[0].last.room.players.length} players`);
cs[1].send({ t: 'start' }); await sleep(200);
ok(!cs[0].last.start, 'non-host cannot start');
cs[0].send({ t: 'start' }); await sleep(300);
ok(cs.every((c, i) => c.last.start?.team === i + 1), 'every client got a start message with its team');
ok(cs[0].last.start.init.planets.length > 0, 'init has planets: ' + cs[0].last.start.init.planets.length);
// everyone builds a generator once landed
await sleep(3000);
for (const c of cs) { c.send({ t: 'in', i: [32, 0, 0] }); }
await sleep(50);
for (const c of cs) c.send({ t: 'in', i: [0, 0, 0] });
await sleep(2000);
const s = cs[0].last.s;
ok(cs.every((c) => c.snaps > 80), 'snapshots flowing: ' + cs.map((c) => c.snaps).join(','));
ok(s.pl.length === N, 'snapshot has all pilots');
const landed = s.pl.filter((p) => p[7] === 0).length;
ok(landed === N, `pilots landed: ${landed}/${N}`);
ok(s.pl.every((p) => p[9] < 100), 'every pilot spent energy on a building (quick tap latched): ' + s.pl.map((p) => p[9]));
console.log('avg snapshot bytes', Math.round(cs[0].bytes / cs[0].snaps));
// reconnect
const tok = cs[1].last.welcome.token; cs[1].ws.close(); await sleep(300);
const again = await mk('bot1'); again.ws.send(JSON.stringify({ t: 'hello', name: 'bot1', token: tok }));
await sleep(500);
ok(again.last.start?.team === 2 && again.snaps > 3, 'reconnected client resumes as team 2');
// a second connection with the same token (e.g. another tab) takes the seat without leaving the room
const dup = await mk('bot0'); dup.ws.send(JSON.stringify({ t: 'hello', name: 'bot0', token: cs[0].last.welcome.token }));
await sleep(500);
ok(dup.last.start?.team === 1 && dup.snaps > 3, 'same token on a new connection keeps team 1 and receives snapshots');
const health = await (await fetch(`http://localhost:${PORT}/health`)).json();
ok(health.ok && health.rooms === 1, 'health endpoint ' + JSON.stringify(health));
const page = await fetch(`http://localhost:${PORT}/`); ok(page.status === 200, 'serves index.html');
const legacy = await fetch(`http://localhost:${PORT}/legacy/Battlezoo186.gmx/help.rtf`); ok(legacy.status === 403, 'legacy folder not served');
srv.kill();
console.log(fail ? fail + ' FAILED' : 'ALL PASSED');
process.exit(fail ? 1 : 0);
