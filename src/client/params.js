// @ts-check
// Parameter overrides chosen on the parameters page, kept in this browser (localStorage).
// Couch games use them directly; an online host sends them to the server when starting a match.
// Three parameter sets: "generators everywhere" at the top level, "generator spots" under .spots and the build-tree
// mode under .tree. The match's build method (.buildMode) and generator mode (.genMode) come from the game setup
// card and decide which set a match uses (see setKind in data.js); .editSet is the set the parameters page shows.
import { makeConfig, setKind } from '../sim/data.js?v=25bf874';

const KEY = 'bz.params';
const META = new Set(['buildMode', 'genMode', 'editSet']);

/** is "offer other building methods" (showControlOptions) on, in any parameter set? */
export const controlOptionsOn = (o) => !!(o?.game?.showControlOptions || o?.spots?.game?.showControlOptions || o?.tree?.game?.showControlOptions);

/** the saved overrides (without showControlOptions the build method is always the classic menu) */
export function loadOverrides() {
  /** @type {any} */ let o;
  try { o = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { o = {}; }
  if (!controlOptionsOn(o)) delete o.buildMode;
  return o;
}

/** drop empty groups so "nothing changed" really is {} (the nested sets too) */
function prune(o) {
  for (const g of Object.keys(o)) {
    if (META.has(g)) continue;
    if (g === 'tree' || g === 'spots') { prune(o[g] || {}); if (!o[g] || !Object.keys(o[g]).length) delete o[g]; continue; }
    if (!o[g] || typeof o[g] !== 'object') { delete o[g]; continue; }
    for (const k of Object.keys(o[g])) if (o[g][k] && typeof o[g][k] === 'object' && !Object.keys(o[g][k]).length) delete o[g][k];
    if (!Object.keys(o[g]).length) delete o[g];
  }
  return o;
}

export function saveOverrides(o) {
  // keep the chosen build method stored even while the option is hidden (it comes back when switched on again)
  if (!controlOptionsOn(o) && o.buildMode === undefined) {
    try { const old = JSON.parse(localStorage.getItem(KEY) || '{}'); if (old.buildMode) o.buildMode = old.buildMode; } catch { /* ignore */ }
  }
  prune(o);
  if (o.buildMode !== 'tree' && o.buildMode !== 'carousel') delete o.buildMode;
  if (o.genMode !== 'spots') delete o.genMode;
  localStorage.setItem(KEY, JSON.stringify(o));
}

/** the overrides object of one parameter set ('everywhere' | 'spots' | 'tree'), created when missing */
export function setOf(o, kind) {
  if (kind === 'tree') return (o.tree ||= {});
  if (kind === 'spots') return (o.spots ||= {});
  return o;
}

/** the parameter set the chosen build method / generator mode uses (read only) */
export const activeSet = (o) => { const k = setKind(o); return k === 'tree' ? o.tree || {} : k === 'spots' ? o.spots || {} : o; };

/** number of individual values that differ from the defaults (in the given set, default: the one in use) */
export function countChanged(o = loadOverrides(), kind = setKind(o)) {
  const s = kind === 'tree' ? o.tree || {} : kind === 'spots' ? o.spots || {} : o;
  let n = Object.keys(s.game || {}).length;
  for (const g of ['buildings', 'ships', 'bullets', 'aiStyles', 'aiSet1', 'aiSet2']) for (const v of Object.values(s[g] || {})) n += Object.keys(v || {}).length;
  return n;
}

export const currentConfig = () => makeConfig(loadOverrides());

/** short labels for the setup card, lobby and title screen */
export const BUILD_LABELS = { classic: 'Classic menu', carousel: 'One button', tree: 'Build tree' };
export const GEN_LABELS = { everywhere: 'Generators anywhere', spots: 'Generator spots' };
