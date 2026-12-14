// Combat resolution and previews. Pure logic (no rendering).

import { terrainAt } from './grid.js';
import { isAlive } from './units.js';

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function terrainDefenseBonus(map, x, y, isMagic) {
  if (isMagic) return 0;
  const t = terrainAt(map, x, y);
  return t.defense || 0;
}

export function hitChance(attacker, defender, map) {
  const terrain = terrainAt(map, defender.x, defender.y);
  // terrain gives evasion-like penalty
  let chance = attacker.accuracy - (terrain.defense ? terrain.defense / 2 : 0);
  // adjacent melee is slightly more reliable
  if (attacker.rangeMax === 1) chance += 2;
  return clamp(Math.round(chance), 55, 99);
}

export function damageEstimate(attacker, defender, map) {
  const defBonus = terrainDefenseBonus(map, defender.x, defender.y, attacker.magic);
  const raw = attacker.attack - (defender.defense + defBonus);
  // small variance band for feel, but deterministic preview shows range
  const base = Math.max(1, raw);
  return {
    min: Math.max(1, base - 1),
    max: base + 1,
    base,
    defBonus,
  };
}

export function rollDamage(attacker, defender, map, rng) {
  const est = damageEstimate(attacker, defender, map);
  // pick min/base/max with slight bias to base
  const roll = rng();
  let dmg = est.base;
  if (roll < 0.2) dmg = est.min;
  else if (roll > 0.8) dmg = est.max;
  return clamp(dmg, 1, 99);
}

export function rollHit(attacker, defender, map, rng) {
  const chance = hitChance(attacker, defender, map);
  const roll = Math.floor(rng() * 100) + 1;
  return { hit: roll <= chance, roll, chance };
}

export function previewCombat(attacker, defender, map) {
  const chance = hitChance(attacker, defender, map);
  const dmg = damageEstimate(attacker, defender, map);
  const canCounter = canCounterattack(attacker, defender, map);
  let counter = null;
  if (canCounter) {
    // counter assumes defender survives? we show potential
    const cdmg = damageEstimate(defender, attacker, map);
    const cchance = hitChance(defender, attacker, map);
    counter = { min: cdmg.min, max: cdmg.max, chance: cchance };
  }
  return {
    chance,
    min: dmg.min,
    max: dmg.max,
    defBonus: dmg.defBonus,
    counter,
  };
}

export function canCounterattack(attacker, defender, map) {
  if (!isAlive(defender)) return false;
  if (defender.heal > 0 && defender.attack <= 5) {
    // healers do not counter strongly; allow only if in range and they have some attack
  }
  const dist = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y);
  return dist >= defender.rangeMin && dist <= defender.rangeMax;
}

export function performAttack(attacker, defender, map, rng) {
  const result = {
    attackerId: attacker.id,
    defenderId: defender.id,
    hit: false,
    chance: 0,
    damage: 0,
    defenderHpAfter: defender.hp,
    counter: null,
    killed: false,
    counterKilled: false,
    missReason: null,
  };

  const hitRoll = rollHit(attacker, defender, map, rng);
  result.chance = hitRoll.chance;
  if (!hitRoll.hit) {
    result.hit = false;
    result.missReason = pickMissReason(attacker, defender, map, hitRoll);
  } else {
    const dmg = rollDamage(attacker, defender, map, rng);
    defender.hp = Math.max(0, defender.hp - dmg);
    result.hit = true;
    result.damage = dmg;
    result.defenderHpAfter = defender.hp;
    result.killed = defender.hp <= 0;
  }

  // Counterattack if defender alive and in range
  if (!result.killed && canCounterattack(attacker, defender, map)) {
    const cHit = rollHit(defender, attacker, map, rng);
    const counter = {
      hit: false,
      chance: cHit.chance,
      damage: 0,
      attackerHpAfter: attacker.hp,
      missReason: null,
    };
    if (!cHit.hit) {
      counter.missReason = pickMissReason(defender, attacker, map, cHit);
    } else {
      const cdmg = rollDamage(defender, attacker, map, rng);
      attacker.hp = Math.max(0, attacker.hp - cdmg);
      counter.hit = true;
      counter.damage = cdmg;
      counter.attackerHpAfter = attacker.hp;
      counter.counterKilled = attacker.hp <= 0;
    }
    result.counter = counter;
  }

  return result;
}

function pickMissReason(attacker, defender, map, hitRoll) {
  const t = terrainAt(map, defender.x, defender.y);
  if (t.defense >= 10 && hitRoll.roll > hitRoll.chance - 10) {
    return `${defender.name} used ${t.name.toLowerCase()} cover.`;
  }
  if (t.name === 'Forest' && hitRoll.roll > hitRoll.chance - 15) {
    return `${defender.name} slipped behind the trees.`;
  }
  if (hitRoll.roll >= 95) {
    return `${attacker.name} overextended and missed.`;
  }
  return `${attacker.name}'s attack went wide.`;
}

export function performHeal(healer, target) {
  const before = target.hp;
  const amount = healer.heal;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  const healed = target.hp - before;
  return { healerId: healer.id, targetId: target.id, healed, targetHpAfter: target.hp };
}
