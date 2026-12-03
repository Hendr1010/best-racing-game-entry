// Staged screenshot states. One job: drive the race deterministically
// to the exact moment each screenshot wants, then park the camera.
// Shot mode renders once on load (?shot=race|start|drift|finish&seed=1).

import { RACE } from './config.js';
import { autopilotInput, scriptedDriftInput } from './ai.js';
import { createRace, startCountdown, stepRace } from './race.js';

const DT = RACE.fixedStep;

function stepUntil(race, inputFn, cond, capSeconds) {
  const cap = Math.ceil(capSeconds / DT);
  for (let i = 0; i < cap; i++) {
    if (cond(race)) return true;
    stepRace(race, inputFn(race), DT);
    if (race.state === 'finished') return cond(race);
  }
  return cond(race);
}

export function stageShot(name, seed = 1) {
  const race = createRace(seed);
  if (name === 'start') {
    startCountdown(race);
    // Park at 1.0 s of countdown: two red lights, "1" on the board.
    race.countdownLeft = 1.0;
    race.countdownStep = 1;
    race.camera.x = 1000;
    race.camera.y = 1560 - 280;
    race.camera.zoom = 0.55;
    return { race, ok: true, detail: 'countdown 1.0s, grid on the checker line' };
  }
  if (name === 'race') {
    startCountdown(race);
    const ok = stepUntil(
      race,
      (r) => autopilotInput(r.player, r.track),
      (r) => r.state === 'racing' && r.raceTime > 14 && r.player.speed > 470
        && r.player.lap >= 1 && nearestRivalGap(r) < 280,
      120,
    );
    race.camera.zoom = 0.88;
    return { race, ok, detail: `race ${race.raceTime.toFixed(1)}s speed ${Math.round(race.player.speed)} lap ${race.player.lap}` };
  }
  if (name === 'drift') {
    startCountdown(race);
    const hairpin = race.track.hairpinS;
    // Autopilot to 600 px before the hairpin.
    stepUntil(
      race,
      (r) => autopilotInput(r.player, r.track),
      (r) => r.state === 'racing' && arcAhead(r, hairpin) < 600,
      120,
    );
    // Scripted drift through the hairpin.
    const ok = stepUntil(
      race,
      (r) => scriptedDriftInput(r.player, r.track),
      (r) => r.player.drifting && Math.abs(arcGap(r, hairpin)) < 250,
      30,
    );
    return { race, ok, detail: `drift hairpin gap ${Math.round(arcGap(race, hairpin))} drifting=${race.player.drifting}` };
  }
  if (name === 'finish') {
    startCountdown(race);
    const ok = stepUntil(
      race,
      (r) => autopilotInput(r.player, r.track),
      (r) => r.state === 'finished',
      260,
    );
    race.camera.x = 1000;
    race.camera.y = 1560;
    race.camera.zoom = 0.62;
    return { race, ok, detail: `finish ${race.player.finishTime ? race.player.finishTime.toFixed(1) : '?'}s` };
  }
  return { race, ok: false, detail: `unknown shot ${name}` };
}

function nearestRivalGap(race) {
  let best = Infinity;
  for (const car of race.cars) {
    if (car.def.player) continue;
    best = Math.min(best, Math.hypot(car.x - race.player.x, car.y - race.player.y));
  }
  return best;
}

// Distance from the player to the hairpin, forward along the track.
function arcAhead(race, targetS) {
  const L = race.track.length;
  let d = targetS - race.player.sMod;
  if (d < 0) d += L;
  return d;
}

function arcGap(race, targetS) {
  const L = race.track.length;
  let d = race.player.sMod - targetS;
  if (d > L / 2) d -= L;
  if (d < -L / 2) d += L;
  return d;
}

export const SHOT_NAMES = ['race', 'start', 'drift', 'finish'];
