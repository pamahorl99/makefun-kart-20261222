// Tiny WebAudio synth: engine hum that follows speed, pickup/boost/spin
// blips, countdown beeps and a cheerful bass-and-arp loop. No audio files.

export function makeSound() {
  let ctx = null, master = null, engine = null, engineGain = null, muted = false, noteTimer = 0, step = 0;
  const BASS = [110, 110, 131, 110, 98, 98, 147, 131];
  const ARP = [440, 554, 659, 554, 523, 659, 784, 659];

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 70;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engine.connect(filter); filter.connect(engineGain); engineGain.connect(master);
      engine.start();
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type = 'square', vol = 0.16, slide = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; },
    beep(final) { tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.2); },
    pickup() { tone(660, 0.1); setTimeout(() => tone(990, 0.14), 70); },
    boost() { tone(220, 0.35, 'sawtooth', 0.12, 520); },
    spin() { tone(700, 0.5, 'triangle', 0.18, -560); },
    bump() { tone(120, 0.12, 'triangle', 0.2, -50); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'square', 0.16), i * 130)); },
    update(dt, speedRatio, racing) {
      if (!ctx) return;
      if (engineGain) {
        engineGain.gain.value += ((racing && !muted ? 0.035 + speedRatio * 0.05 : 0) - engineGain.gain.value) * 0.1;
        engine.frequency.value = 65 + speedRatio * 190;
      }
      if (racing && !muted) {
        noteTimer -= dt;
        if (noteTimer <= 0) {
          noteTimer = 0.21;
          tone(BASS[step % 8], 0.2, 'triangle', 0.10);
          if (step % 2 === 0) tone(ARP[(step / 2) % 8], 0.16, 'square', 0.045);
          step++;
        }
      }
    },
  };
}
