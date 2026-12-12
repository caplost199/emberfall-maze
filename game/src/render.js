// Canvas renderer: a lantern-lit hedge maze seen from above. Walls are
// drawn as raised hedges with a lit top and a shaded face, corridors
// carry stone tiles, water glints and deterministic decoration, and a
// darkness layer keeps only the lantern's circle truly bright — the
// minimap (hud.js) is where explored ground stays remembered.

import { VIEW_W, VIEW_H, TILE } from './config.js';
import { isFloor } from './maze.js';
import { cellHash } from './random.js';

export function cameraFor(level) {
  const p = level.player;
  const worldW = level.maze.cols * TILE;
  const worldH = level.maze.rows * TILE;
  let cx = p.x * TILE - VIEW_W / 2;
  let cy = p.y * TILE - VIEW_H / 2;
  cx = worldW <= VIEW_W ? (worldW - VIEW_W) / 2 : Math.max(0, Math.min(worldW - VIEW_W, cx));
  cy = worldH <= VIEW_H ? (worldH - VIEW_H) / 2 : Math.max(0, Math.min(worldH - VIEW_H, cy));
  if (level.shake > 0) {
    cx += (Math.random() - 0.5) * 14 * level.shake;
    cy += (Math.random() - 0.5) * 14 * level.shake;
  }
  return { x: cx, y: cy };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, run, now) {
  const level = run.level;
  const pal = level.depth.palette;
  const cam = cameraFor(level);
  ctx.fillStyle = pal.sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const x1 = Math.min(level.maze.cols - 1, Math.ceil((cam.x + VIEW_W) / TILE) + 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const y1 = Math.min(level.maze.rows - 1, Math.ceil((cam.y + VIEW_H) / TILE) + 1);
  const sx = (tx) => tx * TILE - cam.x;
  const sy = (ty) => ty * TILE - cam.y;

  drawFloors(ctx, level, pal, x0, x1, y0, y1, sx, sy, now, run.seed);
  drawChalk(ctx, level, sx, sy);
  drawEmbers(ctx, level, sx, sy, now);
  drawKeys(ctx, level, pal, sx, sy, now);
  drawExitGate(ctx, level, pal, sx, sy, now);
  drawWalls(ctx, level, pal, x0, x1, y0, y1, sx, sy, run.seed);
  drawWisps(ctx, level, sx, sy, now);
  drawKeeper(ctx, level, sx, sy, now);
  drawParticles(ctx, level, sx, sy);
  if (level.pulseFx) drawPulse(ctx, level, sx, sy);
  drawDarkness(ctx, level, cam, now);
  drawBeacon(ctx, level, pal, sx, sy, now);
}

function drawFloors(ctx, level, pal, x0, x1, y0, y1, sx, sy, now, seed) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!isFloor(level.maze, x, y)) continue;
      const px = sx(x), py = sy(y);
      ctx.fillStyle = (x + y) % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(px, py, TILE + 1, TILE + 1);
      // worn centre stone
      ctx.fillStyle = pal.path;
      roundRect(ctx, px + 7, py + 7, TILE - 14, TILE - 14, 9);
      ctx.fill();
      const h = cellHash(x, y, seed);
      if (h < 0.16) {
        // shallow water glint
        ctx.fillStyle = pal.water;
        ctx.globalAlpha = 0.55 + 0.2 * Math.sin(now * 2 + h * 40);
        ctx.beginPath();
        ctx.ellipse(px + TILE * (0.3 + h), py + TILE * 0.62, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (h < 0.3) {
        // glow mushrooms / flowers at the corridor edge
        ctx.fillStyle = pal.decor;
        for (let i = 0; i < 3; i++) {
          const fx = px + 10 + cellHash(x * 3 + i, y, seed) * (TILE - 20);
          const fy = py + TILE - 9 - cellHash(x, y * 3 + i, seed) * 8;
          ctx.beginPath();
          ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (h > 0.93) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath();
        ctx.ellipse(px + TILE / 2, py + TILE / 2, 9, 6, h * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawWalls(ctx, level, pal, x0, x1, y0, y1, sx, sy, seed) {
  // South faces first so hedges overlap the corridor below them.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (isFloor(level.maze, x, y)) continue;
      const px = sx(x), py = sy(y);
      const openBelow = isFloor(level.maze, x, y + 1);
      if (openBelow) {
        ctx.fillStyle = pal.wallSide;
        ctx.fillRect(px, py + TILE - 4, TILE + 1, 16);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(px, py + TILE + 8, TILE + 1, 4);
      }
      ctx.fillStyle = pal.wallTop;
      roundRect(ctx, px + 1, py + 1, TILE - 2, TILE - 2, 10);
      ctx.fill();
      // leafy bumps, placed by the cell hash so they never shimmer
      for (let i = 0; i < 5; i++) {
        const hx = px + 9 + cellHash(x * 7 + i, y * 3, seed) * (TILE - 18);
        const hy = py + 9 + cellHash(x * 3, y * 7 + i, seed) * (TILE - 18);
        ctx.fillStyle = i % 2 ? pal.wallEdge : pal.wallSide;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(hx, hy, 6 + cellHash(x + i, y + i, seed) * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.lineWidth = 2;
      roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 6, 8);
      ctx.stroke();
    }
  }
}

function drawChalk(ctx, level, sx, sy) {
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const mark of level.chalkMarks) {
    const px = sx(mark.x) + TILE / 2, py = sy(mark.y) + TILE / 2;
    ctx.beginPath();
    ctx.moveTo(px - 7, py - 7); ctx.lineTo(px + 7, py + 7);
    ctx.moveTo(px + 7, py - 7); ctx.lineTo(px - 7, py + 7);
    ctx.stroke();
  }
}

function drawEmbers(ctx, level, sx, sy, now) {
  for (const ember of level.embers) {
    if (ember.taken) continue;
    const px = sx(ember.x) + TILE / 2;
    const py = sy(ember.y) + TILE / 2 + Math.sin(now * 2.4 + ember.phase) * 3;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, 16);
    glow.addColorStop(0, 'rgba(255,170,60,0.85)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(px, py, 3.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawKeys(ctx, level, pal, sx, sy, now) {
  for (const key of level.keys) {
    if (key.taken) continue;
    const px = sx(key.x) + TILE / 2;
    const py = sy(key.y) + TILE / 2 + Math.sin(now * 2 + key.x) * 3;
    const glow = ctx.createRadialGradient(px, py, 2, px, py, 34);
    glow.addColorStop(0, 'rgba(255,209,102,0.75)');
    glow.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, 34, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.sin(now * 1.6 + key.y) * 0.25);
    ctx.strokeStyle = '#ffd166';
    ctx.fillStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(-7, 0, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillRect(0, -2, 16, 4);
    ctx.fillRect(11, 2, 4, 7);
    ctx.fillRect(5, 2, 4, 5);
    ctx.restore();
    // floating label so the goal reads at a glance
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = 'EMBER KEY';
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, px - w / 2, py - 40, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = pal.accent;
    ctx.fillText(label, px, py - 28);
  }
}

function drawExitGate(ctx, level, pal, sx, sy, now) {
  const px = sx(level.exit.x), py = sy(level.exit.y);
  const cx = px + TILE / 2, cy = py + TILE / 2;
  const open = level.gateOpen;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3);
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 62);
  glow.addColorStop(0, open ? 'rgba(140,255,190,0.8)' : 'rgba(255,170,80,0.55)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.fill();
  // stone arch
  ctx.fillStyle = '#2c3444';
  roundRect(ctx, px + 4, py + 2, TILE - 8, TILE - 4, 8);
  ctx.fill();
  ctx.fillStyle = open ? '#9dffc8' : '#57606f';
  roundRect(ctx, px + 12, py + 10, TILE - 24, TILE - 14, 14);
  ctx.fill();
  if (open) {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + pulse * 0.4) + ')';
    roundRect(ctx, px + 17, py + 15, TILE - 34, TILE - 24, 10);
    ctx.fill();
  } else {
    // barred gate + padlock
    ctx.strokeStyle = '#22293a';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const bx = px + 18 + i * 10;
      ctx.beginPath(); ctx.moveTo(bx, py + 12); ctx.lineTo(bx, py + TILE - 8); ctx.stroke();
    }
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, cx - 8, cy - 2, 16, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy - 3, 6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5c4310';
    ctx.beginPath(); ctx.arc(cx, cy + 5, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = open ? 'EXIT — OPEN!' : 'EXIT GATE';
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, cx - w / 2, py - 24, w, 19, 9);
  ctx.fill();
  ctx.fillStyle = open ? '#9dffc8' : pal.accent;
  ctx.fillText(label, cx, py - 11);
}

function drawWisps(ctx, level, sx, sy, now) {
  for (const w of level.wisps) {
    const px = sx(w.x - 0.5) + TILE / 2;
    const py = sy(w.y - 0.5) + TILE / 2 + Math.sin(w.phase) * 4;
    const stunned = w.stun > 0;
    const colour = stunned ? '#8a93a8' : (w.alert ? '#ff5c7a' : '#b06ee8');
    const glow = ctx.createRadialGradient(px, py, 2, px, py, 34);
    glow.addColorStop(0, stunned ? 'rgba(150,160,190,0.5)' : 'rgba(200,110,255,0.55)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(px, py, 34, 0, Math.PI * 2); ctx.fill();
    // thorn spikes
    ctx.fillStyle = colour;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + now * (w.alert ? 2.4 : 0.9);
      const r1 = 13, r2 = 21 + Math.sin(now * 5 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a - 0.22) * r1, py + Math.sin(a - 0.22) * r1);
      ctx.lineTo(px + Math.cos(a) * r2, py + Math.sin(a) * r2);
      ctx.lineTo(px + Math.cos(a + 0.22) * r1, py + Math.sin(a + 0.22) * r1);
      ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.fill();
    // eyes track the keeper when alert
    const look = w.alert ? Math.sign(level.player.x - w.x) * 3 : 0;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(px - 5 + look, py - 2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + 5 + look, py - 2, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0f2e';
    ctx.beginPath(); ctx.arc(px - 5 + look * 1.6, py - 2, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(px + 5 + look * 1.6, py - 2, 1.7, 0, Math.PI * 2); ctx.fill();
    if (stunned) {
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dfe6ff';
      ctx.fillText('✦ ✦', px, py - 24);
    }
  }
}

function drawKeeper(ctx, level, sx, sy, now) {
  const p = level.player;
  const px = sx(p.x - 0.5) + TILE / 2;
  const py = sy(p.y - 0.5) + TILE / 2;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(now * 2) * 1.2;
  if (p.invuln > 0 && Math.floor(now * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(1.3, 1.3);
  ctx.translate(-px, -py);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(px, py + 19, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  // cloak
  ctx.fillStyle = '#e85d3d';
  ctx.beginPath();
  ctx.moveTo(px - 13, py + 18 - bob);
  ctx.quadraticCurveTo(px - 15, py - 12 - bob, px, py - 16 - bob);
  ctx.quadraticCurveTo(px + 15, py - 12 - bob, px + 13, py + 18 - bob);
  ctx.quadraticCurveTo(px, py + 23 - bob, px - 13, py + 18 - bob);
  ctx.fill();
  ctx.fillStyle = '#c94a2e';
  ctx.beginPath();
  ctx.moveTo(px - 13, py + 18 - bob);
  ctx.quadraticCurveTo(px, py + 10 - bob, px + 13, py + 18 - bob);
  ctx.quadraticCurveTo(px, py + 23 - bob, px - 13, py + 18 - bob);
  ctx.fill();
  // hood + face
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(px, py - 10 - bob, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a83c22';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(px, py - 11 - bob, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath(); ctx.arc(px - 3.4 + p.face * 1.6, py - 10 - bob, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(px + 3.4 + p.face * 1.6, py - 10 - bob, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b1a12';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(px + p.face * 1.6, py - 6.4 - bob, 3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // scarf
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, px - 9, py - 2 - bob, 18, 6, 3);
  ctx.fill();
  // lantern arm
  const lx = px + p.face * 19;
  const ly = py + 4 - bob + Math.sin(now * 3) * 1.6;
  ctx.strokeStyle = '#e85d3d';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(px + p.face * 8, py + 2 - bob); ctx.lineTo(lx, ly - 6); ctx.stroke();
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44);
  glow.addColorStop(0, 'rgba(255,205,110,0.9)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c1c';
  roundRect(ctx, lx - 7, ly - 9, 14, 18, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe6a8';
  roundRect(ctx, lx - 4.5, ly - 6, 9, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#ffb454';
  ctx.beginPath(); ctx.arc(lx, ly, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, level, sx, sy) {
  for (const pt of level.particles) {
    const px = sx(pt.x - 0.5) + TILE / 2;
    const py = sy(pt.y - 0.5) + TILE / 2;
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(px, py, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPulse(ctx, level, sx, sy) {
  const fx = level.pulseFx;
  const px = sx(fx.x - 0.5) + TILE / 2;
  const py = sy(fx.y - 0.5) + TILE / 2;
  const t = fx.age / 0.9;
  ctx.strokeStyle = 'rgba(255,220,150,' + (0.85 * (1 - t)) + ')';
  ctx.lineWidth = 5 - t * 3;
  ctx.beginPath();
  ctx.arc(px, py, 20 + t * 6.5 * TILE, 0, Math.PI * 2);
  ctx.stroke();
}

// Darkness with a lantern hole; explored ground beyond stays faintly
// visible so the maze reads, unexplored ground is near-black.
function drawDarkness(ctx, level, cam, now) {
  const p = level.player;
  const px = p.x * TILE - cam.x;
  const py = p.y * TILE - cam.y;
  const radius = level.depth.fog * TILE * (1 + Math.sin(now * 2.2) * 0.02);
  const grad = ctx.createRadialGradient(px, py, radius * 0.35, px, py, radius * 1.65);
  grad.addColorStop(0, 'rgba(4,6,18,0)');
  grad.addColorStop(0.55, 'rgba(4,6,18,0.10)');
  grad.addColorStop(0.8, 'rgba(4,6,18,0.44)');
  grad.addColorStop(1, 'rgba(3,4,14,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // warm lantern tint inside the circle
  const warm = ctx.createRadialGradient(px, py, 10, px, py, radius * 0.9);
  warm.addColorStop(0, 'rgba(255,190,90,0.16)');
  warm.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Edge beacon: once the gate opens, a glowing arrow at the screen edge
// points home; before that it points at the nearest remaining key.
function drawBeacon(ctx, level, pal, sx, sy, now) {
  const p = level.player;
  let target = null, label = '';
  if (level.gateOpen) {
    target = { x: level.exit.x + 0.5, y: level.exit.y + 0.5 };
    label = 'EXIT';
  } else {
    let bestD = Infinity;
    for (const key of level.keys) {
      if (key.taken) continue;
      const d = Math.hypot(key.x + 0.5 - p.x, key.y + 0.5 - p.y);
      if (d < bestD) { bestD = d; target = { x: key.x + 0.5, y: key.y + 0.5 }; }
    }
    label = 'KEY';
  }
  if (!target) return;
  const tx = sx(target.x - 0.5) + TILE / 2;
  const ty = sy(target.y - 0.5) + TILE / 2;
  if (tx > 40 && tx < VIEW_W - 40 && ty > 90 && ty < VIEW_H - 40) return; // on screen already
  const cx = VIEW_W / 2, cy = VIEW_H / 2;
  const angle = Math.atan2(ty - cy, tx - cx);
  const bx = Math.max(46, Math.min(VIEW_W - 46, cx + Math.cos(angle) * (VIEW_W / 2 - 60)));
  const by = Math.max(104, Math.min(VIEW_H - 46, cy + Math.sin(angle) * (VIEW_H / 2 - 60)));
  const bob = Math.sin(now * 4) * 3;
  ctx.save();
  ctx.translate(bx, by + bob);
  ctx.rotate(angle);
  ctx.fillStyle = level.gateOpen ? '#9dffc8' : pal.accent;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const w = ctx.measureText(label).width + 12;
  roundRect(ctx, bx - w / 2, by + 14 + bob, w, 17, 8);
  ctx.fill();
  ctx.fillStyle = level.gateOpen ? '#9dffc8' : pal.accent;
  ctx.fillText(label, bx, by + 26 + bob);
}

export { roundRect };
