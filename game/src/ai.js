// Rival drivers and the autopilot. One job: decide throttle, brake,
// steering, drift and nitro for a car that is not player-controlled.

import { PHYSICS } from './config.js';
import { curvatureAt, pointAt, tangentAt } from './track.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Corner speed: fast on straights, slow where the track bends.
// (The old *2600 mapping crawled everywhere; *1100 with a 330 cap is
// the corrected scale — see STATUS.)
export function cornerSpeed(track, s, skill) {
  const c = Math.abs(curvatureAt(track, s));
  const base = PHYSICS.topSpeed - Math.min(330, c * 1100);
  return base * (0.86 + 0.14 * skill);
}

// Drive one car toward a lookahead point on the racing line.
export function driveCar(car, track, skill, rubber, dt) {
  void dt;
  const look = 90 + car.speed * 0.32;
  const ahead = pointAt(track, car.sMod + look);
  const wantAngle = Math.atan2(ahead[1] - car.y, ahead[0] - car.x);
  const steerErr = angleDiff(wantAngle, car.heading);
  let steer = Math.max(-1, Math.min(1, steerErr * 2.4));
  const target = cornerSpeed(track, car.sMod + look * 0.6, skill) * rubber;
  const throttle = car.speed < target ? 1 : 0;
  const brake = car.speed > target + 45 ? 1 : 0;
  // Drift the fast sweepers: steer hard while fast, hold the slide.
  const drift = Math.abs(steer) > 0.62 && car.speed > 300 && car.speed < target + 120;
  // Spend nitro on the long straights, never mid-corner.
  const straight = Math.abs(curvatureAt(track, car.sMod + 160)) < 0.012;
  const nitro = straight && car.speed > 380 && car.nitro > 0.35;
  return { throttle, brake, steer, drift, nitro };
}

// The autopilot: the same driver at near-top skill, used by the
// screenshot staging and by the local determinism test.
export function autopilotInput(car, track, rubber = 1) {
  return driveCar(car, track, 0.95, rubber, 1 / 60);
}

// A scripted drift driver: aims at a near lookahead point with a hard
// gain so the car slides through the hairpin. Used only by the drift shot.
export function scriptedDriftInput(car, track) {
  const ahead = pointAt(track, car.sMod + 70);
  const wantAngle = Math.atan2(ahead[1] - car.y, ahead[0] - car.x);
  const steerErr = angleDiff(wantAngle, car.heading);
  const steer = Math.max(-1, Math.min(1, steerErr * 5));
  return { throttle: 1, brake: 0, steer, drift: true, nitro: false };
}
