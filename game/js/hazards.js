// Hazards: solar flares (forecast 30 s ahead, hull damage in open space),
// asteroid-belt collisions (fast hits hurt), comet-tail drag (slows the
// ship), and the star corona (free fuel skim at hull risk).

import {
  FLARE_FIRST_WARNING, FLARE_WARNING_LEAD, FLARE_DURATION, FLARE_PERIOD,
  FLARE_DPS, CORONA_REFUEL_PER_SEC, CORONA_DPS, BELT_HIT_DAMAGE,
  BELT_HIT_MIN_SPEED, SHIELD_RADIUS,
} from './config.js';
import { distance } from './system.js';

export function makeHazards() {
  return {
    flareWarningAt: FLARE_FIRST_WARNING, // mission time of the next forecast
    flareStartAt: FLARE_FIRST_WARNING + FLARE_WARNING_LEAD,
    flareEndAt: FLARE_FIRST_WARNING + FLARE_WARNING_LEAD + FLARE_DURATION,
    flareActive: false,
    flareSurvived: false, // set when a flare ends with the ship alive
    beltHitCooldown: 0,
    inCorona: false,
    inCometTail: false,
  };
}

// Advance the flare schedule by mission time; returns 'warning' / 'start' /
// 'end' transitions the game loop announces.
export function stepHazards(haz, clock, dt) {
  const notes = [];
  if (!haz.flareActive && clock >= haz.flareWarningAt && clock < haz.flareStartAt) {
    // Warning window is open; the HUD shows it (main.js reads the times).
  }
  if (!haz.flareActive && clock >= haz.flareStartAt && clock < haz.flareEndAt) {
    haz.flareActive = true;
    notes.push('flare-start');
  }
  if (haz.flareActive && clock >= haz.flareEndAt) {
    haz.flareActive = false;
    haz.flareSurvived = true;
    haz.flareWarningAt = haz.flareEndAt + FLARE_PERIOD - FLARE_DURATION;
    haz.flareStartAt = haz.flareWarningAt + FLARE_WARNING_LEAD;
    haz.flareEndAt = haz.flareStartAt + FLARE_DURATION;
    notes.push('flare-end');
  }
  if (haz.beltHitCooldown > 0) haz.beltHitCooldown -= dt;
  return notes;
}

export function flareWarningOn(haz, clock) {
  return !haz.flareActive && clock >= haz.flareWarningAt && clock < haz.flareStartAt;
}

// Apply per-tick hazard effects. Returns events for the log.
export function applyHazards(haz, ship, sys, upgrades, dt, events) {
  // Solar flare: hull damage in open space, unless shielded or near a station.
  if (haz.flareActive && !upgrades.shield) {
    let sheltered = false;
    for (const s of sys.stations) {
      if (distance(ship.x, ship.y, s.x, s.y) < SHIELD_RADIUS) { sheltered = true; break; }
    }
    if (!sheltered) ship.hull = Math.max(0, ship.hull - FLARE_DPS * dt);
  }

  // Corona skim: free fuel, hull risk.
  const dStar = distance(ship.x, ship.y, sys.star.x, sys.star.y);
  haz.inCorona = dStar < sys.star.coronaRadius && dStar > sys.star.radius;
  if (haz.inCorona) {
    ship.fuel = Math.min(ship.fuel + CORONA_REFUEL_PER_SEC * dt, 9999);
    ship.hull = Math.max(0, ship.hull - CORONA_DPS * dt);
  }

  // Comet-tail drag: passing through a tail slows the ship.
  haz.inCometTail = false;
  for (const c of sys.comets) {
    if (distance(ship.x, ship.y, c.x, c.y) < c.tail * 0.9) {
      haz.inCometTail = true;
      ship.vx *= Math.max(0, 1 - 0.35 * dt);
      ship.vy *= Math.max(0, 1 - 0.35 * dt);
    }
  }

  // Belt collisions: fast hits on rocks damage the hull and bounce the ship.
  if (haz.beltHitCooldown <= 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > BELT_HIT_MIN_SPEED) {
      for (const rock of sys.belt) {
        if (distance(ship.x, ship.y, rock.x, rock.y) < rock.r + 9) {
          haz.beltHitCooldown = 1;
          ship.hull = Math.max(0, ship.hull - BELT_HIT_DAMAGE);
          ship.vx *= -0.4;
          ship.vy *= -0.4;
          events.push({ type: 'belt-hit', damage: BELT_HIT_DAMAGE });
          break;
        }
      }
    }
  }
  return events;
}
