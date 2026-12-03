// Game loop and screen flow. One job: wire input, audio, race,
// rendering and HUD together, plus the one-shot screenshot mode.

import { RACE, VIEW } from './config.js';
import { attachKeyboard, createInput, readDrivingInput } from './input.js';
import { beepCountdown, chimeLap, createAudio, fanfareFinish, initAudio, setMuted, updateEngine } from './audio.js';
import { drawWorld } from './render.js';
import { drawHud, drawPaused, drawResults, drawTitle } from './hud.js';
import { createRace, resetRace, startCountdown, stepRace } from './race.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

function handleEvent(audio, name) {
  if (name === 'beep') beepCountdown(audio, 1);
  if (name === 'go') beepCountdown(audio, 0);
  if (name === 'lap') chimeLap(audio);
  if (name === 'finish') fanfareFinish(audio);
}

if (shotName) {
  // Screenshot mode: stage deterministically, render once, stop.
  const { race } = stageShot(shotName, seed);
  race.view = VIEW;
  drawWorld(ctx, race, race.camera);
  drawHud(ctx, race);
  if (race.state === 'finished') drawResults(ctx, race);
  document.title = `SENJA CIRCUIT — shot ${shotName}`;
} else {
  const race = createRace(seed);
  race.view = VIEW;
  const input = createInput();
  const audio = createAudio();
  attachKeyboard(input, window);
  canvas.addEventListener('click', () => {
    initAudio(audio);
    if (race.state === 'title') startCountdown(race);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && race.state === 'title') {
      initAudio(audio);
      startCountdown(race);
    }
  });

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;
    if (input.pausePressed) {
      input.pausePressed = false;
      if (race.state === 'racing') race.state = 'paused';
      else if (race.state === 'paused') race.state = 'racing';
    }
    if (input.restartPressed) {
      input.restartPressed = false;
      resetRace(race);
      startCountdown(race);
    }
    if (input.mutePressed) {
      input.mutePressed = false;
      setMuted(audio, !audio.muted);
    }
    if (race.state === 'countdown' || race.state === 'racing') {
      acc += dt;
      while (acc >= RACE.fixedStep) {
        acc -= RACE.fixedStep;
        stepRace(race, readDrivingInput(input), RACE.fixedStep, (name) => handleEvent(audio, name));
      }
    }
    updateEngine(audio, race.player.speed, race.player.drifting, race.player.offTrack);
    drawWorld(ctx, race, race.camera);
    if (race.state === 'title') drawTitle(ctx, race);
    else {
      drawHud(ctx, race);
      if (race.state === 'finished') drawResults(ctx, race);
      else if (race.state === 'paused') drawPaused(ctx, race);
    }
  }
  requestAnimationFrame(frame);
}
