// Sunset Speedway Kart — race director: title demo, countdown grid, 3-lap race
// against 7 AI rivals, live places/lap timing, particles and results.
// Screenshot presets (?shot=grid|race|shortcut|finish) stage real race states.

import { paintWorld, pointAt, LINE_N, START_INDEX, TOTAL_LAPS, seededRandom } from './track-layout.js';
import { makeKart, driveKart, bumpKarts, aiControls } from './kart-physics.js';
import { makeItemBoxes, makeBoostPads, updateItems, useItem, ITEMS } from './item-system.js';
import { drawScene, drawHud, drawTitle, drawCountdown, drawResults, VIEW } from './race-render.js';
import { makeInput } from './input.js';
import { makeSound } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = makeInput(canvas);
const sound = makeSound();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.w, innerHeight / VIEW.h);
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
  canvas.style.left = `${(innerWidth - VIEW.w * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - VIEW.h * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', fitCanvas);
fitCanvas();

const state = {
  mode: 'title', time: 0, raceTime: 0, countdown: 3.6, goTimer: 0,
  worldCanvas: paintWorld(), karts: [], boxes: [], pads: makeBoostPads(),
  rockets: [], slicks: [], particles: [], camera: { x: 900, y: 1500 },
  banner: '', bannerColor: '#ffcf3f', bannerTimer: 0,
  bestLap: Infinity, lapStart: 0, playerLap: 1, paused: false,
  rnd: seededRandom(4242), finishDelay: 0, lastBeep: 4,
};

function resetRace(demo) {
  // Grid order reversed for the player: rivals ahead, player in 8th.
  state.karts = [];
  for (let slot = 0; slot < 8; slot++) {
    const kart = makeKart(slot === 7 ? 0 : slot + 1, slot === 7, slot);
    kart.place = slot + 1;
    state.karts.push(kart);
  }
  state.karts.sort((a, b) => a.i - b.i); // karts[0] is always the player
  state.boxes = makeItemBoxes();
  state.rockets = []; state.slicks = []; state.particles = [];
  state.raceTime = 0; state.bestLap = Infinity; state.lapStart = 0;
  state.playerLap = 1; state.bannerTimer = 0; state.finishDelay = 0;
  state.rnd = seededRandom(demo ? 99 : (Date.now() % 100000) + 7);
  const p = state.karts[0];
  state.camera.x = p.x + 160; state.camera.y = p.y;
}

function banner(text, color = '#ffcf3f', seconds = 2.2) {
  state.banner = text; state.bannerColor = color; state.bannerTimer = seconds;
}

function spawnParticles(x, y, color, count, speed = 90, size = 4, life = 0.6) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      color, size: size * (0.6 + Math.random() * 0.8),
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
    });
  }
}

function handleEvents(events) {
  const player = state.karts[0];
  for (const e of events) {
    if (e.type === 'pickup' && e.kart.isPlayer) {
      sound.pickup();
      banner(`${ITEMS[e.kart.item].icon} ${ITEMS[e.kart.item].label}!`, ITEMS[e.kart.item].color, 1.4);
      spawnParticles(e.kart.x, e.kart.y, '#ffd166', 14, 120, 4, 0.5);
    } else if (e.type === 'use') {
      if (e.item === 'nitro') sound.boost();
      if (e.kart.isPlayer && e.item === 'rocket') banner('🚀 SPARK ROCKET AWAY!', '#ff6b6b', 1.3);
    } else if (e.type === 'spin') {
      spawnParticles(e.kart.x, e.kart.y, '#ffd166', 18, 150, 5, 0.7);
      if (e.kart.isPlayer) { sound.spin(); banner('💫 SPUN OUT!', '#ff6b6b', 1.5); }
      else if (e.kart.place < player.place) banner(`${e.kart.name} SPINS!`, '#80ed99', 1.3);
    } else if (e.type === 'blocked' && e.kart.isPlayer) {
      banner('🛡 SHIELD BLOCKED IT!', '#4cc9f0', 1.5); sound.bump();
    } else if (e.type === 'burst') {
      spawnParticles(e.x, e.y, '#ff9e00', 22, 190, 5, 0.6);
      spawnParticles(e.x, e.y, '#f8f9fa', 10, 110, 4, 0.8);
    } else if (e.type === 'pad' && e.kart.isPlayer) sound.boost();
  }
}

function updatePlaces() {
  const order = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((k, i) => { k.place = i + 1; });
}

function stepRace(dt, demo) {
  const events = [];
  const player = state.karts[0];
  if (state.mode === 'race' || demo) state.raceTime += dt;

  for (const k of state.karts) {
    let controls;
    if (k.isPlayer && !demo) {
      controls = input.controls();
      if (input.itemPressed() && state.mode === 'race') useItem(state, k, events);
    } else {
      controls = aiControls(k, player, dt, state.time);
      k.itemTimer -= dt;
      if (k.item && k.itemTimer <= 0 && state.mode !== 'countdown') {
        useItem(state, k, events);
        k.itemTimer = 3 + Math.random() * 5;
      }
      if (!k.item) k.itemTimer = Math.max(k.itemTimer, 1.2);
    }
    driveKart(k, controls, dt, state.mode === 'race' || demo);
    // Drift smoke and blue sparks as the charge builds; boost trail.
    if (k.drifting && k.speed > 160) {
      const charged = k.driftCharge > 0.55;
      spawnParticles(k.x - Math.cos(k.angle) * 18, k.y - Math.sin(k.angle) * 18,
        charged ? '#4cc9f0' : 'rgba(240,240,240,0.9)', 2, 46, charged ? 4 : 6, 0.55);
    }
    if (k.boost > 0) {
      spawnParticles(k.x - Math.cos(k.angle) * 30, k.y - Math.sin(k.angle) * 30,
        '#ff9e00', 2, 60, 5, 0.35);
    }
    if (k.surface === 'dirt' && k.speed > 140) {
      spawnParticles(k.x, k.y, '#c08a4e', 1, 70, 5, 0.5);
    }
  }
  bumpKarts(state.karts);
  if (state.mode === 'race' || demo) updateItems(state, dt, events);
  handleEvents(events);
  updatePlaces();

  // Player lap timing and race finish.
  if (!demo && state.mode === 'race') {
    if (player.lap > state.playerLap && player.lap <= TOTAL_LAPS) {
      const lapTime = state.raceTime - state.lapStart;
      if (state.playerLap >= 1 && lapTime > 5) state.bestLap = Math.min(state.bestLap, lapTime);
      state.lapStart = state.raceTime;
      state.playerLap = player.lap;
      if (player.lap === TOTAL_LAPS) { banner('🏁 FINAL LAP!', '#ffcf3f', 2.4); sound.beep(true); }
      else banner(`LAP ${player.lap}/${TOTAL_LAPS}`, '#ffffff', 1.6);
    }
    for (const k of state.karts) {
      if (!k.finished && k.progress >= TOTAL_LAPS * LINE_N) {
        k.finished = true; k.finishTime = state.raceTime;
        if (k.isPlayer) {
          banner('🏁 FINISH!', '#80ed99', 3);
          sound.fanfare();
          // Estimate rivals still running so the results table is complete.
          for (const other of state.karts) {
            if (!other.finished) {
              other.finished = true;
              other.finishTime = state.raceTime + Math.max(0.4, (TOTAL_LAPS * LINE_N - other.progress) * 9.4 / 330);
            }
          }
          updatePlaces();
          state.finishDelay = 1.6;
        }
      }
    }
    if (state.finishDelay > 0) {
      state.finishDelay -= dt;
      if (state.finishDelay <= 0) {
        state.mode = 'results';
        status.textContent = `Finished in place ${player.place} of 8.`;
      }
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  if (state.bannerTimer > 0) state.bannerTimer -= dt;

  // Camera: follow the player (or the demo leader), leaning into velocity.
  const focus = demo ? [...state.karts].sort((a, b) => b.progress - a.progress)[0] : player;
  const tx = focus.x + focus.vx * 0.32, ty = focus.y + focus.vy * 0.32;
  const ease = Math.min(1, dt * 4.2);
  state.camera.x += (tx - state.camera.x) * ease;
  state.camera.y += (ty - state.camera.y) * ease;
}

function startCountdown() {
  resetRace(false);
  state.mode = 'countdown';
  state.countdown = 3.6; state.goTimer = 0; state.lastBeep = 4;
  const p = state.karts[0];
  state.camera.x = p.x + 230; state.camera.y = p.y - 10;
  status.textContent = 'On the grid. Countdown starting.';
}

// ---- Screenshot staging: real race states, frozen for the camera ----
function placeKart(k, index, lane, speed, progress) {
  const p = pointAt(index, lane);
  k.x = p.x; k.y = p.y; k.angle = p.angle;
  k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
  k.speed = speed; k.index = ((index % LINE_N) + LINE_N) % LINE_N;
  k.progress = progress; k.lap = Math.min(TOTAL_LAPS, Math.floor(Math.max(0, progress) / LINE_N) + 1);
}

function stageShot(name) {
  resetRace(false);
  const [player, ...rivals] = state.karts;
  if (name === 'grid') {
    state.mode = 'countdown'; state.countdown = 1.4;
    const mid = pointAt(START_INDEX - 34, 0);
    state.camera.x = mid.x + 90; state.camera.y = mid.y + 96;
    banner('', '#fff', 0);
  } else if (name === 'race') {
    state.mode = 'race'; state.raceTime = 47.3; state.bestLap = 31.8;
    placeKart(player, 452, -30, 356, LINE_N + 380);
    player.angle += 0.34; player.drifting = true; player.driftCharge = 0.95;
    player.item = 'rocket'; player.steerVis = 0.8;
    placeKart(rivals[0], 470, 34, 340, LINE_N + 398);
    placeKart(rivals[1], 462, -52, 348, LINE_N + 390);
    placeKart(rivals[2], 438, 40, 330, LINE_N + 366);
    placeKart(rivals[3], 428, -44, 322, LINE_N + 356);
    placeKart(rivals[4], 500, 0, 345, LINE_N + 428);
    placeKart(rivals[5], 410, 20, 310, LINE_N + 338);
    placeKart(rivals[6], 392, -20, 300, LINE_N + 320);
    for (let i = 0; i < 26; i++) {
      spawnParticles(player.x - Math.cos(player.angle) * (20 + i * 3), player.y - Math.sin(player.angle) * (20 + i * 3) + (Math.random() - 0.5) * 22,
        i % 2 ? '#4cc9f0' : 'rgba(245,245,245,0.95)', 1, 12, 6, 2);
    }
    banner('LAP 2/3', '#ffffff', 9);
    updatePlaces();
    state.camera.x = player.x + 60; state.camera.y = player.y;
  } else if (name === 'shortcut') {
    state.mode = 'race'; state.raceTime = 68.9; state.bestLap = 30.4;
    placeKart(player, 246, 0, 372, LINE_N + 174);
    player.x = 2046; player.y = 548; player.angle = -1.18;
    player.vx = Math.cos(-1.18) * 372; player.vy = Math.sin(-1.18) * 372;
    player.boost = 0.9; player.surface = 'dirt'; player.item = 'nitro';
    placeKart(rivals[0], 262, -36, 336, LINE_N + 190);
    placeKart(rivals[1], 238, 42, 328, LINE_N + 166);
    placeKart(rivals[2], 224, -30, 318, LINE_N + 152);
    placeKart(rivals[3], 292, 26, 340, LINE_N + 220);
    placeKart(rivals[4], 210, 0, 305, LINE_N + 138);
    placeKart(rivals[5], 196, -40, 296, LINE_N + 124);
    placeKart(rivals[6], 316, -18, 332, LINE_N + 244);
    state.rockets.push({ x: 2118, y: 430, angle: -1.05, owner: rivals[1], life: 3 });
    state.slicks.push({ x: 1988, y: 668, owner: rivals[2], life: 20, age: 2 });
    for (let i = 0; i < 22; i++) {
      spawnParticles(player.x - Math.cos(player.angle) * (26 + i * 4), player.y - Math.sin(player.angle) * (26 + i * 4) + (Math.random() - 0.5) * 20,
        i % 3 ? '#ff9e00' : '#c08a4e', 1, 14, 6, 2);
    }
    banner('SHORTCUT!', '#ffcf3f', 9);
    updatePlaces();
    state.camera.x = 2052; state.camera.y = 520;
  } else if (name === 'finish') {
    state.mode = 'results'; state.raceTime = 96.4; state.bestLap = 30.9;
    placeKart(player, START_INDEX + 26, -24, 380, TOTAL_LAPS * LINE_N + 26);
    player.boost = 0.8;
    rivals.forEach((k, i) => placeKart(k, START_INDEX + 8 - i * 13, i % 2 ? 40 : -44, 330 - i * 8, TOTAL_LAPS * LINE_N - 12 - i * 13));
    state.karts.forEach((k, i) => { k.finished = true; k.finishTime = 96.4 + i * 1.7; });
    player.finishTime = 96.4;
    updatePlaces();
    state.camera.x = player.x - 40; state.camera.y = player.y - 30;
  }
  state.time = 12.35;
}

resetRace(true);
state.mode = 'title';
// Demo karts start mid-race so the title backdrop is already moving.
state.karts.forEach((k, i) => placeKart(k, 300 + i * 16, i % 2 ? 36 : -36, 320, 300 + i * 16));
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (shot) {
    // Frozen staged state; only the clock that animates sparkles advances.
    state.time += dt * 0.25;
    if (state.mode === 'countdown') drawCountdown(ctx, state);
    else if (state.mode === 'results') drawResults(ctx, state);
    else { drawScene(ctx, state); drawHud(ctx, state); }
    input.endFrame();
    return;
  }

  if (input.wasPressed('KeyM')) banner(sound.toggleMute() ? '🔇 MUTED' : '🔊 SOUND ON', '#ffffff', 1.2);
  if (input.wasPressed('KeyP') && (state.mode === 'race' || state.mode === 'countdown')) state.paused = !state.paused;
  if (input.wasPressed('KeyR') && state.mode !== 'title') { sound.unlock(); startCountdown(); }
  const confirm = input.wasPressed('Enter') || input.wasPressed('Space') || input.wasPressed('Pointer');

  if (!state.paused) {
    state.time += dt;
    if (state.mode === 'title') {
      stepRace(dt, true);
      if (confirm) { sound.unlock(); startCountdown(); }
    } else if (state.mode === 'countdown') {
      state.countdown -= dt;
      const beepAt = Math.ceil(state.countdown);
      if (beepAt !== state.lastBeep && beepAt >= 1 && beepAt <= 3) { sound.beep(false); state.lastBeep = beepAt; }
      // Karts rev on the grid; camera glides toward the player.
      const p = state.karts[0];
      state.camera.x += ((p.x + 150) - state.camera.x) * Math.min(1, dt * 1.6);
      state.camera.y += (p.y - state.camera.y) * Math.min(1, dt * 1.6);
      if (state.countdown <= 0) {
        state.mode = 'race'; state.goTimer = 0.9; sound.beep(true);
        banner('GO!', '#80ed99', 0.9);
        status.textContent = 'Race started. Three laps.';
      }
    } else if (state.mode === 'race') {
      if (state.goTimer > 0) state.goTimer -= dt;
      stepRace(dt, false);
    } else if (state.mode === 'results') {
      stepRace(dt, true);
      if (confirm) { sound.unlock(); startCountdown(); }
    }
  }
  sound.update(dt, Math.min(1, state.karts[0].speed / 500), state.mode === 'race');

  if (state.mode === 'title') drawTitle(ctx, state);
  else if (state.mode === 'countdown' || state.goTimer > 0) drawCountdown(ctx, state);
  else if (state.mode === 'results') drawResults(ctx, state);
  else { drawScene(ctx, state); drawHud(ctx, state); }
  if (state.paused) {
    ctx.fillStyle = 'rgba(16,10,40,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 64px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⏸ PAUSED', VIEW.w / 2, VIEW.h / 2);
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('Press P to resume · R to restart', VIEW.w / 2, VIEW.h / 2 + 52);
  }
  input.endFrame();
}
requestAnimationFrame(frame);
