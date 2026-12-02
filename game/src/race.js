// DUSK RUSH — race rules: build a race, run the countdown, step every car,
// count laps, rank the field and decide the finish. One job: the race itself.
// Rendering lives in render.js, driving in car.js / opponents.js.

import { TOTAL_LAPS, STEP, CARS, TRACKS } from './config.js';
import { buildTrack, gridPose, indexDelta } from './track.js';
import { createCar, stepCar, collideCars } from './car.js';
import { createRival, stepRival, autopilotInput } from './opponents.js';
import { countdownBeep, fanfare, scrapeSound } from './audio.js';

export function createWorld(trackIndex) {
  const def = TRACKS[trackIndex];
  const track = buildTrack(def);
  const cars = CARS.map((spec, i) => {
    const pose = gridPose(track, i);
    if (i === 0) {
      const car = createCar(spec, pose.x, pose.y, pose.angle);
      car.nearestIndex = 0;
      return car;
    }
    const rival = createRival(spec, pose.x, pose.y, pose.angle, def.aiTopSpeed[i - 1], (i % 2 === 0 ? -0.6 : 0.6));
    rival.nearestIndex = 0;
    return rival;
  });
  const world = {
    tracks: TRACKS,
    trackIndex,
    track,
    cars,
    screen: 'menu', // menu | countdown | race | paused | finish
    raceTime: 0,
    countdownT: 0,
    countdownText: '3',
    countdownStep: 4,
    standings: [],
    playerWon: false,
    pausedFrom: null,
    audio: null,
  };
  for (const car of cars) {
    car.prevProg = 0;
    car.armed = false;
    car.raceDist = 0;
    car.position = 1;
  }
  updatePositions(world);
  return world;
}

export function beginCountdown(world) {
  world.screen = 'countdown';
  world.countdownT = 3.6;
  world.countdownStep = 4;
  world.countdownText = '3';
  world.raceTime = 0;
  for (const car of world.cars) {
    car.speed = 0; car.velX = 0; car.velY = 0;
    car.lap = 1; car.lapStart = 0; car.lapTimes = []; car.bestLap = Infinity;
    car.finished = false; car.finishTime = 0; car.raceDist = 0; car.prevProg = 0;
    car.armed = false;
  }
}

function lapProgress(world, car) {
  const n = world.track.count;
  return (((car.nearestIndex - world.track.startIndex) % n) + n) % n;
}

function countLap(world, car) {
  const prog = lapProgress(world, car);
  const prev = car.prevProg;
  const n = world.track.count;
  // Arm the line only once the car has driven through the far side of the
  // lap (progress crossing 360 moving forward). The grid sits just behind
  // the line at progress ~700, so "past halfway" alone would arm at once
  // and the opening crossing would count as a lap already done.
  if (prev < n * 0.5 && prog >= n * 0.5 && prog < n * 0.75) car.armed = true;
  if (prev > n * 0.75 && prog < n * 0.25) {
    if (!car.armed) { car.prevProg = prog; return; }
    car.armed = false;
    // Crossed the line forward: a lap is done.
    const lapTime = world.raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    car.lastLapTime = lapTime;
    if (lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.lapStart = world.raceTime;
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = world.raceTime;
    }
  } else if (prev < n * 0.25 && prog > n * 0.75) {
    car.lap = Math.max(1, car.lap - 1);
  }
  car.prevProg = prog;
  car.raceDist = (car.lap - 1) * n + prog;
}

export function updatePositions(world) {
  const ordered = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.raceDist - a.raceDist;
  });
  ordered.forEach((car, i) => { car.position = i + 1; });
  world.standings = ordered.map((car) => ({
    spec: car.spec,
    finishTime: car.finished ? car.finishTime : 0,
    gap: car.finished ? 0 : Math.max(0, ordered[0].raceDist - car.raceDist) / 260,
  }));
  world.playerWon = world.cars[0].position === 1 && world.cars[0].finished;
}

// Step the race one fixed step. `playerInput` drives car 0; `autopilot`
// lets shots.js drive the player instead of a human.
export function stepWorld(world, playerInput, dt, autopilot = false) {
  if (world.screen === 'countdown') {
    const prev = world.countdownT;
    world.countdownT -= dt;
    const shown = world.countdownT > 2.6 ? '3' : world.countdownT > 1.6 ? '2' : world.countdownT > 0.6 ? '1' : 'GO!';
    if (shown !== world.countdownText) {
      world.countdownText = shown;
      if (world.audio) countdownBeep(world.audio, shown === 'GO!');
    }
    if (world.countdownT <= 0) {
      world.screen = 'race';
      world.raceTime = 0;
      for (const car of world.cars) car.lapStart = 0;
    }
    return;
  }
  if (world.screen !== 'race') return;
  world.raceTime += dt;
  const player = world.cars[0];
  const input = autopilot ? autopilotInput(player, world.track) : playerInput;
  const beforeWall = player.wallHit;
  stepCar(player, input, world.track, dt, world.raceTime);
  if (player.wallHit > beforeWall && world.audio) scrapeSound(world.audio);
  countLap(world, player);
  for (let i = 1; i < world.cars.length; i += 1) {
    const rival = world.cars[i];
    if (rival.finished) continue;
    const ri = stepRival(rival, world.track, player.raceDist, dt, world.raceTime);
    stepCar(rival, ri, world.track, dt, world.raceTime);
    countLap(world, rival);
  }
  // Car-to-car contact: speed is scrubbed only when a touch begins.
  if (!world.contacts) world.contacts = new Set();
  const touching = new Set();
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) {
      const key = `${i}-${j}`;
      const hit = collideCars(world.cars[i], world.cars[j], !world.contacts.has(key));
      if (hit) touching.add(key);
    }
  }
  world.contacts = touching;
  updatePositions(world);
  if (player.finished) {
    world.screen = 'finish';
    updatePositions(world);
    if (world.audio) fanfare(world.audio);
  }
}

// Drive the world forward `seconds` at fixed steps, autopilot on the player.
export function simulate(world, seconds, playerAuto = true) {
  const steps = Math.ceil(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === 'finish') break;
    stepWorld(world, null, STEP, playerAuto);
  }
}
