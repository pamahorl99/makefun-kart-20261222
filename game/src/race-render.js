// All drawing: the pre-painted circuit, item boxes and boost pads, detailed
// top-down karts (distinct colours, steering front wheels, driver helmets),
// drift sparks and boost flames, plus the HUD — lap counter, position, timer,
// speedometer, item slot, minimap — and title / countdown / results screens.

import { WORLD, LINE, LINE_N, START_INDEX, TOTAL_LAPS } from './track-layout.js';
import { ITEMS } from './item-system.js';

export const VIEW = { w: 1280, h: 720 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(16,12,38,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}

export function drawKart(ctx, k, time) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 19, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  const wiggle = k.rumble ? Math.sin(time * 70 + k.i) * 1.6 : 0;
  ctx.translate(0, wiggle);

  // Boost flame.
  if (k.boost > 0) {
    const flick = 26 + Math.sin(time * 46 + k.i * 3) * 9;
    const flame = ctx.createLinearGradient(-24, 0, -24 - flick - 22, 0);
    flame.addColorStop(0, '#fff3b0'); flame.addColorStop(0.45, '#ff9e00'); flame.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.moveTo(-22, -8); ctx.lineTo(-24 - flick - 24, 0); ctx.lineTo(-22, 8); ctx.closePath(); ctx.fill();
  }
  // Wheels (front pair steers).
  ctx.fillStyle = '#17191d';
  for (const [wx, wy, front] of [[15, -17, 1], [15, 17, 1], [-16, -18, 0], [-16, 18, 0]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (front) ctx.rotate(k.steerVis * 0.45);
    roundRect(ctx, -8, -5, 16, 10, 4); ctx.fill();
    ctx.fillStyle = '#ced4da'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#17191d'; ctx.restore();
  }
  // Body: nose, side pods, seat, spoiler.
  ctx.fillStyle = k.dark;
  roundRect(ctx, -26, -16, 20, 32, 6); ctx.fill();               // rear / spoiler base
  ctx.fillStyle = k.color;
  ctx.beginPath();                                                // tapered nose cone
  ctx.moveTo(30, 0); ctx.quadraticCurveTo(24, -13, 6, -14);
  ctx.lineTo(-14, -15); ctx.lineTo(-14, 15); ctx.lineTo(6, 14);
  ctx.quadraticCurveTo(24, 13, 30, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(29, 0); ctx.quadraticCurveTo(18, -6, 4, -6); ctx.lineTo(4, 6); ctx.quadraticCurveTo(18, 6, 29, 0); ctx.fill();
  ctx.fillStyle = k.dark;
  roundRect(ctx, -12, -19, 22, 7, 3); ctx.fill();
  roundRect(ctx, -12, 12, 22, 7, 3); ctx.fill();
  roundRect(ctx, -27, -20, 7, 40, 3); ctx.fill();                 // spoiler wing
  ctx.fillStyle = '#212529'; roundRect(ctx, -13, -11, 17, 22, 6); ctx.fill(); // seat
  // Driver: suit, arms to the wheel, helmet with visor.
  ctx.fillStyle = k.dark; ctx.beginPath(); ctx.arc(-4, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = k.dark; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -7); ctx.lineTo(7, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 7); ctx.lineTo(7, 6); ctx.stroke();
  ctx.strokeStyle = '#212529'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(9, 0, 6, -1.2, 1.2); ctx.stroke();
  ctx.fillStyle = k.helmet; ctx.beginPath(); ctx.arc(-4, 0, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(20,25,40,0.9)';
  ctx.beginPath(); ctx.arc(-2.5, 0, 6.4, -0.85, 0.85); ctx.lineTo(-2.5, 0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(-7, -3.4, 2.6, 0, Math.PI * 2); ctx.fill();
  // Racing number.
  ctx.fillStyle = '#141414'; ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.i + 1), 17, 0);
  ctx.restore();

  if (k.shield > 0) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.strokeStyle = 'rgba(76,201,240,0.9)'; ctx.lineWidth = 3;
    ctx.fillStyle = 'rgba(76,201,240,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 38 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (k.spin > 0) {
    ctx.save(); ctx.translate(k.x, k.y - 34);
    ctx.fillStyle = '#ffd166'; ctx.font = '18px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let s = 0; s < 3; s++) {
      const a = time * 9 + s * 2.1;
      ctx.fillText('★', Math.cos(a) * 17, Math.sin(a) * 6);
    }
    ctx.restore();
  }
  // Name plate (player gets a bouncing arrow instead).
  ctx.save(); ctx.translate(k.x, k.y);
  if (k.isPlayer) {
    const bob = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ffcf3f'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -44 + bob); ctx.lineTo(-11, -62 + bob); ctx.lineTo(11, -62 + bob); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,8,30,0.55)';
    const w = ctx.measureText(k.name).width + 12;
    roundRect(ctx, -w / 2, -52, w, 17, 8); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillText(k.name, 0, -39);
  }
  ctx.restore();
}

function drawItemBox(ctx, box, time) {
  if (box.timer > 0) return;
  const bob = Math.sin(time * 3.4 + box.phase) * 4;
  ctx.save(); ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 16 - bob, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  glow.addColorStop(0, 'rgba(255,220,120,0.75)'); glow.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(time * 2.2 + box.phase) * 0.16);
  const body = ctx.createLinearGradient(-16, -16, 16, 16);
  body.addColorStop(0, '#ffe29a'); body.addColorStop(0.5, '#ffb703'); body.addColorStop(1, '#fb8500');
  ctx.fillStyle = body; roundRect(ctx, -16, -16, 32, 32, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#7a3b00'; ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1);
  ctx.restore();
}

function drawBoostPad(ctx, pad, time) {
  ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
  ctx.fillStyle = 'rgba(20,40,80,0.85)'; roundRect(ctx, -26, -24, 52, 48, 8); ctx.fill();
  const pulse = 0.65 + Math.sin(time * 7) * 0.35;
  ctx.fillStyle = `rgba(76,201,240,${pulse})`;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-14 + i * 13, -15); ctx.lineTo(-4 + i * 13, 0); ctx.lineTo(-14 + i * 13, 15);
    ctx.lineTo(-8 + i * 13, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function drawScene(ctx, state) {
  const { camera, worldCanvas, karts, boxes, pads, rockets, slicks, particles, time } = state;
  ctx.fillStyle = '#2c7d3c'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const sx = Math.max(0, Math.min(WORLD.w - VIEW.w, camera.x - VIEW.w / 2));
  const sy = Math.max(0, Math.min(WORLD.h - VIEW.h, camera.y - VIEW.h / 2));
  ctx.drawImage(worldCanvas, sx, sy, VIEW.w, VIEW.h, 0, 0, VIEW.w, VIEW.h);
  ctx.save(); ctx.translate(-sx, -sy);
  for (const pad of pads) drawBoostPad(ctx, pad, time);
  for (const s of slicks) {
    ctx.save(); ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(24,16,40,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 19, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(157,78,221,0.55)';
    ctx.beginPath(); ctx.ellipse(-6, -5, 12, 7, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const box of boxes) drawItemBox(ctx, box, time);
  // Start gantry over the finish line.
  const s = LINE[START_INDEX];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = '#343a40'; ctx.fillRect(-8, -118, 16, 22); ctx.fillRect(-8, 96, 16, 22);
  ctx.fillStyle = '#e63946'; roundRect(ctx, -15, -122, 30, 244, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('★ SUNSET SPEEDWAY ★', 0, 7); ctx.restore(); ctx.restore();

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const r of rockets) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle);
    ctx.fillStyle = '#f8f9fa'; ctx.beginPath();
    ctx.moveTo(18, 0); ctx.quadraticCurveTo(6, -8, -10, -7); ctx.lineTo(-10, 7); ctx.quadraticCurveTo(6, 8, 18, 0); ctx.fill();
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(7, -6); ctx.lineTo(7, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff9e00'; ctx.beginPath(); ctx.moveTo(-10, -5); ctx.lineTo(-24 - Math.random() * 8, 0); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  [...karts].sort((a, b) => a.y - b.y).forEach((k) => drawKart(ctx, k, time));
  ctx.restore();
  // Sunset vignette.
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  vig.addColorStop(0, 'rgba(255,140,60,0)'); vig.addColorStop(1, 'rgba(60,16,60,0.30)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

export function formatTime(t) {
  if (!isFinite(t) || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

const PLACE_WORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

export function drawHud(ctx, state) {
  const p = state.karts[0];
  ctx.textBaseline = 'alphabetic';
  // Position + lap, top-left.
  panel(ctx, 18, 16, 196, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffcf3f'; ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(PLACE_WORD[p.place - 1], 34, 74);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(`of 8 racers`, 118, 74);
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 106);
  // Race clock + best lap, top-centre.
  panel(ctx, VIEW.w / 2 - 118, 16, 236, 62);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px ui-monospace, monospace';
  ctx.fillText(formatTime(state.raceTime), VIEW.w / 2, 52);
  ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText(`BEST LAP ${formatTime(state.bestLap)}`, VIEW.w / 2, 72);
  // Item slot, top-right.
  panel(ctx, VIEW.w - 158, 16, 140, 104);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('ITEM · SPACE', VIEW.w - 88, 40);
  if (p.item) {
    const item = ITEMS[p.item];
    ctx.font = '44px system-ui, sans-serif'; ctx.fillText(item.icon, VIEW.w - 88, 88);
    ctx.fillStyle = item.color; ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(item.label, VIEW.w - 88, 110);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
    roundRect(ctx, VIEW.w - 118, 50, 60, 52, 10); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText('grab a ?', VIEW.w - 88, 116);
  }
  // Minimap, bottom-left: whole circuit, every kart a coloured dot.
  const mx = 18, my = VIEW.h - 196, mw = 252, mh = 178;
  panel(ctx, mx, my, mw, mh, 0.55);
  const px = (x) => mx + 12 + (x / WORLD.w) * (mw - 24);
  const py = (y) => my + 12 + (y / WORLD.h) * (mh - 24);
  ctx.beginPath();
  LINE.forEach((pt, i) => (i === 0 ? ctx.moveTo(px(pt.x), py(pt.y)) : ctx.lineTo(px(pt.x), py(pt.y))));
  ctx.closePath(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
  const st = LINE[START_INDEX];
  ctx.fillStyle = '#ffffff'; ctx.fillRect(px(st.x) - 3, py(st.y) - 3, 6, 6);
  for (const k of state.karts) {
    ctx.fillStyle = k.color; ctx.strokeStyle = k.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = k.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(px(k.x), py(k.y), k.isPlayer ? 7 : 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff'; ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('SUNSET SPEEDWAY', mx + 14, my + mh - 8);
  // Speedometer, bottom-right.
  const cx = VIEW.w - 112, cy = VIEW.h - 104;
  panel(ctx, cx - 86, cy - 78, 172, 150, 0.55);
  const ratio = Math.min(1, p.speed / 540);
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.arc(cx, cy, 58, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  ctx.strokeStyle = p.boost > 0 ? '#4cc9f0' : '#ffcf3f';
  ctx.beginPath(); ctx.arc(cx, cy, 58, Math.PI * 0.78, Math.PI * (0.78 + ratio * 1.44)); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(String(Math.round(p.speed * 0.42)), cx, cy + 14);
  ctx.font = '800 13px system-ui, sans-serif'; ctx.fillStyle = '#ffd166';
  ctx.fillText(p.boost > 0 ? 'BOOST!' : 'km/h', cx, cy + 36);
  // Drift charge bar under the kart's panel.
  if (p.drifting || p.driftCharge > 0) {
    const w = 220, x = VIEW.w / 2 - w / 2, y = VIEW.h - 54;
    panel(ctx, x - 12, y - 26, w + 24, 48, 0.55);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText(p.driftCharge > 0.55 ? 'RELEASE SHIFT — DRIFT BOOST READY!' : 'DRIFTING…', VIEW.w / 2, y - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; roundRect(ctx, x, y, w, 12, 6); ctx.fill();
    ctx.fillStyle = p.driftCharge > 0.55 ? '#4cc9f0' : '#ff9e00';
    roundRect(ctx, x, y, w * Math.min(1, p.driftCharge / 1.2), 12, 6); ctx.fill();
  }
  // Banner messages (Final Lap, Wrong Way, item callouts).
  if (state.banner && state.bannerTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.bannerTimer);
    ctx.font = '900 54px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(30,10,50,0.85)';
    ctx.strokeText(state.banner, VIEW.w / 2, 168);
    ctx.fillStyle = state.bannerColor || '#ffcf3f';
    ctx.fillText(state.banner, VIEW.w / 2, 168);
    ctx.restore();
  }
  if (p.wrongWay > 0.6) {
    ctx.font = '900 40px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4757'; ctx.fillText('⚠ WRONG WAY!', VIEW.w / 2, 226);
  }
}

export function drawTitle(ctx, state) {
  drawScene(ctx, state);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(26,10,54,0.25)'); grad.addColorStop(0.75, 'rgba(26,10,54,0.55)'); grad.addColorStop(1, 'rgba(26,10,54,0.88)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(40,8,60,0.9)';
  ctx.strokeText('SUNSET SPEEDWAY', VIEW.w / 2, 150);
  const title = ctx.createLinearGradient(0, 70, 0, 160);
  title.addColorStop(0, '#ffe29a'); title.addColorStop(0.55, '#ffb703'); title.addColorStop(1, '#fb5607');
  ctx.fillStyle = title; ctx.fillText('SUNSET SPEEDWAY', VIEW.w / 2, 150);
  ctx.font = '900 40px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('🏁  K A R T   G R A N D   P R I X  🏁', VIEW.w / 2, 208);
  ctx.font = '700 21px system-ui, sans-serif'; ctx.fillStyle = '#ffe9c9';
  ctx.fillText('8 karts · 3 laps · drift-boost, comeback items and one sneaky dirt shortcut', VIEW.w / 2, 252);
  panel(ctx, VIEW.w / 2 - 330, 292, 660, 196, 0.72);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 20px system-ui, sans-serif';
  const lines = [
    '↑ ↓ ← →  or  W A S D — drive        SHIFT — drift (release for boost)',
    'SPACE — use item   ⚡ nitro  🚀 spark rocket  🛢 oil  🛡 shield',
    'Grab ? boxes, ride the blue boost pads, cut the hairpin on dirt.',
    'Grass is slow, oil spins you once, last place draws the best items.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 336 + i * 40));
  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save(); ctx.translate(VIEW.w / 2, 576); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e63946'; roundRect(ctx, -210, -36, 420, 72, 36); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO RACE', 0, 11); ctx.restore();
  ctx.font = '700 16px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('P pause · M mute · R restart · touch pedals work too', VIEW.w / 2, 668);
}

export function drawCountdown(ctx, state) {
  drawScene(ctx, state);
  drawHud(ctx, state);
  const n = Math.ceil(state.countdown);
  ctx.textAlign = 'center';
  if (state.countdown > 0) {
    ctx.font = '900 170px system-ui, sans-serif';
    ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(30,10,50,0.85)';
    ctx.strokeText(String(n), VIEW.w / 2, 360);
    ctx.fillStyle = '#ffcf3f'; ctx.fillText(String(n), VIEW.w / 2, 360);
    // Start lights.
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < 4 - n ? '#e63946' : 'rgba(255,255,255,0.25)';
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(VIEW.w / 2 - 64 + i * 64, 448, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  } else if (state.goTimer > 0) {
    ctx.font = '900 150px system-ui, sans-serif';
    ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(10,50,20,0.85)';
    ctx.strokeText('GO!', VIEW.w / 2, 360);
    ctx.fillStyle = '#80ed99'; ctx.fillText('GO!', VIEW.w / 2, 360);
  }
}

export function drawResults(ctx, state) {
  drawScene(ctx, state);
  ctx.fillStyle = 'rgba(20,8,44,0.62)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 320, 52, 640, 566, 0.88);
  ctx.textAlign = 'center';
  const p = state.karts[0];
  ctx.font = '900 54px system-ui, sans-serif'; ctx.fillStyle = '#ffcf3f';
  ctx.fillText(p.place === 1 ? '🏆 YOU WIN!' : `FINISHED ${PLACE_WORD[p.place - 1].toUpperCase()}`, VIEW.w / 2, 140);
  ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#ffe9c9';
  ctx.fillText(`Race time ${formatTime(p.finishTime)} · Best lap ${formatTime(state.bestLap)}`, VIEW.w / 2, 176);
  const order = [...state.karts].sort((a, b) => a.place - b.place);
  order.forEach((k, i) => {
    const y = 226 + i * 42;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(255,207,63,0.22)'; roundRect(ctx, VIEW.w / 2 - 280, y - 29, 560, 38, 10); ctx.fill(); }
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(VIEW.w / 2 - 238, y - 10, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 22px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${PLACE_WORD[i]}`, VIEW.w / 2 - 212, y);
    ctx.fillText(k.isPlayer ? 'YOU' : k.name, VIEW.w / 2 - 120, y);
    ctx.textAlign = 'right'; ctx.font = '700 20px ui-monospace, monospace';
    ctx.fillText(k.finished ? formatTime(k.finishTime) : 'racing…', VIEW.w / 2 + 258, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#ffffff'; ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', VIEW.w / 2, 592);
}
