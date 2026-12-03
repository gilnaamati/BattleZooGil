// @ts-check
// Spectator mode: a free camera over the whole map. Tab toggles it (couch and online). Drag with the mouse
// (or a finger) to move, mouse wheel to zoom around the cursor, click the minimap to jump there, WASD pans
// online. The players' controls keep working while it is on.
import { W, H } from './render.js?v=b292873';

export const spec = { on: false, x: 0, y: 0, zoom: 1 };

let mapW = 4000, mapH = 4000;
/** @type {{x:number,y:number,w:number,h:number}|null} minimap rectangle on the canvas (for clicks) */
let minimap = null;
let drag = /** @type {{id:number,x:number,y:number,mm?:boolean}|null} */ (null);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** smallest zoom shows the whole map with a margin */
export const minZoom = () => Math.min(1, W / (mapW + 800), H / (mapH + 800));

/** keep the view on the map (centred on an axis where the whole map fits) and the zoom in range */
function settle() {
  spec.zoom = clamp(spec.zoom, minZoom(), 2);
  const m = 400; // how far past the map edge you can look
  const axis = (v, size, half) => (2 * half >= size + 2 * m ? size / 2 : clamp(v, half - m, size - half + m));
  spec.x = axis(spec.x, mapW, W / 2 / spec.zoom);
  spec.y = axis(spec.y, mapH, H / 2 / spec.zoom);
}

/** Called every frame with the current map size and where the spectator minimap is drawn. */
export function setSpectatorMap(w, h, mm) {
  mapW = w; mapH = h; minimap = mm;
  if (spec.on) settle();
}

/** Tab: switch on (starting at `focus`, zoomed out to see the area around it) or off. */
export function toggleSpectator(focus) {
  spec.on = !spec.on;
  if (spec.on) {
    spec.x = focus ? focus.x : mapW / 2;
    spec.y = focus ? focus.y : mapH / 2;
    spec.zoom = 0.6;
    settle();
  }
  drag = null;
}
export function resetSpectator() { spec.on = false; drag = null; }

/** move the camera by screen pixels */
export function panScreen(dx, dy) {
  spec.x += dx / spec.zoom;
  spec.y += dy / spec.zoom;
  settle();
}

/** the part of the world the spectator camera shows: centre + half size */
export function spectatorView() {
  return { x: spec.x, y: spec.y, hw: W / 2 / spec.zoom, hh: H / 2 / spec.zoom };
}

/** @param {HTMLCanvasElement} canvas */
export function initSpectator(canvas) {
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const inMinimap = (p) => minimap && p.x >= minimap.x && p.x <= minimap.x + minimap.w && p.y >= minimap.y && p.y <= minimap.y + minimap.h;
  const jumpTo = (p) => {
    if (!minimap) return;
    spec.x = ((p.x - minimap.x) / minimap.w) * mapW;
    spec.y = ((p.y - minimap.y) / minimap.h) * mapH;
    settle();
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!spec.on) return;
    const p = toCanvas(e);
    if (inMinimap(p)) { jumpTo(p); drag = { id: e.pointerId, x: p.x, y: p.y, mm: true }; }
    else drag = { id: e.pointerId, x: p.x, y: p.y };
    canvas.setPointerCapture?.(e.pointerId);
    canvas.style.cursor = 'grabbing';
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!spec.on) { canvas.style.cursor = ''; return; }
    if (!drag || drag.id !== e.pointerId) { canvas.style.cursor = inMinimap(toCanvas(e)) ? 'crosshair' : 'grab'; return; }
    const p = toCanvas(e);
    if (drag.mm) jumpTo(p); // dragging on the minimap keeps jumping
    else panScreen(drag.x - p.x, drag.y - p.y); // the world follows the mouse
    drag.x = p.x; drag.y = p.y;
  });
  const end = (e) => {
    if (drag && drag.id === e.pointerId) drag = null;
    if (spec.on) canvas.style.cursor = 'grab';
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => {
    if (!spec.on) return;
    e.preventDefault();
    const p = toCanvas(e);
    // keep the world point under the cursor where it is
    const wx = spec.x + (p.x - W / 2) / spec.zoom, wy = spec.y + (p.y - H / 2) / spec.zoom;
    const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    spec.zoom = clamp(spec.zoom * Math.exp(-delta * 0.0015), minZoom(), 2);
    spec.x = wx - (p.x - W / 2) / spec.zoom;
    spec.y = wy - (p.y - H / 2) / spec.zoom;
    settle();
  }, { passive: false });
}
