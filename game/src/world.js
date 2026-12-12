// World state and rules: the keeper, the wisps, keys, the gate, the
// clock and the step counter. Rendering reads this; input feeds it.

import { DEPTHS, TUNING } from './config.js';
import { generateMaze, furnishMaze, isFloor, findPath } from './maze.js';
import { makeRng } from './random.js';

export function createRun(seed) {
  return {
    seed,
    depthIndex: 0,
    totalScore: 0,
    totalTime: 0,
    totalSteps: 0,
    state: 'menu', // menu | playing | paused | depthclear | gameover | victory
    level: null,
    message: '',
    messageUntil: 0,
  };
}

export function startDepth(run, depthIndex) {
  const depth = DEPTHS[depthIndex];
  const maze = generateMaze(depth.cols, depth.rows, run.seed + depthIndex * 7919);
  const furn = furnishMaze(maze, depth);
  run.depthIndex = depthIndex;
  run.level = {
    depth,
    maze,
    start: furn.start,
    exit: furn.exit,
    keys: furn.keys,
    embers: furn.embers,
    solutionLength: furn.solutionLength,
    player: {
      x: furn.start.x + 0.5, y: furn.start.y + 0.5,
      vx: 0, vy: 0, face: 1, walkPhase: 0, moving: false,
      hearts: TUNING.hearts, invuln: 0,
      dashLeft: 0, dashCooldown: 0, dashDir: [1, 0],
    },
    wisps: furn.dens.map((den, i) => ({
      x: den.x + 0.5, y: den.y + 0.5, home: den,
      path: [], repath: i * 0.3, stun: 0, phase: i * 1.7, alert: false,
    })),
    explored: new Uint8Array(depth.cols * depth.rows),
    chalkMarks: [],
    chalkLeft: depth.chalk,
    pulsesLeft: depth.pulses,
    pulseFx: null,
    keysHeld: 0,
    gateOpen: false,
    time: 0,
    steps: 0,
    lastCell: { x: furn.start.x, y: furn.start.y },
    score: 0,
    particles: [],
    shake: 0,
    finished: null,
  };
  revealAround(run.level, run.level.player.x, run.level.player.y, depth.fog + 1.2);
  run.state = 'playing';
  say(run, depth.name + ' — find ' + depth.keys + ' ember keys', 3.2);
  return run.level;
}

export function say(run, text, seconds) {
  run.message = text;
  run.messageUntil = performance.now() / 1000 + seconds;
}

export function revealAround(level, cx, cy, radius) {
  const { cols, rows } = level.maze;
  const x0 = Math.max(0, Math.floor(cx - radius)), x1 = Math.min(cols - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius)), y1 = Math.min(rows - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx * dx + dy * dy <= radius * radius) level.explored[y * cols + x] = 1;
    }
  }
}

function collides(level, x, y, r) {
  const cells = [
    [Math.floor(x - r), Math.floor(y - r)], [Math.floor(x + r), Math.floor(y - r)],
    [Math.floor(x - r), Math.floor(y + r)], [Math.floor(x + r), Math.floor(y + r)],
  ];
  return cells.some(([cx, cy]) => !isFloor(level.maze, cx, cy));
}

function burst(level, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    level.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: 0.7 + Math.random() * 0.5, age: 0, colour, size: 2 + Math.random() * 3,
    });
  }
}

// One fixed step of the simulation. `input` is {x, y, dash, pulse, chalk}
// with x/y in -1..1; `events` collects sound cues for the audio layer.
export function updateWorld(run, input, dt, events) {
  const level = run.level;
  if (!level || run.state !== 'playing') return;
  const p = level.player;
  level.time += dt;
  p.invuln = Math.max(0, p.invuln - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  level.shake = Math.max(0, level.shake - dt * 2.4);

  // --- movement, with dash burst and wall sliding ---
  let mx = input.x, my = input.y;
  const mag = Math.hypot(mx, my);
  if (mag > 1) { mx /= mag; my /= mag; }
  if (input.dash && p.dashCooldown <= 0 && mag > 0.1) {
    p.dashLeft = TUNING.dashTime;
    p.dashCooldown = TUNING.dashCooldown;
    p.dashDir = [mx, my];
    events.push('dash');
  }
  const dashing = p.dashLeft > 0;
  if (dashing) { p.dashLeft -= dt; mx = p.dashDir[0]; my = p.dashDir[1]; }
  const speed = dashing ? TUNING.dashSpeed : TUNING.playerSpeed;
  p.moving = mag > 0.1 || dashing;
  if (p.moving) {
    p.walkPhase += dt * (dashing ? 16 : 10);
    if (Math.abs(mx) > 0.1) p.face = mx > 0 ? 1 : -1;
    const nx = p.x + mx * speed * dt;
    if (!collides(level, nx, p.y, TUNING.playerRadius)) p.x = nx;
    const ny = p.y + my * speed * dt;
    if (!collides(level, p.x, ny, TUNING.playerRadius)) p.y = ny;
    if (dashing && Math.random() < 0.75) {
      level.particles.push({
        x: p.x, y: p.y + 0.2, vx: -mx * 0.6, vy: 0.4,
        life: 0.4, age: 0, colour: '#ffb454', size: 3,
      });
    }
  }
  const cell = { x: Math.floor(p.x), y: Math.floor(p.y) };
  if (cell.x !== level.lastCell.x || cell.y !== level.lastCell.y) {
    level.steps++;
    level.lastCell = cell;
  }
  revealAround(level, p.x, p.y, level.depth.fog + 0.8);

  // --- tools ---
  if (input.pulse && level.pulsesLeft > 0) {
    level.pulsesLeft--;
    level.pulseFx = { x: p.x, y: p.y, age: 0 };
    revealAround(level, p.x, p.y, TUNING.pulseRadius);
    for (const w of level.wisps) {
      if (Math.hypot(w.x - p.x, w.y - p.y) < TUNING.pulseRadius) w.stun = TUNING.pulseStun;
    }
    events.push('pulse');
    say(run, 'Lantern pulse — the map remembers', 1.8);
  }
  if (level.pulseFx) {
    level.pulseFx.age += dt;
    if (level.pulseFx.age > 0.9) level.pulseFx = null;
  }
  if (input.chalk && level.chalkLeft > 0) {
    if (!level.chalkMarks.some((m) => m.x === cell.x && m.y === cell.y)) {
      level.chalkLeft--;
      level.chalkMarks.push({ x: cell.x, y: cell.y });
      events.push('chalk');
    }
  }

  // --- pickups ---
  for (const key of level.keys) {
    if (!key.taken && Math.hypot(key.x + 0.5 - p.x, key.y + 0.5 - p.y) < 0.55) {
      key.taken = true;
      level.keysHeld++;
      level.score += TUNING.keyScore;
      burst(level, key.x + 0.5, key.y + 0.5, '#ffd166', 22, 2.2);
      events.push('key');
      if (level.keysHeld >= level.keys.length) {
        level.gateOpen = true;
        say(run, 'The exit gate grinds open — follow the beacon!', 3.4);
        events.push('gate');
      } else {
        say(run, 'Ember key ' + level.keysHeld + ' of ' + level.keys.length, 2.2);
      }
    }
  }
  for (const ember of level.embers) {
    if (!ember.taken && Math.hypot(ember.x + 0.5 - p.x, ember.y + 0.5 - p.y) < 0.45) {
      ember.taken = true;
      level.score += TUNING.emberScore;
      burst(level, ember.x + 0.5, ember.y + 0.5, '#ff9a3c', 8, 1.4);
      events.push('ember');
    }
  }

  updateWisps(run, dt, events);

  // --- particles ---
  for (const pt of level.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 2.2 * dt;
  }
  level.particles = level.particles.filter((pt) => pt.age < pt.life);

  // --- exit ---
  if (cell.x === level.exit.x && cell.y === level.exit.y) {
    if (level.gateOpen) finishDepth(run, events);
    else if (!level.gateWarned || level.time - level.gateWarned > 4) {
      level.gateWarned = level.time;
      say(run, 'Sealed. The gate wants ' + (level.keys.length - level.keysHeld) + ' more ember key(s)', 2.6);
      events.push('locked');
    }
  }
}

function updateWisps(run, dt, events) {
  const level = run.level;
  const p = level.player;
  const rng = makeRng(run.seed + Math.floor(level.time * 2));
  for (const w of level.wisps) {
    w.phase += dt * 3;
    if (w.stun > 0) { w.stun -= dt; continue; }
    const distP = Math.hypot(w.x - p.x, w.y - p.y);
    w.alert = distP < TUNING.wispSight;
    w.repath -= dt;
    if (w.repath <= 0) {
      w.repath = 0.45;
      let target;
      if (w.alert) {
        target = { x: Math.floor(p.x), y: Math.floor(p.y) };
      } else {
        // Patrol: drift to a random corridor near home.
        target = {
          x: Math.max(1, Math.min(level.maze.cols - 2, w.home.x + Math.floor(rng() * 9) - 4)),
          y: Math.max(1, Math.min(level.maze.rows - 2, w.home.y + Math.floor(rng() * 9) - 4)),
        };
        if (!isFloor(level.maze, target.x, target.y)) target = w.home;
      }
      w.path = findPath(level.maze, Math.floor(w.x), Math.floor(w.y), target.x, target.y) || [];
    }
    if (w.path.length > 1) {
      const [tx, ty] = w.path[1];
      const dx = tx + 0.5 - w.x, dy = ty + 0.5 - w.y;
      const d = Math.hypot(dx, dy);
      const speed = w.alert ? TUNING.wispChaseSpeed : TUNING.wispSpeed;
      if (d > 0.02) {
        w.x += (dx / d) * speed * dt;
        w.y += (dy / d) * speed * dt;
      }
    }
    // Catch: a wrong turn into a wisp costs a heart and eight seconds.
    if (distP < 0.52 && p.invuln <= 0) {
      p.hearts--;
      p.invuln = TUNING.hurtInvuln;
      level.time += TUNING.hurtTimePenalty;
      level.shake = 1;
      burst(level, p.x, p.y, '#ff5c5c', 18, 2.4);
      events.push('hurt');
      if (p.hearts <= 0) {
        run.state = 'gameover';
        events.push('gameover');
      } else {
        say(run, 'A thorn wisp caught you! +' + TUNING.hurtTimePenalty + 's, ' + p.hearts + ' heart(s) left', 2.6);
      }
    }
  }
}

export function depthStars(level) {
  const par = level.depth.par;
  if (level.time <= par && level.player.hearts === TUNING.hearts) return 3;
  if (level.time <= par * 1.6) return 2;
  return 1;
}

function finishDepth(run, events) {
  const level = run.level;
  const timeBonus = Math.max(0, Math.round((level.depth.par * 1.8 - level.time) * 4));
  level.score += TUNING.gateScore + timeBonus;
  level.finished = {
    time: level.time, steps: level.steps, score: level.score,
    stars: depthStars(level), timeBonus,
  };
  run.totalScore += level.score;
  run.totalTime += level.time;
  run.totalSteps += level.steps;
  burst(level, level.exit.x + 0.5, level.exit.y + 0.5, '#ffe08a', 60, 3.4);
  events.push('win');
  run.state = run.depthIndex >= DEPTHS.length - 1 ? 'victory' : 'depthclear';
}

export function exploredFraction(level) {
  let seen = 0;
  for (const v of level.explored) seen += v;
  return seen / level.explored.length;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}
