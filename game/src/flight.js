// Flight model: arcade-honest. Throttle sets thrust, pitch trades speed
// for height, bank turns the nose, and below stall speed the wing lets go
// and the nose drops until speed returns. Wind pushes, gusts roll you.

import { TUNING } from './config.js';

export function newPlane(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading, pitch: 0, roll: 0,
    speed: 92, throttle: TUNING.cruiseThrottle,
    verticalSpeed: 0, stalled: false, onGround: false,
    fuel: TUNING.fuelSeconds, damage: 0,
  };
}

// controls: { pitch: -1..1 (pull up positive), roll: -1..1, throttleDelta }
export function stepFlight(p, controls, dt, wind, time) {
  p.throttle = clamp(p.throttle + controls.throttleDelta * dt * 0.55, 0, 1);

  const authority = clamp(p.speed / 95, 0.35, 1.25);
  const targetRoll = controls.roll * 1.05;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.4);
  // Gusts: a slow sine swell plus a sharper chop, stronger in the canyon.
  const gust = Math.sin(time * 0.9 + p.x * 0.001) * 0.05 + Math.sin(time * 3.7) * 0.02;
  p.heading += Math.sin(p.roll) * TUNING.turnRate * authority * dt + gust * wind * 0.004 * dt;

  p.stalled = p.speed < TUNING.minSpeed && !p.onGround;
  const pitchInput = p.stalled ? -0.55 : controls.pitch;
  p.pitch += (pitchInput * 0.52 - p.pitch) * Math.min(1, dt * 2.6);
  p.pitch = clamp(p.pitch, -0.72, 0.62);

  const thrust = p.throttle * 34;
  const drag = 0.0016 * p.speed * p.speed + Math.abs(p.roll) * 3.2;
  p.speed += (thrust - drag - Math.sin(p.pitch) * TUNING.gravityPull) * dt;
  p.speed = clamp(p.speed, 18, 190);

  const fx = Math.sin(p.heading) * Math.cos(p.pitch);
  const fz = -Math.cos(p.heading) * Math.cos(p.pitch);
  const fy = Math.sin(p.pitch) + (p.stalled ? -0.34 : 0);
  p.x += (fx * p.speed + wind * 0.6) * dt;
  p.z += fz * p.speed * dt;
  p.verticalSpeed = fy * p.speed;
  p.y += p.verticalSpeed * dt;
  if (p.y > 1900) { p.y = 1900; p.pitch = Math.min(p.pitch, 0); }

  if (!p.onGround && p.throttle > 0.02) p.fuel = Math.max(0, p.fuel - dt * (0.55 + p.throttle));
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);
  return p;
}

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
