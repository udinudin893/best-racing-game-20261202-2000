// track.js — Sunset Cliff Circuit: a closed coastal loop.
// The track is a Catmull-Rom spline through control points; everything else
// (gates, curvature, decorations) is derived from the sampled centerline.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Control points of the circuit (world units, y grows downward). The west
// straight (points 12 -> 0 -> 1) holds the start/finish line; the east
// straight runs beside the ocean; the north hairpin curls around the lighthouse.
const CONTROL = [
  [700, 2300], [600, 1500], [760, 820], [1300, 460], [1900, 380],
  [2400, 560], [2720, 1020], [2900, 1600], [2760, 2200], [2300, 2520],
  [1700, 2660], [1180, 2520], [950, 2620],
];

export const TRACK_HALF_WIDTH = 95;
export const LAP_COUNT = 3;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleCenterline() {
  const raw = [];
  const n = CONTROL.length;
  const STEPS = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < STEPS; s++) raw.push(catmullRom(p0, p1, p2, p3, s / STEPS));
  }
  // Cumulative arc length + heading at every sample (second pass: the raw
  // points stay plain [x, y] pairs until every segment is measured).
  const pts = [];
  let total = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const d = Math.hypot(dx, dy);
    pts.push({ x: a[0], y: a[1], s: total, heading: Math.atan2(dy, dx), seg: d });
    total += d;
  }
  return { points: pts, length: total };
}

export const TRACK = sampleCenterline();

// Point on the centerline at arc distance s (wraps around the loop).
export function pointAt(s) {
  const pts = TRACK.points;
  s = ((s % TRACK.length) + TRACK.length) % TRACK.length;
  let lo = 0, hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid].s <= s) lo = mid; else hi = mid - 1;
  }
  const a = pts[lo], b = pts[(lo + 1) % pts.length];
  const t = a.seg > 0 ? (s - a.s) / a.seg : 0;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    heading: a.heading,
  };
}

// Nearest centerline sample to (x, y): returns arc distance, lateral offset
// (positive = left of travel direction) and the sample index.
export function nearestOnTrack(x, y) {
  const pts = TRACK.points;
  let best = -1, bestD = Infinity;
  // Coarse pass every 4th sample, then refine around the winner.
  for (let i = 0; i < pts.length; i += 4) {
    const dx = pts[i].x - x, dy = pts[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  for (let k = -4; k <= 4; k++) {
    const i = (best + k + pts.length) % pts.length;
    const dx = pts[i].x - x, dy = pts[i].y - y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = pts[best];
  const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  return { s: p.s, lateral, index: best, dist: Math.sqrt(bestD) };
}

// Curvature ahead of arc distance s: mean turn rate over the next stretch.
// AI target speed falls as curvature rises, so corners reward braking early.
export function curvatureAhead(s, look = 260) {
  const a = pointAt(s), b = pointAt(s + look);
  let dh = b.heading - a.heading;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;
  return Math.abs(dh) / look;
}

// Start/finish sits on the west straight, a little north of control point 0.
export const START_S = (() => {
  const near = nearestOnTrack(690, 2050);
  return near.s;
})();

// ---- Decorations (deterministic: same seed every run) -----------------------
function scatterDecor() {
  const rng = mulberry32(20261202);
  const palms = [], bushes = [], rocks = [], flowers = [];
  for (let i = 0; i < 260; i++) {
    const x = 150 + rng() * 3300, y = 120 + rng() * 2750;
    const near = nearestOnTrack(x, y);
    if (Math.abs(near.lateral) < TRACK_HALF_WIDTH + 70) continue; // keep off the road
    if (x > 3050) continue; // the ocean owns the far east
    const r = rng();
    if (r < 0.30) palms.push({ x, y, lean: (rng() - 0.5) * 0.5, size: 0.8 + rng() * 0.5 });
    else if (r < 0.55) bushes.push({ x, y, size: 0.7 + rng() * 0.7 });
    else if (r < 0.7) rocks.push({ x, y, size: 0.6 + rng() * 0.8 });
    else flowers.push({ x, y, hue: rng() });
  }
  return { palms, bushes, rocks, flowers };
}

export const DECOR = scatterDecor();

// Fixed landmarks: lighthouse at the north hairpin, grandstand at the start,
// tyre stacks guarding the tight corners.
export const LANDMARKS = {
  lighthouse: { x: 1900, y: 250 },
  grandstand: { x: 430, y: 2050 },
  tyreStacks: [850, 1750, 2650, 3050, 3450, 3950].map((s) => {
    const p = pointAt(s);
    const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
    const side = s % 1700 < 850 ? 1 : -1;
    return { x: p.x + nx * (TRACK_HALF_WIDTH + 42) * side, y: p.y + ny * (TRACK_HALF_WIDTH + 42) * side };
  }),
};

// Track bounds for the camera and the minimap.
export const BOUNDS = { minX: 180, minY: 120, maxX: 3400, maxY: 2920 };
