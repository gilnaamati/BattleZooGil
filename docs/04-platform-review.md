# 04 — Platform review: Browser (HTML/TS) vs Unity

## Recommendation: **Browser game in TypeScript** — clearly the easier and better fit.

| Factor | Browser (TS + PixiJS/Phaser) | Unity |
|---|---|---|
| Game complexity | 2D sprites, circles, simple gravity — trivial for canvas/WebGL | Overkill engine |
| Online friction | Send a link, anyone joins, incl. iPad | Download/install, or heavy WebGL build (10–30 MB, weak on iPad Safari) |
| iPad | Plays in Safari; gamepads work via Gamepad API | Needs App Store build + Mac + dev account for native |
| Couch 2P same keyboard + controllers | Keyboard + Gamepad API, fine | Fine |
| Netcode | Shared TS sim on client & Node server — one language | Netcode for GameObjects / Photon / Mirror — good but more setup, often paid relay |
| Your dev on PC/Mac/iPad | Any editor, GitHub, cloud previews; Claude can write/test it fully | Unity editor only on PC/Mac, large projects, harder for AI-assisted work |
| Hosting cost | Static site free + small Node server (~€5–15/mo) | Relay/Photon tiers or own server |
| Porting from GML | GML's style (objects + step events) maps directly to an entity loop | Also fine, but C#/components restructure |

## When Unity would win
If you later want console releases, 3D, heavy physics, or a Steam-first native product. None apply now;
a browser build can still be wrapped for Steam (Electron/Tauri) later.

## Stack chosen (Milestone A)
- Plain ES modules + Canvas 2D, **no build step** (no npm needed, edit from any device, deploy = push).
- `src/sim` (DOM-free, seeded RNG) / `src/client` split so the sim can run on a Node server later.

## Original suggestion
- **Rendering:** PixiJS (lean, fast sprites) or Phaser (more batteries: input, audio, scenes). Leaning Phaser for speed of porting.
- **Simulation:** framework-free TS module, fixed 60 Hz tick, no rendering inside — runs on client *and* server.
- **Server:** Node + Colyseus (rooms, state sync, matchmaking) or plain WebSockets.
- **Build/deploy:** Vite; GitHub Pages / Cloudflare Pages for client; Fly.io / Hetzner for server.
