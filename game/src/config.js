// DUSK RUSH — Sunset Circuit: shared constants for the whole game.
// One job: every number the other modules agree on (canvas, physics, tracks, cars).
// Nothing here reads the network or the DOM; it is pure data.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const ROAD_HALF_WIDTH = 34;
export const SHOULDER = 14;

// Arcade physics, tuned so braking early into a corner beats holding the throttle.
export const PHYSICS = {
  accel: 300, // units / s^2 on the road
  brake: 620, // units / s^2
  reverseAccel: 170,
  maxSpeed: 312, // player top speed, units / s (~ 225 km/h on the dial)
  maxReverse: 90,
  drag: 0.55, // proportional drag on the road
  offTrackDrag: 2.6, // heavy drag once the tyres leave the asphalt
  offTrackAccel: 110, // weak pull on the grass/sand
  turnRate: 3.2, // rad / s at full lock and good speed
  grip: 8.5, // how fast lateral slide is killed (lower = driftier)
  driftSpeed: 215, // above this, hard steering breaks the rear loose
  driftGrip: 3.2,
  wallBounce: 0.35, // speed kept after kissing the track edge
  collideSlow: 0.72, // speed kept after car-to-car contact
};

// The two circuits. Control points are the loop's spine; track.js smooths them
// into a closed Catmull-Rom spline. Start/finish sits on the first control point.
export const TRACKS = [
  {
    id: 'sunset-loop',
    name: 'SUNSET LOOP',
    tag: 'Technical · hairpin + S-curves + chicane',
    lengthNote: '3.1 km',
    bestNote: 'Brake late, turn in early',
    aiTopSpeed: [252, 266, 281],
    controls: [
      [300, 578], [950, 578], [1120, 556], [1078, 468], [1162, 402],
      [1118, 298], [1180, 198], [1018, 128], [818, 108], [618, 128],
      [478, 92], [298, 108], [158, 142], [128, 252], [222, 332],
      [178, 452], [148, 558],
    ],
  },
  {
    id: 'harbor-sprint',
    name: 'HARBOR SPRINT',
    tag: 'Fast · sweepers + late-braking hairpin',
    lengthNote: '2.8 km',
    bestNote: 'Flat out through the sweepers',
    aiTopSpeed: [258, 272, 286],
    controls: [
      [280, 566], [760, 584], [1108, 540], [1192, 380], [1080, 210],
      [820, 132], [520, 118], [268, 158], [138, 268], [128, 452],
      [196, 548],
    ],
  },
];

// Four cars, told apart by colour, silhouette and number.
export const CARS = [
  { name: 'YOU', color: '#ff7a1a', dark: '#c24e00', accent: '#ffd166', number: '7', length: 34, width: 18, wing: true },
  { name: 'VEX', color: '#8b5cf6', dark: '#5b21b6', accent: '#c4b5fd', number: '12', length: 32, width: 17, wing: false },
  { name: 'MIRA', color: '#14b8a6', dark: '#0f766e', accent: '#99f6e4', number: '23', length: 33, width: 17, wing: true },
  { name: 'JUNO', color: '#ec4899', dark: '#be185d', accent: '#fbcfe8', number: '44', length: 31, width: 18, wing: false },
];

export const PLAYER_INDEX = 0;

// km/h shown on the dial for a given world speed.
export function speedKmh(speed) {
  return Math.round((speed / PHYSICS.maxSpeed) * 225);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}
