// Canvas renderer for Mossfall Tactics.
// Draws map, terrain, units, overlays, cursor, HUD, menus, and combat previews.

import { TILE, MAP_W, MAP_H, HUD_H, CANVAS_W, CANVAS_H, COLORS, TERRAIN, PHASE } from './config.js';
import { terrainAt, key } from './grid.js';
import { isAlive, hpPct } from './units.js';
import { getSelectedUnit, cursorUnit } from './turns.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  ctx.imageSmoothingEnabled = false;

  // Fixed, disjoint HUD columns: unit | tile | log. All text in a column is
  // measured against its width, so nothing can run into the neighbouring panel.
  const HUD = {
    unitX: 12, unitW: 204,
    tileX: 232, tileW: 188,
    logX: 436, logW: 224,
    divider1: 224, divider2: 428,
  };

  function clear() {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  function draw(state) {
    clear();
    // The title is always the clean, empty terrain backdrop - never a battle board
    // left over from a finished or abandoned campaign.
    if (state.phase === PHASE.TITLE || !state.map) {
      drawTitleScreen(state);
      return;
    }

    ctx.save();
    // screen shake
    if (state.anim && state.anim.shake > 0) {
      const s = state.anim.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
      state.anim.shake *= 0.8;
      if (state.anim.shake < 0.5) state.anim.shake = 0;
    }

    drawMap(state);
    drawMoveRange(state);
    drawAttackRange(state);
    drawPath(state);
    drawGrid();
    drawUnits(state);
    drawCursor(state);
    drawFlash(state);
    ctx.restore();

    drawHud(state);

    if (state.phase === PHASE.WIN) drawEndOverlay(state, true);
    if (state.phase === PHASE.LOSE) drawEndOverlay(state, false);
    if (state.phase === PHASE.CAMPAIGN) drawCampaignOverlay(state);
  }

  function drawMap(state) {
    const map = state.map;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const tname = map.terrain[y][x];
        const t = TERRAIN[tname] || TERRAIN.plain;
        const px = x * TILE;
        const py = y * TILE;
        ctx.fillStyle = t.color;
        ctx.fillRect(px, py, TILE, TILE);
        // details
        ctx.fillStyle = t.detail;
        if (tname === 'forest') {
          // trees
          drawTree(px + 12, py + 26);
          drawTree(px + 30, py + 18);
          drawTree(px + 34, py + 36);
        } else if (tname === 'road') {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.fillRect(px + 6, py + 20, TILE - 12, 4);
          ctx.fillRect(px + 10, py + 30, TILE - 20, 3);
        } else if (tname === 'water') {
          ctx.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 16);
          ctx.quadraticCurveTo(px + 16, py + 10, px + 24, py + 16);
          ctx.quadraticCurveTo(px + 32, py + 22, px + 42, py + 16);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 32);
          ctx.quadraticCurveTo(px + 16, py + 26, px + 24, py + 32);
          ctx.quadraticCurveTo(px + 32, py + 38, px + 42, py + 32);
          ctx.stroke();
        } else if (tname === 'rock') {
          ctx.fillStyle = '#5a5854';
          ctx.fillRect(px + 8, py + 20, 18, 18);
          ctx.fillStyle = '#7f7c76';
          ctx.fillRect(px + 20, py + 12, 18, 24);
          ctx.fillStyle = '#4a4846';
          ctx.fillRect(px + 12, py + 30, 10, 8);
        } else if (tname === 'hill') {
          ctx.fillStyle = '#6a6a45';
          ctx.beginPath();
          ctx.moveTo(px + 6, py + 38);
          ctx.lineTo(px + 24, py + 12);
          ctx.lineTo(px + 42, py + 38);
          ctx.closePath();
          ctx.fill();
        } else if (tname === 'shrine') {
          ctx.fillStyle = '#6a5a7a';
          ctx.fillRect(px + 14, py + 14, 20, 22);
          ctx.fillStyle = '#b7a4d6';
          ctx.fillRect(px + 21, py + 20, 6, 10);
          ctx.fillStyle = 'rgba(255,230,150,0.25)';
          ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
        } else {
          // plain grass speckles
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(px + 10, py + 10, 2, 2);
          ctx.fillRect(px + 28, py + 30, 2, 2);
          ctx.fillRect(px + 38, py + 14, 2, 2);
        }
      }
    }
  }

  function drawTree(x, y) {
    ctx.fillStyle = '#5a3e2a';
    ctx.fillRect(x - 2, y, 4, 8);
    ctx.fillStyle = '#2f7a3a';
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x - 8, y + 2);
    ctx.lineTo(x + 8, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a8f45';
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(x - 6, y + 2);
    ctx.lineTo(x + 6, y + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawGrid() {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x <= MAP_W; x++) {
      ctx.beginPath();
      ctx.moveTo(x * TILE + 0.5, 0);
      ctx.lineTo(x * TILE + 0.5, MAP_H * TILE);
      ctx.stroke();
    }
    for (let y = 0; y <= MAP_H; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * TILE + 0.5);
      ctx.lineTo(MAP_W * TILE, y * TILE + 0.5);
      ctx.stroke();
    }
  }

  function drawMoveRange(state) {
    if (!state.moveRange) return;
    for (const [k, node] of state.moveRange.entries()) {
      // don't paint origin as strongly
      ctx.fillStyle = COLORS.move;
      ctx.fillRect(node.x * TILE, node.y * TILE, TILE, TILE);
      ctx.strokeStyle = COLORS.moveBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(node.x * TILE + 1.5, node.y * TILE + 1.5, TILE - 3, TILE - 3);
    }
  }

  function drawAttackRange(state) {
    if (!state.attackTiles) return;
    for (const t of state.attackTiles) {
      // avoid overdrawing move range too much; just tint
      ctx.fillStyle = COLORS.attack;
      ctx.fillRect(t.x * TILE, t.y * TILE, TILE, TILE);
      ctx.strokeStyle = COLORS.attackBorder;
      ctx.lineWidth = 1;
      ctx.strokeRect(t.x * TILE + 1.5, t.y * TILE + 1.5, TILE - 3, TILE - 3);
    }
  }

  function drawPath(state) {
    if (!state.pathPreview || state.pathPreview.length < 2) return;
    ctx.strokeStyle = COLORS.path;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < state.pathPreview.length; i++) {
      const p = state.pathPreview[i];
      const cx = p.x * TILE + TILE / 2;
      const cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    // endpoint dot
    const last = state.pathPreview[state.pathPreview.length - 1];
    ctx.fillStyle = COLORS.select;
    ctx.beginPath();
    ctx.arc(last.x * TILE + TILE / 2, last.y * TILE + TILE / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawUnits(state) {
    // draw dead? no. draw living units
    for (const u of state.units) {
      if (!isAlive(u)) continue;
      drawUnit(u, state);
    }
  }

  function drawUnit(u, state) {
    const px = u.x * TILE;
    const py = u.y * TILE;
    const cx = px + TILE / 2;
    const cy = py + TILE / 2;
    const selected = state.selectedUnitId === u.id;
    const hovered = state.cursor.x === u.x && state.cursor.y === u.y;
    const acted = u.acted && u.team === 'player';

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, py + TILE - 7, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // body silhouette varies by class
    const base = u.color;
    const dark = shade(u.color, -30);
    const light = shade(u.color, 25);
    ctx.save();
    if (acted) ctx.globalAlpha = 0.55;

    // selection ring
    if (selected) {
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 18, 0, Math.PI * 2);
      ctx.stroke();
    } else if (hovered) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 18, 0, Math.PI * 2);
      ctx.stroke();
    }

    // class shapes (distinct silhouettes)
    switch (u.type) {
      case 'vanguard':
        // shield + helmet
        drawBody(cx, cy, base, dark, 13, 14);
        ctx.fillStyle = light;
        ctx.fillRect(cx - 14, cy - 2, 7, 14); // shield
        ctx.strokeStyle = '#dce8f5';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - 14, cy - 2, 7, 14);
        ctx.fillStyle = '#d8e6f5';
        ctx.fillRect(cx - 6, cy - 16, 12, 6); // helmet
        break;
      case 'ranger':
        drawBody(cx, cy, base, dark, 11, 13);
        // bow
        ctx.strokeStyle = '#d7c29a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx + 12, cy - 2, 12, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
        ctx.strokeStyle = '#eee';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + 12, cy - 14);
        ctx.lineTo(cx + 12, cy + 10);
        ctx.stroke();
        break;
      case 'arcanist':
        drawBody(cx, cy, base, dark, 11, 14);
        // hat
        ctx.fillStyle = '#8a63c8';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 24);
        ctx.lineTo(cx - 10, cy - 8);
        ctx.lineTo(cx + 10, cy - 8);
        ctx.closePath();
        ctx.fill();
        // staff
        ctx.strokeStyle = '#cfa86a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 11, cy - 18);
        ctx.lineTo(cx + 14, cy + 12);
        ctx.stroke();
        ctx.fillStyle = '#b9f3ff';
        ctx.beginPath();
        ctx.arc(cx + 11, cy - 19, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'mendicant':
        drawBody(cx, cy, base, dark, 11, 14);
        // hood/cross
        ctx.fillStyle = light;
        ctx.fillRect(cx - 2, cy - 18, 4, 10);
        ctx.fillRect(cx - 5, cy - 15, 10, 3);
        // staff
        ctx.strokeStyle = '#d8d2b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 12, cy - 14);
        ctx.lineTo(cx + 12, cy + 12);
        ctx.stroke();
        ctx.strokeStyle = '#d8f0c8';
        ctx.beginPath();
        ctx.arc(cx + 12, cy - 16, 3, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'skirmisher':
        drawBody(cx, cy, base, dark, 10, 13);
        // scarf/dual daggers
        ctx.strokeStyle = '#f6e2a0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 4, cy - 10);
        ctx.lineTo(cx - 16, cy - 4);
        ctx.stroke();
        ctx.strokeStyle = '#d8dbe2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + 10, cy - 8);
        ctx.lineTo(cx + 18, cy + 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy + 2);
        ctx.lineTo(cx - 18, cy - 8);
        ctx.stroke();
        break;
      case 'brute':
        drawBody(cx, cy + 1, base, dark, 15, 15);
        // heavy shoulders/axe
        ctx.fillStyle = dark;
        ctx.fillRect(cx - 16, cy - 10, 8, 6);
        ctx.fillRect(cx + 8, cy - 10, 8, 6);
        ctx.strokeStyle = '#b8a48a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + 14, cy - 18);
        ctx.lineTo(cx + 8, cy + 12);
        ctx.stroke();
        ctx.fillStyle = '#c9ced6';
        ctx.fillRect(cx + 10, cy - 20, 9, 8);
        break;
      default:
        drawBody(cx, cy, base, dark, 11, 14);
    }

    // team marker / facing
    ctx.fillStyle = u.team === 'player' ? '#dff7ff' : '#ffe2dd';
    ctx.fillRect(cx - 3, cy - 4, 2, 2);
    ctx.fillRect(cx + 2, cy - 4, 2, 2);

    ctx.restore();

    // HP bar
    const barW = 34;
    const barH = 5;
    const bx = px + (TILE - barW) / 2;
    const by = py + TILE - 9;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    const pct = hpPct(u);
    ctx.fillStyle = pct > 0.5 ? '#67d07a' : pct > 0.25 ? '#e7c55a' : '#e06b5a';
    ctx.fillRect(bx, by, barW * pct, barH);
    // hp pips for clarity
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, barW, barH);

    // acted marker
    if (u.acted && u.team === 'player') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      // small check dot
    }
  }

  function drawBody(cx, cy, base, dark, w, h) {
    // legs
    ctx.fillStyle = dark;
    ctx.fillRect(cx - 6, cy + 4, 4, 10);
    ctx.fillRect(cx + 2, cy + 4, 4, 10);
    // torso
    ctx.fillStyle = base;
    roundRect(cx - w / 2, cy - h / 2, w, h, 3, true, false);
    // head
    ctx.fillStyle = '#f2d6b3';
    ctx.beginPath();
    ctx.arc(cx, cy - h / 2 - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function drawCursor(state) {
    const x = state.cursor.x;
    const y = state.cursor.y;
    if (x < 0 || y < 0) return;
    const px = x * TILE;
    const py = y * TILE;
    // outer
    ctx.strokeStyle = COLORS.select;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
    // corner ticks
    ctx.strokeStyle = '#fff6bf';
    ctx.lineWidth = 2;
    const c = 8;
    const corners = [
      [px + 2, py + 2, 1, 1],
      [px + TILE - 2, py + 2, -1, 1],
      [px + 2, py + TILE - 2, 1, -1],
      [px + TILE - 2, py + TILE - 2, -1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * c);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + sx * c, cy);
      ctx.stroke();
    }
  }

  function drawFlash(state) {
    const f = state.anim && state.anim.flash;
    if (!f || f.t <= 0) return;
    ctx.fillStyle = f.color;
    ctx.globalAlpha = Math.min(0.45, f.t * 0.04);
    ctx.fillRect(f.x * TILE, f.y * TILE, TILE, TILE);
    ctx.globalAlpha = 1;
    f.t -= 1;
  }

  function drawHud(state) {
    const y0 = MAP_H * TILE;
    // panel background
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, y0, CANVAS_W, HUD_H);
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y0 + 1);
    ctx.lineTo(CANVAS_W, y0 + 1);
    ctx.stroke();

    // Column separators stop above the controls hint, which spans the panel.
    ctx.strokeStyle = 'rgba(160, 190, 140, 0.35)';
    ctx.lineWidth = 1;
    for (const dx of [HUD.divider1, HUD.divider2]) {
      ctx.beginPath();
      ctx.moveTo(dx + 0.5, y0 + 8);
      ctx.lineTo(dx + 0.5, y0 + 116);
      ctx.stroke();
    }

    // Header: phase on the left, turn-order queue immediately to its right.
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 13px monospace';
    const phaseLabel = state.activeTeam === 'player' ? 'Player Phase' : 'Enemy Phase';
    drawFitted(`Turn ${state.turn}  ${phaseLabel}`, HUD.unitX, y0 + 16, HUD.unitW);

    // The map name has its own line in the unit column, clear of the phase label.
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = COLORS.accent;
    drawFitted(`Map: ${state.map ? state.map.name : '—'}`, HUD.unitX, y0 + 34, HUD.unitW);
    ctx.fillStyle = COLORS.muted;
    drawFitted('Tile Info', HUD.tileX, y0 + 34, HUD.tileW);
    drawFitted('Battle Log', HUD.logX, y0 + 34, HUD.logW);
    drawTurnOrder(state, HUD.tileX, y0 + 16, CANVAS_W - 12 - HUD.tileX);

    // Three disjoint columns, each confined to its own fixed x range.
    const sel = getSelectedUnit(state);
    const hover = cursorUnit(state);
    const show = sel || hover;
    if (show) {
      drawUnitInfo(show, HUD.unitX, y0 + 46, show === sel);
    } else {
      ctx.fillStyle = COLORS.muted;
      ctx.font = '11px monospace';
      const lines = wrapLines('Hover or select a unit for details.', HUD.unitW, 2);
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], HUD.unitX, y0 + 46 + i * 14);
    }

    drawTerrainAndPreview(state, HUD.tileX, y0);
    drawLog(state, HUD.logX, y0);

    // Bottom controls hint: fitted to the full panel width.
    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px monospace';
    drawFitted(controlsHint(state), HUD.unitX, CANVAS_H - 8, CANVAS_W - HUD.unitX * 2);

    // Menu overlay (action menu)
    if (state.mode === 'menu' && state.menuOptions.length > 0) {
      drawActionMenu(state);
    }
  }

  function textWidth(s) {
    return ctx.measureText(s).width;
  }

  /** Clip a single line to maxW, leaving a visible ellipsis when it does not fit. */
  function ellipsize(s, maxW) {
    const ell = '…';
    if (textWidth(s) <= maxW) return s;
    let lo = 0;
    let hi = s.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (textWidth(s.slice(0, mid) + ell) <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return (lo > 0 ? s.slice(0, lo) : '') + ell;
  }

  function drawFitted(text, x, y, maxW) {
    ctx.fillText(ellipsize(String(text), maxW), x, y);
  }

  /** Word-wrap to maxLines; any overflow is folded into the last line with '…'. */
  function wrapLines(text, maxW, maxLines) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate) <= maxW) {
        line = candidate;
        continue;
      }
      if (line) {
        lines.push(line);
        line = '';
      }
      if (textWidth(word) <= maxW) {
        line = word;
        continue;
      }
      // Very long single word: break it between characters.
      let part = '';
      for (const ch of word) {
        if (part && textWidth(part + ch) > maxW) {
          lines.push(part);
          part = ch;
        } else {
          part += ch;
        }
      }
      line = part;
    }
    if (line) lines.push(line);
    if (lines.length <= maxLines) return lines;
    const out = lines.slice(0, maxLines);
    out[maxLines - 1] = ellipsize(lines.slice(maxLines - 1).join(' '), maxW);
    return out;
  }

  /** Units still to act this phase, followed by the other side's phase: the turn order. */
  function upcomingUnits(state) {
    if (!state.map || (state.phase !== PHASE.PLAYER && state.phase !== PHASE.ENEMY)) return [];
    const alive = state.units.filter(isAlive);
    const byId = (a, b) => a.id - b.id;
    const players = alive.filter(u => u.team === 'player').sort(byId);
    const enemies = alive.filter(u => u.team === 'enemy').sort(byId);
    if (state.phase === PHASE.ENEMY) {
      return [...enemies.filter(u => !u.acted), ...players];
    }
    return [...players.filter(u => !u.acted), ...enemies];
  }

  function drawTurnOrder(state, x, baseline, maxW) {
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = COLORS.muted;
    const label = 'TURN ORDER:';
    ctx.fillText(label, x, baseline);
    let cx = x + textWidth(label) + 6;
    const right = x + maxW;
    const order = upcomingUnits(state);
    if (order.length === 0) {
      ctx.font = '11px monospace';
      drawFitted('awaiting deployment', cx, baseline, right - cx);
      return;
    }

    const chipH = 15;
    let shown = 0;
    for (let i = 0; i < order.length; i++) {
      const u = order[i];
      ctx.font = '11px monospace';
      const chipW = textWidth(u.name) + 27;
      const moreW = i + 1 < order.length ? textWidth(`+${order.length - i - 1}`) + 10 : 0;
      if (cx + chipW + moreW > right) break;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(cx, baseline - chipH + 3, chipW, chipH, 3, true, false);
      // Team-colour icon with the unit's class letter.
      ctx.fillStyle = u.team === 'player' ? COLORS.player : COLORS.enemy;
      ctx.fillRect(cx + 3, baseline - chipH + 6, 9, 9);
      ctx.fillStyle = '#1a2318';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(u.symbol, cx + 7.5, baseline - chipH + 13);
      ctx.textAlign = 'start';
      ctx.font = '11px monospace';
      ctx.fillStyle = u.acted || u.team === 'enemy' ? COLORS.muted : COLORS.text;
      drawFitted(u.name, cx + 15, baseline, chipW - 18);
      cx += chipW + 4;
      shown++;
    }
    if (shown < order.length) {
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = COLORS.accent;
      drawFitted(`+${order.length - shown}`, cx, baseline, right - cx);
    }
  }

  function drawUnitInfo(u, x, y, isSelected) {
    ctx.fillStyle = u.color;
    ctx.fillRect(x, y - 10, 8, 8);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 12px monospace';
    const teamTag = u.team === 'player' ? 'Ally' : 'Enemy';
    drawFitted(`${u.name} (${teamTag} ${u.role})`, x + 12, y, HUD.unitW - 12);

    ctx.font = '12px monospace';
    ctx.fillStyle = COLORS.muted;
    drawFitted(`HP ${u.hp}/${u.maxHp}  ATK ${u.attack}  DEF ${u.defense}`, x, y + 14, HUD.unitW);
    drawFitted(`MOV ${u.move}  RNG ${u.rangeMin}-${u.rangeMax}  ACC ${u.accuracy}%`, x, y + 28, HUD.unitW);

    ctx.font = '11px monospace';
    ctx.fillStyle = '#d9e8c8';
    const ab = u.heal > 0 ? `${u.ability}: heals ${u.heal} HP` : `${u.ability}`;
    drawFitted(ab, x, y + 42, HUD.unitW);

    ctx.fillStyle = isSelected ? COLORS.accent : COLORS.muted;
    const status = isSelected ? (u.acted ? '[Acted] - spent' : '[Selected] - ready') : (u.acted ? '[Acted]' : '[Hover]');
    drawFitted(status, x, y + 56, HUD.unitW);
  }

  function drawTerrainAndPreview(state, x, y0) {
    const y = y0 + 46;
    const t = terrainAt(state.map, state.cursor.x, state.cursor.y);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 12px monospace';
    drawFitted(`Tile: ${t.name}`, x, y, HUD.tileW);

    ctx.fillStyle = COLORS.muted;
    ctx.font = '11px monospace';
    const defText = t.defense ? `+${t.defense}% def` : 'no def bonus';
    const moveText = t.passable ? `move cost ${t.move}` : 'blocked';
    const tileLines = wrapLines(`${moveText}, ${defText}`, HUD.tileW, 2);
    for (let i = 0; i < tileLines.length; i++) ctx.fillText(tileLines[i], x, y + 14 + i * 13);
    drawFitted(`Cursor: ${state.cursor.x},${state.cursor.y}`, x, y + 40, HUD.tileW);

    // Preview, kept to the two lines left in this column.
    const py = y + 54;
    const p = state.preview;
    if (p && p.type === 'combat') {
      ctx.fillStyle = '#ffd2cc';
      ctx.font = 'bold 11px monospace';
      drawFitted(`Hit ${p.chance}%  Dmg ${p.min}-${p.max}`, x, py, HUD.tileW);
      ctx.fillStyle = COLORS.muted;
      ctx.font = '11px monospace';
      const cover = p.defBonus > 0 ? `cover -${p.defBonus}` : 'no cover';
      const counter = p.counter ? `Counter ${p.counter.chance}%: ${p.counter.min}-${p.counter.max}` : 'No counter';
      drawFitted(`${cover}. ${counter}`, x, py + 13, HUD.tileW);
    } else if (p && p.type === 'heal') {
      ctx.fillStyle = COLORS.good;
      ctx.font = 'bold 11px monospace';
      drawFitted(`Heal ${p.target.name} +${p.amount} HP`, x, py, HUD.tileW);
      ctx.fillStyle = COLORS.muted;
      ctx.font = '11px monospace';
      drawFitted(`${p.target.hp} -> ${Math.min(p.target.maxHp, p.target.hp + p.amount)} HP`, x, py + 13, HUD.tileW);
    } else if (p && p.type === 'move') {
      ctx.fillStyle = COLORS.muted;
      ctx.font = '11px monospace';
      const lines = wrapLines(`Move cost ${p.moveCost}; ${p.targets} target(s) from here.`, HUD.tileW, 2);
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], x, py + i * 13);
    } else {
      ctx.fillStyle = COLORS.muted;
      ctx.font = '11px monospace';
      const lines = wrapLines('Objective: defeat all enemies. Keep your squad alive.', HUD.tileW, 2);
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], x, py + i * 13);
    }
  }

  function drawLog(state, x, y0) {
    const y = y0 + 46;
    ctx.font = '11px monospace';
    const lineH = 13;
    const maxLines = 6;
    const entries = state.log.slice(-6);
    const groups = [];
    let used = 0;
    for (let i = entries.length - 1; i >= 0 && used < maxLines; i--) {
      const lines = wrapLines(entries[i], HUD.logW, Math.min(2, maxLines - used));
      groups.unshift({ lines, newest: i === entries.length - 1 });
      used += lines.length;
    }

    let row = 0;
    for (const group of groups) {
      for (let i = 0; i < group.lines.length && row < maxLines; i++, row++) {
        ctx.fillStyle = group.newest && i === 0 ? '#f3f6ea' : (group.newest ? '#d5dec9' : COLORS.muted);
        ctx.fillText(group.lines[i], x, y + row * lineH);
      }
    }
  }

  function controlsHint(state) {
    if (state.phase === PHASE.TITLE) return 'Enter/Space: start   Mouse: click buttons';
    if (state.phase === PHASE.CAMPAIGN) return 'Enter/Space: deploy   Esc: title';
    if (state.phase === PHASE.WIN || state.phase === PHASE.LOSE) return 'Enter/Space: continue   Esc: title';
    if (state.mode === 'menu') return 'Arrows/WASD: choose   Enter: confirm   Esc: back';
    if (state.mode === 'target') return 'Move cursor to target   Enter: attack   Esc: back';
    if (state.mode === 'heal') return 'Move cursor to ally   Enter: heal   Esc: back';
    if (state.mode === 'move') return 'Arrows/WASD: move cursor   Enter: move/act   Esc: cancel   Tab: next unit   E: end turn';
    if (state.mode === 'enemyInspect') return 'Inspecting enemy range. Esc/Enter: back';
    return 'Arrows/WASD: cursor   Enter: select   Tab: next unit   E: end turn';
  }

  function drawActionMenu(state) {
    const sel = getSelectedUnit(state);
    if (!sel) return;
    const boxW = 200;
    const lineH = 26;
    const boxH = 20 + state.menuOptions.length * lineH + 10;
    // position near unit but keep on screen
    let bx = sel.x * TILE + TILE + 8;
    let by = sel.y * TILE - 10;
    if (bx + boxW > CANVAS_W - 8) bx = sel.x * TILE - boxW - 8;
    if (by + boxH > MAP_H * TILE - 8) by = MAP_H * TILE - boxH - 8;
    if (by < 8) by = 8;

    ctx.fillStyle = 'rgba(20, 28, 22, 0.95)';
    roundRect(bx, by, boxW, boxH, 6, true, false);
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 2;
    roundRect(bx, by, boxW, boxH, 6, false, true);

    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = COLORS.accent;
    ctx.fillText('Choose action', bx + 12, by + 20);

    for (let i = 0; i < state.menuOptions.length; i++) {
      const opt = state.menuOptions[i];
      const oy = by + 42 + i * lineH;
      if (i === state.menuIndex) {
        ctx.fillStyle = 'rgba(255, 226, 120, 0.18)';
        ctx.fillRect(bx + 8, oy - 15, boxW - 16, lineH - 2);
        ctx.fillStyle = COLORS.select;
        ctx.fillText('>', bx + 12, oy);
      }
      ctx.fillStyle = i === state.menuIndex ? COLORS.text : COLORS.muted;
      ctx.font = '13px monospace';
      ctx.fillText(opt.label, bx + 26, oy);
    }
  }

  function drawTitleScreen(state) {
    // Decorative title background (no map loaded)
    ctx.fillStyle = '#1a2318';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // simple decorative grid
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const isForest = (x * 7 + y * 13) % 5 === 0 || (x > 9 && (y + x) % 4 === 0);
        const isRoad = y === 4 || y === 5 || x === 7;
        const isWater = (x === 0 && y > 6) || (x === 13 && y < 2);
        ctx.fillStyle = isWater ? '#3f6f8f' : isRoad ? '#6f6148' : isForest ? '#355a31' : '#567445';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.strokeRect(x * TILE, y * TILE, TILE, TILE);
        if (isForest && !isRoad && !isWater) {
          ctx.fillStyle = '#2f7a3a';
          ctx.beginPath();
          ctx.moveTo(x * TILE + 24, y * TILE + 10);
          ctx.lineTo(x * TILE + 14, y * TILE + 30);
          ctx.lineTo(x * TILE + 34, y * TILE + 30);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    // No units, no move/attack overlays: the title sits over clean terrain only.

    drawHudFrameForTitle(state);
    drawTitleOverlay(state);
  }

  function drawHudFrameForTitle(state) {
    const y0 = MAP_H * TILE;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, y0, CANVAS_W, HUD_H);
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y0 + 1);
    ctx.lineTo(CANVAS_W, y0 + 1);
    ctx.stroke();
    ctx.fillStyle = COLORS.muted;
    ctx.font = '13px monospace';
    ctx.fillText('A turn-based tactics campaign. Positioning, terrain, and teamwork decide the battle.', 20, y0 + 36);
    ctx.fillText('Controls: Arrow keys / WASD move cursor. Enter/Space confirm. Esc cancel.', 20, y0 + 58);
    ctx.fillText('Tab cycles units. E ends turn. Mouse click to select, move, and attack.', 20, y0 + 80);
    ctx.fillStyle = COLORS.accent;
    ctx.fillText('Press Enter or Space to start.', 20, y0 + 110);
  }

  function drawTitleOverlay(state) {
    // dim
    ctx.fillStyle = 'rgba(10, 14, 10, 0.45)';
    ctx.fillRect(0, 0, CANVAS_W, MAP_H * TILE);

    // panel
    const pw = 520;
    const ph = 260;
    const px = (CANVAS_W - pw) / 2;
    const py = 90;
    ctx.fillStyle = 'rgba(20, 30, 20, 0.94)';
    roundRect(px, py, pw, ph, 10, true, false);
    ctx.strokeStyle = '#8fb06f';
    ctx.lineWidth = 2;
    roundRect(px, py, pw, ph, 10, false, true);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f0d8';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('Mossfall Tactics', CANVAS_W / 2, py + 62);

    ctx.fillStyle = '#b9d69a';
    ctx.font = '16px monospace';
    ctx.fillText('A small turn-based tactics campaign', CANVAS_W / 2, py + 96);

    ctx.fillStyle = COLORS.muted;
    ctx.font = '14px monospace';
    ctx.fillText('Lead 4-6 heroes across 3 maps.', CANVAS_W / 2, py + 136);
    ctx.fillText('Use terrain, range, and abilities to outsmart the foe.', CANVAS_W / 2, py + 158);

    // class legend
    const classes = [
      { c: '#5aa7e8', n: 'Vanguard' },
      { c: '#7fd07a', n: 'Ranger' },
      { c: '#c79bff', n: 'Arcanist' },
      { c: '#7ee0c8', n: 'Mendicant' },
      { c: '#f2c86b', n: 'Skirmisher' },
    ];
    let lx = CANVAS_W / 2 - 210;
    const ly = py + 194;
    ctx.font = '11px monospace';
    for (const cl of classes) {
      ctx.fillStyle = cl.c;
      ctx.fillRect(lx, ly - 9, 10, 10);
      ctx.fillStyle = '#dce8d0';
      ctx.textAlign = 'left';
      ctx.fillText(cl.n, lx + 14, ly);
      lx += 86;
    }

    ctx.textAlign = 'center';
    // blink prompt
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    ctx.fillStyle = blink ? COLORS.accent : '#b8a85a';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('Press Enter / Space to Begin', CANVAS_W / 2, py + 236);

    if (state.campaignComplete) {
      ctx.fillStyle = COLORS.good;
      ctx.font = 'bold 14px monospace';
      ctx.fillText('Campaign cleared! Well fought.', CANVAS_W / 2, py + 20);
    }

    ctx.textAlign = 'start';
  }

  function drawEndOverlay(state, won) {
    ctx.fillStyle = won ? 'rgba(20, 40, 20, 0.35)' : 'rgba(40, 15, 15, 0.4)';
    ctx.fillRect(0, 0, CANVAS_W, MAP_H * TILE);

    const pw = 460;
    const ph = 170;
    const px = (CANVAS_W - pw) / 2;
    const py = 150;
    ctx.fillStyle = 'rgba(18, 24, 18, 0.94)';
    roundRect(px, py, pw, ph, 10, true, false);
    ctx.strokeStyle = won ? '#7ed992' : '#e06b5a';
    ctx.lineWidth = 2;
    roundRect(px, py, pw, ph, 10, false, true);

    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#b8f0c0' : '#f0b0a8';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText(won ? 'Victory' : 'Defeat', CANVAS_W / 2, py + 58);

    ctx.fillStyle = COLORS.text;
    ctx.font = '15px monospace';
    if (won) {
      const lastMap = state.mapIndex + 1 >= 3;
      ctx.fillText(lastMap ? 'The shrine is safe. Campaign complete!' : `The enemy breaks at ${state.map ? state.map.name : 'the field'}.`, CANVAS_W / 2, py + 95);
      ctx.fillStyle = COLORS.accent;
      ctx.fillText(lastMap ? 'Press Enter to return to title' : 'Press Enter for next map', CANVAS_W / 2, py + 132);
    } else {
      ctx.fillText('Your squad falls back into the mist.', CANVAS_W / 2, py + 95);
      ctx.fillStyle = COLORS.accent;
      ctx.fillText('Press Enter to return to title', CANVAS_W / 2, py + 132);
    }
    ctx.textAlign = 'start';
  }

  function drawCampaignOverlay(state) {
    ctx.fillStyle = 'rgba(10, 14, 10, 0.45)';
    ctx.fillRect(0, 0, CANVAS_W, MAP_H * TILE);
    const pw = 520;
    const ph = 170;
    const px = (CANVAS_W - pw) / 2;
    const py = 150;
    ctx.fillStyle = 'rgba(20, 30, 20, 0.94)';
    roundRect(px, py, pw, ph, 10, true, false);
    ctx.strokeStyle = '#8fb06f';
    ctx.lineWidth = 2;
    roundRect(px, py, pw, ph, 10, false, true);

    const map = state.map;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`Map ${state.mapIndex + 1} of 3`, CANVAS_W / 2, py + 36);
    ctx.fillStyle = '#f4f0d8';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText(map ? map.name : 'Next Battle', CANVAS_W / 2, py + 74);
    ctx.fillStyle = COLORS.muted;
    ctx.font = '14px monospace';
    ctx.fillText(map ? map.intro : '', CANVAS_W / 2, py + 106);
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 16px monospace';
    ctx.fillText('Press Enter to deploy', CANVAS_W / 2, py + 142);
    ctx.textAlign = 'start';
  }

  // helper needed by drawTitleScreen (uses roundRect defined earlier)
  function shade(hex, amt) {
    // hex like #rrggbb
    const c = hex.replace('#', '');
    const num = parseInt(c, 16);
    const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amt));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
    const b = Math.max(0, Math.min(255, (num & 0xff) + amt));
    return `rgb(${r},${g},${b})`;
  }

  return { draw };
}
