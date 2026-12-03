// @ts-check
// Parameter overrides chosen on the parameters page, kept in this browser (localStorage).
// Couch games use them directly; an online host sends them to the server when starting a match.
import { makeConfig } from '../sim/data.js?v=b292873';

const KEY = 'bz.params';

/** @returns {any} classic overrides (game, buildings, ships, bullets, aiSet1/2) + buildMode and the build-tree set under .tree */
export function loadOverrides() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}

/** drop empty groups so "nothing changed" really is {} (the tree-mode set under o.tree too) */
function prune(o) {
  for (const g of Object.keys(o)) {
    if (g === 'buildMode') continue;
    if (g === 'tree') { prune(o.tree || {}); if (!o.tree || !Object.keys(o.tree).length) delete o.tree; continue; }
    if (!o[g] || typeof o[g] !== 'object') { delete o[g]; continue; }
    for (const k of Object.keys(o[g])) if (o[g][k] && typeof o[g][k] === 'object' && !Object.keys(o[g][k]).length) delete o[g][k];
    if (!Object.keys(o[g]).length) delete o[g];
  }
  return o;
}

export function saveOverrides(o) {
  prune(o);
  if (o.buildMode !== 'tree') delete o.buildMode;
  localStorage.setItem(KEY, JSON.stringify(o));
}

/** the parameter set in use: the build-tree mode has its own (under .tree), classic uses the top level */
export const activeSet = (o) => (o.buildMode === 'tree' ? o.tree || {} : o);

/** number of individual values that differ from the defaults (of the active mode) */
export function countChanged(o = loadOverrides()) {
  const s = activeSet(o);
  let n = Object.keys(s.game || {}).length;
  for (const g of ['buildings', 'ships', 'bullets', 'aiStyles', 'aiSet1', 'aiSet2']) for (const v of Object.values(s[g] || {})) n += Object.keys(v || {}).length;
  return n;
}

export const currentConfig = () => makeConfig(loadOverrides());
