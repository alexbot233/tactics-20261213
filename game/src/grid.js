// Grid math, movement range (Dijkstra / BFS with terrain costs), and attack range.

import { DIRS, TERRAIN } from './config.js';
import { getTerrain } from './maps.js';
import { unitAt, isAlive } from './units.js';

export function inBounds(map, x, y) {
  return y >= 0 && y < map.terrain.length && x >= 0 && x < map.terrain[0].length;
}

export function terrainAt(map, x, y) {
  return TERRAIN[getTerrain(map, x, y)] || TERRAIN.plain;
}

export function moveCost(map, unit, x, y) {
  const t = terrainAt(map, x, y);
  if (!t.passable) return 99;
  if (unit.forestWalker && getTerrain(map, x, y) === 'forest') return 1;
  return t.move;
}

// Returns a Map keyed by "x,y" -> {x,y,cost,parentKey}
export function computeMoveRange(map, units, unit) {
  const startKey = key(unit.x, unit.y);
  const result = new Map();
  const frontier = [{ x: unit.x, y: unit.y, cost: 0, parentKey: null }];
  result.set(startKey, { x: unit.x, y: unit.y, cost: 0, parentKey: null });

  while (frontier.length > 0) {
    // simple extract-min (small map so linear scan is fine)
    let bestIdx = 0;
    for (let i = 1; i < frontier.length; i++) {
      if (frontier[i].cost < frontier[bestIdx].cost) bestIdx = i;
    }
    const cur = frontier.splice(bestIdx, 1)[0];
    const curKey = key(cur.x, cur.y);
    const bestKnown = result.get(curKey);
    if (bestKnown && bestKnown.cost < cur.cost) continue;

    for (const d of DIRS) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!inBounds(map, nx, ny)) continue;
      const t = terrainAt(map, nx, ny);
      if (!t.passable) continue;
      // cannot pass through enemy units (can pass through allies)
      const occ = unitAt(units, nx, ny);
      if (occ && occ.team !== unit.team) continue;

      const step = moveCost(map, unit, nx, ny);
      const newCost = cur.cost + step;
      if (newCost > unit.move) continue;
      const nk = key(nx, ny);
      const prev = result.get(nk);
      if (!prev || newCost < prev.cost) {
        result.set(nk, { x: nx, y: ny, cost: newCost, parentKey: curKey });
        frontier.push({ x: nx, y: ny, cost: newCost, parentKey: curKey });
      }
    }
  }

  // Remove tiles occupied by other living units (can't end on them), except own tile.
  for (const u of units) {
    if (!isAlive(u)) continue;
    if (u.id === unit.id) continue;
    result.delete(key(u.x, u.y));
  }
  return result;
}

export function key(x, y) { return `${x},${y}`; }
export function parseKey(k) { const [x, y] = k.split(',').map(Number); return { x, y }; }

export function buildPath(moveRange, targetX, targetY) {
  const path = [];
  let k = key(targetX, targetY);
  let node = moveRange.get(k);
  if (!node) return path;
  while (node) {
    path.push({ x: node.x, y: node.y });
    if (node.parentKey == null) break;
    node = moveRange.get(node.parentKey);
  }
  path.reverse();
  return path;
}

// Tiles a unit can attack from a given position.
export function computeAttackRange(map, fromX, fromY, minR, maxR) {
  const tiles = [];
  for (let y = 0; y < map.terrain.length; y++) {
    for (let x = 0; x < map.terrain[0].length; x++) {
      const d = Math.abs(fromX - x) + Math.abs(fromY - y);
      if (d >= minR && d <= maxR) tiles.push({ x, y, d });
    }
  }
  return tiles;
}

export function enemiesInAttackRange(unit, fromX, fromY, units, map) {
  const inRange = computeAttackRange(map, fromX, fromY, unit.rangeMin, unit.rangeMax);
  const targets = [];
  for (const t of inRange) {
    const u = unitAt(units, t.x, t.y);
    if (u && u.team !== unit.team && isAlive(u)) {
      targets.push(u);
    }
  }
  return targets;
}

export function alliesInHealRange(unit, fromX, fromY, units, map) {
  const inRange = computeAttackRange(map, fromX, fromY, 1, unit.healRange || 1);
  const targets = [];
  for (const t of inRange) {
    const u = unitAt(units, t.x, t.y);
    if (u && u.team === unit.team && isAlive(u) && u.id !== unit.id && u.hp < u.maxHp) {
      targets.push(u);
    }
  }
  return targets;
}
