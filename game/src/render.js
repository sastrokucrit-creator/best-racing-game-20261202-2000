// DUSK RUSH — everything the eye sees: sunset sky, the circuit, the cars,
// skid marks and smoke, and the HUD (lap, speed, time, position, minimap).
// One job: drawing. It never changes game state.

import { CANVAS_WIDTH, CANVAS_HEIGHT, TOTAL_LAPS, formatTime, speedKmh } from './config.js';

// Menu card geometry, shared with main.js so clicks land on the cards.
export const MENU = {
  cardW: 460, cardH: 300, cardY: 250,
  card1X: 140, card2X: 680,
  startY: 590,
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  g.addColorStop(0, '#2b1055');
  g.addColorStop(0.35, '#7597de');
  g.addColorStop(0.55, '#ff7e5f');
  g.addColorStop(0.75, '#feb47b');
  g.addColorStop(1, '#3d1a4d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  // Low sun with glow, sitting behind the track.
  const sg = ctx.createRadialGradient(640, 330, 10, 640, 330, 260);
  sg.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sg.addColorStop(0.25, 'rgba(255, 150, 80, 0.55)');
  sg.addColorStop(1, 'rgba(255, 120, 60, 0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(640, 330, 62, 0, Math.PI * 2);
  ctx.fill();
  // Distant skyline along the top, behind the HUD bar.
  ctx.fillStyle = 'rgba(43, 16, 85, 0.55)';
  const skyline = [40, 90, 60, 120, 75, 55, 110, 85, 65, 130, 70, 95, 60, 115, 80, 100, 55, 90, 70, 120];
  let x = 0;
  for (const h of skyline) {
    ctx.fillRect(x, 96 - h * 0.45, 64, h * 0.45 + 8);
    x += 64;
  }
  // A few drifting clouds.
  ctx.fillStyle = 'rgba(255, 220, 200, 0.28)';
  for (const [cx, cy, cw] of [[180, 150, 130], [980, 120, 170], [520, 90, 110], [1150, 210, 120]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTrack(ctx, track) {
  const pts = track.points;
  const n = track.count;
  // Grass / sand runoff: wide soft band under the asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a2b52';
  ctx.lineWidth = (track.halfWidth + 16) * 2;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= n; i += 1) ctx.lineTo(pts[i % n][0], pts[i % n][1]);
  ctx.closePath();
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = '#33304a';
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();
  // Inner asphalt tint.
  ctx.strokeStyle = '#3a3754';
  ctx.lineWidth = track.halfWidth * 2 - 10;
  ctx.stroke();
  // Orange/white curbs where the road bends hard: short blocks along the edge.
  for (let i = 0; i < n; i += 6) {
    if (track.curve[i] < 0.5) continue;
    const p = pts[i];
    const h = track.headings[i];
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const on = (Math.floor(i / 6) % 2 === 0);
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(p[0] + nx * side * (track.halfWidth + 3), p[1] + ny * side * (track.halfWidth + 3));
      ctx.rotate(h);
      ctx.fillStyle = on ? '#ff7a1a' : '#f5f0e6';
      ctx.fillRect(-7, -4, 14, 8);
      ctx.restore();
    }
  }
  // Edge lines.
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= n; i += 1) ctx.lineTo(pts[i % n][0], pts[i % n][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= n; i += 1) ctx.lineTo(pts[i % n][0], pts[i % n][1]);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  drawFinishLine(ctx, track);
}

function drawFinishLine(ctx, track) {
  const i = track.startIndex;
  const p = track.points[i];
  const h = track.headings[i];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  const half = track.halfWidth;
  // Checkered band across the road.
  const cols = 8;
  const rows = 2;
  const w = (half * 2) / cols;
  const len = 16;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const along = -len / 2 + r * (len / rows);
      const across = -half + c * w;
      const cx = p[0] + Math.cos(h) * along + nx * across;
      const cy = p[1] + Math.sin(h) * along + ny * across;
      ctx.fillStyle = (c + r) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h);
      ctx.fillRect(0, 0, len / rows + 0.5, w + 0.5);
      ctx.restore();
    }
  }
  // Flag pole + waving flag beside the line.
  const fx = p[0] + nx * (half + 12);
  const fy = p[1] + ny * (half + 12);
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - 34);
  ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.fillRect(fx, fy - 34, 22, 13);
  ctx.fillStyle = '#fff';
  ctx.fillRect(fx + 11, fy - 34, 11, 13);
}

function drawCar(ctx, car) {
  const s = car.spec;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  if (car.shake > 0) ctx.translate((Math.random() - 0.5) * car.shake, (Math.random() - 0.5) * car.shake);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  roundRect(ctx, -s.length / 2 + 2, -s.width / 2 + 3, s.length, s.width, 6);
  ctx.fill();
  // Body: distinct silhouette per car (wing or clean nose).
  ctx.fillStyle = s.dark;
  roundRect(ctx, -s.length / 2, -s.width / 2, s.length, s.width, 6);
  ctx.fill();
  ctx.fillStyle = s.color;
  roundRect(ctx, -s.length / 2 + 1, -s.width / 2 + 1, s.length - 2, s.width - 2, 5);
  ctx.fill();
  if (s.wing) {
    ctx.fillStyle = s.dark;
    ctx.fillRect(-s.length / 2 - 3, -s.width / 2 - 1, 5, s.width + 2);
  }
  // Cockpit + stripe + number.
  ctx.fillStyle = '#1b1b2e';
  roundRect(ctx, -4, -s.width / 2 + 3, 12, s.width - 6, 3);
  ctx.fill();
  ctx.fillStyle = s.accent;
  ctx.fillRect(-s.length / 2 + 6, -2, s.length - 14, 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.number, -s.length / 2 + 9, 0);
  // Headlights.
  ctx.fillStyle = '#fffbe0';
  ctx.fillRect(s.length / 2 - 2, -s.width / 2 + 2, 2, 4);
  ctx.fillRect(s.length / 2 - 2, s.width / 2 - 6, 2, 4);
  ctx.restore();
  // Player marker: small chevron above the player's car.
  if (s.number === '7') {
    ctx.save();
    ctx.translate(car.x, car.y - s.width - 12);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (car.wallHit > 0.4) {
    ctx.save();
    ctx.globalAlpha = car.wallHit;
    ctx.strokeStyle = '#ffb020';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMinimap(ctx, track, cars, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 40, 0.78)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Fit the track's bounding box into the panel.
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const p of track.points) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const pad = 12;
  const sx = (w - pad * 2) / (maxX - minX);
  const sy = (h - pad * 2) / (maxY - minY);
  const s = Math.min(sx, sy);
  const ox = x + pad + ((w - pad * 2) - (maxX - minX) * s) / 2;
  const oy = y + pad + ((h - pad * 2) - (maxY - minY) * s) / 2;
  const map = (px, py) => [ox + (px - minX) * s, oy + (py - minY) * s];
  ctx.strokeStyle = '#8d86b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.points.forEach((p, i) => {
    const [mx, my] = map(p[0], p[1]);
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  const [fx, fy] = map(track.points[0][0], track.points[0][1]);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(fx - 3, fy - 3, 6, 6);
  for (const car of cars) {
    const [mx, my] = map(car.x, car.y);
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(mx, my, car.spec.number === '7' ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('TRACK MAP', x + 10, y + 8);
  ctx.restore();
}

function drawHud(ctx, world) {
  const player = world.cars[0];
  // Top bar: lap, time, best lap, position — big and off the road.
  ctx.fillStyle = 'rgba(20, 12, 40, 0.82)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, 62);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 62, CANVAS_WIDTH, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 18, 33);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffb3a0';
  ctx.fillText(world.track.def.name, 210, 33);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(formatTime(world.raceTime), 640, 30);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#c9c3e8';
  ctx.fillText(`BEST LAP ${formatTime(player.bestLap)}`, 640, 52);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.position === 1 ? '#7CFC9A' : '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`P${player.position}/4`, 1262, 33);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#c9c3e8';
  ctx.fillText(world.screen === 'finish' ? 'FINISH' : `LAP TIME ${formatTime(world.raceTime - player.lapStart)}`, 1120, 52);

  // Speed gauge, bottom-right, off the road.
  const kmh = speedKmh(Math.abs(player.speed));
  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 40, 0.82)';
  roundRect(ctx, 1096, 596, 168, 108, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(String(kmh), 1180, 632);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('km/h', 1180, 660);
  // Needle arc under the number.
  const frac = Math.min(1, Math.abs(player.speed) / 312);
  ctx.strokeStyle = '#3a3754';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(1180, 710, 30, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = kmh > 200 ? '#ff5a3c' : '#ffd166';
  ctx.beginPath();
  ctx.arc(1180, 710, 30, Math.PI * 1.15, Math.PI * (1.15 + 0.7 * frac));
  ctx.stroke();
  ctx.restore();

  drawMinimap(ctx, world.track, world.cars, 16, 596, 214, 108);

  // Speed streaks at the edges when flat out.
  if (Math.abs(player.speed) > 250 && world.screen === 'race') {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const yy = 90 + ((i * 67 + Math.floor(world.raceTime * 900)) % 560);
      const len = 30 + (i % 3) * 22;
      ctx.beginPath();
      ctx.moveTo(6, yy);
      ctx.lineTo(6 + len, yy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1274, yy + 24);
      ctx.lineTo(1274 - len, yy + 24);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Off-track warning.
  if (player.offTrack && world.screen === 'race') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', 640, 96);
    ctx.restore();
  }
}

function drawCountdown(ctx, world) {
  const big = world.countdownText;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20, 12, 40, 0.45)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.font = 'bold 150px sans-serif';
  ctx.fillStyle = big === 'GO!' ? '#7CFC9A' : '#ffd166';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText(big, 640, 330);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(world.track.def.name + '  ·  3 LAPS  ·  FIRST TO THE LINE WINS', 640, 470);
  ctx.restore();
}

function drawTrackCard(ctx, def, x, y, w, h, selected) {
  ctx.save();
  ctx.fillStyle = selected ? 'rgba(255, 122, 26, 0.22)' : 'rgba(20, 12, 40, 0.78)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ff7a1a' : 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = selected ? 3 : 1;
  ctx.stroke();
  // Mini track preview.
  const pts = def.controls;
  let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const s = Math.min((w - 60) / (maxX - minX), 150 / (maxY - minY));
  const ox = x + (w - (maxX - minX) * s) / 2;
  const oy = y + 34 + (150 - (maxY - minY) * s) / 2;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = ox + (p[0] - minX) * s;
    const py = oy + (p[1] - minY) * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#33304a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  const [fx, fy] = [ox + (pts[0][0] - minX) * s, oy + (pts[0][1] - minY) * s];
  ctx.fillRect(fx - 4, fy - 4, 8, 8);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(def.name, x + 22, y + 196);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(def.tag, x + 22, y + 230);
  ctx.fillStyle = '#c9c3e8';
  ctx.fillText(`${def.lengthNote}  ·  ${def.bestNote}`, x + 22, y + 256);
  if (selected) {
    ctx.fillStyle = '#7CFC9A';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('✓ SELECTED', x + w - 118, y + 16);
  }
  ctx.restore();
}

export function drawMenu(ctx, world) {
  drawBackground(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillText('DUSK RUSH', 640, 108);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('— SUNSET CIRCUIT —', 640, 168);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#ffe9d6';
  ctx.fillText('Four cars. Three laps. One sunset. Brake late, drift the hairpin, own the line.', 640, 206);
  ctx.restore();
  const { card1X, card2X, cardW, cardH, cardY } = MENU;
  drawTrackCard(ctx, world.tracks[0], card1X, cardY, cardW, cardH, world.trackIndex === 0);
  drawTrackCard(ctx, world.tracks[1], card2X, cardY, cardW, cardH, world.trackIndex === 1);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('CLICK A TRACK, OR PRESS  1 / 2  —  THEN ENTER TO RACE', 640, MENU.startY + 30);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#c9c3e8';
  ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → steer · SPACE handbrake drift · P pause · M mute', 640, MENU.startY + 62);
  ctx.fillText('Beat the field over 3 laps. Off-track grass slows you down; the wall scrubs your speed.', 640, MENU.startY + 88);
  ctx.restore();
}

export function drawResults(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(20, 12, 40, 0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = 'rgba(20, 12, 40, 0.9)';
  roundRect(ctx, 330, 92, 620, 500, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(world.playerWon ? '🏆 YOU WIN!' : 'RACE OVER', 640, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${world.track.def.name}  ·  3 LAPS  ·  TOTAL ${formatTime(world.raceTime)}`, 640, 196);
  ctx.textAlign = 'left';
  const rows = world.standings;
  rows.forEach((row, i) => {
    const y = 248 + i * 52;
    ctx.fillStyle = i === 0 ? 'rgba(255, 209, 102, 0.18)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, 370, y - 20, 540, 42, 8);
    ctx.fill();
    ctx.fillStyle = i === 0 ? '#ffd166' : '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`P${i + 1}`, 392, y + 2);
    ctx.fillStyle = row.spec.color;
    ctx.fillRect(452, y - 10, 22, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(row.spec.name, 490, y + 2);
    ctx.textAlign = 'right';
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#c9c3e8';
    ctx.fillText(row.finishTime ? formatTime(row.finishTime) : `+${formatTime(row.gap)}`, 890, y + 2);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('YOUR BEST LAP  ' + formatTime(world.cars[0].bestLap), 640, 486);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c9c3e8';
  ctx.fillText('Press R to race again  ·  1 / 2 to change track  ·  M to mute', 640, 528);
  ctx.fillText('DUSK RUSH — Sunset Circuit', 640, 560);
  ctx.restore();
}

export function drawWorld(ctx, world) {
  drawBackground(ctx);
  // Skid marks first, so cars drive over them.
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 16, 30, 0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const car of world.cars) {
    for (const k of car.skid) {
      ctx.globalAlpha = Math.max(0, k.life) * 0.6;
      ctx.beginPath();
      ctx.moveTo(k.x1, k.y1);
      ctx.lineTo(k.x2, k.y2);
      ctx.stroke();
    }
  }
  ctx.restore();
  drawTrack(ctx, world.track);
  // Smoke puffs.
  for (const car of world.cars) {
    for (const s of car.smoke) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life) * (s.dust ? 0.5 : 0.65);
      ctx.fillStyle = s.dust ? '#c9a06a' : '#e8e4f0';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Cars, slowest first so the leader draws on top.
  const ordered = [...world.cars].sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCar(ctx, car);
  drawHud(ctx, world);
  if (world.screen === 'countdown') drawCountdown(ctx, world);
  if (world.screen === 'paused') {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 12, 40, 0.6)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.font = '22px sans-serif';
    ctx.fillText('Press P to resume', 640, 396);
    ctx.restore();
  }
}
