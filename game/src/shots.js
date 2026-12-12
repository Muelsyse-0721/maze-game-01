// Screenshot scenes (?shot=cover|deep|win|start&seed=N): deterministic,
// mid-run states built by actually walking the player along real paths, so
// the atlas map, trail, timer and step counter show a genuine run in progress.
import { DIRS, findPath } from './maze.js';
import { startLevel, tryMove } from './world.js';

function walkAlong(run, path) {
  for (const cell of path) {
    const p = run.level.player;
    const dir = DIRS.find((d) => p.x + d.dx === cell.x && p.y + d.dy === cell.y);
    if (!dir) break;
    const event = tryMove(run, dir);
    if (event === 'win' || event === 'caught') break;
  }
  const p = run.level.player;
  p.px = p.x;
  p.py = p.y;
}

function walkTo(run, gx, gy) {
  const p = run.level.player;
  const path = findPath(run.level.maze, p.x, p.y, gx, gy);
  if (path) walkAlong(run, path);
}

// Screenshot walks are staged: shades must not snuff the lantern mid-route,
// and afterwards they are posed a few cells from the player so the threat
// reads in the frame without standing on the player's cell.
function stageShades(run) {
  const level = run.level;
  level.invulnerable = 999;
}
function poseShades(run) {
  const level = run.level;
  level.invulnerable = 0;
  for (const shade of level.shades) {
    if (shade.x === level.player.x && shade.y === level.player.y) {
      shade.x = shade.home.x;
      shade.y = shade.home.y;
    }
    shade.px = shade.x;
    shade.py = shade.y;
  }
}

export function applyShotScene(run, shot) {
  if (shot === 'start') {
    startLevel(run, 0);
    stageShades(run);
    // A few steps in, so the start screen still shows a living maze behind it.
    const ember = run.level.embers[0];
    const path = findPath(run.level.maze, run.level.player.x, run.level.player.y, ember.x, ember.y);
    if (path) walkAlong(run, path.slice(0, 9));
    run.level.time = 14;
    poseShades(run);
    return 'start';
  }
  if (shot === 'deep') {
    run.score = 1450;
    startLevel(run, 3);
    stageShades(run);
    // Collect two embers, then head partway to the third: a filled-in atlas,
    // shades on the board, a bigger violet maze.
    walkTo(run, run.level.embers[0].x, run.level.embers[0].y);
    walkTo(run, run.level.embers[1].x, run.level.embers[1].y);
    const third = run.level.embers[2];
    const path = findPath(run.level.maze, run.level.player.x, run.level.player.y, third.x, third.y);
    if (path) walkAlong(run, path.slice(0, Math.ceil(path.length * 0.55)));
    run.level.time = 96;
    run.level.message = 'Two embers lit. The shades are circling — chalk your dead ends!';
    run.level.messageTimer = 99;
    poseShades(run);
    return 'play';
  }
  if (shot === 'win') {
    run.score = 620;
    startLevel(run, 1);
    stageShades(run);
    for (const ember of run.level.embers.slice()) walkTo(run, ember.x, ember.y);
    walkTo(run, run.level.exit.x, run.level.exit.y);
    run.level.time = 73;
    poseShades(run);
    return 'win';
  }
  // cover (default): level 2, two of three embers gathered, atlas half-inked,
  // player mid-maze with the sealed gate and a shade both in view.
  run.score = 480;
  startLevel(run, 1);
  stageShades(run);
  walkTo(run, run.level.embers[0].x, run.level.embers[0].y);
  walkTo(run, run.level.embers[1].x, run.level.embers[1].y);
  const third = run.level.embers[2];
  const path = findPath(run.level.maze, run.level.player.x, run.level.player.y, third.x, third.y);
  if (path) walkAlong(run, path.slice(0, Math.ceil(path.length * 0.45)));
  run.level.time = 58;
  run.level.message = 'Ember gathered (2/3). One more, then the EXIT gate opens!';
  run.level.messageTimer = 99;
  poseShades(run);
  return 'play';
}
