// WebAudio synth only: no audio files. Engine hum follows thrust, and short
// blips mark scans, slingshots, discoveries, flares and docking.

export function makeAudio() {
  let ctx = null;
  let hum = null;
  let humGain = null;
  let enabled = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      hum.connect(filter);
      filter.connect(humGain);
      humGain.connect(ctx.destination);
      hum.start();
      enabled = true;
      return true;
    } catch (e) {
      return false;
    }
  }

  // Unlock audio on the first user gesture (browsers require it).
  function unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }

  function blip(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') return; // no sound before a user gesture
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock,
    // Engine hum volume follows thrust (0..1).
    setThrust(level) {
      if (!ensure() || !humGain) return;
      humGain.gain.setTargetAtTime(level * 0.05, ctx.currentTime, 0.08);
      hum.frequency.setTargetAtTime(52 + level * 40, ctx.currentTime, 0.1);
    },
    scan() { blip(880, 0.35, 'sine', 0.1, 1320); },
    slingshot() { blip(220, 0.6, 'sine', 0.16, 880); },
    discovery() { blip(660, 0.18, 'triangle', 0.14); setTimeout(() => blip(990, 0.3, 'triangle', 0.14), 140); },
    mission() { blip(523, 0.16, 'triangle', 0.13); setTimeout(() => blip(784, 0.28, 'triangle', 0.13), 130); },
    alarm() { blip(440, 0.4, 'square', 0.07, 330); },
    dock() { blip(392, 0.2, 'sine', 0.12); setTimeout(() => blip(523, 0.25, 'sine', 0.12), 150); },
    hurt() { blip(140, 0.25, 'sawtooth', 0.12, 90); },
    get on() { return enabled; },
  };
}
