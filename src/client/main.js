// @ts-check
// Bootstrap, scenes (title / game / pause / win) and the fixed 60 Hz game loop.
import { World } from '../sim/world.js';
import { GAME } from '../sim/data.js';
import { loadAssets, drawSprite } from './assets.js';
import { initInput, readPlayer, keyPressed, clearPressed, gamepads, padPressedAny, latchPads, endTick } from './input.js';
import { render, addEffects, addMessages, stepEffects, drawText, W, H, COLORS } from './render.js';
import { unlockAudio, play, toggleMute } from './audio.js';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'));
const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
canvas.width = W;
canvas.height = H;

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${W * s}px`;
  canvas.style.height = `${H * s}px`;
}
addEventListener('resize', fit);
fit();

/** @type {'loading'|'title'|'game'|'pause'|'win'} */
let scene = 'loading';
/** @type {World|null} */
let world = null;
let loadProgress = 0;
let muted = false;

const START = [9, 0]; // Start, A

function newGame() {
  world = new World({ seed: (Math.random() * 2 ** 32) >>> 0 });
  scene = 'game';
  clearPressed();
}

function playSounds(events) {
  if (!world) return;
  for (const e of events) {
    if (e.type !== 'sound') continue;
    let d = Infinity;
    for (const p of world.pilots) d = Math.min(d, Math.hypot(p.x - e.x, p.y - e.y));
    const vol = ((GAME.maxSoundDist - d) / GAME.maxSoundDist) * (e.vol ?? 1);
    play(e.name, vol);
  }
}

function update() {
  const confirm = keyPressed('Enter') || keyPressed('Space') || padPressedAny(START);
  if (keyPressed('KeyM')) muted = toggleMute();
  if (scene === 'title') {
    if (confirm) { unlockAudio(); newGame(); }
  } else if (scene === 'game' && world) {
    if (keyPressed('Escape') || keyPressed('KeyP') || padPressedAny([9])) { scene = 'pause'; }
    else {
      world.step([readPlayer(0), readPlayer(1)]);
      endTick();
      addEffects(world.events);
      addMessages(world.events);
      playSounds(world.events);
      stepEffects();
      if (world.winner) scene = 'win';
    }
  } else if (scene === 'pause') {
    if (keyPressed('Escape') || keyPressed('KeyP') || padPressedAny([9, 0])) scene = 'game';
    else if (keyPressed('KeyR') || padPressedAny([3])) newGame();
    else if (keyPressed('KeyQ') || padPressedAny([1])) scene = 'title';
  } else if (scene === 'win') {
    if (confirm) newGame();
    else if (keyPressed('Escape')) scene = 'title';
  }
  latchPads();
}

function drawBackdrop() {
  ctx.fillStyle = 'rgb(11,1,27)';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) {
    const x = (i * 7919) % W, y = (i * 104729) % H;
    ctx.fillStyle = `rgba(255,255,255,${0.1 + ((i * 37) % 10) / 30})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawTitle() {
  drawBackdrop();
  drawSprite(ctx, 'spr_planet_purple2', 0, 960, 330, 1.2, 1.2, (performance.now() / 80) % 360);
  drawSprite(ctx, 'spr_octo', 0, 640, 300, 2, 2, 10);
  drawSprite(ctx, 'spr_octo', 1, 1280, 300, -2, 2, -10);
  drawText(ctx, 'BATTLEZOO', 960, 120, 110, '#fff', 'center', 'middle');
  drawText(ctx, 'couch head-to-head — conquer 11 of 16 planets and hold them for 10 seconds', 960, 520, 24, '#bbb', 'center', 'middle');

  const col = (x, team, lines) => {
    drawText(ctx, team === 1 ? 'PLAYER 1  (blue)' : 'PLAYER 2  (red)', x, 590, 30, COLORS[team], 'center', 'top');
    lines.forEach((l, i) => drawText(ctx, l, x, 640 + i * 34, 22, '#ddd', 'center', 'top'));
  };
  col(480, 1, ['A / D  walk · steer', 'W / S  build menu · thrust', 'Space or `  jump (hold = higher)', 'F or 1  build · shoot', 'W in space  grab a ship']);
  col(1440, 2, ['← / →  walk · steer', '↑ / ↓  build menu · thrust', 'K or Right Shift  jump', 'L or Enter  build · shoot', '↑ in space  grab a ship']);
  drawText(ctx, 'Gamepad: stick move/steer · A/LB jump · X/RB build/shoot · d-pad menu · Y grab ship · Start pause', 960, 840, 20, '#9cf', 'center', 'top');
  const pads = gamepads().length;
  drawText(ctx, `${pads} gamepad${pads === 1 ? '' : 's'} connected`, 960, 875, 18, '#888', 'center', 'top');
  if (Math.floor(performance.now() / 500) % 2) drawText(ctx, 'PRESS ENTER / START TO PLAY', 960, 960, 40, '#fff', 'center', 'middle');
  drawText(ctx, 'Esc pause · M mute', 960, 1030, 16, '#777', 'center', 'middle');
}

function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);
  drawText(ctx, 'PAUSED', 960, 380, 90, '#fff', 'center', 'middle');
  drawText(ctx, 'Esc / Start  resume     R / Y  restart     Q / B  quit to title', 960, 500, 28, '#ccc', 'center', 'middle');
}

function drawWin() {
  if (!world) return;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(0, 0, W, H);
  const t = world.winner;
  drawText(ctx, t === 1 ? 'BLUE WINS!' : 'RED WINS!', 960, 330, 130, COLORS[t], 'center', 'middle');
  [1, 2].forEach((team, i) => {
    const s = world?.stats[team];
    const x = 640 + i * 640;
    drawText(ctx, team === 1 ? 'BLUE' : 'RED', x, 480, 34, COLORS[team], 'center', 'top');
    ['shipsBuilt', 'shipsLost', 'buildingsBuilt', 'buildingsLost'].forEach((k, j) => {
      drawText(ctx, `${k.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${s[k]}`, x, 530 + j * 34, 24, '#ddd', 'center', 'top');
    });
  });
  const mins = Math.floor(world.frame / 3600), secs = Math.floor(world.frame / 60) % 60;
  drawText(ctx, `match time ${mins}:${String(secs).padStart(2, '0')}`, 960, 720, 24, '#aaa', 'center', 'top');
  drawText(ctx, 'ENTER / START to play again · Esc for title', 960, 820, 30, '#fff', 'center', 'middle');
}

function draw() {
  if (scene === 'loading') {
    drawBackdrop();
    drawText(ctx, `Loading… ${Math.round(loadProgress * 100)}%`, 960, 540, 40, '#fff', 'center', 'middle');
    return;
  }
  if (scene === 'title') { drawTitle(); return; }
  if (world) render(ctx, world);
  if (scene === 'pause') drawPause();
  if (scene === 'win') drawWin();
  if (muted) drawText(ctx, 'MUTED', 1900, 20, 16, '#888', 'right', 'top');
}

// fixed timestep loop
const STEP = 1000 / 60;
let acc = 0, last = performance.now();
function frame(now) {
  acc += Math.min(250, now - last);
  last = now;
  let n = 0;
  while (acc >= STEP && n < 5) { update(); acc -= STEP; n++; }
  if (n === 5) acc = 0;
  draw();
  requestAnimationFrame(frame);
}

initInput();
addEventListener('pointerdown', () => unlockAudio());
addEventListener('keydown', () => unlockAudio(), { once: true });
document.getElementById('fs')?.addEventListener('click', () => {
  const el = document.documentElement;
  if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.();
});

loadAssets((d, t) => { loadProgress = d / t; })
  .then(() => { scene = 'title'; })
  .catch((e) => { scene = 'loading'; console.error(e); alert('Failed to load assets: ' + e.message); });
requestAnimationFrame(frame);

// handy for debugging from the console
/** @type {any} */ (window).bz = { get world() { return world; } };
