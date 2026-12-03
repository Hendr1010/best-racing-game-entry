// The Senja Circuit: a closed Catmull-Rom loop, arc-length table,
// checkpoints, nitro pads, curbs and seeded decorations.
// One job: everything about the shape of the track.

import { CONTROL_POINTS, TRACK, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

// Build the sampled loop once. Samples are evenly spaced by arc length.
export function buildTrack(seed = 1) {
  const n = CONTROL_POINTS.length;
  const raw = [];
  const perSeg = 40;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let k = 0; k < perSeg; k++) raw.push(catmullRom(p0, p1, p2, p3, k / perSeg));
  }
  // Cumulative length, then resample to exactly TRACK.samples even steps.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) cum.push(cum[i - 1] + dist(raw[i - 1], raw[i % raw.length]));
  const total = cum[raw.length];
  const ds = total / TRACK.samples;
  const points = [];
  const tangents = [];
  let j = 0;
  for (let i = 0; i < TRACK.samples; i++) {
    const target = i * ds;
    while (j < raw.length - 1 && cum[j + 1] < target) j++;
    const segLen = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / segLen;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    points.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  for (let i = 0; i < TRACK.samples; i++) {
    const a = points[(i - 1 + TRACK.samples) % TRACK.samples];
    const b = points[(i + 1) % TRACK.samples];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    tangents.push([(b[0] - a[0]) / len, (b[1] - a[1]) / len]);
  }
  // Curvature from tangent turning angle per step.
  const curvature = [];
  for (let i = 0; i < TRACK.samples; i++) {
    const a = tangents[(i - 1 + TRACK.samples) % TRACK.samples];
    const b = tangents[(i + 1) % TRACK.samples];
    const cross = a[0] * b[1] - a[1] * b[0];
    const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]));
    curvature.push((Math.atan2(cross, dot) / ds) || 0);
  }
  const track = {
    points, tangents, curvature, length: total, ds,
    sampleCount: TRACK.samples, halfWidth: TRACK.halfWidth,
    // Checkpoints sit half a segment past the start line, so crossing the
    // start/finish first can never reset them (see car lap logic).
    checkpoints: Array.from({ length: TRACK.checkpoints }, (_, k) => ((k + 0.5) * total) / TRACK.checkpoints),
    nitroPads: TRACK.nitroFractions.map((f) => f * total),
    hairpinS: 0,
    decorations: [],
  };
  // Hairpin arc position: nearest sample to control point 14, wrapped
  // to [0, L) — nearestS can return a negative unwrapped value here.
  track.hairpinS = wrapS(track, nearestS(track, CONTROL_POINTS[TRACK.hairpinControlIndex][0], CONTROL_POINTS[TRACK.hairpinControlIndex][1], 0));
  track.decorations = buildDecorations(track, seed);
  return track;
}

// Seeded decorations, all kept clear of the asphalt.
function buildDecorations(track, seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const out = [];
  const kinds = ['palm', 'palm', 'palm', 'rock', 'tent', 'rock', 'palm', 'bush'];
  let guard = 0;
  while (out.length < 90 && guard++ < 3000) {
    const x = range(rng, 60, WORLD.width - 60);
    const y = range(rng, 60, WORLD.height - 60);
    const d = distanceToTrack(track, x, y);
    if (d < TRACK.halfWidth + 70) continue;
    out.push({ x, y, kind: kinds[Math.floor(rng() * kinds.length)], size: range(rng, 0.7, 1.4), rot: rng() * Math.PI * 2 });
  }
  return out;
}

export function wrapS(track, s) {
  let v = s % track.length;
  if (v < 0) v += track.length;
  return v;
}

// Point / tangent / curvature at arc distance s (wrapped).
export function pointAt(track, s) {
  const i = Math.floor(wrapS(track, s) / track.ds) % track.sampleCount;
  return track.points[i];
}
export function tangentAt(track, s) {
  const i = Math.floor(wrapS(track, s) / track.ds) % track.sampleCount;
  return track.tangents[i];
}
export function curvatureAt(track, s) {
  const i = Math.floor(wrapS(track, s) / track.ds) % track.sampleCount;
  return track.curvature[i];
}

// Nearest sample index to (x, y), searching a window around the previous
// arc position. BUG FIX (see STATUS): prevS must be reduced modulo the
// sample count BEFORE it is compared with candidate indices, or s gets
// dragged back a whole lap after lap 1.
export function nearestIndex(track, x, y, prevS) {
  const prevIdx = Math.floor(wrapS(track, prevS) / track.ds) % track.sampleCount;
  let best = prevIdx;
  let bestD = Infinity;
  for (let o = -40; o <= 40; o++) {
    const i = (prevIdx + o + track.sampleCount) % track.sampleCount;
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

// Unwrapped arc position: keeps growing past the finish line.
export function nearestS(track, x, y, prevS) {
  const idx = nearestIndex(track, x, y, prevS);
  const prevMod = wrapS(track, prevS);
  let cand = idx * track.ds;
  // Unwrap the candidate next to the previous position.
  while (cand - prevMod > track.length / 2) cand -= track.length;
  while (cand - prevMod < -track.length / 2) cand += track.length;
  const laps = Math.floor(prevS / track.length);
  return laps * track.length + cand;
}

export function distanceToTrack(track, x, y) {
  const idx = nearestIndex(track, x, y, 0);
  // A wider search for decoration placement (prev guess 0 is arbitrary).
  let bestD = Infinity;
  for (let i = 0; i < track.sampleCount; i += 4) {
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) bestD = d;
  }
  void idx;
  return Math.sqrt(bestD);
}

export function offTrackDistance(track, x, y, prevS) {
  const idx = nearestIndex(track, x, y, prevS);
  const p = track.points[idx];
  return Math.hypot(p[0] - x, p[1] - y);
}

export function isOnTrack(track, x, y, prevS) {
  return offTrackDistance(track, x, y, prevS) <= track.halfWidth;
}
