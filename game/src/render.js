// Rendering: the lantern-lit maze on the left, the atlas map that fills in as
// you explore on the right, a counted HUD across the top (time, steps,
// embers, mapped %, score), and start / pause / win overlays.
import { GAME_TAGLINE, GAME_TITLE, LEVELS } from './config.js';
import { cellAt, cellKey } from './maze.js';
import { embersTaken, exitUnlocked, formatTime, mappedPercent } from './world.js';

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function computeLayout(width, height, level) {
  const headerH = 62;
  const sidebarW = Math.min(308, Math.max(248, width * 0.26));
  const pad = 16;
  const boardX = pad, boardY = headerH + 10;
  const boardW = width - sidebarW - pad * 3;
  const boardH = height - boardY - pad;
  const cell = Math.floor(Math.min(boardW / level.maze.cols, boardH / level.maze.rows));
  const mazeW = cell * level.maze.cols, mazeH = cell * level.maze.rows;
  return {
    width, height, headerH, sidebarW, pad,
    board: { x: boardX + (boardW - mazeW) / 2, y: boardY + (boardH - mazeH) / 2, w: mazeW, h: mazeH, cell },
    boardPanel: { x: boardX, y: boardY, w: boardW, h: boardH },
    sidebar: { x: width - sidebarW - pad, y: boardY, w: sidebarW, h: boardH },
    buttons: [],
  };
}

export function cellAtPoint(layout, level, px, py) {
  const b = layout.board;
  const x = Math.floor((px - b.x) / b.cell);
  const y = Math.floor((py - b.y) / b.cell);
  if (x < 0 || y < 0 || x >= level.maze.cols || y >= level.maze.rows) return null;
  return { x, y };
}

function chip(ctx, x, y, label, value, accent) {
  ctx.font = '700 11px ' + SANS;
  const labelW = ctx.measureText(label).width;
  ctx.font = '800 19px ' + SANS;
  const valueW = ctx.measureText(value).width;
  const w = labelW + valueW + 30;
  roundRect(ctx, x, y, w, 40, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(235,240,255,0.62)';
  ctx.font = '700 11px ' + SANS;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 12, y + 21);
  ctx.fillStyle = accent;
  ctx.font = '800 19px ' + SANS;
  ctx.fillText(value, x + 18 + labelW, y + 21);
  return w + 10;
}

function drawHeader(ctx, run, layout) {
  const level = run.level;
  const theme = level.spec.theme;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.glow;
  ctx.font = '800 25px ' + SERIF;
  ctx.fillText('🏮 ' + GAME_TITLE, layout.pad + 2, 32);
  let x = layout.pad + 268;
  const y = 11;
  x += chip(ctx, x, y, 'LEVEL', (run.levelIndex + 1) + '/' + LEVELS.length + ' ' + level.spec.name, '#ffffff');
  x += chip(ctx, x, y, 'TIME', formatTime(level.time), theme.accent);
  x += chip(ctx, x, y, 'STEPS', String(level.steps), theme.accent);
  const embers = '◆'.repeat(embersTaken(level)) + '◇'.repeat(level.embers.length - embersTaken(level));
  x += chip(ctx, x, y, 'EMBERS', embers, '#ffb35c');
  x += chip(ctx, x, y, 'MAPPED', mappedPercent(level) + '%', theme.accent);
  chip(ctx, x, y, 'SCORE', String(run.score), '#ffe9a8');
}

function drawMaze(ctx, run, layout, now) {
  const level = run.level;
  const theme = level.spec.theme;
  const b = layout.board;
  const cell = b.cell;

  roundRect(ctx, layout.boardPanel.x, layout.boardPanel.y, layout.boardPanel.w, layout.boardPanel.h, 18);
  const panelGrad = ctx.createLinearGradient(0, layout.boardPanel.y, 0, layout.boardPanel.y + layout.boardPanel.h);
  panelGrad.addColorStop(0, theme.deep);
  panelGrad.addColorStop(1, '#05070f');
  ctx.fillStyle = panelGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.stroke();

  // Floor: explored cells are warm and inked; the rest is dark parchment.
  for (let y = 0; y < level.maze.rows; y++) {
    for (let x = 0; x < level.maze.cols; x++) {
      const explored = level.explored.has(cellKey(x, y));
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = explored ? theme.floorLit : theme.floor;
      ctx.globalAlpha = explored ? (checker ? 0.95 : 0.82) : (checker ? 0.55 : 0.42);
      ctx.fillRect(b.x + x * cell, b.y + y * cell, cell, cell);
    }
  }
  ctx.globalAlpha = 1;

  // Trail of where the lantern has walked.
  ctx.fillStyle = 'rgba(255,217,138,0.5)';
  for (const step of level.trail) {
    ctx.beginPath();
    ctx.arc(b.x + (step.x + 0.5) * cell, b.y + (step.y + 0.5) * cell, Math.max(2, cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  // Chalk marks the player dropped (right-click / C mode).
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.lineCap = 'round';
  for (const key of level.chalk) {
    const [cx, cy] = key.split(',').map(Number);
    const px = b.x + cx * cell, py = b.y + cy * cell, m = cell * 0.3;
    ctx.beginPath();
    ctx.moveTo(px + m, py + m); ctx.lineTo(px + cell - m, py + cell - m);
    ctx.moveTo(px + cell - m, py + m); ctx.lineTo(px + m, py + cell - m);
    ctx.stroke();
  }

  for (const ember of level.embers) if (!ember.taken) drawEmber(ctx, ember, b, now);

  // Walls: thick golden hedges with a darker under-edge for depth.
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? theme.wallEdge : theme.wall;
    ctx.lineWidth = pass === 0 ? Math.max(5, cell * 0.24) : Math.max(3, cell * 0.15);
    ctx.lineCap = 'round';
    const off = pass === 0 ? 2 : 0;
    ctx.beginPath();
    for (let y = 0; y < level.maze.rows; y++) {
      for (let x = 0; x < level.maze.cols; x++) {
        const walls = cellAt(level.maze, x, y).walls;
        const px = b.x + x * cell, py = b.y + y * cell;
        if (walls[0]) { ctx.moveTo(px, py + off); ctx.lineTo(px + cell, py + off); }
        if (walls[3]) { ctx.moveTo(px + off, py); ctx.lineTo(px + off, py + cell); }
        if (y === level.maze.rows - 1 && walls[2]) { ctx.moveTo(px, py + cell + off); ctx.lineTo(px + cell, py + cell + off); }
        if (x === level.maze.cols - 1 && walls[1]) { ctx.moveTo(px + cell + off, py); ctx.lineTo(px + cell + off, py + cell); }
      }
    }
    ctx.stroke();
  }

  // Exit gate above the walls so its EXIT label is never clipped by a hedge.
  drawExit(ctx, level, b, now);

  // Start marker.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '800 ' + Math.max(10, cell * 0.32) + 'px ' + SANS;
  ctx.fillText('START', b.x + level.start.x * cell + 4, b.y + (level.start.y + 0.88) * cell);

  for (const shade of level.shades) drawShade(ctx, shade, b, now);
  drawPlayer(ctx, level, b, now);

  if (level.pulseFlash > 0) {
    const p = level.player;
    const radius = (1 - level.pulseFlash / 0.8) * cell * 4.6;
    ctx.strokeStyle = 'rgba(255,233,168,' + (level.pulseFlash / 0.8) + ')';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(b.x + (p.px + 0.5) * cell, b.y + (p.py + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (level.hurtFlash > 0) {
    ctx.fillStyle = 'rgba(220,40,60,' + level.hurtFlash * 0.32 + ')';
    roundRect(ctx, layout.boardPanel.x, layout.boardPanel.y, layout.boardPanel.w, layout.boardPanel.h, 18);
    ctx.fill();
  }

  // Message toast.
  if (level.messageTimer > 0 && level.message) {
    ctx.font = '700 17px ' + SANS;
    const w = Math.min(layout.boardPanel.w - 40, ctx.measureText(level.message).width + 36);
    const x = layout.boardPanel.x + (layout.boardPanel.w - w) / 2;
    const y = layout.boardPanel.y + layout.boardPanel.h - 52;
    roundRect(ctx, x, y, w, 38, 12);
    ctx.fillStyle = 'rgba(5,8,18,0.86)';
    ctx.fill();
    ctx.strokeStyle = theme.wall;
    ctx.stroke();
    ctx.fillStyle = '#fff6dd';
    ctx.textAlign = 'center';
    ctx.fillText(level.message, x + w / 2, y + 20);
    ctx.textAlign = 'left';
  }
}

function drawExit(ctx, level, b, now) {
  const cell = b.cell;
  const px = b.x + level.exit.x * cell, py = b.y + level.exit.y * cell;
  const unlocked = exitUnlocked(level);
  const pulse = 0.5 + 0.5 * Math.sin(now * 3.2);
  const glow = ctx.createRadialGradient(px + cell / 2, py + cell / 2, 2, px + cell / 2, py + cell / 2, cell * 1.5);
  glow.addColorStop(0, unlocked ? 'rgba(110,255,170,0.75)' : 'rgba(255,190,90,0.45)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - cell, py - cell, cell * 3, cell * 3);
  // Gate arch.
  ctx.fillStyle = unlocked ? '#1f9d63' : '#8a6420';
  roundRect(ctx, px + cell * 0.14, py + cell * 0.08, cell * 0.72, cell * 0.84, cell * 0.3);
  ctx.fill();
  ctx.fillStyle = unlocked ? '#b8ffd9' : '#ffe3a3';
  roundRect(ctx, px + cell * 0.26, py + cell * 0.2, cell * 0.48, cell * 0.72, cell * 0.22);
  ctx.globalAlpha = 0.65 + pulse * 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#06281a';
  ctx.font = '900 ' + Math.max(11, cell * 0.36) + 'px ' + SANS;
  ctx.textAlign = 'center';
  ctx.fillText(unlocked ? 'EXIT' : '🔒', px + cell / 2, py + cell * 0.56);
  ctx.fillStyle = unlocked ? '#7dffb0' : '#ffd98a';
  ctx.font = '900 ' + Math.max(12, cell * 0.4) + 'px ' + SANS;
  ctx.fillText('EXIT →', px + cell / 2, py - cell * 0.22);
  ctx.textAlign = 'left';
}

function drawEmber(ctx, ember, b, now) {
  const cell = b.cell;
  const cx = b.x + (ember.x + 0.5) * cell;
  const cy = b.y + (ember.y + 0.5) * cell + Math.sin(now * 4 + ember.x) * cell * 0.05;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 0.85);
  glow.addColorStop(0, 'rgba(255,170,60,0.8)');
  glow.addColorStop(1, 'rgba(255,120,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cell, cy - cell, cell * 2, cell * 2);
  ctx.fillStyle = '#ff8c2e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.34);
  ctx.quadraticCurveTo(cx + cell * 0.26, cy - cell * 0.02, cx + cell * 0.16, cy + cell * 0.2);
  ctx.quadraticCurveTo(cx + cell * 0.08, cy + cell * 0.34, cx, cy + cell * 0.34);
  ctx.quadraticCurveTo(cx - cell * 0.08, cy + cell * 0.34, cx - cell * 0.16, cy + cell * 0.2);
  ctx.quadraticCurveTo(cx - cell * 0.26, cy - cell * 0.02, cx, cy - cell * 0.34);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(cx, cy + cell * 0.12, cell * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawShade(ctx, shade, b, now) {
  const cell = b.cell;
  const cx = b.x + (shade.px + 0.5) * cell;
  const cy = b.y + (shade.py + 0.5) * cell + Math.sin(now * 5 + shade.home.x) * cell * 0.04;
  ctx.fillStyle = 'rgba(30,10,50,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + cell * 0.34, cell * 0.3, cell * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(cx - cell * 0.1, cy - cell * 0.18, 2, cx, cy, cell * 0.42);
  body.addColorStop(0, '#7a4fd0');
  body.addColorStop(1, '#2a1450');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.05, cell * 0.32, Math.PI, 0);
  ctx.lineTo(cx + cell * 0.32, cy + cell * 0.3);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(cx + cell * (0.32 - (i + 0.5) * 0.16), cy + cell * 0.18);
    ctx.lineTo(cx + cell * (0.32 - (i + 1) * 0.16), cy + cell * 0.3);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5d7a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * cell * 0.13, cy - cell * 0.08, Math.max(2, cell * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, level, b, now) {
  const cell = b.cell;
  const p = level.player;
  const cx = b.x + (p.px + 0.5) * cell;
  const cy = b.y + (p.py + 0.5) * cell;
  const flicker = 0.92 + 0.08 * Math.sin(now * 11) * Math.sin(now * 7.3);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 2.5 * flicker);
  glow.addColorStop(0, 'rgba(255,220,140,0.55)');
  glow.addColorStop(0.5, 'rgba(255,190,90,0.18)');
  glow.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cell * 2.6, cy - cell * 2.6, cell * 5.2, cell * 5.2);

  if (level.invulnerable > 0 && Math.floor(now * 8) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + cell * 0.36, cell * 0.28, cell * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(cx, cy - cell * 0.4, cx, cy + cell * 0.38);
  cloak.addColorStop(0, '#2e8f86');
  cloak.addColorStop(1, '#14524e');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - cell * 0.42);
  ctx.quadraticCurveTo(cx + cell * 0.34, cy - cell * 0.1, cx + cell * 0.3, cy + cell * 0.36);
  ctx.quadraticCurveTo(cx, cy + cell * 0.26, cx - cell * 0.3, cy + cell * 0.36);
  ctx.quadraticCurveTo(cx - cell * 0.34, cy - cell * 0.1, cx, cy - cell * 0.42);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.16, cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f3d3a';
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.beginPath();
  ctx.arc(cx, cy - cell * 0.16, cell * 0.2, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  ctx.fillStyle = '#223';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * cell * 0.07, cy - cell * 0.15, Math.max(1.4, cell * 0.028), 0, Math.PI * 2);
    ctx.fill();
  }
  // Lantern held out front.
  const lx = cx + cell * 0.34, ly = cy + cell * 0.08 + Math.sin(now * 6) * cell * 0.02;
  ctx.strokeStyle = '#8a6a33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + cell * 0.18, cy + cell * 0.05);
  ctx.lineTo(lx, ly - cell * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.3, 4);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - cell * 0.07, ly - cell * 0.09, cell * 0.14, cell * 0.2, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawSidebar(ctx, run, layout, ui, now) {
  const level = run.level;
  const theme = level.spec.theme;
  const s = layout.sidebar;
  roundRect(ctx, s.x, s.y, s.w, s.h, 18);
  ctx.fillStyle = 'rgba(10,16,34,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.stroke();

  const innerX = s.x + 18, innerW = s.w - 36;
  let y = s.y + 30;
  ctx.fillStyle = theme.glow;
  ctx.font = '800 21px ' + SERIF;
  ctx.fillText('🗺  ATLAS MAP', innerX, y);
  ctx.fillStyle = 'rgba(235,240,255,0.72)';
  ctx.font = '600 13px ' + SANS;
  ctx.fillText('Fills in as you explore — ' + mappedPercent(level) + '% mapped', innerX, y + 24);
  y += 42;

  // Minimap: only explored cells are inked, so the map visibly grows.
  const mapCell = Math.min(innerW / level.maze.cols, 190 / level.maze.rows);
  const mapW = mapCell * level.maze.cols, mapH = mapCell * level.maze.rows;
  const mapX = innerX + (innerW - mapW) / 2, mapY = y;
  roundRect(ctx, mapX - 8, mapY - 8, mapW + 16, mapH + 16, 12);
  ctx.fillStyle = '#0a1020';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.stroke();
  for (let cy = 0; cy < level.maze.rows; cy++) {
    for (let cx = 0; cx < level.maze.cols; cx++) {
      const explored = level.explored.has(cellKey(cx, cy));
      ctx.fillStyle = explored ? theme.floorLit : 'rgba(255,255,255,0.05)';
      ctx.fillRect(mapX + cx * mapCell + 0.5, mapY + cy * mapCell + 0.5, mapCell - 1, mapCell - 1);
      if (explored) {
        const walls = cellAt(level.maze, cx, cy).walls;
        ctx.strokeStyle = theme.wall;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        const px = mapX + cx * mapCell, py = mapY + cy * mapCell;
        if (walls[0]) { ctx.moveTo(px, py); ctx.lineTo(px + mapCell, py); }
        if (walls[3]) { ctx.moveTo(px, py); ctx.lineTo(px, py + mapCell); }
        if (cy === level.maze.rows - 1 && walls[2]) { ctx.moveTo(px, py + mapCell); ctx.lineTo(px + mapCell, py + mapCell); }
        if (cx === level.maze.cols - 1 && walls[1]) { ctx.moveTo(px + mapCell, py); ctx.lineTo(px + mapCell, py + mapCell); }
        ctx.stroke();
      }
    }
  }
  // Exit and embers are marked once their cell has been explored; the exit
  // star always shows so the goal is never a secret.
  ctx.fillStyle = exitUnlocked(level) ? '#7dffb0' : '#ffd98a';
  ctx.font = '900 ' + Math.max(12, mapCell * 1.1) + 'px ' + SANS;
  ctx.textAlign = 'center';
  ctx.fillText('★', mapX + (level.exit.x + 0.5) * mapCell, mapY + (level.exit.y + 0.55) * mapCell);
  ctx.fillStyle = '#ffb35c';
  ctx.font = '900 ' + Math.max(10, mapCell * 0.9) + 'px ' + SANS;
  for (const ember of level.embers) {
    if (!ember.taken && level.explored.has(cellKey(ember.x, ember.y))) {
      ctx.fillText('◆', mapX + (ember.x + 0.5) * mapCell, mapY + (ember.y + 0.55) * mapCell);
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#14524e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mapX + (level.player.px + 0.5) * mapCell, mapY + (level.player.py + 0.5) * mapCell, Math.max(4, mapCell * 0.36), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  y = mapY + mapH + 30;

  // Mapped progress bar.
  roundRect(ctx, innerX, y, innerW, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fill();
  roundRect(ctx, innerX, y, innerW * mappedPercent(level) / 100, 14, 7);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  y += 38;

  ctx.font = '700 15px ' + SANS;
  ctx.fillStyle = '#fff6dd';
  ctx.fillText(exitUnlocked(level) ? '★ Gate OPEN — reach the EXIT!' : '🔒 Gate sealed: ' + embersTaken(level) + '/' + level.embers.length + ' embers', innerX, y);
  y += 28;
  ctx.fillStyle = 'rgba(235,240,255,0.8)';
  ctx.font = '600 13.5px ' + SANS;
  const lines = [
    '◆ ember — collect all to unlock',
    '👻 shade — caught = +10s, restart cell',
    '✕ chalk — mark dead ends yourself',
    '★ exit gate — always marked',
  ];
  for (const line of lines) { ctx.fillText(line, innerX, y); y += 21; }
  y += 8;

  const buttons = [
    { id: 'pulse', label: '✦ Lantern pulse (' + level.pulsesLeft + ')  [Space]' },
    { id: 'chalk', label: (ui.chalkMode ? '✕ Chalk: ON — click cells' : '✕ Chalk marks  [C / right-click]') },
    { id: 'restart', label: '↻ Restart level  [R]' },
    { id: 'mute', label: ui.muted ? '🔇 Sound off  [M]' : '🔊 Sound on  [M]' },
  ];
  layout.buttons = [];
  for (const button of buttons) {
    roundRect(ctx, innerX, y, innerW, 38, 10);
    ctx.fillStyle = button.id === 'chalk' && ui.chalkMode ? 'rgba(255,217,138,0.28)' : 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 14.5px ' + SANS;
    ctx.fillText(button.label, innerX + 14, y + 20);
    layout.buttons.push({ ...button, x: innerX, y, w: innerW, h: 38 });
    y += 48;
  }
  y += 4;
  ctx.fillStyle = 'rgba(235,240,255,0.66)';
  ctx.font = '600 13px ' + SANS;
  for (const line of ['Move: WASD / arrows / click a cell', 'Dash: hold Shift (shades hurry too)', 'Pause P · Help H · Confirm Enter']) {
    ctx.fillText(line, innerX, y);
    y += 20;
  }
}

function drawOverlay(ctx, run, layout, ui) {
  if (ui.mode === 'play') return;
  const level = run.level;
  const theme = level.spec.theme;
  const p = layout.boardPanel;
  ctx.fillStyle = 'rgba(4,6,14,0.66)';
  roundRect(ctx, p.x, p.y, p.w, p.h, 18);
  ctx.fill();
  const w = Math.min(620, p.w - 60), h = ui.mode === 'start' ? 430 : 360;
  const x = p.x + (p.w - w) / 2, y = p.y + (p.h - h) / 2;
  roundRect(ctx, x, y, w, h, 22);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#16233f');
  grad.addColorStop(1, '#0a1020');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = theme.wall;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  let cy = y + 62;
  const title = (text, size, color) => {
    ctx.fillStyle = color;
    ctx.font = '900 ' + size + 'px ' + SERIF;
    ctx.fillText(text, x + w / 2, cy);
    cy += size + 16;
  };
  const line = (text, size = 17, color = 'rgba(240,244,255,0.92)', weight = 600) => {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px ' + SANS;
    ctx.fillText(text, x + w / 2, cy);
    cy += size + 13;
  };

  if (ui.mode === 'start') {
    title('🏮 ' + GAME_TITLE, 46, theme.glow);
    line(GAME_TAGLINE, 17, theme.accent, 700);
    cy += 6;
    line('Explore 5 ever-deeper mazes. Your lantern inks the');
    line('atlas map as you walk — watch it fill in on the right.');
    line('◆ Gather every ember to unseal the glowing EXIT gate.');
    line('👻 Shades hunt by the shortest path. Caught: +10 seconds.');
    line('✦ Space = lantern pulse · ✕ right-click = chalk mark');
    line('Move with WASD / arrows, or click any cell to walk there.');
    cy += 10;
    line('▶  Press ENTER or click to begin Level 1', 20, '#7dffb0', 900);
  } else if (ui.mode === 'win') {
    title('★ GATE REACHED! ★', 40, '#7dffb0');
    line(level.spec.name + ' complete', 19, theme.accent, 800);
    line('Time ' + formatTime(level.time) + '   ·   Steps ' + level.steps + '   ·   Mapped ' + mappedPercent(level) + '%', 19, '#ffffff', 800);
    if (level.winBonus) line('Time bonus +' + level.winBonus.timeBonus + '   ·   Atlas bonus +' + level.winBonus.mapBonus);
    line('Score so far: ' + run.score, 21, '#ffe9a8', 900);
    cy += 8;
    line('▶  ENTER — descend to ' + LEVELS[run.levelIndex + 1].name, 19, '#7dffb0', 900);
  } else if (ui.mode === 'final') {
    title('🏆 ATLAS COMPLETE!', 42, '#ffe9a8');
    line('All 5 depths mapped. The lantern keeper rests.', 18, theme.accent, 700);
    line('Total time ' + formatTime(run.totalTime) + '   ·   Total steps ' + run.totalSteps, 19, '#ffffff', 800);
    line('Times caught by shades: ' + run.catches);
    line('FINAL SCORE: ' + run.score, 26, '#ffe9a8', 900);
    cy += 8;
    line('▶  ENTER — play again with a fresh maze', 19, '#7dffb0', 900);
  } else if (ui.mode === 'pause') {
    title('⏸ PAUSED', 40, theme.glow);
    line('Time ' + formatTime(level.time) + ' · Steps ' + level.steps + ' · Mapped ' + mappedPercent(level) + '%');
    line('▶  P / Esc / click — keep exploring', 19, '#7dffb0', 900);
  } else if (ui.mode === 'help') {
    title('HOW TO PLAY', 36, theme.glow);
    line('WASD / arrows — move · click a cell — walk there');
    line('Shift — dash (shades step faster while you dash)');
    line('Space — lantern pulse: reveal the atlas around you');
    line('Right-click / C — chalk-mark a cell (dead ends!)');
    line('Collect ◆ embers → the ★ EXIT gate unseals.');
    line('Shades hunt within sight. Caught = +10s, embers kept.');
    line('▶  H / click — back to the maze', 18, '#7dffb0', 900);
  }
  ctx.textAlign = 'left';
}

export function drawScene(ctx, run, layout, ui, now) {
  const theme = run.level.spec.theme;
  const bg = ctx.createLinearGradient(0, 0, 0, layout.height);
  bg.addColorStop(0, '#0d1730');
  bg.addColorStop(1, theme.deep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, layout.width, layout.height);
  // Scattered atlas stars.
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 173) % layout.width);
    const sy = ((i * 97) % layout.height);
    ctx.globalAlpha = 0.12 + ((i * 31) % 10) / 40;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  drawHeader(ctx, run, layout);
  drawMaze(ctx, run, layout, now);
  drawSidebar(ctx, run, layout, ui, now);
  drawOverlay(ctx, run, layout, ui);
}
