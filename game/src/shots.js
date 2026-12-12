// Screenshot director: ?shot=cover|menu|deep|win&seed=N stages a real,
// deterministic moment of the game — same code, same rules, just a
// keeper who has already walked part of the maze — so the screenshots
// in the repo are honest renders of play, never mock-ups.

import { startDepth, revealAround } from './world.js';
import { findPath } from './maze.js';

// Walk the keeper along the real solution path, exploring as they go,
// until they stand `fraction` of the way through the depth.
function walkSolution(run, fraction, detourKeys) {
  const level = run.level;
  const targets = [];
  if (detourKeys) {
    for (const key of level.keys.slice(0, detourKeys)) targets.push({ x: key.x, y: key.y, key });
  }
  targets.push({ x: level.exit.x, y: level.exit.y });
  let from = { x: level.start.x, y: level.start.y };
  const trail = [];
  for (const target of targets) {
    const path = findPath(level.maze, from.x, from.y, target.x, target.y) || [];
    trail.push(...path.slice(1));
    from = target;
  }
  const stop = Math.max(4, Math.floor(trail.length * fraction));
  for (let i = 0; i < stop; i++) {
    const [x, y] = trail[i];
    revealAround(level, x + 0.5, y + 0.5, level.depth.fog + 0.8);
    if (i % 9 === 4) level.chalkMarks.push({ x, y });
  }
  const [px, py] = trail[stop - 1];
  level.player.x = px + 0.5;
  level.player.y = py + 0.5;
  level.player.face = 1;
  level.steps = stop + 14;
  level.lastCell = { x: px, y: py };
  return trail;
}

export function stageShot(run, shot) {
  if (shot === 'menu') {
    run.state = 'menu';
    startDepth(run, 0);
    run.state = 'menu';
    return;
  }
  if (shot === 'cover') {
    // Depth I mid-run: one key in the satchel, map half filled, a wisp
    // closing in, the sealed gate beacon pointing at the next key.
    startDepth(run, 0);
    const level = run.level;
    walkSolution(run, 0.52, 1);
    level.keys[0].taken = true;
    level.keysHeld = 1;
    level.time = 64;
    level.score = 250 + 40 * 6;
    for (const ember of level.embers.slice(0, 6)) ember.taken = true;
    // bring a wisp into view, alert, a few corridors away
    const wisp = level.wisps[0];
    const near = findPath(level.maze, Math.floor(level.player.x), Math.floor(level.player.y),
      level.keys[1].x, level.keys[1].y) || [];
    const spot = near[Math.min(5, near.length - 1)] || [level.player.x + 3, level.player.y];
    wisp.x = spot[0] + 0.5;
    wisp.y = spot[1] + 0.5;
    wisp.alert = true;
    run.message = 'Ember key 1 of 2 — one more, then the gate';
    run.messageUntil = performance.now() / 1000 + 60;
    return;
  }
  if (shot === 'deep') {
    // Depth III, gate open, pulse just fired: revealed map, stunned
    // wisps, exit beacon lit.
    startDepth(run, 2);
    const level = run.level;
    run.totalScore = 1840;
    walkSolution(run, 0.78, 3);
    for (const key of level.keys) key.taken = true;
    level.keysHeld = level.keys.length;
    level.gateOpen = true;
    level.time = 141;
    level.score = 750 + 40 * 11;
    level.pulsesLeft = 2;
    level.chalkLeft = 4;
    level.pulseFx = { x: level.player.x, y: level.player.y, age: 0.32 };
    revealAround(level, level.player.x, level.player.y, 6.5);
    for (const wisp of level.wisps.slice(0, 2)) {
      wisp.x = level.player.x + (wisp === level.wisps[0] ? 2.6 : -3.1);
      wisp.y = level.player.y + (wisp === level.wisps[0] ? -1.4 : 1.8);
      wisp.stun = 2;
    }
    run.message = 'The exit gate grinds open — follow the beacon!';
    run.messageUntil = performance.now() / 1000 + 60;
    return;
  }
  if (shot === 'win') {
    // Depth cleared panel over the opened gate.
    startDepth(run, 1);
    const level = run.level;
    run.totalScore = 2210;
    walkSolution(run, 0.97, 3);
    level.player.x = level.exit.x + 0.5;
    level.player.y = level.exit.y + 0.5;
    for (const key of level.keys) key.taken = true;
    level.keysHeld = level.keys.length;
    level.gateOpen = true;
    level.time = 98;
    level.steps = 212;
    level.finished = { time: 98, steps: 212, score: 1490, stars: 3, timeBonus: 380 };
    run.message = '';
    run.state = 'depthclear';
  }
}
