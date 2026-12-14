// Three campaign maps. Each map is a grid of terrain ids.
// Legend:
// P plain, F forest, R road, W water, K rock, H hill, S shrine
// Maps are 14x10 (MAP_W x MAP_H).
// Spawn lists are {type, x, y}.

const MAP1 = [
  'PPPPPPPRPPPPPP',
  'PPFPPPP RPPFPP',
  'PPFFPPPRPPPFPP',
  'PPPPRRRRRRPPPP',
  'WWPPRPPPRRPPWW',
  'WWPPRPFPPRPPWW',
  'PPPPRRRRRRPPPP',
  'PPFPPPRPPPFPPP',
  'PPFPPPRPPFFPPP',
  'PPPPPPRPPPPPPP',
];

const MAP2 = [
  'PPPRRPPPPFFPPP',
  'PPRRPPPPFFFPPP',
  'PPRPPHHPPFFPPP',
  'RRRPHHHPPRRPPP',
  'PPPPHHHPPPRRWW',
  'WWPPPPPPPPPRWW',
  'WWWRRRRPPPRRPP',
  'PPPRFFRRRRRPPP',
  'PPFRFFFPPPRRPP',
  'PPPRFFPPPPPRRP',
];

const MAP3 = [
  'KPPPRRPPPRRPPK',
  'PPPP RPPPR PPP',
  'PFFPPRSSRRPPFP',
  'PFFPPRSSRRPPFP',
  'RRRRRRRRRRRRRR',
  'WWPPRRWWRRPPWW',
  'WPPPRRPPPRRPPW',
  'PPFPRRPPPRRFPP',
  'PFFPRPPPPPRFFP',
  'KPPPRRPPPRRPPK',
];

function parseRows(rows) {
  // remove spaces (used for readability)
  return rows.map(r => r.replace(/ /g, '').split('').map(ch => {
    switch (ch) {
      case 'P': return 'plain';
      case 'F': return 'forest';
      case 'R': return 'road';
      case 'W': return 'water';
      case 'K': return 'rock';
      case 'H': return 'hill';
      case 'S': return 'shrine';
      default: return 'plain';
    }
  }));
}

export const MAPS = [
  {
    id: 1,
    name: 'Greenford Crossing',
    intro: 'Bandits hold the river crossing. Secure the bridge and rout them.',
    terrain: parseRows(MAP1),
    playerSpawns: [
      { type: 'vanguard', x: 1, y: 4 },
      { type: 'ranger', x: 1, y: 6 },
      { type: 'skirmisher', x: 2, y: 5 },
      { type: 'mendicant', x: 0, y: 5 },
    ],
    enemySpawns: [
      { type: 'brute', x: 11, y: 4 },
      { type: 'ranger', x: 12, y: 6 },
      { type: 'skirmisher', x: 10, y: 2 },
      { type: 'vanguard', x: 12, y: 8 },
    ],
  },
  {
    id: 2,
    name: 'Wolfsbane Ridge',
    intro: 'The raiders have taken the high ground. Use the hills and forest to break them.',
    terrain: parseRows(MAP2),
    playerSpawns: [
      { type: 'vanguard', x: 1, y: 3 },
      { type: 'ranger', x: 0, y: 5 },
      { type: 'skirmisher', x: 1, y: 7 },
      { type: 'mendicant', x: 0, y: 4 },
      { type: 'arcanist', x: 2, y: 5 },
    ],
    enemySpawns: [
      { type: 'brute', x: 11, y: 3 },
      { type: 'ranger', x: 12, y: 1 },
      { type: 'arcanist', x: 12, y: 6 },
      { type: 'skirmisher', x: 10, y: 8 },
      { type: 'vanguard', x: 9, y: 4 },
    ],
  },
  {
    id: 3,
    name: 'Sunken Shrine',
    intro: 'The warband makes its last stand at the old shrine. Finish the fight.',
    terrain: parseRows(MAP3),
    playerSpawns: [
      { type: 'vanguard', x: 1, y: 4 },
      { type: 'ranger', x: 0, y: 2 },
      { type: 'skirmisher', x: 1, y: 7 },
      { type: 'mendicant', x: 0, y: 5 },
      { type: 'arcanist', x: 2, y: 5 },
      { type: 'brute', x: 1, y: 5 },
    ],
    enemySpawns: [
      { type: 'brute', x: 12, y: 4 },
      { type: 'brute', x: 11, y: 6 },
      { type: 'ranger', x: 12, y: 2 },
      { type: 'arcanist', x: 12, y: 7 },
      { type: 'mendicant', x: 11, y: 5 },
      { type: 'skirmisher', x: 10, y: 8 },
      { type: 'vanguard', x: 10, y: 1 },
    ],
  },
];

export function getTerrain(map, x, y) {
  if (y < 0 || y >= map.terrain.length || x < 0 || x >= map.terrain[0].length) return 'rock';
  return map.terrain[y][x];
}
