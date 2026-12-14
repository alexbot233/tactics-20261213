# Mossfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alexbot233/tactics-20261213/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alexbot233/tactics-20261213/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)


Mossfall Tactics is a small, original turn-based tactics game built for the browser. Lead a squad of heroes across a 3-map campaign, outmaneuver the enemy warband, and secure the Sunken Shrine.

## How to run

Serve the repository locally and open the game:

```bash
node serve.ts
# then open http://localhost:8080
```

You can also open `game/index.html` directly in a desktop browser (the game runs fully offline with no network requests).

## Controls

- **Arrow keys / WASD**: Move cursor
- **Enter / Space**: Confirm (select, move, attack, heal)
- **Esc / Backspace**: Cancel / back
- **Tab / Shift+Tab**: Cycle to next available unit
- **E**: End turn
- **R**: Restart campaign
- **Mouse**: Hover for previews, click to select/move/attack, right-click to cancel

## Gameplay

- **Objective**: Defeat all enemies on each map. Clear all 3 maps to win the campaign.
- **Turn order**: Player phase, then enemy phase. Each unit can move and act once per turn.
- **Terrain**:
  - **Plain/Road**: Easy movement.
  - **Forest/Hill**: Slower movement but grants defense (harder to hit / less damage taken).
  - **Water/Rock**: Impassable.
  - **Shrine**: Light defensive bonus.
- **Units** (6 classes):
  - **Vanguard**: Sturdy frontline melee fighter.
  - **Ranger**: Long-range bow attacks (range 2-3).
  - **Arcanist**: Magic spark that ignores terrain defense.
  - **Mendicant**: Heals adjacent allies instead of attacking.
  - **Skirmisher**: Fast scout; moves through forest easily.
  - **Brute**: Heavy hitter with high HP and defense.
- **Combat**: Hovering a target shows hit chance, damage range, and potential counterattack. Terrain cover affects accuracy and damage. Misses explain why (cover, trees, overextension).

## Project structure

- `game/index.html` — entry page
- `game/src/main.js` — boot, loop, shot-mode setup
- `game/src/config.js` — constants and terrain definitions
- `game/src/maps.js` — campaign map data
- `game/src/units.js` — unit classes and factory
- `game/src/grid.js` — movement/attack range and pathfinding
- `game/src/combat.js` — damage/hit preview and resolution
- `game/src/ai.js` — enemy decision making
- `game/src/turns.js` — game state and turn flow
- `game/src/render.js` — canvas rendering (map, units, HUD, overlays)
- `game/src/input.js` — keyboard and mouse input
- `game/src/random.js` — seeded RNG for deterministic behavior
- `main.ts` — build/dossier handoff script (Node 22)
- `serve.ts` — local static server for development
- `vendor/makefun-game.ts` — dossier helper (do not replace)

## Notes

- No external libraries or network requests.
- Deterministic screenshot scenes available via `?shot=title`, `?shot=play`, `?shot=end`.
- All game names, art, and maps are original.

---

<sub>Entered on [make.fun](https://make.fun/?ref=d5a50dzy&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
