# Battlezoo (web)

Browser rebuild of **Battlezoo**, a GameMaker game from 2015: bunny pilots hop between gravity planets, build
animal-ship factories and fight for control of the map. Hold the majority of the planets for 10 seconds to win
(11 of 16 in a duel).

**Play:** https://gilnaamati.github.io/BattleZooGil/

- **Couch** — 2 players on one screen (split screen), keyboard and/or gamepads. Works offline.
- **Online** — 2–8 players, free-for-all, each on their own device, plus AI players (easy / medium / hard, each with a random play style — see it in spectator view). The map
  is generated from one random area per player (circular layout by default, rectangular as an option), and players or AIs can join a running match (the map grows). Uses the public server
  **https://battlezoo.onrender.com** (Render free plan, Frankfurt): if nobody played for 15 min it needs ~1 min to wake up.

## Controls

| | Player 1 (blue) | Player 2 (red) | Gamepad |
|---|---|---|---|
| Walk / steer ship | A / D | ← / → | left stick (or d-pad) |
| Build menu / thrust | W / S | ↑ / ↓ | d-pad up/down · stick to steer ships |
| Jump (all jumps are equal) | Space or \` | K or Right Shift | A or LB |
| Jetpack (in the air: press jump again and hold) | Space or \` | K or Right Shift | A or LB |
| Build / shoot | F or 1 | L or Enter | X, RB or RT |
| Grab a ship (in space) | hold W | hold ↑ | Y / stick up |

**Online:** arrows move / steer / choose, **Z** = jump (leave a ship), **X** = build / shoot. The on-screen key guide
shows what each key does right now. Esc / P / Start = pause (online: menu) · M = mute.

**Jetpack:** while in the air, press jump again and keep holding it — a steady push away from the nearest planet.
It burns reserve energy fast; when the energy runs out it stops, and you have to let go and press again.

**Spectator view:** press **Tab** in a match to look around the whole map — drag with the mouse to move, mouse wheel to
zoom, click the minimap to jump; Tab again to go back.

**Parameters:** the title screen's *Parameters* page lists every game value in foldable sections (map, planets,
economy, jump/jetpack, AI, every building/ship/weapon). Changes are saved in your browser; couch games use them and
an online host's values are sent to the server for that match.

**How to play:** build a **power generator** first (factories cost upkeep; without enough generators production
slows or stops). Factories spawn AI ships that patrol and attack. Jump into space and hold Up near any ship —
yours or an enemy's — to take it over; boarding an enemy ship captures it. Planets belong to whoever has
buildings on them; bird bombers are the way to wipe out enemy buildings.

## Online play

The public server runs on Render (service `battlezoo`, free plan, Frankfurt), built from this repo's `Dockerfile`.
It is connected as a *public* repo, so after server-side changes press **Manual Deploy → Deploy latest commit**
in the Render dashboard (client-only changes go live via GitHub Pages automatically).

### Running your own server

The server is a single Node.js file with **no dependencies** (`server/server.js`). It also serves the game
itself, so whoever runs it can just share its address.

**Same Wi-Fi / LAN (quickest test):**
```
node server/server.js            # needs Node 18+
```
Then everyone opens `http://<that-computer's-IP>:8080` → **Online** → one player clicks *Create room*,
the others type the 4-letter code (or use the invite link).

**Over the internet:** deploy the server anywhere that runs Docker or Node and supports WebSockets — e.g.
Render (Web Service → Docker), Fly.io (`fly launch`), Railway, or a small VPS. The included `Dockerfile` needs no
configuration (listens on `$PORT`, default 8080). Then either
- open the server's own URL (`https://your-server…/`), or
- use the GitHub Pages build with `?server=wss://your-server…` (or enter it under *server…* in the Online
  screen). Invite links copied from the lobby include the server automatically.

`GET /health` returns `{"ok":true,"rooms":…,"players":…}`.

How it works: the server runs the authoritative simulation at 60 Hz; clients send only their inputs and receive
~20 snapshots/s (culled to what each player can see, ~300 bytes each early in a match), rendered ~120 ms behind
with interpolation. Disconnected players can rejoin the same seat by reloading the page.

## Code layout

```
index.html            entry point (no build step, plain ES modules)
src/sim/              the game simulation — no DOM, deterministic RNG; runs in the browser and on the server
  data.js             all unit/building/weapon stats (from the original bz_data.txt)
  world.js            World.step(inputs): GameMaker event order (begin → alarms → step → end)
  planets.js          map generation (mirrored duel map; circular and rectangle random maps)
  pilot.js ship.js structure.js weapons.js gm.js
src/net/protocol.js   wire format shared by server and client
src/client/           browser: rendering, HUD, input, audio, lobby, snapshot interpolation
server/               zero-dependency WebSocket server + rooms (server.js, ws.js)
assets/               sprite sheets + mp3s generated by tools/build_assets.py
legacy/               the original GameMaker: Studio 1.4 project (reference only)
docs/                 analysis, design, plan and port notes
tests/                node tests/sim_scenarios.mjs · node tests/server_smoke.mjs [players]
```

## Development

- Run locally: `node server/server.js` and open http://localhost:8080 (any static server works for couch mode)
- Tests: `npm test` (or the two node commands above)
- Type check (optional): `npx tsc -p jsconfig.json`
- Rebuild assets from `legacy/` (needs Python + Pillow + ffmpeg): `python3 tools/build_assets.py`
- Pushing to `main` publishes to GitHub Pages automatically (`.github/workflows/pages.yml` → `gh-pages`).
- Browser console: `bz.world` (couch game state), `bz.net` (online client).
