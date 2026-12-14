// Turn/order and battle state management.

import { createRng } from './random.js';
import { makeUnit, resetUnitIds, isAlive } from './units.js';
import { MAPS, getTerrain } from './maps.js';
import { computeMoveRange, computeAttackRange, buildPath, key, enemiesInAttackRange, alliesInHealRange, terrainAt } from './grid.js';
import { previewCombat, performAttack, performHeal } from './combat.js';
import { planEnemyTurn, executeEnemyAction } from './ai.js';
import { PHASE } from './config.js';

export function createGame() {
  return {
    phase: PHASE.TITLE,
    mapIndex: 0,
    map: null,
    units: [],
    turn: 1,
    activeTeam: 'player',
    selectedUnitId: null,
    cursor: { x: 0, y: 0 },
    mode: 'select', // select | move | action | target | enemy | menu
    moveRange: null,
    attackTiles: null,
    pathPreview: [],
    hoverTargetId: null,
    preview: null,
    log: [],
    rng: createRng(12345),
    winner: null,
    menuIndex: 0,
    menuOptions: [],
    pendingMove: null, // {x,y,path}
    anim: { shake: 0, flash: null },
    campaignComplete: false,
  };
}

export function startCampaign(state, seed) {
  state.rng = createRng(seed == null ? 12345 : seed);
  state.mapIndex = 0;
  state.campaignComplete = false;
  loadMap(state, state.mapIndex);
}

export function beginCampaignFromTitle(state, seed) {
  state.rng = createRng(seed == null ? 12345 : seed);
  state.mapIndex = 0;
  state.campaignComplete = false;
  const map = MAPS[0];
  // Show intro overlay; actual unit placement happens on confirm via loadMap.
  state.map = map;
  state.units = [];
  state.turn = 1;
  state.activeTeam = 'player';
  state.selectedUnitId = null;
  state.mode = 'select';
  state.moveRange = null;
  state.attackTiles = null;
  state.pathPreview = [];
  state.hoverTargetId = null;
  state.preview = null;
  state.pendingMove = null;
  state.menuIndex = 0;
  state.menuOptions = [];
  state.winner = null;
  state.anim = { shake: 0, flash: null };
  state.phase = PHASE.CAMPAIGN;
  state.log = [
    `Map ${map.id}: ${map.name}`,
    map.intro,
    'Press Enter to deploy.',
  ];
}

export function loadMap(state, mapIndex) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex;
  state.map = map;
  state.units = [];
  state.turn = 1;
  state.activeTeam = 'player';
  state.selectedUnitId = null;
  state.mode = 'select';
  state.moveRange = null;
  state.attackTiles = null;
  state.pathPreview = [];
  state.hoverTargetId = null;
  state.preview = null;
  state.pendingMove = null;
  state.menuIndex = 0;
  state.menuOptions = [];
  state.winner = null;
  state.anim = { shake: 0, flash: null };
  state.phase = PHASE.PLAYER;
  resetUnitIds();
  for (const s of map.playerSpawns) state.units.push(makeUnit(s.type, 'player', s.x, s.y));
  for (const s of map.enemySpawns) state.units.push(makeUnit(s.type, 'enemy', s.x, s.y));
  // cursor starts on first player
  const first = state.units.find(u => u.team === 'player');
  state.cursor = { x: first ? first.x : 0, y: first ? first.y : 0 };
  state.log = [
    `Map ${map.id}: ${map.name}`,
    map.intro,
    'Your turn. Select a unit.',
  ];
}

export function addLog(state, msg) {
  state.log.push(msg);
  if (state.log.length > 80) state.log.shift();
}

export function getSelectedUnit(state) {
  if (!state.selectedUnitId) return null;
  return state.units.find(u => u.id === state.selectedUnitId && isAlive(u)) || null;
}

export function playerUnits(state) { return state.units.filter(u => isAlive(u) && u.team === 'player'); }
export function enemyUnits(state) { return state.units.filter(u => isAlive(u) && u.team === 'enemy'); }

export function activeUnits(state) {
  return state.units.filter(u => isAlive(u) && u.team === state.activeTeam && !u.acted);
}

export function selectUnit(state, unit) {
  if (!unit || unit.team !== 'player' || unit.acted || !isAlive(unit)) return false;
  state.selectedUnitId = unit.id;
  state.mode = 'move';
  state.moveRange = computeMoveRange(state.map, state.units, unit);
  state.attackTiles = null;
  state.pendingMove = null;
  state.menuOptions = [];
  state.menuIndex = 0;
  state.pathPreview = [];
  updatePreview(state);
  addLog(state, `${unit.name} selected. Move: ${unit.move}. ${unit.ability}: ${unit.abilityDesc}`);
  return true;
}

export function deselect(state) {
  state.selectedUnitId = null;
  state.mode = 'select';
  state.moveRange = null;
  state.attackTiles = null;
  state.pathPreview = [];
  state.preview = null;
  state.pendingMove = null;
  state.menuOptions = [];
  state.menuIndex = 0;
}

export function cursorUnit(state) {
  return state.units.find(u => isAlive(u) && u.x === state.cursor.x && u.y === state.cursor.y) || null;
}

export function updateHover(state) {
  const u = cursorUnit(state);
  state.hoverTargetId = u ? u.id : null;
  updatePreview(state);
}

export function updatePreview(state) {
  state.preview = null;
  state.pathPreview = [];
  const sel = getSelectedUnit(state);
  if (!sel) return;

  if (state.mode === 'move' && state.moveRange) {
    const k = key(state.cursor.x, state.cursor.y);
    if (state.moveRange.has(k)) {
      state.pathPreview = buildPath(state.moveRange, state.cursor.x, state.cursor.y);
      // Show potential attacks from that tile
      const targets = enemiesInAttackRange(sel, state.cursor.x, state.cursor.y, state.units, state.map);
      state.preview = {
        type: 'move',
        moveCost: state.moveRange.get(k).cost,
        targets: targets.length,
        terrain: terrainAt(state.map, state.cursor.x, state.cursor.y).name,
      };
    } else {
      // maybe hovering enemy while a unit is selected: show attack chance if already in range
      const target = cursorUnit(state);
      if (target && target.team !== sel.team) {
        const dist = Math.abs(sel.x - target.x) + Math.abs(sel.y - target.y);
        if (dist >= sel.rangeMin && dist <= sel.rangeMax) {
          state.preview = { type: 'combat', ...previewCombat(sel, target, state.map), attacker: sel, defender: target };
        }
      }
    }
  }

  if ((state.mode === 'target' || state.mode === 'heal') && sel) {
    const target = cursorUnit(state);
    if (state.mode === 'target' && target && target.team !== sel.team) {
      const dist = Math.abs(sel.x - target.x) + Math.abs(sel.y - target.y);
      if (dist >= sel.rangeMin && dist <= sel.rangeMax) {
        state.preview = { type: 'combat', ...previewCombat(sel, target, state.map), attacker: sel, defender: target };
      }
    } else if (state.mode === 'heal' && target && target.team === sel.team && target.id !== sel.id) {
      const dist = Math.abs(sel.x - target.x) + Math.abs(sel.y - target.y);
      if (dist <= (sel.healRange || 1)) {
        state.preview = { type: 'heal', amount: sel.heal, target };
      }
    }
  }
}

export function confirmAction(state) {
  if (state.phase === PHASE.TITLE) {
    beginCampaignFromTitle(state, state._seed ?? 12345);
    return;
  }
  if (state.phase === PHASE.CAMPAIGN) {
    loadMap(state, state.mapIndex);
    return;
  }
  if (state.phase === PHASE.WIN) {
    // next map or campaign end
    if (state.mapIndex + 1 < MAPS.length) {
      state.mapIndex += 1;
      state.phase = PHASE.CAMPAIGN;
      state.log = [`Next: ${MAPS[state.mapIndex].name}`, MAPS[state.mapIndex].intro, 'Press Enter to deploy.'];
    } else {
      state.phase = PHASE.TITLE;
      state.campaignComplete = true;
      state.log = ['Campaign complete! You cleared all maps.', 'Press Enter to play again.'];
    }
    return;
  }
  if (state.phase === PHASE.LOSE) {
    state.phase = PHASE.TITLE;
    state.log = ['Defeat. Press Enter to try again.'];
    return;
  }
  if (state.phase !== PHASE.PLAYER) return;

  const sel = getSelectedUnit(state);
  const cur = cursorUnit(state);

  if (state.mode === 'select') {
    if (cur && cur.team === 'player' && !cur.acted) {
      selectUnit(state, cur);
    } else if (cur && cur.team === 'player' && cur.acted) {
      addLog(state, `${cur.name} has already acted this turn.`);
    } else if (cur && cur.team === 'enemy') {
      // show enemy range preview
      state.selectedUnitId = cur.id;
      state.mode = 'enemyInspect';
      state.moveRange = computeMoveRange(state.map, state.units, cur);
      state.attackTiles = computeAttackRange(state.map, cur.x, cur.y, cur.rangeMin, cur.rangeMax);
      addLog(state, `Inspecting ${cur.name} (Enemy ${cur.role}).`);
    } else {
      addLog(state, 'Select one of your units.');
    }
    return;
  }

  if (state.mode === 'enemyInspect') {
    deselect(state);
    return;
  }

  if (state.mode === 'move') {
    if (!sel) { deselect(state); return; }
    // clicking another own unit switches selection
    if (cur && cur.team === 'player' && cur.id !== sel.id && !cur.acted) {
      selectUnit(state, cur);
      return;
    }
    // clicking self or same tile opens action menu
    const k = key(state.cursor.x, state.cursor.y);
    if (state.moveRange && state.moveRange.has(k)) {
      // move to tile
      state.pendingMove = { x: state.cursor.x, y: state.cursor.y, fromX: sel.x, fromY: sel.y };
      sel.x = state.cursor.x;
      sel.y = state.cursor.y;
      state.moveRange = null;
      state.pathPreview = [];
      openActionMenu(state, sel);
      return;
    }
    // click on enemy in range from current position: quick attack
    if (cur && cur.team !== sel.team) {
      const dist = Math.abs(sel.x - cur.x) + Math.abs(sel.y - cur.y);
      if (dist >= sel.rangeMin && dist <= sel.rangeMax) {
        doAttack(state, sel, cur);
        return;
      }
    }
    if (cur && cur.team === 'player' && cur.acted) {
      addLog(state, `${cur.name} has already acted.`);
      return;
    }
    addLog(state, 'Cannot move there. Pick a highlighted tile.');
    return;
  }

  if (state.mode === 'menu') {
    const opt = state.menuOptions[state.menuIndex];
    if (!opt) return;
    if (opt.id === 'attack') {
      const targets = enemiesInAttackRange(sel, sel.x, sel.y, state.units, state.map);
      if (targets.length === 0) { addLog(state, 'No targets in range.'); return; }
      state.mode = 'target';
      state.attackTiles = computeAttackRange(state.map, sel.x, sel.y, sel.rangeMin, sel.rangeMax).map(t => ({...t, hasTarget: targets.some(tt => tt.x === t.x && tt.y === t.y)}));
      // snap cursor to first target
      state.cursor = { x: targets[0].x, y: targets[0].y };
      addLog(state, 'Choose a target. Enter to attack, Esc to go back.');
      updatePreview(state);
      return;
    }
    if (opt.id === 'heal') {
      const targets = alliesInHealRange(sel, sel.x, sel.y, state.units, state.map);
      if (targets.length === 0) { addLog(state, 'No injured ally adjacent.'); return; }
      state.mode = 'heal';
      state.attackTiles = computeAttackRange(state.map, sel.x, sel.y, 1, sel.healRange || 1).map(t => ({...t, hasTarget: targets.some(tt => tt.x === t.x && tt.y === t.y)}));
      state.cursor = { x: targets[0].x, y: targets[0].y };
      addLog(state, 'Choose an ally to heal. Enter to confirm, Esc to go back.');
      updatePreview(state);
      return;
    }
    if (opt.id === 'wait') {
      sel.acted = true;
      sel.moved = true;
      addLog(state, `${sel.name} waits.`);
      deselect(state);
      endPlayerAction(state);
      return;
    }
    if (opt.id === 'cancel') {
      // undo move
      if (state.pendingMove) {
        sel.x = state.pendingMove.fromX;
        sel.y = state.pendingMove.fromY;
      }
      deselect(state);
      return;
    }
    return;
  }

  if (state.mode === 'target') {
    if (!sel) { deselect(state); return; }
    const target = cursorUnit(state);
    if (!target || target.team === sel.team) { addLog(state, 'Select an enemy to attack.'); return; }
    const dist = Math.abs(sel.x - target.x) + Math.abs(sel.y - target.y);
    if (dist < sel.rangeMin || dist > sel.rangeMax) { addLog(state, 'Target out of range.'); return; }
    doAttack(state, sel, target);
    return;
  }

  if (state.mode === 'heal') {
    if (!sel) { deselect(state); return; }
    const target = cursorUnit(state);
    if (!target || target.team !== sel.team || target.id === sel.id) { addLog(state, 'Select an injured ally.'); return; }
    const dist = Math.abs(sel.x - target.x) + Math.abs(sel.y - target.y);
    if (dist > (sel.healRange || 1)) { addLog(state, 'Ally out of heal range.'); return; }
    if (target.hp >= target.maxHp) { addLog(state, `${target.name} is already at full health.`); return; }
    const res = performHeal(sel, target);
    addLog(state, `${sel.name} uses Mend on ${target.name} (+${res.healed} HP).`);
    sel.acted = true;
    sel.moved = true;
    deselect(state);
    endPlayerAction(state);
    return;
  }
}

function openActionMenu(state, unit) {
  const opts = [];
  const targets = enemiesInAttackRange(unit, unit.x, unit.y, state.units, state.map);
  if (targets.length > 0) opts.push({ id: 'attack', label: `Attack (${unit.ability})` });
  if (unit.heal > 0) {
    const heals = alliesInHealRange(unit, unit.x, unit.y, state.units, state.map);
    if (heals.length > 0) opts.push({ id: 'heal', label: `Mend (heal ${unit.heal})` });
  }
  opts.push({ id: 'wait', label: 'Wait' });
  opts.push({ id: 'cancel', label: 'Cancel move' });
  state.menuOptions = opts;
  state.menuIndex = 0;
  state.mode = 'menu';
  state.attackTiles = computeAttackRange(state.map, unit.x, unit.y, unit.rangeMin, unit.rangeMax).map(t => ({...t, hasTarget: targets.some(tt => tt.x === t.x && tt.y === t.y)}));
  // if no actions except wait/cancel, keep menu simple
}

function doAttack(state, attacker, defender) {
  const res = performAttack(attacker, defender, state.map, state.rng);
  if (res.hit) {
    addLog(state, `${attacker.name} uses ${attacker.ability} on ${defender.name} for ${res.damage} damage.`);
    if (res.killed) addLog(state, `${defender.name} is defeated.`);
  } else {
    addLog(state, `${attacker.name} attacks ${defender.name} but misses. ${res.missReason || ''}`.trim());
  }
  if (res.counter) {
    if (res.counter.hit) {
      addLog(state, `${defender.name} counters for ${res.counter.damage} damage.`);
      if (res.counter.counterKilled) addLog(state, `${attacker.name} is defeated.`);
    } else {
      addLog(state, `${defender.name} counters but misses. ${res.counter.missReason || ''}`.trim());
    }
  }
  attacker.acted = true;
  attacker.moved = true;
  state.anim.shake = res.hit ? 6 : 0;
  state.anim.flash = { x: defender.x, y: defender.y, t: 10, color: res.hit ? '#ffaaaa' : '#ffffff' };
  deselect(state);
  endPlayerAction(state);
}

export function cancelAction(state) {
  if (state.phase === PHASE.TITLE) return;
  if (state.phase === PHASE.CAMPAIGN || state.phase === PHASE.WIN || state.phase === PHASE.LOSE) {
    state.phase = PHASE.TITLE;
    state.map = null;
    state.units = [];
    state.selectedUnitId = null;
    state.moveRange = null;
    state.attackTiles = null;
    state.pathPreview = [];
    state.preview = null;
    state.menuOptions = [];
    state.log = ['Mossfall Tactics', 'A small tactics campaign of 3 maps.', 'Press Enter or Space to begin.'];
    return;
  }
  if (state.phase !== PHASE.PLAYER) return;

  const sel = getSelectedUnit(state);
  if (state.mode === 'target' || state.mode === 'heal') {
    // back to menu
    if (sel) {
      state.mode = 'menu';
      state.pathPreview = [];
      const targets = enemiesInAttackRange(sel, sel.x, sel.y, state.units, state.map);
      state.attackTiles = computeAttackRange(state.map, sel.x, sel.y, sel.rangeMin, sel.rangeMax).map(t => ({...t, hasTarget: targets.some(tt => tt.x === t.x && tt.y === t.y)}));
      addLog(state, 'Action cancelled.');
      updatePreview(state);
    } else {
      deselect(state);
    }
    return;
  }
  if (state.mode === 'menu') {
    // undo move
    if (sel && state.pendingMove) {
      sel.x = state.pendingMove.fromX;
      sel.y = state.pendingMove.fromY;
    }
    // reselect to move mode
    if (sel) {
      state.pendingMove = null;
      state.mode = 'move';
      state.moveRange = computeMoveRange(state.map, state.units, sel);
      state.attackTiles = null;
      state.menuOptions = [];
      addLog(state, 'Move cancelled.');
      updatePreview(state);
    } else {
      deselect(state);
    }
    return;
  }
  if (state.mode === 'move' || state.mode === 'enemyInspect') {
    deselect(state);
    addLog(state, 'Selection cleared.');
    return;
  }
}

export function endPlayerAction(state) {
  cleanupDead(state);
  const winner = checkWinner(state);
  if (winner) {
    finishBattle(state, winner);
    return;
  }
  // if no player units can act, end turn
  const remaining = state.units.filter(u => isAlive(u) && u.team === 'player' && !u.acted);
  if (remaining.length === 0) {
    endPlayerTurn(state);
  }
}

function cleanupDead(state) {
  // keep dead units out of logic/render lists by filtering in place consumers; we just mark by hp
  // but also remove from selection
  if (state.selectedUnitId) {
    const sel = state.units.find(u => u.id === state.selectedUnitId);
    if (!sel || !isAlive(sel)) state.selectedUnitId = null;
  }
}

function checkWinner(state) {
  const players = state.units.filter(u => isAlive(u) && u.team === 'player');
  const enemies = state.units.filter(u => isAlive(u) && u.team === 'enemy');
  if (players.length === 0) return 'enemy';
  if (enemies.length === 0) return 'player';
  return null;
}

function finishBattle(state, winner) {
  state.winner = winner;
  state.moveRange = null;
  state.attackTiles = null;
  state.pathPreview = [];
  state.preview = null;
  state.menuOptions = [];
  if (winner === 'player') {
    state.phase = PHASE.WIN;
    addLog(state, 'Victory! The field is yours.');
    if (state.mapIndex + 1 < MAPS.length) {
      addLog(state, 'Press Enter for the next map.');
    } else {
      addLog(state, 'All maps cleared! Press Enter to return to title.');
    }
  } else {
    state.phase = PHASE.LOSE;
    addLog(state, 'Defeat... your squad has fallen.');
    addLog(state, 'Press Enter to return to title.');
  }
}

export function endPlayerTurn(state) {
  if (state.phase !== PHASE.PLAYER) return;
  deselect(state);
  state.phase = PHASE.ENEMY;
  state.activeTeam = 'enemy';
  addLog(state, 'Enemy turn...');
  // enemy turn will be processed stepwise by tickEnemyTurn
  state.enemyQueue = state.units.filter(u => isAlive(u) && u.team === 'enemy').map(u => u.id);
  state.enemyBusy = 0;
}

export function tickEnemyTurn(state) {
  if (state.phase !== PHASE.ENEMY) return;
  // small delay between enemy actions handled by main via timer; here we do one action per call
  if (!state.enemyQueue) state.enemyQueue = [];

  // skip dead
  while (state.enemyQueue.length > 0) {
    const id = state.enemyQueue[0];
    const unit = state.units.find(u => u.id === id && isAlive(u));
    if (!unit) { state.enemyQueue.shift(); continue; }
    if (unit.acted) { state.enemyQueue.shift(); continue; }

    // plan and execute one unit
    const action = planEnemyTurn(unit, state, state.rng);
    const res = executeEnemyAction(action, unit, state, state.rng);
    // move cursor to acting unit for visibility
    state.cursor = { x: unit.x, y: unit.y };
    for (const l of res.logs) addLog(state, l);
    if (res.combat) {
      state.anim.shake = res.combat.hit ? 6 : 0;
      const def = state.units.find(u => u.id === res.combat.defenderId);
      if (def) state.anim.flash = { x: def.x, y: def.y, t: 10, color: res.combat.hit ? '#ffaaaa' : '#ffffff' };
    } else if (res.heal) {
      const t = state.units.find(u => u.id === res.heal.targetId);
      if (t) state.anim.flash = { x: t.x, y: t.y, t: 10, color: '#88ffbb' };
    }
    cleanupDead(state);
    const winner = checkWinner(state);
    if (winner) { finishBattle(state, winner); return; }
    // keep unit in queue only if somehow not acted (should not happen)
    if (unit.acted) state.enemyQueue.shift();
    return; // one action per tick for pacing
  }

  // all enemies done
  beginPlayerTurn(state);
}

function beginPlayerTurn(state) {
  state.turn += 1;
  state.activeTeam = 'player';
  state.phase = PHASE.PLAYER;
  for (const u of state.units) {
    if (isAlive(u) && u.team === 'player') {
      u.acted = false;
      u.moved = false;
    }
    if (isAlive(u) && u.team === 'enemy') {
      u.acted = false;
      u.moved = false;
    }
  }
  // cursor to first available player
  const first = state.units.find(u => isAlive(u) && u.team === 'player' && !u.acted);
  if (first) state.cursor = { x: first.x, y: first.y };
  deselect(state);
  addLog(state, `Turn ${state.turn}. Your move.`);
}

export function endTurnManual(state) {
  if (state.phase !== PHASE.PLAYER) return;
  // mark all player units acted
  for (const u of state.units) {
    if (isAlive(u) && u.team === 'player') { u.acted = true; u.moved = true; }
  }
  addLog(state, 'You end the turn.');
  endPlayerTurn(state);
}

export function cycleUnit(state, dir) {
  if (state.phase !== PHASE.PLAYER) return;
  const list = state.units.filter(u => isAlive(u) && u.team === 'player' && !u.acted);
  if (list.length === 0) return;
  // sort by position for stable order
  list.sort((a,b) => (a.y - b.y) || (a.x - b.x) || (a.id - b.id));
  const cur = getSelectedUnit(state);
  let idx = 0;
  if (cur) {
    const found = list.findIndex(u => u.id === cur.id);
    if (found >= 0) idx = found;
    else {
      // find nearest in list to cursor
      idx = 0;
    }
  }
  idx = (idx + dir + list.length) % list.length;
  const next = list[idx];
  state.cursor = { x: next.x, y: next.y };
  selectUnit(state, next);
}

export function moveCursor(state, dx, dy) {
  if (state.mode === 'menu') {
    // navigate menu vertically
    if (dy !== 0) {
      const len = state.menuOptions.length;
      if (len > 0) {
        state.menuIndex = (state.menuIndex + dy + len) % len;
      }
    }
    return;
  }
  const nx = state.cursor.x + dx;
  const ny = state.cursor.y + dy;
  if (!state.map) return;
  if (nx < 0 || ny < 0 || nx >= state.map.terrain[0].length || ny >= state.map.terrain.length) return;
  state.cursor.x = nx;
  state.cursor.y = ny;
  updateHover(state);
}

export function hoverTile(state, x, y) {
  if (!state.map) return;
  if (x < 0 || y < 0 || x >= state.map.terrain[0].length || y >= state.map.terrain.length) return;
  state.cursor.x = x;
  state.cursor.y = y;
  updateHover(state);
}
