# 09 — AI play styles, player aura, balancing (2 Dec 2026)

## What was asked
- AI players get a **play style**. Each AI either plays one style fully or blends two (anywhere from 20/80 to 80/20).
- AIs **never stand still**. With nothing to do they run back and forth on their planet, with a min/max run
  distance. If they would wait a long time for energy, they go to another planet meanwhile.
- The style is shown **only in spectator view**: a small line under each AI's name on the scoreboard.
- **Player aura** (`auraRadius` 400): your own ships near you **don't age**, and they **fire 10 % faster**
  (`auraFireRateBonus`). When a ship leaves the aura, `auraResetLifeOnExit` decides what happens to its life:
  - true (default): it gets its full lifespan back;
  - false: it ages on from where it was.
- How the aura looks:
  - the aura is a faint wash in the player's colour, with a slowly turning dotted edge;
  - boosted ships get a soft pulsing glow under them;
  - nothing is added to the HUD yet.

## Design
- **Difficulty vs style.** Difficulty (easy/medium/hard) is how *well* an AI plays: reaction time, hesitation,
  mistakes. The style is *what* it wants. Any style can be played at any difficulty.
- **Styles are numbers.** Each style is a set of numbers (`AI_STYLES` in `src/sim/data.js`; editable on the
  Parameters page under "AI styles"). A blend averages them by weight.
- **Scripted moves happen by chance.** They are triggered with the blend's share as the probability. For example,
  a blend with 30 % Leader leads a raid 30 % of the times it could. The scripted moves are:
  - leading a raid,
  - saving up for abominations,
  - stealing weakly held planets late in the match.
- **Who it picks on.** Each AI is set at random to target the closest enemy, the weakest one, or the one who is winning.
- **Style mix.** `aiPureStyleChance` (0.4) is the chance of a single pure style; otherwise the AI blends two
  styles, with the second one's share chosen between `aiBlendMin` and 1 − `aiBlendMin`.

| Style | Plays like |
|---|---|
| Economy | Generators first (surplus 40/s). Stays near home and fills every planet. Defends attacked planets with eyes and towers. Army only from 5 planets on: dogs, then birds, then abominations. |
| Aggressive | Pushes towards its target while its economy is healthy; when the economy is weak it falls back and builds generators somewhere safe. Puts 2 generators on each new planet and gets the first dog factory out early. Builds its dog and bird factories within reach of the enemy (ships only attack what comes into their radar). Protects those forward factories with a couple of eye factories, but builds no other eyes. Leads a dog pack in a ship half the times it could. |
| Technology | Up to 5 well-defended planets (lots of eyes and towers), then frontier planets with eyes and a few birds. Saves up for abominations. |
| Leader | Small defended base. Once 8 dogs/birds are around, it jumps off, calls a ship (holding Up), flies it at the head of the army to the target's weakest planet, ejects over it, fortifies it with eye factories, then goes home. |
| Land-grabber | 2 generators per planet, then moves on. Plays for the win conditions; late in the match (or when no free planets are left) it takes weakly held enemy planets. |
| Saboteur | Bird bombers early (they only hit buildings), so it goes after enemy economies. Defends moderately. |

## How to run the balancing
`node tests/ai_balance.mjs duels [games per pair] [minutes] [level]` plays every pure style against every other,
swapping sides between games. `… ffa [games] [players] [minutes]` plays free-for-alls. Add `part i/n` to split the
runs over several processes. All matches use the default circular map and the default win conditions (65 % or the
time limit). One 1-vs-1 match of 8 minutes takes about 1 second of computer time.

## Results (hard AIs, 12 games per pair, 8-minute limit)
Each cell is the percentage of games the row style won against the column style.

|  | Econ | Aggr | Tech | Lead | Land | Sabo | total |
|---|---|---|---|---|---|---|---|
| Economy | – | 92 | 58 | 67 | 67 | 33 | **63 %** |
| Aggressive | 8 | – | 50 | 33 | 33 | 25 | **30 %** |
| Technology | 42 | 50 | – | 42 | 67 | 50 | **50 %** |
| Leader | 33 | 67 | 58 | – | 17 | 50 | **45 %** |
| Land-grabber | 33 | 67 | 33 | 83 | – | 33 | **50 %** |
| Saboteur | 67 | 75 | 50 | 50 | 67 | – | **62 %** |

- **How the games ended:** 155 of 180 by holding 65 %, 25 by the time limit.
- **Never standing still:** AIs stood still on a planet only 1–3 % of the time.
- **Leader raids:** 217 started, 133 picked up by a ship, 61 ejected over the target.
- **6-player free-for-all** (12 games, 10 min, all six styles):

  | Style | Wins |
  |---|---|
  | Economy | 4 |
  | Saboteur | 4 |
  | Technology | 2 |
  | Leader | 2 |
  | Aggressive | 0 |
  | Land-grabber | 0 |

  The winner usually ends up with almost every planet.

## Findings for the game itself (not changed — Gil to decide)
1. **Generators snowball.**
   - A generator pays for itself in about 7 s. An AI that builds only generators for the first 30 s gets to 100+
     energy/s and outgrows anything that spends early.
   - This is why every style needs a generator-first opening, and why Economy is strong.
2. **Eyes beat dogs on cost.**
   - An eye factory costs 10 + 1/s and makes an eye every 3 s.
   - A dog factory costs 40 + 4/s and makes a dog every 8.3 s.
   - Their damage per second is about the same, and eyes are the only cheap anti-air.
   - So a style that may not build eyes (Aggressive) is the weakest. Its push only works against styles that defend lightly.
3. **Birds are the counter to economy.** Birds only hit buildings, so Saboteur beats Economy.
4. **Matches snowball.** One player usually ends with almost every planet.
5. **Levers if you want more variety:**
   - Each generator costs more than the last.
   - Eyes cost more, or live shorter.
   - Dogs get a bonus against buildings.

## Generator cost 20 → 30 (pays for itself in 10 s instead of 6.7 s) — 2 Dec 2026
Same AI settings (tuned for cost 20), 12 games per pair, hard, 8-minute limit:

|  | Econ | Aggr | Tech | Lead | Land | Sabo | total (cost 20) |
|---|---|---|---|---|---|---|---|
| Economy | – | 100 | 92 | 83 | 58 | 83 | **83 %** (63) |
| Aggressive | 0 | – | 33 | 50 | 25 | 25 | **27 %** (30) |
| Technology | 8 | 67 | – | 50 | 25 | 33 | **37 %** (50) |
| Leader | 17 | 50 | 50 | – | 17 | 58 | **38 %** (45) |
| Land-grabber | 42 | 75 | 75 | 83 | – | 42 | **63 %** (50) |
| Saboteur | 17 | 75 | 67 | 42 | 58 | – | **52 %** (62) |

6-player FFA (12 games): Economy 7, Leader 2, Saboteur 2, Aggressive 1, Technology 0, Land-grabber 0.
Average 1-vs-1 match length about 3.8 min; 148 of 180 won by the planet share, 32 by the time limit.

Average energy income (same style on both sides):

| Generator cost | Style | 30 s | 60 s | 120 s | reaches 50/s after |
|---|---|---|---|---|---|
| 20 | Economy | 172 | 198 | 208 | 10 s |
| 20 | Aggressive | 67 | 104 | 108 | 22 s |
| 20 | Saboteur | 72 | 91 | 100 | 17 s |
| 30 | Economy | 119 | 201 | 234 | 18 s |
| 30 | Aggressive | 44 | 93 | 92 | 33 s |
| 30 | Saboteur | 58 | 83 | 81 | 26 s |

**What it means:**
- **The opening is slower** for everyone: about 8–11 s later to reach 50 energy/s.
- **The difference between styles got bigger, not smaller.**
  - Economy ends just as rich as before, because it only spends on generators.
  - Styles that spend on an army end poorer. Each generator now costs more, so after paying factory upkeep
    their economy is slower to grow back.
- **Saboteur lost its edge over Economy** (from 67 % to 17 %): Economy has more time to build defences before the
  birds arrive.
- **Levers to try next:**
  - Retune the style settings for the new cost (they were tuned at 20).
  - Make generators cost more the more you already own.
  - Cap or slow income in another way.

## Rising generator cost + 25 % fewer building spots — 2 Dec 2026 (current defaults)
- **Generators:** cost 20, plus 1 for every generator you already own (`costStep` in the Buildings table; a generator
  that is destroyed makes the next one cheaper again). Generator 41 costs 60 and pays for itself in 20 s.
- **Building spots:** 78 per player instead of 104. The common area has 15 + 6 per player.
- **Same AI settings** as before (tuned for the old rules).

| | Econ | Aggr | Tech | Lead | Land | Sabo | total | (flat 20) | (flat 30) |
|---|---|---|---|---|---|---|---|---|---|
| Economy | – | 83 | 75 | 67 | 75 | 58 | **72 %** | 63 | 83 |
| Aggressive | 17 | – | 33 | 25 | 42 | 17 | **27 %** | 30 | 27 |
| Technology | 25 | 67 | – | 83 | 17 | 67 | **52 %** | 50 | 37 |
| Leader | 33 | 75 | 17 | – | 25 | 58 | **42 %** | 45 | 38 |
| Land-grabber | 25 | 58 | 83 | 75 | – | 50 | **58 %** | 50 | 63 |
| Saboteur | 42 | 83 | 33 | 42 | 50 | – | **50 %** | 62 | 52 |

**How games end:**
- 1-vs-1: 138 of 180 won by the planet share, 42 by the time limit. Average length 4.2 min (was 3.8 at flat 30).
- 6-player FFA (12 games, 10 min): every game went to the time limit.

| Style | FFA wins |
|---|---|
| Saboteur | 4 |
| Technology | 3 |
| Economy | 2 |
| Leader | 2 |
| Aggressive | 1 |
| Land-grabber | 0 |

At flat 20 it was Economy 4, Saboteur 4; at flat 30, Economy 7.

Average energy income (same style on both sides, no early win):

| Rules | Style | 30 s | 60 s | 120 s | 240 s | reaches 50/s |
|---|---|---|---|---|---|---|
| before (20 flat, 104 spots) | Economy | 166 | 184 | 161 | 233 | 11 s |
| | Aggressive | 66 | 104 | 126 | 193 | 23 s |
| | Saboteur | 69 | 86 | 102 | 177 | 18 s |
| now (20 + 1 each, 78 spots) | Economy | 98 | 143 | 117 | 137 | 17 s |
| | Aggressive | 47 | 79 | 95 | 111 | 34 s |
| | Saboteur | 53 | 69 | 66 | 107 | 28 s |

**What changed:**
- **Income has a ceiling now.** At 4 minutes it is about 40 % lower for every style (Economy 233 → 137).
  Spending on the army matters more than out-building the opponent.
- **Free-for-alls are much more open.** Five different styles won, and nobody reached 65 % in 10 minutes.
- **Economy is still the best 1-vs-1 style (72 %), but less dominant than at flat 30.** Saboteur is back to
  42 % against it.
- **Aggressive is still the weakest (27 %).** Eyes still beat dogs on cost, so this is a unit-balance question,
  not an economy one.
- **The AI settings were tuned for the old rules.** A retune at these rules is the obvious next step.

## Retuned for the new rules — 2 Dec 2026 (current defaults)
Tuned in rounds of 8–12 games per pair. What changed in `AI_STYLES`:
- **New `forwardArmy` setting.** The chance to first move towards the enemy before building a dog, bird or abomination factory, so
  those ships can reach the enemy. Before this, early dogs patrolled at home and never hurt anyone.
  It is set to Aggressive 0.5, Saboteur 0.7, Technology 0.3 and 0 for the others.
- **Aggressive:**
  - Its forward factories get 2 eye factories to protect them (`frontierEyes`).
  - Readier to defend.
  - Leads a dog pack in a ship (`raid` 0.5).
  - Birds come sooner.
  - Slightly stronger economy (surplus 30).
- **Economy:**
  - Fewer extra generators once it reaches its target (0.25).
  - Army only from 6 planets on.
  - Abominations from +70/s surplus.
  - Defends an attacked planet 80 % of the time instead of always.
- **Technology:**
  - Up to 5 planets (fewer spots per planet now).
  - Slightly fewer eyes.
  - Smaller defence target.
- **Leader:**
  - Up to 6 planets.
  - Raids from 7 dogs/birds.
  - A bit more economy first.

| | Econ | Aggr | Tech | Lead | Land | Sabo | total | (before retune) |
|---|---|---|---|---|---|---|---|---|
| Economy | – | 58 | 58 | 58 | 42 | 25 | **48 %** | 72 |
| Aggressive | 42 | – | 25 | 58 | 58 | 42 | **45 %** | 27 |
| Technology | 42 | 75 | – | 67 | 58 | 58 | **60 %** | 52 |
| Leader | 42 | 42 | 33 | – | 58 | 50 | **45 %** | 42 |
| Land-grabber | 58 | 42 | 42 | 42 | – | 58 | **48 %** | 58 |
| Saboteur | 75 | 58 | 42 | 50 | 42 | – | **53 %** | 50 |

12 games per pair, hard, 8-minute limit.

**How games end:**
- 1-vs-1: 132 won by the planet share, 48 by the time limit. Average length 4.6 min.
- 6-player FFA (12 games, 10 min): 11 went to the time limit.

| Style | FFA wins |
|---|---|
| Economy | 5 |
| Aggressive | 2 |
| Leader | 2 |
| Technology | 1 |
| Land-grabber | 1 |
| Saboteur | 1 |

**What it means:**
- **1-vs-1 is now balanced.** Every style wins 45–60 %, against 27–72 % before the retune.
- **Counters still exist:**
  - Saboteur beats Economy 75 %.
  - Technology beats Aggressive 75 %.
- **Free-for-all:** every style won at least once. Economy wins most often, because in a crowd the others fight each other
  while it grows — the natural strength of a greedy style.
- **Leader raids:** 165 started, 119 picked up by a ship, 53 ejected over the target.
- **Never standing still:** AIs stood still on a planet only 1–2 % of the time.

## Tuning sets, composites and flexibility — 2 Dec 2026
**Tuning sets.** The AI style numbers now come in sets, and the set is chosen with the `aiTuningSet` parameter
(Parameters page → AI players):

| Value | Meaning |
|---|---|
| auto (default) | set 1 with 2 players, set 2 with 3 or more |
| 1 | always set 1 |
| 2 | always set 2 |

- **Set 1 — tuned for 1-vs-1:** the retuned numbers above, kept unchanged as the backup.
- **Set 2 — tuned for free-for-all:** set 1, except that every style except Economy builds more economy before its army.
  The exact changes are in `AI_STYLES_FFA` in data.js.
- **Each set has its own editable table** on the Parameters page ("AI styles — Set 1 …", "… Set 2 …").
  Overrides are saved per set (`aiSet1` / `aiSet2`).

**Run commands.** `tests/ai_balance.mjs` (duels / ffa / blends / flex, with `--set`, `--ov`, `--flex`, `--part`), and
`tests/ai_report.mjs` merges and prints the results.

### Free-for-all with set 2 (48 games, 6 players, 10 min, flexibility off)
| | Economy | Aggr | Tech | Leader | Land | Sabo |
|---|---|---|---|---|---|---|
| set 1 | **19** | 5 | 5 | 6 | 3 | 10 |
| set 2 | **13** | 9 | 4 | 5 | 3 | 14 |

Economy's share of wins dropped from 40 % to 27 %. Saboteur (birds against generators) and Aggressive gained the most.

### Are composite AIs any good? (`blends`, 120 duels + 20 FFA)
- **A blend of two styles beats each of its own parts 65 % of the time.** Every style improves when blended (50–73 %).
  Aggressive improves least.
- **In free-for-alls with 3 blends and 3 pure styles, a blend won 12 of 20.**
- **Mixing covers weaknesses: a pure style is the easiest to counter.** If you want stronger AIs, lower
  `aiPureStyleChance` (0.4 now).

### Flexibility: AIs change approach mid-game
**Parameters:**
- `aiFlexibility` (default 1): how far an AI may lean away from its own style. At 1 up to half of its blend can
  shift; it always keeps at least half of its own style.
- `aiAdaptSeconds` 10: how often it re-assesses the situation.
- `aiAdaptRate` 0.8 per minute: how fast the blend shifts.
- `aiAdaptCommitSeconds` 30: the shortest time it keeps a response.
- Easy AIs never adapt; medium ones adapt 60 % as far and half as often.

**What it reacts to, first match wins:**
1. Someone has 80 % of the winning planet count → everyone leans **Aggressive** and targets that player ("stop the leader").
2. It lost 2+ planets in 40 s, or half its planets are under attack → **Technology** ("under attack").
3. 8+ enemy dogs, birds or abominations are near its planets → **Technology** ("enemy fleet nearby").
4. Behind on planets in the last 35 % of the time limit → **Land-grabber** ("behind on time").
5. An enemy has 1.3× its generators and hardly any defence → **Saboteur**, targeting that enemy ("rich, open enemy").
6. 1.5× the planets of the next player → **Economy** ("ahead").

The spectator scoreboard shows the current lean, e.g. "Economy · picks on the closest → leaning Technology 30 % (under attack)".

**Results** (the same style flexible or fixed, against fixed opponents on the same maps):

| | Flexible | Fixed |
|---|---|---|
| 1-vs-1, all styles (240 games) | 50 % | 43 % |
| FFA, 3 flexible + 3 fixed seats (24 games) | 16 wins | 8 wins |

- **Flexibility never made a style worse.** Leader gained most in duels (40 → 60 %).
- **The first version adapted too slowly** (every 20 s, 0.3 per minute) and made no difference. The faster settings
  above are the ones that help.

### Everything on (current defaults: auto sets, flexibility 1)
**1-vs-1** (8 games per pair, set 1):

| Style | Win rate |
|---|---|
| Saboteur | 55 % |
| Leader | 53 % |
| Land-grabber | 53 % |
| Technology | 50 % |
| Economy | 45 % |
| Aggressive | 45 % |

Average match length 3.7 min; 102 of 120 won by the planet share.

**Free-for-all** (36 games, set 2):

| Style | Wins |
|---|---|
| Saboteur | 11 |
| Aggressive | 8 |
| Economy | 6 |
| Leader | 4 |
| Land-grabber | 4 |
| Technology | 3 |

10 games were won by the planet share, 26 by the time limit.

### Filled middle (2 Dec 2026)
Circular maps now fill the middle with neutral planets. A first run of 24 free-for-alls (set 2, flexibility on) gave:

| Style | Wins |
|---|---|
| Saboteur | 9 |
| Leader | 6 |
| Technology | 4 |
| Aggressive | 2 |
| Land-grabber | 2 |
| Economy | 1 |

Bird bombers reach the contested middle easily. Re-check, and retune set 2 if it holds up.

### After the galaxy motion, neutral towers and nebulae (2 Dec 2026, not retuned yet)
**1-vs-1** (6 games per pair):

| Style | Win rate |
|---|---|
| Land-grabber | 67 % |
| Leader | 63 % |
| Economy | 50 % |
| Technology | 47 % |
| Saboteur | 40 % |
| Aggressive | 33 % |

84 of 90 games were won by the planet share: the contracting galaxy brings everyone together, so matches are decided
sooner.

**FFA** (24 games):

| Style | Wins |
|---|---|
| Saboteur | 12 |
| Aggressive | 5 |
| Economy | 2 |
| Leader | 2 |
| Land-grabber | 2 |
| Technology | 1 |

Bird bombers only hit buildings, so nebulae don't stop them. Nebulae do stop the eyes and towers that defend against
them, and the contracted galaxy puts every target within reach. Both tuning sets need a retune for the new map.

### Smaller galaxy, giants, nebula strips (2 Dec 2026, first look, not retuned)
**1-vs-1** (4 games per pair):

| Style | Win rate |
|---|---|
| Land-grabber | 85 % |
| Technology | 50 % |
| Economy | 45 % |
| Aggressive | 45 % |
| Leader | 40 % |
| Saboteur | 35 % |

On the smaller map Land-grabber reaches the share win fast. Average match length is 3–4.7 min, and 54 of 60 games were
won by the planet share.

**FFA** (12 games): all 12 went to the 10-minute limit.

| Style | Wins |
|---|---|
| Economy | 4 |
| Aggressive | 3 |
| Saboteur | 3 |
| Leader | 2 |
| Technology | 0 |
| Land-grabber | 0 |
