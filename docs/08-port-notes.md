# 08 — Port notes (GameMaker → web)

What was ported faithfully, and where the web version deliberately differs.

## Faithful
- All stats from `bz_data.txt` and the config macros (`src/sim/data.js`).
- Pilot physics: planet gravity (`mass/(dist*10)` within 1000 px), constant pull to the nearest surface,
  10 px "atmosphere" that holds you, variable-height jump (up to 40 frames of decaying push), lateral steering
  in space.
- Economy: +1/s base, generators +3, factory upkeep, max reserves growing 0.4/s to 400, production states
  (full / low = half speed / none = factories stop).
- Ship AI state machine (ready → patrolling / attacking, following, picking up) including the odd
  `compare_angles` maths that the AI thresholds depend on, and the quirk that ships fire when `diff < 10`
  (not `abs`).
- Octo carriers launch an octo fighter every 30 frames; ships expire after their lifespan.
- Ownership by buildings, contested planets, 11-planet win with a 10 s countdown.
- Split screen 2 × 960×1080 with the original dashboard art, minimap, selection circle and production sign.

## Deliberate changes
| Area | Legacy | Web | Why |
|---|---|---|---|
| Boarding enemy ships | allowed; the ship switched team on the first shot | ship is **captured immediately** on boarding | decided with Gil: boarding enemies is a feature; immediate capture is clearer |
| Missile explosions | hurt everything in range, own side included | only enemies | team was set but unused; looked unintended |
| Bullet hits | could damage a friendly that happened to overlap | damage nearest enemy | bug |
| Ship destroyed while piloted | ejected *both* pilots | ejects only its pilot | bug |
| Production sign | showed "FULL" when production was stopped | correct states | bug |
| Pilot leaving the map | wrapped around (move_wrap) | soft wall 400 px outside the arena | wrapping was disorienting |
| Planet generation | could loop forever | relaxes spacing after 2000 attempts | robustness |
| Countdown | checked any player | checks the player who started it | needed for >2 players |
| Sound | sound player was disabled | sounds on, volume by distance to nearest pilot | |
| Keyboard | P1 shoot `1` jump `` ` `` · P2 shoot L jump K | same keys plus alternates (F/Space, Enter/Right Shift) | comfort |
| Gamepad | right stick only, LB jump, X shoot | either stick, A/LB jump, X/RB/RT shoot, d-pad menu, Y grab | |
| Short key taps | could be missed | taps between frames are latched | |
| Production timing | every factory had its own timer (first ship after 1/10 of the build time) | **every factory has its own production clock again, starting when it is built** (first ship after a full cycle); half speed in half production, frozen with no production; towers keep firing (`towersIgnoreProduction`). Each factory shows its own thin production bar across its foot, just under the building (green full, yellow half, red stopped); a damaged building shows a red health bar in 10 sections below it (only when damaged). Tried 30 Nov – 3 Dec: one shared clock per building type | Gil, 3 Dec 2026 |
| Jumping | holding jump made the jump higher (up to 40 frames) | **every jump is the same** (`jumpFrames`); pressing jump again in the air and holding it fires a **jetpack** that burns reserve energy and needs a fresh press after the energy runs out. Direction (`jetpackDirection: 'smart'`, 3 Dec): chosen when the jetpack starts and then **fixed until jump is released** (Gil, 3 Dec evening): away from the planet you jumped from, or — if you are already falling into another planet (closing in and its surface within 250 px, or 0.6× as near) — away from that one, or towards your called ship when Up is held. A small arrow shows where a press would push | decided with Gil, 1–3 Dec 2026 |
| Planets | fixed | turn very slowly, factories push their planet towards its centre, planets repel each other and the map edge; heavy and speed-capped. Buildings and standing pilots move with them | decided with Gil, 1 Dec 2026 |
| Galaxy motion (round maps) | — | every planet is pulled towards the centre (stronger further out, the same for every size) and starts circling it; almost no drag, so the galaxy slowly contracts. Inner planets circle faster, so planets keep passing each other. **Slowed 5× the same evening** (Gil: "too crazy"): planets average 7–9 px/s, the galaxy shrinks to ~90 % in 10 min, and close passes (< 200 px) became rare. Small planets are lighter (weight ∝ size^1.5). Rectangle / classic maps keep the old gentle drift | decided with Gil, 2 Dec 2026 |
| Neutral towers | — | 40 % of the shared planets (not in a starting territory, 1200 px+ from any start) begin with 1–2 grey neutral towers. They shoot every player's ships, and a planet with one can't be owned until it is destroyed | decided with Gil, 2 Dec 2026 |
| Nebulae | — | long winding **strips** (1 + 0.5 per player, 2500–5000 px long), one colour, built around the planets (they narrow near planets) and turning with the galaxy (each part at the speed a planet circling there would have; the client works out their positions from the frame number). They push planets away. Ships fly at half speed inside, and ships and towers can't target a ship inside a strip or behind one. Enemy ships inside don't show on the minimap | decided with Gil, 2 Dec 2026 (first version: round clouds) |
| Smaller galaxy, richer middle | — | layout distances cut by 12 %, then (Gil: too tight) moved 60 % of the way back — now ~5 % shorter than the original, more space between planets (min gap 286, push from 308 px); 20 % more spots in the shared area; middle planets 5–20 spots; **1–2 giant planets** (22–30 spots after a 25 % cut) near the centre, each guarded by 6–8 neutral towers; AIs prefer bigger planets when expanding | decided with Gil, 2 Dec 2026 |
| Online map | mirrored (2 players) / rotational (3–8) | random: one random-size rectangle per player arranged in rows, rounded corners, the same building spots per player split over a random number of planets; never symmetrical; grows when someone joins mid-game | decided with Gil, 1 Dec 2026 |
| Middle of the circular map | — | filled with neutral planets by area (1 per million px², 8–16 spots each, out to 90 % of the way to the territories) | decided with Gil, 2 Dec 2026 |
| Online map style | — | choice on the Parameters page: **circular** (default online) or rectangle. Circular: equal-radius player territories on the rim of a common circle (radius random, smaller with more players), a random common area in the middle, all planets jittered for an organic look, the map is a circle around the farthest planet + margin; each player starts on their territory's outermost planet; a joining player's territory goes into the widest gap and the circle grows | decided with Gil, 2 Dec 2026 |
| Win conditions | hold 11 planets for 10 s | two conditions, each can be switched off on the title screen (*Win conditions*) or in the lobby: hold 65 % of the planets (classic map: 11) for 10 s, and/or a **10-minute time limit** after which the most planets wins (a tie goes to overtime until someone leads). Clock shown in the HUD | decided with Gil, 2 Dec 2026 |
| Energy bar scale | — | top of the online building menu = 200 energy (`energyBarTop`) | decided with Gil, 2 Dec 2026 |
| Power generator cost | 20 | **20 + 1 for every generator you already own** (`costStep`, Buildings table) — tried a flat 30 first, which made Economy stronger | decided with Gil, 2 Dec 2026 — the generator snowball dominated |
| Building spots | 104 per side | **78 per player** (−25 %), common area 15 + 6 per player | decided with Gil, 2 Dec 2026 |
| Starting planet | — | the best-connected planet of your territory (nearest neighbours closest), not the outermost one; and when the map is made no planet is left more than 600 px from its nearest neighbour (`planetMaxGap`) | decided with Gil, 2 Dec 2026 |
| Jetpack push | — | 0.43 per frame (was 0.3) | Gil, 2 Dec 2026 |
| Parameters | hard-coded | every value editable on the Parameters page, per match (`makeConfig`). **During a match** (3 Dec): couch pause menu → O, or the online Esc menu → O (host only) opens the parameters page over the game; Apply changes the running match at once (`applyConfig` copies the new values into the live config; values copied into things when they were made — a ship's top speed, the map — change for new ones only). Online, every player gets the new config. The host can also restart the match with the same players (Esc menu → R), keeping the parameters | |
| Build menu | stopped at the first/last item | wraps around (up from the top → bottom, down from the bottom → top); both menus now use the original order, power generator first (Gil, 2 Dec 2026). Scrolling also shows a **build wheel** around your pilot for a moment: the buildings sit around you like the numbers on a clock; a ring and an arrow stay at 2 o'clock (`buildWheelPointer`) and the wheel turns so the selected building sits in the ring; it is opaque, the rest faded, and ones you can't afford are red | decided with Gil |
| Birds (bombers) | flew to 800 px and fired a bomb on every tick of their fire timer (every 2.2 s), from up to 1600 px | **stop, charge, fire** (Gil, 3 Dec 2026): a bird flies into a firing band 850–1150 px from its target (out of tower pick-up range), stops, opens its mouth (new open-mouth frame with a pulsing glow inside) and charges for 3 s (`chargeFrames` 180); a ring around it shrinks and the bomb goes off when the ring is smaller than the bird. Each shot kicks the bird back like a cannon (`recoilSpeed` 2.5, ~65 px); it creeps back to the middle of the band while it re-aims, so recoils don't add up. Another shot at the same target needs only 2 s (`reaimFrames` 120), so shots come every ~2.5 s; a new target needs the full 3 s. HP 150 → 300. Bombs: bigger and weaker — 230 px blast (was 180), 300 damage per building per bomb (was 400). Measured: with 3 eyes per bird ~70 % of birds die before their first bomb, 4 eyes ~85–95 %, 1 eye ~10–20 %. Player-flown birds still fire the old way | decided with Gil |
| Eyes | accel 0.11, speed 7, shots reach ~150 px, patrol 1000 px, shoot whatever is nearest | accel 0.22, speed 9, shots reach ~300 px, patrol 1500 px (radar stays 1500, so eyes on the far side of a big planet may not react at once), and they go for birds first when one is in range | Gil, 3 Dec 2026: eyes should hunt birds |
| Towers | fired on the production clock (half speed in low production, stopped in none) | always fire at full rate (`towersIgnoreProduction`; they have no upkeep). Rockets: blast 160 px (was 120), lasts 30 frames (was 20), 300 damage per target in total (was 240, +25 %) | Gil, 3 Dec 2026 |
| Explosions | — | every explosion animates 25 % slower and lasts 25 % longer; blast damage per frame −25 % (total ≈ −6 %), on top of the bird and tower changes above. Ships flying through a blast take ~25 % less | Gil, 3 Dec 2026 |
| Hold build to choose | — | with `buildHoldWheel` on (default): holding build shows the wheel and its pointer sweeps clockwise to the next building (`buildHoldStepSeconds` 0.45 s); when it gets there, pointer and wheel turn back together and that building is in the ring (and shown half-transparent where it would go). Releasing builds the selected one; a quick tap builds the current one; jumping cancels; walking doesn't. **Down / Up work the same way** (clockwise / counter-clockwise) but never build: a tap moves one building on when released, holding keeps turning. Off = pressing build builds at once and Down/Up move on the press. Around the buildings (`buildWheelRadius` 128 px, 15 % smaller than before) the wheel shows a power + energy gauge (`powerWheelRadius` 215 px): generator power vs. factory need, full/half marks, the selected building's effect pulsing, a thin yellow arc for the energy reserves, and in the gap at the bottom reserves / max plus "→ HALF/STOPS" if building the selected one would cause that | Gil, 3 Dec 2026 |
| Calling a ship | in space, holding Up made every own ship within 500 px come; boarding needed Up, no jump held, and you had to be past the jump push | holding Up in the air (from the moment you jump) picks your **nearest own ship within 1500 px** — only that one comes, nothing moves before you press Up. A dashed line runs from you to it. While Up is held you **float** (gravity ×0.15, speed damped), the ship aims where you'll be and brakes so it doesn't overshoot, and your jetpack flies towards it. Grab radius 130 px (was 80), also while jetpacking. Measured: ships 250–500 px away boarded 26–30 of 32 times (was 6–10); 600–1300 px: eyes/dogs/birds ~90 %, abominations need the jetpack (~75 %) | Gil, 3 Dec 2026 |
| Production state | only a small word in the corner; the consumption bar showed actual use, which shrinks when production stops | a **power meter** (generator power vs. what the factories need at full speed, with full and half lines), "power 9 / 19" and "STOPPED: +1 generator" in the energy panel, a red pulsing frame while stopped, and a banner + alert sound whenever production changes ("PRODUCTION STOPPED! BUILD 2 POWER GENERATORS") | Gil, 3 Dec 2026 |
| Build menu numbers | — | each card shows how many of that building you own (×N) and, for factories, how many of their ships you have flying now (instead of the shared production clock) | Gil, 3 Dec 2026 |
| Power generators | — | a small white "+3⚡" floats up out of every generator every other second | Gil, 3 Dec 2026 |
| Visuals | — | faint ownership ring around planets, ring around piloted ships, "P1/P2" labels | readability |

## Online / multi-player additions (not in the original)
| Area | Choice |
|---|---|
| Team battles (3 Dec 2026, Gil) | lobby modes **Free for all / Teams / Teams · shared energy**; every player (AIs too) picks a side T1–T4 (T3/T4 from 6 players). Allies never fight (towers, ships, blasts, lasers skip them), can build on the same planet without contesting it (it's held by the ally with most buildings there), see each other's ships in nebulae on the minimap, may borrow each other's ships (boarding doesn't capture), and win together: the planet share and the time limit count each side's planets together (the share for "2 players" applies to 2 sides). Allies get neighbouring territories. **Shared energy**: one pool per side (starting energy and max add up, everyone's income goes in, anyone can spend it), one production state from all the side's generators and factories, and generator prices count the whole side's generators. AIs never target allies or fill their planets. Tested: 2v2 / 3v3 AI matches end in 2.5–4.5 min, never targeting an ally |
| 3–8 player map | rotational symmetry, 6 planets per player, arena grows with player count |
| Win condition 3–8 players | hold 50 % of all planets for 10 s (`GAME.winShareRadial`) |
| Win share by player count (2 Dec 2026, Gil) | random/circular maps: hold `winShareRandom` (65 %) with 2 players, `winSharePerPlayer` (−5 points) for each extra player, never below `winShareMin` (30 %) → 4 players 55 %, 6 players 45 %, 8 players 35 %; classic duel map keeps 11 of 16 |
| Dominance win | tried 2 Dec 2026 (more than 2× everyone else's planets), **removed 3 Dec** — Gil: holding a share is the better win condition, it just needs balancing |
| Galaxy bar (2 Dec 2026, Gil) | a bar across the top of the screen (online, spectator and couch) split into each player's planets (most first), contested (striped) and neutral (grey), with a tick and "win N" where the share win starts |
| Key guide 1.5× (2 Dec 2026, Gil) | the online key guide is drawn 1.5× bigger, centred between the minimap and the build menu; long labels shrink to fit |
| Reserves on the build wheel (2 Dec 2026, Gil) | while the build wheel is showing, your energy reserves (⚡ now / max) appear under it |
| Planet owner values | 0 neutral, 1..8 player, -1 contested (legacy used 3 = contested) |
| Colours 3–8 | yellow, green, orange, purple, pink, white — blue art recoloured at load time |
| Online view | single full-screen camera + new compact HUD (the original dashboard art is 2-player only) |

| AI players | — | six play styles (Economy, Aggressive, Technology, Leader, Land-grabber, Saboteur), pure or blended, plus easy/medium/hard; never stand still; style shown in spectator view only — see 09-ai-styles.md, 2 Dec 2026 |
| Player aura | — | own ships within 400 px of their pilot don't age and fire 10 % faster; full life again on leaving (option) — 2 Dec 2026 |
| Spectator view | Tab toggles a free camera in couch and online games (drag to move, wheel to zoom, click the minimap); replaces the original's unused F1 spectator mode — decided with Gil, 2 Dec 2026 |

## Dropped (for now)
Replays, AI opponent / autobuilder, load-map, stats graphs, ship "talk dirty" bubbles.

## Known gaps / ideas
- Bitmap fonts from the original (DD_*, FH_M) are replaced with a monospace font.
- No touch controls (iPad needs a keyboard or Bluetooth gamepad).
- Balance untouched — expect the original's quirks (e.g. octo carriers are very strong).
