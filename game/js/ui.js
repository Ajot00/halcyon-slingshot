// The HUD: top bar numbers, the mission list, the timestamped discovery
// log, alerts and banners, and the docked station panel with its buttons.

import { SHIP_DEFS, UPGRADES } from './config.js';

function $(id) { return document.getElementById(id); }

function fmtClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function makeUi(game) {
  const logList = $('log-list');
  const missionList = $('mission-list');
  let lastMissionSig = '';
  let bannerTimer = null;

  function renderMissions() {
    const sig = game.missions.list.map((m) => `${m.id}:${m.done ? 1 : 0}:${m.progress}`).join('|');
    if (sig === lastMissionSig) return;
    lastMissionSig = sig;
    missionList.innerHTML = '';
    for (const m of game.missions.list) {
      const li = document.createElement('li');
      li.textContent = `${m.text} — ${m.progress}/${m.goal}`;
      if (m.done) li.className = 'done';
      else if (m.progress > 0) li.className = 'active';
      missionList.appendChild(li);
    }
  }

  return {
    // Timestamped log line; the clock stamp is the mission time.
    log(text, kind) {
      const li = document.createElement('li');
      if (kind) li.className = kind;
      const stamp = fmtClock(game.timeLeft);
      const b = document.createElement('b');
      b.textContent = `[${stamp}] `;
      li.appendChild(b);
      li.appendChild(document.createTextNode(text));
      logList.prepend(li);
      while (logList.children.length > 9) logList.removeChild(logList.lastChild);
    },
    render() {
      const ship = game.ship;
      const max = game.fuelMax;
      $('fuel-num').textContent = String(Math.round(ship.fuel));
      $('hull-num').textContent = String(Math.round(ship.hull));
      $('data-num').textContent = String(game.eco.data);
      $('credits-num').textContent = String(game.eco.credits);
      $('clock-num').textContent = fmtClock(game.timeLeft);
      $('vel-num').textContent = String(Math.round(Math.hypot(ship.vx, ship.vy)));
      $('ship-num').textContent = SHIP_DEFS[ship.shipId].name;
      const fuelFill = $('fuel-fill');
      const hullFill = $('hull-fill');
      fuelFill.style.width = `${Math.max(0, Math.min(100, (ship.fuel / max) * 100))}%`;
      hullFill.style.width = `${Math.max(0, Math.min(100, ship.hull))}%`;
      fuelFill.className = ship.fuel < 20 ? 'low' : '';
      hullFill.className = ship.hull < 30 ? 'low' : '';
      $('clock-num').style.color = game.timeLeft < 60 ? '#ff5a5a' : '';
      renderMissions();
    },
    showAlert(text) {
      const el = $('alert');
      el.textContent = text;
      el.style.display = 'block';
    },
    hideAlert() { $('alert').style.display = 'none'; },
    showBanner(title, text, ms) {
      $('banner-title').textContent = title;
      $('banner-text').textContent = text;
      $('banner').style.display = 'block';
      if (bannerTimer) clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { $('banner').style.display = 'none'; }, ms || 4000);
    },
    hideBanner() { $('banner').style.display = 'none'; },
    showStart() { $('start').style.display = 'block'; },
    hideStart() { $('start').style.display = 'none'; },
    // Station panel: rebuild its rows from the economy each time it opens.
    openDock(station) {
      $('dock-title').textContent = station.name.toUpperCase() + (station.home ? ' — HOME PORT' : '');
      $('dock-banked').textContent = String(game.eco.banked);
      $('dock-hold').textContent = String(game.eco.data);
      const upList = $('upgrade-list');
      upList.innerHTML = '';
      for (const up of UPGRADES) {
        const row = document.createElement('div');
        row.className = 'row';
        const label = document.createElement('span');
        label.textContent = `${up.name} — ${up.desc} (${up.cost} cr)`;
        const btn = document.createElement('button');
        if (game.eco.upgrades[up.id]) {
          btn.textContent = 'OWNED';
          btn.disabled = true;
          btn.className = 'owned';
        } else {
          btn.textContent = 'Buy';
          btn.disabled = game.eco.credits < up.cost;
          btn.addEventListener('click', () => game.buyUpgrade(up.id));
        }
        row.appendChild(label);
        row.appendChild(btn);
        upList.appendChild(row);
      }
      const shipList = $('ship-list');
      shipList.innerHTML = '';
      for (const def of Object.values(SHIP_DEFS)) {
        const row = document.createElement('div');
        row.className = 'row';
        const label = document.createElement('span');
        const locked = game.eco.banked < def.unlockData;
        label.textContent = `${def.label}${locked ? ` — unlock at ${def.unlockData} banked data` : ''}`;
        const btn = document.createElement('button');
        if (game.ship.shipId === def.name.toLowerCase()) {
          btn.textContent = 'ACTIVE';
          btn.disabled = true;
        } else if (locked) {
          btn.textContent = 'LOCKED';
          btn.disabled = true;
        } else {
          btn.textContent = 'Switch';
          btn.addEventListener('click', () => game.switchShip(def.name.toLowerCase()));
        }
        row.appendChild(label);
        row.appendChild(btn);
        shipList.appendChild(row);
      }
      $('dock').style.display = 'block';
    },
    refreshDock() {
      // Rebuild while open so credits/data stay live.
      const dock = $('dock');
      if (dock.style.display === 'block' && game.dockedStation) this.openDock(game.dockedStation);
    },
    closeDock() { $('dock').style.display = 'none'; },
    isDockOpen() { return $('dock').style.display === 'block'; },
  };
}
