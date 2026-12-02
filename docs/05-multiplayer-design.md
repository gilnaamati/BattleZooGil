# 05 — Multiplayer design (online, up to 8 players)

## Modes
1. **Couch 2P** — exact original: one screen, split view, keyboard + gamepads. Runs fully offline.
2. **Online FFA** — 2–8 players, each own screen/camera.
3. ~~Online teams~~ — **decided: one player per side** (no shared teams), so "team" = player.
4. Later/optional: couch-on-online (2 split-screen players on one device joining an online match).

## Netcode approach: server-authoritative, snapshot + client prediction for own pilot
- Clients send inputs only (up/down/left/right/jump/shoot ≈ 6 bits per tick).
- Server runs the shared TS sim at 60 Hz, broadcasts state snapshots at ~20 Hz with delta compression.
- Clients interpolate other entities ~100 ms behind; predict their own pilot/ship and reconcile.
- Why not lockstep (despite the old replay system recording inputs)? JS float determinism across
  browsers/devices is risky, and one slow iPad would stall 7 others. Server-authority also prevents cheating.

## Bandwidth sanity check
8 players × factories → maybe 150–300 ships + bullets alive. Ships ~16 bytes quantized each, bullets
mostly derivable from spawn events. ~3–6 KB per snapshot × 20 Hz ≈ 60–120 KB/s per client worst case —
fine, but cap entities (lifespans already help) and send bullets as spawn events, not per-tick state.

## Game design changes needed for >2 players
- **Map generation:** mirror-of-2 becomes radial/rotational symmetry for N players (or N team bases).
  Scale arena & planet count with players (e.g. 6–8 planets per player).
- **Win condition:** "11 of 16" → percentage (e.g. own ≥ 65% of planets for 10 s), per team.
- **Ownership:** planet team = set of teams present; contested if >1 team.
- **Identity split:** playerId (= side), colour (8 distinct colours), input slot, camera. Code still uses `team` 1/2 — generalise to 1..8.
- **Boarding:** decided — any pilot can board any ship, including enemy ships (boarding captures it).
- **Camera:** online players get a full-screen view; minimap shows all teams.
- **Spawn protection / starting planets** for each player.

## Lobby & infra
Room code / link invite, ready-up, team picker, host settings (planet count, win %, speed). Reconnect on drop.
Region: one EU server is fine to start.

## Implemented — v1 (29 Nov 2026)
- `server/server.js` + `server/ws.js`: zero-dependency Node server (own RFC 6455 WebSocket code), also serves the
  static game. Rooms with 4-letter codes, host starts, up to 8 players, reconnect into the same seat with a
  token kept in localStorage, empty rooms closed after 2 min, `/health` endpoint. `Dockerfile` for hosting.
- Server-authoritative: the shared `src/sim` runs at 60 Hz on the server. Clients send input bits only (on
  change + 4/s keep-alive); taps shorter than a tick are latched server-side.
- Snapshots every 3 ticks (20/s), JSON arrays, culled to each player's view (+700 px) plus a coarse ship list
  for the minimap; ~300 B early game. Slow sockets (>256 KB queued) skip snapshots.
- Client renders ~7 frames (~117 ms) behind the newest snapshot, interpolating positions/angles by entity id;
  sounds/explosions/messages fire when the render clock reaches their frame.
- 3–8 players: rotationally symmetric map (6 planets per player, arena radius 1500 + 450·N), win = hold 50 %
  of all planets for 10 s (duel keeps 11 of 16). Teams 3–8 use recoloured copies of the blue art.
- Online HUD (30 Nov): arrows + Z/X; live key guide (keys light up, labels follow your situation); build menu on
  the right with cost / upkeep / cycle time and a per-type production clock bar; energy bars (production green,
  consumption red, reserves white, max grey) at the far right; energy numbers bottom-right; minimap bottom-left.
  Revised the same day: narrow tall menu boxes ordered expensive (top) → cheap (bottom), everything bottom-aligned,
  frameless bars on one energy scale (top of the Abomination box = its cost + upkeep), reserves bar 2× wide with a
  green line for the energy gained per second, compact keyboard-shaped key guide.

## v2 additions (1 Dec 2026)
- **Random map per player count** (`src/sim/planets.js`): each player gets a rectangle of random size (defaults
  2600–3400 × 1800–2400), arranged in rows close to a 1.8:1 shape (3 players → one row, 4 → 2×2, 5 → 2+3 …), rounded
  corners. Every player gets `spotsPerPlayer` (104) building spots split over 6–10 random planets. Win = hold 65 %.
- **Joining mid-game**: humans (room code) or AIs (host, Esc menu 1/2/3) join a running match; the map grows by a
  strip on the right or bottom; the server sends a `map` message and snapshots carry `mv` (map version).
- **Circular map (default online, 2 Dec 2026)** (`createCircularMap`): territory radius r = rand(1150–1400) − 40·N
  (floor 700); territories equally spaced on a common circle of radius max((r + 125)/sin(π/N), rand(500–900) + 220·N);
  common planets rand(1–3) + 0.75·N with 20 + 8·N spots in the middle; every planet jittered 250–900 px then spaced
  ≥ `planetsMinSpace`; the arena is a circle around the farthest planet + `mapEdgeMargin` (1000). Spawn on each
  territory's farthest planet. A joining player gets a territory in the widest angular gap; the circle grows and
  everything is shifted to keep it centred. The rectangle style stays available (`onlineMapStyle`).
- **Planets move**: positions/angles are in every snapshot (`pp`) and interpolated by the client.
- **AI players** (`src/sim/ai.js`, server-side): produce the same key presses as a human. Easy/medium/hard differ in
  reaction time, building choices, expansion and jetpack use. Hosts add/remove them in the lobby.
- **Per-match parameters**: the host's overrides travel with `start`; the server builds the match config with
  `makeConfig` (unknown keys ignored) and sends the full config to every client in `init.cfg`.

## v3 (2 Dec 2026)
- **Win conditions**: share (65 % for 10 s) and/or time limit (10 min, most planets wins, ties go to overtime). Set on the
  title screen or by the host in the lobby; stored with the other parameter overrides and sent with `start`.
  Snapshots carry `tl` (seconds left, -1 = no limit); `end` carries `reason` ('share' | 'time').
- **Jetpack** direction is fixed when it starts: away from the feet (the planet the pilot is falling to).
- Energy bars: top of the building menu = 200 energy (`energyBarTop`).

- **Spectator view** (Tab, couch and online): free camera over the whole map — drag to move, wheel to zoom (11 %–200 %),
  click/drag on the minimap to jump, WASD pans online. Your controls keep working. Online the client sends
  `{t:'view', v:[x, y, halfW, halfH]}` (throttled, `null` = follow my pilot) and the server culls that player's snapshots
  to the camera instead of the pilot.

- **AI styles and player aura** (2 Dec): room info carries each AI's style label (`st`), drawn only in spectator
  view; ship snapshots carry an aura flag (index 9). See 09-ai-styles.md.

- **Filled middle** (2 Dec): circular maps add neutral planets inside the ring of territories by area (`centerPlanetDensity`
  1 per million px², `centerFillRadius` 0.9, 8–16 spots each). For 2 / 4 / 6 / 8 players that is about 1 / 2 / 6 / 13 extra planets.

- **Galaxy, neutral towers, nebulae** (2 Dec): `map` / `init` carry nebula circles (`nb`: x, y, r, nebula id). Structures can
  be team 0 (neutral towers, drawn grey). The minimap ship list leaves out enemy ships inside nebulae.

## Not yet (next steps)
- **Client-side prediction** for your own pilot/ship (currently input → screen ≈ RTT + 117 ms). Biggest
  feel improvement for players far from the server.
- Binary/delta snapshots if bandwidth becomes a problem in long 8-player matches.
- Spectators / joining a match in progress, rematch vote, kicking, room settings (map size, win share).
- Hosted server: pick a provider (Render / Fly.io / VPS) and put its address into the Pages build default.
