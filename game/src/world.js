// STAR DRIFT: Salvage Run — the sector itself.
// One file, one job: build the charted sector (planets, stations, anomalies,
// asteroids, salvage, solar flares) and step it forward. It reports what
// happens as log events; it never touches the DOM or the game screens.

import {
  WORLD_W, WORLD_H, SEED, PLANETS, STATIONS, ANOMALIES, SALVAGE_KINDS,
  ASTEROID_COUNT, SALVAGE_COUNT, DOCK_RADIUS, PLANET_DISCOVER_RADIUS,
  ANOMALY_SCAN_RADIUS, FLARE_FIRST_AT, FLARE_INTERVAL, FLARE_WARN,
  FLARE_WIDTH, FLARE_SPEED, FLARE_DPS, ASTEROID_HIT_DAMAGE,
  DISCOVERY_BONUS, ANOMALY_BONUS,
} from './config.js';
import { mulberry32, range, pickWeighted } from './random.js';

export class Sector {
  constructor() {
    this.rng = mulberry32(SEED);
    this.planets = PLANETS.map((p) => ({ ...p, discovered: false, spin: this.rng() * Math.PI * 2 }));
    this.stations = STATIONS.map((s) => ({ ...s, blink: this.rng() * Math.PI * 2 }));
    this.anomalies = ANOMALIES.map((a) => ({ ...a, scanned: false, phase: this.rng() * Math.PI * 2 }));
    this.asteroids = [];
    for (let i = 0; i < ASTEROID_COUNT; i++) this.asteroids.push(this.spawnAsteroid(true));
    this.salvage = [];
    for (let i = 0; i < SALVAGE_COUNT; i++) this.salvage.push(this.spawnSalvage(true));
    this.flare = { state: 'idle', at: FLARE_FIRST_AT, x: -FLARE_WIDTH, warned: false };
    this.salvageTimer = 0;
    this.asteroidTimer = 0;
    this.time = 0;
  }

  farFromSites(x, y, minDist) {
    for (const p of this.planets) if (Math.hypot(p.x - x, p.y - y) < p.radius + minDist) return false;
    for (const s of this.stations) if (Math.hypot(s.x - x, s.y - y) < minDist) return false;
    return true;
  }

  spawnAsteroid(anywhere) {
    let x;
    let y;
    let tries = 0;
    do {
      x = range(this.rng, 120, WORLD_W - 120);
      y = range(this.rng, 120, WORLD_H - 120);
      tries++;
    } while (!anywhere && !this.farFromSites(x, y, 260) && tries < 12);
    const radius = range(this.rng, 14, 46);
    return {
      x, y, radius,
      vx: range(this.rng, -22, 22), vy: range(this.rng, -18, 18),
      rot: this.rng() * Math.PI * 2, vrot: range(this.rng, -0.5, 0.5),
      shade: range(this.rng, 0.75, 1.15),
    };
  }

  spawnSalvage(anywhere) {
    let x;
    let y;
    let tries = 0;
    do {
      x = range(this.rng, 100, WORLD_W - 100);
      y = range(this.rng, 100, WORLD_H - 100);
      tries++;
    } while (!anywhere && !this.farFromSites(x, y, 200) && tries < 12);
    const def = pickWeighted(this.rng, SALVAGE_KINDS);
    return {
      x, y, kind: def.kind, label: def.label, credits: def.credits,
      fuel: def.fuel, color: def.color,
      vx: range(this.rng, -8, 8), vy: range(this.rng, -8, 8),
      phase: this.rng() * Math.PI * 2,
    };
  }

  // Step the sector one frame. `ship` is the live ship object, `fx` collects
  // log events {kind, text} and `hits` collects collision outcomes.
  update(dt, ship, fx) {
    this.time += dt;
    for (const p of this.planets) p.spin += dt * 0.08;
    for (const s of this.stations) s.blink += dt * 2;
    for (const a of this.anomalies) a.phase += dt * 2.4;

    // Asteroids drift and bounce off the sector edge.
    for (const a of this.asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vrot * dt;
      if (a.x < a.radius) { a.x = a.radius; a.vx = Math.abs(a.vx); }
      if (a.x > WORLD_W - a.radius) { a.x = WORLD_W - a.radius; a.vx = -Math.abs(a.vx); }
      if (a.y < a.radius) { a.y = a.radius; a.vy = Math.abs(a.vy); }
      if (a.y > WORLD_H - a.radius) { a.y = WORLD_H - a.radius; a.vy = -Math.abs(a.vy); }
    }

    // Salvage drifts gently.
    for (const s of this.salvage) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.phase += dt * 2;
      if (s.x < 40 || s.x > WORLD_W - 40) s.vx *= -1;
      if (s.y < 40 || s.y > WORLD_H - 40) s.vy *= -1;
    }

    // Salvage trickles back in so the sector never runs dry.
    this.salvageTimer += dt;
    if (this.salvageTimer > 8) {
      this.salvageTimer = 0;
      if (this.salvage.length < SALVAGE_COUNT) this.salvage.push(this.spawnSalvage(false));
    }

    // Destroyed asteroids are replaced after a delay.
    this.asteroidTimer += dt;
    if (this.asteroidTimer > 6) {
      this.asteroidTimer = 0;
      if (this.asteroids.length < ASTEROID_COUNT) this.asteroids.push(this.spawnAsteroid(false));
    }

    // Planet discoveries: flying close charts the planet and pays a bonus.
    for (const p of this.planets) {
      if (!p.discovered && Math.hypot(ship.x - p.x, ship.y - p.y) < p.radius + PLANET_DISCOVER_RADIUS) {
        p.discovered = true;
        fx.push({ kind: 'good', text: `Charted planet ${p.name}  +${DISCOVERY_BONUS} cr` });
        ship.credits += DISCOVERY_BONUS;
        ship.discoveredPlanets++;
      }
    }

    // Anomaly scans: a bigger payout for reaching the strange signals.
    for (const a of this.anomalies) {
      if (!a.scanned && Math.hypot(ship.x - a.x, ship.y - a.y) < ANOMALY_SCAN_RADIUS) {
        a.scanned = true;
        fx.push({ kind: 'good', text: `Scanned ${a.name}  +${ANOMALY_BONUS} cr` });
        ship.credits += ANOMALY_BONUS;
        ship.discoveredPlanets++;
      }
    }

    // Asteroid impacts.
    if (ship.invuln <= 0) {
      for (let i = 0; i < this.asteroids.length; i++) {
        const a = this.asteroids[i];
        const d = Math.hypot(ship.x - a.x, ship.y - a.y);
        if (d < a.radius + 14) {
          ship.hull -= ASTEROID_HIT_DAMAGE;
          ship.invuln = 1.1;
          ship.shake = 14;
          fx.push({ kind: 'bad', text: `Hull hit! Asteroid impact  -${ASTEROID_HIT_DAMAGE} hull` });
          fx.push({ kind: 'hit', asteroid: a, index: i });
          this.asteroids.splice(i, 1);
          break;
        }
      }
    }

    this.updateFlare(dt, ship, fx);
  }

  updateFlare(dt, ship, fx) {
    const f = this.flare;
    if (f.state === 'idle') {
      if (this.time >= f.at - FLARE_WARN && !f.warned) {
        f.warned = true;
        f.state = 'warn';
        f.warnT = 0;
        fx.push({ kind: 'warn', text: 'SOLAR FLARE INCOMING — clear the band!' });
        fx.push({ kind: 'alarm' });
      }
    } else if (f.state === 'warn') {
      f.warnT += dt;
      if (f.warnT >= FLARE_WARN) {
        f.state = 'sweep';
        f.x = -FLARE_WIDTH;
      }
    } else if (f.state === 'sweep') {
      f.x += FLARE_SPEED * dt;
      if (ship.x > f.x && ship.x < f.x + FLARE_WIDTH) {
        ship.hull -= FLARE_DPS * dt;
        ship.inFlare = true;
      } else {
        ship.inFlare = false;
      }
      if (f.x > WORLD_W + FLARE_WIDTH) {
        f.state = 'idle';
        f.at = this.time + FLARE_INTERVAL;
        f.warned = false;
        ship.inFlare = false;
      }
    }
  }

  nearestStation(ship) {
    let best = null;
    let bestD = Infinity;
    for (const s of this.stations) {
      const d = Math.hypot(ship.x - s.x, ship.y - s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return { station: best, dist: bestD };
  }

  inDockRange(ship) {
    const { station, dist } = this.nearestStation(ship);
    return dist < DOCK_RADIUS ? station : null;
  }
}
