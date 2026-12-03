// Car physics and lap bookkeeping. One job: move one car, count its laps.
// Pure simulation: no DOM, no Math.random, fixed-step only.

import { PHYSICS, RACE } from './config.js';
import { isOnTrack, nearestS, pointAt, tangentAt, wrapS } from './track.js';

export function createCar(def, track, gridSlot) {
  // Grid sits BEHIND the start line, so the first crossing is the race
  // start — not a lap. See advanceLap.
  const back = 46 + gridSlot * 34;
  const s0 = track.length - back;
  const p = pointAt(track, s0);
  const t = tangentAt(track, s0);
  const side = (gridSlot % 2 === 0 ? -1 : 1) * 26;
  const nx = -t[1];
  const ny = t[0];
  return {
    def, x: p[0] + nx * side, y: p[1] + ny * side,
    heading: Math.atan2(t[1], t[0]),
    vx: 0, vy: 0, speed: 0,
    s: s0, sMod: wrapS(track, s0),
    lap: 1, started: false, finished: false, finishTime: null,
    gates: new Set(), nextGate: 0, lapStartTime: 0,
    lastLapTime: null, bestLapTime: null,
    drifting: false, driftTime: 0, driftBoost: 0,
    nitro: 0.5, nitroBoost: 0, onNitroPad: -1,
    offTrack: false, slip: 0, gridSlot,
  };
}

export function resetCar(car, track) {
  const fresh = createCar(car.def, track, car.gridSlot);
  Object.assign(car, fresh);
}

// One fixed physics step. input: {throttle 0..1, brake 0..1, steer -1..1,
// drift bool, nitro bool}. Returns nothing; mutates the car.
export function stepCar(car, track, input, dt) {
  if (car.finished) {
    // Coast to a stop after the flag.
    car.vx *= Math.exp(-1.2 * dt);
    car.vy *= Math.exp(-1.2 * dt);
    car.x += car.vx * dt;
    car.y += car.vy * dt;
    car.speed = Math.hypot(car.vx, car.vy);
    return;
  }
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const px = -fy;
  const py = fx;
  let forwardSpeed = car.vx * fx + car.vy * fy;
  let lateralSpeed = car.vx * px + car.vy * py;

  car.offTrack = !isOnTrack(track, car.x, car.y, car.s);
  const accelScale = car.offTrack ? PHYSICS.offTrackAccel : 1;
  const top = PHYSICS.topSpeed * (car.offTrack ? PHYSICS.offTrackTop : 1)
    * (car.driftBoost > 0 || car.nitroBoost > 0 ? PHYSICS.nitroTopFactor : 1);

  // Throttle / brake / reverse.
  if (input.throttle > 0) {
    const a = PHYSICS.accel * accelScale * input.throttle;
    car.vx += fx * a * dt;
    car.vy += fy * a * dt;
  }
  if (input.brake > 0) {
    if (forwardSpeed > 20) {
      const dec = Math.min(forwardSpeed, PHYSICS.brake * dt * input.brake);
      car.vx -= fx * dec;
      car.vy -= fy * dec;
    } else {
      car.vx -= fx * PHYSICS.reverseAccel * accelScale * dt * input.brake;
      car.vy -= fy * PHYSICS.reverseAccel * accelScale * dt * input.brake;
    }
  }
  // Gentle drag + rolling resistance.
  const drag = 0.12 + (car.offTrack ? 0.55 : 0);
  car.vx *= Math.exp(-drag * dt);
  car.vy *= Math.exp(-drag * dt);

  forwardSpeed = car.vx * fx + car.vy * fy;
  lateralSpeed = car.vx * px + car.vy * py;

  // Steering: sharper at low speed, and much looser while drifting.
  const steerAuthority = Math.min(1, Math.abs(forwardSpeed) / 120);
  const wantDrift = input.drift && Math.abs(forwardSpeed) > PHYSICS.driftMinSpeed
    && Math.abs(input.steer) > PHYSICS.driftMinSteer;
  car.drifting = wantDrift && Math.abs(forwardSpeed) > 120;
  const turnRate = PHYSICS.steerRate * steerAuthority * (car.drifting ? 1.55 : 1)
    * Math.sign(forwardSpeed || 1);
  car.heading += input.steer * turnRate * dt;

  // Grip pulls velocity back toward the heading; drifting keeps the slide.
  const grip = car.drifting ? PHYSICS.driftGrip : PHYSICS.grip;
  lateralSpeed *= Math.exp(-grip * dt);
  car.slip = lateralSpeed;
  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  const npx = -nfy;
  const npy = nfx;
  const newForward = Math.max(-PHYSICS.reverseTop, Math.min(top, forwardSpeed));
  car.vx = nfx * newForward + npx * lateralSpeed;
  car.vy = nfy * newForward + npy * lateralSpeed;

  // Drift charge -> short boost.
  if (car.drifting) {
    car.driftTime += dt;
    if (car.driftTime >= PHYSICS.driftChargeTime && car.driftBoost <= 0) {
      car.driftBoost = PHYSICS.driftBoostTime;
      car.driftTime = 0;
    }
  } else {
    car.driftTime = 0;
  }
  if (car.driftBoost > 0) car.driftBoost -= dt;
  if (car.nitroBoost > 0) car.nitroBoost -= dt;

  // Nitro: spend from the meter for a 2-second burst.
  if (input.nitro && car.nitro >= PHYSICS.nitroUseCost && car.nitroBoost <= 0) {
    car.nitro -= PHYSICS.nitroUseCost;
    car.nitroBoost = PHYSICS.nitroBoostTime;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Arc position follows the car (unwrapped, grows past the line).
  car.s = nearestS(track, car.x, car.y, car.s);
  car.sMod = wrapS(track, car.s);

  // Nitro pads refill the meter once per pass.
  for (let i = 0; i < track.nitroPads.length; i++) {
    const pad = track.nitroPads[i];
    const d = Math.abs(car.sMod - pad);
    const near = Math.min(d, track.length - d);
    if (near < 55 && car.onNitroPad !== i) {
      car.nitro = Math.min(1, car.nitro + PHYSICS.nitroPadGain);
      car.onNitroPad = i;
    }
    if (near > 120 && car.onNitroPad === i) car.onNitroPad = -1;
  }
}

// Lap bookkeeping, called after stepCar with the race clock.
// BUG FIX (see STATUS): the grid is behind the line, so the first
// crossing only sets `started`; a lap counts only with >=6 of 8 gates,
// and gates sit half a segment past the line so the start crossing
// cannot reset them.
export function advanceLap(car, track, raceTime) {
  if (car.finished) return false;
  // Gate hits: gates are met in order as sMod passes them.
  for (let k = 0; k < track.checkpoints.length; k++) {
    const gate = track.checkpoints[k];
    const prevMod = wrapS(track, car.s - car.speed * (1 / 60));
    const crossed = prevMod < gate && car.sMod >= gate
      || (prevMod > car.sMod && (gate > prevMod || gate <= car.sMod));
    if (crossed) car.gates.add(k);
  }
  // Finish-line crossing: sMod wrapped from near L back to near 0.
  const prevMod = wrapS(track, car.s - Math.max(1, car.speed * (1 / 60)));
  const crossedLine = prevMod > track.length - 120 && car.sMod < 120
    || prevMod > car.sMod && car.sMod < 200 && prevMod > track.length - 200;
  if (!crossedLine) return false;
  if (!car.started) {
    car.started = true;
    car.lapStartTime = raceTime;
    car.gates.clear();
    car.nextGate = 0;
    return false;
  }
  if (car.gates.size < 6) return false;
  const lapTime = raceTime - car.lapStartTime;
  car.lastLapTime = lapTime;
  if (car.bestLapTime === null || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
  car.lap += 1;
  car.lapStartTime = raceTime;
  car.gates.clear();
  if (car.lap > RACE.laps) {
    car.finished = true;
    car.finishTime = raceTime;
    car.lap = RACE.laps;
  }
  return true;
}

// Race progress for positions: laps completed plus distance this lap.
// Before the start, progress is negative distance behind the line, so
// the front of the grid (closest to the line) ranks first.
export function progressOf(car, track) {
  if (!car.started) return car.sMod - track.length;
  const lapsDone = car.finished ? RACE.laps : Math.max(0, car.lap - 1);
  return lapsDone * track.length + car.sMod;
}
