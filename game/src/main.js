// Lantern Atlas entry point: wires the world, renderer, input and audio
// together, runs the frame loop, and handles level flow (start → play →
// gate reached → next depth → atlas complete).
import { LEVELS } from './config.js';
import { DIRS } from './maze.js';
import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { cellAtPoint, computeLayout, drawScene } from './render.js';
import { applyShotScene } from './shots.js';
import { createRun, firePulse, queuePathTo, startLevel, toggleChalk, tryMove, update } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = params.get('seed') || ('atlas-' + Math.floor(Math.random() * 1e9));
const shot = params.get('shot');

const run = createRun(seed);
const audio = createAudio();
const ui = { mode: 'start', chalkMode: false, muted: false };
let layout = null;
let moveCooldown = 0;
let shiftDown = false;

if (shot) {
  ui.mode = applyShotScene(run, shot);
} else {
  startLevel(run, 0);
}

function announce(text) { status.textContent = text; }

function handleEvent(event) {
  if (event === 'step') audio.step();
  else if (event === 'blocked') audio.bump();
  else if (event === 'ember') { audio.ember(); announce(run.level.message); }
  else if (event === 'unlock') { audio.unlockGate(); announce(run.level.message); }
  else if (event === 'locked') { audio.locked(); announce(run.level.message); }
  else if (event === 'caught') { audio.caught(); announce(run.level.message); }
  else if (event === 'win') {
    audio.win();
    ui.mode = run.levelIndex >= LEVELS.length - 1 ? 'final' : 'win';
    announce('Gate reached. Level complete.');
  }
}

function move(dir) {
  if (ui.mode !== 'play') return;
  run.level.pathQueue = [];
  handleEvent(tryMove(run, dir));
  moveCooldown = shiftDown ? 0.085 : 0.13;
}

function confirm() {
  audio.unlock();
  if (ui.mode === 'start' || ui.mode === 'pause' || ui.mode === 'help') {
    ui.mode = 'play';
    audio.click();
  } else if (ui.mode === 'win') {
    startLevel(run, run.levelIndex + 1);
    ui.mode = 'play';
    audio.click();
    announce('Level ' + (run.levelIndex + 1) + ': ' + run.level.spec.name);
  } else if (ui.mode === 'final') {
    const fresh = createRun('atlas-' + Math.floor(Math.random() * 1e9));
    Object.assign(run, fresh);
    startLevel(run, 0);
    ui.mode = 'play';
    audio.click();
  }
}

const input = attachInput(canvas, {
  onDirection(dir) {
    audio.unlock();
    if (ui.mode === 'start') { confirm(); return; }
    move(dir);
  },
  onPulse() {
    if (ui.mode !== 'play') return;
    if (firePulse(run)) audio.pulse();
    else audio.locked();
  },
  onChalkMode() { ui.chalkMode = !ui.chalkMode; audio.click(); },
  onPause() {
    if (ui.mode === 'play') ui.mode = 'pause';
    else if (ui.mode === 'pause' || ui.mode === 'help') ui.mode = 'play';
  },
  onRestart() {
    if (ui.mode === 'play' || ui.mode === 'pause') {
      startLevel(run, run.levelIndex);
      ui.mode = 'play';
      audio.click();
    }
  },
  onMute() { ui.muted = audio.toggleMute(); },
  onHelp() {
    if (ui.mode === 'play') ui.mode = 'help';
    else if (ui.mode === 'help') ui.mode = 'play';
  },
  onConfirm() { confirm(); },
  onPointer(px, py, rightButton) {
    audio.unlock();
    if (ui.mode !== 'play') { confirm(); return; }
    if (layout) {
      const button = layout.buttons.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
      if (button) {
        if (button.id === 'pulse') { if (firePulse(run)) audio.pulse(); else audio.locked(); }
        else if (button.id === 'chalk') { ui.chalkMode = !ui.chalkMode; audio.click(); }
        else if (button.id === 'restart') { startLevel(run, run.levelIndex); audio.click(); }
        else if (button.id === 'mute') ui.muted = audio.toggleMute();
        return;
      }
      const cell = cellAtPoint(layout, run.level, px, py);
      if (cell) {
        if (rightButton || ui.chalkMode) {
          toggleChalk(run.level, cell.x, cell.y);
          audio.chalk();
        } else if (queuePathTo(run, cell.x, cell.y)) {
          audio.click();
        } else {
          audio.bump();
        }
      }
    }
  },
});

window.addEventListener('keydown', (event) => { if (event.key === 'Shift') shiftDown = true; });
window.addEventListener('keyup', (event) => { if (event.key === 'Shift') shiftDown = false; });

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  const now = nowMs / 1000;

  if (ui.mode === 'play' && !shot) {
    moveCooldown -= dt;
    const held = input.heldDirection();
    if (held && moveCooldown <= 0) {
      run.level.pathQueue = [];
      handleEvent(tryMove(run, held));
      moveCooldown = shiftDown ? 0.085 : 0.13;
    } else if (!held && run.level.pathQueue.length && moveCooldown <= 0) {
      const next = run.level.pathQueue.shift();
      const p = run.level.player;
      const dir = DIRS.find((d) => p.x + d.dx === next.x && p.y + d.dy === next.y);
      if (dir) handleEvent(tryMove(run, dir));
      else run.level.pathQueue = [];
      moveCooldown = 0.11;
    }
    const event = update(run, dt, shiftDown);
    if (event) handleEvent(event);
  } else if (shot) {
    // Screenshot scenes hold still except for glow/pulse animation.
    run.level.messageTimer = Math.max(run.level.messageTimer, 1);
  }

  layout = computeLayout(window.innerWidth, window.innerHeight, run.level);
  drawScene(ctx, run, layout, ui, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
