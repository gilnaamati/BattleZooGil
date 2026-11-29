# 06 — Rebuild plan & ballpark resources

Estimates are focused developer-days (one experienced dev, AI-assisted). Calendar time for part-time hobby work: ×2–3.

| Phase | Scope | Days |
|---|---|---|
| 0. Setup | Repo, Vite+TS+Phaser, asset extraction & atlases, data tables → JSON | 2–3 |
| 1. Core sim | Planets, gravity, pilot walk/jump/land, camera | 4–6 |
| 2. Economy & building | Resources, build menu, slots, generators, production states | 3–4 |
| 3. Ships & combat | Factories, ship AI states, 4 bullet types, lasers, missiles, explosions, turret, octo carrier | 6–9 |
| 4. Boarding & orders | Pilot ↔ ship, follow/free orders | 2–3 |
| 5. Couch 2P parity | Split screen, keyboard + gamepad mapping, HUD/dashboard, minimap, ownership, win countdown, sounds, menus | 4–6 |
| **Milestone A: couch game playable in browser** | | **≈ 21–31** — ✅ first playable done 29 Nov 2026 |
| 6. Online 1v1 | Server, input protocol, snapshots, interpolation, prediction, lobby/room codes | 8–12 — ✅ v1 done 29 Nov (no prediction yet) |
| 7. up to 8 players (FFA) ✅ v1 done | N-player map gen, identity split, team ownership/win, colours, balance passes | 6–10 |
| 8. Hardening | Reconnect, latency testing, entity caps, iPad/touch-free gamepad checks, deploy | 4–7 |
| **Milestone B: online 2–8 players (FFA)** | | **≈ +18–29** — playable v1; needs hosting, prediction, playtests |
| Polish (optional) | Art upscaling, new menus, stats screen, sound mix, bots | open |

**Total ≈ 40–60 dev-days** to an online 8-player beta.

## Money
- Tools: free (VS Code, GitHub, Phaser, Colyseus, Vite).
- Hosting: client static hosting free; game server ~€5–15/month (small VPS). Scales with concurrent matches.
- Optional: domain ~€10–15/yr; art refresh if you want HD sprites (freelancer, budget-dependent).

## Risks
- Netcode feel for gravity platforming (prediction tuning) — biggest technical risk; prototype early.
- Balance for 8 players (economy & ship counts explode) — needs playtests.
- Bunny sprite sheets are huge frame counts; atlas/trim to keep load time low.
