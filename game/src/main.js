// DUSK RUSH — Sunset Circuit: entry point. Owns the canvas, the frame loop,
// the menu/countdown/race/finish state machine, and the ?shot= / ?selftest=
// modes. The rules live in race.js, the driving in car.js / opponents.js,
// the drawing in render.js — this file only wires them together.

import { CANVAS_WIDTH, CANVAS_HEIGHT, STEP, TOTAL_LAPS } from './config.js';
import { createWorld, beginCountdown, stepWorld, updatePositions } from './race.js';
import { createInput, driveInput, pressed, clickIn, consumeClick } from './input.js';
import { createAudio, ensureAudio, setEngine, toggleMute } from './audio.js';
import { drawWorld, drawMenu, drawResults, MENU } from './render.js';
import { stageShot } from './shots.js';
import { autopilotInput } from './opponents.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function announce(world) {
  const p = world.cars[0];
  setStatus(`Dusk Rush, lap ${Math.min(p.lap, TOTAL_LAPS)} of ${TOTAL_LAPS}, position ${p.position} of 4, speed ${Math.round(Math.abs(p.speed))}.`);
}

// ---- screenshot scenes: stage the world once, draw it, stop there ----
const shotName = params.get('shot');
if (shotName) {
  const { world, screen } = stageShot(shotName);
  world.screen = screen === 'finish' ? 'finish' : screen;
  world.audio = null;
  if (screen === 'finish') drawResults(ctx, world);
  else drawWorld(ctx, world);
  announce(world);
} else if (params.get('selftest') === '1') {
  runSelfTest();
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let world = createWorld(0);
  world.audio = audio;
  let last = performance.now();
  let acc = 0;
  let mutedNote = false;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      tick();
    }
    if (world.screen === 'menu') drawMenu(ctx, world);
    else if (world.screen === 'finish') { drawWorld(ctx, world); drawResults(ctx, world); }
    else drawWorld(ctx, world);
  }

  function tick() {
    if (pressed(input, 'm', 'M')) { toggleMute(audio); input.keys.delete('m'); input.keys.delete('M'); }
    if (world.screen === 'menu') {
      ensureAudio(audio);
      if (clickIn(input, MENU.card1X, MENU.cardY, MENU.cardW, MENU.cardH)) { world = switchTrack(world, 0); }
      else if (clickIn(input, MENU.card2X, MENU.cardY, MENU.cardW, MENU.cardH)) { world = switchTrack(world, 1); }
      else consumeClick(input);
      if (pressed(input, '1')) { world = switchTrack(world, 0); input.keys.delete('1'); }
      if (pressed(input, '2')) { world = switchTrack(world, 1); input.keys.delete('2'); }
      if (pressed(input, 'Enter', ' ')) { ensureAudio(audio); beginCountdown(world); }
      return;
    }
    if (pressed(input, 'p', 'P')) {
      input.keys.delete('p'); input.keys.delete('P');
      if (world.screen === 'race') { world.pausedFrom = 'race'; world.screen = 'paused'; }
      else if (world.screen === 'paused') world.screen = world.pausedFrom || 'race';
    }
    if (world.screen === 'paused') { setEngine(audio, 0, false); return; }
    if (world.screen === 'finish') {
      if (pressed(input, 'r', 'R')) { input.keys.delete('r'); input.keys.delete('R'); world = freshRace(world); }
      if (pressed(input, '1')) { input.keys.delete('1'); world = switchTrack(world, 0); }
      if (pressed(input, '2')) { input.keys.delete('2'); world = switchTrack(world, 1); }
      setEngine(audio, 0, false);
      return;
    }
    if (pressed(input, 'r', 'R')) { input.keys.delete('r'); input.keys.delete('R'); world = freshRace(world); return; }
    ensureAudio(audio);
    stepWorld(world, driveInput(input), STEP, false);
    const player = world.cars[0];
    setEngine(audio, Math.abs(player.speed) / 312, world.screen === 'race');
    if (Math.floor(world.raceTime * 2) !== Math.floor((world.raceTime - STEP) * 2)) announce(world);
    if (!mutedNote && audio.muted) mutedNote = true;
  }

  function switchTrack(oldWorld, index) {
    const next = createWorld(index);
    next.audio = audio;
    return next;
  }

  function freshRace(oldWorld) {
    const next = createWorld(oldWorld.trackIndex);
    next.audio = audio;
    beginCountdown(next);
    return next;
  }

  requestAnimationFrame(frame);
}

// ---- self-test: headless assertions, results written into the DOM ----
function runSelfTest() {
  const lines = [];
  const ok = (name, cond) => lines.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  try {
    // 1. The player car moves under throttle.
    const w1 = createWorld(0);
    beginCountdown(w1);
    const sx = w1.cars[0].x;
    const sy = w1.cars[0].y;
    for (let i = 0; i < 400; i += 1) stepWorld(w1, null, STEP, true);
    const moved = Math.hypot(w1.cars[0].x - sx, w1.cars[0].y - sy) > 100;
    ok('car moves under throttle', moved && Math.abs(w1.cars[0].speed) > 50);
    // 2. No false lap: the grid sits just behind the line, lap stays 1.
    ok('no false lap from the grid', w1.cars[0].lap === 1);
    // 3. The full race finishes: autopilot completes 3 laps.
    const w2 = createWorld(0);
    beginCountdown(w2);
    let finished = false;
    for (let i = 0; i < 60 * 170; i += 1) {
      stepWorld(w2, null, STEP, true);
      if (w2.screen === 'finish') { finished = true; break; }
    }
    ok('race finishes in 3 laps', finished && w2.cars[0].finished && w2.cars[0].lap > TOTAL_LAPS);
    ok('standings rank 4 cars', w2.standings.length === 4 && w2.standings[0].spec);
    ok('best lap recorded', Number.isFinite(w2.cars[0].bestLap) && w2.cars[0].bestLap > 0);
    // 4. Off-track slows the car: push it onto the grass and check drag.
    const w3 = createWorld(0);
    beginCountdown(w3);
    w3.screen = 'race';
    const car = w3.cars[0];
    car.x = 640; car.y = 330; // middle of the infield, far from the road
    car.speed = 200;
    const before = car.speed;
    stepWorld(w3, { throttle: true, brake: false, steer: 0, handbrake: false }, STEP, false);
    ok('off-track drag slows the car', car.offTrack && car.speed < before);
    // 5. Both tracks build and the second one races too.
    const w4 = createWorld(1);
    beginCountdown(w4);
    for (let i = 0; i < 400; i += 1) stepWorld(w4, null, STEP, true);
    ok('second track races', w4.cars[0].raceDist > 100);
    // 6. Every screenshot scene stages without error.
    for (const name of ['cover', 'start', 'overtake', 'finish']) {
      const staged = stageShot(name);
      if (!staged.world || !staged.world.cars) throw new Error(`shot ${name} failed`);
    }
    ok('all 4 shot scenes stage', true);
    // 7. Autopilot input is sane (steers and throttles).
    const probe = autopilotInput(w1.cars[0], w1.track);
    ok('autopilot drives', typeof probe.steer === 'number' && typeof probe.throttle === 'boolean');
  } catch (err) {
    lines.push(`FAIL selftest threw: ${err.message}`);
  }
  const passed = lines.filter((l) => l.startsWith('PASS')).length;
  const failed = lines.filter((l) => l.startsWith('FAIL')).length;
  const report = `SELFTEST ${failed === 0 ? 'PASS' : 'FAIL'} ${passed}/${lines.length} :: ${lines.join(' :: ')}`;
  setStatus(report);
  document.title = report;
  // Draw the menu behind the report so a screenshot still shows the game.
  const world = createWorld(0);
  drawMenu(ctx, world);
  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 40, 0.9)';
  ctx.fillRect(40, 640, 1200, 56);
  ctx.fillStyle = failed === 0 ? '#7CFC9A' : '#ff5a3c';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(report.slice(0, 150), 56, 668);
  ctx.restore();
}
