// shots.js — deterministic screenshot states (?shot=1..4).
// Each one places the cars, the clock and the camera at a fixed moment of a
// real race, then freezes the simulation so the frame is a true render of
// the game's own code. Nothing here edits the game: it only sets state.

import { TRACK, START_S, pointAt } from './track.js';
import { lineRel } from './cars.js';

function placeCarAt(car, s, lateral, speed, lap = 0) {
  const p = pointAt(s);
  const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.heading;
  car.vx = Math.cos(p.heading) * speed;
  car.vy = Math.sin(p.heading) * speed;
  car.speed = speed;
  car.s = ((s % TRACK.length) + TRACK.length) % TRACK.length;
  car.lap = lap;
  car.progress = lap * TRACK.length + lineRel(car.s);
  car.lapStart = 0;
}

function sortPositions(state) {
  state.positions = [...state.cars].sort((a, b) => b.progress - a.progress);
}

function focusOn(state, car, zoom) {
  state.cam.x = car.x + car.vx * 0.3;
  state.cam.y = car.y + car.vy * 0.3;
  state.cam.zoom = zoom;
}

export function setupShot(state, n) {
  const [you, mara, juno, kito] = state.cars;
  state.frozen = true;

  if (n === 1) {
    // Cover: title screen over a live race through the lighthouse hairpin —
    // the loop's northern curve, the sea at the frame's edge, HUD on top.
    state.mode = 'title';
    state.raceTime = 18.2;
    placeCarAt(mara, TRACK.length * 0.27, -30, 470, 0);
    placeCarAt(you, TRACK.length * 0.27 - 150, 34, 520, 0);
    placeCarAt(juno, TRACK.length * 0.27 - 320, -38, 455, 0);
    placeCarAt(kito, TRACK.length * 0.27 - 480, 30, 440, 0);
    you.lapStart = 0;
    sortPositions(state);
    focusOn(state, you, 0.36);
    return;
  }

  if (n === 2) {
    // Mid-race: lap 2 of 3, P2, flat out on the ocean straight hunting Mara,
    // speed high, drift smoke curling off the rear.
    state.mode = 'race';
    state.raceTime = 38.5;
    placeCarAt(mara, TRACK.length * 0.56, -28, 505, 1);
    placeCarAt(you, TRACK.length * 0.56 - 130, 36, 545, 1);
    placeCarAt(juno, TRACK.length * 0.56 - 420, -40, 490, 1);
    placeCarAt(kito, TRACK.length * 0.56 - 700, 28, 480, 1);
    for (const c of state.cars) {
      c.lapTimes = [26.5];
      c.bestLap = 26.5;
      c.lapStart = 26.5;
    }
    you.lapStart = 26.5;
    sortPositions(state);
    focusOn(state, you, 0.5);
    state.particles.push(
      { x: you.x - 46, y: you.y + 12, life: 0.6, max: 0.7, size: 9, kind: 'smoke' },
      { x: you.x - 62, y: you.y - 8, life: 0.5, max: 0.7, size: 11, kind: 'smoke' },
      { x: you.x - 78, y: you.y + 4, life: 0.4, max: 0.7, size: 13, kind: 'smoke' },
    );
    return;
  }

  if (n === 3) {
    // Final lap: P1, diving for the checkered line at the gantry.
    state.mode = 'race';
    state.raceTime = 65.3;
    const line = START_S;
    placeCarAt(you, line - 120, -20, 560, 2);
    placeCarAt(mara, line - 420, 34, 520, 2);
    placeCarAt(juno, line - 760, -36, 505, 2);
    placeCarAt(kito, line - 1050, 30, 495, 2);
    for (const c of state.cars) {
      c.lapTimes = [26.5, 25.8];
      c.bestLap = 25.8;
      c.lapStart = 52.3;
    }
    sortPositions(state);
    focusOn(state, you, 0.52);
    state.banner = { text: 'FINAL LAP', sub: 'One more around the coast', until: state.raceTime + 2.2 };
    return;
  }

  // Results: P1, the coast is yours, lap times on the board.
  state.mode = 'results';
  state.raceTime = 79.4;
  you.lap = 3; you.finished = true; you.finishTime = 79.4;
  you.lapTimes = [26.5, 25.8, 27.1]; you.bestLap = 25.8; you.lapStart = 52.3;
  mara.lap = 3; mara.finished = true; mara.finishTime = 81.2;
  mara.lapTimes = [27.0, 26.9, 27.3]; mara.bestLap = 26.9;
  juno.lap = 3; juno.finished = true; juno.finishTime = 83.0;
  juno.lapTimes = [27.4, 27.6, 28.0]; juno.bestLap = 27.4;
  kito.lap = 2; kito.finished = false;
  kito.lapTimes = [27.0, 26.9]; kito.bestLap = 26.9;
  for (const c of state.cars) c.progress = c.lap * TRACK.length + lineRel(c.s);
  you.progress = 3 * TRACK.length + 10;
  mara.progress = 3 * TRACK.length;
  juno.progress = 3 * TRACK.length - 60;
  kito.progress = 2 * TRACK.length + TRACK.length * 0.8;
  sortPositions(state);
  focusOn(state, you, 0.5);
}
