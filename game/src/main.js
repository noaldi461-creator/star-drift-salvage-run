// STAR DRIFT: Salvage Run — the game loop and state machine.
// One file, one job: own the ship, the run clock and the screens, and wire
// input, sector, rendering, sound and UI together. Everything else is a
// helper; this file decides what happens when.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, SECTOR_TIME, CREDIT_TARGET, SHIP, TRACTOR, SHOP } from './config.js';
import { Sector } from './world.js';
import { drawWorld, drawMinimap, Particles } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { UI } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();
const ui = new UI();

function bestHaul() {
  try {
    return Number(localStorage.getItem('stardrift_best') || 0) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    localStorage.setItem('stardrift_best', String(value));
  } catch { /* best score is a nicety, never a crash */ }
}

function newShip() {
  return {
    x: WORLD_W / 2, y: WORLD_H / 2 + 260,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, fuelMax: SHIP.fuelMax,
    hull: SHIP.hullMax, hullMax: SHIP.hullMax,
    credits: 0, discoveredPlanets: 0, collected: 0,
    invuln: 0, shake: 0, inFlare: false,
    beamTarget: null, camX: WORLD_W / 2, camY: WORLD_H / 2 + 260,
    thrustLevel: SHIP.thrust,
    tractorRange: TRACTOR.range,
  };
}

let sector = new Sector();
let ship = newShip();
let particles = new Particles();
let phase = 'title'; // title | playing | docked | paused | over
let timeLeft = SECTOR_TIME;
let timeUsed = 0;
let dockStation = null;
let upgrades = new Set();
let endReason = '';
let endStats = null;
let lastTime = performance.now();
let flareWarnedAt = -1;
let lastFuelWarn = -10;

function log(text, kind) {
  ui.addLog(text, kind);
}

function handleSectorEvents(events) {
  for (const ev of events) {
    if (ev.kind === 'alarm') {
      sound.alarm();
      flareWarnedAt = timeUsed;
      continue;
    }
    if (ev.kind === 'hit') {
      sound.explosion();
      particles.burst(ev.asteroid.x, ev.asteroid.y, '#b8c4d8', 26, 220);
      continue;
    }
    log(ev.text, ev.kind);
    if (ev.kind === 'good') sound.discover();
  }
}

function startRun() {
  sector = new Sector();
  ship = newShip();
  particles = new Particles();
  upgrades = new Set();
  timeLeft = SECTOR_TIME;
  timeUsed = 0;
  dockStation = null;
  endReason = '';
  endStats = null;
  flareWarnedAt = -1;
  phase = 'playing';
  ui.hide();
  ui.clearLog();
  ui.updateHUD({ ...ship, timeLeft, phase });
  log('Sector charted: 6 planets, 3 stations, 3 anomalies.', 'info');
  log(`Target: ${CREDIT_TARGET} cr before the clock runs out.`, 'info');
  log('Salvage drifts nearby — hold SPACE to tractor it in.', 'info');
  ui.announce('Run started. Earn 1500 credits before the timer ends.');
  sound.ensure();
}

function endRun(reason) {
  phase = 'over';
  endReason = reason;
  endStats = {
    credits: ship.credits,
    collected: ship.collected,
    discovered: ship.discoveredPlanets,
    timeUsed: Math.floor(timeUsed),
  };
  const best = Math.max(bestHaul(), Math.floor(ship.credits));
  saveBest(best);
  sound.stopThrust();
  if (reason === 'win') sound.win(); else sound.lose();
  ui.showGameOver(endStats, best, reason);
  ui.announce(reason === 'win' ? 'Sector cleared!' : 'Run over.');
}

function buyUpgrade(id) {
  const item = SHOP.find((s) => s.id === id);
  if (!item || phase !== 'docked') return;
  if (upgrades.has(id) && !item.repeat) { sound.denied(); return; }
  if (item.needs && !upgrades.has(item.needs)) { sound.denied(); return; }
  if (ship.credits < item.cost) {
    sound.denied();
    log(`Not enough credits for ${item.name}.`, 'warn');
    return;
  }
  ship.credits -= item.cost;
  sound.buy();
  if (item.id === 'fuel') {
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + 50);
    log('Refuelled +50.', 'good');
  } else if (item.id === 'repair') {
    ship.hull = Math.min(ship.hullMax, ship.hull + 50);
    log('Hull patched +50.', 'good');
  } else {
    upgrades.add(id);
    if (id === 'engine2') ship.thrustLevel = SHIP.thrust * 1.35;
    if (id === 'engine3') ship.thrustLevel = SHIP.thrust * 1.35 * 1.25;
    if (id === 'shield') { ship.hullMax += 50; ship.hull = ship.hullMax; }
    if (id === 'magnet') ship.tractorRange = TRACTOR.range + 90;
    if (id === 'tank') { ship.fuelMax += 50; ship.fuel = Math.min(ship.fuelMax, ship.fuel + 50); }
    log(`${item.name} installed.`, 'good');
  }
  ui.updateHUD({ ...ship, timeLeft, phase });
  if (dockStation) ui.refreshShop(dockStation, { credits: ship.credits, fuel: ship.fuel, fuelMax: ship.fuelMax, hull: ship.hull, hullMax: ship.hullMax, upgrades });
}

function undock() {
  if (phase !== 'docked' || !dockStation) return;
  phase = 'playing';
  log(`Undocked from ${dockStation.name}.`, 'info');
  dockStation = null;
  ui.hide();
  sound.dock();
}

function dock(station) {
  phase = 'docked';
  dockStation = station;
  sound.dock();
  log(`Docked at ${station.name}.`, 'good');
  ui.showShop(station, {
    credits: ship.credits, fuel: ship.fuel, fuelMax: ship.fuelMax,
    hull: ship.hull, hullMax: ship.hullMax, upgrades,
  });
}

function togglePause() {
  if (phase === 'playing') {
    phase = 'paused';
    sound.stopThrust();
    ui.showPause();
  } else if (phase === 'paused') {
    phase = 'playing';
    ui.hide();
  }
}

function toggleMute() {
  sound.ensure();
  sound.setMuted(!sound.muted);
  ui.setMuted(sound.muted);
}

ui.onLaunch = () => startRun();
ui.onRestart = () => startRun();
ui.onResume = () => togglePause();
ui.onBuy = (id) => buyUpgrade(id);
ui.onLeaveDock = () => undock();
ui.onMute = () => toggleMute();
ui.onPause = () => togglePause();
ui.setMuted(sound.muted);
input.onFirstGesture = () => sound.ensure();

ui.showTitle(bestHaul());

// ---- per-frame update ----

function stepPlaying(dt) {
  timeLeft -= dt;
  timeUsed += dt;
  if (timeLeft <= 0) {
    timeLeft = 0;
    if (ship.credits >= CREDIT_TARGET) endRun('win');
    else endRun('time');
    return;
  }

  const kv = input.keyVector();
  const pointer = input.pointer();
  let tx = kv.x;
  let ty = kv.y;
  let thrusting = tx !== 0 || ty !== 0;
  // Hold mouse / touch: thrust toward the pointer.
  if (!thrusting && pointer.active) {
    const wx = pointer.x - VIEW_W / 2 + ship.camX;
    const wy = pointer.y - VIEW_H / 2 + ship.camY;
    const dx = wx - ship.x;
    const dy = wy - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      tx = dx / d;
      ty = dy / d;
      thrusting = true;
    }
  }

  if (thrusting && ship.fuel > 0) {
    ship.vx += tx * ship.thrustLevel * dt;
    ship.vy += ty * ship.thrustLevel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelThrustDrain * dt);
    sound.startThrust();
    if (Math.random() < 0.6) {
      particles.trail(ship.x - Math.sin(ship.angle) * 14, ship.y + Math.cos(ship.angle) * 14, ship.vx, ship.vy);
    }
  } else {
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelIdleDrain * dt);
    sound.stopThrust();
  }

  // Drag and speed cap.
  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(20, Math.min(WORLD_W - 20, ship.x));
  ship.y = Math.max(20, Math.min(WORLD_H - 20, ship.y));
  if (speed > 24) {
    const target = Math.atan2(ship.vy, ship.vx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += diff * Math.min(1, SHIP.turnRate * dt);
  }

  if (ship.invuln > 0) ship.invuln -= dt;
  if (ship.shake > 0) ship.shake = Math.max(0, ship.shake - dt * 30);

  // Tractor beam: hold SPACE (or mouse) to pull nearby salvage in.
  ship.beamTarget = null;
  if (input.tractorHeld) {
    let best = null;
    let bestD = Infinity;
    for (const s of sector.salvage) {
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < ship.tractorRange && d < bestD) { bestD = d; best = s; }
    }
    if (best) {
      ship.beamTarget = best;
      const dx = ship.x - best.x;
      const dy = ship.y - best.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      best.vx += (dx / d) * TRACTOR.pull * dt;
      best.vy += (dy / d) * TRACTOR.pull * dt;
    }
  }

  // Collect salvage on contact.
  for (let i = sector.salvage.length - 1; i >= 0; i--) {
    const s = sector.salvage[i];
    if (Math.hypot(s.x - ship.x, s.y - ship.y) < TRACTOR.collectRadius) {
      sector.salvage.splice(i, 1);
      ship.credits += s.credits;
      ship.collected++;
      if (s.fuel > 0) ship.fuel = Math.min(ship.fuelMax, ship.fuel + s.fuel);
      particles.sparkle(s.x, s.y, s.color);
      sound.pickup();
      log(`Salvaged ${s.label}  +${s.credits} cr${s.fuel > 0 ? `  +${s.fuel} fuel` : ''}`, 'good');
      if (ship.collected % 10 === 0) log(`${ship.collected} pieces hauled. Keep going.`, 'info');
    }
  }

  const events = [];
  sector.update(dt, ship, events);
  handleSectorEvents(events);
  particles.update(dt);

  // Flare damage feedback.
  if (ship.inFlare) {
    ship.shake = Math.max(ship.shake, 4);
    if (Math.random() < 0.1) log('Hull burning in the flare — get clear!', 'bad');
  }

  // Low fuel / hull warnings (at most once every 5 seconds).
  if (ship.fuel < 20 && timeUsed - lastFuelWarn > 5) {
    lastFuelWarn = timeUsed;
    log('Fuel low — find a station or a fuel cell.', 'warn');
  }

  // Dock prompt and docking.
  const station = sector.inDockRange(ship);
  if (station) {
    ui.showBanner(`PRESS E TO DOCK — ${station.name}`, 'dock');
  } else {
    ui.hideBanner();
  }

  // Flare warning banner.
  if (sector.flare.state === 'warn') ui.showBanner('⚠ SOLAR FLARE INCOMING ⚠', 'warn');
  else if (!station) ui.hideBanner();

  // End conditions.
  if (ship.hull <= 0) {
    ship.hull = 0;
    particles.burst(ship.x, ship.y, '#ff9d5c', 60, 300);
    endRun('dead');
    return;
  }
  if (ship.fuel <= 0) {
    ship.fuel = 0;
    endRun('dry');
    return;
  }
  if (ship.credits >= CREDIT_TARGET && timeLeft > 0) {
    endRun('win');
    return;
  }
  ui.updateHUD({ ...ship, timeLeft, phase });
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  const pressed = input.takePressed();

  if (phase === 'title') {
    if (pressed.has('Enter') || pressed.has('enter')) startRun();
  } else if (phase === 'playing') {
    if (pressed.has('p') || pressed.has('P')) togglePause();
    if (pressed.has('m') || pressed.has('M')) toggleMute();
    if (pressed.has('e') || pressed.has('E')) {
      const station = sector.inDockRange(ship);
      if (station) dock(station);
    }
    if (phase === 'playing') stepPlaying(dt);
  } else if (phase === 'docked') {
    if (pressed.has('e') || pressed.has('E') || pressed.has('Escape')) undock();
    if (pressed.has('m') || pressed.has('M')) toggleMute();
    for (let i = 0; i < SHOP.length; i++) {
      if (pressed.has(String(i + 1))) buyUpgrade(SHOP[i].id);
    }
  } else if (phase === 'paused') {
    if (pressed.has('p') || pressed.has('P') || pressed.has('Escape')) togglePause();
    if (pressed.has('m') || pressed.has('M')) toggleMute();
  } else if (phase === 'over') {
    if (pressed.has('r') || pressed.has('R') || pressed.has('Enter')) startRun();
  }

  // Camera follows the ship, clamped to the sector.
  const targetX = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, ship.x));
  const targetY = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, ship.y));
  ship.camX += (targetX - ship.camX) * Math.min(1, 6 * dt);
  ship.camY += (targetY - ship.camY) * Math.min(1, 6 * dt);
  const cam = { x: ship.camX, y: ship.camY };
  if (ship.shake > 0) {
    cam.x += (Math.random() - 0.5) * ship.shake;
    cam.y += (Math.random() - 0.5) * ship.shake;
  }

  const thrusting = phase === 'playing' && (input.keyVector().x !== 0 || input.keyVector().y !== 0 || input.pointer().active);
  drawWorld(ctx, sector, ship, cam, now / 1000, particles, thrusting);
  drawMinimap(mctx, sector, ship);
  requestAnimationFrame(frame);
}

// Fit the 1280x720 stage to the window while keeping its aspect.
function fitStage() {
  const stage = document.getElementById('stage');
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  stage.style.width = `${VIEW_W * scale}px`;
  stage.style.height = `${VIEW_H * scale}px`;
}
window.addEventListener('resize', fitStage);
fitStage();
requestAnimationFrame(frame);

// Small testing handle: the maker drives the game through it for screenshots.
// It only calls the game's own functions; it ships with the game and is inert.
window.STARDRIFT = {
  state: () => ({ phase, timeLeft, timeUsed, credits: ship.credits, fuel: ship.fuel, hull: ship.hull }),
  start: () => startRun(),
  teleport: (x, y) => { ship.x = x; ship.y = y; ship.vx = 0; ship.vy = 0; },
  setStats: (patch) => Object.assign(ship, patch),
  setTimeLeft: (s) => { timeLeft = s; },
  dockAt: (i) => dock(sector.stations[i]),
  end: (reason) => endRun(reason),
  nearestSalvage: () => {
    let best = null;
    let bd = Infinity;
    for (const s of sector.salvage) {
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < bd) { bd = d; best = s; }
    }
    return best ? { x: best.x, y: best.y, dist: Math.round(bd), kind: best.kind } : null;
  },
  teleportToSalvage: () => {
    let best = null;
    let bd = Infinity;
    for (const s of sector.salvage) {
      const d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) { ship.x = best.x - 30; ship.y = best.y; ship.vx = 0; ship.vy = 0; }
    return best ? best.kind : null;
  },
};
