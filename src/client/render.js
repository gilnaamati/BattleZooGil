// @ts-check
// Split-screen renderer + dashboard, ported from the legacy draw events.
import { GAME, BUILDINGS } from '../sim/data.js';
import { ldx, ldy, pdist } from '../sim/gm.js';
import { SPRITES, drawSprite } from './assets.js';

/** @typedef {import('../sim/world.js').World} World */

export const W = 1920, H = 1080;
export const COLORS = { 1: '#00ffff', 2: '#ff0046', 0: '#3cdc3c', 3: '#ffe600' };
const UI_GREEN = 'rgb(76,215,42)', UI_RED = 'rgb(217,38,37)';
const FONT = '"Courier New", ui-monospace, monospace';

// ---------- client-side visual effects (explosion_graphic_1/2, obj_hit) ----------
const effects = [];
const rnd = Math.random;
const randColor = (base = 100) => `rgb(${base + rnd() * (255 - base) | 0},${base + rnd() * (255 - base) | 0},${base + rnd() * (255 - base) | 0})`;

/** @param {any[]} events */
export function addEffects(events) {
  for (const e of events) {
    if (e.type === 'explosion') {
      effects.push({ kind: 'shards', x: e.x, y: e.y, size: e.size, life: e.life, t: 0, vx: 0, vy: 0 });
      effects.push({ kind: 'burst', x: e.x, y: e.y, size: Math.max(10, e.size), life: 15, t: 0, vx: 0, vy: 0, dist: 100, s: 0 });
    } else if (e.type === 'hit') {
      effects.push({ kind: 'shards', x: e.x, y: e.y, size: 20, life: 10, t: 0, vx: e.vx, vy: e.vy });
    }
  }
}

export function stepEffects() {
  for (const f of effects) { f.t++; f.x += f.vx; f.y += f.vy; }
  for (let i = effects.length - 1; i >= 0; i--) if (effects[i].t >= effects[i].life) effects.splice(i, 1);
}

/** @param {CanvasRenderingContext2D} ctx */
function drawEffect(ctx, f) {
  if (f.kind === 'shards') {
    if (!f.a || f.t % 3 === 0) {
      const r = 5;
      f.a = [0]; f.d = [];
      for (let t = 0; t < r; t++) f.a.push(f.a[t] + rnd() * (720 - f.a[t]));
      f.a[0] = f.a[r];
      for (let t = 0; t <= r; t++) f.d.push(rnd() * f.size);
      f.col = `rgb(${rnd() * 255 | 0},${rnd() * 255 | 0},${rnd() * 255 | 0})`;
    }
    for (let t = 0; t < 5; t++) {
      ctx.fillStyle = t === 0 ? f.col : '#fff';
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x + ldx(f.d[t], f.a[t]), f.y + ldy(f.d[t], f.a[t]));
      ctx.lineTo(f.x + ldx(f.d[t + 1], f.a[t + 1]), f.y + ldy(f.d[t + 1], f.a[t + 1]));
      ctx.fill();
    }
  } else {
    f.dist *= rnd() * 0.6 + 0.6;
    if (f.dist < f.size) f.dist *= 4;
    if (f.dist > f.size * 2) f.dist = f.size * 2;
    const r = 10, a = 36;
    const col = randColor();
    const dl = [];
    for (let t = 0; t <= r; t++) dl.push(rnd() * f.dist * 0.1 + f.dist / 2);
    dl[r] = dl[0];
    for (let t = 0; t < r; t++) {
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.dist / 2 + 1);
      g.addColorStop(0, '#000'); g.addColorStop(1, col);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x + ldx(dl[t], a * t + f.s), f.y + ldy(dl[t], a * t + f.s));
      ctx.lineTo(f.x + ldx(dl[t + 1], a * (t + 1) + f.s), f.y + ldy(dl[t + 1], a * (t + 1) + f.s));
      ctx.fill();
    }
    f.s += 4;
    ctx.fillStyle = randColor();
    ctx.beginPath(); ctx.arc(f.x, f.y, f.dist / 4, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- starfield (obj_space) ----------
const stars = [];
for (let i = 0; i < 1400; i++) {
  stars.push({ x: rnd() * (GAME.arenaWidth + 1600) - 800, y: rnd() * (GAME.arenaHeight + 1600) - 800, o: rnd() * 0.3 + 0.08, c: randColor(), s: rnd() < 0.1 ? 2 : 1 });
}

function healthbar(ctx, x, y, frac) {
  ctx.fillStyle = '#000';
  ctx.fillRect(x - 10, y + 15, 20, 3);
  ctx.fillStyle = frac > 0.5 ? '#0f0' : frac > 0.25 ? '#ff0' : '#f00';
  ctx.fillRect(x - 10, y + 15, 20 * Math.max(0, frac), 3);
}

/** World view for one player. @param {CanvasRenderingContext2D} ctx @param {World} world */
function drawView(ctx, world, pilot, portX) {
  const camX = Math.round(pilot.x - GAME.viewWidth / 2);
  const camY = Math.round(pilot.y - 360);
  ctx.save();
  ctx.beginPath();
  ctx.rect(portX, 0, GAME.viewWidth, GAME.viewHeight);
  ctx.clip();
  ctx.fillStyle = 'rgb(11,1,27)';
  ctx.fillRect(portX, 0, GAME.viewWidth, GAME.viewHeight);
  ctx.translate(portX - camX, -camY);
  const inView = (x, y, m) => x > camX - m && x < camX + GAME.viewWidth + m && y > camY - m && y < camY + GAME.viewHeight + m;

  for (const s of stars) {
    if (!inView(s.x, s.y, 2)) continue;
    ctx.globalAlpha = s.o + rnd() * 0.15;
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(120,80,200,0.25)';
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 20]);
  ctx.strokeRect(-GAME.roomMinWrap, -GAME.roomMinWrap, GAME.arenaWidth + 2 * GAME.roomMinWrap, GAME.arenaHeight + 2 * GAME.roomMinWrap);
  ctx.setLineDash([]);

  // planets (depth 200)
  for (const p of world.planets) {
    if (!inView(p.x, p.y, p.size)) continue;
    const sc = p.size / GAME.planetSpriteSize;
    drawSprite(ctx, 'spr_planet_purple2', p.frame, p.x, p.y, sc, sc, p.angle);
    if (p.team) {
      ctx.strokeStyle = COLORS[p.team];
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2 + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // projectiles (depth 101)
  for (const b of world.projectiles) {
    if (!inView(b.x, b.y, 700)) continue;
    if (b.kind === 'laser') drawLaser(ctx, b);
    else drawSprite(ctx, b.def.sprite, b.team - 1, b.x, b.y, 1, 1, b.direction);
  }

  // structures (depth 100)
  for (const s of world.structures) {
    if (!inView(s.x, s.y, 80)) continue;
    drawSprite(ctx, s.def.sprite, s.team - 1, s.x, s.y, 1, 1, s.angle, s.active ? 1 : 0.55);
    if (s.def.isGun) drawSprite(ctx, 'spr_gun_mount', s.team - 1, s.x + ldx(20, s.angle), s.y + ldy(20, s.angle), 1, 1, s.gunDir);
    if (s.hp < s.def.hp * 0.9) healthbar(ctx, s.x, s.y, s.hp / s.def.hp);
  }

  // build ranges + ghost building for every pilot standing on a planet
  for (const p of world.pilots) {
    if (p.ship) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    for (const s of world.structures) {
      if (pdist(s.x, s.y, p.x, p.y) < 90) { ctx.beginPath(); ctx.arc(s.x, s.y, GAME.structureRadius, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (p.state === 'on_planet' && p.canBuild(world)) {
      const slot = p.buildSlot();
      if (slot) drawSprite(ctx, p.building.sprite, p.team - 1, slot.x, slot.y, 1, 1, slot.angle, 0.3);
    }
  }

  // pilots (depth 0)
  for (const p of world.pilots) {
    if (p.ship) continue;
    const red = p.team === 2 ? '_red' : '';
    const name = { run: 'spr_bunny_run', stand: 'spr_bunny_stand', jump: 'spr_bunny_jumping', drop: 'spr_bunny_drop' }[p.anim] + red;
    drawSprite(ctx, name, p.animFrame, p.x, p.y, p.facing, 1, p.imageAngle);
    ctx.fillStyle = COLORS[p.team];
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('P' + p.team, p.x + ldx(48, p.imageAngle + 90), p.y + ldy(48, p.imageAngle + 90) + 5);
  }

  // explosions
  for (const f of effects) if (inView(f.x, f.y, 200)) drawEffect(ctx, f);

  // ships (depth -10)
  for (const s of world.ships) {
    if (!inView(s.x, s.y, 80)) continue;
    const flip = s.angle > 90 && s.angle < 270 ? -1 : 1;
    drawSprite(ctx, s.def.sprite, s.team - 1, s.x, s.y, 1, flip, s.angle);
    if (s.hp < s.def.hp * 0.9) healthbar(ctx, s.x, s.y, s.hp / s.def.hp);
    if (s.pilotRef) {
      ctx.strokeStyle = COLORS[s.pilotRef.team];
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.radius + 14, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (s.def.name === 'octo_ship') {
      ctx.fillStyle = s.loaded ? '#0f0' : '#f00';
      ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawLaser(ctx, b) {
  const d = b.def, w = b.wiggle, col = COLORS[b.team];
  const spread = d.spread, glow = d.glow, R = d.laserRange;
  const tri = (len, half, c0) => {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, Math.max(1, len));
    g.addColorStop(0, c0); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x + ldx(len, b.direction + half), b.y + ldy(len, b.direction + half));
    ctx.lineTo(b.x + ldx(len, b.direction - half), b.y + ldy(len, b.direction - half));
    ctx.fill();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  tri(R - glow + w, ((spread + w) / 2) * (100 - glow) / 100, '#fff');
  tri(R + glow * 2 + w, ((spread + w) / 2) * (100 - glow * 0.5) / 100, col);
  tri(R + w, (spread + w) / 2, col);
  const rr = Math.max(1, d.laserRadius + w);
  const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, rr + glow * 2);
  g.addColorStop(0, '#fff'); g.addColorStop(rr / (rr + glow * 2), col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(b.x, b.y, rr + glow * 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- dashboard ----------
const HUD = {
  1: { energy: 276, alignE: 'left', maxR: 449, alignM: 'right', planetsX: 894, sel: 151, flip: 1, prod: 376, info: 480 },
  2: { energy: 1648, alignE: 'right', maxR: 1471, alignM: 'left', planetsX: 1002, sel: 1770, flip: -1, prod: 1470, info: 1440 },
};

/** messages per team for the infoline */
const messages = { 1: { text: '', color: '#fff', t: 0 }, 2: { text: '', color: '#fff', t: 0 } };
export function addMessages(events) {
  for (const e of events) if (e.type === 'message' && messages[e.team]) messages[e.team] = { text: e.text, color: e.color === 'red' ? '#ff3b3b' : e.color === 'green' ? '#3cff3c' : '#ffe600', t: 120 };
}

function text(ctx, str, x, y, size, color, align = 'left', baseline = 'top') {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = /** @type {CanvasTextAlign} */ (align);
  ctx.textBaseline = /** @type {CanvasTextBaseline} */ (baseline);
  ctx.fillText(str, x, y);
}

/** @param {CanvasRenderingContext2D} ctx @param {World} world */
function drawDashboard(ctx, world) {
  drawSprite(ctx, 'spr_gui', 0, 0, 0);
  // building costs / upkeep (draw_buildings_cost_ui)
  BUILDINGS.forEach((b, i) => {
    const y = 780 + i * 46;
    text(ctx, String(b.cost), 262, y, 13, '#fff', 'right');
    text(ctx, String(b.cost), 1660, y, 13, '#fff', 'left');
    const up = i === 0 ? '+' + b.supply : String(Math.abs(b.supply));
    const c = i === 0 ? UI_GREEN : UI_RED;
    text(ctx, up, 262, y + 18, 13, c, 'right');
    text(ctx, up, 1660, y + 18, 13, c, 'left');
  });
  for (const p of world.pilots) {
    const h = HUD[p.team];
    if (!h) continue;
    text(ctx, String(Math.round(p.res)), h.energy, 832, 42, '#fff', h.alignE);
    text(ctx, String(Math.round(p.resSupply + 1)), h.energy, 913, 42, UI_GREEN, h.alignE);
    text(ctx, String(Math.round(Math.abs(p.resUsage))), h.energy, 987, 42, UI_RED, h.alignE);
    text(ctx, String(Math.round(p.resMax)), h.maxR, 857, 18, '#fff', h.alignM);
    text(ctx, (p.resRate >= 0 ? '+' : '') + p.resRate.toFixed(1), h.maxR, 936, 18, '#fff', h.alignM);
    text(ctx, String(p.planets), h.planetsX + (p.team === 1 ? 0 : 0), 6, 30, COLORS[p.team], p.team === 1 ? 'right' : 'left');
    drawSprite(ctx, 'spr_select_circle', 0, h.sel, 795 + (p.selected - 1) * 46, h.flip, 1);
    drawSprite(ctx, 'spr_prod', p.prodState, h.prod, 994);
    const m = messages[p.team];
    if (m.t > 0) {
      m.t--;
      ctx.globalAlpha = Math.min(1, m.t / 30);
      text(ctx, m.text, h.info, 690, 26, m.color, 'center', 'middle');
      ctx.globalAlpha = 1;
    }
    if (p.ship) text(ctx, `${p.ship.def.name.replace('_', ' ').toUpperCase()}  HP ${Math.ceil(p.ship.hp)}`, h.info, 740, 18, COLORS[p.team], 'center', 'middle');
  }
  text(ctx, `/ ${GAME.winNumber}`, 960, 34, 13, '#aaa', 'center');
  drawMinimap(ctx, world);
  if (world.countdown) {
    const c = COLORS[world.countdown.team];
    text(ctx, String(world.countdown.count), 480, 420, 160, c, 'center', 'middle');
    text(ctx, String(world.countdown.count), 1440, 420, 160, c, 'center', 'middle');
  }
}

function drawMinimap(ctx, world) {
  const mx = 690, my = 818, mw = 540, mh = 180;
  const xr = mw / GAME.arenaWidth, yr = mh / GAME.arenaHeight;
  const mps = (SPRITES.spr_map_planet?.w || 87) - 10;
  ctx.save();
  ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  for (const p of world.planets) {
    const sc = (p.size * xr * 1.25) / mps;
    drawSprite(ctx, 'spr_map_planet', p.team, mx + p.x * xr, my + p.y * yr, sc, sc);
  }
  for (const s of world.ships) drawSprite(ctx, 'spr_map_ship', s.team - 1, mx + s.x * xr, my + s.y * yr);
  for (const p of world.pilots) {
    ctx.strokeStyle = COLORS[p.team];
    ctx.lineWidth = 1;
    ctx.strokeRect(mx + (p.x - 480) * xr, my + (p.y - 360) * yr, 960 * xr, 720 * yr);
    ctx.fillStyle = COLORS[p.team];
    ctx.fillRect(mx + p.x * xr - 2, my + p.y * yr - 2, 4, 4);
  }
  ctx.restore();
}

/** Full frame. @param {CanvasRenderingContext2D} ctx @param {World} world */
export function render(ctx, world) {
  ctx.clearRect(0, 0, W, H);
  const p1 = world.pilots[0], p2 = world.pilots[1];
  if (p1) drawView(ctx, world, p1, 0);
  if (p2) drawView(ctx, world, p2, GAME.viewWidth);
  drawDashboard(ctx, world);
}

export { text as drawText };
