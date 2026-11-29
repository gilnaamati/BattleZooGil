// @ts-check
// GameMaker-compatible math. GM angles are degrees, counter-clockwise, with y pointing DOWN.

const D2R = Math.PI / 180;

/** @param {number} len @param {number} dir */
export const ldx = (len, dir) => len * Math.cos(dir * D2R);
/** @param {number} len @param {number} dir */
export const ldy = (len, dir) => -len * Math.sin(dir * D2R);

/** point_direction: 0..360 */
export function pdir(x1, y1, x2, y2) {
  let a = Math.atan2(-(y2 - y1), x2 - x1) / D2R;
  if (a < 0) a += 360;
  return a;
}

export function pdist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

/**
 * Legacy compare_angles(a1, a2). NOT a true angle difference: magnitude is 90*(1-cos(diff)),
 * sign is + when a2 lies counter-clockwise of a1. Kept exactly because AI thresholds depend on it.
 */
export function compareAngles(a1, a2) {
  const dot = Math.cos((a1 - a2) * D2R);
  const perp = Math.cos((a1 + 90 - a2) * D2R);
  const m = perp > 0 ? 1 : -1;
  return (90 - dot * 90) * m;
}

/** Signed shortest angle difference b - a in degrees, -180..180 */
export function angleDiff(a, b) {
  let d = (b - a) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/** Deterministic seedable RNG (mulberry32) — needed later for netcode/lockstep-friendly sims. */
export class Rng {
  /** @param {number} seed */
  constructor(seed) { this.s = seed >>> 0; }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** GM random(n): [0, n) */
  random(n) { return this.next() * n; }
}
