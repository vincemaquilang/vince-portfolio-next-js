// Calm lake ambience made with the Web Audio API: filtered noise for water lapping
// against the bank and short oscillator chirps for crickets. No audio files.
// Create it only from a user gesture (browsers block audio that starts on its own).

export const SOUND_KEY = 'vm-intro-sound';
const LEVEL = 0.32; // master volume once faded in; kept low in the mix

function noiseBuffer(ctx, seconds) {
  // brown-ish noise: integrated white noise, soft and low like water
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.02) * 0.995;
      d[i] = last * 3.2;
    }
    // tilt the buffer so its end meets its start: no click where the loop wraps
    const drift = d[len - 1] - d[0];
    for (let i = 0; i < len; i++) d[i] -= (drift * i) / (len - 1);
  }
  return buf;
}

export function startLakeAmbience() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const now = ctx.currentTime;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(LEVEL, now + 2);
  master.connect(ctx.destination);

  // ---- water: looping noise through a low-pass, swelling slowly like small waves
  const water = ctx.createBufferSource();
  water.buffer = noiseBuffer(ctx, 4);
  water.loop = true;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 520;
  lowpass.Q.value = 0.4;
  const lap = ctx.createGain();
  lap.gain.value = 0.55;
  const swell = ctx.createOscillator(); // slow waves
  swell.frequency.value = 0.17;
  const swellDepth = ctx.createGain();
  swellDepth.gain.value = 0.25;
  const ripple = ctx.createOscillator(); // quicker lapping on top
  ripple.frequency.value = 0.61;
  const rippleDepth = ctx.createGain();
  rippleDepth.gain.value = 0.12;
  const sweep = ctx.createOscillator(); // the filter opens a little with each wave
  sweep.frequency.value = 0.17;
  const sweepDepth = ctx.createGain();
  sweepDepth.gain.value = 180;
  swell.connect(swellDepth).connect(lap.gain);
  ripple.connect(rippleDepth).connect(lap.gain);
  sweep.connect(sweepDepth).connect(lowpass.frequency);
  water.connect(lowpass).connect(lap).connect(master);
  [water, swell, ripple, sweep].forEach((n) => n.start(now));

  // ---- crickets: bursts of short high pulses, scheduled a little ahead
  const crickets = ctx.createGain();
  crickets.gain.value = 0.05;
  crickets.connect(master);
  let next = now + 1.2;
  function chirp(at) {
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) pan.pan.value = Math.random() * 1.6 - 0.8;
    const out = pan || crickets;
    if (pan) pan.connect(crickets);
    const pitch = 4200 + Math.random() * 700;
    const pulses = 3 + Math.floor(Math.random() * 2);
    for (let p = 0; p < pulses; p++) {
      const t = at + p * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = pitch;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(1, t + 0.008);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      osc.connect(env).connect(out);
      osc.start(t);
      osc.stop(t + 0.045);
    }
  }
  const timer = setInterval(() => {
    while (next < ctx.currentTime + 1) {
      chirp(next);
      next += 0.9 + Math.random() * 1.8;
    }
  }, 400);

  let stopped = false;
  return {
    ctx,
    // fade out, then release the audio device
    stop(fade = 0.6) {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(0, t + fade);
      setTimeout(() => ctx.close().catch(() => {}), fade * 1000 + 100);
    },
  };
}

export function readSoundPref() {
  try {
    return localStorage.getItem(SOUND_KEY) === 'on';
  } catch {
    return false;
  }
}

export function writeSoundPref(on) {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // private mode: the choice just isn't remembered
  }
}
