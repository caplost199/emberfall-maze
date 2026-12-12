// Maze generation: recursive backtracker for the skeleton, then a braid
// pass that knocks out extra walls so the maze has loops and real route
// choices instead of one forced corridor. Keys hide in far dead ends,
// the exit sits at the farthest reachable cell from the entrance.

import { makeRng, shuffle } from './random.js';

export const WALL = 1;
export const FLOOR = 0;

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const grid = new Uint8Array(cols * rows).fill(WALL);
  const at = (x, y) => y * cols + x;
  const stack = [[1, 1]];
  grid[at(1, 1)] = FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[at(nx, ny)] === WALL;
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rng() * options.length)];
    grid[at(cx + dx / 2, cy + dy / 2)] = FLOOR;
    grid[at(cx + dx, cy + dy)] = FLOOR;
    stack.push([cx + dx, cy + dy]);
  }
  // Braid: open ~14% of remaining interior walls that join two floors,
  // creating loops so a wrong turn is a detour, not a dead stop.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[at(x, y)] !== WALL) continue;
      const horiz = grid[at(x - 1, y)] === FLOOR && grid[at(x + 1, y)] === FLOOR;
      const vert = grid[at(x, y - 1)] === FLOOR && grid[at(x, y + 1)] === FLOOR;
      if ((horiz || vert) && rng() < 0.14) grid[at(x, y)] = FLOOR;
    }
  }
  return { grid, cols, rows, rng };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows &&
    maze.grid[y * maze.cols + x] === FLOOR;
}

// Breadth-first distances from a cell; -1 where unreachable.
export function distanceField(maze, sx, sy) {
  const { cols, rows } = maze;
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const d = dist[y * cols + x];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isFloor(maze, nx, ny) && dist[ny * cols + nx] === -1) {
        dist[ny * cols + nx] = d + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

// Shortest path as a list of cells, or null. Used by wisps to hunt and
// by the screenshot director to lay a believable explored trail.
export function findPath(maze, sx, sy, tx, ty) {
  const { cols } = maze;
  const prev = new Map();
  const seen = new Set([sy * cols + sx]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) {
      const path = [];
      let key = y * cols + x;
      while (key !== undefined) {
        path.push([key % cols, Math.floor(key / cols)]);
        key = prev.get(key);
      }
      return path.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = ny * cols + nx;
      if (isFloor(maze, nx, ny) && !seen.has(key)) {
        seen.add(key);
        prev.set(key, y * cols + x);
        queue.push([nx, ny]);
      }
    }
  }
  return null;
}

function neighbours(maze, x, y) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .filter(([dx, dy]) => isFloor(maze, x + dx, y + dy)).length;
}

// Place entrance, exit, keys, embers and wisp dens for one depth.
export function furnishMaze(maze, depth) {
  const { cols, rows, rng } = maze;
  const start = { x: 1, y: 1 };
  const dist = distanceField(maze, start.x, start.y);
  let exit = start, best = -1;
  const deadEnds = [];
  const floors = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (!isFloor(maze, x, y)) continue;
      const d = dist[y * cols + x];
      floors.push({ x, y, d });
      if (d > best) { best = d; exit = { x, y }; }
      if (neighbours(maze, x, y) === 1 && d > 6) deadEnds.push({ x, y, d });
    }
  }
  // Keys: far dead ends first, spread apart so each is its own expedition.
  const sortedEnds = shuffle(rng, deadEnds.slice()).sort((a, b) => b.d - a.d);
  const keys = [];
  for (const cell of sortedEnds) {
    if (keys.length >= depth.keys) break;
    if (cell.x === exit.x && cell.y === exit.y) continue;
    if (keys.some((k) => Math.abs(k.x - cell.x) + Math.abs(k.y - cell.y) < 7)) continue;
    keys.push({ x: cell.x, y: cell.y, taken: false });
  }
  while (keys.length < depth.keys) {
    const cell = floors[Math.floor(rng() * floors.length)];
    if (cell.d > best * 0.45 && !keys.some((k) => k.x === cell.x && k.y === cell.y)) {
      keys.push({ x: cell.x, y: cell.y, taken: false });
    }
  }
  // Embers: small score pickups scattered along real routes.
  const embers = [];
  const emberCount = Math.floor(floors.length / 9);
  for (let i = 0; i < emberCount; i++) {
    const cell = floors[Math.floor(rng() * floors.length)];
    if (cell.d > 4) embers.push({ x: cell.x, y: cell.y, taken: false, phase: rng() * 6.28 });
  }
  // Wisp dens: mid-to-far floor cells, away from the entrance.
  const dens = [];
  const candidates = floors.filter((c) => c.d > best * 0.35);
  shuffle(rng, candidates);
  for (const cell of candidates) {
    if (dens.length >= depth.wisps) break;
    if (dens.some((w) => Math.abs(w.x - cell.x) + Math.abs(w.y - cell.y) < 6)) continue;
    dens.push({ x: cell.x, y: cell.y });
  }
  return { start, exit, keys, embers, dens, solutionLength: best };
}
