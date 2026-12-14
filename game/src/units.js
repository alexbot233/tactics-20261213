// Unit definitions and factory. Each class has a clear role and distinct stats.
// Abilities:
// - Vanguard: "Shield Bash" deals bonus damage and is sturdy on hills/roads.
// - Ranger: long range bow, weaker up close feel via range but high mobility.
// - Arcanist: "Spark" ignores some terrain defense (magic).
// - Mendicant (healer): can heal allies instead of attacking.
// - Skirmisher (scout): very high movement, can cross forests cheaply.

export const UNIT_DEFS = {
  vanguard: {
    name: 'Vanguard',
    role: 'Frontline',
    maxHp: 26,
    move: 4,
    rangeMin: 1,
    rangeMax: 1,
    attack: 9,
    defense: 4,
    accuracy: 90,
    ability: 'Shield Bash',
    abilityDesc: 'Reliable melee strike. Tough and steady.',
    color: '#5aa7e8',
    enemyColor: '#e07a6a',
    symbol: 'V',
  },
  ranger: {
    name: 'Ranger',
    role: 'Ranged',
    maxHp: 18,
    move: 4,
    rangeMin: 2,
    rangeMax: 3,
    attack: 8,
    defense: 2,
    accuracy: 85,
    ability: 'Volley',
    abilityDesc: 'Strikes from afar. Keep distance.',
    color: '#7fd07a',
    enemyColor: '#f09a6a',
    symbol: 'R',
  },
  arcanist: {
    name: 'Arcanist',
    role: 'Mage',
    maxHp: 16,
    move: 3,
    rangeMin: 1,
    rangeMax: 2,
    attack: 10,
    defense: 1,
    accuracy: 88,
    ability: 'Spark',
    abilityDesc: 'Magic bolt that ignores terrain defense.',
    magic: true,
    color: '#c79bff',
    enemyColor: '#ff9ad1',
    symbol: 'A',
  },
  mendicant: {
    name: 'Mendicant',
    role: 'Healer',
    maxHp: 17,
    move: 3,
    rangeMin: 1,
    rangeMax: 1,
    attack: 5,
    defense: 2,
    accuracy: 95,
    heal: 9,
    healRange: 1,
    ability: 'Mend',
    abilityDesc: 'Heals an adjacent ally instead of attacking.',
    color: '#7ee0c8',
    enemyColor: '#f2b07a',
    symbol: 'M',
  },
  skirmisher: {
    name: 'Skirmisher',
    role: 'Scout',
    maxHp: 18,
    move: 5,
    rangeMin: 1,
    rangeMax: 1,
    attack: 7,
    defense: 2,
    accuracy: 92,
    ability: 'Swiftcut',
    abilityDesc: 'Fast mover. Great for flanks and objectives.',
    forestWalker: true,
    color: '#f2c86b',
    enemyColor: '#f2a66b',
    symbol: 'S',
  },
  brute: {
    name: 'Brute',
    role: 'Heavy',
    maxHp: 30,
    move: 3,
    rangeMin: 1,
    rangeMax: 1,
    attack: 11,
    defense: 5,
    accuracy: 80,
    ability: 'Slam',
    abilityDesc: 'Slow but devastating. Hard to bring down.',
    color: '#d7a36a',
    enemyColor: '#d96a5a',
    symbol: 'B',
  },
};

let nextId = 1;
export function resetUnitIds() { nextId = 1; }

export function makeUnit(type, team, x, y, extra = {}) {
  const def = UNIT_DEFS[type];
  if (!def) throw new Error(`Unknown unit type: ${type}`);
  return {
    id: nextId++,
    type,
    team, // 'player' | 'enemy'
    x,
    y,
    hp: def.maxHp,
    maxHp: def.maxHp,
    move: def.move,
    rangeMin: def.rangeMin,
    rangeMax: def.rangeMax,
    attack: def.attack,
    defense: def.defense,
    accuracy: def.accuracy,
    heal: def.heal || 0,
    healRange: def.healRange || 0,
    magic: !!def.magic,
    forestWalker: !!def.forestWalker,
    name: def.name,
    role: def.role,
    ability: def.ability,
    abilityDesc: def.abilityDesc,
    symbol: def.symbol,
    color: team === 'player' ? def.color : def.enemyColor,
    acted: false,
    moved: false,
    // For UI/status
    facing: team === 'player' ? 1 : -1,
    ...extra,
  };
}

export function isAlive(unit) {
  return unit && unit.hp > 0;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function unitAt(units, x, y) {
  return units.find(u => isAlive(u) && u.x === x && u.y === y) || null;
}

export function hpPct(unit) {
  return unit.hp / unit.maxHp;
}
