// World state for one run through all five depths: the player, the atlas that
// fills in as cells are explored, embers, hunting shades, chalk marks, the
// lantern pulse, timer, step counter and score.
import { LEVELS, TUNING } from './config.js';
import { cellKey, distancesFrom, findPath, generateMaze, openNeighbours, placeFeatures } from './maze.js';
import { makeRng, pick } from './random.js';

export function createRun(seed) {
  return {
    seed,
    levelIndex: 0,
    totalTime: 0,
    totalSteps: 0,
    score: 0,
    catches: 0,
    finished: false,
    level: null,
  };
}

export function startLevel(run, levelIndex) {
  const spec = LEVELS[levelIndex];
  const rng = makeRng(run.seed + ':level:' + levelIndex);
  const maze = generateMaze(spec.cols, spec.rows, rng);
  const placed = placeFeatures(maze, spec.embers, spec.shades, rng);
  run.levelIndex = levelIndex;
  run.level = {
    spec,
    maze,
    rng: makeRng(run.seed + ':play:' + levelIndex),
    start: placed.start,
    exit: placed.exit,
    embers: placed.embers,
    shades: placed.shades,
    player: { x: placed.start.x, y: placed.start.y, px: placed.start.x, py: placed.start.y, facing: 'east' },
    explored: new Set(),
    trail: [],
    chalk: new Set(),
    pulsesLeft: spec.pulses,
    pulseFlash: 0,
    time: 0,
    steps: 0,
    shadeTimer: 0,
    invulnerable: 0,
    hurtFlash: 0,
    message: 'Gather ' + spec.embers + ' embers to unlock the gate.',
    messageTimer: 4,
    won: false,
    pathQueue: [],
  };
  revealAround(run.level, placed.start.x, placed.start.y, TUNING.revealRadius);
  return run.level;
}

export function embersTaken(level) { return level.embers.filter((e) => e.taken).length; }
export function exitUnlocked(level) { return embersTaken(level) >= level.embers.length; }
export function mappedPercent(level) {
  return Math.round((level.explored.size / (level.maze.cols * level.maze.rows)) * 100);
}

function revealAround(level, cx, cy, radius) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= level.maze.cols || y >= level.maze.rows) continue;
      if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) level.explored.add(cellKey(x, y));
    }
  }
}

function say(level, text, seconds = 2.6) {
  level.message = text;
  level.messageTimer = seconds;
}

// Try to step one cell. Returns an event name for sound/feedback:
// 'step' | 'blocked' | 'ember' | 'unlock' | 'locked' | 'win' | 'caught'.
export function tryMove(run, dir) {
  const level = run.level;
  if (level.won) return 'blocked';
  const player = level.player;
  player.facing = dir.name;
  const open = openNeighbours(level.maze, player.x, player.y).some((n) => n.dir === dir);
  if (!open) return 'blocked';
  player.x += dir.dx;
  player.y += dir.dy;
  level.steps++;
  run.totalSteps++;
  level.trail.push({ x: player.x, y: player.y });
  if (level.trail.length > 400) level.trail.shift();
  revealAround(level, player.x, player.y, TUNING.revealRadius);

  const ember = level.embers.find((e) => !e.taken && e.x === player.x && e.y === player.y);
  if (ember) {
    ember.taken = true;
    run.score += TUNING.emberScore;
    if (exitUnlocked(level)) {
      say(level, 'The gate is open — run for the glowing EXIT!', 4);
      return 'unlock';
    }
    say(level, 'Ember gathered (' + embersTaken(level) + '/' + level.embers.length + '). The atlas grows.');
    return 'ember';
  }
  if (player.x === level.exit.x && player.y === level.exit.y) {
    if (exitUnlocked(level)) {
      level.won = true;
      const timeBonus = Math.max(0, 600 - Math.floor(level.time) * 2);
      const mapBonus = mappedPercent(level) * TUNING.mappedScorePerPercent;
      run.score += 300 + timeBonus + mapBonus;
      level.winBonus = { timeBonus, mapBonus };
      return 'win';
    }
    say(level, 'Sealed. The gate wants ' + (level.embers.length - embersTaken(level)) + ' more ember(s).');
    return 'locked';
  }
  return checkCatch(run) ? 'caught' : 'step';
}

function checkCatch(run) {
  const level = run.level;
  if (level.invulnerable > 0 || level.won) return false;
  const caught = level.shades.some((s) => s.x === level.player.x && s.y === level.player.y);
  if (!caught) return false;
  run.catches++;
  level.time += TUNING.catchPenaltySeconds;
  run.totalTime += TUNING.catchPenaltySeconds;
  level.player.x = level.start.x;
  level.player.y = level.start.y;
  level.player.px = level.start.x;
  level.player.py = level.start.y;
  level.pathQueue = [];
  level.invulnerable = TUNING.invulnerableSeconds;
  level.hurtFlash = 0.7;
  revealAround(level, level.start.x, level.start.y, TUNING.revealRadius);
  say(level, 'A shade snuffed your lantern! +' + TUNING.catchPenaltySeconds + 's, back to the start. Embers kept.', 4);
  return true;
}

// Shades wander their corridors until the lantern comes within sight, then
// they hunt along the shortest path. Dashing makes them step faster.
function stepShades(run, dashing) {
  const level = run.level;
  const { dist } = distancesFrom(level.maze, level.player.x, level.player.y);
  for (const shade of level.shades) {
    const d = dist.get(cellKey(shade.x, shade.y)) ?? 999;
    let next = null;
    if (d <= TUNING.shadeSight && d > 0) {
      const path = findPath(level.maze, shade.x, shade.y, level.player.x, level.player.y);
      if (path && path.length) next = path[0];
    }
    if (!next) {
      const options = openNeighbours(level.maze, shade.x, shade.y);
      if (options.length) next = pick(options, level.rng);
    }
    if (next) { shade.x = next.x; shade.y = next.y; }
  }
  return checkCatch(run);
}

export function firePulse(run) {
  const level = run.level;
  if (level.pulsesLeft <= 0 || level.won) return false;
  level.pulsesLeft--;
  level.pulseFlash = 0.8;
  revealAround(level, level.player.x, level.player.y, TUNING.pulseRadius);
  say(level, 'Lantern pulse! The atlas inks in around you. (' + level.pulsesLeft + ' left)');
  return true;
}

export function toggleChalk(level, x, y) {
  const key = cellKey(x, y);
  if (level.chalk.has(key)) level.chalk.delete(key);
  else level.chalk.add(key);
  return level.chalk.has(key);
}

// Queue a click-to-walk route along open passages.
export function queuePathTo(run, gx, gy) {
  const level = run.level;
  const path = findPath(level.maze, level.player.x, level.player.y, gx, gy);
  if (!path) return false;
  level.pathQueue = path;
  return true;
}

export function update(run, dt, dashing) {
  const level = run.level;
  if (!level || level.won) return null;
  level.time += dt;
  run.totalTime += dt;
  level.messageTimer = Math.max(0, level.messageTimer - dt);
  level.pulseFlash = Math.max(0, level.pulseFlash - dt);
  level.hurtFlash = Math.max(0, level.hurtFlash - dt);
  level.invulnerable = Math.max(0, level.invulnerable - dt);

  // Glide the drawn player toward its logical cell.
  const speed = TUNING.playerSpeed * (dashing ? TUNING.dashMultiplier : 1);
  const p = level.player;
  p.px += Math.sign(p.x - p.px) * Math.min(Math.abs(p.x - p.px), speed * dt);
  p.py += Math.sign(p.y - p.py) * Math.min(Math.abs(p.y - p.py), speed * dt);
  for (const shade of level.shades) {
    shade.px += Math.sign(shade.x - shade.px) * Math.min(Math.abs(shade.x - shade.px), 3.2 * dt);
    shade.py += Math.sign(shade.y - shade.py) * Math.min(Math.abs(shade.y - shade.py), 3.2 * dt);
  }

  let event = null;
  const period = Math.max(0.34, TUNING.shadePeriod - run.levelIndex * 0.05) * (dashing ? 0.72 : 1);
  level.shadeTimer += dt;
  while (level.shadeTimer >= period) {
    level.shadeTimer -= period;
    if (stepShades(run, dashing)) event = 'caught';
  }
  return event;
}

export function formatTime(seconds) {
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ':' + String(s).padStart(2, '0');
}
