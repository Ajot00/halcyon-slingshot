// The Halcyon system: star, nine named worlds, the asteroid belt, three
// comets, two stations and six hidden anomalies. Built once from the seed;
// planet angles drift slowly on their orbits as the mission clock runs.

import {
  STAR, PLANETS, COMETS, STATIONS, BELT_INNER, BELT_OUTER, BELT_COUNT,
  ANOMALY_COUNT,
} from './config.js';

const TWO_PI = Math.PI * 2;

function orbitPoint(orbit, angle) {
  return { x: Math.cos(angle) * orbit, y: Math.sin(angle) * orbit };
}

export function buildSystem(rng) {
  const star = { ...STAR, x: 0, y: 0 };

  // Planets keep their config orbits and start angles; each gets a slow
  // orbital angular speed (outer worlds move slower) and a spin seed for art.
  const planets = PLANETS.map((p) => {
    const pos = orbitPoint(p.orbit, p.angle);
    return {
      ...p, x: pos.x, y: pos.y,
      orbitSpeed: 0.55 / Math.sqrt(p.orbit / 400),
      scanned: false,
      artSeed: rng.int(1, 1e9),
    };
  });

  // Belt rocks: seeded angles and radii, slow drift, grey-brown sizes.
  const belt = [];
  for (let i = 0; i < BELT_COUNT; i++) {
    const orbit = rng.range(BELT_INNER, BELT_OUTER);
    const angle = rng.angle();
    const pos = orbitPoint(orbit, angle);
    belt.push({
      x: pos.x, y: pos.y, orbit, angle,
      orbitSpeed: 0.55 / Math.sqrt(orbit / 400),
      r: rng.range(4, 13), shade: rng.range(0.35, 0.75),
    });
  }

  // Comets ride circular orbits with a visible tail trailing behind.
  // Their angular speed is stored as orbitSpeed, like every other body.
  const comets = COMETS.map((c) => {
    const pos = orbitPoint(c.orbit, c.angle);
    return { ...c, x: pos.x, y: pos.y, orbitSpeed: c.speed * 0.05, sampled: false };
  });

  const stations = STATIONS.map((s) => {
    const pos = orbitPoint(s.orbit, s.angle);
    return {
      ...s, x: pos.x, y: pos.y,
      orbitSpeed: 0.55 / Math.sqrt(s.orbit / 400),
    };
  });

  // Six hidden anomalies: one derelict relay (mission 9), two rich caches,
  // three strange signals. Kept off the minimap until a scan reveals them.
  const anomalyKinds = [
    { kind: 'derelict', name: 'Derelict relay', blurb: 'a dead relay station, still warm' },
    { kind: 'cache', name: 'Ore cache', blurb: 'a rich ore cache in the dark' },
    { kind: 'cache', name: 'Ice cache', blurb: 'a frozen cache, easy data' },
    { kind: 'signal', name: 'Strange signal', blurb: 'a signal that repeats your own callsign' },
    { kind: 'signal', name: 'Old beacon', blurb: 'a beacon from the first survey, 40 years gone' },
    { kind: 'signal', name: 'Whisper field', blurb: 'static that almost forms words' },
  ];
  const anomalies = anomalyKinds.map((a) => {
    const orbit = rng.range(600, 3200);
    const angle = rng.angle();
    const pos = orbitPoint(orbit, angle);
    return { ...a, x: pos.x, y: pos.y, found: false };
  });

  // Background starfield: fixed stars in a wide box, drawn with parallax.
  const stars = [];
  for (let i = 0; i < 620; i++) {
    stars.push({
      x: rng.range(-4200, 4200), y: rng.range(-4200, 4200),
      r: rng.range(0.5, 1.8), tw: rng.range(0, TWO_PI),
      depth: rng.range(0.25, 1),
    });
  }

  return { star, planets, belt, comets, stations, anomalies, stars };
}

// Advance every orbiting body by dt seconds of mission time.
export function advanceSystem(sys, dt) {
  for (const p of sys.planets) {
    p.angle = (p.angle + p.orbitSpeed * dt * 0.02) % TWO_PI;
    const pos = orbitPoint(p.orbit, p.angle);
    p.x = pos.x; p.y = pos.y;
  }
  for (const rock of sys.belt) {
    rock.angle = (rock.angle + rock.orbitSpeed * dt * 0.02) % TWO_PI;
    const pos = orbitPoint(rock.orbit, rock.angle);
    rock.x = pos.x; rock.y = pos.y;
  }
  for (const c of sys.comets) {
    c.angle = (c.angle + c.orbitSpeed * dt) % TWO_PI;
    const pos = orbitPoint(c.orbit, c.angle);
    c.x = pos.x; c.y = pos.y;
  }
  for (const s of sys.stations) {
    s.angle = (s.angle + s.orbitSpeed * dt * 0.02) % TWO_PI;
    const pos = orbitPoint(s.orbit, s.angle);
    s.x = pos.x; s.y = pos.y;
  }
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
