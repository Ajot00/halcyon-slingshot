// Scanning: a ping that expands from the ship, reveals hidden anomalies and
// sites in radius, and charts a world (revealing its slingshot corridor and
// banking its data value). One scan costs nothing but its cooldown.

import { SCAN_RADIUS, SCAN_RADIUS_II, SCAN_COOLDOWN, COMET_SAMPLE_DATA, ANOMALY_DATA, BELT_INNER, BELT_OUTER } from './config.js';
import { distance } from './system.js';

export function makeScanner() {
  return {
    cooldown: 0,
    rings: [], // {x, y, r, max, alpha} expanding ping rings for the renderer
    lastScanAt: -1,
  };
}

export function scanRadius(upgrades) {
  return upgrades.scanner ? SCAN_RADIUS_II : SCAN_RADIUS;
}

// Fire a scan from the ship. Returns what the ping found.
export function fireScan(scanner, ship, sys, upgrades, clock) {
  if (scanner.cooldown > 0) return null;
  scanner.cooldown = SCAN_COOLDOWN;
  const radius = scanRadius(upgrades);
  scanner.rings.push({ x: ship.x, y: ship.y, r: 12, max: radius, alpha: 1 });
  scanner.lastScanAt = clock;
  const found = [];

  // Chart worlds inside the ping: first scan of a world banks its data value.
  for (const p of sys.planets) {
    const d = distance(ship.x, ship.y, p.x, p.y);
    if (d < radius + p.radius && !p.scanned) {
      p.scanned = true;
      found.push({ kind: 'planet', planet: p, data: p.data });
    }
  }

  // Reveal hidden anomalies inside the ping.
  for (const a of sys.anomalies) {
    const d = distance(ship.x, ship.y, a.x, a.y);
    if (d < radius && !a.found) {
      a.found = true;
      found.push({ kind: 'anomaly', anomaly: a, data: ANOMALY_DATA });
    }
  }

  // Belt scan: pinging while flying through the belt charts it. The ship
  // must be near the rocks, not merely within ping range of them.
  const dStar = distance(ship.x, ship.y, 0, 0);
  if (dStar > BELT_INNER - 60 && dStar < BELT_OUTER + 60) {
    found.push({ kind: 'belt', data: 4 });
  }

  return { radius, found };
}

// Comet-tail sampling: flying through a comet's tail banks bonus data once.
export function checkCometSample(ship, sys, events) {
  for (const c of sys.comets) {
    if (c.sampled) continue;
    const d = distance(ship.x, ship.y, c.x, c.y);
    if (d < c.tail * 0.9) {
      c.sampled = true;
      events.push({ type: 'comet', comet: c, data: COMET_SAMPLE_DATA });
      return true;
    }
  }
  return false;
}

export function stepScanner(scanner, dt) {
  if (scanner.cooldown > 0) scanner.cooldown -= dt;
  for (const ring of scanner.rings) ring.r += (ring.max - ring.r) * dt * 2.2 + 60 * dt;
  scanner.rings = scanner.rings.filter((r) => r.r < r.max && r.alpha > 0.02);
  for (const ring of scanner.rings) ring.alpha = Math.max(0, 1 - ring.r / ring.max);
}
