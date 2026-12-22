// Arcade kart physics: velocity split into forward/lateral parts so grip,
// drifting (hold Shift while steering, release for a boost), off-road drag,
// boost pads and one clean spin per hit all read clearly.

import { LINE, LINE_N, START_INDEX, pointAt, nearestIndex, surfaceAt, OBSTACLES, WORLD } from './track-layout.js';

export const RACERS = [
  { name: 'YOU', color: '#ffcf3f', dark: '#c99300', helmet: '#e63946' },
  { name: 'PIP', color: '#4cc9f0', dark: '#1d7fb8', helmet: '#ffffff' },
  { name: 'NOVA', color: '#c77dff', dark: '#7b2cbf', helmet: '#ffd166' },
  { name: 'BRUNO', color: '#80ed99', dark: '#2b9348', helmet: '#14213d' },
  { name: 'ZARA', color: '#ff5d8f', dark: '#c9184a', helmet: '#ffffff' },
  { name: 'OTTO', color: '#f4845f', dark: '#bc4749', helmet: '#386641' },
  { name: 'MILO', color: '#f8f9fa', dark: '#6c757d', helmet: '#4361ee' },
  { name: 'TESS', color: '#2ec4b6', dark: '#0f766e', helmet: '#ffcf3f' },
];

export function makeKart(i, isPlayer, slot = i) { // grid slot: player starts last, pole is earned
  const back = START_INDEX - 16 - Math.floor(slot / 2) * 17;
  const p = pointAt(back, slot % 2 === 0 ? -42 : 42);
  return {
    i, isPlayer, ...RACERS[i],
    x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, speed: 0, steerVis: 0,
    index: ((back % LINE_N) + LINE_N) % LINE_N, progress: back - START_INDEX,
    lap: 1, finished: false, finishTime: 0, place: i + 1,
    item: null, shield: 0, boost: 0, spin: 0, spinDir: 1, immune: 0,
    drifting: false, driftCharge: 0, driftDir: 0, surface: 'road',
    skill: 0.86 + (i * 37 % 10) * 0.016, lane: (i % 2 ? 34 : -34), laneTimer: i * 1.7,
    itemTimer: 2 + i, wrongWay: 0, rumble: 0,
  };
}

const SURFACE = { road: 1, dirt: 0.74, grass: 0.46 };

// controls: {throttle -1..1, steer -1..1, drift bool}
export function driveKart(k, controls, dt, raceLive) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fSpeed = k.vx * fx + k.vy * fy;
  let lSpeed = -k.vx * fy + k.vy * fx;
  k.surface = surfaceAt(k.x, k.y, k.index);
  const gripBase = SURFACE[k.surface];

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += k.spinDir * 11 * dt;
    fSpeed *= Math.pow(0.12, dt); lSpeed *= Math.pow(0.12, dt);
    if (k.spin <= 0) k.immune = 1.6; // exactly one spin per hit
  } else if (raceLive) {
    const boosting = k.boost > 0;
    if (boosting) k.boost -= dt;
    const topSpeed = (k.isPlayer ? 392 : 392 * k.skill) * gripBase * (boosting ? 1.42 : 1);
    const accel = boosting ? 560 : 330;
    if (controls.throttle > 0) fSpeed += accel * controls.throttle * dt * (fSpeed < topSpeed ? 1 : 0.15);
    else if (controls.throttle < 0) fSpeed += (fSpeed > 12 ? -520 : -190) * dt;
    // Drag pulls speed toward the surface's top speed (grass really slows you).
    fSpeed -= fSpeed * (k.surface === 'road' ? 0.32 : 1.15) * dt;
    if (!boosting && fSpeed > topSpeed) fSpeed += (topSpeed - fSpeed) * 2.2 * dt;
    fSpeed = Math.max(-120, Math.min(560, fSpeed));

    // Steering bites with speed; drifting turns sharper and charges a boost.
    const speedFactor = Math.min(1, Math.abs(fSpeed) / 150) * Math.sign(fSpeed || 1);
    const wantDrift = controls.drift && Math.abs(controls.steer) > 0.25 && fSpeed > 190 && k.surface !== 'grass';
    if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(controls.steer); k.driftCharge = 0; }
    if (k.drifting) {
      if (!controls.drift || fSpeed < 130) {
        if (k.driftCharge > 0.55) k.boost = Math.max(k.boost, 0.55 + k.driftCharge * 0.45);
        k.drifting = false; k.driftCharge = 0;
      } else {
        k.driftCharge = Math.min(1.6, k.driftCharge + dt);
        k.angle += k.driftDir * 2.55 * speedFactor * dt;
      }
    }
    if (!k.drifting) k.angle += controls.steer * 2.05 * speedFactor * dt * (k.surface === 'grass' ? 0.8 : 1);
    k.steerVis += (controls.steer - k.steerVis) * Math.min(1, dt * 12);
  }

  // Lateral grip: low while drifting so the kart slides sideways with intent.
  const grip = k.drifting ? 2.1 : 9.5 * (0.45 + gripBase * 0.55);
  lSpeed *= Math.exp(-grip * dt);
  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fSpeed - nfy * lSpeed;
  k.vy = nfy * fSpeed + nfx * lSpeed;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.x = Math.max(30, Math.min(WORLD.w - 30, k.x));
  k.y = Math.max(30, Math.min(WORLD.h - 30, k.y));
  k.speed = Math.hypot(k.vx, k.vy);
  k.rumble = k.surface === 'grass' && k.speed > 60 ? 1 : Math.max(0, k.rumble - dt * 6);
  if (k.shield > 0) k.shield -= dt;
  if (k.immune > 0) k.immune -= dt;

  // Scenery collision: bounce off trees and tyre stacks.
  for (const o of OBSTACLES) {
    const dx = k.x - o.x, dy = k.y - o.y, rr = o.r + 17;
    const d2 = dx * dx + dy * dy;
    if (d2 < rr * rr && d2 > 0.01) {
      const d = Math.sqrt(d2), push = (rr - d);
      k.x += (dx / d) * push; k.y += (dy / d) * push;
      const dot = k.vx * (dx / d) + k.vy * (dy / d);
      if (dot < 0) { k.vx -= 1.5 * dot * (dx / d); k.vy -= 1.5 * dot * (dy / d); k.vx *= 0.55; k.vy *= 0.55; }
    }
  }

  // Progress along the racing line, unwrapped so laps and places are exact.
  const near = nearestIndex(k.x, k.y, k.index);
  let delta = near.index - k.index;
  if (delta > LINE_N / 2) delta -= LINE_N;
  if (delta < -LINE_N / 2) delta += LINE_N;
  k.index = near.index;
  k.progress += delta;
  k.lap = Math.max(1, Math.floor(k.progress / LINE_N) + 1);
  k.wrongWay = delta < -2 && k.speed > 90 ? k.wrongWay + dt : 0;
  return k;
}

// Kart-to-kart bumps: soft push-apart, the faster kart keeps most of its speed.
export function bumpKarts(karts) {
  for (let a = 0; a < karts.length; a++) for (let b = a + 1; b < karts.length; b++) {
    const A = karts[a], B = karts[b];
    const dx = B.x - A.x, dy = B.y - A.y, d2 = dx * dx + dy * dy;
    if (d2 < 38 * 38 && d2 > 0.01) {
      const d = Math.sqrt(d2), push = (38 - d) / 2, ux = dx / d, uy = dy / d;
      A.x -= ux * push; A.y -= uy * push; B.x += ux * push; B.y += uy * push;
      const rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy;
      if (rel < 0) {
        A.vx += rel * ux * 0.42; A.vy += rel * uy * 0.42;
        B.vx -= rel * ux * 0.42; B.vy -= rel * uy * 0.42;
      }
    }
  }
}

// AI rivals: chase a point ahead on the racing line in a personal lane, brake
// for bends they can see coming, drift the fast corners, rubber-band gently.
export function aiControls(k, player, dt, time) {
  k.laneTimer -= dt;
  if (k.laneTimer <= 0) { k.laneTimer = 2.5 + (k.i * 13 % 7); k.lane = Math.sin(time * 0.4 + k.i * 2.1) * 44; }
  const look = 26 + k.speed * 0.055;
  const target = pointAt(k.index + look, k.lane);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  let diff = want - k.angle;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const bendAhead = LINE[(k.index + 34) % LINE_N].bend;
  const gap = (player.progress - k.progress) / LINE_N; // laps behind the player
  const catchUp = Math.max(-0.045, Math.min(0.075, gap * 0.16));
  const cornerSpeed = 392 * k.skill * (1 - Math.min(0.52, bendAhead * 1.15)) * (1 + catchUp);
  const throttle = k.speed > cornerSpeed + 26 ? -0.55 : 1;
  const drift = Math.abs(diff) > 0.62 && k.speed > 265 && k.surface === 'road';
  return { throttle, steer: Math.max(-1, Math.min(1, diff * 2.6)), drift };
}
