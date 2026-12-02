// DUSK RUSH — car physics: one arcade car. Throttle, brake, steering, drift,
// off-track slowdown and the edge of the road. Produces skid marks and drift
// smoke for render.js; knows nothing about laps, AI or the screen.

import { PHYSICS } from './config.js';
import { nearestOnTrack } from './track.js';

export function createCar(spec, x, y, angle) {
  return {
    spec,
    x, y, angle,
    speed: 0,
    velX: 0, velY: 0, // full velocity vector, so drift can slide sideways
    steer: 0,
    drifting: false,
    offTrack: false,
    wallHit: 0, // flashes when the car kisses the edge
    lap: 1,
    progress: 0, // laps completed * track.count + nearest index
    nearestIndex: 0,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: Infinity,
    lastLapTime: 0,
    skid: [], // {x1,y1,x2,y2,life} rear-tyre marks
    smoke: [], // {x,y,r,life} drift puffs
    shake: 0,
  };
}

// Input shape: { throttle: 0|1, brake: 0|1, steer: -1..1, handbrake: bool }
export function stepCar(car, input, track, dt, time) {
  const near = nearestOnTrack(track, car.x, car.y);
  car.nearestIndex = near.index;
  car.offTrack = near.dist > track.halfWidth;
  const onRoad = !car.offTrack;
  const maxSpeed = PHYSICS.maxSpeed;
  const accel = onRoad ? PHYSICS.accel : PHYSICS.offTrackAccel;

  if (input.throttle) car.speed += accel * dt;
  if (input.brake) {
    car.speed -= (car.speed > 5 ? PHYSICS.brake : PHYSICS.reverseAccel) * dt;
    if (car.speed < -PHYSICS.maxReverse) car.speed = -PHYSICS.maxReverse;
  }
  if (!input.throttle && !input.brake) car.speed -= car.speed * 0.35 * dt;
  // Drag: gentle on the road, brutal on the grass.
  car.speed -= car.speed * (onRoad ? PHYSICS.drag : PHYSICS.offTrackDrag) * dt * 0.4;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (Math.abs(car.speed) < 2 && !input.throttle && !input.brake) car.speed = 0;

  // Steering: sharper when slow, lazier at top speed; handbrake loosens the rear.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 130);
  const gripNow = (car.drifting || input.handbrake) && Math.abs(car.speed) > PHYSICS.driftSpeed * 0.6
    ? PHYSICS.driftGrip : PHYSICS.grip;
  const steerTarget = input.steer;
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
  const turn = car.steer * PHYSICS.turnRate * speedFactor * (1 - Math.abs(car.speed) / maxSpeed * 0.2);
  car.angle += turn * dt * Math.sign(car.speed || 1);

  // Drift: hard lock at speed breaks the rear loose and costs a little pace.
  const wantDrift = Math.abs(car.steer) > 0.75 && Math.abs(car.speed) > PHYSICS.driftSpeed;
  car.drifting = wantDrift || (input.handbrake && Math.abs(car.speed) > 120);
  if (car.drifting) car.speed -= car.speed * 0.12 * dt;

  // Velocity follows the nose, with lateral slide decaying by grip.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const forwardSpeed = car.velX * fx + car.velY * fy;
  const latX = car.velX - forwardSpeed * fx;
  const latY = car.velY - forwardSpeed * fy;
  const decay = Math.exp(-gripNow * dt);
  const newForward = car.speed;
  car.velX = newForward * fx + latX * decay;
  car.velY = newForward * fy + latY * decay;

  const prevX = car.x;
  const prevY = car.y;
  car.x += car.velX * dt;
  car.y += car.velY * dt;

  // The edge of the road is a soft wall: it stops the car leaving, but lets
  // it slide along the edge. Only the outward part of the velocity is lost,
  // so a car that kisses the wall keeps its along-road speed and can recover.
  const after = nearestOnTrack(track, car.x, car.y);
  const edge = track.halfWidth + 10;
  if (after.dist > edge) {
    const p = track.points[after.index];
    const dx = car.x - p[0];
    const dy = car.y - p[1];
    const d = Math.max(0.001, Math.hypot(dx, dy));
    const nx = dx / d;
    const ny = dy / d;
    car.x = p[0] + nx * edge;
    car.y = p[1] + ny * edge;
    const vOut = car.velX * nx + car.velY * ny;
    if (vOut > 0) {
      car.velX -= nx * vOut;
      car.velY -= ny * vOut;
      const fx2 = Math.cos(car.angle);
      const fy2 = Math.sin(car.angle);
      car.speed = Math.max(0, car.velX * fx2 + car.velY * fy2);
      car.wallHit = 1;
      car.shake = 6;
    }
  }
  if (car.wallHit > 0) car.wallHit = Math.max(0, car.wallHit - dt * 3);
  if (car.shake > 0) car.shake = Math.max(0, car.shake - dt * 22);

  // Skid marks + smoke while drifting on the road.
  if (car.drifting && onRoad) {
    const bx = car.x - fx * car.spec.length * 0.42;
    const by = car.y - fy * car.spec.length * 0.42;
    const px = -fy;
    const py = fx;
    const w = car.spec.width * 0.5;
    car.skid.push({
      x1: bx + px * w, y1: by + py * w, x2: prevX - fx * car.spec.length * 0.42 + px * w,
      y2: prevY - fy * car.spec.length * 0.42 + py * w, life: 1,
    });
    car.skid.push({
      x1: bx - px * w, y1: by - py * w, x2: prevX - fx * car.spec.length * 0.42 - px * w,
      y2: prevY - fy * car.spec.length * 0.42 - py * w, life: 1,
    });
    if (car.skid.length > 420) car.skid.splice(0, car.skid.length - 420);
    if (Math.random() < 0.6) {
      car.smoke.push({ x: bx + (Math.random() - 0.5) * 10, y: by + (Math.random() - 0.5) * 10, r: 5 + Math.random() * 5, life: 1 });
    }
  }
  if (car.offTrack && Math.abs(car.speed) > 60 && Math.random() < 0.4) {
    car.smoke.push({ x: car.x + (Math.random() - 0.5) * 16, y: car.y + (Math.random() - 0.5) * 16, r: 4 + Math.random() * 4, life: 0.8, dust: true });
  }
  for (const s of car.smoke) { s.life -= dt * 1.4; s.r += dt * 14; }
  car.smoke = car.smoke.filter((s) => s.life > 0);
  for (const k of car.skid) k.life -= dt * 0.06;
  car.skid = car.skid.filter((k) => k.life > 0);
}

// Car-to-car contact: always push apart; scrub speed only on the FIRST step
// of a contact (a sustained rub must not grind both cars to a halt).
// Returns true while the cars touch.
export function collideCars(a, b, fresh) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = (a.spec.length + b.spec.length) * 0.42;
  if (d >= min || d < 0.001) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  if (fresh) {
    a.speed *= PHYSICS.collideSlow;
    b.speed *= PHYSICS.collideSlow;
    a.velX *= PHYSICS.collideSlow; a.velY *= PHYSICS.collideSlow;
    b.velX *= PHYSICS.collideSlow; b.velY *= PHYSICS.collideSlow;
    a.shake = Math.max(a.shake, 4);
    b.shake = Math.max(b.shake, 4);
  }
  return true;
}
