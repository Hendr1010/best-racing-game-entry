// Local simulation test (Node, no browser): track sanity, a full
// autopilot race, determinism, off-track penalty and shot staging.
// Run: node test-sim.mjs — must print ALL OK.

import { buildTrack, pointAt } from './game/src/track.js';
import { createRace, runAutopilotRace, startCountdown, stepRace } from './game/src/race.js';
import { autopilotInput, scriptedDriftInput } from './game/src/ai.js';
import { stageShot } from './game/src/shots.js';
import { RACE } from './game/src/config.js';

const failures = [];
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures.push(name);
}

const track = buildTrack(1);
check('track length 4000-9000', track.length > 4000 && track.length < 9000, `length=${track.length.toFixed(0)}`);
check('track samples 1200', track.sampleCount === 1200);
check('hairpin found', track.hairpinS > 0 && track.hairpinS < track.length, `hairpinS=${track.hairpinS.toFixed(0)}`);
const p0 = pointAt(track, 0);
check('start point sane', p0[0] > 900 && p0[0] < 1100 && p0[1] > 1450 && p0[1] < 1650, `(${p0[0].toFixed(0)},${p0[1].toFixed(0)})`);
check('8 checkpoints', track.checkpoints.length === 8);
check('3 nitro pads', track.nitroPads.length === 3);

// Grid: the player starts at the back (P4), rivals ahead.
const grid = createRace(1);
check('player starts P4 on the grid', grid.positions.get(grid.player) === 4, `P${grid.positions.get(grid.player)}/4`);

// Full autopilot race.
const race1 = createRace(1);
const sum1 = runAutopilotRace(race1);
check('autopilot race finishes 3 laps', sum1.finished && race1.player.lap === 3, `time=${sum1.raceTime.toFixed(1)}s best=${(sum1.bestLap ?? 0).toFixed(1)}s`);
check('autopilot race under 240s', sum1.raceTime < 240, `${sum1.raceTime.toFixed(1)}s`);
check('player best lap sane', sum1.bestLap !== null && sum1.bestLap > 8 && sum1.bestLap < 60, `${(sum1.bestLap ?? 0).toFixed(1)}s`);
// Results position agrees with finish-time order.
const byTime = [...race1.cars].sort((a, b) => (a.finishTime ?? 9999) - (b.finishTime ?? 9999));
check('finish position matches finish-time order', byTime.every((c, i) => race1.positions.get(c) === i + 1));

// Determinism: two identical races must agree exactly.
const race2 = createRace(1);
const sum2 = runAutopilotRace(race2);
const sig = (r) => [r.player.finishTime, r.player.bestLapTime, r.cars.map((c) => c.finishTime).join(',')].join('|');
check('determinism: 2 races identical', sig(race1) === sig(race2), sig(race1));

// Off-track is slower: pin the player 260 px off the centreline.
function offTrackRun() {
  const race = createRace(1);
  startCountdown(race);
  const dt = RACE.fixedStep;
  let steps = 0;
  let speedSum = 0;
  let n = 0;
  while (race.state !== 'finished' && steps++ < 60 * 120) {
    const input = autopilotInput(race.player, race.track);
    stepRace(race, input, dt);
    if (race.state === 'racing') {
      // Shove the player sideways off the asphalt every step.
      const t = race.player;
      const nx = -Math.sin(t.heading);
      const ny = Math.cos(t.heading);
      t.x += nx * 4.2;
      t.y += ny * 4.2;
      speedSum += t.speed;
      n++;
    }
  }
  return n ? speedSum / n : 0;
}
function onTrackRun() {
  const race = createRace(1);
  startCountdown(race);
  const dt = RACE.fixedStep;
  let steps = 0;
  let speedSum = 0;
  let n = 0;
  while (race.state !== 'finished' && steps++ < 60 * 120) {
    stepRace(race, autopilotInput(race.player, race.track), dt);
    if (race.state === 'racing') { speedSum += race.player.speed; n++; }
  }
  return n ? speedSum / n : 0;
}
const offAvg = offTrackRun();
const onAvg = onTrackRun();
check('off-track slower than on-track', offAvg < onAvg, `off=${offAvg.toFixed(0)} on=${onAvg.toFixed(0)}`);

// Shots.
for (const name of ['race', 'start', 'drift', 'finish']) {
  const { race, ok, detail } = stageShot(name, 1);
  check(`shot ${name} staged`, ok, detail);
  void race;
}
const driftShot = stageShot('drift', 1);
check('drift shot is drifting', driftShot.race.player.drifting === true, driftShot.detail);

console.log(failures.length === 0 ? 'ALL OK' : `FAILURES: ${failures.join(', ')}`);
process.exit(failures.length === 0 ? 0 : 1);
