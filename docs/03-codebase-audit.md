# 03 — Codebase audit

GameMaker Studio 1.4 `.gmx` project. ~4,300 lines in 93 scripts + event code inside 31 objects
(largest: pilot `obj_man_2` ~670 lines, ship `obj_u_ship_01` ~600, dashboard ~570). Small enough to port by hand.

## Keep (core couch PvP)
pilot movement/gravity/jump · building placement & economy · factories/spawning · ship AI
(patrol/attack/follow/pickup) · boarding & piloting ships · bullets/lasers/missiles/explosions ·
planet ownership · win countdown · split-screen views · minimap/dashboard · sound queue · gamepad input.

## Ignore / drop (half-cooked or debug)
- **Replay system** (`obj_replay_*`, `*_replay_*` scripts, room_replay) — records inputs per frame.
  Drop, but note: an input-recording design is a hint the sim *could* be deterministic (relevant to netcode).
- **AI player** (`ai_player_controls`, `obj_ai_brain`, autobuilder mode `2`) — singleplayer bot. Drop for now.
- **Load map** (mode `4`), `build_0/build_1` grids (preset builds), `instant_build` scripts.
- `obj_laser_old`, `obj_space_2`, `obj_cube_2` naming leftovers, `room_pause` (empty), `timeline1`,
  `tl_EnemyShip`, `talk_dirty` (fun — optional keep), debug draw helpers (`draw_ds_grid` etc.).
- `obj_statcounter` / graphs on win screen — nice-to-have later.

## Bugs & inconsistencies spotted
1. Sprite map registers `octo_laser` but the data calls the bullet `octo_bullet` → octo weapon sprite lookup fails.
2. `create_planets` uses `BUILDING_CIRC` constant for the second planet but the config value for the first.
3. `obj_countdown` checks *any* player at zero, not the one who started the countdown; with 2 players fine,
   with 8 it breaks.
4. Win screen text is commented out; it immediately calls `game_restart()`.
5. Team doubles as player index, colour index, gamepad slot and view index (`team-1`) everywhere —
   the single biggest obstacle to 8 players/teams. Must be split into playerId / teamId / slot.
6. Planet ownership hard-codes teams 1 and 2 (team 3 = contested).
7. `keyboard_clear(vk_anykey)` on landing — clears *both* players' keys, a couch-play bug.
8. Init screen debug menu (0/2/3/4 keys) is the only menu; no real lobby/settings.
9. Physics is frame-based (no delta time) at 60 fps — port as fixed 60 Hz tick, which suits netcode anyway.

## Verdict
Clean-ish, data-driven, small. A rewrite (not a transpile) is the right approach: reimplement the
rules from this audit + the data tables, reuse all art/sound.
