// @ts-check
// Loads sprite sheets built by tools/build_assets.py.

/** @typedef {{w:number,h:number,ox:number,oy:number,frames:number,cols:number,img:HTMLImageElement}} Sprite */

/** @type {Record<string, Sprite>} */
export const SPRITES = {};

const NEEDED = [
  'spr_bat', 'spr_bird', 'spr_bird_factory', 'spr_bomb', 'spr_bullet', 'spr_elephant', 'spr_fish',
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
