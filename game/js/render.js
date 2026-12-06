// Canvas drawing: the starfield, the star and its corona, nine worlds with
// distinct surfaces, the belt, comet tails, stations, gravity-well rings and
// slingshot corridors, the ship with its drift trail and velocity vector,
// scan rings, and the minimap.

import { STAR, SLINGSHOT_CORRIDOR, SHIP_COLORS } from './config.js';
import { distance } from './system.js';

// Planet surface painters, one per kind — each world reads as a place.
function paintPlanet(ctx, p, rngState) {
  const r = p.radius;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = p.color;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // Deterministic speckle from the planet's own art seed.
  let s = p.artSeed;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  if (p.kind === 'lava') {
    ctx.strokeStyle = 'rgba(255, 220, 120, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      let x = -r + rnd() * r * 2;
      let y = -r + rnd() * r * 2;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * r; y += (rnd() - 0.5) * r; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(60, 10, 0, 0.5)';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(-r + rnd() * r * 2, -r + rnd() * r * 2, 3 + rnd() * 9, 0, Math.PI * 2); ctx.fill(); }
  } else if (p.kind === 'ocean') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(-r + rnd() * r * 2, -r + rnd() * r * 2, 8 + rnd() * 16, 3 + rnd() * 5, rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20, 90, 60, 0.6)';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-r + rnd() * r * 2, -r + rnd() * r * 2, 5 + rnd() * 10, 0, Math.PI * 2); ctx.fill(); }
  } else if (p.kind === 'rust' || p.kind === 'barren') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.arc(-r + rnd() * r * 2, -r + rnd() * r * 2, 2 + rnd() * 7, 0, Math.PI * 2); ctx.fill(); }
  } else if (p.kind === 'ice' || p.kind === 'frozen') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.8, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, r * 0.8, r * 0.9, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(140, 190, 240, 0.6)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-r, -r + rnd() * r * 2); ctx.lineTo(r, -r + rnd() * r * 2); ctx.stroke(); }
  } else if (p.kind === 'desert') {
    ctx.strokeStyle = 'rgba(120, 80, 20, 0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-r + rnd() * r, -r + rnd() * r, 10 + rnd() * 22, rnd() * 3, rnd() * 3 + 2);
      ctx.stroke();
    }
  } else if (p.kind === 'gas') {
    const bands = ['rgba(255,255,255,0.25)', 'rgba(160,90,40,0.35)', 'rgba(255,230,170,0.3)', 'rgba(120,60,30,0.3)'];
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = bands[i % bands.length];
      ctx.fillRect(-r, -r + (i * r * 2) / 7, r * 2, r * 2 / 7);
    }
  } else if (p.kind === 'storm') {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(-r + rnd() * r * 2, -r + rnd() * r * 2, 12 + rnd() * 18, 5 + rnd() * 7, rnd() * 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(220, 80, 60, 0.8)';
    ctx.beginPath(); ctx.arc(r * 0.25, r * 0.2, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Terminator shading: the star side is lit.
  const grad = ctx.createRadialGradient(-r * 0.4, -r * 0.4, r * 0.2, 0, 0, r * 1.15);
  grad.addColorStop(0, 'rgba(255, 240, 200, 0.18)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

  // Kite's rings.
  if (p.ringed) {
    ctx.save();
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(232, 201, 138, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 201, 138, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.05, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  void rngState;
}

function drawShipShape(ctx, shipId, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (shipId === 'needle') {
    ctx.moveTo(16, 0); ctx.lineTo(-10, -5); ctx.lineTo(-6, 0); ctx.lineTo(-10, 5);
  } else if (shipId === 'barge') {
    ctx.moveTo(13, 0); ctx.lineTo(4, -9); ctx.lineTo(-12, -9); ctx.lineTo(-12, 9); ctx.lineTo(4, 9);
  } else {
    ctx.moveTo(14, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit dot.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(4, 0, 2, 0, Math.PI * 2); ctx.fill();
}

export function drawWorld(ctx, game, view) {
  const { sys, ship, scanner, haz } = game;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);

  // Parallax starfield.
  for (const s of sys.stars) {
    const sx = (s.x * s.depth - view.cx * s.depth * view.zoom) % (W + 40);
    const sy = (s.y * s.depth - view.cy * s.depth * view.zoom) % (H + 40);
    const px = sx < 0 ? sx + W + 40 : sx;
    const py = sy < 0 ? sy + H + 40 : sy;
    const tw = 0.5 + 0.5 * Math.sin(game.clock * 2 + s.tw);
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.35 + 0.55 * tw).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(px - 20, py - 20, s.r, 0, Math.PI * 2); ctx.fill();
  }

  ctx.save();
  ctx.translate(W / 2 - view.cx * view.zoom, H / 2 - view.cy * view.zoom);
  ctx.scale(view.zoom, view.zoom);

  // Orbit guides.
  ctx.strokeStyle = 'rgba(90, 130, 200, 0.16)';
  ctx.lineWidth = 1 / view.zoom;
  for (const p of sys.planets) {
    ctx.beginPath(); ctx.arc(0, 0, p.orbit, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(0, 0, (1560 + 1760) / 2, 0, Math.PI * 2); ctx.stroke();

  // The star, with glow and corona ring.
  const starGrad = ctx.createRadialGradient(0, 0, STAR.radius * 0.4, 0, 0, STAR.radius * 2.6);
  starGrad.addColorStop(0, 'rgba(255, 240, 190, 0.95)');
  starGrad.addColorStop(0.25, 'rgba(255, 200, 90, 0.55)');
  starGrad.addColorStop(1, 'rgba(255, 160, 40, 0)');
  ctx.fillStyle = starGrad;
  ctx.beginPath(); ctx.arc(0, 0, STAR.radius * 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(0, 0, STAR.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = haz.inCorona ? 'rgba(255, 220, 120, 0.9)' : 'rgba(255, 190, 90, 0.5)';
  ctx.lineWidth = 2 / view.zoom;
  ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.arc(0, 0, STAR.coronaRadius, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'HALCYON', 0, -STAR.radius - 14, '#ffd479', 15);

  // Planets: corridor ring (when scanned), gravity ring, surface, name.
  for (const p of sys.planets) {
    if (p.scanned) {
      ctx.strokeStyle = 'rgba(120, 255, 160, 0.55)';
      ctx.lineWidth = 2 / view.zoom;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + SLINGSHOT_CORRIDOR, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = 'rgba(120, 170, 255, 0.18)';
    ctx.lineWidth = 1 / view.zoom;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * 2.4, 0, Math.PI * 2); ctx.stroke();
    ctx.save();
    ctx.translate(p.x, p.y);
    paintPlanet(ctx, p, null);
    ctx.restore();
    label(ctx, p.name + (p.scanned ? `  ·  ${p.data} data` : ''), p.x, p.y - p.radius - 12, p.scanned ? '#8fd0ff' : '#9fb4dd', 13);
  }

  // Belt rocks.
  for (const rock of sys.belt) {
    ctx.fillStyle = `rgba(${Math.round(120 + rock.shade * 80)}, ${Math.round(110 + rock.shade * 60)}, ${Math.round(95 + rock.shade * 50)}, 0.9)`;
    ctx.beginPath(); ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2); ctx.fill();
  }

  // Comets: head + tail.
  for (const c of sys.comets) {
    const dStar = distance(c.x, c.y, 0, 0);
    const tx = -c.x / (dStar || 1);
    const ty = -c.y / (dStar || 1);
    const tailGrad = ctx.createLinearGradient(c.x, c.y, c.x + tx * c.tail, c.y + ty * c.tail);
    tailGrad.addColorStop(0, 'rgba(160, 220, 255, 0.7)');
    tailGrad.addColorStop(1, 'rgba(160, 220, 255, 0)');
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + tx * c.tail, c.y + ty * c.tail); ctx.stroke();
    ctx.fillStyle = '#eaf6ff';
    ctx.beginPath(); ctx.arc(c.x, c.y, 7, 0, Math.PI * 2); ctx.fill();
    label(ctx, c.name + (c.sampled ? '  ·  sampled' : ''), c.x, c.y - 16, '#a8dcff', 12);
  }

  // Stations.
  for (const s of sys.stations) {
    ctx.strokeStyle = s.home ? '#ffd479' : '#8fd0ff';
    ctx.lineWidth = 2 / view.zoom;
    ctx.strokeRect(s.x - 18, s.y - 18, 36, 36);
    ctx.fillStyle = s.home ? '#ffd479' : '#8fd0ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(143, 208, 255, 0.35)';
    ctx.beginPath(); ctx.arc(s.x, s.y, 120, 0, Math.PI * 2); ctx.stroke();
    label(ctx, s.name, s.x, s.y - 30, '#ffd479', 13);
  }

  // Revealed anomalies.
  for (const a of sys.anomalies) {
    if (!a.found) continue;
    ctx.strokeStyle = '#ff9fe8';
    ctx.lineWidth = 2 / view.zoom;
    ctx.beginPath();
    ctx.moveTo(a.x - 9, a.y); ctx.lineTo(a.x + 9, a.y);
    ctx.moveTo(a.x, a.y - 9); ctx.lineTo(a.x, a.y + 9);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(a.x, a.y, 13, 0, Math.PI * 2); ctx.stroke();
    label(ctx, a.name, a.x, a.y - 20, '#ff9fe8', 12);
  }

  // Scan rings.
  for (const ring of scanner.rings) {
    ctx.strokeStyle = `rgba(120, 255, 200, ${ring.alpha.toFixed(2)})`;
    ctx.lineWidth = 2.5 / view.zoom;
    ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); ctx.stroke();
  }

  // Drift trail.
  if (ship.trail.length > 1) {
    ctx.strokeStyle = 'rgba(143, 208, 255, 0.5)';
    ctx.lineWidth = 2 / view.zoom;
    ctx.beginPath();
    ctx.moveTo(ship.trail[0].x, ship.trail[0].y);
    for (const t of ship.trail) ctx.lineTo(t.x, t.y);
    ctx.stroke();
  }

  // Velocity vector.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 8) {
    ctx.strokeStyle = '#5ee08a';
    ctx.lineWidth = 2 / view.zoom;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.x + ship.vx * 0.55, ship.y + ship.vy * 0.55);
    ctx.stroke();
  }

  // The ship, with engine flame and slingshot flash.
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    ctx.fillStyle = 'rgba(255, 170, 60, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-12, -4); ctx.lineTo(-12 - 14 - Math.random() * 8, 0); ctx.lineTo(-12, 4);
    ctx.closePath(); ctx.fill();
  }
  drawShipShape(ctx, ship.shipId, SHIP_COLORS[ship.shipId] || '#8fd0ff');
  ctx.restore();
  if (ship.slingshotFlash > 0) {
    ctx.strokeStyle = `rgba(120, 255, 160, ${ship.slingshotFlash.toFixed(2)})`;
    ctx.lineWidth = 3 / view.zoom;
    ctx.beginPath(); ctx.arc(ship.x, ship.y, 34 + (1 - ship.slingshotFlash) * 40, 0, Math.PI * 2); ctx.stroke();
    label(ctx, 'SLINGSHOT! +' + Math.round(speed) + ' u/s — FREE', ship.x, ship.y - 34, '#7dffab', 14);
  }

  ctx.restore();
}

function label(ctx, text, x, y, color, size) {
  ctx.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 4, y - size - 2, w + 8, size + 6);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// The minimap: the whole system, ship, planets, stations, found anomalies.
export function drawMinimap(canvas, game) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const scale = W / 7200; // world spans about -3600..3600
  const cx = W / 2;
  const cy = H / 2;
  ctx.fillStyle = '#060c1c';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd479';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  for (const p of game.sys.planets) {
    ctx.fillStyle = p.scanned ? p.color : 'rgba(160, 180, 220, 0.7)';
    ctx.beginPath(); ctx.arc(cx + p.x * scale, cy + p.y * scale, p.scanned ? 4 : 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(120, 140, 180, 0.5)';
  ctx.beginPath(); ctx.arc(cx, cy, 1660 * scale, 0, Math.PI * 2); ctx.stroke();
  for (const s of game.sys.stations) {
    ctx.fillStyle = '#ffd479';
    ctx.fillRect(cx + s.x * scale - 3, cy + s.y * scale - 3, 6, 6);
  }
  for (const a of game.sys.anomalies) {
    if (!a.found) continue;
    ctx.fillStyle = '#ff9fe8';
    ctx.beginPath(); ctx.arc(cx + a.x * scale, cy + a.y * scale, 3, 0, Math.PI * 2); ctx.fill();
  }
  const ship = game.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 6, 0, Math.PI * 2); ctx.stroke();
}
