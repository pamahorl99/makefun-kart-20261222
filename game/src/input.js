// Keyboard + mouse/touch input: arrows/WASD drive, Shift drifts, Space uses
// the held item, P pauses, M mutes, R restarts. On-screen pedals for touch.

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, drift: false, item: false };
  const GAME_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  addEventListener('keydown', (e) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // Touch zones: left/right halves steer, bottom-right pedals are drawn by HUD.
  const zones = [
    ['left', 0, 0.42, 0.25, 1], ['right', 0.25, 0.42, 0.5, 1],
    ['brake', 0.72, 0.72, 0.85, 1], ['gas', 0.85, 0.6, 1, 1],
    ['drift', 0.72, 0.42, 0.85, 0.72], ['item', 0.85, 0.3, 1, 0.6],
  ];
  const pointers = new Map();
  function applyTouch() {
    for (const name of Object.keys(touch)) touch[name] = false;
    for (const [x, y] of pointers.values()) {
      for (const [name, x0, y0, x1, y1] of zones) {
        if (x >= x0 && x < x1 && y >= y0 && y < y1) touch[name] = true;
      }
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    pointers.set(e.pointerId, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
    pressed.add('Pointer');
    applyTouch();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const r = canvas.getBoundingClientRect();
    pointers.set(e.pointerId, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
    applyTouch();
  });
  const release = (e) => { pointers.delete(e.pointerId); applyTouch(); };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    controls() {
      const up = keys.has('ArrowUp') || keys.has('KeyW') || touch.gas;
      const down = keys.has('ArrowDown') || keys.has('KeyS') || touch.brake;
      const left = keys.has('ArrowLeft') || keys.has('KeyA') || touch.left;
      const right = keys.has('ArrowRight') || keys.has('KeyD') || touch.right;
      return {
        throttle: up ? 1 : down ? -1 : 0,
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.drift,
      };
    },
    itemPressed() { return pressed.has('Space') || pressed.has('KeyE') || touch.item; },
    wasPressed(code) { return pressed.has(code); },
    endFrame() { pressed.clear(); },
  };
}
