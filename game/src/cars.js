// cars.js — car physics and the AI drivers.
// One arcade model for every car: throttle, brake, steering that bites
// harder at low speed, drift on the handbrake, and a heavy penalty for
// leaving the asphalt. AI drivers chase a point ahead on the racing line
// and brake for curvature, with a little rubber-banding to keep the field close.

import { TRACK, TRACK_HALF_WIDTH, START_S, pointAt, nearestOnTrack, curvatureAhead } from './track.js';

export const CAR_LENGTH = 46;
export const CAR_WIDTH = 24;

const ACCEL = 560;        // px/s^2
const BRAKE = 900;
const REVERSE_ACCEL = 380;
const MAX_SPEED = 640;    // ~230 km/h on the HUD scale
const MAX_REVERSE = 190;
const DRAG = 0.28;        // per-second speed bleed at full speed
const OFFROAD_DRAG = 1.9; // leaving the asphalt costs speed fast
const GRIP = 7.5;         // how fast velocity aligns with heading (1/s)
const DRIFT_GRIP = 2.6;

export function makeCar(opts) {
  return {
    name: opts.name, color: opts.color, accent: opts.accent, number: opts.number,
    isPlayer: !!opts.isPlayer,
    // Handling profile: each car genuinely drives differently — MARA brakes
    // late and launches hard, JUNO is fastest flat-out, KITO grips hardest.
    accel: opts.accel ?? 1, topSpeed: opts.topSpeed ?? 1, grip: opts.grip ?? 1,
    trait: opts.trait ?? '',
    x: opts.x, y: opts.y, angle: opts.angle, speed: 0,
    vx: 0, vy: 0, steer: 0, drifting: false, offroad: false,
    s: opts.s, lap: 0, progress: 0, finished: false, finishTime: 0,
    lapStart: 0, lapTimes: [], bestLap: 0, lastGate: 0,
    aiOffset: opts.aiOffset ?? 0, aiSkill: opts.aiSkill ?? 1,
    sparks: 0, dust: 0,
  };
}

export function placeOnGrid(cars) {
  // Grid slots behind the start line: player last, AI ahead — a comeback race.
  const slots = [0, -70, -140, -210];
  cars.forEach((car, i) => {
    const s = slots[i];
    const p = pointAt(s);
    const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
    const lateral = (i % 2 === 0 ? -38 : 38);
    car.x = p.x + nx * lateral;
    car.y = p.y + ny * lateral;
    car.angle = p.heading;
    car.s = s < 0 ? TRACK.length + s : s;
    car.vx = 0; car.vy = 0; car.speed = 0;
  });
}

function stepCar(car, input, dt) {
  // input: { throttle 0..1, brake 0..1, steer -1..1, drift bool }
  const forwardX = Math.cos(car.angle), forwardY = Math.sin(car.angle);
  let fSpeed = car.vx * forwardX + car.vy * forwardY;
  const rSpeed = -car.vx * Math.sin(car.angle) + car.vy * Math.cos(car.angle);

  if (input.throttle > 0) fSpeed += ACCEL * (car.accel ?? 1) * input.throttle * dt;
  if (input.brake > 0) {
    if (fSpeed > 30) fSpeed -= BRAKE * input.brake * dt;
    else fSpeed -= REVERSE_ACCEL * input.brake * dt;
  }
  fSpeed -= fSpeed * DRAG * dt * (fSpeed > 0 ? 1 : 0.4);
  const carMax = MAX_SPEED * (car.topSpeed ?? 1);
  if (fSpeed > carMax) fSpeed = carMax;
  if (fSpeed < -MAX_REVERSE) fSpeed = -MAX_REVERSE;

  // Steering: sharper at low speed, gentler flat-out; drift loosens the rear.
  const steerAuthority = 2.5 / (1 + Math.abs(fSpeed) / 260);
  const targetSteer = input.steer * steerAuthority * (fSpeed >= 0 ? 1 : -1);
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 10);
  car.angle += car.steer * dt * Math.max(0, Math.min(1, Math.abs(fSpeed) / 120));
  car.drifting = input.drift && Math.abs(fSpeed) > 240 && Math.abs(input.steer) > 0.35;

  // Recompose velocity: forward speed along the new heading, lateral speed
  // bled away by grip (less while drifting, so the tail steps out).
  const grip = (car.drifting ? DRIFT_GRIP : GRIP) * (car.grip ?? 1);
  const lat = rSpeed * Math.exp(-grip * dt);
  const nx = Math.cos(car.angle), ny = Math.sin(car.angle);
  car.vx = nx * fSpeed - ny * lat;
  car.vy = ny * fSpeed + nx * lat;
  car.speed = fSpeed;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track limits: soft wall — push back inside, kill the outward part of
  // the velocity so the car slides along the barrier (with a scrape
  // penalty) instead of grinding to a halt against it.
  const near = nearestOnTrack(car.x, car.y);
  const limit = TRACK_HALF_WIDTH + 6;
  if (Math.abs(near.lateral) > limit) {
    const over = Math.abs(near.lateral) - limit;
    const p = TRACK.points[near.index];
    const px = Math.cos(p.heading + Math.PI / 2), py = Math.sin(p.heading + Math.PI / 2);
    const sign = near.lateral > 0 ? 1 : -1;
    car.x -= px * sign * over;
    car.y -= py * sign * over;
    const vn = car.vx * px * sign + car.vy * py * sign; // outward normal speed
    if (vn > 0) {
      car.vx -= px * sign * vn;
      car.vy -= py * sign * vn;
      car.vx *= 0.98;
      car.vy *= 0.98;
    }
    const fx = Math.cos(car.angle), fy = Math.sin(car.angle);
    car.speed = car.vx * fx + car.vy * fy;
    car.sparks = Math.min(1, car.sparks + dt * 6);
  }
  car.offroad = Math.abs(near.lateral) > TRACK_HALF_WIDTH - 4;
  if (car.offroad) {
    car.vx *= Math.exp(-OFFROAD_DRAG * dt * 0.5);
    car.vy *= Math.exp(-OFFROAD_DRAG * dt * 0.5);
    car.dust = Math.min(1, car.dust + dt * 5);
  } else {
    car.dust = Math.max(0, car.dust - dt * 3);
  }
  car.sparks = Math.max(0, car.sparks - dt * 2);
  return near;
}

// --- AI ---------------------------------------------------------------------
function aiInput(car, leaderProgress, dt, medianProgress) {
  const near = nearestOnTrack(car.x, car.y);
  const look = 150 + Math.abs(car.speed) * 0.55;
  const target = pointAt(near.s + look);
  const nx = Math.cos(target.heading + Math.PI / 2), ny = Math.sin(target.heading + Math.PI / 2);
  // Each AI holds its own line through the corner: inside, outside, middle.
  const tx = target.x + nx * car.aiOffset, ty = target.y + ny * car.aiOffset;
  const dx = tx - car.x, dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Target speed from the curvature ahead: brake early, carry speed out.
  const curve = curvatureAhead(near.s, 300);
  let targetSpeed = MAX_SPEED * (car.topSpeed ?? 1) * car.aiSkill;
  if (curve > 0.00045) targetSpeed = Math.min(targetSpeed, 300);
  else if (curve > 0.00025) targetSpeed = Math.min(targetSpeed, 430);
  // Rubber-band around the field's median: a runaway leader eases off, a
  // straggler finds extra pace, so the field stays close for a whole race.
  const offMedian = car.progress - medianProgress;
  if (offMedian > 1200) targetSpeed *= 0.95;
  else if (offMedian < -1200) targetSpeed *= 1.08;
  else if (offMedian < -700) targetSpeed *= 1.05;

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 25 ? 1 : 0;
  return { throttle, brake, steer, drift: false };
}

// Lap progress is measured from the start/finish line, not from the
// spline's origin: rel(s) is the distance travelled since the line.
export function lineRel(s) {
  return (((s - START_S) % TRACK.length) + TRACK.length) % TRACK.length;
}

export function stepRace(cars, playerInput, dt, raceTime) {
  const sorted = [...cars].map((c) => c.progress).sort((a, b) => a - b);
  const medianProgress = sorted[Math.floor(sorted.length / 2)];
  const leader = Math.max(...cars.map((c) => c.progress));
  const inputs = cars.map((car) =>
    car.isPlayer ? playerInput : aiInput(car, leader, dt, medianProgress));
  cars.forEach((car, i) => {
    const near = stepCar(car, inputs[i], dt);
    // Lap bookkeeping: progress wraps at the start/finish line.
    const s = near.s;
    const prevRel = lineRel(car.s);
    const newRel = lineRel(s);
    if (prevRel > TRACK.length - 300 && newRel < 300) {
      // Crossed the line forwards.
      const lapTime = raceTime - car.lapStart;
      if (lapTime > 5) {
        car.lapTimes.push(lapTime);
        if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
        car.lap += 1;
        car.lapStart = raceTime;
        if (car.lap >= 3 && !car.finished) {
          car.finished = true;
          car.finishTime = raceTime;
        }
      }
    }
    car.s = s;
    car.progress = car.lap * TRACK.length + newRel;
  });
}

// Light car-to-car nudge so the field cannot ghost through itself.
// Position separation only: swapping or scaling velocities every frame
// while two cars touch drags both to a crawl (a pile-up that never clears).
export function resolveBumps(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 44;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
      }
    }
  }
}
