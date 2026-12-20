// Cockpit glass and the lit instrument panel: heading, speed and altitude
// tapes, an attitude ball that rolls with the wing, round dials with
// needles, throttle and fuel bars, a moving-map inset and the objective
// marker that walks you to the next gate.

import { RUNWAY } from './config.js';
import { clamp, wrapAngle } from './flight.js';

const INK = '#dff4ff';
const DIM = 'rgba(190,225,255,0.72)';
const AMBER = '#ffc44d';
const PANEL = 'rgba(10,18,30,0.78)';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
}

function headingDeg(plane) {
  return ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
}

function drawHeadingTape(ctx, W, plane) {
  const w = Math.min(520, W * 0.44), x = W / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 44, 10);
  const hdg = headingDeg(plane);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 36, 8); ctx.clip();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let d = -60; d <= 60; d += 5) {
    const deg = ((Math.round(hdg / 5) * 5 + d) % 360 + 360) % 360;
    const px = W / 2 + (d - (hdg % 5)) * (w / 110);
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(px, y + 30); ctx.lineTo(px, y + (major ? 18 : 24)); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[deg] || String(deg / 10).padStart(2, '0');
      ctx.fillStyle = deg % 90 === 0 ? AMBER : INK;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(label, px, y + 12);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, y + 44); ctx.lineTo(W / 2 + 8, y + 44); ctx.lineTo(W / 2, y + 34);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 17px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(`${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, y + 58);
}

function drawTape(ctx, x, y, h, value, step, label, unit, colour, fmt) {
  panel(ctx, x, y, 86, h, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, 80, h - 6, 8); ctx.clip();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const pxPer = h / (step * 6);
  const base = Math.round(value / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const py = y + h / 2 - (v - value) * pxPer;
    ctx.strokeStyle = DIM; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 10, py); ctx.lineTo(x + 24, py); ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '600 14px ui-monospace, monospace';
    ctx.fillText(fmt(v), x + 54, py);
  }
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 6, y + h / 2 - 16, 74, 32, 7); ctx.fill();
  ctx.fillStyle = '#0a1420';
  ctx.font = '800 19px ui-monospace, monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(fmt(Math.round(value)), x + 43, y + h / 2 + 1);
  ctx.fillStyle = DIM; ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(`${label} ${unit}`, x + 43, y - 12);
}

function dial(ctx, cx, cy, r, frac, label, valueText, colour) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1826'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(140,210,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r - 13 : r - 9;
    ctx.strokeStyle = INK; ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = colour; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(a) * r * 0.18, cy - Math.sin(a) * r * 0.18);
  ctx.lineTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10));
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#e8f6ff'; ctx.fill();
  ctx.fillStyle = DIM; ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + r * 0.52);
  ctx.fillStyle = INK; ctx.font = '800 14px ui-monospace, monospace';
  ctx.fillText(valueText, cx, cy + r * 0.78);
}

function attitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll);
  const pitchPx = clamp(plane.pitch, -0.7, 0.7) * r * 1.15;
  const sky = ctx.createLinearGradient(0, -r, 0, pitchPx);
  sky.addColorStop(0, '#3a7bd5'); sky.addColorStop(1, '#9fd0f2');
  ctx.fillStyle = sky; ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 1.6 + pitchPx);
  const gnd = ctx.createLinearGradient(0, pitchPx, 0, r);
  gnd.addColorStop(0, '#8a6a44'); gnd.addColorStop(1, '#5e4630');
  ctx.fillStyle = gnd; ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-r * 1.6, pitchPx - 1.2, r * 3.2, 2.4);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
  for (const d of [-20, -10, 10, 20]) {
    const yy = pitchPx - d * r * 0.033;
    const wLine = (Math.abs(d) === 10 ? 0.34 : 0.2) * r;
    ctx.beginPath(); ctx.moveTo(-wLine, yy); ctx.lineTo(wLine, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(140,210,255,0.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx - r * 0.2, cy + r * 0.12);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.2, cy + r * 0.12);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
  // Bank pointer.
  const ba = -Math.PI / 2 + plane.roll;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(ba) * (r - 2), cy + Math.sin(ba) * (r - 2));
  ctx.lineTo(cx + Math.cos(ba + 0.09) * (r - 11), cy + Math.sin(ba + 0.09) * (r - 11));
  ctx.lineTo(cx + Math.cos(ba - 0.09) * (r - 11), cy + Math.sin(ba - 0.09) * (r - 11));
  ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
}

function bar(ctx, x, y, w, frac, label, colour) {
  ctx.fillStyle = DIM; ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + 7);
  ctx.beginPath(); ctx.roundRect(x + 52, y, w, 14, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + 52, y, Math.max(4, w * clamp(frac, 0, 1)), 14, 6);
  ctx.fillStyle = colour; ctx.fill();
}

function minimap(ctx, x, y, size, state) {
  const { world, plane, nextRing } = state;
  panel(ctx, x, y, size, size, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 10); ctx.clip();
  ctx.fillStyle = '#12263c'; ctx.fillRect(x, y, size, size);
  const scale = size / 11500;
  const mx = (wx) => x + size / 2 + (wx - plane.x) * scale;
  const my = (wz) => y + size / 2 + (wz - plane.z) * scale;
  // River.
  ctx.strokeStyle = 'rgba(90,180,240,0.8)'; ctx.lineWidth = 3; ctx.beginPath();
  for (let wx = plane.x - 6000; wx <= plane.x + 6000; wx += 400) {
    const px = mx(wx), py = my(world.riverZ(wx));
    if (wx === plane.x - 6000) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Course line through remaining gates to the runway.
  ctx.strokeStyle = 'rgba(255,196,77,0.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]);
  ctx.beginPath(); ctx.moveTo(mx(plane.x), my(plane.z));
  world.rings.forEach((r, i) => { if (i >= nextRing) ctx.lineTo(mx(r.x), my(r.z)); });
  ctx.lineTo(mx(RUNWAY.x), my(RUNWAY.z));
  ctx.stroke(); ctx.setLineDash([]);
  world.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(mx(r.x), my(r.z), i === nextRing ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = r.taken ? '#52e08a' : i === nextRing ? AMBER : '#5ad8ff';
    ctx.fill();
  });
  // Runway.
  ctx.save();
  ctx.translate(mx(RUNWAY.x), my(RUNWAY.z));
  ctx.rotate(RUNWAY.heading - Math.PI / 2 + Math.PI / 2);
  ctx.fillStyle = '#e8f2ff'; ctx.fillRect(-16, -3, 32, 6);
  ctx.restore();
  // Own ship.
  ctx.save();
  ctx.translate(mx(plane.x), my(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = DIM; ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('MAP · N ↑', x + 10, y + 13);
}

export function drawHud(ctx, W, H, state, marker) {
  const { plane, world, score, combo, elapsed, nextRing, message, messageT } = state;
  const knots = plane.speed * 1.944;
  const feet = plane.y * 3.281;

  drawHeadingTape(ctx, W, plane);
  drawTape(ctx, 18, H * 0.30, H * 0.34, knots, 20, 'SPEED', 'KT', '#52e08a', (v) => String(v));
  drawTape(ctx, W - 104, H * 0.30, H * 0.34, feet, 200, 'ALT', 'FT', '#5ad8ff', (v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));

  // Top-left mission card.
  panel(ctx, 18, 14, 348, 86, 12);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = AMBER; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(world.mission.name.toUpperCase(), 34, 36);
  ctx.fillStyle = INK; ctx.font = '700 16px ui-monospace, monospace';
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  ctx.fillText(`SCORE ${score}`, 34, 62);
  ctx.fillStyle = DIM; ctx.font = '600 14px ui-monospace, monospace';
  ctx.fillText(`TIME ${mm}:${ss}`, 170, 62);
  // Gate pips.
  world.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(42 + i * 26, 84, 7, 0, Math.PI * 2);
    ctx.fillStyle = r.taken ? '#52e08a' : i === nextRing ? AMBER : 'rgba(140,200,255,0.35)';
    ctx.fill();
    if (i === nextRing) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke(); }
  });
  if (combo > 1) {
    ctx.fillStyle = AMBER; ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`COMBO ×${combo}`, 34 + world.rings.length * 26 + 8, 84);
  }

  minimap(ctx, W - 196, 14, 178, state);

  // Objective marker, clamped to the screen edge with a distance readout.
  if (marker) {
    const mx = clamp(marker.x, 70, W - 70);
    const my = clamp(marker.y, 110, H - 210);
    const off = Math.abs(mx - marker.x) > 2 || Math.abs(my - marker.y) > 2;
    ctx.save();
    ctx.translate(mx, my);
    if (off) ctx.rotate(Math.atan2(marker.y - my, marker.x - mx) + Math.PI / 2);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(8, -12); ctx.lineTo(-8, -12); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = INK; ctx.font = '800 14px ui-monospace, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(marker.label, mx, my + 34);
  }

  // Bottom instrument panel.
  const pw = Math.min(880, W * 0.92), ph = 138;
  const px = W / 2 - pw / 2, py = H - ph - 14;
  const grad = ctx.createLinearGradient(0, py, 0, py + ph);
  grad.addColorStop(0, 'rgba(22,34,52,0.92)');
  grad.addColorStop(1, 'rgba(8,14,24,0.94)');
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 18);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Panel screws and backlight strip.
  ctx.fillStyle = 'rgba(255,210,130,0.85)';
  ctx.fillRect(px + 18, py + 7, pw - 36, 2.4);
  for (const [sx, sy] of [[px + 14, py + 14], [px + pw - 14, py + 14], [px + 14, py + ph - 14], [px + pw - 14, py + ph - 14]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = '#5a6c80'; ctx.fill();
  }
  const cy = py + ph / 2 + 6, r = 52;
  dial(ctx, px + 92, cy, r, knots / 340, 'AIRSPEED KT', String(Math.round(knots)), '#52e08a');
  attitude(ctx, px + 232, cy, r + 4, plane);
  dial(ctx, px + 372, cy, r, (feet % 1000) / 1000, 'ALTIMETER FT', String(Math.round(feet)), '#5ad8ff');
  dial(ctx, px + 512, cy, r, clamp(0.5 + plane.verticalSpeed * 3.281 / 4000, 0, 1), 'VERT SPEED', `${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed * 197)}`, '#c792ff');
  const bx = px + 596, bw = pw - 596 - 118;
  bar(ctx, bx, py + 34, bw, plane.throttle, 'THR', AMBER);
  bar(ctx, bx, py + 62, bw, plane.fuel / 420, 'FUEL', plane.fuel < 70 ? '#ff5a4a' : '#52e08a');
  bar(ctx, bx, py + 90, bw, 1 - plane.damage, 'HULL', plane.damage > 0.6 ? '#ff5a4a' : '#5ad8ff');
  ctx.fillStyle = DIM; ctx.font = '600 11.5px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('W/S throttle · mouse / ←→↑↓ steer', bx, py + 122);

  if (plane.stalled) {
    ctx.fillStyle = `rgba(255,70,50,${0.75 + Math.sin(state.time * 10) * 0.25})`;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚠ STALL — NOSE DOWN, ADD POWER', W / 2, H * 0.24);
  }
  if (message && messageT > 0) {
    ctx.globalAlpha = clamp(messageT, 0, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 12;
    ctx.fillText(message, W / 2, H * 0.30);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

export function objectiveMarker(cam, state) {
  const { world, plane, nextRing } = state;
  const target = nextRing < world.rings.length
    ? world.rings[nextRing]
    : { x: RUNWAY.x - 500, y: RUNWAY.elevation + 60, z: RUNWAY.z };
  const p = cam.project(target.x, target.y, target.z);
  const dist = Math.hypot(target.x - plane.x, target.y - plane.y, target.z - plane.z);
  const label = nextRing < world.rings.length
    ? `GATE ${nextRing + 1} · ${(dist / 1000).toFixed(1)} km`
    : `RUNWAY 09 · ${(dist / 1000).toFixed(1)} km`;
  if (p) return { x: p.x, y: p.y, label };
  // Behind us: point to the side the turn lies.
  const bearing = Math.atan2(target.x - plane.x, -(target.z - plane.z));
  const rel = wrapAngle(bearing - plane.heading);
  return { x: rel > 0 ? 1e5 : -1e5, y: 300, label };
}
