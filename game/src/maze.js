// Maze generation: an iterative recursive-backtracker carves a perfect maze,
// then a few walls are knocked through ("braiding") so loops exist and a wrong
// turn can be escaped instead of always backtracking. BFS distances decide
// where the exit, embers and shades go, so every placement is reachable and
// deliberately far from the start.
import { shuffled } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 0, opposite: 2 },
  { name: 'east', dx: 1, dy: 0, wall: 1, opposite: 3 },
  { name: 'south', dx: 0, dy: 1, wall: 2, opposite: 0 },
  { name: 'west', dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export function cellKey(x, y) { return x + ',' + y; }
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function cellAt(maze, x, y) { return maze.cells[y * maze.cols + x]; }

export function openNeighbours(maze, x, y) {
  const cell = cellAt(maze, x, y);
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx, ny = y + dir.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function generateMaze(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) cells.push({ x, y, walls: [true, true, true, true], visited: false });
  }
  const maze = { cols, rows, cells };
  const stack = [cellAt(maze, 0, rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = current.x + dir.dx, ny = current.y + dir.dy;
      if (inBounds(maze, nx, ny) && !cellAt(maze, nx, ny).visited) options.push({ dir, next: cellAt(maze, nx, ny) });
    }
    if (!options.length) { stack.pop(); continue; }
    const { dir, next } = options[Math.floor(rng() * options.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  braid(maze, rng, Math.floor(cols * rows * 0.07));
  for (const cell of cells) delete cell.visited;
  return maze;
}

// Knock through extra walls, preferring dead ends, so the maze has loops.
function braid(maze, rng, count) {
  const deadEnds = shuffled(maze.cells.filter((c) => c.walls.filter(Boolean).length === 3), rng);
  let opened = 0;
  for (const cell of deadEnds) {
    if (opened >= count) break;
    const closed = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx, ny = cell.y + dir.dy;
      return cell.walls[dir.wall] && inBounds(maze, nx, ny);
    });
    if (!closed.length) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    cell.walls[dir.wall] = false;
    cellAt(maze, cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
    opened++;
  }
}

// Breadth-first distances (and parents) from a cell, following open passages.
export function distancesFrom(maze, sx, sy) {
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const parent = new Map();
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const { x, y } = queue[head];
    const d = dist.get(cellKey(x, y));
    for (const n of openNeighbours(maze, x, y)) {
      const key = cellKey(n.x, n.y);
      if (dist.has(key)) continue;
      dist.set(key, d + 1);
      parent.set(key, { x, y });
      queue.push({ x: n.x, y: n.y });
    }
  }
  return { dist, parent };
}

// Shortest open path from start to goal as a list of cells (goal last), or null.
export function findPath(maze, sx, sy, gx, gy) {
  if (sx === gx && sy === gy) return [];
  const { dist, parent } = distancesFrom(maze, sx, sy);
  if (!dist.has(cellKey(gx, gy))) return null;
  const path = [];
  let cur = { x: gx, y: gy };
  while (!(cur.x === sx && cur.y === sy)) {
    path.push(cur);
    cur = parent.get(cellKey(cur.x, cur.y));
  }
  return path.reverse();
}

// Choose start (bottom-left), exit (the farthest cell by walking distance),
// ember spots (far dead ends, spread apart) and shade dens (mid-distance).
export function placeFeatures(maze, emberCount, shadeCount, rng) {
  const start = { x: 0, y: maze.rows - 1 };
  const { dist } = distancesFrom(maze, start.x, start.y);
  const byDistance = maze.cells
    .map((c) => ({ x: c.x, y: c.y, d: dist.get(cellKey(c.x, c.y)) ?? 0, walls: c.walls.filter(Boolean).length }))
    .sort((a, b) => b.d - a.d);
  const exit = { x: byDistance[0].x, y: byDistance[0].y };

  const far = byDistance.filter((c) => c.d > maze.cols * 0.55 && !(c.x === exit.x && c.y === exit.y));
  const deadEndsFirst = shuffled(far.filter((c) => c.walls === 3), rng)
    .concat(shuffled(far.filter((c) => c.walls !== 3), rng));
  const embers = [];
  for (const candidate of deadEndsFirst) {
    if (embers.length >= emberCount) break;
    if (embers.some((e) => Math.abs(e.x - candidate.x) + Math.abs(e.y - candidate.y) < 5)) continue;
    embers.push({ x: candidate.x, y: candidate.y, taken: false });
  }
  for (const candidate of deadEndsFirst) {
    if (embers.length >= emberCount) break;
    if (!embers.some((e) => e.x === candidate.x && e.y === candidate.y)) {
      embers.push({ x: candidate.x, y: candidate.y, taken: false });
    }
  }

  const dens = shuffled(byDistance.filter((c) => c.d > maze.cols * 0.8 && c.d < byDistance[0].d * 0.85), rng);
  const shades = [];
  for (const candidate of dens) {
    if (shades.length >= shadeCount) break;
    if (shades.some((s) => Math.abs(s.x - candidate.x) + Math.abs(s.y - candidate.y) < 6)) continue;
    if (embers.some((e) => e.x === candidate.x && e.y === candidate.y)) continue;
    shades.push({ x: candidate.x, y: candidate.y, px: candidate.x, py: candidate.y, home: { x: candidate.x, y: candidate.y } });
  }
  return { start, exit, embers, shades };
}
