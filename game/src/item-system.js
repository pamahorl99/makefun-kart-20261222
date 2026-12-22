// Items that create comebacks: item boxes on the racing line hand out a Nitro
// Can, a homing Spark Rocket, an Oil Slick or a Shield Bubble. Racers at the
// back draw stronger items; a hit spins a kart exactly once (shield blocks it).

import { pointAt, LINE_N } from './track-layout.js';

export const ITEMS = {
  nitro: { label: 'NITRO', icon: '⚡', color: '#ffcf3f' },
  rocket: { label: 'SPARK ROCKET', icon: '🚀', color: '#ff6b6b' },
  oil: { label: 'OIL SLICK', icon: '🛢', color: '#9d4edd' },
  shield: { label: 'SHIELD', icon: '🛡', color: '#4cc9f0' },
};

// Box rows across the road at four points of the lap.
export function makeItemBoxes() {
  const boxes = [];
  for (const at of [120, 300, 470, 620]) {
    for (const lane of [-46, 0, 46]) {
      const p = pointAt(at, lane);
      boxes.push({ x: p.x, y: p.y, at, timer: 0, phase: (at + lane) * 0.05 });
    }
  }
  return boxes;
}

// Boost pads: on the start straight and inside the dirt shortcut.
export function makeBoostPads() {
  const pads = [];
  for (const [at, lane] of [[118, -40], [118, 40], [395, 0], [560, -38], [560, 38]]) {
    const p = pointAt(at, lane);
    pads.push({ x: p.x, y: p.y, angle: p.angle });
  }
  pads.push({ x: 2062, y: 512, angle: -1.25, shortcut: true });
  return pads;
}

function drawItem(place, rnd) {
  // Comeback weighting: last place is far more likely to draw a rocket.
  const back = (place - 1) / 7;
  const table = [
    ['nitro', 0.34], ['rocket', 0.10 + back * 0.34],
    ['oil', 0.30 - back * 0.14], ['shield', 0.26 - back * 0.20],
  ];
  let roll = rnd();
  for (const [name, weight] of table) { if ((roll -= weight) <= 0) return name; }
  return 'nitro';
}

export function updateItems(state, dt, events) {
  const { karts, boxes, pads, rockets, slicks } = state;
  for (const box of boxes) {
    if (box.timer > 0) { box.timer -= dt; continue; }
    for (const k of karts) {
      if (k.item || k.finished) continue;
      const dx = k.x - box.x, dy = k.y - box.y;
      if (dx * dx + dy * dy < 34 * 34) {
        k.item = drawItem(k.place, state.rnd);
        box.timer = 6;
        events.push({ type: 'pickup', kart: k });
        break;
      }
    }
  }
  for (const pad of pads) {
    for (const k of karts) {
      const dx = k.x - pad.x, dy = k.y - pad.y;
      if (dx * dx + dy * dy < 40 * 40 && k.boost < 0.7) {
        k.boost = 0.95;
        events.push({ type: 'pad', kart: k });
      }
    }
  }
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.life -= dt;
    const target = karts.filter((k) => k !== r.owner && !k.finished && k.progress > r.owner.progress - 4)
      .sort((a, b) => a.progress - b.progress)[0];
    if (target) {
      const want = Math.atan2(target.y - r.y, target.x - r.x);
      let diff = Math.atan2(Math.sin(want - r.angle), Math.cos(want - r.angle));
      r.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
    }
    r.x += Math.cos(r.angle) * 640 * dt;
    r.y += Math.sin(r.angle) * 640 * dt;
    let dead = r.life <= 0;
    for (const k of karts) {
      if (k === r.owner) continue;
      const dx = k.x - r.x, dy = k.y - r.y;
      if (dx * dx + dy * dy < 30 * 30) { hitKart(k, events); dead = true; break; }
    }
    if (dead) { events.push({ type: 'burst', x: r.x, y: r.y }); rockets.splice(i, 1); }
  }
  for (let i = slicks.length - 1; i >= 0; i--) {
    const s = slicks[i];
    s.life -= dt;
    if (s.life <= 0) { slicks.splice(i, 1); continue; }
    for (const k of karts) {
      if (k === s.owner && s.age < 1.2) continue;
      const dx = k.x - s.x, dy = k.y - s.y;
      if (dx * dx + dy * dy < 30 * 30) { hitKart(k, events); slicks.splice(i, 1); break; }
    }
    s.age += dt;
  }
}

export function hitKart(k, events) {
  if (k.immune > 0 || k.spin > 0 || k.finished) return;
  if (k.shield > 0) { k.shield = 0; k.immune = 1.2; events.push({ type: 'blocked', kart: k }); return; }
  k.spin = 0.95; k.spinDir = k.i % 2 ? 1 : -1; k.boost = 0; k.drifting = false;
  events.push({ type: 'spin', kart: k });
}

export function useItem(state, k, events) {
  if (!k.item || k.spin > 0) return;
  const item = k.item; k.item = null;
  if (item === 'nitro') k.boost = Math.max(k.boost, 1.5);
  else if (item === 'shield') k.shield = 7;
  else if (item === 'oil') {
    state.slicks.push({
      x: k.x - Math.cos(k.angle) * 34, y: k.y - Math.sin(k.angle) * 34,
      owner: k, life: 22, age: 0,
    });
  } else if (item === 'rocket') {
    state.rockets.push({
      x: k.x + Math.cos(k.angle) * 34, y: k.y + Math.sin(k.angle) * 34,
      angle: k.angle, owner: k, life: 4.5,
    });
  }
  events.push({ type: 'use', kart: k, item });
}

export { LINE_N };
