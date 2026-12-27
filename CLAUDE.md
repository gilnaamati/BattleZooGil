# Notes for Claude sessions

- Browser rebuild of a 2015 GameMaker game. Original project: `legacy/Battlezoo186.gmx` (GML code is inside
  `objects/*.object.gmx` event `<string>` blocks and `scripts/*.gml`; stats in `datafiles/bz_data.txt`).
- No build step, no npm dependencies: plain ES modules + Canvas 2D. Keep it that way unless asked.
- `src/sim/` must stay DOM-free and deterministic (use `world.rng`, never `Math.random`) — it will run on a
  multiplayer server. Rendering/input/audio live in `src/client/`.
- Parameters are per match: sim code reads `world.cfg` / `this.g` (built by `makeConfig(overrides)` in data.js),
  never the GAME/BUILDINGS/SHIPS/BULLETS constants directly; the client renders from `vm.cfg`. New parameters go
  in data.js GAME **and** in a section of `src/client/params-page.js` (otherwise they land in "Other").
- AI players: `src/sim/ai.js`, run by the server. Play styles (numbers in `AI_STYLES`, data.js) + difficulty; see
  `docs/09-ai-styles.md`. Two tuning sets (`AI_TUNING_SETS`: 1 = 1-vs-1, 2 = free-for-all, `aiTuningSet`) and
  mid-game flexibility (`aiFlexibility`). Headless balancing: `node tests/ai_balance.mjs duels|ffa|blends|flex …`
  then `node tests/ai_report.mjs <outputs>` (`tests/ai_match.mjs` = one match). Planet motion check:
  `node tests/galaxy_motion.mjs '<overrides>' [players] [minutes] [AIs 1/0]`.
- Before committing: `node tests/sim_scenarios.mjs` must pass; `npx tsc -p jsconfig.json` should be clean.
- Design docs and decisions are in `docs/` (mirrored in the claude.ai "Battlezoo" project). Record deviations
  from the original in `docs/08-port-notes.md`.
- Online: `server/server.js` (zero-dependency, own WebSocket code in `server/ws.js`) runs the sim
  authoritatively; wire format in `src/net/protocol.js`; client in `src/client/net.js`. Renderer draws a
  ViewModel (`src/client/viewmodel.js`) so couch and online share drawing code. `npm test` runs both test suites.
- Public game server: https://battlezoo.onrender.com (Render free plan, Frankfurt, Docker, connected as a
  public repo → no auto-deploy: after server changes the user/Claude must click Manual Deploy in Render).
- Pages deploys automatically: pushing `main` triggers `.github/workflows/pages.yml` → `gh-pages`.
- Decisions so far: players may board (and capture) enemy ships (an ally's ship is only borrowed). Online modes: free-for-all,
  team battles (`World` opts `sides` = team→side; `world.allied(a, b)` for every friend/foe check) and team battles with a
  shared economy (`sharedEconomy`: allies' `res`/`resMax` live in `world.pools[side]`).
- Build methods (`game.buildMode`): 'classic' | 'carousel' (one button) | 'tree'; generator mode (`game.genMode`): 'everywhere' |
  'spots' (planet.genStart/genCount, `needGenerator`). Parameter sets: top level = everywhere, `.spots`, `.tree` (`setKind` in data.js);
  chosen on the game setup card, not mid-match (except classic ↔ carousel). Since 27 Dec the build method choice is hidden unless
  `showControlOptions` is on (classic menu by default). Every method: change own buildings (pay the difference), hold build to wreck.
