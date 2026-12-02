// DUSK RUSH — track geometry: turn control points into a smooth closed loop,
// then answer the questions racing needs: where is this point on the track,
// how far along am I, how sharp is the corner ahead, where is the start line.
// One job: geometry only, no drawing, no input.

import { ROAD_HALF_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline densely, then resample to even spacing so that
// "index along the loop" is a fair measure of race progress.
export function buildTrack(def) {
  const raw = [];
  const pts = def.controls;
  const n = pts.length;
  const PER_EDGE = 40;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < PER_EDGE; k += 1) raw.push(catmullRom(p0, p1, p2, p3, k / PER_EDGE));
  }
  // Even resampling by arc length.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const COUNT = 720;
  const step = total / COUNT;
  const points = [];
  let j = 0;
  for (let i = 0; i < COUNT; i += 1) {
    const target = i * step;
    while (j < raw.length - 1 && cum[j + 1] < target) j += 1;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    const seg = Math.max(0.0001, cum[j + 1] - cum[j]);
    const f = (target - cum[j]) / seg;
    points.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  // Heading per sample, from neighbours.
  const headings = points.map((_, i) => {
    const a = points[(i - 1 + COUNT) % COUNT];
    const b = points[(i + 1) % COUNT];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  // Curvature per sample: heading change over a short look-ahead, for braking zones.
  const curve = points.map((_, i) => {
    const h0 = headings[i];
    const h1 = headings[(i + 24) % COUNT];
    let d = h1 - h0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  });
  return {
    def, points, headings, curve, count: COUNT, length: total,
    halfWidth: ROAD_HALF_WIDTH,
    startIndex: 0,
  };
}

// Nearest sample to (x, y); also the signed distance off the centreline.
export function nearestOnTrack(track, x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < track.count; i += 1) {
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Point + heading `ahead` samples past `index` (wraps around the loop).
export function pointAhead(track, index, ahead) {
  const i = (((index + ahead) % track.count) + track.count) % track.count;
  return { x: track.points[i][0], y: track.points[i][1], heading: track.headings[i], curve: track.curve[i] };
}

// Grid pose: cars line up just behind the start line, two by two.
export function gridPose(track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const idx = (((track.startIndex - 14 - row * 16) % track.count) + track.count) % track.count;
  const p = track.points[idx];
  const h = track.headings[idx];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  return { x: p[0] + nx * side * 15, y: p[1] + ny * side * 15, angle: h };
}

// Signed progress: how far index moved forward since `prev` (handles the wrap).
export function indexDelta(track, prev, next) {
  let d = next - prev;
  if (d > track.count / 2) d -= track.count;
  if (d < -track.count / 2) d += track.count;
  return d;
}
