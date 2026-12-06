// The data economy: scan data lives in the hold until it is banked at a
// station, banking pays credits, credits buy upgrades and refuel, and
// banked data unlocks the two other ships.

import { SHIP_DEFS, UPGRADES, DATA_TO_CREDITS, REFUEL_COST, START_CREDITS } from './config.js';

export function makeEconomy() {
  return {
    data: 0,        // data in the hold (unbanked)
    banked: 0,      // data banked in total, across the whole survey
    credits: START_CREDITS,
    upgrades: { tank: false, ion: false, shield: false, scanner: false },
  };
}

// Bank everything in the hold: 1 data = 2 credits.
export function bankData(eco) {
  if (eco.data <= 0) return 0;
  const gained = eco.data * DATA_TO_CREDITS;
  eco.banked += eco.data;
  eco.data = 0;
  eco.credits += gained;
  return gained;
}

export function buyUpgrade(eco, id) {
  const up = upgradeById(id);
  if (!up || eco.upgrades[id]) return false;
  if (eco.credits < up.cost) return false;
  eco.credits -= up.cost;
  eco.upgrades[id] = true;
  return true;
}

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id);
}

// Refuel to the ship's current max. Returns the fuel actually added.
export function refuel(eco, ship, fuelMax) {
  if (eco.credits < REFUEL_COST) return 0;
  if (ship.fuel >= fuelMax) return 0;
  eco.credits -= REFUEL_COST;
  const added = fuelMax - ship.fuel;
  ship.fuel = fuelMax;
  return added;
}

// Ships the pilot has unlocked by banked data.
export function unlockedShips(eco) {
  return Object.values(SHIP_DEFS).filter((d) => eco.banked >= d.unlockData);
}

export function canSwitchShip(eco, shipId) {
  return eco.banked >= SHIP_DEFS[shipId].unlockData;
}
