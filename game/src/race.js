// The race: countdown, laps, positions, collisions, camera, finish.
// One job: the state machine that turns car steps into a race.
// Pure simulation (no DOM, no audio): the test and the shots use it too.

import { CARS, PHYSICS, RACE, VIEW, WORLD } from './config.js';
import { autopilotInput, driveCar } from './ai.js';
import { advanceLap, createCar, progressOf, resetCar, stepCar } from './car.js';
import { buildTrack } from './track.js';
import { mulberry32 } from './random.js';

export function createRace(seed = 1) {
  const track = buildTrack(seed);
  // Grid: rivals ahead (slots 0-2), the player at the back (slot 3, P4).
  const slotOf = { SENJA: 3, OMBAK: 0, KALA: 1, RIMBA: 2 };
  const cars = CARS.map((def) => createCar(def, track, slotOf[def.name]));
  const byDef = new Map(cars.map((c) => [c.def.name, c]));
  const race = {
    seed, track, view: VIEW, world: WORLD,
    cars: [byDef.get('SENJA'), byDef.get('OMBAK'), byDef.get('KALA'), byDef.get('RIMBA')],
    player: byDef.get('SENJA'),
    state: 'title', // title | countdown | racing | finished | paused
    raceTime: 0, countdownLeft: RACE.countdown, countdownStep: 3,
    positions: new Map(), camera: { x: 1000, y: 1560, zoom: 0.62 },
    skids: [], particles: [], banner: null, bannerTime: 0,
    lapChimed: 0, rng: mulberry32(seed * 1013 + 7),
    finishedAt: null,
  };
  updatePositions(race);
  return race;
}

export function resetRace(race) {
  for (const car of race.cars) resetCar(car, race.track);
  race.state = 'title';
  race.raceTime = 0;
  race.countdownLeft = RACE.countdown;
  race.countdownStep = 3;
  race.skids = [];
  race.particles = [];
  race.banner = null;
  race.bannerTime = 0;
  race.lapChimed = 0;
  race.finishedAt = null;
  updatePositions(race);
}

export function startCountdown(race) {
  race.state = 'countdown';
  race.countdownLeft = RACE.countdown;
  race.countdownStep = 3;
  race.raceTime = 0;
}

export function updatePositions(race) {
  for (const car of race.cars) car.progress = progressOf(car, race.track);
  // Finished cars rank by finish time; the rest by progress. (Progress
  // alone disagrees with the results list once cars cross the line.)
  const ordered = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return (a.finishTime ?? 9999) - (b.finishTime ?? 9999);
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  race.positions = new Map(ordered.map((car, i) => [car, i + 1]));
}

function collide(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PHYSICS.collisionRadius * 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        // Swap a little of the closing speed so bumps feel real.
        const av = a.vx * nx + a.vy * ny;
        const bv = b.vx * nx + b.vy * ny;
        const swap = (av - bv) * 0.4;
        a.vx -= nx * swap; a.vy -= ny * swap;
        b.vx += nx * swap; b.vy += ny * swap;
      }
    }
  }
}

function spawnParticles(race, car, dt) {
  if (car.drifting && car.speed > 200) {
    race.particles.push({
      x: car.x - Math.cos(car.heading) * 16, y: car.y - Math.sin(car.heading) * 16,
      vx: (race.rng() - 0.5) * 40, vy: (race.rng() - 0.5) * 40,
      life: 0.7, maxLife: 0.7, size: 5 + race.rng() * 5, color: '#cfc8bd',
    });
  }
  if (car.offTrack && car.speed > 150) {
    race.particles.push({
      x: car.x, y: car.y, vx: (race.rng() - 0.5) * 60, vy: (race.rng() - 0.5) * 60,
      life: 0.5, maxLife: 0.5, size: 4 + race.rng() * 4, color: '#d8b878',
    });
  }
  if (car.nitroBoost > 0) {
    race.particles.push({
      x: car.x - Math.cos(car.heading) * 20, y: car.y - Math.sin(car.heading) * 20,
      vx: -Math.cos(car.heading) * 120, vy: -Math.sin(car.heading) * 120,
      life: 0.3, maxLife: 0.3, size: 4 + race.rng() * 3, color: '#22e6ff',
    });
  }
  void dt;
}

function updateCamera(race, dt) {
  const player = race.player;
  const targetZoom = player.speed > 460 ? 0.78 : 0.88;
  const k = 1 - Math.exp(-2.2 * dt);
  race.camera.zoom += (targetZoom - race.camera.zoom) * k;
  // Look a little ahead of the car.
  const tx = player.x + Math.cos(player.heading) * 90;
  const ty = player.y + Math.sin(player.heading) * 90;
  race.camera.x += (tx - race.camera.x) * (1 - Math.exp(-4 * dt));
  race.camera.y += (ty - race.camera.y) * (1 - Math.exp(-4 * dt));
}

// One fixed step of the whole race. input is the player's driving input.
// onEvent(name) reports countdown beeps, lap chimes and the finish.
export function stepRace(race, input, dt, onEvent) {
  if (race.state === 'countdown') {
    race.countdownLeft -= dt;
    const step = Math.ceil(race.countdownLeft);
    if (step !== race.countdownStep && step >= 0) {
      race.countdownStep = step;
      if (onEvent) onEvent('beep', step);
    }
    if (race.countdownLeft <= 0) {
      race.state = 'racing';
      if (onEvent) onEvent('go');
    }
    return;
  }
  if (race.state !== 'racing') return;
  race.raceTime += dt;
  const player = race.player;
  const prevLap = player.lap;

  for (const car of race.cars) {
    let drive;
    if (car.def.player) {
      drive = input;
    } else {
      // Rubber-banding keeps the field close all race long.
      const behind = car.progress < player.progress;
      const rubber = behind ? 1.06 : 0.95;
      drive = driveCar(car, race.track, car.def.skill, rubber, dt);
    }
    const prevX = car.x;
    const prevY = car.y;
    stepCar(car, race.track, drive, dt);
    if (car.drifting && car.speed > 200) {
      race.skids.push({ x1: prevX, y1: prevY, x2: car.x, y2: car.y, life: 6 });
    }
    spawnParticles(race, car, dt);
    const lapDone = advanceLap(car, race.track, race.raceTime);
    if (lapDone && car.def.player && car.lap <= RACE.laps) {
      race.banner = `LAP ${car.lap} — ${formatLap(car.lastLapTime)}`;
      race.bannerTime = 2.5;
      if (onEvent) onEvent('lap', car.lap);
    }
  }
  void prevLap;
  collide(race);
  updatePositions(race);

  // Particles + skid ageing.
  for (const pt of race.particles) { pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  race.particles = race.particles.filter((p) => p.life > 0);
  for (const m of race.skids) m.life -= dt;
  race.skids = race.skids.filter((m) => m.life > 0);
  if (race.bannerTime > 0) race.bannerTime -= dt;

  updateCamera(race, dt);

  // The race ends when the player finishes, or at the time limit.
  if (player.finished || race.raceTime >= RACE.timeLimit) {
    if (!player.finished) {
      player.finished = true;
      player.finishTime = race.raceTime;
    }
    race.state = 'finished';
    race.finishedAt = race.raceTime;
    race.banner = null;
    race.bannerTime = 0;
    updatePositions(race);
    if (onEvent) onEvent('finish');
  }
}

function formatLap(t) {
  if (t === null || t === undefined) return '';
  return `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
}

// Autopilot the whole race to the flag (used by tests + finish shot).
// Returns a small summary; the race object is left finished.
export function runAutopilotRace(race, maxSeconds = 260) {
  startCountdown(race);
  const dt = RACE.fixedStep;
  let steps = 0;
  const cap = Math.ceil(maxSeconds / dt);
  while (race.state !== 'finished' && steps++ < cap) {
    if (race.state === 'countdown') stepRace(race, autopilotInput(race.player, race.track), dt);
    else stepRace(race, autopilotInput(race.player, race.track), dt);
  }
  return {
    finished: race.state === 'finished',
    raceTime: race.raceTime,
    playerLap: race.player.lap,
    playerTime: race.player.finishTime,
    bestLap: race.player.bestLapTime,
    steps,
  };
}
