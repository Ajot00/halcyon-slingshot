// The survey ship: thrust, rotation, drift, gravity from the star and the
// planets, and the free gravity slingshot — a close pass through a planet's
// assist corridor bends the course and boosts speed at zero fuel cost.

import {
  SHIP_DEFS, FUEL_DRAIN_PER_SEC, STAR, GRAVITY_PLANET, SLINGSHOT_CORRIDOR,
  SLINGSHOT_BOOST, TANK_II_BONUS,
} from './config.js';
import { distance } from './system.js';

export function makeShip(spawn) {
  return {
    x: spawn.x, y: spawn.y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up, away from the star
    shipId: 'meridian',
    fuel: SHIP_DEFS.meridian.tank,
    hull: 100,
    thrusting: false,
    trail: [], // recent positions, for the drift trail
    // Corridors the ship is currently inside, so a slingshot fires once per pass.
    insideCorridor: new Set(),
    slingshotFlash: 0,
    lastSlingshot: null,
    planetHitCooldown: 0, // seconds: one hull hit per second at most
  };
}

export function shipDef(ship) {
  return SHIP_DEFS[ship.shipId];
}

export function fuelMax(ship, upgrades) {
  return shipDef(ship).tank + (upgrades.tank ? TANK_II_BONUS : 0);
}

// One physics tick. Returns events the game loop turns into log lines.
export function stepShip(ship, input, sys, upgrades, dt, events) {
  const def = shipDef(ship);
  const efficiency = upgrades.ion ? 0.5 : 1;

  // Rotation.
  if (input.turnLeft()) ship.angle -= def.turn * dt;
  if (input.turnRight()) ship.angle += def.turn * dt;

  // Thrust: burns fuel, accelerates along the nose.
  ship.thrusting = false;
  if (input.thrust() && ship.fuel > 0) {
    ship.thrusting = true;
    const burn = FUEL_DRAIN_PER_SEC * efficiency * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.vx += Math.cos(ship.angle) * def.accel * dt;
    ship.vy += Math.sin(ship.angle) * def.accel * dt;
  }
  // Brake: gentle retro thrust, free but slow.
  if (input.brake()) {
    ship.vx *= Math.max(0, 1 - 0.9 * dt);
    ship.vy *= Math.max(0, 1 - 0.9 * dt);
  }

  // Gravity from the star.
  const dStar = distance(ship.x, ship.y, sys.star.x, sys.star.y);
  if (dStar > sys.star.radius) {
    const pull = Math.min(STAR.gravity / (dStar * dStar), 220);
    ship.vx += ((sys.star.x - ship.x) / dStar) * pull * dt;
    ship.vy += ((sys.star.y - ship.y) / dStar) * pull * dt;
  }

  // Gravity from each planet, capped so a pass stays flyable.
  for (const p of sys.planets) {
    const d = distance(ship.x, ship.y, p.x, p.y);
    if (d > p.radius && d < 900) {
      const pull = Math.min(GRAVITY_PLANET / (d * d), 90);
      ship.vx += ((p.x - ship.x) / d) * pull * dt;
      ship.vy += ((p.y - ship.y) / d) * pull * dt;
    }
  }

  // Speed cap: drag above the ship's rated max, with a hard ceiling at
  // 1.35x so a slingshot surge survives briefly but always decays.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > def.maxSpeed) {
    const drag = 1 - 0.8 * dt;
    ship.vx *= drag;
    ship.vy *= drag;
    const capped = Math.hypot(ship.vx, ship.vy);
    if (capped > def.maxSpeed * 1.35) {
      const k = (def.maxSpeed * 1.35) / capped;
      ship.vx *= k;
      ship.vy *= k;
    }
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Slingshot: entering a planet's assist corridor boosts velocity for free.
  const nowSpeed = Math.hypot(ship.vx, ship.vy);
  for (const p of sys.planets) {
    const corridor = p.radius + SLINGSHOT_CORRIDOR;
    const d = distance(ship.x, ship.y, p.x, p.y);
    const inside = d < corridor && d > p.radius + 4;
    if (inside && !ship.insideCorridor.has(p.id)) {
      ship.insideCorridor.add(p.id);
      if (nowSpeed > 60) {
        ship.vx *= SLINGSHOT_BOOST;
        ship.vy *= SLINGSHOT_BOOST;
        ship.slingshotFlash = 1;
        ship.lastSlingshot = p.id;
        events.push({ type: 'slingshot', planet: p, speed: Math.hypot(ship.vx, ship.vy) });
      }
    } else if (!inside && ship.insideCorridor.has(p.id)) {
      ship.insideCorridor.delete(p.id);
    }
  }
  if (ship.slingshotFlash > 0) ship.slingshotFlash = Math.max(0, ship.slingshotFlash - dt * 1.4);
  if (ship.planetHitCooldown > 0) ship.planetHitCooldown -= dt;

  // Drift trail (kept short so the canvas stays readable).
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 42) ship.trail.shift();

  return events;
}

// Planet collision: a hard hit on a world damages the hull (at most once a
// second, so a bounce cannot grind the hull down tick by tick) and bounces off.
export function checkPlanetCollision(ship, sys, events) {
  for (const p of sys.planets) {
    const d = distance(ship.x, ship.y, p.x, p.y);
    if (d < p.radius + 6) {
      const nx = (ship.x - p.x) / (d || 1);
      const ny = (ship.y - p.y) / (d || 1);
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
      }
      ship.x = p.x + nx * (p.radius + 7);
      ship.y = p.y + ny * (p.radius + 7);
      if (ship.planetHitCooldown <= 0) {
        ship.planetHitCooldown = 1;
        ship.hull = Math.max(0, ship.hull - 8);
        events.push({ type: 'planet-hit', planet: p });
      }
      return true;
    }
  }
  return false;
}
