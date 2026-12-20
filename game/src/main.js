// SKYWARD — Dawn Patrol. Fly the Kestrel through every glowing gate over
// real country — valley, canyon or dusk coast — then land on Runway 09.
// Mouse or arrows steer, W/S throttle, Space brakes. Original game,
// original art, synthesised sound, no network, no assets.

import { MISSIONS, RUNWAY, START, TUNING } from './config.js';
import { makeWorld } from './world.js';
import { newPlane, stepFlight, clamp, wrapAngle } from './flight.js';
import { drawScene } from './render.js';
import { drawHud, objectiveMarker } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = makeInput(canvas);
const audio = makeAudio();

let W = 0, H = 0;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 1.6);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  mode: 'menu',           // menu | flying | paused | ended
  missionIndex: 0,
  world: makeWorld(MISSIONS[0]),
  plane: newPlane(START),
  nextRing: 0,
  score: 0, combo: 1, comboTimer: 0,
  elapsed: 0, time: 0,
  message: '', messageT: 0,
  particles: [],
  result: null,
  stallBeep: 0,
  menuCards: [],
};
state.plane.x = 600; state.plane.y = 420; state.plane.z = -900;

function say(text) { status.textContent = text; }
function flash(text) { state.message = text; state.messageT = 2.2; say(text); }

function startMission(index) {
  state.missionIndex = index;
  state.world = makeWorld(MISSIONS[index]);
  state.plane = newPlane(START);
  state.nextRing = 0;
  state.score = 0; state.combo = 1; state.comboTimer = 0;
  state.elapsed = 0; state.result = null; state.particles = [];
  state.mode = 'flying';
  audio.start();
  flash(`${MISSIONS[index].name} — gate 1 ahead`);
}

function endFlight(kind, detail) {
  const p = state.plane;
  const fuelBonus = kind === 'landed' ? Math.round(p.fuel * 2) : 0;
  const hullBonus = kind === 'landed' ? Math.round((1 - p.damage) * 800) : 0;
  state.score += fuelBonus + hullBonus;
  const gates = state.world.rings.filter((r) => r.taken).length;
  const grade = kind !== 'landed' ? '—'
    : state.score > 9000 ? 'S' : state.score > 7000 ? 'A' : state.score > 5000 ? 'B' : 'C';
  state.result = { kind, detail, fuelBonus, hullBonus, gates, grade };
  state.mode = 'ended';
  if (kind === 'landed') audio.touchdown(p.damage < 0.25); else audio.crash();
  say(detail);
}

// Screenshot scenes: the game's own renderer, posed at the moments the
// brief asks to see — chase view, lit instruments, gate and runway ahead.
function poseShot(name) {
  const poses = {
    cover:   { mission: 0, x: 1420, y: 335, z: -330, heading: 1.10, pitch: 0.03, roll: -0.34, throttle: 0.82, speed: 118, taken: 1, score: 1250 },
    canyon:  { mission: 1, x: 2480, y: 255, z: 470, heading: 1.18, pitch: -0.02, roll: 0.42, throttle: 0.74, speed: 104, taken: 2, score: 2600 },
    landing: { mission: 0, x: RUNWAY.x - 2050, y: 205, z: RUNWAY.z + 60, heading: Math.PI / 2, pitch: -0.055, roll: 0.05, throttle: 0.34, speed: 66, taken: 99, score: 7400 },
    dusk:    { mission: 2, x: 2620, y: 395, z: 1120, heading: 2.02, pitch: 0.05, roll: 0.38, throttle: 0.8, speed: 122, taken: 2, score: 3100 },
  };
  const pose = poses[name] || poses.cover;
  state.missionIndex = pose.mission;
  state.world = makeWorld(MISSIONS[pose.mission]);
  state.plane = newPlane(START);
  Object.assign(state.plane, pose);
  state.world.rings.forEach((r, i) => { r.taken = i < pose.taken; });
  state.nextRing = Math.min(pose.taken, state.world.rings.length);
  state.score = pose.score;
  state.combo = 3;
  state.elapsed = 96;
  state.mode = 'shot';
  // Wingtip vapour already streaming.
  for (let i = 0; i < 60; i++) {
    const back = i * 14;
    state.particles.push({
      x: pose.x - Math.sin(pose.heading) * back + (i % 2 ? 26 : -26) * Math.cos(pose.heading),
      y: pose.y - 2 - i * 0.35,
      z: pose.z + Math.cos(pose.heading) * back + (i % 2 ? 26 : -26) * Math.sin(pose.heading),
      r: 3 + i * 0.22, life: 1 - i / 70,
    });
  }
}
if (shot) poseShot(shot);

function checkGate() {
  const { world, plane } = state;
  if (state.nextRing >= world.rings.length) return;
  const ring = world.rings[state.nextRing];
  const dx = plane.x - ring.x, dy = plane.y - ring.y, dz = plane.z - ring.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < TUNING.ringRadius * 1.12) {
    ring.taken = true;
    const centred = dist < TUNING.ringRadius * 0.45;
    const points = (centred ? 750 : 500) * state.combo;
    state.score += points;
    flash(centred ? `DEAD CENTRE +${points}` : `GATE ${state.nextRing + 1} CLEAR +${points}`);
    audio.gate(state.combo);
    state.combo = Math.min(6, state.combo + 1);
    state.comboTimer = 26;
    state.nextRing++;
    if (state.nextRing >= world.rings.length) {
      setTimeout(() => flash('ALL GATES CLEAR — LAND ON RUNWAY 09'), 2300);
    }
    return;
  }
  // Sailed well past the gate plane without threading it: count the miss
  // and move on rather than forcing a long turn back.
  const fx = Math.sin(ring.heading), fz = -Math.cos(ring.heading);
  const along = dx * fx + dz * fz;
  if (along > 850) {
    flash(`GATE ${state.nextRing + 1} MISSED`);
    audio.miss();
    state.combo = 1;
    state.nextRing++;
  }
}

function checkGround() {
  const { world, plane } = state;
  const ground = Math.max(world.heightAt(plane.x, plane.z), world.waterLevel);
  if (plane.y > ground + 5) return;
  const fx = Math.sin(RUNWAY.heading), fz = -Math.cos(RUNWAY.heading);
  const rx = Math.cos(RUNWAY.heading), rz = Math.sin(RUNWAY.heading);
  const dx = plane.x - RUNWAY.x, dz = plane.z - RUNWAY.z;
  const along = dx * fx + dz * fz;
  const across = dx * rx + dz * rz;
  const onStrip = Math.abs(along) < RUNWAY.length / 2 && Math.abs(across) < RUNWAY.width / 2;
  const aligned = Math.abs(wrapAngle(plane.heading - RUNWAY.heading)) < 0.35;
  if (onStrip && aligned && plane.speed < 82 && plane.verticalSpeed > -11) {
    const firm = plane.verticalSpeed < -6.5 || plane.speed > 70;
    plane.damage = clamp(plane.damage + (firm ? 0.3 : 0.04), 0, 1);
    plane.y = RUNWAY.elevation + 5;
    plane.onGround = true;
    plane.pitch = 0; plane.roll *= 0.4;
    if (state.nextRing < world.rings.length) {
      endFlight('landed-early', 'Down safe, but gates remain unflown. The patrol is incomplete.');
    } else {
      endFlight('landed', firm ? 'A firm arrival — she will fly again after the fitters look her over.'
        : 'Greased it on. The dawn patrol comes home.');
    }
  } else if (ground <= world.waterLevel + 1) {
    endFlight('ditched', 'You ditched in the water. The Kestrel floats, briefly.');
  } else {
    endFlight('crashed', onStrip ? 'You arrived too fast and too steep for the strip.'
      : 'You met the terrain. The valley keeps the wreck as a warning.');
  }
}

function update(dt) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;

  for (const key of input.takePressed()) {
    if (key === 'm') flash(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
    if (state.mode === 'menu' && ['1', '2', '3'].includes(key)) startMission(Number(key) - 1);
    else if (state.mode === 'flying' && key === 'p') state.mode = 'paused';
    else if (state.mode === 'paused' && (key === 'p' || key === 'enter')) state.mode = 'flying';
    else if ((state.mode === 'flying' || state.mode === 'paused' || state.mode === 'ended') && key === 'r') startMission(state.missionIndex);
    else if (state.mode === 'ended' && key === 'n') startMission((state.missionIndex + 1) % MISSIONS.length);
    else if (state.mode === 'ended' && key === 'escape') { state.mode = 'menu'; }
    else if (state.mode === 'flying' && key === 'escape') { state.mode = 'menu'; }
  }
  for (const click of input.takeClicks()) {
    audio.start();
    if (state.mode === 'menu') {
      const card = state.menuCards.find((c) => click.x >= c.x && click.x <= c.x + c.w && click.y >= c.y && click.y <= c.y + c.h);
      if (card) startMission(card.index);
    } else if (state.mode === 'ended') startMission(state.missionIndex);
    else if (state.mode === 'paused') state.mode = 'flying';
  }

  if (state.mode === 'menu') {
    // A slow establishing orbit over the valley behind the title.
    const p = state.plane;
    p.heading += dt * 0.07;
    p.pitch = Math.sin(state.time * 0.24) * 0.05;
    p.roll = -0.42;
    p.x += Math.sin(p.heading) * 62 * dt;
    p.z += -Math.cos(p.heading) * 62 * dt;
    p.y = 430 + Math.sin(state.time * 0.3) * 26;
    p.throttle = 0.66; p.speed = 96;
    spawnTrail(dt);
    return;
  }
  if (state.mode !== 'flying') return;

  state.elapsed += dt;
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }
  stepFlight(state.plane, input.controls(), dt, state.world.mission.wind, state.time);
  if (state.plane.stalled) {
    state.stallBeep -= dt;
    if (state.stallBeep <= 0) { audio.stall(); state.stallBeep = 0.55; }
  }
  spawnTrail(dt);
  checkGate();
  checkGround();
  audio.update(state.plane, true);
}

function spawnTrail(dt) {
  const p = state.plane;
  if (p.speed > 88 && Math.abs(p.roll) > 0.22) {
    for (const side of [-1, 1]) {
      state.particles.push({
        x: p.x + side * 27 * Math.cos(p.heading),
        y: p.y - 2,
        z: p.z + side * 27 * Math.sin(p.heading),
        r: 2.6, life: 1,
      });
    }
  }
  for (const pt of state.particles) { pt.life -= dt * 0.55; pt.r += dt * 7; pt.y -= dt * 3; }
  state.particles = state.particles.filter((pt) => pt.life > 0).slice(-260);
}

function drawMenu() {
  ctx.fillStyle = 'rgba(6,12,24,0.34)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.min(92, W * 0.085)}px system-ui, sans-serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 22;
  ctx.fillText('S K Y W A R D', W / 2, H * 0.16);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffc44d';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('— DAWN PATROL —', W / 2, H * 0.16 + 62);
  ctx.fillStyle = 'rgba(230,245,255,0.92)';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('Thread every glowing gate over the country, then land on Runway 09.', W / 2, H * 0.16 + 102);
  ctx.fillText('Mouse or ← → ↑ ↓ steer · W/S throttle · Space brake · P pause · R restart', W / 2, H * 0.16 + 130);

  const cardW = Math.min(340, W * 0.29), cardH = 168, gap = 22;
  const totalW = cardW * 3 + gap * 2;
  const startX = W / 2 - totalW / 2, y = H * 0.52;
  state.menuCards = MISSIONS.map((m, i) => ({ x: startX + i * (cardW + gap), y, w: cardW, h: cardH, index: i }));
  MISSIONS.forEach((m, i) => {
    const c = state.menuCards[i];
    const grad = ctx.createLinearGradient(c.x, c.y, c.x, c.y + cardH);
    grad.addColorStop(0, m.palette.skyMid);
    grad.addColorStop(1, m.palette.horizon);
    ctx.beginPath(); ctx.roundRect(c.x, c.y, cardW, cardH, 16);
    ctx.fillStyle = grad; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(8,16,30,0.88)';
    ctx.textAlign = 'left';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${m.name}`, c.x + 20, c.y + 34);
    ctx.font = '500 15px system-ui, sans-serif';
    wrapText(m.brief, c.x + 20, c.y + 66, cardW - 40, 21);
    ctx.font = '800 14px ui-monospace, monospace';
    ctx.fillText(`${m.rings.length} GATES · WIND ${m.wind} KT`, c.x + 20, c.y + cardH - 24);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(230,245,255,0.85)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Click a sortie, or press 1 · 2 · 3', W / 2, y + cardH + 42);
}

function wrapText(text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy); yy += lineH; line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawEnded() {
  const r = state.result;
  ctx.fillStyle = 'rgba(6,12,24,0.52)';
  ctx.fillRect(0, 0, W, H);
  const pw = Math.min(620, W * 0.9), ph = 400;
  const px = W / 2 - pw / 2, py = H / 2 - ph / 2;
  ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 20);
  ctx.fillStyle = 'rgba(10,20,36,0.94)'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,210,255,0.5)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = r.kind === 'landed' ? '#52e08a' : '#ff7a5c';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText(r.kind === 'landed' ? 'PATROL COMPLETE' : r.kind === 'landed-early' ? 'DOWN SAFE' : 'FLIGHT OVER', W / 2, py + 58);
  ctx.fillStyle = 'rgba(230,245,255,0.94)';
  ctx.font = '500 17px system-ui, sans-serif';
  wrapTextCentred(r.detail, W / 2, py + 104, pw - 90, 24);
  ctx.font = '700 18px ui-monospace, monospace';
  ctx.fillStyle = '#dff4ff';
  const lines = [
    `Gates threaded   ${r.gates} / ${state.world.rings.length}`,
    `Time             ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`,
    `Fuel bonus       +${r.fuelBonus}`,
    `Hull bonus       +${r.hullBonus}`,
    `SCORE            ${state.score}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, py + 176 + i * 30));
  if (r.grade !== '—') {
    ctx.fillStyle = '#ffc44d';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText(r.grade, px + pw - 72, py + 86);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('GRADE', px + pw - 72, py + 128);
  }
  ctx.fillStyle = 'rgba(200,230,255,0.9)';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('R / click — fly again · N — next sortie · Esc — menu', W / 2, py + ph - 34);
}

function wrapTextCentred(text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, cx, yy); yy += lineH; line = word;
    } else line = test;
  }
  if (line) ctx.fillText(line, cx, yy);
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  const cam = drawScene(ctx, W, H, state);
  if (state.mode === 'menu') drawMenu();
  else {
    drawHud(ctx, W, H, state, objectiveMarker(cam, state));
    if (state.mode === 'paused') {
      ctx.fillStyle = 'rgba(6,12,24,0.5)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff'; ctx.font = '900 52px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', W / 2, H * 0.42);
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText('P or click to resume · R restart · Esc menu', W / 2, H * 0.42 + 52);
    }
    if (state.mode === 'ended') drawEnded();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
say('SKYWARD Dawn Patrol. Pick a sortie: press 1, 2 or 3.');
