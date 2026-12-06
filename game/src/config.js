// STAR DRIFT: Salvage Run — tuning, names and sector constants.
// One file, one job: every number the game balances on lives here so the
// other files read like rules, not magic numbers.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 4200;
export const WORLD_H = 4200;
export const SECTOR_TIME = 180; // seconds on the sector clock
export const CREDIT_TARGET = 1500;
export const SEED = 20261206; // fixed sector seed: every run plays the same charted sector

export const SHIP = {
  radius: 16,
  thrust: 300, // px/s^2, base engine
  maxSpeed: 340,
  drag: 0.55, // velocity damping per second
  turnRate: 7, // visual turn speed toward velocity
  fuelMax: 100,
  fuelThrustDrain: 2.1, // per second while thrusting
  fuelIdleDrain: 0.25, // per second otherwise
  hullMax: 100,
};

export const TRACTOR = {
  range: 150, // pull-in radius
  collectRadius: 36, // pickup radius
  pull: 520, // px/s^2 pull on salvage inside the beam
};

// Planets worth reaching: name, colour, radius, world position, discovery bonus.
export const PLANETS = [
  { name: 'VESK-3', color: '#3ec6b8', dark: '#0d4a44', radius: 150, x: 700, y: 800, ring: true, moons: 1 },
  { name: 'KARRA', color: '#e2603f', dark: '#5e1f10', radius: 120, x: 3300, y: 700, ring: false, moons: 2 },
  { name: 'NULM', color: '#9b7bff', dark: '#33225e', radius: 170, x: 3600, y: 3200, ring: true, moons: 1 },
  { name: 'OSTRA', color: '#7fc4ff', dark: '#16385c', radius: 105, x: 800, y: 3500, ring: false, moons: 0 },
  { name: 'PELL', color: '#ffb347', dark: '#6b3d05', radius: 135, x: 2100, y: 1900, ring: true, moons: 2 },
  { name: 'THREN', color: '#7ddb6a', dark: '#1d4a14', radius: 95, x: 2100, y: 3800, ring: false, moons: 1 },
];

// Derelict stations you can dock at (press E inside the dock ring).
export const STATIONS = [
  { name: 'KESTREL DOCK', x: 2100, y: 1050 },
  { name: 'VARGA DEPOT', x: 1150, y: 2350 },
  { name: 'HOLLOW GATE', x: 3150, y: 2350 },
];

// Glowing anomalies: fly close to scan them for a big payout.
export const ANOMALIES = [
  { name: 'ANOMALY K-7', x: 1500, y: 3000 },
  { name: 'ANOMALY R-2', x: 3000, y: 1500 },
  { name: 'ANOMALY V-9', x: 3800, y: 2100 },
];

export const ASTEROID_COUNT = 26;
export const SALVAGE_COUNT = 40;
export const DOCK_RADIUS = 150;
export const PLANET_DISCOVER_RADIUS = 95; // extra beyond the planet's own radius
export const ANOMALY_SCAN_RADIUS = 130;

// Salvage kinds: what drifts in the sector and what each is worth.
export const SALVAGE_KINDS = [
  { kind: 'plating', label: 'Hull Plating', credits: 30, fuel: 0, weight: 0.42, color: '#ffd75e' },
  { kind: 'coil', label: 'Drive Coil', credits: 45, fuel: 0, weight: 0.3, color: '#7ee0ff' },
  { kind: 'cell', label: 'Fuel Cell', credits: 20, fuel: 4, weight: 0.2, color: '#8dff9e' },
  { kind: 'relic', label: 'Precursor Relic', credits: 70, fuel: 0, weight: 0.08, color: '#ff9df5' },
];

// Dock shop: fuel, repairs and one-time ship upgrades.
export const SHOP = [
  { id: 'fuel', name: 'Refuel +50', desc: 'Top up the tanks from station reserves.', cost: 25, repeat: true },
  { id: 'repair', name: 'Repair Hull +50', desc: 'Patch plates and seal the hull.', cost: 30, repeat: true },
  { id: 'engine2', name: 'Ion Engine Mk II', desc: '+35% thrust. Outrun the flare, reach further.', cost: 150, repeat: false },
  { id: 'engine3', name: 'Ion Engine Mk III', desc: '+25% thrust on top of Mk II. Needs Mk II.', cost: 300, repeat: false, needs: 'engine2' },
  { id: 'shield', name: 'Shield Plating', desc: '+50 max hull, and repairs you to full.', cost: 120, repeat: false },
  { id: 'magnet', name: 'Cargo Magnet', desc: 'Tractor beam reaches 90px further.', cost: 100, repeat: false },
  { id: 'tank', name: 'Aux Fuel Tank', desc: '+50 max fuel.', cost: 100, repeat: false },
];

// Solar flares: first warning at this many seconds in, then every interval.
export const FLARE_FIRST_AT = 30;
export const FLARE_INTERVAL = 38;
export const FLARE_WARN = 3; // seconds of warning before the band arrives
export const FLARE_WIDTH = 300;
export const FLARE_SPEED = 300; // px/s sweep across the sector
export const FLARE_DPS = 9; // hull damage per second inside the band

export const ASTEROID_HIT_DAMAGE = 12;
export const DISCOVERY_BONUS = 100;
export const ANOMALY_BONUS = 150;
