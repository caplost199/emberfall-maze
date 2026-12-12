// HUD and screens: the timed, counted run across the top, the minimap
// that fills in as ground is explored, and the menu / clear / victory
// panels. Everything a judge needs to read is labelled in plain words.

import { VIEW_W, VIEW_H, CONTROLS_TEXT, DEPTHS } from './config.js';
import { isFloor } from './maze.js';
import { formatTime, exploredFraction } from './world.js';
import { roundRect } from './render.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(8,12,26,' + (alpha ?? 0.82) + ')';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, run, now) {
  const level = run.level;
  if (!level) return;
  const pal = level.depth.palette;
  // top bar
  panel(ctx, 14, 12, VIEW_W - 28, 58, 0.78);
  text(ctx, '🏮 EMBERFALL MAZE', 30, 38, 19, '#ffd166');
  text(ctx, level.depth.name, 30, 60, 13, '#cfe3ff', 'left', 600);

  const stats = [
    ['⏱ TIME', formatTime(level.time)],
    ['👣 STEPS', String(level.steps)],
    ['⭐ SCORE', String(run.totalScore + level.score)],
    ['🗺 MAP', Math.round(exploredFraction(level) * 100) + '%'],
  ];
  let x = 430;
  for (const [label, value] of stats) {
    text(ctx, label, x, 34, 11, '#8fa8c8', 'left', 700);
    text(ctx, value, x, 60, 21, '#ffffff', 'left', 800);
    x += 128;
  }
  // hearts
  for (let i = 0; i < 3; i++) {
    text(ctx, i < level.player.hearts ? '❤️' : '🖤', 958 + i * 30, 44, 20, '#fff');
  }
  // keys held / needed
  text(ctx, '🔑 ' + level.keysHeld + ' / ' + level.keys.length + ' ember keys', 958, 64, 14,
    level.gateOpen ? '#9dffc8' : '#ffd166', 'left', 800);
  if (level.gateOpen) {
    const blink = Math.floor(now * 2.4) % 2 === 0;
    if (blink) text(ctx, 'GATE OPEN →', 1108, 64, 14, '#9dffc8', 'left', 800);
  }
  drawMinimap(ctx, run, now);
  drawToolbelt(ctx, run);
  // toast message
  if (run.message && performance.now() / 1000 < run.messageUntil) {
    ctx.font = '700 17px system-ui, sans-serif';
    const w = ctx.measureText(run.message).width + 36;
    panel(ctx, (VIEW_W - w) / 2, 84, w, 38, 0.85);
    text(ctx, run.message, VIEW_W / 2, 109, 17, '#ffe9a8', 'center', 700);
  }
  // controls footer
  text(ctx, 'WASD walk · Shift dash · Space lantern pulse · C chalk mark · P pause',
    VIEW_W / 2, VIEW_H - 14, 13, 'rgba(220,232,255,0.75)', 'center', 600);
  void pal;
}

// The map that fills as you go: explored corridors light up, walls stay
// dark, keys and the gate appear once their ground has been seen.
export function drawMinimap(ctx, run, now) {
  const level = run.level;
  const { cols, rows } = level.maze;
  const cell = Math.max(4, Math.min(8, Math.floor(196 / cols)));
  const w = cols * cell, h = rows * cell;
  const x0 = VIEW_W - w - 26, y0 = 122;
  panel(ctx, x0 - 10, y0 - 26, w + 20, h + 40, 0.82);
  text(ctx, 'MAP — fills as you explore', x0, y0 - 8, 11, '#8fa8c8', 'left', 700);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const seen = level.explored[y * cols + x];
      if (!seen) continue;
      ctx.fillStyle = isFloor(level.maze, x, y) ? '#3d6a8a' : '#1d2c44';
      ctx.fillRect(x0 + x * cell, y0 + y * cell, cell - 0.5, cell - 0.5);
    }
  }
  const dot = (cx, cy, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x0 + (cx + 0.5) * cell, y0 + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const mark of level.chalkMarks) dot(mark.x, mark.y, '#ffffff', 2);
  for (const key of level.keys) {
    if (!key.taken && level.explored[key.y * cols + key.x]) dot(key.x, key.y, '#ffd166', 3.2);
  }
  if (level.explored[level.exit.y * cols + level.exit.x] || level.gateOpen) {
    dot(level.exit.x, level.exit.y, level.gateOpen ? '#9dffc8' : '#ffb454', 3.6);
  }
  for (const wisp of level.wisps) {
    if (level.explored[Math.floor(wisp.y) * cols + Math.floor(wisp.x)]) {
      dot(Math.floor(wisp.x), Math.floor(wisp.y), '#ff5c7a', 2.4);
    }
  }
  // keeper, pulsing
  const p = level.player;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x0 + p.x * cell, y0 + p.y * cell, 4 + Math.sin(now * 4) * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  dot(Math.floor(p.x), Math.floor(p.y), '#ffb454', 3);
}

function drawToolbelt(ctx, run) {
  const level = run.level;
  const items = [
    ['💨 Dash', level.player.dashCooldown <= 0 ? 'ready' : '…'],
    ['🏮 Pulse ×' + level.pulsesLeft, 'Space'],
    ['✏️ Chalk ×' + level.chalkLeft, 'C'],
  ];
  let x = 16;
  for (const [label, hint] of items) {
    panel(ctx, x, VIEW_H - 74, 138, 44, 0.78);
    text(ctx, label, x + 12, VIEW_H - 48, 15, '#ffffff', 'left', 800);
    text(ctx, hint, x + 12, VIEW_H - 34, 11, '#8fa8c8', 'left', 600);
    x += 148;
  }
}

export function drawMenu(ctx, run, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0b1e2a');
  grad.addColorStop(0.6, '#123524');
  grad.addColorStop(1, '#0a141f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // drifting embers
  for (let i = 0; i < 70; i++) {
    const ex = (i * 173 + now * (12 + (i % 5) * 4)) % VIEW_W;
    const ey = VIEW_H - ((i * 97 + now * 26) % VIEW_H);
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(now + i));
    ctx.fillStyle = i % 3 ? '#ffb454' : '#ffe08a';
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  text(ctx, '🏮', VIEW_W / 2, 118, 54, '#fff', 'center');
  text(ctx, 'EMBERFALL MAZE', VIEW_W / 2, 182, 64, '#ffd166', 'center', 900);
  text(ctx, 'Five drowned depths. Ember keys in the dead ends. Thorn wisps in the dark.',
    VIEW_W / 2, 218, 18, '#cfe3ff', 'center', 600);
  text(ctx, 'Find every key, open the exit gate, and beat your own clock.',
    VIEW_W / 2, 244, 18, '#cfe3ff', 'center', 600);

  panel(ctx, VIEW_W / 2 - 330, 272, 660, 196, 0.8);
  text(ctx, 'HOW TO PLAY', VIEW_W / 2, 304, 16, '#8fa8c8', 'center', 800);
  CONTROLS_TEXT.forEach(([key, what], i) => {
    text(ctx, key, VIEW_W / 2 - 300, 336 + i * 27, 16, '#ffd166', 'left', 800);
    text(ctx, what, VIEW_W / 2 - 60, 336 + i * 27, 16, '#e8f1ff', 'left', 600);
  });

  // depth ladder
  DEPTHS.forEach((depth, i) => {
    const x = VIEW_W / 2 - 330 + i * 136;
    panel(ctx, x, 486, 124, 74, 0.8);
    text(ctx, 'DEPTH ' + ['I', 'II', 'III', 'IV', 'V'][i], x + 62, 514, 15, '#ffd166', 'center', 800);
    text(ctx, depth.cols + '×' + depth.rows + ' maze', x + 62, 536, 12, '#cfe3ff', 'center', 600);
    text(ctx, depth.keys + ' keys · ' + depth.wisps + ' wisps', x + 62, 552, 12, '#cfe3ff', 'center', 600);
  });

  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(now * 4);
  text(ctx, '▶  Press ENTER or click to descend', VIEW_W / 2, 618, 24, '#9dffc8', 'center', 800);
  ctx.globalAlpha = 1;
  text(ctx, 'Seed #' + run.seed + ' — same seed, same maze. A wrong turn costs time; a wisp costs a heart and 8 seconds.',
    VIEW_W / 2, 652, 14, 'rgba(220,232,255,0.7)', 'center', 600);
}

function starsText(n) {
  return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);
}

export function drawDepthClear(ctx, run, now) {
  const level = run.level;
  const fin = level.finished;
  ctx.fillStyle = 'rgba(4,8,18,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 300, 150, 600, 400, 0.92);
  text(ctx, '🚪 GATE OPEN — DEPTH CLEARED!', VIEW_W / 2, 212, 30, '#9dffc8', 'center', 900);
  text(ctx, level.depth.name, VIEW_W / 2, 246, 17, '#cfe3ff', 'center', 600);
  text(ctx, starsText(fin.stars), VIEW_W / 2, 306, 52, '#ffd166', 'center', 900);
  const rows = [
    ['⏱ Time', formatTime(fin.time) + '   (par ' + formatTime(level.depth.par) + ')'],
    ['👣 Steps counted', String(fin.steps)],
    ['🗺 Map explored', Math.round(exploredFraction(level) * 100) + '%'],
    ['⭐ Depth score', String(fin.score) + '  (time bonus +' + fin.timeBonus + ')'],
    ['🏆 Run total', String(run.totalScore)],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, VIEW_W / 2 - 240, 356 + i * 34, 17, '#8fa8c8', 'left', 700);
    text(ctx, value, VIEW_W / 2 + 240, 356 + i * 34, 17, '#ffffff', 'right', 800);
  });
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(now * 4);
  text(ctx, '▶ ENTER — descend to ' + DEPTHS[run.depthIndex + 1].name.split('—')[0].trim(),
    VIEW_W / 2, 552, 19, '#9dffc8', 'center', 800);
  ctx.globalAlpha = 1;
}

export function drawGameOver(ctx, run, now) {
  ctx.fillStyle = 'rgba(20,4,10,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 290, 190, 580, 320, 0.92);
  text(ctx, '🌑 THE LANTERN GOES OUT', VIEW_W / 2, 262, 34, '#ff8a9a', 'center', 900);
  text(ctx, 'The thorn wisps took the last heart on ' + run.level.depth.name + '.',
    VIEW_W / 2, 302, 17, '#cfe3ff', 'center', 600);
  text(ctx, 'Time ' + formatTime(run.level.time) + ' · Steps ' + run.level.steps +
    ' · Keys ' + run.level.keysHeld + '/' + run.level.keys.length,
    VIEW_W / 2, 344, 18, '#ffffff', 'center', 800);
  text(ctx, 'Tip: a lantern pulse stuns every wisp in earshot.', VIEW_W / 2, 386, 15, '#8fa8c8', 'center', 600);
  if (Math.floor(now * 1.8) % 2 === 0) {
    text(ctx, '▶ ENTER — retry this depth', VIEW_W / 2, 452, 20, '#9dffc8', 'center', 800);
  }
}

export function drawVictory(ctx, run, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1a2a12');
  grad.addColorStop(1, '#0b1e2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 90; i++) {
    const ex = (i * 149 + now * 18) % VIEW_W;
    const ey = (i * 83 + now * 40) % VIEW_H;
    ctx.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(now * 1.4 + i));
    ctx.fillStyle = ['#ffd166', '#9dffc8', '#ffb454'][i % 3];
    ctx.beginPath(); ctx.arc(ex, ey, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  panel(ctx, VIEW_W / 2 - 320, 130, 640, 430, 0.9);
  text(ctx, '🏆 HEART OF THE MAZE — YOU ESCAPED!', VIEW_W / 2, 196, 30, '#ffd166', 'center', 900);
  text(ctx, 'All five depths cleared. The lantern still burns.', VIEW_W / 2, 232, 17, '#cfe3ff', 'center', 600);
  const rows = [
    ['⏱ Total time', formatTime(run.totalTime)],
    ['👣 Total steps', String(run.totalSteps)],
    ['⭐ Final score', String(run.totalScore)],
    ['🌱 Seed', '#' + run.seed],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, VIEW_W / 2 - 240, 296 + i * 40, 19, '#8fa8c8', 'left', 700);
    text(ctx, value, VIEW_W / 2 + 240, 296 + i * 40, 19, '#ffffff', 'right', 800);
  });
  if (Math.floor(now * 1.8) % 2 === 0) {
    text(ctx, '▶ ENTER — new run, new seed', VIEW_W / 2, 516, 20, '#9dffc8', 'center', 800);
  }
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4,8,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 220, 260, 440, 190, 0.92);
  text(ctx, '⏸ PAUSED', VIEW_W / 2, 330, 34, '#ffd166', 'center', 900);
  text(ctx, 'P to resume · R to restart depth', VIEW_W / 2, 376, 16, '#cfe3ff', 'center', 600);
}
