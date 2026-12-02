// @ts-check
// Parameter overrides chosen on the parameters page, kept in this browser (localStorage).
// Couch games use them directly; an online host sends them to the server when starting a match.
import { makeConfig } from '../sim/data.js';

const KEY = 'bz.params';

/** @returns {{game?:Record<string,any>, buildings?:Record<string,any>, ships?:Record<string,any>, bullets?:Record<string,any>, aiStyles?:Record<string,any>, aiSet1?:Record<string,any>, aiSet2?:Record<string,any>}} */
export function loadOverrides() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}

export function saveOverrides(o) {
  // drop empty groups so "nothing changed" really is {}
  for (const g of Object.keys(o)) {
    for (const k of Object.keys(o[g] || {})) if (o[g][k] && typeof o[g][k] === 'object' && !Object.keys(o[g][k]).length) delete o[g][k];
    if (!o[g] || !Object.keys(o[g]).length) delete o[g];
  }
  localStorage.setItem(KEY, JSON.stringify(o));
}

/** number of individual values that differ from the defaults */
export function countChanged(o = loadOverrides()) {
  let n = Object.keys(o.game || {}).length;
  for (const g of ['buildings', 'ships', 'bullets', 'aiStyles', 'aiSet1', 'aiSet2']) for (const v of Object.values(o[g] || {})) n += Object.keys(v || {}).length;
  return n;
}

export const currentConfig = () => makeConfig(loadOverrides());
