// Emberfall Maze — entry point. Fixed-step simulation, canvas render,
// state machine for menu / playing / paused / cleared / game over /
// victory. No network, no assets: every pixel and sound is generated.

import { VIEW_W, VIEW_H, DEPTHS } from './config.js';
import { createRun, startDepth, updateWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld } from './render.js';
import {
  drawHud, drawMenu, drawDepthClear, drawGameOver, drawVictory, drawPaused,
} from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const shot = params.get('shot');

const run = createRun(seed);
const input = createInput(canvas);
const audio = createAudio();
startDepth(run, 0);
run.state = 'menu';
if (shot) stageShot(run, shot);

let lastStepCell = '';
function announce() {
  if (!status || !run.level) return;
  const level = run.level;
  const cell = Math.floor(level.player.x) + ',' + Math.floor(level.player.y);
  if (cell !== lastStepCell) {
    lastStepCell = cell;
    status.textContent = level.depth.name + '. Keys ' + level.keysHeld + ' of ' +
      level.keys.length + '. Hearts ' + level.player.hearts + '.';
  }
}

function handleMeta(snap) {
  if (snap.anyKey) audio.unlock();
  if (snap.mute) audio.toggleMute();
  if (run.state === 'menu' && snap.confirm && !shot) {
    run.totalScore = 0; run.totalTime = 0; run.totalSteps = 0;
    startDepth(run, 0);
  } else if (run.state === 'playing' && snap.pause) {
    run.state = 'paused';
  } else if (run.state === 'paused' && (snap.pause || snap.confirm)) {
    run.state = 'playing';
  } else if (run.state === 'depthclear' && snap.confirm) {
    startDepth(run, Math.min(run.depthIndex + 1, DEPTHS.length - 1));
  } else if (run.state === 'gameover' && snap.confirm) {
    startDepth(run, run.depthIndex);
  } else if (run.state === 'victory' && snap.confirm) {
    run.seed = (run.seed * 1103515245 + 12345) % 100000000;
    run.totalScore = 0; run.totalTime = 0; run.totalSteps = 0;
    startDepth(run, 0);
    run.state = 'menu';
  }
  if (snap.restart && (run.state === 'playing' || run.state === 'paused')) {
    startDepth(run, run.depthIndex);
  }
}

const STEP = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();

function frame(nowMs) {
  const now = nowMs / 1000;
  let frameTime = Math.min(0.1, (nowMs - lastTime) / 1000);
  lastTime = nowMs;
  const snap = input.poll();
  if (!shot) handleMeta(snap);

  if (run.state === 'playing' && !shot) {
    accumulator += frameTime;
    const events = [];
    let first = true;
    while (accumulator >= STEP) {
      // Edge-triggered tools fire on the first step of the frame only.
      const stepInput = first ? snap : { ...snap, dash: false, pulse: false, chalk: false };
      updateWorld(run, stepInput, STEP, events);
      accumulator -= STEP;
      first = false;
      if (run.state !== 'playing') break;
    }
    for (const event of events) audio.play(event);
  }

  if (run.state === 'menu') {
    drawMenu(ctx, run, now);
  } else {
    drawWorld(ctx, run, now);
    drawHud(ctx, run, now);
    if (run.state === 'paused') drawPaused(ctx);
    if (run.state === 'depthclear') drawDepthClear(ctx, run, now);
    if (run.state === 'gameover') drawGameOver(ctx, run, now);
    if (run.state === 'victory') drawVictory(ctx, run, now);
  }
  announce();
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
