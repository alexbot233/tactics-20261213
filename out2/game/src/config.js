// Global tuning constants for Mossfall Tactics.
// All gameplay numbers live here so balance is easy to adjust.

export const TILE = 48; // pixel size of one grid tile
export const MAP_W = 14;
export const MAP_H = 10;
export const HUD_H = 140; // bottom panel height in pixels
export const CANVAS_W = MAP_W * TILE; // 672
export const CANVAS_H = MAP_H * TILE + HUD_H; // 620

export const COLORS = {
  bg: '#1b1f1a',
  panel: '#1f2a22',
  panelBorder: '#6f8a5b',
  text: '#e8f0df',
  muted: '#a8b79a',
  accent: '#f2d16b',
  danger: '#e06b5a',
  good: '#7ed992',
  player: '#5ec8ff',
  enemy: '#f07a6a',
  grid: 'rgba(255,255,255,0.08)',
  select: '#ffe27a',
  move: 'rgba(120, 210, 140, 0.35)',
  moveBorder: 'rgba(120, 210, 140, 0.9)',
  attack: 'rgba(240, 110, 90, 0.35)',
  attackBorder: 'rgba(240, 110, 90, 0.95)',
  hover: 'rgba(255, 255, 255, 0.18)',
  path: 'rgba(255, 226, 120, 0.75)',
};

export const TERRAIN = {
  plain:  { name: 'Plain',  move: 1, defense: 0, color: '#6a8a55', detail: '#73945d', passable: true },
  forest: { name: 'Forest', move: 2, defense: 15, color: '#3f6a3a', detail: '#2f5a2d', passable: true },
  road:   { name: 'Road',   move: 1, defense: 0, color: '#8a7a5a', detail: '#9a8a68', passable: true, road: true },
  water:  { name: 'Water',  move: 99, defense: 0, color: '#3f6f8f', detail: '#4a84a6', passable: false },
  rock:   { name: 'Rock',   move: 99, defense: 0, color: '#6a6762', detail: '#7a7670', passable: false },
  hill:   { name: 'Hill',   move: 2, defense: 10, color: '#7a7a52', detail: '#8a8a62', passable: true },
  shrine: { name: 'Shrine', move: 1, defense: 5, color: '#7a6a8a', detail: '#8a7a9a', passable: true, shrine: true },
};

// Direction vectors for 4-neighborhood.
export const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export const PHASE = {
  TITLE: 'title',
  PLAYER: 'player',
  ENEMY: 'enemy',
  WIN: 'win',
  LOSE: 'lose',
  CAMPAIGN: 'campaign',
};
