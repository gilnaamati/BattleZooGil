// @ts-check
// Bootstrap, scenes and the fixed 60 Hz loop.
// Scenes: title → couch (local split screen) | online (lobby overlay) → onlineGame.
import { World } from '../sim/world.js?v=25bf874';
import { VERSION } from './version.js?v=25bf874';
import { GAME } from '../sim/data.js?v=25bf874';
import { loadAssets, drawSprite } from './assets.js?v=25bf874';
import { inputOpts, initInput, readPlayer, readOnline, heldKeys, isHeld, keyPressed, clearPressed, gamepads, padPressedAny, latchPads, endTick, typing } from './input.js?v=25bf874';
import { renderCouch, renderOnline, renderSpectator, spectatorMinimapRect, drawBuildTree, TREE_KEYS, cycleMenuStyle, addEffects, addMessages, stepEffects, clearEffects, text as drawText, W, H, COLORS, TEAM_NAMES } from './render.js?v=25bf874';
import { fromWorld } from './viewmodel.js?v=25bf874';
import { unlockAudio, play, toggleMute, alertTone } from './audio.js?v=25bf874';
import { NetClient, defaultServerUrl, normalizeServer } from './net.js?v=25bf874';
import { loadOverrides, saveOverrides, countChanged, currentConfig, setOf, BUILD_LABELS, GEN_LABELS, controlOptionsOn } from './params.js?v=25bf874';
import { applyConfig } from '../sim/data.js?v=25bf874';
import { spec, initSpectator, toggleSpectator, resetSpectator, setSpectatorMap, panScreen, spectatorView } from './spectator.js?v=25bf874';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('game'));
const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
canvas.width = W;
canvas.height = H;
const $ = (id) => /** @type {any} */ (document.getElementById(id));

function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${W * s}px`;
  canvas.style.height = `${H * s}px`;
}
addEventListener('resize', fit);
fit();

/** @type {'loading'|'title'|'couch'|'pause'|'win'|'online'|'onlineGame'|'winset'} */
let scene = 'loading';
/** @type {World|null} */
let world = null;
let loadProgress = 0;
let muted = false;
let menuIndex = 0;
let onlineMenu = false; // Esc menu during an online match
let endShownAt = 0;
const net = new NetClient();
const START = [9, 0]; // Start, A

// ---------------- parameters during a match (overlay with the parameters page) ----------------
/** @type {false|'couch'|'online'} */
let paramsOpen = false;
let paramsBefore = '{}';
let localNotice = /** @type {{text:string, at:number}|null} */ (null);
function openParams(where) {
  paramsBefore = JSON.stringify(loadOverrides());
  paramsOpen = where;
  $('params-ov-note').textContent = where === 'online'
    ? 'Change parameters — when you press Apply, they change for everyone in this match at once.'
    : 'Change parameters — they apply to this match when you press Apply (the game stays paused).';
  /** @type {any} */ ($('params-frame')).src = `params.html?embed=1&t=${Date.now()}`;
  $('params-ov').classList.add('show');
}
function closeParams(apply) {
  $('params-ov').classList.remove('show');
  /** @type {any} */ ($('params-frame')).src = 'about:blank';
  if (apply) {
    const ov = loadOverrides();
    if (paramsOpen === 'couch' && world) { applyConfig(world.cfg, ov); localNotice = { text: 'Parameters changed', at: performance.now() }; }
    else if (paramsOpen === 'online') net.send({ t: 'params', params: ov });
  } else saveOverrides(JSON.parse(paramsBefore)); // cancel: undo what the page saved
  paramsOpen = false;
  clearPressed();
  window.focus();
}
$('btn-params-apply').onclick = () => closeParams(true);
$('btn-params-cancel').onclick = () => closeParams(false);

/** a short note at the top for 3 s (e.g. parameters changed) */
function drawNotice(n) {
  if (!n || performance.now() - n.at > 3000) return;
  drawText(ctx, n.text, 960, 150, 26, '#ffd21e', 'center', 'middle');
}

// ---------------- couch ----------------
function newCouchGame() {
  const cfg = currentConfig(); // parameters from the parameters page
  world = new World({ seed: (Math.random() * 2 ** 32) >>> 0, players: 2, cfg, mapStyle: /** @type {any} */ (cfg.game.couchMapStyle) });
  clearEffects();
  resetSpectator();
  scene = 'couch';
  clearPressed();
}

/** where the online camera was last (for Tab: the spectator camera starts there) */
let onlineFocus = /** @type {{x:number,y:number}|null} */ (null);
let sentView = '', sentViewAt = 0;
/** tell the server which part of the map to send (spectator) or null (follow my pilot); throttled */
function syncView() {
  let key = 'null', v = null;
  if (spec.on) {
    const s = spectatorView();
    v = [Math.round(s.x), Math.round(s.y), Math.round(s.hw), Math.round(s.hh)];
    key = v.map((n) => Math.round(n / 40)).join(',');
  }
  const now = performance.now();
  if (key !== sentView && (now - sentViewAt > 100 || key === 'null')) {
    net.send({ t: 'view', v });
    sentView = key; sentViewAt = now;
  }
}

/** @param {any[]} events @param {{x:number,y:number}[]} listeners */
function playSounds(events, listeners) {
  for (const e of events) {
    if (e.type === 'message' && e.alert) alertTone(e.alert);
    if (e.type !== 'sound') continue;
    let d = Infinity;
    for (const p of listeners) d = Math.min(d, Math.hypot(p.x - e.x, p.y - e.y));
    play(e.name, ((GAME.maxSoundDist - d) / GAME.maxSoundDist) * (e.vol ?? 1));
  }
}

// ---------------- online overlay (DOM) ----------------
const params = new URLSearchParams(location.search);
function showOnline() {
  scene = 'online';
  $('online').classList.add('show');
  $('in-name').value = net.name || '';
  $('in-server').value = defaultServerUrl();
  $('server-box').classList.add('hidden');
  if (params.get('room')) $('in-code').value = params.get('room');
  refreshOnlineUi();
}
function hideOnline() { $('online').classList.remove('show'); }

function ensureConnected(then) {
  const name = ($('in-name').value || '').trim() || 'Bunny';
  const url = normalizeServer($('in-server').value || defaultServerUrl());
  if (!url) {
    $('server-box').classList.remove('hidden');
    $('err').textContent = 'Enter the address of a Battlezoo server (see README → Online play).';
    return;
  }
  if (location.protocol === 'https:' && url.startsWith('ws://') && !/localhost|127\.0\.0\.1/.test(url)) {
    $('err').textContent = 'This page is https, so the server must be wss:// (TLS).';
    return;
  }
  localStorage.setItem('bz.server', url);
  if (net.status === 'online' && net.url === url) { then(); return; }
  $('err').textContent = url.includes('onrender.com') ? 'Connecting… (the free server may need up to a minute to wake up)' : 'Connecting…';
  net.connect(url, name);
  const wait = setInterval(() => {
    if (net.status === 'online' && net.id) { clearInterval(wait); then(); }
    else if (net.status === 'error') clearInterval(wait);
  }, 50);
}

$('btn-create').onclick = () => { unlockAudio(); ensureConnected(() => net.send({ t: 'create' })); };
$('btn-join').onclick = () => {
  unlockAudio();
  const code = ($('in-code').value || '').trim().toUpperCase();
  if (code.length !== 4) { $('err').textContent = 'Room codes have 4 letters.'; return; }
  ensureConnected(() => net.send({ t: 'join', code }));
};
$('in-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btn-join').click(); });
$('btn-back').onclick = () => { net.disconnect(); hideOnline(); scene = 'title'; };
$('btn-server').onclick = () => $('server-box').classList.toggle('hidden');
$('btn-start').onclick = () => net.send({ t: 'start', params: loadOverrides() });
document.querySelectorAll('button.mode').forEach((b) => { /** @type {any} */ (b).onclick = () => net.send({ t: 'mode', mode: /** @type {any} */ (b).dataset.mode }); });
document.querySelectorAll('button.ai').forEach((b) => { /** @type {any} */ (b).onclick = () => net.send({ t: 'addAI', level: /** @type {any} */ (b).dataset.level }); });
$('btn-leave').onclick = () => { net.send({ t: 'leave' }); };
$('btn-copy').onclick = async () => {
  const u = new URL(location.href);
  u.search = '';
  u.searchParams.set('room', net.room?.code || '');
  if (location.hostname.endsWith('github.io')) u.searchParams.set('server', net.url);
  try { await navigator.clipboard.writeText(u.toString()); $('btn-copy').textContent = 'link copied!'; }
  catch { prompt('Invite link:', u.toString()); }
  setTimeout(() => { $('btn-copy').textContent = 'copy invite link'; }, 2000);
};

// ---------------- win conditions card (title screen and lobby) ----------------
const WIN_KEYS = ['winByShare', 'winShareRandom', 'winSharePerPlayer', 'winCountdownSeconds', 'winByTime', 'timeLimitMinutes'];
let winFrom = ''; // '' = closed, 'title' | 'online' = where Done goes back to

/** the win settings in effect (defaults + this browser's parameter overrides) */
function winSettings() {
  const g = currentConfig().game;
  return { share: g.winByShare || !g.winByTime, pct: g.winShareRandom, pp: -g.winSharePerPlayer, minShare: g.winShareMin, cd: g.winCountdownSeconds, time: g.winByTime, min: g.timeLimitMinutes, classic: g.winNumber };
}
function winSummary() {
  const w = winSettings();
  const parts = [];
  if (w.share) parts.push(`hold ${Math.round(w.pct * 100)} %${w.pp ? ` (−${Math.round(w.pp * 100)} %/extra player)` : ''} for ${w.cd} s`);
  if (w.time) parts.push(`most planets after ${w.min} min`);
  return parts.join(' or ');
}
function openWin(from) {
  winFrom = from;
  if (from === 'title') scene = 'winset';
  $('online').classList.add('show');
  const w = winSettings();
  /** @type {any} */ ($('win-share')).checked = w.share;
  /** @type {any} */ ($('win-time')).checked = w.time;
  /** @type {any} */ ($('win-pct')).value = String(Math.round(w.pct * 1000) / 10);
  /** @type {any} */ ($('win-cd')).value = String(w.cd);
  /** @type {any} */ ($('win-pp')).value = String(Math.round(w.pp * 1000) / 10);
  /** @type {any} */ ($('win-min')).value = String(w.min);
  $('win-classic').textContent = String(w.classic);
  const ov = loadOverrides();
  // the build method row only when "offer other building methods" is on (parameters page)
  /** @type {any} */ ($('set-build-row')).style.display = controlOptionsOn(ov) ? '' : 'none';
  /** @type {any} */ ($('set-build')).value = ov.buildMode === 'tree' || ov.buildMode === 'carousel' ? ov.buildMode : 'classic';
  /** @type {any} */ ($('set-gen')).value = ov.genMode === 'spots' ? 'spots' : 'everywhere';
  refreshSetRows();
  refreshWinRows();
  refreshOnlineUi();
}
const SET_NOTES = {
  classic: 'Choose a building with ↑ / ↓ (or hold build to turn the wheel), press build to build it.',
  carousel: 'On an empty spot the build button puts your current building there; press again to change it (eye → dog → tower → bird → abomination). It is paid when you step off; a change costs the full new price. ↑ / ↓ change it too, hold ↓ to take your building down — or to wreck an enemy one. Hold build while running to build on every spot you pass.',
  tree: 'Two buttons build a power station or an eye factory, and upgrade your buildings (tower / abomination, dog / bird); ↑ jumps, ↓ sells. Space shows the tree. Generators go anywhere in this mode.',
  everywhere: 'Generators can go on any spot (they get dearer with each one).',
  spots: 'Every planet has a few generator spots side by side (marked): generators only go there and nothing else does. A planet works for you — and is yours — only with one of your generators on it. Generators are stronger and tougher in this mode (its own parameter set).',
};
function refreshSetRows() {
  const b = /** @type {any} */ ($('set-build')).value, gsel = /** @type {any} */ ($('set-gen'));
  gsel.disabled = b === 'tree';
  if (b === 'tree') gsel.value = 'everywhere';
  $('set-note').textContent = `${SET_NOTES[b]} ${b === 'tree' ? '' : SET_NOTES[gsel.value]}`;
}
$('set-build').addEventListener('change', refreshSetRows);
$('set-gen').addEventListener('change', refreshSetRows);
/** "One button · generator spots" (what the game setup card is set to) */
function setupSummary() {
  const ov = loadOverrides();
  const b = ov.buildMode === 'tree' || ov.buildMode === 'carousel' ? ov.buildMode : 'classic';
  const gen = GEN_LABELS[ov.genMode === 'spots' ? 'spots' : 'everywhere'];
  if (!controlOptionsOn(ov)) return gen;
  return b === 'tree' ? BUILD_LABELS.tree : `${BUILD_LABELS[b]} · ${gen}`;
}

function refreshWinRows() {
  const share = /** @type {any} */ ($('win-share')).checked, time = /** @type {any} */ ($('win-time')).checked;
  $('win-share-row').classList.toggle('off', !share);
  $('win-time-row').classList.toggle('off', !time);
  // example: what the share is with 4 and 6 players
  const pct = Number(/** @type {any} */ ($('win-pct')).value) / 100, pp = Number(/** @type {any} */ ($('win-pp')).value) / 100;
  const at = (n) => Math.round(100 * Math.min(1, Math.max(GAME.winShareMin, pct - pp * (n - 2))));
  $('win-share-ex').textContent = Number.isFinite(pct) && Number.isFinite(pp) ? `(4 players: ${at(4)} %, 6 players: ${at(6)} %)` : '';
}
/** write the card's values into the parameter overrides (values equal to the defaults are dropped) */
function saveWin() {
  const num = (id, def, min) => { const v = Number(/** @type {any} */ ($(id)).value); return Number.isFinite(v) && v >= min ? v : def; };
  const vals = {
    winByShare: /** @type {any} */ ($('win-share')).checked,
    winByTime: /** @type {any} */ ($('win-time')).checked,
    winShareRandom: Math.min(1, num('win-pct', GAME.winShareRandom * 100, 1) / 100),
    winCountdownSeconds: Math.round(num('win-cd', GAME.winCountdownSeconds, 1)),
    winSharePerPlayer: -num('win-pp', -GAME.winSharePerPlayer * 100, 0) / 100,
    timeLimitMinutes: num('win-min', GAME.timeLimitMinutes, 0.5),
  };
  const ov = loadOverrides();
  ov.buildMode = controlOptionsOn(ov) ? /** @type {any} */ ($('set-build')).value : 'classic';
  ov.genMode = ov.buildMode === 'tree' ? 'everywhere' : /** @type {any} */ ($('set-gen')).value;
  // the win conditions are the same in every parameter set
  for (const kind of ['everywhere', 'spots', 'tree']) {
    const set = setOf(ov, kind);
    set.game ||= {};
    for (const k of WIN_KEYS) { if (vals[k] === GAME[k]) delete set.game[k]; else set.game[k] = vals[k]; }
  }
  saveOverrides(ov);
}
// at least one condition stays on: unticking the last one ticks the other
$('win-share').addEventListener('change', () => { if (!/** @type {any} */ ($('win-share')).checked) /** @type {any} */ ($('win-time')).checked = true; refreshWinRows(); });
$('win-time').addEventListener('change', () => { if (!/** @type {any} */ ($('win-time')).checked) /** @type {any} */ ($('win-share')).checked = true; refreshWinRows(); });
for (const id of ['win-pct', 'win-pp']) $(id).addEventListener('input', refreshWinRows);
$('btn-win-done').onclick = () => {
  saveWin();
  const from = winFrom;
  winFrom = '';
  if (from === 'title') { hideOnline(); scene = 'title'; clearPressed(); } else refreshOnlineUi();
};
$('btn-win-reset').onclick = () => {
  const ov = loadOverrides();
  for (const kind of ['everywhere', 'spots', 'tree']) { const set = setOf(ov, kind); for (const k of WIN_KEYS) if (set.game) delete set.game[k]; }
  delete ov.buildMode; delete ov.genMode;
  saveOverrides(ov);
  openWin(winFrom);
};

function refreshOnlineUi() {
  $('card-win').classList.toggle('hidden', !winFrom);
  if (winFrom) { $('card-connect').classList.add('hidden'); $('card-lobby').classList.add('hidden'); return; }
  const inRoom = !!net.room;
  $('card-connect').classList.toggle('hidden', inRoom);
  $('card-lobby').classList.toggle('hidden', !inRoom);
  $('err').textContent = net.status === 'error' ? net.error : net.status === 'connecting' ? 'Connecting…' : net.error || '';
  $('err2').textContent = net.status === 'connecting' ? 'Reconnecting…' : net.error || '';
  if (!inRoom) return;
  const r = net.room;
  $('room-code').textContent = r.code;
  $('players').innerHTML = '';
  const isHost0 = r.host === net.id, teamMode = r.mode && r.mode !== 'ffa';
  document.querySelectorAll('button.mode').forEach((b) => {
    const el = /** @type {any} */ (b);
    el.classList.toggle('on', el.dataset.mode === (r.mode || 'ffa'));
    el.disabled = !isHost0 || r.state !== 'lobby';
  });
  $('mode-note').textContent = !teamMode ? '' : r.mode === 'shared'
    ? 'Team battle, shared energy: allies spend from one pool and share production. The whole team wins together.'
    : 'Team battle: allies never fight and win together; each player has their own energy.';
  // the colour each player will get: in team modes players are numbered side by side when the match starts
  const order = teamMode && r.state === 'lobby' ? [...r.players].sort((a, b) => (a.side || 1) - (b.side || 1)) : r.players;
  r.players.forEach((p, i) => {
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = COLORS[(r.state === 'lobby' ? order.indexOf(p) + 1 : p.team) || i + 1];
    li.append(dot, `${p.name}${p.ai ? ` — ${p.ai}` : ''}${p.id === r.host ? '  ★ host' : ''}${p.id === net.id ? '  (you)' : ''}${p.on ? '' : '  (away)'}`);
    if (teamMode) { // side picker: yourself, or anyone if you're the host
      const box = document.createElement('span');
      box.className = 'sidepick';
      const canPick = r.state === 'lobby' && (p.id === net.id || isHost0);
      for (const sd of [1, 2, 3, 4]) {
        if (sd > 2 && !canPick && p.side !== sd) continue;
        if (sd > 2 && r.players.length < 6 && p.side !== sd) continue; // teams 3 and 4 only for big rooms
        const b = document.createElement('button');
        b.textContent = `T${sd}`; b.className = p.side === sd ? 'on' : '';
        b.disabled = !canPick;
        b.onclick = () => net.send({ t: 'side', side: sd, id: p.id === net.id ? undefined : p.id });
        box.append(b);
      }
      li.append(box);
    }
    if (p.ai && r.host === net.id && r.state === 'lobby') {
      const rm = document.createElement('button');
      rm.className = 'rm'; rm.textContent = '×'; rm.title = 'remove this AI';
      rm.onclick = () => net.send({ t: 'removeAI', id: p.id });
      li.append(rm);
    }
    $('players').append(li);
  });
  const isHost = r.host === net.id;
  $('ai-row').classList.toggle('hidden', !isHost || r.players.length >= 8);
  $('win-note').innerHTML = isHost ? `<b>${setupSummary()}</b> · win: ${winSummary()} — <a href="#" id="win-link">change</a>`
    : r.setup ? `<b>${r.setup}</b>` : '';
  if (isHost) $('win-link').onclick = (e) => { e.preventDefault(); openWin('online'); };
  const nChanged = countChanged();
  $('params-note').innerHTML = isHost
    ? (nChanged ? `Starting with <b>${nChanged} custom parameter${nChanged === 1 ? '' : 's'}</b> — <a href="params.html" target="_blank">edit</a>` : `Default parameters — <a href="params.html" target="_blank">change parameters</a>`)
    : (r.custom ? 'The host is using custom parameters.' : '');
  $('btn-start').disabled = !isHost || r.state !== 'lobby';
  $('lobby-note').textContent = r.state === 'playing' ? 'Match in progress…'
    : isHost ? (r.players.length < 2 ? 'Waiting for players — add AI players, or start alone to practise.' : `${r.players.length} players ready. Start when everyone is in.`)
    : 'Waiting for the host to start…';
}

let seenMatch = 0;
net.onChange = () => {
  if (net.playing && scene === 'onlineGame' && net.matchId !== seenMatch) {
    // the host restarted the match
    seenMatch = net.matchId;
    onlineMenu = false;
    resetSpectator();
    clearEffects();
    clearPressed();
  }
  if (net.playing && scene !== 'onlineGame') {
    seenMatch = net.matchId;
    scene = 'onlineGame';
    onlineMenu = false;
    resetSpectator();
    sentView = '';
    hideOnline();
    clearEffects();
    clearPressed();
  }
  if (net.end && !endShownAt) endShownAt = performance.now();
  if (scene === 'online') refreshOnlineUi();
  if (scene === 'onlineGame' && !net.playing && !net.end) { scene = 'online'; $('online').classList.add('show'); refreshOnlineUi(); }
};

// ---------------- update (60 Hz) ----------------
let showTree = false; // build-tree mode: Space (or a gamepad's Back) shows / hides the tree overview
function treeToggle(mode) {
  inputOpts.spaceIsJump = mode !== 'tree';
  if (mode !== 'tree') { showTree = false; return; }
  if (!typing() && (keyPressed('Space') || padPressedAny([8]))) showTree = !showTree;
}

function update() {
  // F2 (testing): cycle the building display — row / column / ring
  if (keyPressed('F2') && (scene === 'couch' || scene === 'onlineGame')) {
    const st = cycleMenuStyle(scene === 'couch' ? world : net);
    localNotice = { text: `Building display: ${st} (F2)`, at: performance.now() };
  }
  // (before `confirm`, which would swallow the Space press)
  if (scene === 'couch' && world) treeToggle(world.cfg.game.buildMode);
  else if (scene === 'onlineGame') treeToggle(net.cfg?.game?.buildMode);
  const confirm = keyPressed('Enter') || keyPressed('Space') || padPressedAny(START);
  if (!typing() && keyPressed('KeyM')) muted = toggleMute();

  if (scene === 'title') {
    const nItems = menuItems.length;
    if (keyPressed('ArrowUp') || keyPressed('KeyW') || padPressedAny([12])) menuIndex = (menuIndex + nItems - 1) % nItems;
    if (keyPressed('ArrowDown') || keyPressed('KeyS') || padPressedAny([13])) menuIndex = (menuIndex + 1) % nItems;
    if (keyPressed('Digit1')) { menuIndex = 0; unlockAudio(); newCouchGame(); }
    else if (keyPressed('Digit2')) { menuIndex = 1; showOnline(); }
    else if (keyPressed('Digit3')) { menuIndex = 2; openWin('title'); }
    else if (keyPressed('Digit4')) { location.href = 'params.html'; }
    else if (confirm) { unlockAudio(); menuAction(menuIndex); }
  } else if (scene === 'couch' && world) {
    if (keyPressed('Tab')) {
      const [a, b] = world.pilots;
      toggleSpectator(a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a);
    }
    if (keyPressed('Escape') || keyPressed('KeyP') || padPressedAny([9])) scene = 'pause';
    else {
      world.step([readPlayer(0), readPlayer(1)]);
      endTick();
      addEffects(world.events);
      addMessages(world.events);
      playSounds(world.events, spec.on ? [spec] : world.pilots);
      stepEffects();
      if (world.winner) scene = 'win';
    }
  } else if (scene === 'pause') {
    if (paramsOpen) { /* the parameters overlay is open */ }
    else if (keyPressed('KeyO') || keyPressed('Digit4')) openParams('couch');
    else if (keyPressed('KeyC') && world && world.cfg.game.buildMode !== 'tree' && world.cfg.game.showControlOptions) {
      // switch between the classic menu and the one-button build for the rest of this match
      world.cfg.game.buildMode = world.cfg.game.buildMode === 'carousel' ? 'classic' : 'carousel';
      localNotice = { text: `Building: ${BUILD_LABELS[world.cfg.game.buildMode]}`, at: performance.now() };
    }
    else if (keyPressed('Escape') || keyPressed('KeyP') || padPressedAny([9, 0])) scene = 'couch';
    else if (keyPressed('KeyR') || padPressedAny([3])) newCouchGame();
    else if (keyPressed('KeyQ') || padPressedAny([1])) scene = 'title';
  } else if (scene === 'win') {
    if (confirm) newCouchGame();
    else if (keyPressed('Escape')) scene = 'title';
  } else if (scene === 'onlineGame') {
    if (!paramsOpen && (keyPressed('Escape') || padPressedAny([9]))) onlineMenu = !onlineMenu;
    if (keyPressed('Tab')) toggleSpectator(onlineFocus);
    if (spec.on && !typing()) {
      // WASD pans the spectator camera online (the arrows still steer your pilot)
      const k = 18;
      panScreen((isHeld('KeyD') ? k : 0) - (isHeld('KeyA') ? k : 0), (isHeld('KeyS') ? k : 0) - (isHeld('KeyW') ? k : 0));
    }
    syncView();
    if (onlineMenu && net.room?.host === net.id && !paramsOpen) {
      for (const [k, level] of [['Digit1', 'easy'], ['Digit2', 'medium'], ['Digit3', 'hard']]) {
        if (keyPressed(k)) { net.send({ t: 'addAI', level }); onlineMenu = false; }
      }
      if (keyPressed('KeyO')) openParams('online');
      else if (keyPressed('KeyC') && net.cfg && net.cfg.game.buildMode !== 'tree' && net.cfg.game.showControlOptions) {
        net.send({ t: 'build', method: net.cfg.game.buildMode === 'carousel' ? 'classic' : 'carousel' });
        onlineMenu = false;
      }
      else if (keyPressed('KeyR')) { net.send({ t: 'restart', params: loadOverrides() }); onlineMenu = false; }
    }
    if (onlineMenu && !paramsOpen && (keyPressed('KeyQ') || padPressedAny([1]))) {
      net.send({ t: 'leave' });
      onlineMenu = false;
      net.init = null;
      scene = 'online';
      $('online').classList.add('show');
      refreshOnlineUi();
    }
    net.sendInput(onlineMenu ? { up: false, down: false, left: false, right: false, jump: false, shoot: false, sx: 0, sy: 0 } : readOnline());
    endTick();
    stepEffects();
    if (net.end && (confirm || performance.now() - endShownAt > 8000)) {
      net.end = null; endShownAt = 0; net.init = null;
      scene = 'online';
      $('online').classList.add('show');
      refreshOnlineUi();
    }
  } else {
    if (scene === 'winset' && keyPressed('Escape')) $('btn-win-done').click();
    endTick();
  }
  latchPads();
}

// ---------------- draw ----------------
function drawBackdrop() {
  ctx.fillStyle = 'rgb(11,1,27)';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) {
    const x = (i * 7919) % W, y = (i * 104729) % H;
    ctx.fillStyle = `rgba(255,255,255,${0.1 + ((i * 37) % 10) / 30})`;
    ctx.fillRect(x, y, 2, 2);
  }
}

const menuItems = [
  { label: 'COUCH  ·  2 players, one screen', y: 580 },
  { label: 'ONLINE  ·  2–8 players, AI players', y: 640 },
  { label: 'GAME SETUP', y: 700 },
  { label: 'PARAMETERS', y: 760 },
];

function drawTitle() {
  drawBackdrop();
  drawSprite(ctx, 'spr_planet_purple2', 0, 960, 330, 1.2, 1.2, (performance.now() / 80) % 360);
  drawSprite(ctx, 'spr_octo', 0, 640, 300, 2, 2, 10);
  drawSprite(ctx, 'spr_octo', 1, 1280, 300, -2, 2, -10);
  drawText(ctx, 'BATTLEZOO', 960, 120, 110, '#fff', 'center', 'middle');
  const winTitle = winSummary();
  drawText(ctx, `conquer the planets — ${winTitle} to win`, 960, 510, 24, '#bbb', 'center', 'middle');
  menuItems.forEach((m, i) => {
    const sel = i === menuIndex;
    if (sel) { ctx.fillStyle = 'rgba(80,110,255,0.25)'; ctx.fillRect(260, m.y - 28, 1400, 56); }
    const label = i === 2 ? `${m.label}  ·  ${setupSummary()}` : m.label;
    drawText(ctx, (sel ? '▶ ' : '  ') + label, 960, m.y, i === 2 ? 30 : 36, sel ? '#fff' : '#889', 'center', 'middle');
  });
  drawText(ctx, 'P1: WASD · Space jump · F build/shoot      P2: arrows · K jump · L build/shoot', 960, 842, 22, '#ccc', 'center', 'middle');
  drawText(ctx, 'Online: arrows move/steer/choose · Z jump · X build/shoot', 960, 872, 22, '#ffd21e', 'center', 'middle');
  drawText(ctx, 'Gamepad: stick move/steer · A jump · X build/shoot · d-pad menu · Y grab ship', 960, 902, 20, '#9cf', 'center', 'middle');
  drawText(ctx, 'Build a power generator first · press jump again in the air and hold it for the jetpack (uses energy)', 960, 934, 20, '#9a9', 'center', 'middle');
  drawText(ctx, 'Hold up/W in space to grab any ship — enemy ships get captured', 960, 962, 20, '#9a9', 'center', 'middle');
  const pads = gamepads().length;
  drawText(ctx, `${pads} gamepad${pads === 1 ? '' : 's'} connected · Esc pause · M mute · Tab spectator view (drag to move, wheel to zoom)`, 960, 1030, 16, '#777', 'center', 'middle');
  drawText(ctx, `version ${VERSION}`, 1900, 1062, 14, '#555', 'right', 'middle');
}

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (scene !== 'title') return;
  const r = canvas.getBoundingClientRect();
  const y = ((e.clientY - r.top) / r.height) * H;
  const i = menuItems.findIndex((m) => Math.abs(m.y - y) < 30);
  if (i >= 0) menuAction(i);
});

function menuAction(i) {
  if (i === 0) newCouchGame(); else if (i === 1) showOnline(); else if (i === 2) openWin('title'); else location.href = 'params.html';
}

function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);
  drawText(ctx, 'PAUSED', 960, 380, 90, '#fff', 'center', 'middle');
  drawText(ctx, 'Esc / Start  resume     R / Y  restart     Q / B  quit to title     Tab  spectator view', 960, 500, 28, '#ccc', 'center', 'middle');
  drawText(ctx, 'O  change parameters (for this match)', 960, 550, 26, '#ffd21e', 'center', 'middle');
  const bm = world?.cfg.game.buildMode;
  if (bm && bm !== 'tree' && world?.cfg.game.showControlOptions) drawText(ctx, `C  switch building to ${bm === 'carousel' ? BUILD_LABELS.classic : BUILD_LABELS.carousel} (now: ${BUILD_LABELS[bm]})`, 960, 600, 24, '#9cf', 'center', 'middle');
}

/** @param {number} winner @param {Record<number, any>} stats @param {number} frame @param {Record<number,string>} [names] */
function drawResults(winner, stats, frame, names = {}, reason = '', winners = []) {
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, W, H);
  const nameOf = (t) => (names[t] || TEAM_NAMES[t]).toUpperCase();
  if (winners.length > 1) { // a team won: every member's name in their colour
    const line = winners.map(nameOf).join(' + ') + ' WIN!';
    const size = Math.min(90, Math.floor(1700 / (line.length * 0.62)));
    let x = 960 - (line.length * size * 0.6) / 2;
    winners.forEach((t, k) => {
      const part = nameOf(t) + (k < winners.length - 1 ? ' + ' : ' WIN!');
      drawText(ctx, part, x, 260, size, COLORS[t], 'left', 'middle');
      x += part.length * size * 0.6;
    });
  } else {
    const wn = `${nameOf(winner)} WINS!`;
    drawText(ctx, wn, 960, 260, 110, COLORS[winner], 'center', 'middle');
  }
  const why = { time: 'most planets when time ran out', share: 'held enough planets until the countdown ran out' };
  if (reason) drawText(ctx, why[reason] || '', 960, 340, 26, '#ccc', 'center', 'middle');
  const teams = Object.keys(stats).map(Number);
  const colW = Math.min(420, 1700 / teams.length);
  teams.forEach((team, i) => {
    const s = stats[team];
    const x = 960 + (i - (teams.length - 1) / 2) * colW;
    drawText(ctx, (names[team] || TEAM_NAMES[team]).slice(0, 12), x, 400, 30, COLORS[team], 'center', 'top');
    ['shipsBuilt', 'shipsLost', 'buildingsBuilt', 'buildingsLost'].forEach((k, j) => {
      drawText(ctx, `${k.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${s[k]}`, x, 450 + j * 32, teams.length > 4 ? 16 : 22, '#ddd', 'center', 'top');
    });
  });
  const mins = Math.floor(frame / 3600), secs = Math.floor(frame / 60) % 60;
  drawText(ctx, `match time ${mins}:${String(secs).padStart(2, '0')}`, 960, 640, 24, '#aaa', 'center', 'top');
}

function draw() {
  if (scene === 'loading') {
    drawBackdrop();
    drawText(ctx, `Loading… ${Math.round(loadProgress * 100)}%`, 960, 540, 40, '#fff', 'center', 'middle');
    return;
  }
  if (scene === 'title' || scene === 'winset') { drawTitle(); return; }
  if (scene === 'online') { drawBackdrop(); return; }
  if (scene === 'onlineGame') {
    const { vm, events } = net.view();
    if (vm) {
      addEffects(events);
      addMessages(events);
      const me = vm.pilots.find((p) => p.team === net.team);
      if (me) onlineFocus = { x: me.x, y: me.y };
      playSounds(events, spec.on ? [spec] : me ? [me] : vm.pilots);
      const names = {}, connected = {};
      for (const p of net.room?.players || []) if (p.team) { names[p.team] = p.name; connected[p.team] = p.on; }
      if (spec.on) {
        const styles = {}; // AI play styles: shown in spectator view only
        for (const p of net.room?.players || []) if (p.team && p.st) styles[p.team] = p.st;
        setSpectatorMap(vm.W, vm.H, spectatorMinimapRect(vm));
        renderSpectator(ctx, vm, spec, net.team, { ping: net.ping, names, connected, styles });
      } else renderOnline(ctx, vm, net.team, { ping: net.ping, names, connected, held: heldKeys() });
      if (showTree && vm.cfg.game.buildMode === 'tree') drawBuildTree(ctx, vm, 960, 130, TREE_KEYS.online, me ? me.res : Infinity);
    } else {
      drawBackdrop();
      drawText(ctx, 'Waiting for the server…', 960, 540, 40, '#fff', 'center', 'middle');
    }
    if (net.status === 'connecting') drawText(ctx, 'Connection lost — reconnecting…', 960, 80, 30, '#ff6b6b', 'center', 'middle');
    drawNotice(net.notice);
    drawNotice(localNotice);
    if (onlineMenu) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
      drawText(ctx, 'MENU', 960, 420, 80, '#fff', 'center', 'middle');
      drawText(ctx, 'Esc / Start  back to the game     Q / B  leave the match', 960, 520, 28, '#ccc', 'center', 'middle');
      drawText(ctx, '(the match keeps running while this menu is open) · Tab spectator view', 960, 570, 20, '#888', 'center', 'middle');
      if (net.room?.host === net.id) {
        drawText(ctx, 'Add an AI player now (the map grows):  1 easy   2 medium   3 hard', 960, 640, 26, '#ffd21e', 'center', 'middle');
        drawText(ctx, 'O  change parameters (for everyone, right away)     R  restart with these players', 960, 740, 26, '#ffd21e', 'center', 'middle');
        const bm = net.cfg?.game?.buildMode;
        if (bm && bm !== 'tree' && net.cfg?.game?.showControlOptions) drawText(ctx, `C  switch building to ${bm === 'carousel' ? BUILD_LABELS.classic : BUILD_LABELS.carousel} for everyone (now: ${BUILD_LABELS[bm]})`, 960, 790, 24, '#9cf', 'center', 'middle');
      } else drawText(ctx, 'The host can change parameters or restart the match from this menu', 960, 740, 20, '#888', 'center', 'middle');
      drawText(ctx, `Invite more players with room code ${net.room?.code || ''} — they can join while the match runs`, 960, 690, 20, '#9cf', 'center', 'middle');
    }
    if (net.end) {
      const names = {};
      for (const p of net.room?.players || []) if (p.team) names[p.team] = p.name;
      drawResults(net.end.winner, net.end.stats, net.end.frame, names, net.end.reason, net.end.winners || []);
      drawText(ctx, 'ENTER for the lobby', 960, 800, 30, '#fff', 'center', 'middle');
    }
    return;
  }
  if (world) {
    const vm = fromWorld(world);
    if (spec.on) {
      setSpectatorMap(vm.W, vm.H, spectatorMinimapRect(vm));
      renderSpectator(ctx, vm, spec, null, {});
    } else renderCouch(ctx, vm);
    if (showTree && vm.cfg.game.buildMode === 'tree') drawBuildTree(ctx, vm, 960, 150, ['A', 'B'], Infinity, 'A = F (left player) / L (right player)   ·   B = G / K   ·   ↑ jumps');
  }
  drawNotice(localNotice);
  if (scene === 'pause') drawPause();
  if (scene === 'win' && world) {
    drawResults(world.winner, world.stats, world.frame, {}, world.winReason);
    drawText(ctx, 'ENTER / START to play again · Esc for title', 960, 800, 30, '#fff', 'center', 'middle');
  }
  if (muted) drawText(ctx, 'MUTED', 1900, 20, 16, '#888', 'right', 'top');
}

// ---------------- loop ----------------
const STEP = 1000 / 60;
let acc = 0, last = performance.now();
function frame(now) {
  acc += Math.min(250, now - last);
  last = now;
  let n = 0;
  while (acc >= STEP && n < 5) { update(); acc -= STEP; n++; }
  if (n === 5) acc = 0;
  draw();
  requestAnimationFrame(frame);
}

initInput();
initSpectator(canvas);
addEventListener('keydown', () => unlockAudio(), { once: true });
$('fs').addEventListener('click', () => {
  const el = document.documentElement;
  if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => {}); else document.exitFullscreen?.();
});

loadAssets((d, t) => { loadProgress = d / t; })
  .then(() => {
    scene = 'title';
    if (params.get('room')) showOnline();
  })
  .catch((e) => { console.error(e); alert('Failed to load assets: ' + e.message); });
requestAnimationFrame(frame);

// handy for debugging from the console
/** @type {any} */ (window).bz = { get world() { return world; }, net };
