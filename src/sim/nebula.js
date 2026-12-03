// @ts-check
// Nebula strips: long winding clouds through the galaxy. A strip is a chain of overlapping circles that flows
// around planets (it thins out where a planet is close). Circles are stored in polar form around the map centre and
// turn with the galaxy: each circle at the angular speed of a planet circling at that distance. So their positions
// follow from the frame number alone, and the client computes them the same way (nothing to send per frame).
import { pdist } from './gm.js?v=b292873';

/** @typedef {{d:number, a0:number, r:number, id:number, x:number, y:number}} NebulaCircle */
/** @typedef {{id:number, minX:number, minY:number, maxX:number, maxY:number}} NebulaBox */

/** angular speed (radians per frame, clockwise on the map = the way planets circle) at distance d from the centre */
export function nebulaOmega(d, g) {
  if (d <= 1 || !g.planetCenterPull || !g.planetOrbitSpeed) return 0;
  const pull = g.planetCenterPull * Math.pow(d / 1000, g.planetCenterPullPower);
  return Math.sqrt(pull / d) * g.planetOrbitSpeed;
}

/**
 * Update every circle's x, y for this frame. `turning` = round maps (the galaxy turns); box maps keep them still.
 * @param {NebulaCircle[]} circles @returns {NebulaBox[]} one bounding box per strip (for fast tests)
 */
export function placeNebulaCircles(circles, frame, cx, cy, g, turning) {
  /** @type {Map<number, NebulaBox>} */
  const boxes = new Map();
  for (const c of circles) {
    const a = c.a0 - (turning ? nebulaOmega(c.d, g) * frame : 0);
    c.x = cx + Math.cos(a) * c.d;
    c.y = cy + Math.sin(a) * c.d;
    let b = boxes.get(c.id);
    if (!b) { b = { id: c.id, minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }; boxes.set(c.id, b); }
    b.minX = Math.min(b.minX, c.x - c.r); b.maxX = Math.max(b.maxX, c.x + c.r);
    b.minY = Math.min(b.minY, c.y - c.r); b.maxY = Math.max(b.maxY, c.y + c.r);
  }
  return [...boxes.values()];
}

/**
 * Grow the strips. Each starts somewhere in the galaxy, heading roughly around the centre, wanders gently, steers
 * away from planets ahead and narrows near them (and skips a spot where there is no room), and tapers at both ends.
 * @param {{random:(n:number)=>number}} rng
 * @param {{x:number,y:number,size:number}[]} planets
 * @param {{x:number,y:number}[]} starts players' starting positions (kept clear)
 * @returns {NebulaCircle[]}
 */
export function growNebulae(rng, g, planets, starts, cx, cy, outerR, count) {
  /** @type {NebulaCircle[]} */
  const out = [];
  const rnd = (a, b) => a + rng.random(Math.max(0, b - a));
  const room = (x, y) => { // free distance to the nearest planet surface
    let m = Infinity;
    for (const p of planets) m = Math.min(m, pdist(x, y, p.x, p.y) - p.size / 2);
    return m;
  };
  for (let k = 0; k < count; k++) {
    const len = rnd(g.nebulaLengthMin, g.nebulaLengthMax);
    const width = rnd(g.nebulaWidthMin, g.nebulaWidthMax);
    const d0 = rnd(0.2, 0.8) * outerR, phi = rng.random(Math.PI * 2);
    let x = cx + Math.cos(phi) * d0, y = cy + Math.sin(phi) * d0;
    // roughly along the circle around the centre, tilted outwards or inwards (spiral-arm look)
    let heading = phi + (rng.random(1) < 0.5 ? 1 : -1) * Math.PI / 2 + rnd(-0.6, 0.6);
    const step = 80;
    for (let walked = 0; walked < len; walked += step) {
      // steer away from the nearest planet in front, plus a gentle random wander
      const ax = x + Math.cos(heading) * 350, ay = y + Math.sin(heading) * 350;
      let near = null, nd = Infinity;
      for (const p of planets) { const dd = pdist(ax, ay, p.x, p.y) - p.size / 2; if (dd < nd) { nd = dd; near = p; } }
      if (near && nd < width + 150) {
        const away = Math.atan2(ay - near.y, ax - near.x);
        let diff = away - heading;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        heading += Math.max(-0.35, Math.min(0.35, diff * 0.5));
      }
      heading += rnd(-0.12, 0.12);
      x += Math.cos(heading) * step; y += Math.sin(heading) * step;
      const d = pdist(x, y, cx, cy);
      if (d > outerR) break; // reached the edge of the galaxy
      const t = walked / len;
      const taper = Math.max(0.35, Math.pow(Math.sin(Math.PI * t), 0.6));
      let r = width * taper * rnd(0.85, 1.15);
      r = Math.min(r, room(x, y) - g.nebulaPlanetRepelDistance * 0.5); // flow around planets
      if (r < 70) continue; // no room here: the strip thins out to a gap
      if (starts.some((s) => pdist(s.x, s.y, x, y) < r + g.nebulaSafeDistance)) continue;
      out.push({ d, a0: Math.atan2(y - cy, x - cx), r, id: k, x, y });
    }
  }
  return out;
}
