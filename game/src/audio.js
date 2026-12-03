// Procedural WebAudio only — no audio files. One job: engine hum,
// skid noise, lap chimes, countdown beeps and the finish fanfare.
// Everything is guarded: with no AudioContext the game stays silent.

export function createAudio() {
  return {
    ctx: null, master: null, engineOsc1: null, engineOsc2: null,
    engineGain: null, engineFilter: null, skidSrc: null, skidGain: null,
    muted: false, started: false,
  };
}

export function initAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(ctx.destination);
    audio.engineOsc1 = ctx.createOscillator();
    audio.engineOsc1.type = 'sawtooth';
    audio.engineOsc2 = ctx.createOscillator();
    audio.engineOsc2.type = 'square';
    audio.engineFilter = ctx.createBiquadFilter();
    audio.engineFilter.type = 'lowpass';
    audio.engineFilter.frequency.value = 500;
    audio.engineGain = ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc1.connect(audio.engineFilter);
    audio.engineOsc2.connect(audio.engineFilter);
    audio.engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc1.start();
    audio.engineOsc2.start();
    // Skid: looped filtered noise.
    const len = ctx.sampleRate * 0.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    audio.skidSrc = ctx.createBufferSource();
    audio.skidSrc.buffer = buf;
    audio.skidSrc.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 900;
    audio.skidGain = ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSrc.connect(skidFilter);
    skidFilter.connect(audio.skidGain);
    audio.skidGain.connect(audio.master);
    audio.skidSrc.start();
    audio.started = true;
  } catch (err) {
    audio.ctx = null;
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master && audio.ctx) audio.master.gain.value = muted ? 0 : 0.5;
}

export function updateEngine(audio, speed, drifting, offTrack) {
  if (!audio.ctx || !audio.started) return;
  const t = audio.ctx.currentTime;
  const f = 55 + (speed / 560) * 165;
  audio.engineOsc1.frequency.setTargetAtTime(f, t, 0.05);
  audio.engineOsc2.frequency.setTargetAtTime(f * 1.5 + 3, t, 0.05);
  audio.engineFilter.frequency.setTargetAtTime(400 + (speed / 560) * 1600, t, 0.08);
  audio.engineGain.gain.setTargetAtTime(audio.muted ? 0 : 0.05 + (speed / 560) * 0.07, t, 0.1);
  if (audio.skidGain) {
    const skid = (drifting || offTrack) && speed > 150 ? 0.12 : 0;
    audio.skidGain.gain.setTargetAtTime(audio.muted ? 0 : skid, t, 0.08);
  }
}

function tone(audio, freq, dur, type, vol, when = 0) {
  if (!audio.ctx || !audio.started || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(audio.master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function beepCountdown(audio, step) {
  tone(audio, step === 0 ? 880 : 440, 0.16, 'square', 0.16);
}

export function chimeLap(audio) {
  tone(audio, 660, 0.18, 'sine', 0.22);
  tone(audio, 990, 0.3, 'sine', 0.2, 0.12);
}

export function fanfareFinish(audio) {
  [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, 0.35, 'triangle', 0.22, i * 0.13));
}

export function stopAudio(audio) {
  if (audio.ctx) audio.ctx.suspend().catch(() => {});
}
