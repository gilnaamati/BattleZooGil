# 01 — Game analysis: how Battlezoo plays

## One-line pitch
Two rival "zookeeper" pilots hop between gravity planets, build animal-factory structures on them, and
lead the AI animal-ships those factories spawn. **Own 11 of 16 planets for 10 seconds to win.**

## The arena
- World 6000 × 2000 px, 60 fps. Screen 1920×1080 **split vertically** (960 px per player).
- 16 planets: 8 generated randomly on the right half, then **mirrored** to the left — a fair symmetric map.
  Planet size derives from how many building slots it has (avg 104/16 ≈ 6.5 slots, ±6 deviation).
- Planets exert gravity (`mass / (dist*10)`, range 1000). Optional world wrap exists but is off.
- Minimap + dashboard panel (resources, production state, graphs) overlay the screen.

## The pilot (bunny, blue vs red)
States: `on_planet`, `jumping`, `in_space`, `on_ship`.
- **On a planet:** left/right walks around the surface. Up/down cycles a build menu (6 items).
  Shoot = build the selected structure at the nearest free slot (needs resources, can't overlap).
- **Jump:** launches perpendicular to the surface, steerable with left/right. Holding jump keeps
  thrusting for up to 40 frames with decaying force — a variable-height jump into space.
- **In space:** drifts under planet gravity until landing on another planet.
- **Boarding ships:** in space, holding Up near (80 px) any ship takes control of it (enemy ships are
  captured). You then fly it (thrust/turn/shoot). Jump leaves the ship, which goes back to AI.
- **Escort / pickup (automatic):** your ships within 500 px escort you while you fly fast, and fly to you
  when you float in space holding Up. (The legacy "Down = follow" order was wired to nothing.)

## Economy
- Resource `res_current` regenerates every second; cap `res_max` grows from 100 → 400 over time.
- **Generator** (house): +3 supply. Every other building has negative supply (upkeep).
- If upkeep exceeds supply, production slows (½ speed) or stops ("FULL PRODUCTION" indicator, 3 states).
- Building costs: generator 20, eye 10, dog 40, turret 60, bird 60, octo 120.

## Units (all AI-driven unless a pilot boards them)
| Factory → ship | Role |
|---|---|
| Eye factory → eye ship (fly sprite) | cheap, slow anti-air swarm |
| Dog factory → dog ship (fish sprite) | fast all-round gunboat |
| Bird factory → bird ship | bomber, attacks **ground** (buildings) with missiles |
| Octo factory → octo ship | slow capital ship, wide laser, **launches an octo fighter (bat) every ½ s** |
| Turret (elephant) | static anti-air missile building, 800 range |

Ship AI states: `ready → patrolling → attacking → escaping`, plus `following` / `picking_up` when ordered.
Ships have a **lifespan** (they expire), self-repair, and target air/ground/all.

## Planet ownership & winning
- A planet belongs to whichever team has buildings on it; both teams present = contested (team 3);
  none = neutral.
- Destroying buildings (bird bombers, ship fire) is how you take planets back.
- When a player owns ≥ 11 planets a 10-second countdown starts; still holding at 0 → win screen.

## Controls (from data file)
- P1 keyboard: WASD move/menu, `1` shoot/build, `` ` `` (192) jump.
- P2 keyboard: arrows, `L` shoot, `K` jump.
- Gamepads: d-pad, X/face3 shoot, LB jump, stick-based ship steering. Start on init screen begins game.

## Feel / identity worth preserving
- Gravity-hop platforming between round planets (Mario Galaxy-lite) combined with RTS macro.
- The pilot is both builder and hero-unit; boarding your own ships is the signature mechanic.
- Cartoon animal ships, ships "talk dirty" (random speech bubbles), split-screen couch rivalry.
