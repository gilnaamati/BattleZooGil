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
| Aggressive | Pushes towards its target while its economy is healthy; when the economy is weak it falls back and builds generators somewhere safe. Puts 2 generators on each new planet, gets the first dog factory out early, and builds no eyes except as defence. Birds only once it has 3 dog factories. Often leaves an attacked planet instead of holding it. |
| Technology | Up to 4 well-defended planets (lots of eyes and towers), then frontier planets with eyes and a few birds. Saves up for abominations. |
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
