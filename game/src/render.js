// render.js — every pixel of Sunset Cliff GP: the coastal track, the cars,
// the particles and the HUD. All art is drawn on canvas at run time.

import { TRACK, TRACK_HALF_WIDTH, DECOR, LANDMARKS, BOUNDS, pointAt, START_S } from './track.js';
import { CAR_LENGTH, CAR_WIDTH } from './cars.js';

export const VIEW_W = 1280;
export const VIEW_H = 480;

const ASPHALT = '#3b3f4b';
const ASPHALT_EDGE = '#2c2f38';
const KERB_RED = '#d64541';
const KERB_WHITE = '#f2ead8';

function trackPath(ctx, width, close = true) {
  ctx.beginPath();
  const pts = TRACK.points;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

function drawGround(ctx, cam, time) {
  // Cover the whole visible frame, whatever the zoom: the ground is a
  // golden-hour gradient warming toward the sunset in the west.
  const vw = VIEW_W / cam.zoom + 240, vh = VIEW_H / cam.zoom + 240;
  const gx = cam.x - vw / 2, gy = cam.y - vh / 2;
  const g = ctx.createLinearGradient(gx, 0, gx + vw, 0);
  g.addColorStop(0, '#b98a3e');
  g.addColorStop(0.45, '#8a9a4b');
  g.addColorStop(1, '#7d8f45');
  ctx.fillStyle = g;
  ctx.fillRect(gx, gy, vw, vh);

  // The ocean: deep teal east of the cliff line, with slow rolling swell.
  ctx.save();
  ctx.beginPath();
  ctx.rect(3040, gy, 700, vh);
  ctx.clip();
  const sea = ctx.createLinearGradient(3040, 0, 3740, 0);
  sea.addColorStop(0, '#1d7f8e');
  sea.addColorStop(0.5, '#146b85');
  sea.addColorStop(1, '#0f5570');
  ctx.fillStyle = sea;
  ctx.fillRect(3040, gy, 700, vh);
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 9; r++) {
    const y0 = BOUNDS.minY + r * 320 + Math.sin(time * 0.0006 + r * 1.7) * 26;
    ctx.beginPath();
    for (let x = 3040; x <= 3740; x += 40) {
      const y = y0 + Math.sin(x * 0.012 + time * 0.001 + r) * 9;
      if (x === 3040) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Sand strip between cliff and sea, and the cliff face itself.
  ctx.fillStyle = '#e8cf9a';
  ctx.fillRect(2960, gy, 80, vh);
  ctx.fillStyle = '#a9805a';
  ctx.fillRect(2930, gy, 30, vh);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = Math.floor(gy / 90) * 90; y < gy + vh; y += 90) {
    ctx.fillRect(2930, y, 30, 26);
  }
}

function drawTrack(ctx, time) {
  // Kerb halo, then asphalt, then the centre dashes.
  ctx.strokeStyle = '#5d5342';
  trackPath(ctx, TRACK_HALF_WIDTH * 2 + 26);
  ctx.stroke();
  ctx.strokeStyle = ASPHALT;
  trackPath(ctx, TRACK_HALF_WIDTH * 2);
  ctx.stroke();
  ctx.strokeStyle = ASPHALT_EDGE;
  trackPath(ctx, TRACK_HALF_WIDTH * 2 - 14);
  ctx.stroke();

  // Red/white kerbs on the outside of the tight corners.
  const kerbSpots = [[760, 60], [1680, 60], [2520, 60], [3300, 60], [4100, 60]];
  for (const [s0, len] of kerbSpots) {
    for (let s = s0; s < s0 + len; s += 24) {
      const p = pointAt(s);
      const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
      const side = (s0 / 60) % 2 === 0 ? 1 : -1;
      ctx.fillStyle = (Math.floor(s / 24) % 2 === 0) ? KERB_RED : KERB_WHITE;
      ctx.beginPath();
      ctx.arc(p.x + nx * (TRACK_HALF_WIDTH - 8) * side, p.y + ny * (TRACK_HALF_WIDTH - 8) * side, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Centre dashed line.
  ctx.strokeStyle = 'rgba(242,234,216,0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 44]);
  trackPath(ctx, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish: a checkered band across the road plus a gantry.
  const sp = pointAt(START_S);
  const nx = Math.cos(sp.heading + Math.PI / 2), ny = Math.sin(sp.heading + Math.PI / 2);
  const sq = 15;
  for (let row = -2; row < 2; row++) {
    for (let col = 0; col < Math.floor((TRACK_HALF_WIDTH * 2) / sq); col++) {
      const lx = sp.x + nx * (-TRACK_HALF_WIDTH + col * sq);
      const ly = sp.y + ny * (-TRACK_HALF_WIDTH + col * sq);
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f5f2ea' : '#191919';
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(sp.heading);
      ctx.fillRect(-sq / 2, row * sq, sq, sq);
      ctx.restore();
    }
  }
  // Gantry posts + banner.
  ctx.strokeStyle = '#20242e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(sp.x + nx * (TRACK_HALF_WIDTH + 12), sp.y + ny * (TRACK_HALF_WIDTH + 12));
  ctx.lineTo(sp.x + nx * (TRACK_HALF_WIDTH + 12), sp.y + ny * (TRACK_HALF_WIDTH + 12) - 64);
  ctx.moveTo(sp.x - nx * (TRACK_HALF_WIDTH + 12), sp.y - ny * (TRACK_HALF_WIDTH + 12));
  ctx.lineTo(sp.x - nx * (TRACK_HALF_WIDTH + 12), sp.y - ny * (TRACK_HALF_WIDTH + 12) - 64);
  ctx.stroke();
  ctx.save();
  ctx.translate(sp.x, sp.y - 64);
  ctx.rotate(sp.heading);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(-TRACK_HALF_WIDTH - 12, -13, (TRACK_HALF_WIDTH + 12) * 2, 26);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET CLIFF GP', 0, 1);
  ctx.restore();
}

function drawDecor(ctx, cam) {
  // Lighthouse at the north hairpin.
  const lh = LANDMARKS.lighthouse;
  ctx.save();
  ctx.translate(lh.x, lh.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(6, 8, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5f2ea';
  ctx.beginPath(); ctx.moveTo(-16, 20); ctx.lineTo(-11, -34); ctx.lineTo(11, -34); ctx.lineTo(16, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d64541';
  ctx.fillRect(-13, -18, 26, 12);
  ctx.fillRect(-15, 4, 30, 10);
  ctx.fillStyle = '#20242e';
  ctx.fillRect(-13, -46, 26, 13);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(0, -39, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Grandstand beside the start straight.
  const gs = LANDMARKS.grandstand;
  ctx.save();
  ctx.translate(gs.x, gs.y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-70, -34, 150, 84);
  ctx.fillStyle = '#31405c';
  ctx.fillRect(-76, -40, 152, 46);
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 9; i++) ctx.fillRect(-70 + i * 16, -34, 10, 8);
  ctx.fillStyle = '#e8e2d2';
  for (let i = 0; i < 8; i++) ctx.fillRect(-66 + i * 17, -20, 11, 8);
  ctx.fillStyle = '#c94f43';
  for (let i = 0; i < 7; i++) ctx.fillRect(-62 + i * 18, -6, 11, 8);
  ctx.restore();

  // Tyre stacks at the tight corners.
  for (const t of LANDMARKS.tyreStacks) {
    ctx.fillStyle = '#1c1e24';
    ctx.beginPath(); ctx.arc(t.x, t.y, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3d47';
    ctx.beginPath(); ctx.arc(t.x, t.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath(); ctx.arc(t.x, t.y, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Palms, bushes, rocks, wildflowers — only those near the camera.
  const inView = (x, y) => x > cam.x - 800 && x < cam.x + 800 && y > cam.y - 500 && y < cam.y + 500;
  for (const b of DECOR.bushes) {
    if (!inView(b.x, b.y)) continue;
    ctx.fillStyle = '#5d7a35';
    ctx.beginPath(); ctx.arc(b.x, b.y, 16 * b.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6d8f3e';
    ctx.beginPath(); ctx.arc(b.x - 6, b.y - 5, 10 * b.size, 0, Math.PI * 2); ctx.fill();
  }
  for (const r of DECOR.rocks) {
    if (!inView(r.x, r.y)) continue;
    ctx.fillStyle = '#8d8578';
    ctx.beginPath(); ctx.ellipse(r.x, r.y, 14 * r.size, 10 * r.size, r.size, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a89e8d';
    ctx.beginPath(); ctx.ellipse(r.x - 3, r.y - 3, 8 * r.size, 6 * r.size, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const f of DECOR.flowers) {
    if (!inView(f.x, f.y)) continue;
    ctx.fillStyle = ['#e86a92', '#ffd166', '#f2f2f2'][Math.floor(f.hue * 3)];
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of DECOR.palms) {
    if (!inView(p.x, p.y)) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(p.lean * 20, -16, p.lean * 26, -26); ctx.stroke();
    ctx.strokeStyle = '#4d7a2e';
    ctx.lineWidth = 4;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + p.lean;
      ctx.beginPath();
      ctx.moveTo(p.lean * 26, -26);
      ctx.quadraticCurveTo(p.lean * 26 + Math.cos(a) * 16, -26 + Math.sin(a) * 16 - 4, p.lean * 26 + Math.cos(a) * 24 * p.size, -26 + Math.sin(a) * 24 * p.size + 8);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow, offset toward the setting sun.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(7, 9, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 3, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -CAR_LENGTH / 2, -CAR_WIDTH / 2, CAR_LENGTH, CAR_WIDTH, 8);
  ctx.fill();
  // Nose + rear wing.
  ctx.fillStyle = car.accent;
  roundRect(ctx, CAR_LENGTH / 2 - 10, -CAR_WIDTH / 2 + 2, 8, CAR_WIDTH - 4, 3);
  ctx.fill();
  ctx.fillRect(-CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 - 2, 5, CAR_WIDTH + 4);
  // Cockpit + windshield.
  ctx.fillStyle = '#1d2733';
  roundRect(ctx, -6, -8, 16, 16, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  roundRect(ctx, 8, -7, 6, 14, 2);
  ctx.fill();
  // Racing number on the flank.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -14, 0);
  // Brake light glow.
  if (car.braking) {
    ctx.fillStyle = 'rgba(255,60,40,0.9)';
    ctx.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 3, 3, 6);
    ctx.fillRect(-CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 9, 3, 6);
  }
  ctx.restore();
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

export function drawWorld(ctx, state, cam) {
  ctx.save();
  // Green-light shake: a short jolt as the race launches.
  const shx = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
  const shy = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
  ctx.translate(VIEW_W / 2 - cam.x * cam.zoom + shx, VIEW_H / 2 - cam.y * cam.zoom + shy);
  ctx.scale(cam.zoom, cam.zoom);
  drawGround(ctx, cam, state.time);
  drawTrack(ctx, state.time);
  drawDecor(ctx, cam);
  // Particles under the cars.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.kind === 'smoke' ? '#cfc8b8' : (p.kind === 'spark' ? '#ffcf4d' : '#d8c49a');
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? (2 - p.life / p.max) : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const car of state.cars) drawCar(ctx, car, state.time);
  ctx.restore();
}

// --- HUD --------------------------------------------------------------------
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,16,24,0.72)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function drawHUD(ctx, state) {
  const player = state.cars.find((c) => c.isPlayer);
  const pos = state.positions.indexOf(player) + 1;
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  const lapLabel = player.finished ? 'FINISH' : `LAP ${Math.min(player.lap + 1, 3)}/3`;

  // Top-left: position + lap.
  panel(ctx, 14, 12, 208, 64);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`P${pos}`, 26, 48);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(lapLabel, 86, 40);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(state.cars.length + ' cars  ·  3 laps', 86, 60);

  // Top-centre: race clock + current lap.
  panel(ctx, VIEW_W / 2 - 130, 12, 260, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtTime(state.raceTime), VIEW_W / 2, 42);
  ctx.fillStyle = '#ffd166';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap + 1, 3)}  ${fmtTime(state.raceTime - player.lapStart)}`, VIEW_W / 2, 62);

  // Top-right: speed.
  panel(ctx, VIEW_W - 222, 12, 208, 64);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW_W - 66, 48);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_W - 28, 48);
  ctx.fillStyle = '#3a3f4b';
  ctx.fillRect(VIEW_W - 208, 58, 180, 7);
  ctx.fillStyle = player.offroad ? '#d64541' : '#37b06a';
  ctx.fillRect(VIEW_W - 208, 58, 180 * Math.min(1, kmh / 230), 7);
  if (player.offroad) {
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('OFF TRACK', VIEW_W - 208, 30);
  }

  // Bottom-left: lap times.
  panel(ctx, 14, VIEW_H - 92, 208, 78);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAST LAP', 26, VIEW_H - 68);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(fmtTime(player.lapTimes[player.lapTimes.length - 1]), 26, VIEW_H - 46);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('BEST LAP', 118, VIEW_H - 68);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(fmtTime(player.bestLap), 118, VIEW_H - 46);

  drawMinimap(ctx, state);
}

function drawMinimap(ctx, state) {
  const mw = 190, mh = 122;
  const mx = VIEW_W - mw - 14, my = VIEW_H - mh - 14;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / (BOUNDS.maxX - BOUNDS.minX + 160);
  const sy = mh / (BOUNDS.maxY - BOUNDS.minY + 160);
  const scale = Math.min(sx, sy);
  const ox = mx + (mw - (BOUNDS.maxX - BOUNDS.minX) * scale) / 2 - BOUNDS.minX * scale;
  const oy = my + (mh - (BOUNDS.maxY - BOUNDS.minY) * scale) / 2 - BOUNDS.minY * scale;
  const X = (x) => ox + x * scale, Y = (y) => oy + y * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  TRACK.points.forEach((p, i) => (i === 0 ? ctx.moveTo(X(p.x), Y(p.y)) : ctx.lineTo(X(p.x), Y(p.y))));
  ctx.closePath();
  ctx.stroke();
  // Finish line tick.
  const sp = pointAt(START_S);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(X(sp.x) - 5, Y(sp.y));
  ctx.lineTo(X(sp.x) + 5, Y(sp.y));
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.isPlayer ? '#fff' : car.color;
    ctx.beginPath();
    ctx.arc(X(car.x), Y(car.y), car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

// --- Full screens -------------------------------------------------------------
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,14,22,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('M A K E . F U N   P R E S E N T S', VIEW_W / 2, 108);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('SUNSET CLIFF GP', VIEW_W / 2, 178);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Three laps around the cliff coast. Beat Mara, Juno and Kito.', VIEW_W / 2, 212);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('MARA — late braker  ·  JUNO — top speed  ·  KITO — grippy in the corners', VIEW_W / 2, 236);
  ctx.fillStyle = '#20242e';
  roundRect(ctx, VIEW_W / 2 - 130, 250, 260, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(state.blink ? '»  CLICK OR PRESS ENTER' : 'CLICK OR PRESS ENTER', VIEW_W / 2, 284);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE drift    R reset    M mute', VIEW_W / 2, 336);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Best lap wins the coast. First across the line after 3 laps takes the race.', VIEW_W / 2, 362);
}

export function drawCountdown(ctx, state) {
  const n = state.countdown;
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) {
    const lit = n <= 3 - i;
    ctx.fillStyle = lit ? '#ff5340' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 56 + i * 56, 120, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW_W / 2, 210);
}

export function drawBanner(ctx, text, sub) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(12,16,24,0.55)';
  ctx.fillRect(0, 150, VIEW_W, 92);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(text, VIEW_W / 2, 200);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(sub, VIEW_W / 2, 228);
  }
}

export function drawResults(ctx, state) {
  const player = state.cars.find((c) => c.isPlayer);
  const pos = state.positions.indexOf(player) + 1;
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(pos === 1 ? 'YOU WIN THE COAST!' : `RACE COMPLETE — P${pos}`, VIEW_W / 2, 96);
  // Standings table.
  const rows = [...state.positions];
  const y0 = 140;
  ctx.font = 'bold 17px system-ui, sans-serif';
  rows.forEach((car, i) => {
    const y = y0 + i * 34;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.16)';
      roundRect(ctx, VIEW_W / 2 - 300, y - 22, 600, 30, 6);
      ctx.fill();
    }
    ctx.fillStyle = i === 0 ? '#ffd166' : '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}`, VIEW_W / 2 - 290, y);
    ctx.fillStyle = car.color;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 238, y - 6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(car.name + (car.isPlayer ? '  (YOU)' : ''), VIEW_W / 2 - 220, y);
    ctx.textAlign = 'right';
    const gap = car.finished ? fmtTime(car.finishTime) : `LAP ${Math.min(car.lap + 1, 3)}/3`;
    ctx.fillText(gap, VIEW_W / 2 + 290, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`Your best lap ${fmtTime(player.bestLap)}  ·  Total ${fmtTime(player.finishTime || state.raceTime)}`, VIEW_W / 2, y0 + rows.length * 34 + 22);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(state.blink ? 'PRESS R TO RACE AGAIN' : 'PRESS R TO RACE AGAIN', VIEW_W / 2, y0 + rows.length * 34 + 58);
}
