// game.js — Sunset Cliff GP: game states, input, camera, race flow.
// Title -> countdown -> 3-lap race -> results. Seeded `?shot=` states
// (shots.js) freeze a real render of the game for screenshots.

import { TRACK, START_S, LAP_COUNT, pointAt } from './track.js';
import { makeCar, placeOnGrid, stepRace, resolveBumps } from './cars.js';
import { makeAudio } from './audio.js';
import { setupShot } from './shots.js';
import {
  VIEW_W, VIEW_H, drawWorld, drawHUD, drawTitle, drawCountdown,
  drawBanner, drawResults, fmtTime,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const audio = makeAudio();

const state = {
  mode: 'title', // title | countdown | race | results
  time: 0,
  raceTime: 0,
  countdown: 3,
  countdownT: 0,
  lastCount: 4,
  cars: [],
  positions: [],
  particles: [],
  cam: { x: 1800, y: 1500, zoom: 0.5 },
  banner: null,      // { text, sub, until }
  bannerShown: {},
  blink: false,
  blinkT: 0,
  paused: false,
  frozen: false,     // screenshot states: render only
  shot: 0,
  shake: 0,          // green-light camera shake, seconds remaining
  finishDelay: 0,
  resultsAt: 0,
};

function makeField() {
  const cars = [
    makeCar({ name: 'UDIN', color: '#e63946', accent: '#ffd166', number: 7, isPlayer: true, aiOffset: 0 }),
    makeCar({ name: 'MARA', color: '#2a9d8f', accent: '#e9f5ec', number: 12, aiOffset: -42, aiSkill: 0.97, accel: 1.06, topSpeed: 1.0, grip: 1.0, trait: 'late braker' }),
    makeCar({ name: 'JUNO', color: '#f4842c', accent: '#fff3e0', number: 23, aiOffset: 42, aiSkill: 0.95, accel: 0.97, topSpeed: 1.02, grip: 0.98, trait: 'top speed' }),
    makeCar({ name: 'KITO', color: '#7b5cd6', accent: '#e6defc', number: 5, aiOffset: 0, aiSkill: 0.93, accel: 1.0, topSpeed: 0.99, grip: 1.12, trait: 'grippy' }),
  ];
  // Grid order: player starts last so the race is a fight to the front.
  const order = [cars[1], cars[2], cars[3], cars[0]];
  placeOnGrid(order);
  return cars;
}

function resetRace() {
  state.cars = makeField();
  state.positions = [...state.cars].sort((a, b) => b.progress - a.progress);
  state.particles = [];
  state.raceTime = 0;
  state.banner = null;
  state.bannerShown = {};
  state.finishDelay = 0;
  state.cars.forEach((c) => { c.lapStart = 0; });
  const p = state.cars.find((c) => c.isPlayer);
  state.cam.x = p.x; state.cam.y = p.y; state.cam.zoom = 0.55;
}

function startCountdown() {
  resetRace();
  state.mode = 'countdown';
  state.countdown = 3;
  state.countdownT = 0;
  state.lastCount = 4;
}

function showBanner(text, sub, secs = 2.2) {
  state.banner = { text, sub, until: state.raceTime + secs };
}

// --- Input ------------------------------------------------------------------
const keys = {};
let playerInput = { throttle: 0, brake: 0, steer: 0, drift: false };

function readPlayerInput() {
  const up = keys.ArrowUp || keys.KeyW;
  const down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer: (left ? -1 : 0) + (right ? 1 : 0),
    drift: !!(keys.Space || keys.ShiftLeft),
  };
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  audio.unlock();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'Enter' || e.code === 'Space') {
    if (state.mode === 'title') startCountdown();
    else if (state.mode === 'results') startCountdown();
  }
  if (e.code === 'KeyR') {
    if (state.mode === 'race' || state.mode === 'results' || state.mode === 'countdown') startCountdown();
    else resetRace();
  }
  if (e.code === 'KeyM') audio.toggleMute();
  if (e.code === 'KeyP' && state.mode === 'race') state.paused = !state.paused;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousedown', () => {
  audio.unlock();
  if (state.mode === 'title' || state.mode === 'results') startCountdown();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// --- Particles ---------------------------------------------------------------
function spawnParticles(dt) {
  for (const car of state.cars) {
    if (car.drifting && Math.random() < dt * 22) {
      state.particles.push({
        x: car.x - Math.cos(car.angle) * 20 + (Math.random() - 0.5) * 14,
        y: car.y - Math.sin(car.angle) * 20 + (Math.random() - 0.5) * 14,
        life: 0.7, max: 0.7, size: 7 + Math.random() * 5, kind: 'smoke',
      });
    }
    if (car.offroad && car.speed > 150 && Math.random() < dt * 16) {
      state.particles.push({
        x: car.x + (Math.random() - 0.5) * 30,
        y: car.y + (Math.random() - 0.5) * 30,
        life: 0.5, max: 0.5, size: 5 + Math.random() * 4, kind: 'dust',
      });
    }
    if (car.sparks > 0.4 && Math.random() < dt * 30) {
      state.particles.push({
        x: car.x + (Math.random() - 0.5) * 40,
        y: car.y + (Math.random() - 0.5) * 40,
        life: 0.3, max: 0.3, size: 2.5, kind: 'spark',
      });
    }
  }
  for (const p of state.particles) p.life -= dt;
  state.particles = state.particles.filter((p) => p.life > 0);
}

// --- Camera ------------------------------------------------------------------
function updateCamera(dt) {
  const player = state.cars.find((c) => c.isPlayer);
  const look = 0.35;
  const tx = player.x + player.vx * look;
  const ty = player.y + player.vy * look;
  const k = Math.min(1, dt * 3.2);
  state.cam.x += (tx - state.cam.x) * k;
  state.cam.y += (ty - state.cam.y) * k;
  const targetZoom = 0.56 - Math.min(0.09, Math.abs(player.speed) / 640 * 0.09);
  state.cam.zoom += (targetZoom - state.cam.zoom) * Math.min(1, dt * 2);
}

// --- Race events ---------------------------------------------------------------
function checkEvents(prevLap) {
  const player = state.cars.find((c) => c.isPlayer);
  if (player.lap > prevLap) {
    if (player.lap === LAP_COUNT) {
      showBanner('FINISH!', `P${state.positions.indexOf(player) + 1}  ·  ${fmtTime(player.finishTime)}`, 3);
      audio.finish();
      state.finishDelay = 1.4;
    } else if (player.lap === LAP_COUNT - 1) {
      showBanner('FINAL LAP', 'One more around the coast', 2.2);
      audio.lap();
    } else {
      showBanner(`LAP ${player.lap + 1}`, `Best ${fmtTime(player.bestLap)}`, 1.8);
      audio.lap();
    }
  }
  if (player.finished && state.mode === 'race') {
    state.finishDelay -= 1 / 60;
    if (state.finishDelay <= 0) {
      state.mode = 'results';
      state.resultsAt = state.time;
    }
  }
}

// --- Main loop -----------------------------------------------------------------
let lastT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
  lastT = t;
  state.time = t / 1000;
  state.blinkT += dt;
  state.blink = state.blinkT % 1 < 0.6;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);

  if (!state.frozen) {
    if (state.mode === 'title') {
      // Attract mode: the AI field races on its own behind the title.
      stepRace(state.cars, { throttle: 0, brake: 0, steer: 0, drift: false }, dt, state.raceTime);
      resolveBumps(state.cars);
      state.raceTime += dt;
      const leader = state.cars[0];
      state.cam.x += (leader.x - state.cam.x) * Math.min(1, dt * 1.2);
      state.cam.y += (leader.y - state.cam.y) * Math.min(1, dt * 1.2);
      state.cam.zoom += (0.42 - state.cam.zoom) * Math.min(1, dt);
      spawnParticles(dt);
    } else if (state.mode === 'countdown') {
      state.countdownT += dt;
      const n = 3 - Math.floor(state.countdownT);
      state.countdown = Math.max(0, n);
      if (state.lastCount !== state.countdown) {
        state.lastCount = state.countdown;
        audio.countdown(state.countdown);
      }
      // Rev the engine as the lights count down; shake the frame on green.
      audio.engine(140 + (3 - state.countdown) * 150, true);
      updateCamera(dt);
      if (state.countdownT >= 3) {
        state.mode = 'race';
        state.raceTime = 0;
        state.shake = 0.45;
        state.cars.forEach((c) => { c.lapStart = 0; });
      }
    } else if (state.mode === 'race' && !state.paused) {
      const player = state.cars.find((c) => c.isPlayer);
      const prevLap = player.lap;
      playerInput = readPlayerInput();
      player.braking = playerInput.brake > 0;
      stepRace(state.cars, playerInput, dt, state.raceTime);
      resolveBumps(state.cars);
      state.raceTime += dt;
      state.positions = [...state.cars].sort((a, b) => b.progress - a.progress);
      spawnParticles(dt);
      updateCamera(dt);
      audio.engine(player.speed, true);
      audio.skid(player.drifting);
      checkEvents(prevLap);
    } else if (state.mode === 'results') {
      updateCamera(dt);
      audio.engine(0, false);
      audio.skid(false);
    }
  }

  // --- Draw -------------------------------------------------------------------
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, state, state.cam);
  if (state.mode === 'title') {
    drawHUD(ctx, state);
    drawTitle(ctx, state);
  } else if (state.mode === 'countdown') {
    drawHUD(ctx, state);
    drawCountdown(ctx, state);
  } else if (state.mode === 'race') {
    drawHUD(ctx, state);
    if (state.banner && state.raceTime < state.banner.until) {
      drawBanner(ctx, state.banner.text, state.banner.sub);
    }
    if (state.paused) drawBanner(ctx, 'PAUSED', 'Press P to keep racing');
  } else if (state.mode === 'results') {
    drawHUD(ctx, state);
    drawResults(ctx, state);
  }
}

// --- Boot ----------------------------------------------------------------------
resetRace();
const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
if (shot >= 1 && shot <= 4) {
  state.shot = shot;
  setupShot(state, shot);
}
// Read-only handle for automated play-testing (lap logic, race flow).
window.__race = state;
requestAnimationFrame(frame);
