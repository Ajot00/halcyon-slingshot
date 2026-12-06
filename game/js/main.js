// HALCYON SLINGSHOT — game loop and wiring. Owns the mission clock, the
// event stream (physics -> log -> missions -> sounds), docking and the
// win/lose states. All numbers come from config.js via the modules.

import {
  SURVEY_SECONDS, START_FUEL, VIEW_ZOOM, ZOOM_MIN, ZOOM_MAX, DOCK_RADIUS,
  DOCK_MAX_SPEED, WIN_DATA, SHIP_DEFS,
} from './config.js';
import { makeRng, seedFromLocation } from './random.js';
import { makeInput } from './input.js';
import { buildSystem, advanceSystem, distance } from './system.js';
import { makeShip, stepShip, checkPlanetCollision, fuelMax, shipDef } from './ship.js';
import { makeScanner, fireScan, checkCometSample, stepScanner } from './scanner.js';
import { makeHazards, stepHazards, applyHazards, flareWarningOn } from './hazards.js';
import { makeMissions, noteMission } from './missions.js';
import { makeEconomy, bankData, buyUpgrade, refuel, canSwitchShip, upgradeById } from './economy.js';
import { drawWorld, drawMinimap } from './render.js';
import { makeUi } from './ui.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');

function fitCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const seed = seedFromLocation();
const rng = makeRng(seed);
const sys = buildSystem(rng);
const input = makeInput(canvas);
const audio = makeAudio();

// Spawn: just off Port Meridian, on the side away from the star, so an
// idle ship does not drift into the corona while the pilot reads the brief.
const home = sys.stations.find((s) => s.home);
const homeDist = Math.hypot(home.x, home.y) || 1;
const ship = makeShip({ x: home.x + (home.x / homeDist) * 170, y: home.y + (home.y / homeDist) * 170 });
ship.fuel = START_FUEL;

const game = {
  seed,
  sys,
  ship,
  scanner: makeScanner(),
  haz: makeHazards(),
  missions: makeMissions(),
  eco: makeEconomy(),
  clock: 0, // mission time elapsed, seconds
  timeLeft: SURVEY_SECONDS,
  state: 'start', // start | playing | paused | won | lost
  dockedStation: null,
  view: { cx: ship.x, cy: ship.y, zoom: VIEW_ZOOM },
  get fuelMax() { return fuelMax(ship, this.eco.upgrades); },
  buyUpgrade(id) {
    if (buyUpgrade(this.eco, id)) {
      const up = upgradeById(id);
      ui.log(`Bought ${up ? up.name : id} — ${this.eco.credits} cr left.`, 'find');
      audio.discovery();
      ui.refreshDock();
    }
  },
  switchShip(id) {
    if (!canSwitchShip(this.eco, id)) return;
    const keptFuel = Math.min(ship.fuel, SHIP_DEFS[id].tank);
    ship.shipId = id;
    ship.fuel = keptFuel;
    ui.log(`Switched to the ${SHIP_DEFS[id].name} — ${SHIP_DEFS[id].label}.`, 'find');
    audio.discovery();
    ui.refreshDock();
  },
};

const ui = makeUi(game);
ui.log('Survey window open: 600 s. Chart the Halcyon system and bring 60+ data home.');
ui.log(`Launched from ${home.name}. Thrust costs fuel — slingshots are free.`);
ui.showStart();

// The event stream: every module reports what happened; here it becomes
// log lines, mission progress and sound.
function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'slingshot') {
      ui.log(`SLINGSHOT around ${ev.planet.name} — speed ${Math.round(ev.speed)} u/s, 0 fuel.`, 'find');
      audio.slingshot();
      const done = noteMission(game.missions, { type: 'slingshot', planet: ev.planet });
      if (done) missionDone(done);
    } else if (ev.type === 'planet-hit') {
      ui.log(`Hull strike on ${ev.planet.name} — hull ${Math.round(ship.hull)}.`);
      audio.hurt();
    } else if (ev.type === 'belt-hit') {
      ui.log(`Asteroid hit in the belt — hull -${ev.damage}. Slow down in the rocks.`);
      audio.hurt();
    } else if (ev.type === 'comet') {
      game.eco.data += ev.data;
      ui.log(`Sampled ${ev.comet.name}'s tail — +${ev.data} data (hold: ${game.eco.data}).`, 'find');
      audio.discovery();
      const done = noteMission(game.missions, { type: 'comet' });
      if (done) missionDone(done);
    }
  }
}

function missionDone(m) {
  ui.log(`MISSION ${m.id} COMPLETE — ${m.text}`, 'find');
  ui.showBanner(`MISSION ${m.id} COMPLETE`, m.text, 3500);
  audio.mission();
}

function handleScan(scan) {
  if (!scan) return;
  audio.scan();
  for (const f of scan.found) {
    if (f.kind === 'planet') {
      game.eco.data += f.data;
      ui.log(`Charted ${f.planet.name} — corridor revealed, +${f.data} data (hold: ${game.eco.data}).`, 'find');
      const done = noteMission(game.missions, { type: 'planet-scanned', planet: f.planet });
      if (done) missionDone(done);
      audio.discovery();
    } else if (f.kind === 'anomaly') {
      game.eco.data += f.data;
      ui.log(`Found ${f.anomaly.name} — ${f.anomaly.blurb}. +${f.data} data.`, 'find');
      audio.discovery();
      if (f.anomaly.kind === 'derelict') {
        const done = noteMission(game.missions, { type: 'anomaly-derelict' });
        if (done) missionDone(done);
      }
    } else if (f.kind === 'belt') {
      // Belt scan counts once per scan; mission 4 completes on the first.
      if (!game.beltCharted) {
        game.beltCharted = true;
        game.eco.data += f.data;
        ui.log(`Charted the asteroid belt — +${f.data} data (hold: ${game.eco.data}).`, 'find');
        const done = noteMission(game.missions, { type: 'belt-scanned' });
        if (done) missionDone(done);
      } else {
        ui.log('Scan ping: belt rocks, nothing new.');
      }
    }
  }
  if (scan.found.length === 0) ui.log('Scan ping: empty space in range.');
}

function tryDock() {
  if (game.dockedStation) {
    // Undock with a gentle push away from the station.
    const s = game.dockedStation;
    const d = distance(ship.x, ship.y, s.x, s.y) || 1;
    ship.vx = ((ship.x - s.x) / d) * 30;
    ship.vy = ((ship.y - s.y) / d) * 30;
    game.dockedStation = null;
    ui.closeDock();
    ui.log(`Undocked from ${s.name}.`);
    audio.dock();
    return;
  }
  for (const s of sys.stations) {
    const d = distance(ship.x, ship.y, s.x, s.y);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < DOCK_RADIUS && speed < DOCK_MAX_SPEED) {
      game.dockedStation = s;
      ship.vx = 0;
      ship.vy = 0;
      ui.log(`Docked at ${s.name}. Bank data, refuel, buy upgrades.`);
      audio.dock();
      ui.openDock(s);
      if (s.home) {
        const done = noteMission(game.missions, { type: 'docked-home', bankedTotal: game.eco.banked });
        if (done) missionDone(done);
        checkWin();
      }
      return;
    }
  }
  ui.log('Too far or too fast to dock — close in under 55 u/s.');
}

function doBank() {
  const gained = bankData(game.eco);
  if (gained <= 0) { ui.log('Hold is empty — nothing to bank.'); return; }
  ui.log(`Banked data — +${gained} credits (banked total: ${game.eco.banked}).`, 'find');
  audio.discovery();
  const done = noteMission(game.missions, { type: 'banked', bankedTotal: game.eco.banked });
  if (done) missionDone(done);
  ui.refreshDock();
  if (game.dockedStation && game.dockedStation.home) checkWin();
}

function doRefuel() {
  const added = refuel(game.eco, ship, game.fuelMax);
  if (added > 0) {
    ui.log(`Refuelled +${Math.round(added)} fuel — ${game.eco.credits} cr left.`);
    audio.dock();
    ui.refreshDock();
  } else if (game.eco.credits < 8) {
    ui.log('Not enough credits to refuel (8 cr). Bank data first.');
  } else {
    ui.log('Tank already full.');
  }
}

function checkWin() {
  if (game.state !== 'playing') return;
  if (game.dockedStation && game.dockedStation.home && game.eco.banked >= WIN_DATA) {
    game.state = 'won';
    ui.showBanner('SURVEY COMPLETE', `Banked ${game.eco.banked} data at Port Meridian with ${Math.round(game.timeLeft)} s to spare. The Halcyon system is charted.`, 9000);
    ui.log(`SURVEY COMPLETE — ${game.eco.banked} data banked, ${game.missions.completedCount}/10 missions done.`, 'find');
    audio.mission();
  }
}

function checkLose() {
  if (game.state !== 'playing') return;
  if (ship.hull <= 0) {
    game.state = 'lost';
    ui.showBanner('SHIP LOST', `Hull breached at ${fmt(game.clock)}. The survey ends here — ${game.eco.banked} data banked.`, 9000);
    ui.log('SHIP LOST — hull reached 0.', 'find');
  } else if (game.timeLeft <= 0) {
    game.state = 'lost';
    ui.showBanner('WINDOW CLOSED', `The 600-second survey window closed with ${game.eco.banked} data banked. Return sooner next run.`, 9000);
    ui.log('WINDOW CLOSED — survey window ended.', 'find');
  }
}

function fmt(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// One fixed tick of game logic.
function tick(dt) {
  if (game.state === 'playing') {
    game.clock += dt;
    game.timeLeft = Math.max(0, SURVEY_SECONDS - game.clock);

    // Docked: ride the station, no physics.
    if (game.dockedStation) {
      ship.x = game.dockedStation.x;
      ship.y = game.dockedStation.y;
      ship.vx = 0;
      ship.vy = 0;
    } else {
      const events = [];
      stepShip(ship, input, sys, game.eco.upgrades, dt, events);
      checkPlanetCollision(ship, sys, events);
      applyHazards(game.haz, ship, sys, game.eco.upgrades, dt, events);
      ship.fuel = Math.min(ship.fuel, game.fuelMax); // corona skim caps at tank size
      checkCometSample(ship, sys, events);
      handleEvents(events);
    }

    advanceSystem(sys, dt);
    stepScanner(game.scanner, dt);

    // Flare schedule transitions.
    for (const note of stepHazards(game.haz, game.clock, dt)) {
      if (note === 'flare-start') {
        ui.showAlert('SOLAR FLARE — seek shelter near a station or ride it out!');
        ui.log('SOLAR FLARE in progress — hull taking damage in open space.');
        audio.alarm();
      } else if (note === 'flare-end') {
        ui.hideAlert();
        ui.log('Flare passed. The star quiets down.');
        const done = noteMission(game.missions, { type: 'flare-survived' });
        if (done) missionDone(done);
      }
    }
    if (flareWarningOn(game.haz, game.clock)) {
      const inSecs = Math.ceil(game.haz.flareStartAt - game.clock);
      ui.showAlert(`SOLAR FLARE IN ${inSecs}s — get near a station or shield up!`);
    } else if (!game.haz.flareActive) {
      ui.hideAlert();
    }

    // Scan input: E key or mouse click (click scans toward the clicked point).
    const click = input.takeClick();
    if (input.consume('e') || click) {
      if (click) {
        // Aim the scan at the clicked world point: move the ping centre there
        // only in the sense that a click near a body scans that body — the
        // ping still expands from the ship, so range still matters.
        const world = screenToWorld(click.x, click.y);
        const d = distance(ship.x, ship.y, world.x, world.y);
        if (d < 700) handleScan(fireScan(game.scanner, ship, sys, game.eco.upgrades, game.clock));
        else ui.log('Scan ping: target out of reach — fly closer first.');
      } else {
        handleScan(fireScan(game.scanner, ship, sys, game.eco.upgrades, game.clock));
      }
    }

    if (input.consume('f')) tryDock();
    if (input.consume('u') && game.dockedStation) {
      if (ui.isDockOpen()) ui.closeDock();
      else ui.openDock(game.dockedStation);
    }
    if (input.consume('b') && game.dockedStation) doBank();
    if (input.consume('p')) {
      game.state = 'paused';
      ui.showBanner('PAUSED', 'Press P to resume the survey.', 60000);
    }
    if (input.consume('+') || input.consume('=')) game.view.zoom = Math.min(ZOOM_MAX, game.view.zoom * 1.2);
    if (input.consume('-') || input.consume('_')) game.view.zoom = Math.max(ZOOM_MIN, game.view.zoom / 1.2);

    // Camera follows the ship.
    game.view.cx = ship.x;
    game.view.cy = ship.y;

    audio.setThrust(ship.thrusting && !game.dockedStation ? 1 : 0);
    checkWin();
    checkLose();
  } else if (game.state === 'start') {
    if (input.consume('Enter') || input.consume(' ')) {
      game.state = 'playing';
      ui.hideStart();
      audio.unlock();
      ui.log('SS Meridian away. Good hunting, surveyor.');
    }
  } else if (game.state === 'paused') {
    if (input.consume('p')) {
      game.state = 'playing';
      ui.hideBanner();
    }
  }
  // won / lost: the world keeps drawing behind the banner; clock frozen.
}

function screenToWorld(sx, sy) {
  return {
    x: (sx - canvas.width / 2) / game.view.zoom + game.view.cx,
    y: (sy - canvas.height / 2) / game.view.zoom + game.view.cy,
  };
}

// Station panel buttons.
document.getElementById('btn-bank').addEventListener('click', doBank);
document.getElementById('btn-fuel').addEventListener('click', doRefuel);
document.getElementById('btn-undock').addEventListener('click', tryDock);

// Debug hook for the screenshot driver: live state, read-only use.
window.HALCYON = {
  get state() { return game.state; },
  get clock() { return game.clock; },
  get timeLeft() { return game.timeLeft; },
  get ship() { return { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, angle: ship.angle, fuel: ship.fuel, hull: ship.hull }; },
  get eco() { return { data: game.eco.data, banked: game.eco.banked, credits: game.eco.credits }; },
  get docked() { return game.dockedStation ? game.dockedStation.id : null; },
  get flareActive() { return game.haz.flareActive; },
  get flareWarning() { return flareWarningOn(game.haz, game.clock); },
  get missionsDone() { return game.missions.completedCount; },
  bodies() {
    return {
      planets: sys.planets.map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, r: p.radius, scanned: p.scanned })),
      comets: sys.comets.map((c) => ({ id: c.id, name: c.name, x: c.x, y: c.y, sampled: c.sampled })),
      stations: sys.stations.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y })),
    };
  },
};

// Main loop: fixed 60 Hz logic, render every frame.
let last = performance.now();
let acc = 0;
function frame(now) {
  const dtMs = Math.min(100, now - last);
  last = now;
  acc += dtMs;
  while (acc >= 1000 / 60) {
    try {
      tick(1 / 60);
    } catch (err) {
      // One bad tick must never freeze the game: report it and keep flying.
      console.error('tick error', err);
    }
    acc -= 1000 / 60;
  }
  drawWorld(ctx, game, game.view);
  drawMinimap(minimap, game);
  ui.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
