// DUSK RUSH — rival drivers and the autopilot. Every AI car chases a point
// ahead on the racing line, brakes for corners by their curvature, and runs a
// different top speed; rubber-banding keeps the field close for a whole race.
// The same pursuit logic steers the player in screenshot scenes (autopilot).

import { PHYSICS, STEP } from './config.js';
import { pointAhead } from './track.js';

export function createRival(spec, x, y, angle, topSpeed, lane) {
  return {
    spec, x, y, angle,
    speed: 0, velX: 0, velY: 0, steer: 0,
    drifting: false, offTrack: false, wallHit: 0,
    lap: 1, progress: 0, nearestIndex: 0,
    finished: false, finishTime: 0, lapStart: 0, lapTimes: [], bestLap: Infinity, lastLapTime: 0,
    skid: [], smoke: [], shake: 0,
    topSpeed, lane, // lane: lateral offset from the centreline, -1..1
    wobble: 0,
  };
}

// Steer toward a point `look` samples ahead, at a lateral `lane` offset.
// Returns { throttle, brake, steer, handbrake } for stepCar.
export function pursuitInput(car, track, look, lane, topSpeed, dt) {
  const target = pointAhead(track, car.nearestIndex, look);
  const h = track.headings[car.nearestIndex];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  const tx = target.x + nx * lane * track.halfWidth * 0.55;
  const ty = target.y + ny * lane * track.halfWidth * 0.55;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  // Cap the lock so the AI/autopilot holds a tight line instead of
  // breaking the rear loose and running wide; humans can still drift.
  const steer = Math.max(-0.85, Math.min(0.85, diff * 2.4));
  // Brake for the corner ahead: scan the sharpest bend in the next stretch
  // and cap speed by it, so braking early beats holding the throttle.
  let worst = 0;
  for (let a = look + 10; a <= look + 70; a += 6) {
    worst = Math.max(worst, pointAhead(track, car.nearestIndex, a).curve);
  }
  const cornerSpeed = 120 + Math.max(0, (0.9 - worst)) * 250;
  const wantSpeed = Math.min(topSpeed, cornerSpeed);
  // Facing the wrong way (spun or nudged around): never reverse away from
  // the target — creep forward and turn around instead.
  if (Math.abs(diff) > 1.4) {
    return { throttle: car.speed < 30, brake: car.speed > 40, steer: Math.sign(diff), handbrake: false };
  }
  const brake = Math.abs(diff) > 0.85 || car.speed > wantSpeed + 12;
  return {
    throttle: !brake || car.speed < wantSpeed * 0.55,
    brake,
    steer,
    handbrake: false,
  };
}

// One AI step: wobble the lane a little, rubber-band to the player's progress,
// then drive with the same physics as the player car.
export function stepRival(car, track, playerProgress, dt, time, rng) {
  car.wobble += dt;
  const lane = car.lane + Math.sin(car.wobble * 0.7 + car.spec.number.charCodeAt(0)) * 0.12;
  let top = car.topSpeed;
  const gap = playerProgress - car.progress;
  if (gap > 260) top *= 1.09; // behind: catch up a touch
  else if (gap < -260) top *= 0.92; // ahead: let the player back in
  const input = pursuitInput(car, track, 26, lane, top, dt);
  // Reuse the player's physics by duck-typing: stepCar only needs the fields.
  return input;
}

// The screenshot autopilot: the player car driven well, lap after lap.
export function autopilotInput(car, track) {
  return pursuitInput(car, track, 30, 0, PHYSICS.maxSpeed * 0.97, STEP);
}
