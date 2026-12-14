// Main entry: wires state, rendering, input, and the game loop.

import { TILE, MAP_W, MAP_H, PHASE } from './config.js';
import {
  createGame,
  startCampaign,
  confirmAction,
  cancelAction,
  moveCursor,
  hoverTile,
  endTurnManual,
  cycleUnit,
  tickEnemyTurn,
  selectUnit,
  updatePreview,
} from './turns.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { isAlive } from './units.js';

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const state = createGame();

function getSeed() {
  const p = new URLSearchParams(window.location.search);
  const s = p.get('seed');
  if (s != null && s !== '') {
    const n = Number(s);
    if (Number.isFinite(n)) return n;
    let h = 0;
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  return 12345;
}

function getShot() {
  const p = new URLSearchParams(window.location.search);
  return p.get('shot');
}

const seed = getSeed();
const shot = getShot();
state._seed = seed;

createInput(canvas, state, {
  tileSize: TILE,
  mapW: MAP_W,
  mapH: MAP_H,
  onMove(dx, dy) {
    if (state.phase === PHASE.PLAYER) moveCursor(state, dx, dy);
  },
  onHoverTile(x, y) {
    if (state.phase === PHASE.PLAYER) hoverTile(state, x, y);
  },
  onClickTile(x, y) {
    if (state.phase === PHASE.PLAYER) {
      hoverTile(state, x, y);
      confirmAction(state);
    } else {
      // allow clicking through title/win/lose/campaign screens
      confirmAction(state);
    }
  },
  onConfirm() {
    confirmAction(state);
  },
  onCancel() {
    cancelAction(state);
  },
  onEndTurn() {
    endTurnManual(state);
  },
  onCycle(dir) {
    cycleUnit(state, dir);
  },
  onRestart() {
    startCampaign(state, seed);
  },
});

// Enemy turn pacing
let enemyTimer = 0;
const ENEMY_DELAY = 520; // ms between enemy unit actions

function update(dt) {
  if (state.phase === PHASE.ENEMY) {
    enemyTimer -= dt;
    if (enemyTimer <= 0) {
      tickEnemyTurn(state);
      enemyTimer = ENEMY_DELAY;
    }
  } else {
    enemyTimer = 0;
  }
}

let last = 0;
function loop(ts) {
  if (!last) last = ts;
  const dt = Math.min(100, ts - last);
  last = ts;
  update(dt);
  renderer.draw(state);
  requestAnimationFrame(loop);
}

function findUnit(team, type) {
  return state.units.find(x => x.team === team && x.type === type && isAlive(x));
}

function setupPlayShot() {
  // Create a lively mid-battle position on map 1.
  const pv = findUnit('player', 'vanguard');
  const pr = findUnit('player', 'ranger');
  const ps = findUnit('player', 'skirmisher');
  const pm = findUnit('player', 'mendicant');
  const ev = findUnit('enemy', 'vanguard');
  const er = findUnit('enemy', 'ranger');
  const es = findUnit('enemy', 'skirmisher');
  const eb = findUnit('enemy', 'brute');

  if (pv) { pv.x = 5; pv.y = 4; pv.hp = 20; }
  if (pr) { pr.x = 3; pr.y = 6; }
  if (ps) { ps.x = 6; ps.y = 2; }
  if (pm) { pm.x = 3; pm.y = 5; }
  if (eb) { eb.x = 8; eb.y = 4; eb.hp = 22; }
  if (er) { er.x = 10; er.y = 6; er.hp = 12; }
  if (es) { es.x = 8; es.y = 2; }
  if (ev) { ev.x = 9; ev.y = 8; }
  state.turn = 2;
  state.phase = PHASE.PLAYER;
  state.activeTeam = 'player';

  // Select ranger to show move/attack range and make screenshot informative.
  if (pr) {
    state.cursor.x = pr.x;
    state.cursor.y = pr.y;
    selectUnit(state, pr);
    // also hover an enemy to show damage preview? move cursor to brute
    if (eb) {
      // keep selection but show preview by hovering in mind: preview shows when targeting/moving
      // Move cursor to a tile in range that also gives a path preview
      state.cursor.x = 4;
      state.cursor.y = 5;
      updatePreview(state);
    }
  }
  state.log.push('Ranger can strike from the trees.');
  state.log.push('Hover an enemy to see damage preview.');
}

function setupEndShot() {
  // Show a victory screen for a satisfying end screenshot.
  for (const u of state.units) {
    if (u.team === 'enemy') u.hp = 0;
  }
  const pv = findUnit('player', 'vanguard');
  const pr = findUnit('player', 'ranger');
  if (pv) { pv.hp = 14; pv.x = 7; pv.y = 4; }
  if (pr) { pr.hp = 9; pr.x = 6; pr.y = 5; }
  state.phase = PHASE.WIN;
  state.winner = 'player';
  state.mapIndex = 2; // final map context
  state.log = ['Victory! The field is yours.', 'All maps cleared! Press Enter to return to title.'];
}

function setupLoseShot() {
  for (const u of state.units) {
    if (u.team === 'player') u.hp = 0;
  }
  const e = state.units.find(u => u.team === 'enemy' && isAlive(u));
  if (e) { e.hp = e.maxHp; }
  state.phase = PHASE.LOSE;
  state.winner = 'enemy';
  state.log = ['Defeat... your squad has fallen.', 'Press Enter to return to title.'];
}

function boot() {
  if (shot === 'title' || shot === 'start') {
    state.phase = PHASE.TITLE;
    state.map = null;
    state.log = [
      'Mossfall Tactics',
      'A small tactics campaign of 3 maps.',
      'Press Enter or Space to begin.',
    ];
  } else if (shot === 'play') {
    startCampaign(state, seed);
    setupPlayShot();
  } else if (shot === 'end' || shot === 'win') {
    startCampaign(state, seed);
    setupEndShot();
  } else if (shot === 'lose') {
    startCampaign(state, seed);
    setupLoseShot();
  } else {
    // normal play
    state.phase = PHASE.TITLE;
    state.map = null;
    state.log = [
      'Mossfall Tactics',
      'A small tactics campaign of 3 maps.',
      'Press Enter or Space to begin.',
    ];
  }

  requestAnimationFrame(loop);
  window.setTimeout(() => {
    window.__gameReady = true;
    document.body.setAttribute('data-ready', '1');
  }, 300);
}

boot();
