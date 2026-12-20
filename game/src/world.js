// The country: a deterministic heightfield with a river valley, patchwork
// fields, forested slopes, a small town and the home runway flattened into
// it. Same seed, same country, every flight — no assets, no network.

import { RUNWAY } from './config.js';

function hash(ix, iz, seed) {
  let h = (ix * 374761393 + iz * 668265263 + seed * 2246822519) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, seed), b = hash(ix + 1, iz, seed);
  const c = hash(ix, iz + 1, seed), d = hash(ix + 1, iz + 1, seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

export function makeWorld(mission) {
  const { seed, relief, waterLevel } = mission;

  // A river that meanders east across the whole map; the valley floor
  // follows it, hills rise away from it.
  const riverZ = (x) => Math.sin(x * 0.00042 + seed) * 1500 + Math.sin(x * 0.0011 + seed * 2) * 420;

  function rawHeight(x, z) {
    const valley = Math.min(1, Math.abs(z - riverZ(x)) / 2600);
    let h = 0, amp = 1, freq = 1 / 2400;
    for (let o = 0; o < 4; o++) {
      h += smoothNoise(x * freq + o * 17.3, z * freq - o * 9.1, seed + o) * amp;
      amp *= 0.48; freq *= 2.15;
    }
    h /= 1.85;
    // Ridge sharpening so the high country reads as mountains, not dunes.
    const ridge = Math.pow(Math.max(0, h - 0.42) / 0.58, 1.6);
    const riverCarve = Math.exp(-Math.pow((z - riverZ(x)) / 210, 2)) * 34;
    return 16 + valley * valley * relief * (0.35 + ridge * 1.7) + h * 78 - riverCarve;
  }

  function heightAt(x, z) {
    let h = rawHeight(x, z);
    // Flatten a generous apron around the runway and blend to its elevation.
    const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
    const along = dx * Math.sin(RUNWAY.heading) - dz * Math.cos(RUNWAY.heading);
    const across = dx * Math.cos(RUNWAY.heading) + dz * Math.sin(RUNWAY.heading);
    const d = Math.max(Math.abs(along) - RUNWAY.length / 2, Math.abs(across) - RUNWAY.width);
    if (d < 900) {
      const t = Math.max(0, Math.min(1, (d + 260) / 900));
      const s = t * t * (3 - 2 * t);
      h = RUNWAY.elevation + (h - RUNWAY.elevation) * s;
    }
    return h;
  }

  // Patchwork field colour per 420 m parcel, stable per parcel.
  function fieldColour(x, z, palette) {
    const ix = Math.floor(x / 270), iz = Math.floor(z / 270);
    return palette.fields[Math.floor(hash(ix, iz, seed + 99) * palette.fields.length)];
  }

  function isForest(x, z, h) {
    if (h < waterLevel + 26 || h > relief * 0.95) return false;
    return smoothNoise(x / 900 + 40, z / 900 - 25, seed + 7) > 0.58;
  }

  // The town: a cluster of rooftops by the river bend, placed once.
  const town = [];
  {
    let s = seed * 7919;
    const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 0) % 10000) / 10000; };
    const cx = 4300, cz = riverZ(4300) + 620;
    for (let i = 0; i < 90; i++) {
      const x = cx + (rnd() - 0.5) * 1300, z = cz + (rnd() - 0.5) * 900;
      town.push({ x, z, w: 26 + rnd() * 34, d: 22 + rnd() * 30, h: 14 + rnd() * 42, tone: rnd() });
    }
  }

  // Clouds: soft billboards drifting slowly east, recycled around the plane.
  const clouds = [];
  {
    let s = seed * 104729;
    const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 0) % 10000) / 10000; };
    for (let i = 0; i < 46; i++) {
      clouds.push({
        x: (rnd() - 0.5) * 16000, z: (rnd() - 0.5) * 16000,
        y: 780 + rnd() * 520, r: 340 + rnd() * 620, puffs: 4 + Math.floor(rnd() * 4), seed: rnd() * 10,
      });
    }
  }

  const rings = mission.rings.map(([x, y, z], i) => {
    const next = mission.rings[i + 1] || [RUNWAY.x - 900, 150, RUNWAY.z];
    return { x, y, z, heading: Math.atan2(next[0] - x, -(next[2] - z)), taken: false };
  });

  return { mission, heightAt, fieldColour, isForest, riverZ, town, clouds, rings, waterLevel };
}
