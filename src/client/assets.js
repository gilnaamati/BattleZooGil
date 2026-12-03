// @ts-check
// Loads sprite sheets built by tools/build_assets.py.

/** @typedef {{w:number,h:number,ox:number,oy:number,frames:number,cols:number,img:HTMLImageElement}} Sprite */

/** @type {Record<string, Sprite>} */
export const SPRITES = {};

const NEEDED = [
  'spr_bat', 'spr_bird', 'spr_bird_open', 'spr_bird_factory', 'spr_bomb', 'spr_bullet', 'spr_elephant', 'spr_fish',
  'spr_fish_factory', 'spr_fly', 'spr_fly_factory', 'spr_gui', 'spr_gun_mount', 'spr_house',
  'spr_map_planet', 'spr_map_ship', 'spr_missile', 'spr_octo', 'spr_octo_factory', 'spr_planet_purple2',
  'spr_prod', 'spr_select_circle',
  'spr_bunny_drop', 'spr_bunny_drop_red', 'spr_bunny_jumping', 'spr_bunny_jumping_red',
  'spr_bunny_run', 'spr_bunny_run_red', 'spr_bunny_stand', 'spr_bunny_stand_red',
];

/** @param {(done:number,total:number)=>void} [progress] */
export async function loadAssets(progress) {
  const meta = await (await fetch('assets/sprites.json')).json();
  let done = 0;
  await Promise.all(NEEDED.map((name) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => { SPRITES[name] = { ...meta[name], img }; progress?.(++done, NEEDED.length); resolve(null); };
    img.onerror = () => reject(new Error('failed to load ' + name));
    img.src = `assets/sprites/${name}.png`;
  })));
}

/**
 * draw_sprite_ext equivalent. angle in GM degrees (CCW).
 * @param {CanvasRenderingContext2D} ctx
 */
export function drawSprite(ctx, name, frame, x, y, xs = 1, ys = 1, angle = 0, alpha = 1) {
  const s = SPRITES[name];
  if (!s) return;
  const f = ((Math.floor(frame) % s.frames) + s.frames) % s.frames;
  const sx = (f % s.cols) * s.w, sy = Math.floor(f / s.cols) * s.h;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (angle) ctx.rotate(-angle * Math.PI / 180);
  ctx.scale(xs, ys);
  ctx.drawImage(s.img, sx, sy, s.w, s.h, -s.ox, -s.oy, s.w, s.h);
  ctx.restore();
}

/** A pale flat silhouette of a sprite (cached as "name#sil"), for "something can be built here". */
export function silhouetteSheet(name) {
  const key = `${name}#sil`;
  if (SPRITES[key]) return key;
  const base = SPRITES[name];
  if (!base) return name;
  const c = document.createElement('canvas');
  c.width = base.img.width; c.height = base.img.height;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  g.drawImage(base.img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = 'rgb(200,212,255)';
  g.fillRect(0, 0, c.width, c.height);
  SPRITES[key] = { ...base, img: /** @type {any} */ (c) };
  return key;
}

// ---------- team colours 3..8: recolour the blue artwork ----------
/** Hue (degrees) per team for tinting the blue sprites. Teams 1/2 use the original blue/red art. */
export const TEAM_HUES = { 3: 52, 4: 120, 5: 28, 6: 275, 7: 320, 8: 0 };

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

/**
 * Returns the sprite key to draw for a team: original art for teams 1-2, a recoloured copy of the blue
 * art for teams 3-8 (built once, cached in SPRITES under "name#team"). Team 8 is drawn desaturated white.
 * @param {string} name blue base sprite name
 */
export function teamSheet(name, team) {
  if (team === 1 || team === 2) return name;
  const key = `${name}#${team}`;
  if (SPRITES[key]) return key;
  const base = SPRITES[name];
  if (!base) return name;
  const c = document.createElement('canvas');
  c.width = base.img.width; c.height = base.img.height;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true }));
  g.drawImage(base.img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const px = data.data, hue = TEAM_HUES[team] ?? 0, white = team === 8, neutral = team === 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const [h, s, l] = rgbToHsl(px[i], px[i + 1], px[i + 2]);
    if (s < 0.2 || h < 160 || h > 245) continue;
    // team 8 = white, team 0 (neutral towers) = grey
    const [r, gg, b] = neutral ? hslToRgb(0, 0, l * 0.8) : white ? hslToRgb(0, 0, Math.min(1, l * 1.25)) : hslToRgb(hue + (h - 200) * 0.5, s, l);
    px[i] = r; px[i + 1] = gg; px[i + 2] = b;
  }
  g.putImageData(data, 0, 0);
  SPRITES[key] = { ...base, img: /** @type {any} */ (c) };
  return key;
}
