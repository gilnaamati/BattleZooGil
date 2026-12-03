// @ts-check
// Web Audio sound effects. The legacy game had its sound player disabled; this turns the sounds on.
const NAMES = ['bird_created', 'build', 'dog_created', 'explode1', 'explode2', 'explode3', 'eye_created1',
  'grab_ship', 'jump', 'land', 'shoot'];

/** @type {AudioContext|null} */
let ctx = null;
/** @type {Record<string, AudioBuffer>} */
const buffers = {};
let master = null;
let muted = false;
const lastPlayed = {};

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.6;
  master.connect(ctx.destination);
  for (const n of NAMES) {
    fetch(`assets/audio/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx?.decodeAudioData(b))
      .then((buf) => { if (buf) buffers[n] = buf; }).catch(() => {});
  }
}

export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.6; return muted; }

/** A short synthesized two-note alert: 'down' (falling, a warning) or 'up' (rising, all good again). */
export function alertTone(kind) {
  if (!ctx || !master || muted) return;
  const now = ctx.currentTime;
  if (lastPlayed['alert'] && now - lastPlayed['alert'] < 0.4) return;
  lastPlayed['alert'] = now;
  const notes = kind === 'down' ? [660, 440] : [440, 660];
  notes.forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = f;
    const t = now + i * 0.14;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g).connect(master); o.start(t); o.stop(t + 0.14);
  });
}

/** @param {string} name @param {number} vol 0..1 */
export function play(name, vol = 1) {
  if (!ctx || !master || muted || vol <= 0.02) return;
  const buf = buffers[name];
  if (!buf) return;
  const now = ctx.currentTime;
  if (lastPlayed[name] && now - lastPlayed[name] < 0.05) return; // avoid stacking the same sound
  lastPlayed[name] = now;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = Math.min(1, vol);
  src.connect(g).connect(master);
  src.start();
}
