// Rendering: a small honest 3D projector over the heightfield. Terrain
// quads are painter-sorted far to near and fogged into the horizon; the
// Kestrel is drawn in frame from the chase camera, banked with the wing.

import { RUNWAY, TUNING } from './config.js';
import { clamp, wrapAngle } from './flight.js';

const rgbCache = new Map();
function rgb(hex) {
  let c = rgbCache.get(hex);
  if (!c) {
    c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    rgbCache.set(hex, c);
  }
  return c;
}
function shade(hex, f, fogRgb, fogT) {
  const c = rgb(hex);
  const r = c[0] * f + (fogRgb[0] - c[0] * f) * fogT;
  const g = c[1] * f + (fogRgb[1] - c[1] * f) * fogT;
  const b = c[2] * f + (fogRgb[2] - c[2] * f) * fogT;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function makeCamera(plane, W, H) {
  const cp = plane.pitch * 0.55 - 0.045;
  const fwd = [Math.sin(plane.heading) * Math.cos(cp), Math.sin(cp), -Math.cos(plane.heading) * Math.cos(cp)];
  const back = 40, up = 13.5;
  const pos = [
    plane.x - Math.sin(plane.heading) * back,
    plane.y + up - Math.sin(plane.pitch) * back * 0.6,
    plane.z + Math.cos(plane.heading) * back,
  ];
  let right = [fwd[2] * 0 - fwd[1] * 0, 0, 0];
  // right = fwd x worldUp, normalised (fwd is never vertical here)
  right = [-fwd[2], 0, fwd[0]];
  const rl = Math.hypot(right[0], right[2]) || 1;
  right = [right[0] / rl, 0, right[2] / rl];
  const upv = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  const focal = H * 0.98;
  return {
    pos, fwd, right, upv, focal,
    project(x, y, z) {
      const dx = x - pos[0], dy = y - pos[1], dz = z - pos[2];
      const cz = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      if (cz < 3) return null;
      const cx = dx * right[0] + dy * right[1] + dz * right[2];
      const cy = dx * upv[0] + dy * upv[1] + dz * upv[2];
      return { x: W / 2 + (cx / cz) * focal, y: H * 0.455 - (cy / cz) * focal, z: cz, s: focal / cz };
    },
  };
}

function drawSky(ctx, W, H, plane, pal, time) {
  const horizonY = H * (0.455 + Math.sin(plane.pitch * 0.55) * 0.55);
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY * 1.25, 10));
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(1, pal.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Sun, placed by its azimuth against the nose.
  const rel = wrapAngle(pal.sunAzimuth - plane.heading);
  if (Math.abs(rel) < 1.5) {
    const sx = W / 2 + Math.tan(rel) * H * 0.98;
    const sy = horizonY - pal.sunHeight * H * 0.85 + Math.sin(plane.pitch * 0.55) * H * 0.2;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, H * 0.42);
    glow.addColorStop(0, pal.sunGlow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - H * 0.42, sy - H * 0.42, H * 0.84, H * 0.84);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sx, sy, H * 0.032, 0, Math.PI * 2); ctx.fill();
  }

  // Far ridge silhouette, a noise skyline that pans with heading.
  ctx.fillStyle = pal.skyMid;
  ctx.globalAlpha = 0.34;
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 2);
  for (let sx = 0; sx <= W; sx += 14) {
    const az = plane.heading + (sx - W / 2) / (H * 0.98);
    const hgt = (Math.sin(az * 7.3) * 0.5 + Math.sin(az * 13.7 + 2) * 0.32 + Math.sin(az * 29 + 5) * 0.18);
    ctx.lineTo(sx, horizonY - H * 0.055 - Math.max(0, hgt) * H * 0.11);
  }
  ctx.lineTo(W, horizonY + 2);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
  return horizonY;
}

function drawTerrain(ctx, W, H, cam, world, plane, time) {
  const pal = world.mission.palette;
  const fogRgb = rgb(pal.horizon);
  const cell = 230, radius = 5200;
  const cx0 = Math.round(plane.x / cell) * cell;
  const cz0 = Math.round(plane.z / cell) * cell;
  const n = Math.ceil(radius / cell);
  const heights = new Map();
  const HAt = (ix, iz) => {
    const k = ix * 100000 + iz;
    let v = heights.get(k);
    if (v === undefined) { v = world.heightAt(cx0 + ix * cell, cz0 + iz * cell); heights.set(k, v); }
    return v;
  };
  const quads = [];
  for (let ix = -n; ix < n; ix++) {
    for (let iz = -n; iz < n; iz++) {
      const x = cx0 + ix * cell, z = cz0 + iz * cell;
      const dx = x - plane.x, dz = z - plane.z;
      const dist2 = dx * dx + dz * dz;
      if (dist2 > radius * radius) continue;
      const h00 = HAt(ix, iz), h10 = HAt(ix + 1, iz), h01 = HAt(ix, iz + 1), h11 = HAt(ix + 1, iz + 1);
      quads.push({ x, z, h00, h10, h01, h11, dist: Math.sqrt(dist2) });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  const sunDir = [Math.sin(pal.sunAzimuth), 0.75, -Math.cos(pal.sunAzimuth)];

  for (const q of quads) {
    const wl = world.waterLevel;
    const flat = (h) => Math.max(h, wl);
    const p00 = cam.project(q.x, flat(q.h00), q.z);
    const p10 = cam.project(q.x + cell, flat(q.h10), q.z);
    const p11 = cam.project(q.x + cell, flat(q.h11), q.z + cell);
    const p01 = cam.project(q.x, flat(q.h01), q.z + cell);
    if (!p00 || !p10 || !p11 || !p01) continue;
    if (Math.max(p00.x, p10.x, p11.x, p01.x) < -80 || Math.min(p00.x, p10.x, p11.x, p01.x) > W + 80) continue;
    if (Math.min(p00.y, p10.y, p11.y, p01.y) > H + 40) continue;

    const hAvg = (q.h00 + q.h10 + q.h01 + q.h11) / 4;
    const slope = Math.max(Math.abs(q.h10 - q.h00), Math.abs(q.h01 - q.h00)) / cell;
    let base;
    if (hAvg < wl + 1) {
      // Water with a sun glitter path: parcels near the sun azimuth sparkle.
      const sparkle = Math.sin(q.x * 0.05 + time * 2.2) * Math.sin(q.z * 0.043 - time * 1.7);
      base = sparkle > 0.72 ? pal.waterHi : pal.water;
    } else if (hAvg < wl + 9) base = '#d9c08a';
    else if (hAvg > world.mission.relief * 1.28 && slope > 0.16) base = pal.snow;
    else if (slope > 0.42 || hAvg > world.mission.relief * 1.05) base = pal.rock;
    else if (world.isForest(q.x, q.z, hAvg)) base = pal.forest;
    else base = world.fieldColour(q.x, q.z, pal);

    // Lambert-ish shading from the quad normal.
    const nx = (q.h00 - q.h10) / cell, nz = (q.h00 - q.h01) / cell;
    const nl = Math.hypot(nx, 1, nz);
    const lit = clamp(0.62 + ((nx * sunDir[0] + sunDir[1] + nz * sunDir[2]) / nl) * 0.5, 0.45, 1.18);
    const fogT = clamp((q.dist - 1500) / 4200, 0, 0.88);
    const grain = 0.90 + ((Math.sin(q.x * 12.9898 + q.z * 78.233) * 43758.5453) % 1 + 1) % 1 * 0.18;
    ctx.fillStyle = shade(base, lit * grain, fogRgb, fogT);
    ctx.beginPath();
    ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p01.x, p01.y);
    ctx.closePath(); ctx.fill();
    // Hairline stroke in the same colour hides seams between quads.
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.stroke();

    // Pine trees on near forest parcels.
    if (base === pal.forest && q.dist < 2100 && p00.s > 0.12) {
      ctx.fillStyle = shade(pal.forest, lit * 0.72, fogRgb, fogT);
      for (let t = 0; t < 3; t++) {
        const tx = q.x + ((t * 97 + q.x * 0.13) % cell + cell) % cell;
        const tz = q.z + ((t * 61 + q.z * 0.17) % cell + cell) % cell;
        const tp = cam.project(tx, world.heightAt(tx, tz), tz);
        if (!tp) continue;
        const th = 26 * tp.s, tw = 9 * tp.s;
        ctx.beginPath();
        ctx.moveTo(tp.x, tp.y - th); ctx.lineTo(tp.x - tw, tp.y); ctx.lineTo(tp.x + tw, tp.y);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function drawTown(ctx, cam, world, plane) {
  const pal = world.mission.palette;
  const fogRgb = rgb(pal.horizon);
  const roofs = ['#b8563e', '#8a5a44', '#c97a4e', '#7a6a8a', '#a84a3a'];
  const sorted = world.town
    .map((b) => ({ b, d: Math.hypot(b.x - plane.x, b.z - plane.z) }))
    .filter((e) => e.d < 6500)
    .sort((a, b2) => b2.d - a.d);
  for (const { b, d } of sorted) {
    const gy = Math.max(world.heightAt(b.x, b.z), world.waterLevel + 2);
    const c = [
      cam.project(b.x - b.w / 2, gy, b.z - b.d / 2), cam.project(b.x + b.w / 2, gy, b.z - b.d / 2),
      cam.project(b.x + b.w / 2, gy, b.z + b.d / 2), cam.project(b.x - b.w / 2, gy, b.z + b.d / 2),
    ];
    const t = [
      cam.project(b.x - b.w / 2, gy + b.h, b.z - b.d / 2), cam.project(b.x + b.w / 2, gy + b.h, b.z - b.d / 2),
      cam.project(b.x + b.w / 2, gy + b.h, b.z + b.d / 2), cam.project(b.x - b.w / 2, gy + b.h, b.z + b.d / 2),
    ];
    if (c.some((p) => !p) || t.some((p) => !p)) continue;
    const fogT = clamp((d - 1500) / 4200, 0, 0.85);
    ctx.fillStyle = shade(b.tone > 0.5 ? '#e8dcc4' : '#d8c8ae', 0.92, fogRgb, fogT);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      ctx.beginPath();
      ctx.moveTo(c[i].x, c[i].y); ctx.lineTo(c[j].x, c[j].y); ctx.lineTo(t[j].x, t[j].y); ctx.lineTo(t[i].x, t[i].y);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = shade(roofs[Math.floor(b.tone * roofs.length)], 1.05, fogRgb, fogT);
    ctx.beginPath();
    t.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
    // Lit windows at dusk read as a town coming home.
    if (pal.sunHeight < 0.16 && d < 2600) {
      ctx.fillStyle = 'rgba(255,205,120,0.9)';
      const mid = t[0];
      ctx.fillRect(mid.x - 2, mid.y + 4, 3, 3);
      ctx.fillRect(mid.x + 5, mid.y + 9, 3, 3);
    }
  }
}

function drawRunway(ctx, cam, world, time, finalPhase) {
  const pal = world.mission.palette;
  const fogRgb = rgb(pal.horizon);
  const fx = Math.sin(RUNWAY.heading), fz = -Math.cos(RUNWAY.heading);
  const rx = Math.cos(RUNWAY.heading), rz = Math.sin(RUNWAY.heading);
  const at = (along, across, y = RUNWAY.elevation + 0.6) =>
    cam.project(RUNWAY.x + fx * along + rx * across, y, RUNWAY.z + fz * along + rz * across);
  const poly = (pts, fill) => {
    if (pts.some((p) => !p)) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath(); ctx.fill();
  };
  const L = RUNWAY.length / 2, Wd = RUNWAY.width / 2;
  const dist = Math.hypot(RUNWAY.x - cam.pos[0], RUNWAY.z - cam.pos[2]);
  const fogT = clamp((dist - 1500) / 4200, 0, 0.8);
  // Apron, strip, then markings.
  poly([at(-L - 90, -Wd - 70), at(L + 90, -Wd - 70), at(L + 90, Wd + 70), at(-L - 90, Wd + 70)], shade('#9aa0a4', 0.9, fogRgb, fogT));
  poly([at(-L, -Wd), at(L, -Wd), at(L, Wd), at(-L, Wd)], shade('#3c4148', 1, fogRgb, fogT));
  poly([at(-L, -Wd), at(L, -Wd), at(L, -Wd + 2.4), at(-L, -Wd + 2.4)], shade('#f2f2ee', 1, fogRgb, fogT));
  poly([at(-L, Wd - 2.4), at(L, Wd - 2.4), at(L, Wd), at(-L, Wd)], shade('#f2f2ee', 1, fogRgb, fogT));
  for (let a = -L + 130; a < L - 60; a += 120) {
    poly([at(a, -1.6), at(a + 62, -1.6), at(a + 62, 1.6), at(a, 1.6)], shade('#ffffff', 1, fogRgb, fogT));
  }
  // Threshold piano keys.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    poly([at(-L + 14, i * 8 - 2.2), at(-L + 78, i * 8 - 2.2), at(-L + 78, i * 8 + 2.2), at(-L + 14, i * 8 + 2.2)],
      shade('#ffffff', 1, fogRgb, fogT));
  }
  // Touchdown zone bars.
  for (const a of [-L + 210, -L + 330]) {
    poly([at(a, -13), at(a + 46, -13), at(a + 46, -7), at(a, -7)], shade('#ffffff', 0.95, fogRgb, fogT));
    poly([at(a, 7), at(a + 46, 7), at(a + 46, 13), at(a, 13)], shade('#ffffff', 0.95, fogRgb, fogT));
  }
  // Edge lights and approach sequenced flashers.
  const blink = (time * 1.4) % 1;
  for (let a = -L; a <= L; a += 110) {
    for (const side of [-Wd - 4, Wd + 4]) {
      const p = at(a, side, RUNWAY.elevation + 2.2);
      if (!p) continue;
      ctx.fillStyle = 'rgba(255,230,160,0.95)';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, 2.6 * p.s), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 1; i <= 7; i++) {
    const p = at(-L - i * 130, 0, RUNWAY.elevation + 3);
    if (!p) continue;
    const on = Math.abs(blink - i / 8) < 0.09;
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, (on ? 4.4 : 2.4) * p.s), 0, Math.PI * 2); ctx.fill();
  }
  // PAPI: two white, two red when on the glidepath.
  if (finalPhase) {
    for (let i = 0; i < 4; i++) {
      const p = at(-L + 260, -Wd - 16 - i * 7, RUNWAY.elevation + 2.4);
      if (!p) continue;
      ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4a3a';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 3.4 * p.s), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawRings(ctx, cam, world, nextIndex, time) {
  const rings = world.rings;
  const order = rings.map((r, i) => ({ r, i, d: Math.hypot(r.x - cam.pos[0], r.z - cam.pos[2]) }))
    .sort((a, b) => b.d - a.d);
  for (const { r, i } of order) {
    if (r.taken) continue;
    const rx = Math.cos(r.heading), rz = Math.sin(r.heading);
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const p = cam.project(
        r.x + rx * Math.cos(a) * TUNING.ringRadius,
        r.y + Math.sin(a) * TUNING.ringRadius,
        r.z + rz * Math.cos(a) * TUNING.ringRadius,
      );
      if (!p) { pts.length = 0; break; }
      pts.push(p);
    }
    if (!pts.length) continue;
    const isNext = i === nextIndex;
    const pulse = isNext ? 0.72 + Math.sin(time * 4.2) * 0.28 : 0.34;
    const width = Math.max(2, 5.2 * pts[0].s * 8);
    ctx.lineCap = 'round';
    ctx.strokeStyle = isNext ? `rgba(255,176,32,${0.30 * pulse})` : 'rgba(64,220,255,0.14)';
    ctx.lineWidth = width * 2.6;
    ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    ctx.strokeStyle = isNext ? `rgba(255,196,48,${pulse})` : 'rgba(96,224,255,0.5)';
    ctx.lineWidth = width;
    ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, width * 0.32);
    ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
    if (isNext) {
      // Chevrons at the top of the gate point the way through.
      const top = pts[10], bob = Math.sin(time * 4.2) * 4;
      ctx.fillStyle = 'rgba(255,210,80,0.95)';
      const s = Math.min(30, Math.max(8, 90 * top.s));
      ctx.beginPath();
      ctx.moveTo(top.x - s, top.y - s * 1.5 + bob);
      ctx.lineTo(top.x, top.y - s * 0.55 + bob);
      ctx.lineTo(top.x + s, top.y - s * 1.5 + bob);
      ctx.lineTo(top.x + s, top.y - s * 1.05 + bob);
      ctx.lineTo(top.x, top.y - s * 0.12 + bob);
      ctx.lineTo(top.x - s, top.y - s * 1.05 + bob);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawClouds(ctx, W, H, cam, world, plane, time) {
  const pal = world.mission.palette;
  const list = world.clouds
    .map((c) => {
      // Recycle clouds in a 16 km box around the plane.
      let x = c.x, z = c.z;
      x += ((plane.x - x + 8000) % 16000 + 16000) % 16000 - 8000 + (time * 6) % 16000 * 0;
      z += ((plane.z - z + 8000) % 16000 + 16000) % 16000 - 8000;
      return { c, x, z, d: Math.hypot(x - plane.x, z - plane.z) };
    })
    .filter((e) => e.d > 900 && e.d < 8500 && e.c.y > plane.y - 60)
    .sort((a, b) => b.d - a.d);
  for (const { c, x, z } of list) {
    const base = cam.project(x, c.y, z);
    if (!base || base.x < -W * 0.4 || base.x > W * 1.4 || base.y < -H * 0.4 || base.y > H * 0.58) continue;
    for (let i = 0; i < c.puffs; i++) {
      const off = (i - c.puffs / 2) * c.r * 0.42;
      const px = base.x + off * base.s * 1.25;
      const py = base.y + Math.sin(c.seed + i * 1.7) * c.r * 0.10 * base.s * 1.25;
      const pr = c.r * (0.30 + 0.13 * Math.sin(c.seed * 3 + i * 2.3)) * base.s * 1.25;
      if (pr < 2 || pr > H * 0.15) continue;
      ctx.fillStyle = pal.cloudShade;
      ctx.beginPath(); ctx.ellipse(px, py + pr * 0.22, pr, pr * 0.52, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.cloud;
      ctx.beginPath(); ctx.ellipse(px, py, pr, pr * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// The Kestrel, from the chase camera: swept wing, twin tail fins, lit
// canopy, engine glow that follows the throttle, nav lights and strobe.
export function drawAircraft(ctx, W, H, plane, time) {
  const cx = W / 2, cy = H * 0.635;
  const s = H / 900;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.82);
  ctx.scale(s, s);

  // Contrail / exhaust shimmer behind the jet pipe.
  const glow = ctx.createRadialGradient(0, 26, 2, 0, 26, 90);
  glow.addColorStop(0, `rgba(255,${170 + plane.throttle * 60 | 0},80,${0.35 + plane.throttle * 0.45})`);
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.ellipse(0, 34, 34 + plane.throttle * 26, 66, 0, 0, Math.PI * 2); ctx.fill();

  const hull = '#e8ecf2', shadeC = '#b9c4d4', accent = '#e8542e', dark = '#2c3542';
  const wing = (dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * 18, -6);
    ctx.lineTo(dir * 238, 44);           // swept leading edge to the tip
    ctx.lineTo(dir * 244, 62);
    ctx.lineTo(dir * 120, 58);
    ctx.lineTo(dir * 26, 34);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -10, 0, 64);
    g.addColorStop(0, hull); g.addColorStop(1, shadeC);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(40,52,70,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
    // Orange tip band and aileron line.
    ctx.beginPath();
    ctx.moveTo(dir * 196, 33); ctx.lineTo(dir * 238, 44); ctx.lineTo(dir * 244, 62); ctx.lineTo(dir * 200, 58);
    ctx.closePath(); ctx.fillStyle = accent; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dir * 60, 40); ctx.lineTo(dir * 190, 52);
    ctx.strokeStyle = 'rgba(40,52,70,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // Underwing store: a drop tank on each side.
    ctx.beginPath(); ctx.ellipse(dir * 118, 62, 30, 9, dir * 0.06, 0, Math.PI * 2);
    ctx.fillStyle = shadeC; ctx.fill(); ctx.strokeStyle = 'rgba(40,52,70,0.4)'; ctx.stroke();
  };
  wing(-1); wing(1);

  // Tailplane.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 10, 40); ctx.lineTo(dir * 96, 66); ctx.lineTo(dir * 98, 78); ctx.lineTo(dir * 14, 62);
    ctx.closePath(); ctx.fillStyle = shadeC; ctx.fill();
    ctx.strokeStyle = 'rgba(40,52,70,0.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // Twin fins.
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 26, 44); ctx.lineTo(dir * 34, -34); ctx.lineTo(dir * 52, -30); ctx.lineTo(dir * 50, 46);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -34, 0, 46);
    g.addColorStop(0, accent); g.addColorStop(0.45, hull); g.addColorStop(1, shadeC);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(40,52,70,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // Fuselage, seen from behind and slightly above.
  const fg = ctx.createLinearGradient(-34, 0, 34, 0);
  fg.addColorStop(0, shadeC); fg.addColorStop(0.5, hull); fg.addColorStop(1, shadeC);
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(20, -96, 30, -40, 30, 18);
  ctx.bezierCurveTo(30, 52, 18, 66, 0, 68);
  ctx.bezierCurveTo(-18, 66, -30, 52, -30, 18);
  ctx.bezierCurveTo(-30, -40, -20, -96, 0, -118);
  ctx.closePath(); ctx.fillStyle = fg; ctx.fill();
  ctx.strokeStyle = 'rgba(40,52,70,0.5)'; ctx.lineWidth = 1.8; ctx.stroke();
  // Spine stripe.
  ctx.beginPath();
  ctx.moveTo(0, -112); ctx.bezierCurveTo(7, -70, 8, -10, 6, 40); ctx.lineTo(-6, 40);
  ctx.bezierCurveTo(-8, -10, -7, -70, 0, -112);
  ctx.closePath(); ctx.fillStyle = accent; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
  // Canopy with sky reflection and a pilot silhouette.
  const cg = ctx.createLinearGradient(0, -104, 0, -34);
  cg.addColorStop(0, '#bfe6ff'); cg.addColorStop(0.55, '#3a6ea8'); cg.addColorStop(1, '#16283e');
  ctx.beginPath(); ctx.ellipse(0, -68, 15.5, 37, 0, 0, Math.PI * 2);
  ctx.fillStyle = cg; ctx.fill();
  ctx.strokeStyle = 'rgba(20,32,48,0.8)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = 'rgba(16,24,36,0.85)';
  ctx.beginPath(); ctx.arc(0, -58, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -42, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-5.5, -84, 4, 15, 0.25, 0, Math.PI * 2); ctx.fill();
  // Jet pipe.
  ctx.beginPath(); ctx.ellipse(0, 58, 13, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = dark; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 58, 8.5, 5.6, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255,${150 + plane.throttle * 80 | 0},70,${0.55 + plane.throttle * 0.45})`; ctx.fill();

  // Nav lights: red left, green right, white strobe double-flash.
  const strobe = (time % 1.1) < 0.05 || ((time + 0.14) % 1.1) < 0.05;
  const lamp = (x, y, colour, r) => {
    const g2 = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g2.addColorStop(0, colour); g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.arc(x, y, r * 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
  };
  lamp(-242, 54, 'rgba(255,60,50,0.95)', 5);
  lamp(242, 54, 'rgba(60,255,120,0.95)', 5);
  if (strobe) lamp(0, 66, 'rgba(255,255,255,0.95)', 5.5);
  ctx.restore();
}

export function drawScene(ctx, W, H, state) {
  const { world, plane, time, nextRing, particles } = state;
  const pal = world.mission.palette;
  drawSky(ctx, W, H, plane, pal, time);
  const cam = makeCamera(plane, W, H);
  drawTerrain(ctx, W, H, cam, world, plane, time);
  drawTown(ctx, cam, world, plane);
  drawRunway(ctx, cam, world, time, nextRing >= world.rings.length);
  drawRings(ctx, cam, world, nextRing, time);

  // Wingtip vapour trails.
  for (const pt of particles) {
    const p = cam.project(pt.x, pt.y, pt.z);
    if (!p) continue;
    ctx.fillStyle = `rgba(255,255,255,${pt.life * 0.30})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, pt.r * p.s), 0, Math.PI * 2); ctx.fill();
  }

  drawClouds(ctx, W, H, cam, world, plane, time);
  drawAircraft(ctx, W, H, plane, time);
  return cam;
}
