# Battlezoo rebuild — doc library

Source analysed: `Battlezoo186.gmx.zip` (GameMaker: Studio 1.x project, ~2015–16, Google Drive).
Status: **couch 2-player playable; online 2–8 players v1 working** (needs a hosted server).
Play: https://gilnaamati.github.io/BattleZooGil/ · Code: https://github.com/gilnaamati/BattleZooGil

| File | What's in it |
|---|---|
| 01-game-analysis.md | How the game actually plays, reverse-engineered from the code |
| 02-entity-catalog.md | The "beans": every unit, building, bullet and tuning value |
| 03-codebase-audit.md | What's in the project, what's half-cooked, bugs found, what to drop |
| 04-platform-review.md | Browser/HTML vs Unity — recommendation |
| 05-multiplayer-design.md | Online 2–8 players: design, what v1 implements, next steps |
| 06-rebuild-plan.md | Phases, ballpark effort, costs, tools |
| 07-open-questions.md | Decisions (answered + still open) |
| 08-port-notes.md | What the web port changed vs. the original |
| 09-ai-styles.md | AI play styles, player aura, balancing results |

## Working across PC / Mac / iPad
- These docs live in the **claude.ai "Battlezoo" project** — open the project on any device.
- Code lives in **github.com/gilnaamati/BattleZooGil** (these docs are mirrored in its `docs/` folder).
- Play on any device via GitHub Pages (auto-published from `main`); the original GameMaker project is in `legacy/`.
- [10-design-ideas.md](10-design-ideas.md) — brainstorm (3 Dec 2026): other ways to build and upgrade trees, a tutorial, play modes, big-game ideas, harvesters, brainwash / invisible / web / suicide / pheromone / mine ideas, and the team battles that were implemented.
