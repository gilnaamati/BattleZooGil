# 10 — Design ideas (3 Dec 2026)

Brainstorm for Gil: other ways to build, a tutorial, other play modes, big-game ideas, power plants as
harvesters, upgrade trees, and a closer look at six unit ideas from the earlier list. Nothing here is decided;
the team battles at the end **are** implemented.

Ground rules used throughout: the pilot on foot is the heart of the game (you walk to where you build, you jump
to get around, you board ships); planets are few, valuable and moving; ships act on their own once built; the win
is about holding planets. Ideas that would turn the game into a mouse-driven RTS are marked as such.

---

## 1. Other ways to build

Today: walk to a free spot, pick the building in a list of six (Up/Down, or hold to turn the wheel), press build.
The clumsy part is the *picking*: six items, one direction to scroll, and you have to look away from the action.

### 1.1 Faster picking with the keys we have

1. **Direct keys.** 1–6 (or the number row on a gamepad's d-pad + face buttons) build that building at once. The
   fastest possible for keyboard players; the wheel stays as the "what's this" view.
2. **Two-step chords.** Hold build, press a direction: ↑ generator, → eye, ↓ dog, ← tower; hold build longer to
   reach the second ring (bird, abomination). Like a radial menu on a gamepad; four buildings are one gesture away.
3. **Direction = wheel slice.** While build is held, the left stick (or arrows) *points* at a slice of the wheel;
   release builds what's pointed at. No turning, no waiting: the wheel becomes a pie menu.
4. **Smart default.** The build key builds what the game thinks you need (no power → generator, enemy ships near →
   tower, nothing to do → your "favourite" factory); a long press opens the wheel. Risky (feels random) but great
   for beginners.
5. **Recent first.** The wheel is ordered by what you built last, so the two or three buildings you actually use
   are one step away.
6. **Context filter.** Only show what you can afford and what makes sense on this planet; greyed-out buildings
   drop to the back of the wheel.
7. **Hotbar.** Four slots you fill yourself in the lobby ("my build"); everything else goes through the wheel.
8. **Copy what's under you.** Standing on a planet, a "same again" key builds the type you built last on this
   planet (or the type its neighbours are). Fills a planet with generators in four taps.

### 1.2 Different shapes of building

9. **Planet blueprints.** Pick a layout for the whole planet once ("eco", "fortress", "fighter base"); then
   pressing build anywhere on it builds the next missing piece of the plan, as long as you can pay. You plan, the
   pilot executes.
10. **Queue.** Press build on several spots while walking; the buildings go up one after another as energy comes
    in (show them as ghosts with a number). Lets you set up a planet and jump away.
11. **Construction time.** Buildings take a few seconds to rise and can be shot while they do — then building
    needs the pilot to stay (or a builder ship), and timing matters.
12. **Builder ships.** A cheap "beaver" ship flies to a planet you point at and builds there — the only way to build
    without walking. Expansion becomes a fleet decision; the pilot is freed for fighting.
13. **Throw buildings.** The pilot *throws* a building seed in an arc while jumping; where it lands, it grows. Fits
    the physics (gravity already exists), very "Battlezoo", and makes expansion a skill shot.
14. **Seeds that grow by themselves.** Planting is cheap; a seed grows into the building over 20 s if left
    alone. Enemies can step on seeds. Cheap to start, slow to finish, vulnerable in between.
15. **Two pilots' hands (team mode).** In a shared-economy team, one player can build on another's planet — so one
    leader runs the economy while the other fights.

### 1.3 Upgrades instead of six separate buildings

16. **Upgrade in place.** Standing next to a building, the build key upgrades it instead of building a new one
    (shown on the wheel as "↑"). Fewer spots needed; planets get *better*, not just fuller.
17. **A tree.** Every factory has two upgrades, and you choose one:

    ```
    Eye factory ──┬─ Dog den      (anti-everything gunships)
                  └─ Bird roost   (bombers)
    Dog den ──────┬─ Wolf den     (pack bonus, tougher)
                  └─ Kennel       (2 dogs per cycle, weaker)
    Bird roost ───┬─ Abomination  (carrier, the current octopus)
                  └─ Pelican pen  (transport / drop ships)
    Tower ────────┬─ Flak elephant (splash, anti-swarm — today's tower)
                  └─ Owl perch    (long-range sniper, anti-big)
    Generator ────┬─ Power plant  (+5, but needs a resource spot — see §5)
                  └─ Battery      (stores energy, raises your max)
    ```

    The menu shrinks to **three** things you can build from scratch (generator, eye factory, tower); everything
    else comes from upgrading. Choosing a branch is a commitment the enemy can read on the planet — that's a
    nice kind of scouting.
18. **Upgrades cost time, not just energy.** An upgrading building stops producing for 10 s. Big decisions get a
    real cost.
19. **Downgrade / sell.** Hold build on your own building to sell it back for half — fixes misclicks and allows
    late-game pivots.
20. **Merging.** Two neighbouring eye factories can merge into a dog den (and so on) — the planet's layout
    matters, and upgrading is "free" if you planned your spots.

### 1.4 Other control schemes (if two players on one keyboard is no longer a must)

21. **Mouse aim for the jetpack and jumps, keyboard to walk.** Click where you want to go; the pilot jumps
    towards it. Huge for precision; keeps the pilot as the hero.
22. **Mouse-driven build wheel.** Right-click on a spot opens the wheel *there*; click a slice. The pilot still has
    to be on that planet (range ~400 px), so walking still matters.
23. **Twin-stick.** Left stick moves the pilot, right stick picks wheel slices / aims ship guns when on a ship.
    Feels like a modern action game on a gamepad.
24. **Touch (iPad / phone).** Tap a spot to walk there and build; swipe up to jump (length = power), hold to
    jetpack, tap a ship to call it. Opens the game to phones — the "Deploy!" rebuild already has phone controls to
    learn from.
25. **Command layer (RTS-light).** A key toggles "command view": the camera zooms out, time slows to 50 %, you
    click planets to send your ships there or set rally points. Ships get orders without the pilot flying them.
    *(Turns it partly into an RTS — try only if fights feel too uncontrollable.)*
26. **Voice / emote wheel for teams.** "Attack here", "Need power", "Help" pings on the minimap — essential for team
    battles once people play them for real.

**My picks to try first:** pie menu (3), direct keys (1), upgrade tree (17) with only three base buildings, and
throwing seeds (13) as an experiment — it's the one that would make the game feel unlike anything else.

---

## 2. A tutorial

The game has a lot of verbs (walk, jump, jetpack, build, choose, call a ship, board, fly, leave). Teach them one
at a time, each in its own tiny space, and never with a wall of text.

### 2.1 Shape: "Training planets"

A fixed, small map of 6–7 planets in a row, each one a lesson. The next planet's path only opens when you've done
the current one. Each lesson is 30–60 s. Text is one line at the top plus the key guide (which already exists and
already shows what each key does right now).

1. **Walk and jump.** One small planet. "Walk around the planet" → "Jump" → "Jump to the next planet" (it's close;
   the arc is drawn as a dotted line the first time).
2. **Jetpack.** The next planet is too far to jump: "Jump, then press jump again in the air and hold it." The
   yellow arrow shows the direction; energy drains visibly.
3. **Build power.** "Stand on a free spot (the grey ghost) and press build." A generator goes up; the +3 floats out;
   the energy number goes up.
4. **Build a factory.** "Hold build: the wheel turns. Let go on the eye factory." The production bar fills; an eye
   comes out. Lesson point: factories cost power — the gauge in the wheel turns red when you build two without
   enough generators, and the "STOPPED" banner appears *on purpose* once.
5. **Own a planet.** A neutral planet with one neutral tower: "Destroy the tower with your eyes (wait near it), then
   build there." Introduces contested planets and the planet bar at the top.
6. **Call a ship and fly it.** "Jump and hold Up" — your dog comes, the dashed line shows it; you board it; "shoot
   the target drone"; "press jump to get out".
7. **Counters.** Three short waves: birds (build a tower? no — eyes!), an eye swarm (tower), dogs (dogs + tower).
   Each wave explains one line: "Eyes hunt birds", "Towers shred swarms", …
8. **The win.** A tiny 2-player map against an "easy, slow" AI that never attacks first: "Hold 6 of 9 planets for
   10 seconds."

### 2.2 Details that make it work

- **The game teaches by the HUD it already has**: the key guide, the build wheel's gauge, the banners. The tutorial
  just points at them (a pulsing outline) the first time.
- **No failure state.** Mistakes are just shown ("Production stopped — build a generator") and fixed.
- **Skippable per lesson** and replayable from the title screen. A "practice" button puts you on lesson 7 or 8.
- **Ghost hands.** For gamepad: show the button icon above the pilot for the first two uses of every verb.
- **Hints in real games.** After the tutorial, the first few real matches show one-time hints when something new
  happens ("Your planet is contested — destroy the enemy building or out-build it").
- **AI coach (later).** The AI already knows what it would build; it could suggest it: "Hint: you have 8 dogs and no
  eyes — enemy birds will hurt."

Building it: the tutorial is a `World` with a hand-made map (`mapStyle: 'tutorial'`), scripted spawns and a list
of "steps" checked each frame (`done(world) → bool`). Everything else is the normal game.

---

## 3. Other play modes

1. **Survival / waves (co-op).** 1–4 players on a small map; waves of neutral ships come from the edge every 60 s,
   bigger and mixed each time (eye swarms, then birds, then abominations). Lose when all your planets fall; score =
   waves survived. Every 5 waves a "boss" (a giant octopus that drags planets). Great for learning counters.
2. **Tower defence-ish: "Hold the Core".** The giant planet in the middle is yours; enemy waves try to reach it along
   nebula "lanes". You build on the planets around it.
3. **Siege.** Asymmetric: one player starts with a fortress (lots of towers, no factories at first), the others
   attack with more money. Swap sides and compare times.
4. **King of the Hill.** Only the giant planet(s) in the middle count. Holding it fills your clock; first to 3
   minutes wins. Everything else is economy. Forces everyone into the middle.
5. **Capture the Flag (Bunny Egg).** Each team has an egg on its home planet; carry the enemy egg home (the pilot
   carries it; can't use the jetpack while carrying). Ships can't carry it, so pilots matter.
6. **Race / courier.** Neutral "parcels" appear on random planets; carrying them to your home gives energy. A
   jump-and-jetpack skill mode.
7. **Assassination.** Each player has a "queen" building; destroy all enemy queens to win. Queens can be moved
   (rebuilt elsewhere) once.
8. **Sudden death / no generators.** Fixed income, no power buildings — pure army fights.
9. **Mirror match / puzzle challenges.** Fixed maps with a goal: "Win in under 3 minutes", "Take this planet with
   only birds". Good for daily challenges.
10. **Galaxy collapse.** Planets fall into the centre over time (the galaxy motion already exists — turn the pull
    up), the last planets crash into a black hole in the middle. The map shrinks; fights get forced.
11. **Draft mode.** Before the match each player picks 4 of 8 building types (including new ones from the ideas
    list); no one has everything. Huge replay value once there are more units.
12. **Campaign (much later).** Short missions on hand-made maps with a story, using the tutorial machinery.

---

## 4. Making big games (5–8 players) more interesting

Problem with many players in a free-for-all: people turtle, the map is big, and the game drifts. Things that pull
everyone to one place or one moment:

1. **King of the Hill planets.** The 1–2 giants in the middle already exist. Make holding a giant *worth* more than
   one planet (counts as 3), or give it a special power (see 3).
2. **Control nodes.** 3–5 small "beacon" planets spread over the map; each one held gives +1 point/second. First to
   X points wins. Players spread out to hold them; fights happen at the nodes.
3. **Relics on planets.** Some planets hold a relic that gives a bonus to whoever owns it: "+50 % production",
   "towers fire faster", "see the whole minimap", "ships don't age". Relic planets become the obvious targets.
4. **Events that drive the game.** Every 2–3 minutes something happens, announced 30 s ahead on the minimap:
   - a **comet** crashes into a random planet and wipes it;
   - a **treasure** ship drifts across the map — whoever kills it gets 300 energy;
   - a **solar storm** shuts down all towers for 20 s (time to attack);
   - a **wormhole** opens between two planets for a minute;
   - a **neutral monster** (a giant kraken) spawns in the middle and attacks the strongest player.
5. **The shrinking galaxy.** As in §3.10: the map gets smaller over time, so the late game is crowded.
6. **Bounty on the leader.** Whoever has the most planets shows a crown; destroying their buildings gives energy.
   Natural "everybody on the leader", like the AI already does.
7. **Points instead of planets.** Score over time (planets held per minute) + kills; first to N points. Matches have
   a guaranteed end and a comeback path.
8. **Elimination with respawn islands.** A player who loses everything respawns on a tiny neutral planet with a
   bit of energy (once), so they don't just leave.
9. **Alliances by diplomacy.** In a big free-for-all, two players can agree a truce (both press a button); they stop
   hurting each other until one breaks it (with a 10 s warning). Drama!
10. **Team battles** (implemented, §7) — the simplest fix for big games: 4v4 instead of 8 free-for-all.

---

## 5. Power plants as harvesters

Today a generator can go on any free spot and every one gives +3. Idea: power comes from the *planets*.

### 5.1 The basic version

- Some planets have **energy deposits**: glowing spots on the surface (0–4 per planet; giants more). A
  **harvester** (the new power plant) can only be built on a deposit.
- Each deposit has a **richness** (+2 to +6 per second, shown by its glow) and a **size** (e.g. 400–1500 energy).
  A harvester mines it at its rate until it's empty; then the spot is dead (a crater) — or slowly refills.
- Normal building spots stay for everything else.

### 5.2 What it changes

- **Expansion has a reason**: you need *those* planets, not just any. Rich planets in the middle become contested.
- **Map reading**: players look for deposits; a planet's value is visible.
- **Timing**: depletion pushes players forward — a home turtle runs out.
- **Raids get a target**: killing a harvester hurts more than killing a factory.
- **Counter to generator spam**: no more 20 generators on the home planet.

### 5.3 Variants

1. **Depleting + regrowing**: an empty deposit regrows after 2 minutes without a harvester on it.
2. **Moving deposits**: deposits are on the nebula strips (they float with the galaxy); harvesters must be *ships*
   (a "whale" that grazes nebulae) — economy in space, raidable.
3. **Two kinds of resource**: "power" (generators, keep factories running) and "crystal" (pays for buildings) — the
   current upkeep / cost split becomes two resources. More depth, more to learn.
4. **Keep one free generator**: every planet you own gives a small +1 by itself; harvesters are the big income.
5. **Pilot mining**: the pilot can mine a deposit by standing on it (slow) — early-game income without building.

Recommendation: start with 5.1 + variant 4 (each owned planet gives +1, deposits give the big income, deposits
deplete and regrow). It keeps today's numbers roughly balanced and only changes where generators go.

---

## 6. Six ideas developed further

### 6.1 Brainwash — "the Hypno-Toad / Mesmer Snail"

- **What:** a slow ship (or a tower variant) that charges a pulse for 4 s (shrinking ring, like the bird's), then
  converts **every enemy ship in a radius** (~250 px) to its side for 15 s (or permanently, if it's rare).
- **Why area:** one converted ship would be shot by its friends at once; a whole group flipping turns a fight.
- **Limits:** max 6 ships per pulse (the closest), only ships under 50 % HP (or full HP — design choice), not
  piloted ships, never abominations. After a pulse, the toad must recharge for 20 s.
- **Counters:** it's slow and fragile — eyes / snipers kill it during the charge; spread-out fleets lose less.
- **Visual:** spiral rings; converted ships get a pulsing swirl in the converter's colour, and the swirl fades
  when the effect ends.
- **Sim:** a `converted` timer on Ship; `ship.team` changes and changes back; production / ownership use the
  original owner (`ship.owner`). Works with teams (`allied`).

### 6.2 Invisible ships — "the Chameleon" (like the Wraith)

- **What:** a dog-like gunship that turns invisible (cloak) when it's not firing. Cloaking costs energy per second
  from its owner's pool (or the ship's own battery that recharges when visible).
- **Seeing it:** a shimmer when it moves near you (very faint), and it becomes visible for 2 s after every shot.
  **Detectors** reveal it: a lighthouse / firefly ship / the owl tower (if owls see invisible), and nebulae don't
  hide it from detectors.
- **Why fun:** raids on undefended planets, picking off called ships; forces everyone to build a few detectors —
  a new, cheap kind of building decision.
- **Sim:** `ship.cloaked`; `findEnemy` / `canSee` skip cloaked targets unless a detector of that side covers them.
  Snapshots don't send cloaked enemy ships except as a "shimmer" flag when they move.

### 6.3 Spider webs

1. **Web shot:** a spider ship shoots a glob that sticks to the target: −60 % speed and turning for 4 s. Great support
   for dogs (the target can't escape) and against fast eyes.
2. **Web tower:** a tower that doesn't hurt — it webs every enemy ship in range every 3 s.
3. **Web bridge (two buildings):** two web anchors on two different planets (within ~1500 px) spin a web line
   between them. Enemy ships that cross the line get stuck for 2 s (and the line loses strength). It's a *wall*
   you build — shapes how enemies come at you. It turns with the galaxy (the planets move), so it sweeps across
   space; a line can break if the planets drift too far apart.
4. **Pilot webs:** an enemy pilot who touches a web is stuck for 1 s — a way to block jetpack raids.
- **Sim:** a "slow" status on ships (`slowTimer`, `slowFactor`); web lines as segments checked against ship paths
  (the same segment math as `canSee`).

### 6.4 Suicide ships — "Lemmings" / "Puffers"

- **What:** cheap, fast rolling/flying ships made in groups of 4 per cycle. They fly straight at the nearest enemy
  group and explode (big blast, hits everything in ~120 px, ships *and* buildings). The banelings of the zoo.
- **Counter:** splash (towers), long range (owls), or webs. They're devastating against dog packs and clustered
  buildings.
- **Interesting twist:** the pilot can **ride** one and steer it — one big explosion where you want it, then you're
  thrown out (and maybe stunned).
- **Sim:** no gun; on contact (or within `fuse` distance of an enemy) → `world.addBlast` and die.

### 6.5 Pheromone — a neutral, temporary attractor

- **What:** not a building that gets attacked — a **cloud** you place (the pilot throws a pheromone bomb, or it's a
  one-shot "building" that fades after 30 s). Every ship within ~1200 px that isn't busy — yours *and* the
  enemy's — drifts towards it and patrols there.
- **Uses:**
  - **Rally point:** gather your army somewhere, then attack.
  - **Lure:** throw it between enemy eyes and your bombers' target — the eyes get pulled away.
  - **Trap:** throw it into tower range or a web; whatever comes is shot.
- **Neutral is the key:** it attracts both sides, so it creates a *fight* at a place and a time you chose. Great for
  big games (§4) as a map event too: "a pheromone bloom appears in the middle".
- **Sim:** a list of `lures` {x, y, r, life}; ships in 'ready'/'patrolling' pick the nearest lure as their patrol
  centre instead of their factory.

### 6.6 Minelayer — "the Snail" / "the Hen"

- **What:** a slow ship that drops a mine every 3 s along its path (max 12 mines per layer; old ones vanish).
  Mines are invisible to enemies beyond 200 px and explode on enemy ships (medium blast).
- **Fields that move:** mines in space slowly drift with the galaxy's rotation, so a minefield sweeps through the
  map over minutes — dangerous for everyone who doesn't watch. Mines dropped in a nebula stay hidden even closer.
- **Variants:** web mines (slow instead of damage), pheromone mines (call your ships when triggered, an alarm).
- **Counter:** a sweeper (a firefly reveals mines), or just eat them with cheap eyes.
- **Pilot rule:** enemy pilots set off mines too (knockback, no damage) — jetpacking into a field is a gamble.

---

## 7. Team battles (implemented)

### 7.1 What's in the game now

Lobby (online, host): **Free for all / Teams / Teams · shared energy**. Every player and AI has a side picker
T1/T2 (T3/T4 appear with 6+ players); switching to a team mode splits everyone 1-2-1-2; the host can move anyone,
players can move themselves; new players and new AIs join the smaller side. Players are numbered side by side
when the match starts, so allies get neighbouring territories on the round map.

In the match:
- **Allies never fight.** Towers, ships, blasts, lasers and target finding all use one rule: `world.allied(a, b)`.
- **Shared planets.** Allies can build on the same planet; it is not contested. It's held by the ally with the
  most buildings there (a hand-over between allies is silent, no "PLANET LOST").
- **Borrowing ships.** You can board an ally's ship (it stays theirs — no capture).
- **Seeing.** Allied ships in nebulae show on your minimap.
- **Winning together.** The planet share and the time limit count each side's planets together; the scoreboard
  groups players under "TEAM 1 / TEAM 2" with the side total; the planet bar puts allies next to each other; the
  results screen says "BLUE + YELLOW WIN!". The share uses the number of *sides* (a 2v2 needs the 2-player share).
- **AIs** pick enemies only from the other sides, never target allies (checked in 2v2 / 3v3 test matches: zero
  ally-targeting), don't try to fill an ally's planet, and gang up on the leading *side*.

**Shared energy** ("one army, several leaders"):
- One energy pool per side. Starting energy and maximum add up (2 players → 200 / 200), everyone's income goes in,
  anyone spends from it. The max grows as for one player, times the number of allies (up to 400 each).
- One production state for the whole side: an ally's generators power your factories.
- Generator prices count the whole side's generators.

### 7.2 Things to watch / next steps

- **Team chat / pings** (§1.4 26) — the most useful next thing for real team games.
- **Shared economy etiquette:** one leader can spend everything. Ideas: a per-player "allowance" (each may spend at
  most 60 % of the pool), or a visible "who spent what" ticker.
- **Couch teams:** 2v2 on one screen (2 humans + 2 AIs, or 2 humans against 2 AIs) would need the couch screen to
  support more pilots — a nice later step.
- **Team-size balance:** a 1v2 is allowed (the host can set any sides); consider a handicap (more starting energy
  for the smaller side).
- **Big team modes from §4:** control nodes and King of the Hill fit team battles very well.
