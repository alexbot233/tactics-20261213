// Simple but deliberate enemy AI.
// Priorities:
// 1. If a healer can heal a hurt ally in range (or by moving), do it.
// 2. Attack a target it can kill, else best expected damage.
// 3. Move toward best attack position (prefer low-risk tiles / terrain defense).
// 4. Otherwise advance toward nearest player unit.

import { computeMoveRange, buildPath, enemiesInAttackRange, alliesInHealRange, terrainAt, key } from './grid.js';
import { previewCombat, performAttack, performHeal, canCounterattack } from './combat.js';
import { isAlive, manhattan } from './units.js';

export function planEnemyTurn(unit, state, rng) {
  // returns an action object describing what to do
  // { type: 'move'|'attack'|'heal'|'wait', path, targetId, dest }
  const map = state.map;
  const units = state.units;
  const moveRange = computeMoveRange(map, units, unit);

  // 1. Healing (mendicant)
  if (unit.heal > 0) {
    const healAction = findHealAction(unit, moveRange, units, map);
    if (healAction) return healAction;
  }

  // 2. Try attacks from current position or after moving
  const attackAction = findBestAttackAction(unit, moveRange, units, map);
  if (attackAction) return attackAction;

  // 3. Move toward nearest player unit
  const moveAction = findAdvanceAction(unit, moveRange, units, map);
  if (moveAction) return moveAction;

  return { type: 'wait' };
}

function findHealAction(unit, moveRange, units, map) {
  // check current position and reachable positions
  let best = null;
  for (const [k, node] of moveRange.entries()) {
    const targets = alliesInHealRange(unit, node.x, node.y, units, map);
    for (const t of targets) {
      const missing = t.maxHp - t.hp;
      const score = missing + (t.hp / t.maxHp < 0.4 ? 20 : 0);
      if (!best || score > best.score) {
        best = { score, dest: { x: node.x, y: node.y }, targetId: t.id, path: buildPath(moveRange, node.x, node.y) };
      }
    }
  }
  if (!best) return null;
  return { type: 'heal', dest: best.dest, targetId: best.targetId, path: best.path };
}

function findBestAttackAction(unit, moveRange, units, map) {
  let best = null;
  for (const [k, node] of moveRange.entries()) {
    // can't end on occupied tile except self (moveRange already enforces but be safe)
    const targets = enemiesInAttackRange(unit, node.x, node.y, units, map);
    for (const target of targets) {
      const preview = previewCombatAt(unit, node.x, node.y, target, map);
      let score = preview.expected;
      // big bonus for kill
      if (preview.max >= target.hp) score += 40;
      if (preview.min >= target.hp) score += 20;
      // prefer not dying to counter
      if (preview.counter && preview.counter.max >= unit.hp && !(preview.min >= target.hp)) score -= 25;
      // terrain preference
      const t = terrainAt(map, node.x, node.y);
      score += (t.defense || 0) * 0.3;
      if (t.name === 'Shrine') score += 1;
      // slight penalty for moving far when already in range (keeps pressure)
      const moveCost = node.cost || 0;
      score -= moveCost * 0.1;

      if (!best || score > best.score) {
        best = {
          score,
          dest: { x: node.x, y: node.y },
          targetId: target.id,
          path: buildPath(moveRange, node.x, node.y),
          preview,
        };
      }
    }
  }
  if (!best) return null;
  // If best score is terrible (e.g. would die to counter and can't kill), only attack if no better move
  return { type: 'attack', dest: best.dest, targetId: best.targetId, path: best.path };
}

function previewCombatAt(attacker, fromX, fromY, defender, map) {
  // simulate attacker standing at fromX/fromY
  const ghost = { ...attacker, x: fromX, y: fromY };
  const p = previewCombat(ghost, defender, map);
  const expected = ((p.min + p.max) / 2) * (p.chance / 100);
  return { ...p, expected, canCounter: !!p.counter };
}

function findAdvanceAction(unit, moveRange, units, map) {
  const players = units.filter(u => isAlive(u) && u.team === 'player');
  if (players.length === 0) return { type: 'wait' };

  // pick target player: nearest, tie-break lowest hp
  let focus = null;
  for (const p of players) {
    const d = manhattan(unit, p);
    const score = -d * 10 - p.hp;
    if (!focus || score > focus.score) focus = { score, unit: p };
  }
  const target = focus.unit;

  // choose reachable tile that minimizes distance to target, with terrain bonus
  let best = null;
  for (const [k, node] of moveRange.entries()) {
    const d = Math.abs(node.x - target.x) + Math.abs(node.y - target.y);
    const t = terrainAt(map, node.x, node.y);
    // prefer tiles that can attack next turn (roughly)
    const inNextRange = d >= unit.rangeMin && d <= unit.rangeMax;
    let score = -d * 10;
    if (inNextRange) score += 8;
    score += (t.defense || 0) * 0.2;
    if (t.name === 'Road' && d > 3) score += 0.5;
    // avoid standing on shrine for no reason? small bonus
    if (t.name === 'Shrine') score += 0.5;
    // prefer moving closer over staying still when far
    if (node.x === unit.x && node.y === unit.y) score -= 0.1;
    if (!best || score > best.score) {
      best = { score, dest: { x: node.x, y: node.y }, path: buildPath(moveRange, node.x, node.y) };
    }
  }

  if (!best) return { type: 'wait' };
  if (best.dest.x === unit.x && best.dest.y === unit.y) return { type: 'wait' };
  return { type: 'move', dest: best.dest, path: best.path };
}

export function executeEnemyAction(action, unit, state, rng) {
  // returns array of log strings / events
  const logs = [];
  const units = state.units;
  const map = state.map;

  if (action.type === 'wait') {
    logs.push(`${unit.name} holds position.`);
    unit.acted = true;
    unit.moved = true;
    return { logs, combat: null, heal: null };
  }

  // Move first if needed
  if (action.path && action.path.length > 0) {
    const dest = action.dest;
    if (dest && (dest.x !== unit.x || dest.y !== unit.y)) {
      unit.x = dest.x;
      unit.y = dest.y;
      unit.moved = true;
    }
  }

  if (action.type === 'move') {
    logs.push(`${unit.name} repositions.`);
    unit.acted = true;
    return { logs, combat: null, heal: null };
  }

  if (action.type === 'heal') {
    const target = units.find(u => u.id === action.targetId && isAlive(u));
    if (target) {
      const res = performHeal(unit, target);
      logs.push(`${unit.name} uses Mend on ${target.name} (+${res.healed} HP).`);
      unit.acted = true;
      return { logs, combat: null, heal: res };
    }
    unit.acted = true;
    logs.push(`${unit.name} hesitates.`);
    return { logs, combat: null, heal: null };
  }

  if (action.type === 'attack') {
    const target = units.find(u => u.id === action.targetId && isAlive(u));
    if (target) {
      const res = performAttack(unit, target, map, rng);
      if (res.hit) {
        logs.push(`${unit.name} uses ${unit.ability} on ${target.name} for ${res.damage} damage.`);
        if (res.killed) logs.push(`${target.name} is defeated.`);
      } else {
        logs.push(`${unit.name} attacks ${target.name} but misses. ${res.missReason || ''}`.trim());
      }
      if (res.counter) {
        if (res.counter.hit) {
          logs.push(`${target.name} counters for ${res.counter.damage} damage.`);
          if (res.counter.counterKilled) logs.push(`${unit.name} is defeated.`);
        } else {
          logs.push(`${target.name} counters but misses. ${res.counter.missReason || ''}`.trim());
        }
      }
      unit.acted = true;
      return { logs, combat: res, heal: null };
    }
    unit.acted = true;
    logs.push(`${unit.name} finds no target.`);
    return { logs, combat: null, heal: null };
  }

  unit.acted = true;
  return { logs: [`${unit.name} waits.`], combat: null, heal: null };
}
