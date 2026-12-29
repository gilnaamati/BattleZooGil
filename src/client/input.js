// @ts-check
// Keyboard (two players on one keyboard) + Gamepad API. Produces sim PlayerInput objects.

/** @typedef {import('../sim/pilot.js').PlayerInput} PlayerInput */

export const KEYMAP = [
  { // Player 1 (blue) — original: WASD, shoot "1", jump "`"
    up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
    shoot: ['Digit1', 'KeyF', 'KeyQ'], jump: ['Backquote', 'Space', 'KeyG'],
  },
  { // Player 2 (red) — original: arrows, shoot "L", jump "K"
    up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    shoot: ['KeyL', 'Enter', 'Numpad0'], jump: ['KeyK', 'ShiftRight', 'NumpadDecimal'],
  },
];

const held = new Set();
/** keys pressed since the last sim tick — so a tap shorter than one frame still counts */
const tapped = new Set();
/** @type {Set<string>} */
const pressedOnce = new Set();

export function initInput() {
  addEventListener('keydown', (e) => {
    if (typing()) return;
    if (!held.has(e.code)) { pressedOnce.add(e.code); tapped.add(e.code); }
    held.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backquote', 'Tab', 'F2'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
}

/** Is a key held down right now? */
export const isHeld = (code) => held.has(code);

/** True once per key press (for menus). */
export function keyPressed(code) {
  if (pressedOnce.has(code)) { pressedOnce.delete(code); return true; }
  return false;
}
export function clearPressed() { pressedOnce.clear(); }

const any = (codes) => codes.some((c) => held.has(c) || tapped.has(c));
/** Call once after the sim consumed input for a tick. */
export function endTick() { tapped.clear(); }

/** @returns {(Gamepad|null)[]} */
export function gamepads() {
  const list = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
  return list.filter((g) => g && g.connected);
}

const prevPadButtons = new Map();
/** Gamepad button edge for menus (Start / A). */
export function padPressedAny(buttons) {
  let hit = false;
  for (const g of gamepads()) {
    if (!g) continue;
    const prev = prevPadButtons.get(g.index) || [];
    for (const b of buttons) if (g.buttons[b]?.pressed && !prev[b]) hit = true;
  }
  return hit;
}
export function latchPads() {
  for (const g of gamepads()) if (g) prevPadButtons.set(g.index, g.buttons.map((b) => b.pressed));
}

const btn = (g, i) => !!(g && g.buttons[i] && g.buttons[i].pressed);

/** Space is P1's spare jump key, except in build-tree mode, where it opens the build tree. */
export const inputOpts = { spaceIsJump: true };

/** @param {number} player 0 or 1 @returns {PlayerInput} */
export function readPlayer(player) {
  const k0 = KEYMAP[player];
  const k = inputOpts.spaceIsJump ? k0 : { ...k0, jump: k0.jump.filter((c) => c !== 'Space') };
  /** @type {PlayerInput} */
  const inp = {
    up: any(k.up), down: any(k.down), left: any(k.left), right: any(k.right),
    jump: any(k.jump), shoot: any(k.shoot), sx: 0, sy: 0, menuUp: false, menuDown: false,
  };
  const pads = gamepads();
  const g = pads[player] || null;
  if (g) {
    // A / LB = jump, X / RB / RT = shoot+build, d-pad = walk/menu, Y = grab ship
    inp.jump ||= btn(g, 0) || btn(g, 4);
    inp.shoot ||= btn(g, 2) || btn(g, 5) || btn(g, 7);
    inp.up ||= btn(g, 12) || btn(g, 3);
    inp.down ||= btn(g, 13);
    inp.left ||= btn(g, 14);
    inp.right ||= btn(g, 15);
    inp.menuUp = btn(g, 12);
    inp.menuDown = btn(g, 13);
    // whichever stick is pushed further (legacy used the right stick)
    const ls = [g.axes[0] || 0, g.axes[1] || 0], rs = [g.axes[2] || 0, g.axes[3] || 0];
    const s = Math.hypot(rs[0], rs[1]) > Math.hypot(ls[0], ls[1]) ? rs : ls;
    if (Math.hypot(s[0], s[1]) > 0.5) { inp.sx = s[0]; inp.sy = s[1]; }
  }
  return inp;
}

/** Online keys: arrows to move/steer/choose, Z = jump / leave ship, X = build / shoot. */
export const ONLINE_KEYS = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['KeyZ'], shoot: ['KeyX'],
};

/** Online: arrows + Z/X, plus the first gamepad. */
export function readOnline() {
  const k = ONLINE_KEYS;
  /** @type {PlayerInput} */
  const inp = {
    up: any(k.up), down: any(k.down), left: any(k.left), right: any(k.right),
    jump: any(k.jump), shoot: any(k.shoot), sx: 0, sy: 0, menuUp: false, menuDown: false,
  };
  const g = gamepads()[0] || null;
  if (g) {
    inp.jump ||= btn(g, 0) || btn(g, 4);
    inp.shoot ||= btn(g, 2) || btn(g, 5) || btn(g, 7);
    inp.up ||= btn(g, 12) || btn(g, 3);
    inp.down ||= btn(g, 13);
    inp.left ||= btn(g, 14);
    inp.right ||= btn(g, 15);
    inp.menuUp = btn(g, 12);
    inp.menuDown = btn(g, 13);
    const ls = [g.axes[0] || 0, g.axes[1] || 0], rs = [g.axes[2] || 0, g.axes[3] || 0];
    const s = Math.hypot(rs[0], rs[1]) > Math.hypot(ls[0], ls[1]) ? rs : ls;
    if (Math.hypot(s[0], s[1]) > 0.5) { inp.sx = s[0]; inp.sy = s[1]; }
  }
  return inp;
}

/** Which of the 6 overlay keys are physically held right now (for the on-screen key display). */
export function heldKeys() {
  const i = readOnline();
  return { up: i.up, down: i.down, left: i.left, right: i.right, z: i.jump, x: i.shoot };
}

/** true while a text field has focus (so typing a name doesn't move the bunny) */
export function typing() {
  const el = document.activeElement;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
}
