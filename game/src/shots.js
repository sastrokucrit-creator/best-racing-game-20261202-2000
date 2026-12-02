// DUSK RUSH — screenshot scenes. Each one plays the real rules forward from
// a fresh race with a deterministic autopilot, so the frame is what a short
// game really looks like and the same scene always gives the same frame.
// ?shot=cover | start | overtake | finish (anything else is the menu).

import { STEP } from './config.js';
import { createWorld, beginCountdown, stepWorld, simulate } from './race.js';

// Drive until `test(car, world)` is true, or `maxSeconds` pass.
function driveUntil(world, maxSeconds, test) {
  const steps = Math.ceil(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === 'finish') break;
    stepWorld(world, null, STEP, true);
    if (test && test(world.cars[0], world)) break;
  }
}

/**
 * Stage the named scene and return the world to draw, plus the screen to show.
 * cover: mid-race, lap 2, player drifting through a corner beside a rival.
 * start: countdown on "2", cars on the grid at the checkered line.
 * overtake: player pulling alongside a rival on a straight, at full speed.
 * finish: the results table after the player completes 3 laps.
 */
export function stageShot(name) {
  if (name === 'start') {
    const world = createWorld(0);
    beginCountdown(world);
    simulate(world, 1.3);
    return { world, screen: 'countdown' };
  }
  if (name === 'overtake') {
    const world = createWorld(0);
    beginCountdown(world);
    // Run until the player is nose-to-tail with a rival on a fast stretch,
    // well into the race (not the opening bunch at the start line).
    driveUntil(world, 40, (car, w) => {
      if (w.screen !== 'race' || w.raceTime < 10) return false;
      const gap = Math.min(
        Math.abs(w.cars[1].raceDist - car.raceDist),
        Math.abs(w.cars[2].raceDist - car.raceDist),
        Math.abs(w.cars[3].raceDist - car.raceDist),
      );
      return gap < 90 && Math.abs(car.speed) > 250;
    });
    return { world, screen: world.screen };
  }
  if (name === 'finish') {
    const world = createWorld(0);
    beginCountdown(world);
    driveUntil(world, 150, (car, w) => w.screen === 'finish');
    return { world, screen: world.screen };
  }
  // cover (default): lap 2, mid-corner, drifting, a rival right beside.
  const world = createWorld(0);
  beginCountdown(world);
  driveUntil(world, 45, (car, w) => {
    if (w.screen !== 'race') return false;
    const inCorner = w.track.curve[car.nearestIndex] > 0.35;
    const close = [1, 2, 3].some((i) => Math.abs(w.cars[i].raceDist - car.raceDist) < 150);
    return car.lap >= 2 && inCorner && close && Math.abs(car.speed) > 190;
  });
  // Keep driving a little so skid marks and smoke are on the road.
  if (world.screen === 'race') {
    for (let i = 0; i < 30; i += 1) stepWorld(world, null, STEP, true);
  }
  return { world, screen: world.screen };
}
