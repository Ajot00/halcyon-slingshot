// The ten numbered survey missions, each with live progress the HUD shows.
// Missions complete from game events; the game loop calls note() with the
// event stream and this module decides what advances.

export function makeMissions() {
  const list = [
    { id: 1, text: 'Chart 3 inner worlds (Cinder, Thale, Marrow)', done: false, progress: 0, goal: 3 },
    { id: 2, text: 'Slingshot around Cinder', done: false, progress: 0, goal: 1 },
    { id: 3, text: 'Sample a comet tail', done: false, progress: 0, goal: 1 },
    { id: 4, text: 'Scan the asteroid belt', done: false, progress: 0, goal: 1 },
    { id: 5, text: 'Chart Farwatch, the outermost world', done: false, progress: 0, goal: 1 },
    { id: 6, text: 'Complete 5 slingshot routes', done: false, progress: 0, goal: 5 },
    { id: 7, text: 'Survive a solar flare', done: false, progress: 0, goal: 1 },
    { id: 8, text: 'Bank 40 data at a station', done: false, progress: 0, goal: 40 },
    { id: 9, text: 'Discover the derelict relay', done: false, progress: 0, goal: 1 },
    { id: 10, text: 'Return to Port Meridian with 60+ data', done: false, progress: 0, goal: 1 },
  ];
  return { list, completedCount: 0 };
}

const INNER = new Set(['cinder', 'thale', 'marrow']);

function complete(missions, m) {
  if (m.done) return false;
  m.done = true;
  m.progress = m.goal;
  missions.completedCount++;
  return true;
}

// Feed one game event in; returns the mission that just completed, if any.
export function noteMission(missions, ev) {
  const byId = (id) => missions.list.find((m) => m.id === id);
  switch (ev.type) {
    case 'planet-scanned': {
      const p = ev.planet;
      if (INNER.has(p.id)) {
        const m = byId(1);
        m.progress = Math.min(m.goal, m.progress + 1);
        if (m.progress >= m.goal && complete(missions, m)) return m;
      }
      if (p.id === 'farwatch') {
        const m = byId(5);
        if (complete(missions, m)) return m;
      }
      return null;
    }
    case 'slingshot': {
      // A slingshot always counts toward the five routes, even when the
      // same pass also completes the Cinder mission — both must advance.
      const m6 = byId(6);
      m6.progress = Math.min(m6.goal, m6.progress + 1);
      const done6 = m6.progress >= m6.goal ? complete(missions, m6) : false;
      let done2 = false;
      if (ev.planet.id === 'cinder') {
        const m = byId(2);
        done2 = complete(missions, m);
      }
      if (done2) return byId(2);
      if (done6) return m6;
      return null;
    }
    case 'comet': {
      const m = byId(3);
      if (complete(missions, m)) return m;
      return null;
    }
    case 'belt-scanned': {
      const m = byId(4);
      if (complete(missions, m)) return m;
      return null;
    }
    case 'flare-survived': {
      const m = byId(7);
      if (complete(missions, m)) return m;
      return null;
    }
    case 'banked': {
      const m = byId(8);
      m.progress = Math.min(m.goal, ev.bankedTotal);
      if (m.progress >= m.goal && complete(missions, m)) return m;
      return null;
    }
    case 'anomaly-derelict': {
      const m = byId(9);
      if (complete(missions, m)) return m;
      return null;
    }
    case 'docked-home': {
      const m = byId(10);
      if (ev.bankedTotal >= 60 && complete(missions, m)) return m;
      return null;
    }
    default:
      return null;
  }
}
