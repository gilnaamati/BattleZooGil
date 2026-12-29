// @ts-check
// Renderer: couch split-screen (original dashboard art) and online full-screen view with its own HUD.
// Everything is drawn from a ViewModel (see viewmodel.js), so local and online games share this code.
import { ldx, ldy, pdist } from '../sim/gm.js?v=25bf874';
import { CAROUSEL_ORDER } from '../sim/data.js?v=25bf874';
import { SPRITES, drawSprite, teamSheet, silhouetteSheet } from './assets.js?v=25bf874';

/** @typedef {import('./viewmodel.js').ViewModel} ViewModel */
/** @typedef {import('./viewmodel.js').VPilot} VPilot */

export const W = 1920, H = 1080;
/** team colours. 0 = neutral, -1 = contested */
export const COLORS = { 1: '#00ffff', 2: '#ff0046', 3: '#ffd21e', 4: '#46e646', 5: '#ff8c1e', 6: '#b45cff', 7: '#ff6ec7', 8: '#e8e8e8', 0: '#3cdc3c', '-1': '#ffffff' };
export const TEAM_NAMES = { 1: 'Blue', 2: 'Red', 3: 'Yellow', 4: 'Green', 5: 'Orange', 6: 'Purple', 7: 'Pink', 8: 'White' };
const UI_GREEN = 'rgb(76,215,42)', UI_RED = 'rgb(217,38,37)';
const FONT = '"Courier New", ui-monospace, monospace';
const colorOf = (t) => COLORS[t] || '#fff';

/** soft round glow in a team colour (pre-rendered once per colour) */
const glowCache = new Map();
function glowSprite(color) {
  let c = glowCache.get(color);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, color); grad.addColorStop(0.45, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(color, c);
  }
  return c;
}

/** player aura: faint colour wash fading out to a slowly turning dotted edge */
function drawAura(ctx, p, r, own) {
  const col = colorOf(p.team);
  const t = performance.now() / 1000;
  ctx.save();
  ctx.globalAlpha = own ? 0.09 : 0.06;
  ctx.drawImage(glowSprite(col), p.x - r * 1.25, p.y - r * 1.25, r * 2.5, r * 2.5);
  ctx.globalAlpha = own ? 0.45 : 0.3;
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.setLineDash([3, 14]);
  ctx.lineDashOffset = -t * 12;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/** draw a 2-frame (blue/red) unit sprite for any team */
function unit(ctx, name, team, x, y, xs = 1, ys = 1, angle = 0, alpha = 1) {
  if (team === 1 || team === 2) drawSprite(ctx, name, Math.max(0, team - 1), x, y, xs, ys, angle, alpha);
  else drawSprite(ctx, teamSheet(name, team), 0, x, y, xs, ys, angle, alpha);
}

// ---------- client-side visual effects (explosion_graphic_1/2, obj_hit) ----------
const effects = [];
const rnd = Math.random;
const randColor = (base = 100) => `rgb(${base + rnd() * (255 - base) | 0},${base + rnd() * (255 - base) | 0},${base + rnd() * (255 - base) | 0})`;

/** @param {any[]} events */
export function addEffects(events) {
  for (const e of events) {
    if (e.type === 'explosion') {
      effects.push({ kind: 'shards', x: e.x, y: e.y, size: e.size, life: e.life, t: 0, vx: 0, vy: 0 });
      effects.push({ kind: 'burst', x: e.x, y: e.y, size: Math.max(10, e.size), life: 19, t: 0, vx: 0, vy: 0, dist: 100, s: 0 }); // 25 % longer than the original 15
    } else if (e.type === 'hit') {
      effects.push({ kind: 'shards', x: e.x, y: e.y, size: 20, life: 10, t: 0, vx: e.vx || 0, vy: e.vy || 0 });
    }
  }
}

export function stepEffects() {
  for (const f of effects) { f.t++; f.x += f.vx; f.y += f.vy; }
  for (let i = effects.length - 1; i >= 0; i--) if (effects[i].t >= effects[i].life) effects.splice(i, 1);
}
export function clearEffects() { effects.length = 0; }

/** @param {CanvasRenderingContext2D} ctx */
function drawEffect(ctx, f) {
  if (f.kind === 'shards') {
    if (!f.a || f.t % 4 === 0) { // re-shuffled every 4th frame (original: every 3rd) — 25 % slower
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
    f.s += 3.2; // spins 25 % slower than the original
    ctx.fillStyle = randColor();
    ctx.beginPath(); ctx.arc(f.x, f.y, f.dist / 4, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- starfield (obj_space), regenerated per arena size ----------
let stars = [], starsFor = '';
function ensureStars(vm) {
  const key = vm.W + 'x' + vm.H;
  if (key === starsFor) return;
  starsFor = key;
  stars = [];
  const n = Math.round((vm.W + 1600) * (vm.H + 1600) / 10000);
  for (let i = 0; i < n; i++) {
    stars.push({ x: rnd() * (vm.W + 1600) - 800, y: rnd() * (vm.H + 1600) - 800, o: rnd() * 0.3 + 0.08, c: randColor(), s: rnd() < 0.1 ? 2 : 1 });
  }
}

function healthbar(ctx, x, y, frac) {
  ctx.fillStyle = '#000';
  ctx.fillRect(x - 10, y + 15, 20, 3);
  ctx.fillStyle = frac > 0.5 ? '#0f0' : frac > 0.25 ? '#ff0' : '#f00';
  ctx.fillRect(x - 10, y + 15, 20 * Math.max(0, frac), 3);
}

/**
 * World view centred on `focus`, drawn into a port of the canvas.
 * @param {CanvasRenderingContext2D} ctx @param {ViewModel} vm
 * @param {{x:number,y:number}} focus
 * @param {{x:number,y:number,w:number,h:number,anchorY:number,zoom?:number,me?:number|null,keys?:string[]}} port zoom < 1 shows more of the world; me = whose aura is drawn brighter
 */
function drawView(ctx, vm, focus, port) {
  ensureStars(vm);
  const z = port.zoom || 1;
  const vw = port.w / z, vh = port.h / z;
  const camX = z === 1 ? Math.round(focus.x - port.w / 2) : focus.x - port.w / 2 / z;
  const camY = z === 1 ? Math.round(focus.y - port.anchorY) : focus.y - port.anchorY / z;
  ctx.save();
  ctx.beginPath();
  ctx.rect(port.x, port.y, port.w, port.h);
  ctx.clip();
  ctx.fillStyle = 'rgb(11,1,27)';
  ctx.fillRect(port.x, port.y, port.w, port.h);
  ctx.translate(port.x, port.y);
  if (z !== 1) ctx.scale(z, z);
  ctx.translate(-camX, -camY);
  const inView = (x, y, m) => x > camX - m && x < camX + vw + m && y > camY - m && y < camY + vh + m;

  for (const s of stars) {
    if (!inView(s.x, s.y, 2)) continue;
    ctx.globalAlpha = s.o + rnd() * 0.15;
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }
  ctx.globalAlpha = 1;
  const G = vm.cfg.game;
  // arena edge (rounded corners on random maps) and, dashed, the line where ships are lost
  const rr = (m, r) => {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-m, -m, vm.W + 2 * m, vm.H + 2 * m, Math.max(0, r + m)); else ctx.rect(-m, -m, vm.W + 2 * m, vm.H + 2 * m);
  };
  ctx.strokeStyle = 'rgba(140,110,230,0.35)';
  ctx.lineWidth = 3;
  rr(0, vm.cornerR || 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,80,200,0.2)';
  ctx.setLineDash([20, 20]);
  rr(G.roomMinWrap, vm.cornerR || 0); ctx.stroke();
  ctx.setLineDash([]);

  // planets (depth 200)
  for (const p of vm.planets) {
    if (!inView(p.x, p.y, p.size)) continue;
    const sc = p.size / G.planetSpriteSize;
    drawSprite(ctx, 'spr_planet_purple2', p.frame, p.x, p.y, sc, sc, p.angle);
    if (p.team) {
      ctx.strokeStyle = colorOf(p.team);
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2 + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if ((p.genCount ?? -1) > 0) drawGenSpots(ctx, vm, p);
  }

  // projectiles (depth 101)
  for (const b of vm.projectiles) {
    if (!inView(b.x, b.y, 700)) continue;
    if (b.def.type === 'laser') drawLaser(ctx, b);
    else unit(ctx, b.def.sprite, b.team, b.x, b.y, 1, 1, b.direction);
  }

  // structures (depth 100)
  const now = performance.now();
  // one-button build: a building someone is changing shows as what it's becoming (drawn with the pilots below)
  const changing = new Set();
  for (const p of vm.pilots) if (p.car && p.car.pend >= 0 && p.car.target) changing.add(p.car.target);
  for (const s of vm.structures) {
    if (!inView(s.x, s.y, 80)) continue;
    if (s.id != null && changing.has(s.id)) continue;
    unit(ctx, s.def.sprite, s.team, s.x, s.y, 1, 1, s.angle, s.powered === false ? 0.4 : s.active ? 1 : 0.55);
    if (s.powered === false) noPowerIcon(ctx, s);
    if (s.def.isGun) unit(ctx, 'spr_gun_mount', s.team, s.x + ldx(20, s.angle), s.y + ldy(20, s.angle), 1, 1, s.gunDir);
    structureBars(ctx, s);
    if (s.def.name === 'generator' && s.def.supply > 0 && s.id != null) powerTick(s, now);
  }
  drawPowerTexts(ctx, now);

  // build ranges + ghost building for every pilot standing on a planet
  for (const p of vm.pilots) {
    if (p.onShip || !inView(p.x, p.y, 100)) continue;
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    for (const s of vm.structures) {
      if (pdist(s.x, s.y, p.x, p.y) < 90) { ctx.beginPath(); ctx.arc(s.x, s.y, G.structureRadius, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (p.wrecking) drawWreckBeams(ctx, vm, p);
    if (vm.cfg.game.buildMode === 'carousel') {
      const c = p.car;
      if (c && c.at) {
        const pulse = 0.55 + 0.25 * Math.sin(performance.now() / 180);
        if (c.pend >= 0) { // unfinished: what the spot will become when the pilot steps off
          const d = vm.cfg.buildings[c.pend];
          unit(ctx, d.sprite, p.team, c.x, c.y, 1, 1, c.angle, pulse);
          ctx.save();
          ctx.strokeStyle = colorOf(p.team); ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -performance.now() / 40;
          ctx.globalAlpha = 0.8;
          ctx.beginPath(); ctx.arc(c.x, c.y, 34, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        } else if (c.next >= 0 && !c.target && p.team === port.me) {
          drawSprite(ctx, silhouetteSheet(vm.cfg.buildings[c.next].sprite), 0, c.x, c.y, 1, 1, c.angle, 0.25 + 0.12 * Math.sin(performance.now() / 220));
        }
        if (c.down > 0) { // demolish / drop / wreck progress around the spot
          ctx.save();
          ctx.strokeStyle = c.downKind === 'wreck' ? '#ff4d4d' : c.downKind === 'cancel' ? '#aab' : '#ffa53a';
          ctx.lineWidth = 6; ctx.globalAlpha = 0.9;
          ctx.beginPath(); ctx.arc(c.x, c.y, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.down); ctx.stroke();
          ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(c.x, c.y, 44, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
    } else if (vm.cfg.game.buildMode === 'tree') {
      // build-tree mode: a pale silhouette on the free spot; a pulsing ring around the own building you stand on
      const t = p.tree;
      if (p.ghost && t && t[0] >= 0) {
        const pulse = 0.32 + 0.14 * Math.sin(performance.now() / 220);
        drawSprite(ctx, silhouetteSheet(vm.cfg.buildings[t[0]].sprite), 0, p.ghost.x, p.ghost.y, 1, 1, p.ghost.angle, pulse);
      } else if (t && t[5] && p.team === port.me) {
        const s = nearestStructure(vm, p);
        if (s) {
          ctx.save();
          ctx.strokeStyle = colorOf(p.team); ctx.lineWidth = 3;
          ctx.globalAlpha = 0.45 + 0.3 * Math.sin(performance.now() / 220);
          ctx.beginPath(); ctx.arc(s.x, s.y, 46, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }
    } else if (p.ghost) {
      // classic: on a generator spot the build button always builds a generator
      const def = genSpotAt(vm, p.ghost.x, p.ghost.y) ? vm.cfg.buildings.find((b) => b.name === 'generator') : vm.cfg.buildings[p.selected - 1];
      unit(ctx, (def || vm.cfg.buildings[p.selected - 1]).sprite, p.team, p.ghost.x, p.ghost.y, 1, 1, p.ghost.angle, 0.3);
    }
  }

  // calling a ship: a line from the pilot to the ship that's coming; where the jetpack would push
  for (const p of vm.pilots) {
    if (p.onShip || !inView(p.x, p.y, 1600)) continue;
    const cs = p.callShip ? vm.ships.find((s) => s.id === p.callShip) : null;
    if (cs) {
      ctx.save();
      ctx.strokeStyle = colorOf(p.team); ctx.globalAlpha = 0.8; ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]); ctx.lineDashOffset = -performance.now() / 25;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(cs.x, cs.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(cs.x, cs.y, cs.def.radius + 14, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if ((p.jetAim ?? -1) >= 0 && (p.jetpack ?? -1) < 0 && p.state !== 'on_planet') {
      // small chevron: where the jetpack would push if fired now
      const a = p.jetAim, cx = p.x + ldx(42, a), cy = p.y + ldy(42, a);
      ctx.save();
      ctx.globalAlpha = 0.55; ctx.strokeStyle = '#ffd21e'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + ldx(9, a + 140), cy + ldy(9, a + 140)); ctx.lineTo(cx, cy); ctx.lineTo(cx + ldx(9, a - 140), cy + ldy(9, a - 140));
      ctx.stroke();
      ctx.restore();
    }
  }

  // pilots (depth 0)
  for (const p of vm.pilots) {
    if (p.onShip || !inView(p.x, p.y, 60)) continue;
    const base = { run: 'spr_bunny_run', stand: 'spr_bunny_stand', jump: 'spr_bunny_jumping', drop: 'spr_bunny_drop' }[p.anim] || 'spr_bunny_drop';
    const sheet = p.team === 2 ? base + '_red' : teamSheet(base, p.team);
    if (p.jetpack !== undefined && p.jetpack >= 0) {
      // jetpack flame, pointing away from the push direction
      const fl = 18 + rnd() * 14, back = p.jetpack + 180;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      /** @type {{len:number,w:number,col:string}[]} */
      const flames = [{ len: fl, w: 9, col: 'rgba(255,120,20,0.85)' }, { len: fl * 0.6, w: 5, col: 'rgba(255,240,120,0.95)' }];
      for (const { len, w, col } of flames) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(p.x + ldx(w, back + 90), p.y + ldy(w, back + 90));
        ctx.lineTo(p.x + ldx(len + 10, back), p.y + ldy(len + 10, back));
        ctx.lineTo(p.x + ldx(w, back - 90), p.y + ldy(w, back - 90));
        ctx.fill();
      }
      ctx.restore();
    }
    drawSprite(ctx, sheet, p.animFrame, p.x, p.y, p.facing, 1, p.imageAngle);
    ctx.fillStyle = colorOf(p.team);
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(p.name || 'P' + p.team, p.x + ldx(48, p.imageAngle + 90), p.y + ldy(48, p.imageAngle + 90) + 5);
    if (p.team === port.me) {
      if (vm.cfg.game.buildMode === 'tree') drawTreeOptions(ctx, vm, p, port.keys || TREE_KEYS.online);
      else if (vm.cfg.game.buildMode === 'carousel') drawCarousel(ctx, vm, p, port.keys || TREE_KEYS.online);
      else drawBuildWheel(ctx, vm, p);
    }
  }

  // explosions
  for (const f of effects) if (inView(f.x, f.y, 200)) drawEffect(ctx, f);

  // player auras (under the ships)
  const auraR = G.auraRadius;
  if (auraR > 0) for (const p of vm.pilots) if (inView(p.x, p.y, auraR)) drawAura(ctx, p, auraR, p.team === port.me);

  // ships (depth -10)
  const pulse = 0.7 + 0.3 * Math.sin(performance.now() / 260);
  for (const s of vm.ships) {
    if (!inView(s.x, s.y, 80)) continue;
    if (s.aura) {
      // boosted by its pilot's aura: soft pulsing glow under the ship
      const gr = s.def.radius * 2.6;
      ctx.globalAlpha = 0.55 * pulse;
      ctx.drawImage(glowSprite(colorOf(s.team)), s.x - gr, s.y - gr, gr * 2, gr * 2);
      ctx.globalAlpha = 1;
    }
    const a = ((s.angle % 360) + 360) % 360;
    const flip = a > 90 && a < 270 ? -1 : 1;
    const charging = (s.charge ?? -1) >= 0 && s.def.sprite === 'spr_bird';
    if (charging) drawCharge(ctx, s, flip);
    else unit(ctx, s.def.sprite, s.team, s.x, s.y, 1, flip, s.angle);
    if (s.hp < s.def.hp * 0.9) healthbar(ctx, s.x, s.y, s.hp / s.def.hp);
    if (s.pilotTeam) {
      ctx.strokeStyle = colorOf(s.pilotTeam);
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.def.radius + 14, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (s.def.name === 'octo_ship') {
      ctx.fillStyle = s.loaded ? '#0f0' : '#f00';
      ctx.beginPath(); ctx.arc(s.x, s.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // nebulae, drawn over the ships: ships inside are hard to see
  drawNebulae(ctx, vm.nebulae, inView);
  ctx.restore();
}

/**
 * Bars across the foot of a building, just under it so they don't cover it: its own production bar (factories:
 * green = full speed, yellow = half, red = stopped) and, only when damaged, a red health bar in 10 sections.
 */
function structureBars(ctx, s) {
  const prog = s.def.buildUnit ? Math.max(0, Math.min(1, s.clock ?? 0)) : -1;
  const hurt = s.hp < s.def.hp * 0.999;
  if (prog < 0 && !hurt) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(-(s.angle - 90) * Math.PI / 180); // building frame: -y = away from the planet
  const w = 34;
  if (prog >= 0) {
    const col = !s.active ? UI_RED : s.prodFactor === 2 ? '#ffd21e' : '#3cdc3c';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-w / 2 - 1, 1, w + 2, 6);
    ctx.fillStyle = col;
    ctx.fillRect(-w / 2, 2, w * prog, 4);
  }
  if (hurt) {
    const y = prog >= 0 ? 8 : 1, n = 10, gap = 1, sw = (w - gap * (n - 1)) / n;
    const frac = Math.max(0, s.hp / s.def.hp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(-w / 2 - 1, y, w + 2, 6);
    for (let i = 0; i < n; i++) {
      const fill = Math.max(0, Math.min(1, frac * n - i)); // a section can be partly full
      if (fill <= 0) break;
      ctx.fillStyle = '#ff3b3b';
      ctx.fillRect(-w / 2 + i * (sw + gap), y + 1, sw * fill, 4);
    }
  }
  ctx.restore();
}

/** floating "+3⚡" texts rising from power generators, once a second each */
const powerLast = new Map();
/** @type {{x:number,y:number,a:number,t0:number,v:number}[]} */
const powerTexts = [];
function powerTick(s, now) {
  const key = Math.floor((now + ((s.id * 397) % 2000)) / 2000); // every other second
  if (powerLast.get(s.id) === key) return;
  const first = !powerLast.has(s.id);
  powerLast.set(s.id, key);
  if (!first && powerTexts.length < 200) powerTexts.push({ x: s.x, y: s.y, a: s.angle, t0: now, v: s.def.supply });
}
function drawPowerTexts(ctx, now) {
  const LIFE = 1300;
  for (let i = powerTexts.length - 1; i >= 0; i--) {
    const f = powerTexts[i], p = (now - f.t0) / LIFE;
    if (p >= 1) { powerTexts.splice(i, 1); continue; }
    const d = 46 + 46 * p;
    const x = f.x + ldx(d, f.a), y = f.y + ldy(d, f.a);
    ctx.save();
    ctx.globalAlpha = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
    const tw = textW(ctx, `+${f.v}`, x - 10, y - 8, 15, '#fff');
    bolt(ctx, tw + 2, y - 7, 13, '#fff');
    ctx.restore();
  }
}

/**
 * A bird charging its shot: open mouth with a pulsing glow inside, and a ring that shrinks towards the bird — the
 * shot goes off when the ring is smaller than the bird.
 */
function drawCharge(ctx, s, flip) {
  const c = s.charge, now = performance.now();
  // the ring: from far out down to the bird's size
  const rb = s.def.radius + 8, r = rb + (130 - rb) * (1 - c);
  ctx.save();
  ctx.strokeStyle = colorOf(s.team);
  ctx.globalAlpha = 0.25 + 0.55 * c;
  ctx.lineWidth = 2 + 3 * c;
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 0.08 + 0.12 * c;
  ctx.drawImage(glowSprite(colorOf(s.team)), s.x - r, s.y - r, r * 2, r * 2);
  ctx.restore();
  unit(ctx, 'spr_bird_open', s.team, s.x, s.y, 1, flip, s.angle);
  // pulsing glow in the mouth (sprite point 21,10 from the origin)
  const ar = s.angle * Math.PI / 180, lx = 21, ly = 10 * flip;
  const mx = s.x + lx * Math.cos(ar) + ly * Math.sin(ar), my = s.y - lx * Math.sin(ar) + ly * Math.cos(ar);
  const gr = (5 + 4 * c) * (0.8 + 0.25 * Math.sin(now / (110 - 60 * c)));
  ctx.save();
  ctx.globalAlpha = 0.6 + 0.4 * c;
  ctx.drawImage(glowSprite('#ffe27a'), mx - gr * 2, my - gr * 2, gr * 4, gr * 4);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#fff6c8';
  ctx.beginPath(); ctx.arc(mx, my, gr * 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---------- build wheel: shown around your pilot for a moment when you scroll the building selection ----------
const WHEEL_SHOW_MS = 1700, WHEEL_FADE_MS = 400, WHEEL_ICON = 0.8, WHEEL_RING = 42;
/** per team: last selection, when it changed, and the wheel's current (animated) position */
const wheelState = new Map();

/**
 * The buildings sit around the pilot like the numbers on a clock; the pointer and a selection ring stay at the clock
 * hour set by buildWheelPointer, and the wheel turns so the selected building sits in the ring.
 * @param {CanvasRenderingContext2D} ctx @param {ViewModel} vm @param {VPilot} p
 */
/** enemy (and neutral) buildings within wreck reach of a pilot */
function wreckable(vm, p) {
  const g = vm.cfg.game;
  if (!g.pilotWreck || p.state !== 'on_planet' || p.onShip) return [];
  const side = (t) => vm.sides?.[t] ?? t;
  const r = g.wreckRadius ?? 60;
  return vm.structures.filter((s) => s.team !== p.team && !(s.team > 0 && side(s.team) === side(p.team)) && pdist(s.x, s.y, p.x, p.y) <= r);
}

/** the classic ghost sits on one of the pilot's own buildings (= building would change it) */
function ghostChanges(vm, p) {
  return !!p.ghost && vm.structures.some((s) => s.team === p.team && Math.abs(s.x - p.ghost.x) < 3 && Math.abs(s.y - p.ghost.y) < 3);
}

/** a pilot wrecking: crackling red beams from the pilot into the enemy buildings next to it */
function drawWreckBeams(ctx, vm, p) {
  const t = performance.now();
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of wreckable(vm, p)) {
    for (let k = 0; k < 2; k++) {
      ctx.strokeStyle = k ? 'rgba(255,240,200,0.9)' : 'rgba(255,60,40,0.75)';
      ctx.lineWidth = k ? 1.5 : 4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      const n = 6;
      for (let i = 1; i < n; i++) {
        const f = i / n, j = Math.sin(t / 37 + i * 2.1 + s.x) * 7;
        const dx = s.x - p.x, dy = s.y - p.y, L = Math.hypot(dx, dy) || 1;
        ctx.lineTo(p.x + dx * f - (dy / L) * j, p.y + dy * f + (dx / L) * j);
      }
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** generator spots of a planet: a yellow band along the surface, a bolt on every free one */
function drawGenSpots(ctx, vm, p) {
  const n = Math.max(1, Math.round(p.maxBuilding || 1)), arc = 360 / (p.maxBuilding || 1);
  const r = p.size / 2;
  const a1 = p.angle + p.genStart * arc - arc / 2, a2 = p.angle + (p.genStart + p.genCount - 1) * arc + arc / 2;
  ctx.save();
  ctx.strokeStyle = '#ffd21e'; ctx.globalAlpha = 0.45; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(p.x, p.y, r + 2, -a2 * Math.PI / 180, -a1 * Math.PI / 180); ctx.stroke();
  ctx.globalAlpha = 0.8;
  for (let j = 0; j < p.genCount; j++) {
    const k = (p.genStart + j) % n, a = p.angle + k * arc;
    const x = p.x + ldx(r, a), y = p.y + ldy(r, a);
    let taken = false;
    for (const s of vm.structures) if (Math.abs(s.x - x) < 20 && Math.abs(s.y - y) < 20) { taken = true; break; }
    if (!taken) text(ctx, '⚡', p.x + ldx(r + 16, a), p.y + ldy(r + 16, a), 16, '#ffd21e', 'center', 'middle');
  }
  ctx.restore();
}

/** is (x, y) — a spot on a planet's surface — a generator spot? */
function genSpotAt(vm, x, y) {
  if (vm.cfg.game.genMode !== 'spots') return false;
  for (const p of vm.planets) {
    if ((p.genCount ?? -1) <= 0 || Math.abs(pdist(p.x, p.y, x, y) - p.size / 2) > 6) continue;
    const n = Math.max(1, Math.round(p.maxBuilding || 1)), arc = 360 / (p.maxBuilding || 1);
    const ang = Math.atan2(-(y - p.y), x - p.x) * 180 / Math.PI;
    const k = ((Math.round((ang - p.angle) / arc) % n) + n) % n;
    return ((k - p.genStart) % n + n) % n < p.genCount;
  }
  return false;
}

/** a building switched off because its planet has no generator of its side: a crossed-out bolt above it */
function noPowerIcon(ctx, s) {
  const x = s.x + ldx(52, s.angle), y = s.y + ldy(52, s.angle);
  text(ctx, '⚡', x, y, 18, 'rgba(255,90,90,0.9)', 'center', 'middle');
  ctx.save();
  ctx.strokeStyle = 'rgba(255,90,90,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 9, y + 9); ctx.lineTo(x + 9, y - 9); ctx.stroke();
  ctx.restore();
}

/**
 * One-button build: above the pilot, the buildings this spot can become (round and round), the one a press would
 * pick / the unfinished one lit, prices (red = can't afford, skipped), the build key; a line on what happens next.
 */
function drawCarousel(ctx, vm, p, keys) {
  const c = p.car;
  if (!c || !c.at || p.state !== 'on_planet' || p.onShip) return;
  const B = vm.cfg.buildings, spots = vm.cfg.game.genMode === 'spots';
  const names = c.gen ? ['generator'] : CAROUSEL_ORDER.filter((n) => !(spots && n === 'generator'));
  const list = names.map((n) => B.findIndex((b) => b.name === n)).filter((i) => i >= 0);
  const target = c.target ? vm.structures.find((s) => s.id === c.target) : null;
  const lit = c.pend >= 0 ? c.pend : target ? B.indexOf(target.def) : c.next;
  const cw = 58, gap = 6, ch = 62;
  const total = list.length * cw + (list.length - 1) * gap + 34;
  const up = p.imageAngle + 90;
  const ext = Math.abs(Math.cos(up * Math.PI / 180)) * total / 2 + Math.abs(Math.sin(up * Math.PI / 180)) * (ch / 2 + 22);
  const dist = 70 + ext;
  const cx = p.x + ldx(dist, up), cy = p.y + ldy(dist, up);
  const x0 = cx - total / 2, y0 = cy - ch / 2;
  ctx.save();
  // the build key
  ctx.fillStyle = c.flash ? UI_RED : colorOf(p.team);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0, y0 + ch / 2 - 13, 26, 26, 5); else ctx.rect(x0, y0 + ch / 2 - 13, 26, 26);
  ctx.fill();
  text(ctx, keys[0], x0 + 13, y0 + ch / 2, 16, '#000', 'center', 'middle');
  list.forEach((i, j) => {
    const b = B[i], x = x0 + 34 + j * (cw + gap);
    const free = target && target.def === b;
    const cost = free ? 0 : p.costs?.[i] ?? b.cost;
    const ok = p.res >= cost;
    const on = i === lit;
    ctx.globalAlpha = on ? 0.95 : 0.7;
    ctx.fillStyle = on ? 'rgba(20,24,60,0.95)' : 'rgba(6,8,20,0.75)';
    ctx.strokeStyle = on ? colorOf(p.team) : 'rgba(120,130,170,0.5)';
    ctx.lineWidth = on ? 3 : 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y0, cw, ch, 7); else ctx.rect(x, y0, cw, ch);
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = ok ? 1 : 0.35;
    unit(ctx, b.sprite, p.team, x + cw / 2, y0 + 25, 0.45, 0.45, 0);
    ctx.globalAlpha = 1;
    text(ctx, free ? 'here' : String(cost), x + cw / 2, y0 + ch - 10, 13, free ? '#9cf' : ok ? '#fff' : UI_RED, 'center', 'middle');
  });
  let line = '';
  if (p.wrecking) line = 'wrecking the enemy building (uses energy)…';
  else if (c.downKind === 'demolish') line = 'taking your building down (no refund)…';
  else if (c.downKind === 'cancel') line = 'dropping the change…';
  else if (c.foe) line = `enemy building: hold ${keys[0]} to wreck it (uses energy)`;
  else if (c.pend >= 0 && p.res < c.cost) line = `need ${c.cost} — stepping off now ${target ? 'keeps it as it is' : 'builds nothing'} · ${keys[0]} / ↑↓ other`;
  else if (c.pend >= 0) line = target ? `step off: change to ${short(B[c.pend])} for ${c.cost} · ${keys[0]} / ↑↓ other · hold ↓ drop` : `step off: build for ${c.cost} · ${keys[0]} / ↑↓ change · hold ↓ drop`;
  else if (target) line = `${keys[0]}: change it (pay the difference if dearer) · hold ↓: take it down`;
  else if (c.next < 0) line = 'not enough energy';
  else line = `${keys[0]}: build ${short(B[c.next])} · hold ${keys[0]} + run: build along the way`;
  text(ctx, line, cx, y0 + ch + 14, 13, c.downKind === 'wreck' || c.foe ? '#ff8a8a' : '#ffd21e', 'center', 'middle');
  ctx.restore();
}

/** the key letters for build option A / B (A = shoot key, B = jump key) */
export const TREE_KEYS = { online: ['X', 'Z'], p1: ['F', 'G'], p2: ['L', 'K'] };

/** own building of this pilot's team closest to them (the one the tree options act on) */
function nearestStructure(vm, p) {
  let best = null, bd = vm.cfg.game.structureRadius + 1;
  for (const s of vm.structures) {
    if (s.team !== p.team) continue;
    const d = pdist(s.x, s.y, p.x, p.y);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

/**
 * Build-tree mode: the two things the build keys would make here, floating above the pilot (screen-upright),
 * each with its key letter, icon and cost (red = can't afford); "↓ sell +N" when standing on an own building.
 */
function drawTreeOptions(ctx, vm, p, keys) {
  const t = p.tree;
  if (!t || p.state !== 'on_planet' || p.onShip) return;
  const B = vm.cfg.buildings;
  const up = p.imageAngle + 90;
  const opts = [0, 1].filter((k) => t[k] >= 0);
  const cw = 96, ch = 64, gap = 10;
  const total = Math.max(cw, opts.length * cw + (opts.length - 1) * gap);
  // far enough "above" the pilot (away from the planet) that the upright cards clear the pilot and its name
  const ext = Math.abs(Math.cos(up * Math.PI / 180)) * total / 2 + Math.abs(Math.sin(up * Math.PI / 180)) * (ch / 2 + (t[5] ? 26 : 0));
  const dist = 66 + ext;
  const cx = p.x + ldx(dist, up), cy = p.y + ldy(dist, up);
  ctx.save();
  opts.forEach((k, j) => {
    const b = B[t[k]], cost = t[2 + k], ok = p.res >= cost;
    const x = cx - total / 2 + j * (cw + gap), y = cy - ch / 2;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(6,8,20,0.8)';
    ctx.strokeStyle = ok ? colorOf(p.team) : 'rgba(150,150,170,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, cw, ch, 8); else ctx.rect(x, y, cw, ch);
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = ok ? 1 : 0.5;
    unit(ctx, b.sprite, p.team, x + 30, y + 30, 0.55, 0.55, 0);
    // key letter
    ctx.globalAlpha = 1;
    ctx.fillStyle = ok ? colorOf(p.team) : '#556';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + cw - 30, y + 6, 24, 24, 5); else ctx.rect(x + cw - 30, y + 6, 24, 24);
    ctx.fill();
    text(ctx, keys[k], x + cw - 18, y + 19, 16, '#000', 'center', 'middle');
    text(ctx, String(cost), x + cw - 18, y + 46, 15, ok ? '#fff' : UI_RED, 'center', 'middle');
    text(ctx, short(b), x + 30, y + ch - 8, 11, '#ccd', 'center', 'middle');
  });
  if (t[5]) {
    const sy = opts.length ? cy + ch / 2 + 16 : cy;
    text(ctx, `↓ sell +${t[4]}`, cx, sy, 15, '#ffd21e', 'center', 'middle');
  }
  ctx.restore();
}

/** Build-tree mode overview (Space): the whole tree with costs and keys, drawn centred at (cx, y). */
export function drawBuildTree(ctx, vm, cx, y, keys = TREE_KEYS.online, res = Infinity, note = '') {
  const B = vm.cfg.buildings;
  const byName = (n) => B.find((b) => b.name === n);
  const ROOT = ['generator', 'eye_factory'];
  const KIDS = { generator: ['turret', 'octo_factory'], eye_factory: ['dog_factory', 'bird_factory'] };
  const w = 680, h = 340, x = cx - w / 2;
  panel(ctx, x, y, w, h, 0.9);
  text(ctx, 'BUILD TREE', cx, y + 24, 22, '#fff', 'center', 'middle');
  text(ctx, `empty spot: ${keys[0]} / ${keys[1]} builds · on your building: ${keys[0]} / ${keys[1]} upgrades, ↓ sells (half back) · Space closes`,
    cx, y + 52, 12, '#aab', 'center', 'middle');
  if (note) text(ctx, note, cx, y + 70, 12, '#ffd21e', 'center', 'middle');
  const node = (b, nx, ny, key) => {
    panel(ctx, nx - 62, ny - 42, 124, 84, 0.85);
    unit(ctx, b.sprite, 1, nx - 26, ny - 6, 0.6, 0.6, 0);
    ctx.fillStyle = '#ffd21e';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(nx + 14, ny - 34, 24, 24, 5); else ctx.rect(nx + 14, ny - 34, 24, 24);
    ctx.fill();
    text(ctx, key, nx + 26, ny - 21, 15, '#000', 'center', 'middle');
    text(ctx, String(b.cost), nx + 26, ny + 6, 16, res >= b.cost ? '#fff' : UI_RED, 'center', 'middle');
    text(ctx, b.label, nx, ny + 30, 12, '#ccd', 'center', 'middle');
  };
  ROOT.forEach((rn, i) => {
    const rb = byName(rn);
    if (!rb) return;
    const rx = cx + (i ? 1 : -1) * 160, ry = y + 140;
    KIDS[rn].forEach((kn, j) => {
      const kb = byName(kn);
      if (!kb) return;
      const kx = rx + (j ? 1 : -1) * 72, ky = y + 272;
      ctx.strokeStyle = 'rgba(200,210,255,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(rx, ry + 42); ctx.lineTo(kx, ky - 42); ctx.stroke();
      node(kb, kx, ky, keys[j]);
    });
    node(rb, rx, ry, keys[i]);
  });
}

/** F2 (testing): the building display style for this browser, over the parameter */
let menuStyleOverride = /** @type {string|null} */ (null);
const MENU_STYLES = ['row', 'column', 'ring'];
/** F2: next style (row → column → ring → row); returns it */
export function cycleMenuStyle(vm) {
  const cur = menuStyleOverride || vm?.cfg?.game?.buildMenuStyle || 'row';
  menuStyleOverride = MENU_STYLES[(MENU_STYLES.indexOf(cur) + 1) % MENU_STYLES.length];
  return menuStyleOverride;
}

/**
 * Building choice as a row above the pilot (or a column beside it): every building with its price, the selected
 * one lit (red = can't afford); while build / Up / Down is held the next one fills up as the choice moves on. Under
 * it the selected building's name, price and power, the energy reserves and the production state building it
 * would leave you in.
 */
function drawBuildStrip(ctx, vm, p, order, alpha, vertical) {
  const B = vm.cfg.buildings, n = order.length;
  const cw = 54, ch = 58, gap = 6, ICON = 0.42;
  const W = vertical ? cw : n * cw + (n - 1) * gap, H = vertical ? n * ch + (n - 1) * gap : ch;
  const infoW = vertical ? 250 : Math.max(W, 250), infoH = 66;
  // the whole block (cards + info) floats "above" the pilot, away from the planet, screen-upright, just far enough
  // that it doesn't cover the pilot: a row with the info under it, or a column with the info beside it
  const totW = vertical ? cw + 8 + infoW : Math.max(W, infoW), totH = vertical ? Math.max(H, infoH) : H + 6 + infoH;
  let up = p.imageAngle + 90;
  if (vertical) { const hx = Math.cos(up * Math.PI / 180); up = hx < -0.2 ? 180 : 0; } // a column sits to the side (away from the planet)
  const ux = Math.cos(up * Math.PI / 180), uy = -Math.sin(up * Math.PI / 180);
  const clear = 58;
  let t = 0;
  for (; t < 600; t += 4) { // the nearest point of the block must be `clear` px from the pilot
    const cx = p.x + ux * t, cy = p.y + uy * t;
    const dx = Math.max(0, Math.abs(p.x - cx) - totW / 2), dy = Math.max(0, Math.abs(p.y - cy) - totH / 2);
    if (dx * dx + dy * dy >= clear * clear) break;
  }
  const bx0 = p.x + ux * t - totW / 2, by0 = p.y + uy * t - totH / 2;
  let x0, y0, ix, iy;
  if (vertical && ux < 0) { x0 = bx0 + totW - cw; y0 = by0 + (totH - H) / 2; ix = bx0; iy = by0 + (totH - infoH) / 2; } // on the left: info outside
  else if (vertical) { x0 = bx0; y0 = by0 + (totH - H) / 2; ix = bx0 + cw + 8; iy = by0 + (totH - infoH) / 2; }
  else { x0 = bx0 + (totW - W) / 2; y0 = by0; ix = bx0 + (totW - infoW) / 2; iy = by0 + H + 6; }
  const selIdx = order.indexOf(p.selected);
  const nextIdx = p.hold != null && p.hold !== 0 ? (selIdx + (p.hold > 0 ? 1 : -1) + n) % n : -1;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const b = B[order[i] - 1];
    const x = vertical ? x0 : x0 + i * (cw + gap), y = vertical ? y0 + i * (ch + gap) : y0;
    const cost = p.costs?.[order[i] - 1] ?? b.cost;
    const ok = p.res >= cost, on = i === selIdx;
    ctx.globalAlpha = (on ? 0.95 : 0.72) * alpha;
    ctx.fillStyle = on ? 'rgba(20,24,60,0.95)' : 'rgba(6,8,20,0.72)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, cw, ch, 7); else ctx.rect(x, y, cw, ch);
    ctx.fill();
    if (i === nextIdx) { // hold: the next one fills up from the bottom
      const f = Math.min(1, Math.abs(p.hold));
      ctx.globalAlpha = 0.35 * alpha;
      ctx.fillStyle = colorOf(p.team);
      ctx.fillRect(x + 2, y + ch - 2 - (ch - 4) * f, cw - 4, (ch - 4) * f);
    }
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = on ? (ok ? colorOf(p.team) : UI_RED) : 'rgba(120,130,170,0.45)';
    ctx.lineWidth = on ? 3 : 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, cw, ch, 7); else ctx.rect(x, y, cw, ch);
    ctx.stroke();
    ctx.globalAlpha = (on ? 1 : 0.6) * (ok ? 1 : 0.45) * alpha;
    unit(ctx, b.sprite, p.team, x + cw / 2, y + 24 + 30 * ICON, ICON, ICON, 90);
    ctx.globalAlpha = alpha;
    text(ctx, String(cost), x + cw / 2, y + ch - 9, 13, ok ? (on ? '#fff' : '#ccd') : UI_RED, 'center', 'middle');
  }
  // info: the selected building, energy, power
  const sel = B[p.selected - 1];
  const selCost = p.costs?.[p.selected - 1] ?? sel.cost;
  const supply = Math.max(0, p.resSupply), demand = Math.max(0, -p.resUsage);
  const sAfter = supply + Math.max(0, sel.supply), dAfter = demand + Math.max(0, -sel.supply);
  const after = sAfter < dAfter / 2 ? 2 : sAfter < dAfter ? 1 : 0;
  ctx.globalAlpha = 0.9 * alpha;
  ctx.fillStyle = 'rgba(6,4,26,0.85)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(ix, iy, infoW, infoH, 7); else ctx.rect(ix, iy, infoW, infoH);
  ctx.fill();
  ctx.globalAlpha = alpha;
  const okSel = p.res >= selCost;
  text(ctx, `${sel.label}  -${selCost}⚡${sel.supply ? `  ${sel.supply > 0 ? '+' : ''}${sel.supply}/s` : ''}`, ix + infoW / 2, iy + 12, 13, okSel ? '#fff' : '#ff6b6b', 'center', 'middle');
  // energy reserves: a bar and the numbers
  const bx = ix + 8, bw = infoW - 16;
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(bx, iy + 24, bw, 6);
  ctx.fillStyle = '#ffd21e'; ctx.fillRect(bx, iy + 24, bw * Math.min(1, p.res / Math.max(1, p.resMax)), 6);
  text(ctx, `⚡ ${Math.floor(p.res)} / ${Math.round(p.resMax)}`, bx, iy + 41, 12, '#ffd21e', 'left', 'middle');
  // power: generators (green) vs what the factories need (red) — the selected building's share pulses — and the
  // production state building it would leave you in
  const [st, c] = after === 2 ? ['→ STOPS', UI_RED] : after === 1 ? ['→ HALF', '#ffd21e'] : ['full ✓', UI_GREEN];
  text(ctx, `power ${sAfter}/${dAfter} ${st}`, ix + infoW - 8, iy + 41, 12, c, 'right', 'middle');
  const sc = Math.max(sAfter, dAfter, 6), part = (v) => bw * Math.min(1, Math.max(0, v) / sc);
  ctx.fillStyle = UI_GREEN; ctx.fillRect(bx, iy + 53, part(supply), 3);
  ctx.fillStyle = UI_RED; ctx.fillRect(bx, iy + 58, part(demand), 3);
  ctx.globalAlpha = (0.45 + 0.35 * Math.sin(performance.now() / 160)) * alpha;
  ctx.fillStyle = UI_GREEN; ctx.fillRect(bx + part(supply), iy + 53, part(sAfter) - part(supply), 3);
  ctx.fillStyle = UI_RED; ctx.fillRect(bx + part(demand), iy + 58, part(dAfter) - part(demand), 3);
  ctx.globalAlpha = alpha;
  ctx.restore();
}

function drawBuildWheel(ctx, vm, p) {
  // generator spots: no generator in the menu (the build button builds one on a generator spot anyway)
  const order = vm.cfg.game.genMode === 'spots' ? vm.menuOrder.filter((m) => vm.cfg.buildings[m - 1]?.name !== 'generator') : vm.menuOrder;
  const n = order.length;
  const now = performance.now();
  const WHEEL_R = vm.cfg.game.buildWheelRadius ?? 128; // buildings
  const GR = vm.cfg.game.powerWheelRadius ?? 215; // power + energy gauge
  let st = wheelState.get(p.team);
  if (!st) { st = { sel: p.selected, at: -1e9, pos: order.indexOf(p.selected), arrow: 0 }; wheelState.set(p.team, st); }
  const holding = p.hold != null;
  if (st.sel !== p.selected || holding) { st.sel = p.selected; st.at = now; }
  const age = now - st.at;
  if (age > WHEEL_SHOW_MS || p.state !== 'on_planet' || p.onShip) { st.pos = order.indexOf(p.selected); return; }
  // turn smoothly to the selected index (the short way round)
  const target = order.indexOf(p.selected);
  let diff = target - st.pos;
  diff = ((diff % n) + n + n / 2) % n - n / 2;
  st.pos += diff * 0.25;
  const alpha = Math.min(1, (WHEEL_SHOW_MS - age) / WHEEL_FADE_MS);
  const style = menuStyleOverride || vm.cfg.game.buildMenuStyle || 'row';
  if (style !== 'ring') { drawBuildStrip(ctx, vm, p, order, alpha, style === 'column'); return; }
  const step = 360 / n;
  // hold-to-choose: the pointer sweeps clockwise towards the next building; when it gets there the selection moves
  // and pointer and wheel turn back together (counter-clockwise), bringing that building into the ring
  // (signed: Up turns it counter-clockwise)
  const sweep = holding ? p.hold * step : 0;
  const sameWay = sweep * st.arrow >= 0 && Math.abs(sweep) >= Math.abs(st.arrow);
  st.arrow = sameWay ? sweep : st.arrow + (sweep - st.arrow) * 0.25;
  // pointer direction: a clock hour (3 = right); screen angles grow clockwise
  const pa = (((vm.cfg.game.buildWheelPointer ?? 2) - 3) * 30 * Math.PI) / 180;
  ctx.save();
  ctx.globalAlpha = 0.25 * alpha;
  ctx.strokeStyle = colorOf(p.team);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, WHEEL_R, 0, Math.PI * 2); ctx.stroke();
  // the selection ring, fixed at the pointer: a dark disc behind the selected building
  const sx = p.x + Math.cos(pa) * WHEEL_R, sy = p.y + Math.sin(pa) * WHEEL_R;
  ctx.globalAlpha = 0.55 * alpha;
  ctx.fillStyle = '#06041a';
  ctx.beginPath(); ctx.arc(sx, sy, WHEEL_RING, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < n; i++) {
    const b = vm.cfg.buildings[order[i] - 1];
    let rel = i - st.pos;
    rel = ((rel % n) + n + n / 2) % n - n / 2;
    // the selected building sits at the pointer; the next ones follow clockwise
    const a = pa + (rel * step * Math.PI) / 180;
    const x = p.x + Math.cos(a) * WHEEL_R, y = p.y + Math.sin(a) * WHEEL_R;
    const isSel = order[i] === p.selected;
    const cost = p.costs?.[order[i] - 1] ?? b.cost;
    const canAfford = p.res >= cost;
    if (!canAfford) {
      ctx.globalAlpha = (isSel ? 0.55 : 0.3) * alpha;
      ctx.fillStyle = '#e02424';
      ctx.beginPath(); ctx.arc(x, y, WHEEL_RING - 6, 0, Math.PI * 2); ctx.fill();
    }
    unit(ctx, b.sprite, p.team, x, y + 30 * WHEEL_ICON, WHEEL_ICON, WHEEL_ICON, 90, (isSel ? 1 : 0.45) * alpha * (canAfford ? 1 : 0.7));
  }
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = colorOf(p.team);
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(sx, sy, WHEEL_RING, 0, Math.PI * 2); ctx.stroke();
  // the pointer (fixed, at the chosen clock hour) and the selected building's name and price next to it
  const aa = pa + (st.arrow * Math.PI) / 180;
  const ux = Math.cos(aa), uy = Math.sin(aa), vx = -uy, vy = ux;
  const tipR = WHEEL_R + WHEEL_RING + 5, baseR = tipR + 24; // a long, narrow arrow pointing at the ring
  const tx = p.x + ux * tipR, ty = p.y + uy * tipR;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(p.x + ux * baseR + vx * 7, p.y + uy * baseR + vy * 7);
  ctx.lineTo(p.x + ux * baseR - vx * 7, p.y + uy * baseR - vy * 7);
  ctx.closePath(); ctx.fill();
  const labelR = Math.max(baseR, GR + 16) + 6; // outside the gauge
  const px = p.x + Math.cos(pa) * labelR - 6, labelY = p.y + Math.sin(pa) * labelR;
  const sel = vm.cfg.buildings[p.selected - 1];
  const selCost = p.costs?.[p.selected - 1] ?? sel.cost;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = p.res >= selCost ? '#fff' : '#ff6b6b';
  ctx.fillText(sel.label, px + 16, labelY - 9);
  ctx.fillText(`-${selCost}⚡${sel.supply ? `  ${sel.supply > 0 ? '+' : ''}${sel.supply}/s` : ''}`, px + 16, labelY + 9);
  // power + energy gauge around the wheel (radius powerWheelRadius): generator power (green) and what the factories
  // need at full speed (red), with full (white) and half (yellow) marks — what the selected building would add
  // pulses; outside them a thin yellow arc for the energy reserves (of the max). In the gap at the bottom: reserves /
  // max and the production state building the selected one would leave you in.
  {
    const supply = Math.max(0, p.resSupply), demand = Math.max(0, -p.resUsage);
    const sAfter = supply + Math.max(0, sel.supply), dAfter = demand + Math.max(0, -sel.supply);
    const scale = Math.max(sAfter, dAfter, 6) * 1.1;
    const A0 = (120 * Math.PI) / 180, SPAN = (300 * Math.PI) / 180; // round from 8 o'clock to 4 o'clock, gap at the bottom
    const ang = (v, sc = scale) => A0 + (Math.max(0, Math.min(v, sc)) / sc) * SPAN;
    const arc = (r, a0, a1, col, w) => {
      if (a1 <= a0) return;
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(p.x, p.y, r, a0, a1); ctx.stroke();
    };
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 0.35 * alpha;
    arc(GR + 2, A0, A0 + SPAN, '#000', 24);
    ctx.globalAlpha = 0.9 * alpha;
    arc(GR + 4, A0, ang(supply), UI_GREEN, 6);
    arc(GR - 4, A0, ang(demand), UI_RED, 6);
    ctx.globalAlpha = (0.45 + 0.35 * Math.sin(now / 160)) * alpha;
    arc(GR + 4, ang(supply), ang(sAfter), UI_GREEN, 6);
    arc(GR - 4, ang(demand), ang(dAfter), UI_RED, 6);
    // energy reserves: thin yellow arc on the outside (empty part dark), against the current max
    const rmax = Math.max(1, p.resMax);
    ctx.globalAlpha = 0.9 * alpha;
    arc(GR + 11, A0, ang(p.res, rmax), '#ffd21e', 3);
    const tick = (v, col) => {
      const a = ang(v);
      ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * (GR - 11), p.y + Math.sin(a) * (GR - 11)); ctx.lineTo(p.x + Math.cos(a) * (GR + 9), p.y + Math.sin(a) * (GR + 9)); ctx.stroke();
    };
    ctx.globalAlpha = alpha;
    if (dAfter > 0) { tick(dAfter, '#fff'); tick(dAfter / 2, '#ffd21e'); }
    // the gap at the bottom: reserves / max, then the state after building the selected one
    const gy = p.y + GR * Math.cos(Math.PI / 6) - 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(6,4,26,0.6)';
    ctx.fillRect(p.x - 74, gy - 14, 148, 46);
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = '#ffd21e';
    ctx.fillText(`⚡ ${Math.floor(p.res)}`, p.x - 14, gy);
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = '#99a';
    ctx.fillText(`/ ${Math.round(p.resMax)}`, p.x + 44, gy + 1);
    const after = sAfter < dAfter / 2 ? 2 : sAfter < dAfter ? 1 : 0;
    const [t, c] = after === 2 ? ['→ STOPS', UI_RED] : after === 1 ? ['→ HALF', '#ffd21e'] : ['full ✓', UI_GREEN];
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = c;
    ctx.fillText(`${t}  ⚡${sAfter}/${dAfter}`, p.x, gy + 21);
  }
  ctx.restore();
}

const NEBULA_COLOR = '#7462ff';
/** soft overlapping clouds along each strip (one colour), slowly breathing */
function drawNebulae(ctx, nebulae, inView) {
  if (!nebulae || !nebulae.length) return;
  const t = performance.now() / 4000;
  ctx.save();
  for (let i = 0; i < nebulae.length; i++) {
    const c = nebulae[i];
    if (!inView(c.x, c.y, c.r * 1.6)) continue;
    const breathe = 1 + 0.05 * Math.sin(t + i * 0.7);
    const R = c.r * 1.6 * breathe;
    ctx.globalAlpha = 0.2;
    ctx.drawImage(glowSprite(NEBULA_COLOR), c.x - R, c.y - R, R * 2, R * 2);
    if (i % 2 === 0) {
      const R2 = c.r * 0.8;
      ctx.globalAlpha = 0.07;
      ctx.drawImage(glowSprite('#ffffff'), c.x - R2, c.y - R2, R2 * 2, R2 * 2);
    }
  }
  ctx.restore();
}

/** @param {CanvasRenderingContext2D} ctx */
function drawLaser(ctx, b) {
  const d = b.def, w = b.wiggle, col = colorOf(b.team);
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

// ---------- messages (infoline) ----------
/** @type {Record<number, {text:string,color:string,t:number}>} */
const messages = {};
export function addMessages(events) {
  for (const e of events) {
    if (e.type !== 'message') continue;
    const m = { text: e.text, color: e.color === 'red' ? '#ff3b3b' : e.color === 'green' ? '#3cff3c' : '#ffe600', t: 120 };
    if (e.team === 0) for (let t = 1; t <= 8; t++) messages[t] = { ...m };
    else messages[e.team] = m;
  }
}
function drawMessage(ctx, team, x, y) {
  const m = messages[team];
  if (!m || m.t <= 0) return;
  m.t--;
  ctx.globalAlpha = Math.min(1, m.t / 30);
  text(ctx, m.text, x, y, 26, m.color, 'center', 'middle');
  ctx.globalAlpha = 1;
}

export function text(ctx, str, x, y, size, color, align = 'left', baseline = 'top') {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = /** @type {CanvasTextAlign} */ (align);
  ctx.textBaseline = /** @type {CanvasTextBaseline} */ (baseline);
  ctx.fillText(str, x, y);
}

/** like text(), but shrinks the font (down to 9 px) so the line fits in maxW */
function fitText(ctx, str, x, y, size, color, maxW) {
  ctx.font = `bold ${size}px ${FONT}`;
  const tw = ctx.measureText(str).width;
  text(ctx, str, x, y, tw > maxW ? Math.max(9, Math.floor(size * maxW / tw * 10) / 10) : size, color);
}

/** is the planet-share win condition on? (both off counts as share on, like the sim) */
const shareWins = (vm) => vm.cfg.game.winByShare || !vm.cfg.game.winByTime;

/** match clock: "9:42" counting down, red in the last minute, "OVERTIME" when time is up on a tie */
function clockText(vm) {
  if (vm.timeLeft == null || vm.timeLeft < 0) return null;
  if (vm.timeLeft === 0) return { text: 'OVERTIME', color: '#ffd21e' };
  const m = Math.floor(vm.timeLeft / 60), s = vm.timeLeft % 60;
  return { text: `${m}:${String(s).padStart(2, '0')}`, color: vm.timeLeft <= 60 ? '#ff6b6b' : '#ddd' };
}

// ---------- couch: original dashboard ----------
const HUD = {
  1: { energy: 276, alignE: 'left', maxR: 449, alignM: 'right', sel: 151, flip: 1, prod: 376, info: 480 },
  2: { energy: 1648, alignE: 'right', maxR: 1471, alignM: 'left', sel: 1770, flip: -1, prod: 1470, info: 1440 },
};

/** @param {CanvasRenderingContext2D} ctx @param {ViewModel} vm */
function drawDashboard(ctx, vm) {
  drawSprite(ctx, 'spr_gui', 0, 0, 0);
  vm.cfg.buildings.forEach((b, i) => {
    const y = 780 + i * 46;
    // costs can differ per player (generators get dearer the more you own)
    const p1 = vm.pilots.find((p) => p.team === 1), p2 = vm.pilots.find((p) => p.team === 2);
    text(ctx, String(p1?.costs?.[i] ?? b.cost), 262, y, 13, '#fff', 'right');
    text(ctx, String(p2?.costs?.[i] ?? b.cost), 1660, y, 13, '#fff', 'left');
    const up = i === 0 ? '+' + b.supply : String(Math.abs(b.supply));
    const c = i === 0 ? UI_GREEN : UI_RED;
    text(ctx, up, 262, y + 18, 13, c, 'right');
    text(ctx, up, 1660, y + 18, 13, c, 'left');
  });
  for (const p of vm.pilots) {
    const h = HUD[p.team];
    if (!h) continue;
    text(ctx, String(Math.round(p.res)), h.energy, 832, 42, '#fff', h.alignE);
    text(ctx, String(Math.round(p.resSupply + 1)), h.energy, 913, 42, UI_GREEN, h.alignE);
    text(ctx, String(Math.round(Math.abs(p.resUsage))), h.energy, 987, 42, UI_RED, h.alignE);
    text(ctx, String(Math.round(p.resMax)), h.maxR, 857, 18, '#fff', h.alignM);
    text(ctx, (p.resRate >= 0 ? '+' : '') + p.resRate.toFixed(1), h.maxR, 936, 18, '#fff', h.alignM);
    text(ctx, String(p.planets), p.team === 1 ? 894 : 1002, 6, 30, colorOf(p.team), p.team === 1 ? 'right' : 'left');
    const bm = vm.cfg.game.buildMode;
    const selRow = bm === 'carousel' ? (p.car ? p.car.sel : -1) : p.selected - 1;
    if (bm !== 'tree' && selRow >= 0) drawSprite(ctx, 'spr_select_circle', 0, h.sel, 795 + selRow * 46, h.flip, 1);
    drawSprite(ctx, 'spr_prod', p.prodState, h.prod, 994);
    drawMessage(ctx, p.team, h.info, 690);
    if (p.ship) text(ctx, `${p.ship.name.replace('_', ' ').toUpperCase()}  HP ${Math.ceil(p.ship.hp)}`, h.info, 740, 18, colorOf(p.team), 'center', 'middle');
  }
  if (shareWins(vm)) text(ctx, `/ ${vm.winNumber}`, 960, 34, 13, '#aaa', 'center');
  const clk = clockText(vm);
  if (clk) text(ctx, clk.text, 960, shareWins(vm) ? 52 : 36, 18, clk.color, 'center');
  drawMinimap(ctx, vm, { x: 690, y: 818, w: 540, h: 180 }, null);
  if (vm.countdown) {
    const c = colorOf(vm.countdown.team);
    text(ctx, String(vm.countdown.count), 480, 420, 160, c, 'center', 'middle');
    text(ctx, String(vm.countdown.count), 1440, 420, 160, c, 'center', 'middle');
  }
}

/** @param {{x:number,y:number,w:number,h:number}} r @param {number|null} me */
/** @param {{x:number,y:number,hw:number,hh:number}|null} [cam] spectator camera, drawn as a white frame */
function drawMinimap(ctx, vm, r, me, cam = null) {
  const xr = r.w / vm.W, yr = r.h / vm.H;
  const mps = (SPRITES.spr_map_planet?.w || 87) - 10;
  ctx.save();
  ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  for (const c of vm.nebulae || []) {
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = NEBULA_COLOR;
    ctx.beginPath(); ctx.arc(r.x + c.x * xr, r.y + c.y * yr, Math.max(2, c.r * xr), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of vm.planets) {
    if (vm.players <= 2) {
      const sc = (p.size * xr * 1.25) / mps;
      drawSprite(ctx, 'spr_map_planet', p.team === -1 ? 3 : p.team, r.x + p.x * xr, r.y + p.y * yr, sc, sc);
    } else {
      ctx.fillStyle = p.team > 0 ? colorOf(p.team) : p.team === -1 ? '#fff' : 'rgba(60,220,60,0.35)';
      ctx.beginPath(); ctx.arc(r.x + p.x * xr, r.y + p.y * yr, Math.max(2, p.size * xr * 0.6), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (const s of vm.minimap) {
    ctx.fillStyle = colorOf(s.team);
    ctx.fillRect(r.x + s.x * xr - 1.5, r.y + s.y * yr - 1.5, 3, 3);
  }
  for (const p of vm.pilots) {
    ctx.strokeStyle = colorOf(p.team);
    ctx.lineWidth = p.team === me ? 2 : 1;
    if (me === null || p.team === me) {
      const vw = me === null ? 960 : 1920, vh = me === null ? 720 : 1080;
      ctx.strokeRect(r.x + (p.x - vw / 2) * xr, r.y + (p.y - vh / 2) * yr, vw * xr, vh * yr);
    }
    ctx.fillStyle = colorOf(p.team);
    ctx.fillRect(r.x + p.x * xr - 3, r.y + p.y * yr - 3, 6, 6);
  }
  if (cam && (2 * cam.hw < vm.W || 2 * cam.hh < vm.H)) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + (cam.x - cam.hw) * xr, r.y + (cam.y - cam.hh) * yr, 2 * cam.hw * xr, 2 * cam.hh * yr);
  }
  ctx.restore();
}

/** Couch split screen. @param {CanvasRenderingContext2D} ctx @param {ViewModel} vm */
export function renderCouch(ctx, vm) {
  ctx.clearRect(0, 0, W, H);
  const [p1, p2] = vm.pilots;
  if (p1) drawView(ctx, vm, p1, { x: 0, y: 0, w: 960, h: 1080, anchorY: 360, me: 1, keys: TREE_KEYS.p1 });
  if (p2) drawView(ctx, vm, p2, { x: 960, y: 0, w: 960, h: 1080, anchorY: 360, me: 2, keys: TREE_KEYS.p2 });
  drawDashboard(ctx, vm);
  drawPlanetBar(ctx, vm, 660, 80, 600, 20);
}

// ---------- online: full screen + HUD ----------
// Layout: scoreboard top-left · minimap bottom-left · key guide bottom-centre ·
// build menu + energy bars on the right · energy numbers bottom-right.
const PROD_TEXT = [['FULL PRODUCTION', UI_GREEN], ['HALF PRODUCTION', '#ffd21e'], ['NO PRODUCTION', UI_RED]];

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(6,8,20,${alpha})`;
  ctx.strokeStyle = 'rgba(140,160,220,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10); else ctx.rect(x, y, w, h);
  ctx.fill(); ctx.stroke();
}

/** small lightning-bolt "power" icon, (x,y) = top-left, h = height */
function bolt(ctx, x, y, h, color) {
  const s = h / 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x + 6 * s, y);
  ctx.lineTo(x + 1 * s, y + 9 * s);
  ctx.lineTo(x + 5 * s, y + 9 * s);
  ctx.lineTo(x + 3 * s, y + 16 * s);
  ctx.lineTo(x + 10 * s, y + 6 * s);
  ctx.lineTo(x + 6 * s, y + 6 * s);
  ctx.lineTo(x + 8 * s, y);
  ctx.closePath();
  ctx.fill();
}

/** the round unit icons from the left side of the original couch dashboard (spr_gui), one per building row */
function guiIcon(ctx, i, x, y, size) {
  const g = SPRITES.spr_gui;
  if (!g) return;
  ctx.drawImage(g.img, 36, 795 + i * 46 - 20, 40, 40, x, y, size, size);
}

/** text followed by inline pieces; returns the x after drawing */
function textW(ctx, str, x, y, size, color) {
  text(ctx, str, x, y, size, color);
  return x + ctx.measureText(str).width;
}

/** seconds per production cycle for a building (null = no clock) */
function cycleSeconds(b) {
  if (b.buildUnit) return b.buildTime / 60;
  if (b.isGun) return b.fireRate / 60;
  return null;
}

const short = (b) => b.label.toLowerCase().replace(' factory', '').replace('power ', '');

/** what each key does right now, from the player's situation */
function keyActions(vm, mine) {
  const B = vm.cfg.buildings;
  const none = '—';
  if (mine.onShip) {
    return { up: 'thrust', down: 'reverse', left: 'turn left', right: 'turn right', x: 'fire', z: 'jump out of ship' };
  }
  if (mine.state === 'on_planet' && vm.cfg.game.buildMode === 'tree') {
    const t = mine.tree, opt = (k) => {
      if (!t || t[k] < 0) return none;
      const b = B[t[k]], verb = t[5] ? 'upgrade to' : 'build';
      return mine.res >= t[2 + k] ? `${verb} ${short(b)} (${t[2 + k]})` : `${verb} ${short(b)} — need ${t[2 + k]}`;
    };
    return { up: 'jump', down: t && t[5] ? `sell this building (+${t[4]})` : none, left: 'walk left', right: 'walk right',
      x: opt(0), z: opt(1) };
  }
  if (mine.state === 'on_planet' && vm.cfg.game.buildMode === 'carousel') {
    const c = mine.car;
    const tgt = c && c.target ? vm.structures.find((s) => s.id === c.target) : null;
    const x = !c || !c.at ? none : mine.wrecking ? 'wrecking (uses energy)' : c.foe ? 'hold: wreck enemy building' : c.pend >= 0 ? 'next building here' : tgt ? 'change this building' : c.next >= 0 ? (mine.res >= c.cost ? `build ${short(B[c.next])} (${c.cost})` : `${short(B[c.next])} — need ${c.cost}`) : none;
    const down = !c || !c.at ? 'previous building' : c.pend >= 0 ? 'previous · hold: drop the change' : tgt ? 'previous · hold: take it down' : 'previous building';
    return { up: 'next building', down, left: 'walk left', right: 'walk right', x, z: 'jump' };
  }
  if (mine.state === 'on_planet') {
    const cur = B[mine.selected - 1];
    let x;
    const foes = wreckable(vm, mine);
    if (mine.wrecking) x = 'wrecking enemy buildings (uses energy)';
    else if (mine.holdKind === 'build') x = `release: build ${short(cur)} · hold: next`;
    else if (foes.length && !mine.ghost) x = 'hold: wreck the enemy building (uses energy)';
    else if (mine.ghost && ghostChanges(vm, mine)) x = `change your building to ${short(cur)}`;
    else if (mine.ghost) x = vm.cfg.game.buildHoldWheel ? `build ${short(cur)} (hold: choose)` : `build ${short(cur)}`;
    else if (mine.res < (mine.costs?.[mine.selected - 1] ?? cur.cost)) x = `build — need ${mine.costs?.[mine.selected - 1] ?? cur.cost} energy`;
    else x = 'build — no room here, walk on';
    const hw = vm.cfg.game.buildHoldWheel;
    return { up: hw ? 'previous building (hold: keep turning)' : 'scroll building selection up',
      down: hw ? 'next building (hold: keep turning)' : 'scroll building selection down', left: 'walk left', right: 'walk right', x, z: 'jump' };
  }
  const jet = mine.jetpack >= 0 ? 'jetpack firing (uses energy)' : mine.res > 0 ? 'press + hold: jetpack (uses energy)' : 'jetpack — no energy';
  // in the air (jumping or drifting): Up calls the nearest ship (you float), the jetpack then flies towards it
  let near = false;
  for (const s of vm.ships) if (Math.hypot(s.x - mine.x, s.y - mine.y) < vm.cfg.game.shipPickupRadius + s.def.radius && !s.pilotTeam) near = true;
  const up = near ? 'grab this ship' : mine.callShip ? 'calling ship: you float, jetpack flies to it' : 'hold: call nearest ship + float';
  const steer = mine.state === 'jumping' ? 'steer' : 'drift';
  return { up, down: none, left: `${steer} left`, right: `${steer} right`, x: none, z: jet };
}

function keyCap(ctx, x, y, label, lit, color, w = 26) {
  ctx.fillStyle = lit ? color : 'rgba(30,36,64,0.95)';
  ctx.strokeStyle = lit ? '#fff' : 'rgba(150,170,230,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, 26, 5); else ctx.rect(x, y, w, 26);
  ctx.fill(); ctx.stroke();
  text(ctx, label, x + w / 2, y + 14, 14, lit ? '#000' : '#fff', 'center', 'middle');
}

/** Compact key guide laid out like the keyboard: Z X on the left, the arrow cluster on the right. */
function drawKeyGuide(ctx, vm, mine, held, me) {
  const acts = keyActions(vm, mine);
  const k = 26, g = 3; // key size, gap
  const lineCol = (a, on) => (a === '—' ? '#556' : on ? '#fff' : '#bcc');
  // drawn at 1.5× size, centred between the minimap (left) and the build menu (right)
  const S = 1.5, w = 660, h = 74;
  const X0 = Math.round((460 + 1675 - w * S) / 2), Y0 = H - h * S - 14;
  ctx.save();
  ctx.translate(X0, Y0);
  ctx.scale(S, S);
  const x0 = 0, y0 = 0;
  panel(ctx, x0, y0, w, h, 0.72);
  // left: Z X (bottom keyboard row) with their two actions next to them
  const zx = x0 + 12, zy = y0 + (h - k) / 2;
  keyCap(ctx, zx, zy, 'Z', !!held.z, colorOf(me));
  keyCap(ctx, zx + k + g, zy, 'X', !!held.x, colorOf(me));
  const lx = zx + 2 * k + g + 10;
  // right: inverted-T arrows with their four actions next to them
  const ax = x0 + 300, ay = y0 + 9;
  fitText(ctx, `Z ${acts.z}`, lx, y0 + 18, 13, lineCol(acts.z, held.z), ax - lx - 8);
  fitText(ctx, `X ${acts.x}`, lx, y0 + 40, 13, lineCol(acts.x, held.x), ax - lx - 8);
  keyCap(ctx, ax + k + g, ay, '↑', !!held.up, colorOf(me));
  keyCap(ctx, ax, ay + k + g, '←', !!held.left, colorOf(me));
  keyCap(ctx, ax + k + g, ay + k + g, '↓', !!held.down, colorOf(me));
  keyCap(ctx, ax + 2 * (k + g), ay + k + g, '→', !!held.right, colorOf(me));
  const rx = ax + 3 * (k + g) + 8;
  [['up', '↑'], ['down', '↓'], ['left', '←'], ['right', '→']].forEach(([key, cap], i) => {
    fitText(ctx, `${cap} ${acts[key]}`, rx, y0 + 6 + i * 16, 13, lineCol(acts[key], held[key]), x0 + w - rx - 8);
  });
  ctx.restore();
}

/**
 * The state of the galaxy at the top of the screen: one bar split by who holds the planets — players (most planets
 * first), contested (striped), neutral (grey) — with a tick where the share win starts.
 */
function drawPlanetBar(ctx, vm, x, y, w, h, names = {}) {
  const total = vm.planets.length || 1;
  const counts = new Map();
  let contested = 0, neutral = 0;
  for (const p of vm.planets) {
    if (p.team > 0) counts.set(p.team, (counts.get(p.team) || 0) + 1);
    else if (p.team === -1) contested++;
    else neutral++;
  }
  const sideOf = (t) => vm.sides?.[t] ?? t;
  const sideN = (t) => vm.pilots.reduce((k, p) => k + (sideOf(p.team) === sideOf(t) ? counts.get(p.team) || 0 : 0), 0);
  // players with planets, the biggest side first and allies next to each other
  const segs = vm.pilots.map((p) => ({ team: p.team, n: counts.get(p.team) || 0 })).filter((s) => s.n > 0)
    .sort((a, b) => sideN(b.team) - sideN(a.team) || sideOf(a.team) - sideOf(b.team) || b.n - a.n);
  segs.push({ team: -1, n: contested }, { team: 0, n: neutral });
  panel(ctx, x - 6, y - 5, w + 12, h + 10, 0.75);
  let cx = x;
  ctx.save();
  for (const s of segs) {
    if (!s.n) continue;
    const sw = (s.n / total) * w;
    if (s.team === 0) ctx.fillStyle = '#3b3f52';
    else if (s.team === -1) ctx.fillStyle = '#8a8aa0';
    else ctx.fillStyle = colorOf(s.team);
    ctx.fillRect(cx, y, sw, h);
    if (s.team === -1) { // stripes for contested
      ctx.save(); ctx.beginPath(); ctx.rect(cx, y, sw, h); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
      for (let k = -h; k < sw; k += 10) { ctx.beginPath(); ctx.moveTo(cx + k, y + h); ctx.lineTo(cx + k + h, y); ctx.stroke(); }
      ctx.restore();
    }
    if (sw > 30) text(ctx, String(s.n), cx + sw / 2, y + h / 2 - 1, Math.min(18, h - 6), s.team !== 0 ? '#000' : '#fff', 'center', 'middle');
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(cx + sw - 1, y, 2, h);
    cx += sw;
  }
  // share-win tick (the leader is the first segment)
  if (shareWins(vm) && vm.winNumber < total) {
    const tx = x + (vm.winNumber / total) * w;
    ctx.fillStyle = '#fff';
    ctx.fillRect(tx - 1.5, y - 6, 3, h + 13);
    ctx.fillStyle = 'rgba(6,4,26,0.85)';
    ctx.fillRect(tx - 34, y + h + 7, 68, 18);
    text(ctx, `win ${vm.winNumber}`, tx, y + h + 9, 13, '#fff', 'center', 'top');
  }
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx @param {ViewModel} vm @param {number} me my team
 * @param {{ping?:number, names?:Record<number,string>, connected?:Record<number,boolean>, held?:Record<string,boolean>}} extra
 */
/** players and planet counts (top-left), with the match clock and ping */
function drawScoreboard(ctx, vm, me, extra = {}) {
  // team battles: players grouped by side (the side with most planets first), with a line per side
  const sideOf = (t) => vm.sides?.[t] ?? t;
  const teamMode = !!vm.sides && Object.keys(vm.sides).length > 0;
  const sideTotal = (s) => vm.pilots.reduce((n, p) => n + (sideOf(p.team) === s ? p.planets : 0), 0);
  /** @type {any[]} */
  let rows = [...vm.pilots].sort((a, b) => b.planets - a.planets);
  if (teamMode) {
    const sides = [...new Set(rows.map((p) => sideOf(p.team)))].sort((a, b) => sideTotal(b) - sideTotal(a));
    rows = sides.flatMap((s) => [{ side: s, total: sideTotal(s), first: rows.find((p) => sideOf(p.team) === s).team }, ...rows.filter((p) => sideOf(p.team) === s)]);
  }
  // AI play styles are only passed in spectator view: then each row gets a second, small line
  const styles = extra.styles || {};
  const withStyles = rows.some((p) => styles[p.team]);
  const rowH = withStyles ? 44 : 30, pw = withStyles ? 440 : 330;
  panel(ctx, 16, 16, pw, 54 + rows.length * rowH);
  text(ctx, shareWins(vm) ? (teamMode ? `Teams: hold ${vm.winNumber} of ${vm.planets.length}` : `Hold ${vm.winNumber} of ${vm.planets.length} planets`) : `${vm.planets.length} planets · most wins`, 30, 28, 18, '#bbb');
  const clk = clockText(vm);
  if (clk) text(ctx, clk.text, pw + 2, 28, 18, clk.color, 'right');
  rows.forEach((p, i) => {
    const y = 58 + i * rowH;
    if (p.side) { // a side's line: its players' colours and the side's planets together
      const members = vm.pilots.filter((q) => sideOf(q.team) === p.side);
      members.forEach((q, k) => { ctx.fillStyle = colorOf(q.team); ctx.fillRect(30 + k * 10, y + 4, 8, 14); });
      const mine = members.some((q) => q.team === me);
      text(ctx, `TEAM ${p.side}${vm.shared ? ' · shared energy' : ''}${mine ? ' (you)' : ''}`, 40 + members.length * 10, y + 1, 16, '#ffd21e');
      text(ctx, String(p.total), pw, y, 22, '#ffd21e', 'right');
      return;
    }
    if (styles[p.team]) text(ctx, styles[p.team], 56, y + 23, 12, '#9ab');
    ctx.fillStyle = colorOf(p.team);
    ctx.beginPath(); ctx.arc(teamMode ? 52 : 38, y + 10, 8, 0, Math.PI * 2); ctx.fill();
    const nm = (extra.names?.[p.team] || TEAM_NAMES[p.team]) + (extra.connected && extra.connected[p.team] === false ? ' (away)' : '');
    text(ctx, nm.slice(0, 18), teamMode ? 70 : 56, y, 20, p.team === me ? '#fff' : '#ccc');
    text(ctx, String(p.planets), pw, y, 22, colorOf(p.team), 'right');
  });
  if (extra.ping !== undefined) text(ctx, `${extra.ping} ms`, pw + 30, 20, 16, '#888', 'left');
}

export function renderOnline(ctx, vm, me, extra = {}) {
  ctx.clearRect(0, 0, W, H);
  const mine = vm.pilots.find((p) => p.team === me) || vm.pilots[0];
  if (!mine) return;
  drawView(ctx, vm, mine, { x: 0, y: 0, w: W, h: H, anchorY: 470, me });
  drawScoreboard(ctx, vm, me, extra);
  drawPlanetBar(ctx, vm, 560, 16, 800, 30);

  // ---- right side, bottom-aligned: energy panel at the bottom, build menu above it, bars to its right
  const energyH = 150, energyY = H - 16 - energyH;
  const base = energyY - 10; // bottom edge of the menu and the bars
  const mw = 165, top = 16;
  const rowH = Math.floor((base - top) / 6) - 4;
  const resW = 20, rateW = 10; // reserves bar is twice as wide as the rate bars
  const barsW = resW + 2 * rateW;
  const bx0 = W - 20 - barsW;
  const mx = bx0 - 10 - mw;
  const order = vm.menuOrder;
  const menuTop = base - 6 * (rowH + 4) + 4;

  // bar scale: the top of the building menu = energyBarTop (default 200)
  const pxPerEnergy = (base - menuTop) / Math.max(1, vm.cfg.game.energyBarTop);
  const barUp = (x, w, v, c) => {
    const h = Math.min(base, Math.max(0, v * pxPerEnergy));
    ctx.fillStyle = c;
    ctx.fillRect(x, base - h, w, h);
    return base - h;
  };
  // storage: dark max as background, light-grey reserves in front, green top slice = energy gained per second
  barUp(bx0, resW, mine.resMax, '#4a4a56');
  const resTop = barUp(bx0, resW, mine.res, '#c8c8c8');
  // top slice of the reserves = what one second of income adds (green); when losing energy, the slice
  // above the reserves that the next second will take away is shown in red
  const gain = mine.resRate * pxPerEnergy;
  if (gain >= 0) {
    ctx.fillStyle = UI_GREEN;
    ctx.fillRect(bx0, resTop, resW, Math.min(base - resTop, Math.max(2, gain)));
  } else {
    ctx.fillStyle = UI_RED;
    ctx.fillRect(bx0, Math.max(0, resTop + gain), resW, Math.min(resTop, -gain));
  }
  // power meter: generator power (green) next to what the factories need at full speed (red), on its own scale.
  // Lines across both: "full" at the top of the red bar, "half" at its middle — green below a line = that state.
  {
    const supply = Math.max(0, mine.resSupply), demand = Math.max(0, -mine.resUsage);
    const top = Math.max(supply, demand, 6) * 1.15, hh = base - menuTop;
    const yOf = (v) => base - (v / top) * hh;
    const px = bx0 + resW + 2, pw = 2 * rateW - 2;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(px, menuTop, pw, hh);
    ctx.fillStyle = UI_GREEN; ctx.fillRect(px, yOf(supply), rateW - 1, base - yOf(supply));
    ctx.fillStyle = UI_RED; ctx.fillRect(px + rateW, yOf(demand), rateW - 1, base - yOf(demand));
    if (demand > 0) {
      const blink = mine.prodState === 2 && Math.floor(performance.now() / 350) % 2 === 0;
      ctx.fillStyle = blink ? UI_RED : '#fff';
      ctx.fillRect(px - 3, yOf(demand) - 1, pw + 6, 3); // full
      ctx.fillStyle = '#ffd21e';
      ctx.fillRect(px - 3, yOf(demand / 2) - 1, pw + 6, 2); // half
    }
  }

  // build menu (narrow, tall): most expensive at the top
  order.forEach((menu, row) => {
    const i = menu - 1, b = vm.cfg.buildings[i];
    const y = menuTop + row * (rowH + 4);
    const bm = vm.cfg.game.buildMode;
    const sel = bm === 'tree' ? !!mine.tree && (mine.tree[0] === i || mine.tree[1] === i) : bm === 'carousel' ? !!mine.car && mine.car.sel === i : mine.selected === menu;
    const cost = mine.costs?.[i] ?? b.cost; // generators get dearer the more you own
    const afford = mine.res >= cost;
    const cnt = mine.counts?.[i];
    const secs = cycleSeconds(b);
    panel(ctx, mx, y, mw, rowH, sel ? 0.9 : 0.72);
    if (sel) {
      ctx.strokeStyle = colorOf(me); ctx.lineWidth = 4;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(mx + 2, y + 2, mw - 4, rowH - 4, 9); else ctx.rect(mx + 2, y + 2, mw - 4, rowH - 4);
      ctx.stroke();
    }
    // name on two lines
    const words = b.label.split(' ');
    const l1 = words.length > 2 ? words.slice(0, 2).join(' ') : words[0];
    const l2 = words.length > 2 ? words.slice(2).join(' ') : words.slice(1).join(' ');
    text(ctx, l1, mx + 10, y + 10, 15, afford ? '#fff' : '#889');
    text(ctx, l2, mx + 10, y + 28, 15, afford ? '#fff' : '#889');
    // building picture on the left, numbers on the right
    const cy = y + 52 + (rowH - 52) / 2;
    unit(ctx, b.sprite, me, mx + 30, cy + 22, 0.62, 0.62, 90, afford ? 1 : 0.4);
    const nx = mx + 62;
    let ly = y + 54;
    let x = textW(ctx, `-${cost}`, nx, ly, 15, afford ? '#fff' : '#ff6b6b');
    bolt(ctx, x + 3, ly + 1, 13, '#ffd21e');
    ly += 22;
    if (b.supply) {
      const c = b.supply > 0 ? UI_GREEN : UI_RED;
      x = textW(ctx, (b.supply > 0 ? '+' : '') + b.supply, nx, ly, 15, c);
      bolt(ctx, x + 2, ly + 1, 13, c);
      text(ctx, '/s', x + 13, ly, 15, c);
      ly += 22;
    }
    if (secs !== null) {
      guiIcon(ctx, i, nx, ly - 2, 20);
      text(ctx, `${secs.toFixed(1)}s`, nx + 24, ly, 15, '#9cf');
    }
    // what I have: buildings of this type (top right) and, for factories, their ships flying now (bottom right)
    if (cnt) {
      text(ctx, `×${cnt.n}`, mx + mw - 10, y + 10, 15, cnt.n ? '#fff' : '#667', 'right');
      if (b.buildUnit) {
        const sx = mx + mw - 10, sy = y + rowH - 24;
        const tw = ctx.measureText ? (ctx.font = `bold 15px ${FONT}`, ctx.measureText(String(cnt.ships)).width) : 10;
        text(ctx, String(cnt.ships), sx, sy, 15, cnt.ships ? '#9cf' : '#667', 'right');
        guiIcon(ctx, i, sx - tw - 22, sy - 2, 18);
      }
    }
  });

  // energy numbers (bottom-right, under the menu and bars)
  const ex = mx, ew = W - 20 - mx, ey = energyY;
  panel(ctx, ex, ey, ew, energyH);
  const [pt, pc] = PROD_TEXT[mine.prodState] || PROD_TEXT[0];
  text(ctx, 'ENERGY', ex + 12, ey + 10, 13, '#aaa');
  text(ctx, pt.replace(' PRODUCTION', ''), ex + ew - 12, ey + 10, 13, pc, 'right');
  bolt(ctx, ex + 12, ey + 32, 26, '#ffd21e');
  let x = textW(ctx, String(Math.round(mine.res)), ex + 32, ey + 28, 32, '#fff');
  text(ctx, ` / ${Math.round(mine.resMax)}`, x, ey + 40, 16, '#8a8a8a');
  const line = (y, label, val, c, size = 14) => {
    text(ctx, label, ex + 12, y, 14, '#aaa');
    const xx = textW(ctx, val, ex + 110, y, size, c);
    bolt(ctx, xx + 2, y + 1, 12, c);
    text(ctx, '/s', xx + 13, y, size, c);
  };
  // power: generators against what the factories need; what to build when it's short
  const supply = Math.max(0, mine.resSupply), demand = Math.max(0, -mine.resUsage);
  text(ctx, 'power', ex + 12, ey + 70, 14, '#aaa');
  const px2 = textW(ctx, String(supply), ex + 110, ey + 70, 14, UI_GREEN);
  textW(ctx, ` / ${demand}`, px2, ey + 70, 14, demand > supply ? UI_RED : '#ddd');
  line(ey + 92, 'net energy', `${mine.resRate >= 0 ? '+' : ''}${mine.resRate.toFixed(1)}`, mine.resRate >= 0 ? UI_GREEN : UI_RED);
  const per = vm.cfg.buildings.find((b) => b.name === 'generator')?.supply || 3;
  const needHalf = Math.max(0, Math.ceil((demand / 2 - supply) / per)), needFull = Math.max(0, Math.ceil((demand - supply) / per));
  const gens = (n) => `${n} generator${n === 1 ? '' : 's'}`;
  const hint = mine.prodState === 2 ? [`STOPPED: +${gens(needHalf)}`, UI_RED]
    : mine.prodState === 1 ? [`HALF: +${gens(needFull)} → full`, '#ffd21e'] : ['all at full speed', '#8a8'];
  fitText(ctx, hint[0], ex + 12, ey + 118, 14, hint[1], ew - 22);
  if (mine.prodState === 2) { // red frame around the energy panel while production is stopped
    ctx.save();
    ctx.strokeStyle = UI_RED; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(performance.now() / 160);
    ctx.strokeRect(ex + 1, ey + 1, ew - 2, energyH - 2);
    ctx.restore();
  }

  // minimap (bottom-left, keeps the arena's aspect ratio)
  const mmW = vm.players > 2 ? 300 : 420, mmH = Math.round(mmW * vm.H / vm.W);
  const mm = { x: 22, y: H - mmH - 22, w: mmW, h: mmH };
  panel(ctx, mm.x - 6, mm.y - 6, mm.w + 12, mm.h + 12);
  drawMinimap(ctx, vm, mm, me);

  // key guide (bottom-centre)
  drawKeyGuide(ctx, vm, mine, extra.held || {}, me);

  drawMessage(ctx, me, 800, 140);
  if (mine.ship) text(ctx, `${mine.ship.name.replace('_', ' ').toUpperCase()}  HP ${Math.ceil(mine.ship.hp)}`, 800, 180, 20, colorOf(me), 'center', 'middle');
  if (vm.countdown) text(ctx, String(vm.countdown.count), 800, 330, 160, colorOf(vm.countdown.team), 'center', 'middle');
}

export { colorOf };

// ---------- spectator: free camera over the whole map ----------
/** where the spectator minimap goes (also used for clicks) @param {ViewModel} vm */
export function spectatorMinimapRect(vm) {
  const s = Math.min(380 / vm.W, 300 / vm.H);
  const w = Math.round(vm.W * s), h = Math.round(vm.H * s);
  return { x: W - w - 22, y: H - h - 22, w, h };
}

/**
 * @param {CanvasRenderingContext2D} ctx @param {ViewModel} vm
 * @param {{x:number,y:number,zoom:number}} cam @param {number|null} me
 */
export function renderSpectator(ctx, vm, cam, me, extra = {}) {
  ctx.clearRect(0, 0, W, H);
  drawView(ctx, vm, cam, { x: 0, y: 0, w: W, h: H, anchorY: H / 2, zoom: cam.zoom, me });
  drawScoreboard(ctx, vm, me, extra);
  drawPlanetBar(ctx, vm, 560, 16, 800, 30);
  const mm = spectatorMinimapRect(vm);
  panel(ctx, mm.x - 6, mm.y - 6, mm.w + 12, mm.h + 12);
  drawMinimap(ctx, vm, mm, me, { x: cam.x, y: cam.y, hw: W / 2 / cam.zoom, hh: H / 2 / cam.zoom });
  panel(ctx, 660, 70, 600, 58);
  text(ctx, 'SPECTATOR', 960, 78, 22, '#ffd21e', 'center');
  text(ctx, 'drag to move · wheel to zoom · click the minimap · Tab to go back', 960, 106, 14, '#bbb', 'center');
  text(ctx, `zoom ${Math.round(cam.zoom * 100)} %`, 1240, 80, 13, '#888', 'right');
  if (vm.countdown) text(ctx, String(vm.countdown.count), 960, 330, 160, colorOf(vm.countdown.team), 'center', 'middle');
}
