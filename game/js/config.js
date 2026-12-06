// HALCYON SLINGSHOT — tuning constants. Every number on screen comes from here
// or from the modules that read it, so the HUD, the log and the rules agree.

// Survey window: 600 seconds of mission clock, the lose pressure.
export const SURVEY_SECONDS = 600;

// Ship flight. Thrust drains fuel; slingshots are free.
export const FUEL_MAX = 100;
export const FUEL_DRAIN_PER_SEC = 0.45; // at full burn, Meridian with Ion Drive I
export const HULL_MAX = 100;
export const SHIP_DEFS = {
  meridian: { name: 'MERIDIAN', label: 'Meridian — balanced surveyor', accel: 150, maxSpeed: 340, turn: 3.4, tank: 100, unlockData: 0, color: '#8fd0ff' },
  needle:   { name: 'NEEDLE',   label: 'Needle — fast dart, small tank', accel: 215, maxSpeed: 430, turn: 4.4, tank: 70, unlockData: 25, color: '#ffd479' },
  barge:    { name: 'BARGE',    label: 'Barge — slow hauler, huge tank', accel: 105, maxSpeed: 260, turn: 2.6, tank: 160, unlockData: 50, color: '#c9a2ff' },
};

// The Halcyon system: one star, nine named worlds on circular orbits.
export const STAR = { name: 'Halcyon', radius: 150, coronaRadius: 300, gravity: 26000 };
export const PLANETS = [
  { id: 'cinder',   name: 'Cinder',   orbit: 430,  angle: 0.6,  radius: 34, data: 4,  color: '#ff6b35', kind: 'lava' },
  { id: 'thale',    name: 'Thale',    orbit: 640,  angle: 2.4,  radius: 40, data: 5,  color: '#2e9fd8', kind: 'ocean' },
  { id: 'marrow',   name: 'Marrow',   orbit: 880,  angle: 4.4,  radius: 36, data: 6,  color: '#b5542c', kind: 'rust' },
  { id: 'ivo',      name: 'Ivo',      orbit: 1120, angle: 1.2,  radius: 38, data: 7,  color: '#cfe8ff', kind: 'ice' },
  { id: 'sable',    name: 'Sable',    orbit: 1380, angle: 3.5,  radius: 44, data: 8,  color: '#e0b25e', kind: 'desert' },
  { id: 'kite',     name: 'Kite',     orbit: 2100, angle: 5.3,  radius: 92, data: 10, color: '#e8c98a', kind: 'gas', ringed: true },
  { id: 'brine',    name: 'Brine',    orbit: 2500, angle: 0.2,  radius: 52, data: 12, color: '#7fb8a0', kind: 'storm' },
  { id: 'hollow',   name: 'Hollow',   orbit: 2850, angle: 2.9,  radius: 42, data: 14, color: '#9aa0ad', kind: 'barren' },
  { id: 'farwatch', name: 'Farwatch', orbit: 3300, angle: 4.9,  radius: 46, data: 18, color: '#a8c8ff', kind: 'frozen' },
];
export const SLINGSHOT_CORRIDOR = 78; // extra radius around a planet that counts as its assist corridor
export const SLINGSHOT_BOOST = 1.32;  // velocity multiplier on entering a corridor
export const GRAVITY_PLANET = 5200;   // planet gravity constant (accel = G / d^2, capped)

// Asteroid belt between Sable and Kite.
export const BELT_INNER = 1560;
export const BELT_OUTER = 1760;
export const BELT_COUNT = 90;

// Comets: three, on circular orbits with tails.
export const COMETS = [
  { id: 'comet-ivo',   name: "Comet Ivo",   orbit: 1180, angle: 1.9, speed: 0.030, tail: 150 },
  { id: 'comet-kite',  name: "Comet Kite",  orbit: 2050, angle: 2.1, speed: 0.018, tail: 190 },
  { id: 'comet-outer', name: "Comet Vela",  orbit: 3150, angle: 5.9, speed: 0.010, tail: 230 },
];
export const COMET_SAMPLE_DATA = 6;

// Stations.
export const STATIONS = [
  { id: 'port',  name: 'Port Meridian', orbit: 520, angle: 3.9, radius: 26, home: true },
  { id: 'relay', name: 'Relay Kite',    orbit: 2160, angle: 2.6, radius: 22, home: false },
];
export const DOCK_RADIUS = 120;
export const DOCK_MAX_SPEED = 55;
export const SHIELD_RADIUS = 260; // flare shelter radius around a station

// Scanning.
export const SCAN_RADIUS = 380;
export const SCAN_RADIUS_II = 570;
export const SCAN_COOLDOWN = 3;

// Hazards.
export const FLARE_FIRST_WARNING = 45;  // seconds into the mission: first flare forecast
export const FLARE_WARNING_LEAD = 30;   // warning shows this long before the flare
export const FLARE_DURATION = 20;
export const FLARE_PERIOD = 120;
export const FLARE_DPS = 1.2;           // hull per second in open space during a flare
export const CORONA_REFUEL_PER_SEC = 6; // free fuel skimmed inside the corona
export const CORONA_DPS = 2.0;          // hull risk while skimming
export const BELT_HIT_DAMAGE = 6;
export const BELT_HIT_MIN_SPEED = 90;

// Economy: data banks at stations, 1 data = 2 credits. Upgrades cost credits.
export const DATA_TO_CREDITS = 2;
export const REFUEL_COST = 8;
export const UPGRADES = [
  { id: 'tank',    name: 'Tank II',    desc: '+50 fuel capacity',        cost: 30 },
  { id: 'ion',     name: 'Ion Drive II', desc: 'thrust 2x fuel-efficient', cost: 40 },
  { id: 'shield',  name: 'Shield II',  desc: 'flare-proof hull',        cost: 50 },
  { id: 'scanner', name: 'Scanner II', desc: '+50% scan radius',        cost: 35 },
];
export const TANK_II_BONUS = 50;

// Anomalies: six hidden finds, one of them the derelict relay (mission 9).
export const ANOMALY_COUNT = 6;
export const ANOMALY_DATA = 5;

// Camera and rendering.
export const VIEW_ZOOM = 0.5;
export const ZOOM_MIN = 0.22;
export const ZOOM_MAX = 1.2;

// Ship silhouette colours, shared by the renderer and the HUD.
export const SHIP_COLORS = { meridian: '#8fd0ff', needle: '#ffd479', barge: '#c9a2ff' };

// Starting state.
export const START_CREDITS = 20;
export const START_FUEL = 100;
export const WIN_DATA = 60; // banked data needed to complete the survey
