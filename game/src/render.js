// Canvas rendering: coast, track, cars, skid marks, particles.
// One job: draw one frame of the race world.

import { COLORS, PHYSICS } from './config.js';
import { pointAt, tangentAt } from './track.js';

function drawCarShape(ctx, car, scale) {
  const L = PHYSICS.carLength * scale;
  const W = PHYSICS.carWidth * scale;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Long dusk shadow.
  ctx.fillStyle = 'rgba(20,10,40,0.35)';
  ctx.beginPath();
  ctx.ellipse(6, 8, L * 0.55, W * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: distinct silhouette per car.
  ctx.fillStyle = car.def.dark;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -W / 2, L, W, W * 0.32);
  ctx.fill();
  ctx.fillStyle = car.def.color;
  ctx.beginPath();
  ctx.roundRect(-L / 2 + 2, -W / 2 + 2, L - 4, W - 4, W * 0.28);
  ctx.fill();
  // Nose + cabin.
  ctx.fillStyle = 'rgba(20,24,40,0.85)';
  ctx.beginPath();
  ctx.roundRect(-L * 0.08, -W * 0.32, L * 0.34, W * 0.64, 3);
  ctx.fill();
  // Player: spoiler + centre stripe. Rivals: roof line / fin.
  if (car.def.player) {
    ctx.fillStyle = '#fff2c8';
    ctx.fillRect(-L * 0.42, -W * 0.08, L * 0.8, W * 0.16);
    ctx.fillStyle = car.def.dark;
    ctx.fillRect(-L / 2 - 3, -W / 2 - 1, 4, W + 2);
  } else if (car.def.number === 12) {
    ctx.fillStyle = '#e8fff9';
    ctx.fillRect(-L * 0.3, -W * 0.42, L * 0.5, 3);
  } else if (car.def.number === 23) {
    ctx.fillStyle = car.def.dark;
    ctx.beginPath();
    ctx.moveTo(-L * 0.1, 0);
    ctx.lineTo(L * 0.28, -W * 0.42);
    ctx.lineTo(L * 0.28, W * 0.42);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#f4ffe0';
    ctx.fillRect(L * 0.1, -W * 0.1, L * 0.28, W * 0.2);
  }
  // Headlight cones.
  ctx.fillStyle = 'rgba(255,220,120,0.28)';
  ctx.beginPath();
  ctx.moveTo(L / 2, -W * 0.3);
  ctx.lineTo(L * 1.9, -W * 0.75);
  ctx.lineTo(L * 1.9, W * 0.75);
  ctx.lineTo(L / 2, W * 0.3);
  ctx.closePath();
  ctx.fill();
  // Number plate.
  ctx.fillStyle = '#141414';
  ctx.font = `bold ${Math.max(9, 11 * scale)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.def.number), -L * 0.28, 0);
  ctx.restore();
}

export function drawWorld(ctx, race, camera) {
  const { track } = race;
  const { width, height } = race.view;
  ctx.save();
  // Sunset sky wash behind everything (visible at the world edges).
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(1, COLORS.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Sea, sand, grass.
  const sea = ctx.createLinearGradient(0, 0, 0, 2000);
  sea.addColorStop(0, COLORS.seaShallow);
  sea.addColorStop(1, COLORS.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(-200, -200, 3200, 2400);
  ctx.fillStyle = COLORS.sand;
  ctx.beginPath();
  ctx.ellipse(1400, 1000, 1500, 1080, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.grass;
  ctx.beginPath();
  ctx.ellipse(1400, 1000, 1380, 980, 0, 0, Math.PI * 2);
  ctx.fill();
  // Sun glow on the sea (west side).
  const glow = ctx.createRadialGradient(260, 900, 10, 260, 900, 420);
  glow.addColorStop(0, 'rgba(255,207,94,0.55)');
  glow.addColorStop(1, 'rgba(255,207,94,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-200, 400, 900, 1000);

  // Infield strip.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 26;
  ctx.beginPath();
  track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();

  // Asphalt: wide dark ribbon, then the road surface.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#22252e';
  ctx.lineWidth = track.halfWidth * 2 + 14;
  ctx.beginPath();
  track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = COLORS.asphalt;
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();

  // Red/white curbs outside the sharp corners.
  for (let i = 0; i < track.sampleCount; i += 6) {
    if (Math.abs(track.curvature[i]) < 0.038) continue;
    const p = track.points[i];
    const t = track.tangents[i];
    const side = track.curvature[i] > 0 ? 1 : -1;
    const nx = -t[1] * side;
    const ny = t[0] * side;
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? COLORS.curbRed : COLORS.curbWhite;
    ctx.beginPath();
    ctx.arc(p[0] + nx * (track.halfWidth + 4), p[1] + ny * (track.halfWidth + 4), 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Edge lines + dashed centre line.
  ctx.strokeStyle = COLORS.asphaltEdge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242,237,226,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  track.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish checker band.
  const s0 = pointAt(track, 0);
  const t0 = tangentAt(track, 0);
  ctx.save();
  ctx.translate(s0[0], s0[1]);
  ctx.rotate(Math.atan2(t0[1], t0[0]) + Math.PI / 2);
  for (let r = -2; r < 2; r++) {
    for (let c = -6; c < 6; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? COLORS.checkerA : COLORS.checkerB;
      ctx.fillRect(c * 12, r * 12, 12, 12);
    }
  }
  ctx.restore();

  // Nitro pads: cyan chevrons.
  for (const padS of track.nitroPads) {
    const p = pointAt(track, padS);
    const t = tangentAt(track, padS);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(Math.atan2(t[1], t[0]));
    ctx.fillStyle = COLORS.nitro;
    ctx.globalAlpha = 0.9;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 22 - 8, -34);
      ctx.lineTo(k * 22 + 10, 0);
      ctx.lineTo(k * 22 - 8, 34);
      ctx.lineTo(k * 22 + 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  // Decorations.
  for (const d of track.decorations) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    if (d.kind === 'palm') {
      ctx.strokeStyle = '#6b4a26';
      ctx.lineWidth = 5 * d.size;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26 * d.size); ctx.stroke();
      ctx.fillStyle = '#3f7d33';
      for (let k = 0; k < 5; k++) {
        ctx.save(); ctx.rotate((k / 5) * Math.PI * 2);
        ctx.beginPath(); ctx.ellipse(14 * d.size, 0, 16 * d.size, 5 * d.size, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (d.kind === 'rock') {
      ctx.fillStyle = '#8d8578';
      ctx.beginPath(); ctx.ellipse(0, 0, 12 * d.size, 8 * d.size, 0, 0, Math.PI * 2); ctx.fill();
    } else if (d.kind === 'tent') {
      ctx.fillStyle = '#e86a4a';
      ctx.beginPath(); ctx.moveTo(-16 * d.size, 8 * d.size); ctx.lineTo(0, -14 * d.size); ctx.lineTo(16 * d.size, 8 * d.size); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff2c8';
      ctx.fillRect(-16 * d.size, 8 * d.size, 32 * d.size, 4);
    } else {
      ctx.fillStyle = COLORS.grassDark;
      ctx.beginPath(); ctx.arc(0, 0, 10 * d.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Skid marks (fade over 6 s).
  for (const mark of race.skids) {
    ctx.strokeStyle = `rgba(15,15,20,${Math.max(0, mark.life / 6) * 0.55})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }

  // Particles: dust, smoke, sparks, nitro flame.
  for (const pt of race.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Cars, slowest first so the leader draws on top.
  const ordered = [...race.cars].sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCarShape(ctx, car, 1);

  // Speed lines at the screen edge when the player is flat out.
  const player = race.player;
  if (player.speed > 460) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + race.raceTime;
      const r1 = 420;
      ctx.beginPath();
      ctx.moveTo(camera.x + Math.cos(a) * r1, camera.y + Math.sin(a) * r1);
      ctx.lineTo(camera.x + Math.cos(a) * (r1 + 60), camera.y + Math.sin(a) * (r1 + 60));
      ctx.stroke();
    }
  }
  ctx.restore();

  // Vignette.
  const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, height * 0.85);
  vg.addColorStop(0, 'rgba(20,8,40,0)');
  vg.addColorStop(1, 'rgba(20,8,40,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);
}
