// Sound, all synthesised: a jet hum that follows the throttle, wind that
// rises with speed, a chime for a clean gate, a thud for a hard arrival.
// Nothing loads, nothing phones home; M mutes.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return; }
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();

    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(band).connect(windGain).connect(ctx.destination);
    wind.start();
  }

  function tone(freq, dur, type = 'sine', gain = 0.16, when = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    const t = ctx.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    start,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; if (windGain) windGain.gain.value = 0; return muted; },
    update(plane, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(55 + plane.throttle * 95 + plane.speed * 0.25, t, 0.12);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + plane.throttle * 0.05 : 0, t, 0.15);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.09, plane.speed / 1600) : 0, t, 0.2);
    },
    gate(combo) { tone(660 + combo * 60, 0.28, 'sine', 0.18); tone(990 + combo * 60, 0.4, 'sine', 0.14, 0.09); },
    miss() { tone(196, 0.35, 'triangle', 0.16); },
    touchdown(soft) { tone(soft ? 140 : 80, 0.3, 'triangle', 0.22); if (soft) { tone(523, 0.3, 'sine', 0.14, 0.12); tone(784, 0.5, 'sine', 0.14, 0.24); } },
    crash() { tone(60, 0.8, 'sawtooth', 0.2); tone(45, 1.1, 'triangle', 0.22, 0.08); },
    stall() { tone(880, 0.12, 'square', 0.05); },
  };
}
