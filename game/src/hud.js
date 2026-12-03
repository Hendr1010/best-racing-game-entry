// HUD and screens: lap counter, speed readout, position, times,
// nitro meter, minimap, banners, title, countdown and results.
// One job: everything drawn in screen space, never in the world.

import { PHYSICS, RACE } from './config.js';

export function formatTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,12,34,0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,200,110,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHud(ctx, race) {
  const { width, height } = race.view;
  const player = race.player;
  const pos = race.positions.get(player) || 4;

  // Top strip: LAP + POS | SPEED | TIME / LAST / BEST.
  panel(ctx, 16, 12, 300, 64);
  ctx.fillStyle = '#ffcf5e';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`P${pos}/4`, 30, 58);
  ctx.fillStyle = '#9b6bff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(player.def.name, 150, 30);
  ctx.fillStyle = '#c9c2d8';
  ctx.fillText(`#${player.def.number}`, 150, 56);

  panel(ctx, width / 2 - 110, 12, 220, 64);
  const kmh = Math.round(player.speed * PHYSICS.kmhFactor);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh), width / 2, 36);
  ctx.fillStyle = '#ffcf5e';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('km/h', width / 2, 62);
  if (player.driftBoost > 0 || player.nitroBoost > 0) {
    ctx.fillStyle = '#22e6ff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('BOOST!', width / 2 + 78, 36);
  }

  panel(ctx, width - 316, 12, 300, 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c9c2d8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('TIME', width - 300, 28);
  ctx.fillText('LAST', width - 200, 28);
  ctx.fillText('BEST', width - 110, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(formatTime(race.raceTime), width - 300, 54);
  ctx.fillText(formatTime(player.lastLapTime), width - 200, 54);
  ctx.fillText(formatTime(player.bestLapTime), width - 110, 54);

  // Nitro meter, bottom-left + key hints.
  panel(ctx, 16, height - 66, 250, 50);
  ctx.fillStyle = '#c9c2d8';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NITRO [SPACE]', 28, height - 48);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(28, height - 38, 226, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#22e6ff';
  ctx.beginPath();
  ctx.roundRect(28, height - 38, 226 * Math.max(0, player.nitro), 12, 6);
  ctx.fill();
  ctx.fillStyle = '#c9c2d8';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD / arrows drive · SHIFT drift · P pause · R restart', 282, height - 34);

  // Minimap, bottom-right.
  const mw = 210;
  const mh = 150;
  const mx = width - mw - 16;
  const my = height - mh - 16;
  panel(ctx, mx - 8, my - 8, mw + 16, mh + 16);
  const sx = mw / 2800;
  const sy = mh / 2000;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  race.track.points.forEach((p, i) => {
    const X = mx + p[0] * sx;
    const Y = my + p[1] * sy;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, car.def.player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.def.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Lap banner.
  if (race.banner && race.bannerTime > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,12,34,0.78)';
    const bw = 460;
    ctx.beginPath();
    ctx.roundRect(width / 2 - bw / 2, 96, bw, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#ffcf5e';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(race.banner, width / 2, 125);
  }

  // Countdown lights: they light up one by one as the count falls
  // 3 -> 2 -> 1, then GO.
  if (race.state === 'countdown') {
    const elapsed = RACE.countdown - race.countdownLeft;
    const litCount = Math.min(3, Math.floor(elapsed));
    const num = race.countdownLeft <= 0 ? 'GO!' : String(3 - Math.floor(elapsed));
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const lit = i < litCount;
      ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(width / 2 - 70 + i * 70, 200, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(num, width / 2, 300);
  }
}

export function drawTitle(ctx, race) {
  const { width, height } = race.view;
  ctx.fillStyle = 'rgba(16,10,34,0.55)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf5e';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('SENJA CIRCUIT', width / 2, 220);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('Last Lap at Dusk', width / 2, 268);
  ctx.fillStyle = '#e8e0f0';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps · 4 cars · you start P4 — brake early, drift the hairpin,', width / 2, 330);
  ctx.fillText('spend nitro on the bridge straight and beat three rivals to the flag.', width / 2, 360);
  ctx.fillStyle = '#ffcf5e';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click to race', width / 2, 430);
  ctx.fillStyle = '#c9c2d8';
  ctx.font = '17px sans-serif';
  ctx.fillText('↑/W accelerate · ↓/S brake · ←→/AD steer · SHIFT drift · SPACE nitro · P pause · R restart', width / 2, 480);
}

export function drawResults(ctx, race) {
  const { width, height } = race.view;
  ctx.fillStyle = 'rgba(16,10,34,0.72)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf5e';
  ctx.font = 'bold 52px sans-serif';
  const player = race.player;
  const pos = race.positions.get(player) || 4;
  ctx.fillText(`RACE COMPLETE — P${pos}`, width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(`Total ${formatTime(player.finishTime)}   ·   Best lap ${formatTime(player.bestLapTime)}`, width / 2, 200);
  const ordered = [...race.cars].sort((a, b) => (a.finishTime ?? 9999) - (b.finishTime ?? 9999));
  ctx.font = '22px sans-serif';
  ordered.forEach((car, i) => {
    const line = car.finished
      ? `P${i + 1}  ${car.def.name} #${car.def.number}  —  ${formatTime(car.finishTime)}`
      : `P${i + 1}  ${car.def.name} #${car.def.number}  —  LAP ${Math.min(car.lap, RACE.laps)}/${RACE.laps}`;
    ctx.fillStyle = car.def.player ? '#ffcf5e' : '#e8e0f0';
    ctx.fillText(line, width / 2, 260 + i * 38);
  });
  ctx.fillStyle = '#c9c2d8';
  ctx.font = '20px sans-serif';
  ctx.fillText('Press R to race again', width / 2, 460);
}

export function drawPaused(ctx, race) {
  const { width, height } = race.view;
  ctx.fillStyle = 'rgba(16,10,34,0.6)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText('PAUSED', width / 2, height / 2);
  ctx.font = '20px sans-serif';
  ctx.fillText('Press P to continue', width / 2, height / 2 + 40);
}
