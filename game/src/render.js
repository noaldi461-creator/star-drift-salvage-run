// STAR DRIFT: Salvage Run — everything drawn on canvas.
// One file, one job: the parallax starfield, the sector, the ship, particles
// and the minimap. It reads game state and draws it; it never changes state.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, FLARE_WIDTH } from './config.js';
import { mulberry32 } from './random.js';

// Three parallax star layers, generated once from a fixed seed.
const starLayers = [0.25, 0.5, 0.85].map((par, layer) => {
  const rng = mulberry32(9000 + layer * 77);
  const stars = [];
  for (let i = 0; i < 160; i++) {
    stars.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: 0.6 + rng() * (layer === 2 ? 1.6 : 1.0),
      tw: rng() * Math.PI * 2,
      warm: rng() > 0.82,
    });
  }
  return { par, stars };
});

export class Particles {
  constructor() { this.list = []; }

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * speed;
      this.list.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.5 + Math.random() * 0.6, max: 1,
        color, size: 1.5 + Math.random() * 2.5,
      });
    }
  }

  trail(x, y, vx, vy) {
    this.list.push({
      x, y, vx: vx * 0.25 + (Math.random() - 0.5) * 20,
      vy: vy * 0.25 + (Math.random() - 0.5) * 20,
      life: 0.35, max: 0.35, color: '#7ee0ff', size: 2,
    });
  }

  sparkle(x, y, color) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 60;
      this.list.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.4 + Math.random() * 0.3, max: 0.7, color, size: 1.5,
      });
    }
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    if (this.list.length > 500) this.list.splice(0, this.list.length - 500);
  }

  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

function drawStarfield(ctx, cam, time) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Each layer drifts slower than the camera (parallax) and wraps across
  // the view, so the sky is never empty no matter where the ship flies.
  for (const layer of starLayers) {
    for (const s of layer.stars) {
      const spanX = VIEW_W + 16;
      const spanY = VIEW_H + 16;
      const screenX = (((s.x - cam.x * layer.par) % spanX) + spanX) % spanX - 8;
      const screenY = (((s.y - cam.y * layer.par) % spanY) + spanY) % spanY - 8;
      const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.warm ? '#ffe9b0' : '#cfe4ff';
      ctx.beginPath();
      ctx.arc(screenX, screenY, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, p, cam, time) {
  const sx = p.x - cam.x + VIEW_W / 2;
  const sy = p.y - cam.y + VIEW_H / 2;
  if (sx < -p.radius - 60 || sx > VIEW_W + p.radius + 60 || sy < -p.radius - 60 || sy > VIEW_H + p.radius + 60) return;
  const grad = ctx.createRadialGradient(sx - p.radius * 0.35, sy - p.radius * 0.35, p.radius * 0.1, sx, sy, p.radius);
  grad.addColorStop(0, p.color);
  grad.addColorStop(0.75, p.dark);
  grad.addColorStop(1, '#04060d');
  if (p.ring) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.45);
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.55, p.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands that slowly turn.
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 9;
  for (let i = 0; i < 3; i++) {
    const yy = sy - p.radius * 0.5 + i * p.radius * 0.5 + Math.sin(time * 0.2 + p.spin + i) * 6;
    ctx.beginPath();
    ctx.moveTo(sx - p.radius, yy);
    ctx.bezierCurveTo(sx - p.radius * 0.3, yy + 12, sx + p.radius * 0.3, yy - 12, sx + p.radius, yy);
    ctx.stroke();
  }
  ctx.restore();
  // Name tag + discovery state.
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = p.discovered ? '#8dff9e' : '#dfe9ff';
  ctx.fillText(p.discovered ? `✓ ${p.name}` : p.name, sx, sy + p.radius + 20);
  if (!p.discovered) {
    ctx.font = '11px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('UNCHARTED — fly close to chart', sx, sy + p.radius + 36);
  }
}

function drawStation(ctx, s, cam, time) {
  const sx = s.x - cam.x + VIEW_W / 2;
  const sy = s.y - cam.y + VIEW_H / 2;
  if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.sin(time * 0.3 + s.blink) * 0.05);
  ctx.fillStyle = '#22344f';
  ctx.strokeStyle = '#7ee0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(-46, -16, 92, 32);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#31486b';
  ctx.fillRect(-62, -8, 16, 16);
  ctx.fillRect(46, -8, 16, 16);
  ctx.strokeRect(-62, -8, 16, 16);
  ctx.strokeRect(46, -8, 16, 16);
  const blinkOn = Math.sin(time * 3 + s.blink) > 0;
  ctx.fillStyle = blinkOn ? '#ff5d5d' : '#7a2b2b';
  ctx.beginPath();
  ctx.arc(-46, -22, 4, 0, Math.PI * 2);
  ctx.arc(46, -22, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd75e';
  ctx.fillRect(-8, -4, 16, 8);
  ctx.restore();
  // Dock ring.
  ctx.strokeStyle = 'rgba(126, 224, 255, 0.5)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 150, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText(s.name, sx, sy + 172);
  ctx.font = '11px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('DOCK — press E inside the ring', sx, sy + 188);
}

function drawAnomaly(ctx, a, cam, time) {
  const sx = a.x - cam.x + VIEW_W / 2;
  const sy = a.y - cam.y + VIEW_H / 2;
  if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
  const pulse = 0.6 + 0.4 * Math.sin(time * 3 + a.phase);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(time * 0.6 + a.phase);
  ctx.globalAlpha = 0.35 * pulse;
  ctx.fillStyle = '#ff9df5';
  ctx.beginPath();
  ctx.arc(0, 0, 34 + pulse * 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = a.scanned ? '#5c4a58' : '#ff9df5';
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(14, 0); ctx.lineTo(0, 20); ctx.lineTo(-14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = a.scanned ? '#9fb4d8' : '#ff9df5';
  ctx.fillText(a.scanned ? `${a.name} — SCANNED` : a.name, sx, sy + 48);
}

function drawAsteroid(ctx, a, cam) {
  const sx = a.x - cam.x + VIEW_W / 2;
  const sy = a.y - cam.y + VIEW_H / 2;
  if (sx < -a.radius - 10 || sx > VIEW_W + a.radius + 10 || sy < -a.radius - 10 || sy > VIEW_H + a.radius + 10) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(a.rot);
  const shade = Math.floor(110 * a.shade);
  ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.95)}, ${Math.floor(shade * 1.1)})`;
  ctx.strokeStyle = '#4a5878';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const points = 9;
  for (let i = 0; i <= points; i++) {
    const ang = (i / points) * Math.PI * 2;
    const rr = a.radius * (0.78 + 0.22 * Math.sin(ang * 3 + a.rot));
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(-a.radius * 0.25, -a.radius * 0.2, a.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSalvage(ctx, s, cam, time) {
  const sx = s.x - cam.x + VIEW_W / 2;
  const sy = s.y - cam.y + VIEW_H / 2;
  if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) return;
  const bob = Math.sin(time * 2 + s.phase) * 3;
  const glow = 0.5 + 0.5 * Math.sin(time * 3 + s.phase);
  ctx.globalAlpha = 0.25 + 0.35 * glow;
  ctx.fillStyle = s.color;
  ctx.beginPath();
  ctx.arc(sx, sy + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(Math.sin(time + s.phase) * 0.4);
  ctx.fillStyle = s.color;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(-6, 0, 12, 3);
  ctx.restore();
}

function drawShip(ctx, ship, cam, time, thrusting) {
  const sx = ship.x - cam.x + VIEW_W / 2;
  const sy = ship.y - cam.y + VIEW_H / 2;
  ctx.save();
  ctx.translate(sx, sy);
  // Engine flame while thrusting.
  if (thrusting) {
    const flick = 14 + Math.random() * 12;
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(0, 10 + flick);
    ctx.lineTo(4, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(ship.angle + Math.PI / 2);
  // Blinking invulnerability shield.
  if (ship.invuln > 0 && Math.floor(time * 10) % 2 === 0) ctx.globalAlpha = 0.4;
  ctx.fillStyle = '#ffd75e';
  ctx.strokeStyle = '#ff9d5c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 13);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7ee0ff';
  ctx.beginPath();
  ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
  // Tractor beam.
  if (ship.beamTarget) {
    const tx = ship.beamTarget.x - cam.x + VIEW_W / 2;
    const ty = ship.beamTarget.y - cam.y + VIEW_H / 2;
    ctx.strokeStyle = 'rgba(126, 224, 255, 0.65)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawWorld(ctx, sector, ship, cam, time, particles, thrusting) {
  drawStarfield(ctx, cam, time);
  // Solar flare band.
  if (sector.flare.state === 'sweep' || sector.flare.state === 'warn') {
    const fx = sector.flare.state === 'sweep'
      ? sector.flare.x - cam.x + VIEW_W / 2
      : VIEW_W + 40;
    const grad = ctx.createLinearGradient(fx, 0, fx + FLARE_WIDTH, 0);
    grad.addColorStop(0, 'rgba(255, 120, 40, 0)');
    grad.addColorStop(0.5, sector.flare.state === 'sweep' ? 'rgba(255, 120, 40, 0.28)' : 'rgba(255, 120, 40, 0.10)');
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(fx, 0, FLARE_WIDTH, VIEW_H);
  }
  for (const p of sector.planets) drawPlanet(ctx, p, cam, time);
  for (const a of sector.anomalies) drawAnomaly(ctx, a, cam, time);
  for (const s of sector.stations) drawStation(ctx, s, cam, time);
  for (const a of sector.asteroids) drawAsteroid(ctx, a, cam);
  for (const s of sector.salvage) drawSalvage(ctx, s, cam, time);
  drawShip(ctx, ship, cam, time, thrusting);
  particles.draw(ctx);
  // Sector edge.
  ctx.strokeStyle = 'rgba(126, 180, 255, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2, WORLD_W, WORLD_H);
}

export function drawMinimap(mctx, sector, ship) {
  const W = 168;
  const H = 168;
  const sx = W / WORLD_W;
  const sy = H / WORLD_H;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = 'rgba(4, 8, 18, 0.9)';
  mctx.fillRect(0, 0, W, H);
  mctx.strokeStyle = 'rgba(126, 180, 255, 0.4)';
  mctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  for (const p of sector.planets) {
    mctx.fillStyle = p.discovered ? '#8dff9e' : p.color;
    mctx.beginPath();
    mctx.arc(p.x * sx, p.y * sy, 4, 0, Math.PI * 2);
    mctx.fill();
  }
  for (const s of sector.stations) {
    mctx.fillStyle = '#7ee0ff';
    mctx.fillRect(s.x * sx - 3, s.y * sy - 3, 6, 6);
  }
  for (const a of sector.anomalies) {
    mctx.fillStyle = a.scanned ? '#5c4a58' : '#ff9df5';
    mctx.fillRect(a.x * sx - 2, a.y * sy - 2, 4, 4);
  }
  for (const s of sector.salvage) {
    mctx.fillStyle = 'rgba(255, 215, 94, 0.7)';
    mctx.fillRect(s.x * sx - 1, s.y * sy - 1, 2, 2);
  }
  if (sector.flare.state === 'sweep') {
    mctx.fillStyle = 'rgba(255, 120, 40, 0.5)';
    mctx.fillRect(sector.flare.x * sx, 0, (FLARE_WIDTH * sx), H);
  }
  // Player arrow.
  mctx.save();
  mctx.translate(ship.x * sx, ship.y * sy);
  mctx.rotate(ship.angle + Math.PI / 2);
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.moveTo(0, -6);
  mctx.lineTo(4.5, 5);
  mctx.lineTo(-4.5, 5);
  mctx.closePath();
  mctx.fill();
  mctx.restore();
  // Viewport rectangle.
  mctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  mctx.strokeRect(
    (ship.camX - VIEW_W / 2) * sx, (ship.camY - VIEW_H / 2) * sy,
    VIEW_W * sx, VIEW_H * sy,
  );
}
