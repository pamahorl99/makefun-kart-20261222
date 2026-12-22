// Sunset Speedway: one closed circuit sampled from a Catmull-Rom spline, a dirt
// shortcut cutting the top-right hairpin, and a pre-rendered world painting
// (grass, kerbs, asphalt, markings, grandstand, trees) drawn once offscreen.

export const WORLD = { w: 2600, h: 1900 };
export const ROAD_HALF = 86;          // half the asphalt width, world units
export const TOTAL_LAPS = 3;

const CONTROL = [
  [430, 1520], [900, 1570], [1360, 1500], [1700, 1310], [1840, 1040],
  [2050, 850], [2260, 630], [2190, 370], [1900, 290], [1620, 430],
  [1390, 290], [1090, 250], [810, 390], [610, 290], [370, 430],
  [290, 710], [430, 960], [320, 1210],
];

// Deterministic RNG so every load (and every screenshot) paints the same world.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// The racing line: evenly spaced samples with heading, normal and curvature.
export const LINE = (() => {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < 40; j++) pts.push(catmull(p0, p1, p2, p3, j / 40));
  }
  return pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i - 1 + pts.length) % pts.length];
    const angle = Math.atan2(ny - py, nx - px);
    const [ax, ay] = pts[(i + 14) % pts.length];
    const bend = Math.abs(Math.atan2(Math.sin(Math.atan2(ay - y, ax - x) - angle), Math.cos(Math.atan2(ay - y, ax - x) - angle)));
    return { x, y, angle, nx: -Math.sin(angle), ny: Math.cos(angle), bend };
  });
})();
export const LINE_N = LINE.length;

// Start/finish sits on the bottom straight, sample 8.
export const START_INDEX = 72;

// Dirt shortcut: a quadratic curve from the hairpin entry to its exit.
export const SHORTCUT = (() => {
  const a = LINE[205], b = LINE[292];
  const cx = 2050, cy = 520, out = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, u = 1 - t;
    out.push({ x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y });
  }
  return out;
})();

export function pointAt(index, lateral = 0) {
  const p = LINE[((Math.round(index) % LINE_N) + LINE_N) % LINE_N];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: p.angle };
}

// Nearest racing-line sample to (x,y), searched in a window around `near`.
export function nearestIndex(x, y, near) {
  let best = near, bestD = Infinity;
  for (let d = -70; d <= 70; d++) {
    const i = (((near + d) % LINE_N) + LINE_N) % LINE_N;
    const dx = LINE[i].x - x, dy = LINE[i].y - y, dist = dx * dx + dy * dy;
    if (dist < bestD) { bestD = dist; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

function distToPolyline(x, y, pts) {
  let best = Infinity;
  for (const p of pts) {
    const dx = p.x - x, dy = p.y - y, d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// 'road' is fastest, the dirt 'shortcut' is slower but shorter, grass crawls.
export function surfaceAt(x, y, nearIndex) {
  const { dist } = nearestIndex(x, y, nearIndex);
  if (dist <= ROAD_HALF) return 'road';
  if (distToPolyline(x, y, SHORTCUT) <= 58) return 'dirt';
  return 'grass';
}

// Solid scenery (trees, tyre stacks) as collision circles, placed off-road.
export const OBSTACLES = (() => {
  const rnd = seededRandom(20261222), out = [];
  let guard = 0;
  while (out.length < 90 && guard++ < 4000) {
    const x = 80 + rnd() * (WORLD.w - 160), y = 80 + rnd() * (WORLD.h - 160);
    let clear = true;
    for (let i = 0; i < LINE_N; i += 4) {
      const dx = LINE[i].x - x, dy = LINE[i].y - y;
      if (dx * dx + dy * dy < 150 * 150) { clear = false; break; }
    }
    if (clear && distToPolyline(x, y, SHORTCUT) > 120) {
      out.push({ x, y, r: 20 + rnd() * 16, hue: rnd(), kind: rnd() < 0.82 ? 'tree' : 'tyres' });
    }
  }
  return out;
})();

function strokeLine(ctx, width, style, dash) {
  ctx.beginPath();
  LINE.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.setLineDash(dash || []); ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([]);
}

// Paint the whole circuit once; the race then blits the camera window each frame.
export function paintWorld() {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(777);

  const grass = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  grass.addColorStop(0, '#3f9e4d'); grass.addColorStop(0.55, '#359145'); grass.addColorStop(1, '#2c7d3c');
  ctx.fillStyle = grass; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  // Mown stripes and speckles.
  ctx.save(); ctx.globalAlpha = 0.07; ctx.fillStyle = '#ffffff';
  for (let x = -WORLD.h; x < WORLD.w; x += 180) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 90 + WORLD.h, WORLD.h); ctx.lineTo(x + WORLD.h, WORLD.h); ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,60,0,0.10)';
    ctx.fillRect(rnd() * WORLD.w, rnd() * WORLD.h, 3, 7);
  }
  // Infield lake and flower beds.
  ctx.fillStyle = '#2e7fc2';
  ctx.beginPath(); ctx.ellipse(1180, 880, 300, 170, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#57a8dd';
  ctx.beginPath(); ctx.ellipse(1120, 845, 215, 110, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 4;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath(); ctx.arc(980 + rnd() * 420, 780 + rnd() * 200, 22 + rnd() * 30, 0.2, 2.4); ctx.stroke();
  }
  for (const [fx, fy] of [[700, 700], [1560, 760], [760, 1180], [1980, 1240]]) {
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = ['#ff5d8f', '#ffd166', '#ffffff', '#c77dff'][i % 4];
      ctx.beginPath(); ctx.arc(fx + (rnd() - 0.5) * 190, fy + (rnd() - 0.5) * 110, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Dirt shortcut under the road edges so its mouths blend into the hairpin.
  ctx.beginPath();
  SHORTCUT.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.lineWidth = 116; ctx.strokeStyle = '#a9743f'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.lineWidth = 92; ctx.strokeStyle = '#c08a4e'; ctx.stroke();
  for (let i = 0; i < 240; i++) {
    const p = SHORTCUT[Math.floor(rnd() * SHORTCUT.length)];
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(90,55,20,0.35)' : 'rgba(255,230,190,0.30)';
    ctx.beginPath(); ctx.arc(p.x + (rnd() - 0.5) * 84, p.y + (rnd() - 0.5) * 84, 2 + rnd() * 4, 0, Math.PI * 2); ctx.fill();
  }
  // Shortcut sign at the entry mouth.
  const sign = SHORTCUT[3];
  ctx.save(); ctx.translate(sign.x - 92, sign.y + 30); ctx.rotate(-0.5);
  ctx.fillStyle = '#6b4423'; ctx.fillRect(-4, 0, 8, 44);
  ctx.fillStyle = '#ffcf3f'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-58, -34, 116, 38, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5a3400'; ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('SHORTCUT →', 0, -9); ctx.restore();

  // Kerbs (red/white), asphalt, edge lines, dashed centre line.
  for (let i = 0; i < LINE_N; i += 5) {
    const a = LINE[i], b = LINE[(i + 5) % LINE_N];
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineWidth = ROAD_HALF * 2 + 30; ctx.lineCap = 'butt';
    ctx.strokeStyle = (i / 5) % 2 ? '#e63946' : '#f8f9fa'; ctx.stroke();
  }
  strokeLine(ctx, ROAD_HALF * 2 + 8, '#495057');
  const asphalt = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  asphalt.addColorStop(0, '#565d66'); asphalt.addColorStop(1, '#434a52');
  strokeLine(ctx, ROAD_HALF * 2, asphalt);
  for (let i = 0; i < 1500; i++) {
    const p = LINE[Math.floor(rnd() * LINE_N)];
    const lat = (rnd() - 0.5) * ROAD_HALF * 1.8;
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(p.x + p.nx * lat, p.y + p.ny * lat, 4, 4);
  }
  strokeLine(ctx, 5, 'rgba(255,255,255,0.85)', [34, 30]);

  // Start/finish checker band and grid slots.
  const s = LINE[START_INDEX];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  for (let row = 0; row < 2; row++) for (let col = 0; col < 12; col++) {
    ctx.fillStyle = (row + col) % 2 ? '#141414' : '#ffffff';
    ctx.fillRect(-14 + row * 14, -ROAD_HALF + col * (ROAD_HALF * 2 / 12), 14, ROAD_HALF * 2 / 12);
  }
  ctx.restore();
  for (let slot = 0; slot < 8; slot++) {
    const back = START_INDEX - 16 - Math.floor(slot / 2) * 17;
    const p = pointAt(back, slot % 2 === 0 ? -42 : 42);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
    ctx.strokeRect(-26, -17, 52, 34); ctx.restore();
  }

  // Grandstand with a crowd along the start straight.
  ctx.save(); ctx.translate(760, 1725);
  ctx.fillStyle = '#343a40'; ctx.fillRect(-330, -16, 660, 128);
  ctx.fillStyle = '#e63946'; ctx.fillRect(-346, -34, 692, 30);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('SUNSET SPEEDWAY', 0, -12);
  const crowd = ['#ffd166', '#4cc9f0', '#ff5d8f', '#f8f9fa', '#80ed99', '#c77dff'];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 62; i++) {
    ctx.fillStyle = crowd[Math.floor(rnd() * crowd.length)];
    ctx.beginPath(); ctx.arc(-318 + i * 10.4 + rnd() * 3, 12 + r * 20, 4.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Trees and tyre stacks (the collision circles).
  for (const o of OBSTACLES) {
    if (o.kind === 'tyres') {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 ? '#f1fa8c' : '#22252a';
        ctx.beginPath(); ctx.arc(o.x, o.y - i * 7, o.r * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3a3f46';
        ctx.beginPath(); ctx.arc(o.x, o.y - i * 7, o.r * 0.36, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.beginPath(); ctx.ellipse(o.x + 9, o.y + 12, o.r * 1.05, o.r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b4423'; ctx.fillRect(o.x - 4, o.y, 8, 16);
      const greens = ['#1e7a34', '#279544', '#35b558'];
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = greens[(i + Math.floor(o.hue * 3)) % 3];
        ctx.beginPath();
        ctx.arc(o.x + Math.cos(i * 2.4 + o.hue * 6) * o.r * 0.45, o.y - 8 + Math.sin(i * 2.4) * o.r * 0.4, o.r * (0.62 - i * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(o.x - o.r * 0.3, o.y - o.r * 0.55, o.r * 0.34, 0, Math.PI * 2); ctx.fill();
    }
  }
  return c;
}
