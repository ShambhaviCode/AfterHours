/**
 * AfterHours soundscape, generated live with Web Audio (no audio files):
 * a slow, breathing winter pad, soft wind, occasional chimes, and gentle UI clicks.
 * It ducks automatically while the mic records or Lumi speaks, so it never
 * reaches Amazon Transcribe or talks over Polly.
 */
const KEY = 'ah.sound';

interface Prefs {
  ambient: boolean;
  clicks: boolean;
}

let prefs: Prefs = (() => {
  try {
    return { ambient: true, clicks: true, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ambient: true, clicks: true };
  }
})();

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let ambientBus: GainNode | null = null;
let chimeTimer: number | undefined;
let ducked = 0;
const listeners = new Set<() => void>();

export const getSoundPrefs = () => prefs;
export function onSoundChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function emit() {
  localStorage.setItem(KEY, JSON.stringify(prefs));
  listeners.forEach((f) => f());
}

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext();
  } catch {
    return null;
  }
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
  return ctx;
}

function buildAmbient() {
  if (!ctx || !master || ambientBus) return;
  const c = ctx;
  ambientBus = c.createGain();
  ambientBus.gain.value = 0;
  ambientBus.connect(master);

  // Warm pad: Fmaj9-ish voicing through a soft low-pass, slowly "breathing".
  const pad = c.createGain();
  pad.gain.value = 0.045;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900;
  pad.connect(lp).connect(ambientBus);
  [174.6, 220, 261.6, 329.6, 392].forEach((f, i) => {
    const o = c.createOscillator();
    o.type = i % 2 ? 'sine' : 'triangle';
    o.frequency.value = f;
    o.detune.value = (i - 2) * 4;
    const g = c.createGain();
    g.gain.value = 0.18;
    o.connect(g).connect(pad);
    o.start();
  });
  const breath = c.createOscillator();
  breath.frequency.value = 0.08;
  const breathDepth = c.createGain();
  breathDepth.gain.value = 0.018;
  breath.connect(breathDepth).connect(pad.gain);
  breath.start();

  // Soft wind: filtered noise with a slow sweep.
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const noise = c.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 500;
  bp.Q.value = 0.7;
  const wind = c.createGain();
  wind.gain.value = 0.012;
  noise.connect(bp).connect(wind).connect(ambientBus);
  noise.start();
  const sweep = c.createOscillator();
  sweep.frequency.value = 0.05;
  const sweepDepth = c.createGain();
  sweepDepth.gain.value = 250;
  sweep.connect(sweepDepth).connect(bp.frequency);
  sweep.start();

  scheduleChime();
}

function scheduleChime() {
  window.clearTimeout(chimeTimer);
  chimeTimer = window.setTimeout(() => {
    if (ctx && ambientBus && prefs.ambient) {
      const notes = [523.3, 587.3, 659.3, 784, 880, 1046.5];
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = notes[Math.floor(Math.random() * notes.length)];
      const g = ctx.createGain();
      const t = ctx.currentTime;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      o.connect(g).connect(ambientBus);
      o.start(t);
      o.stop(t + 3.6);
    }
    scheduleChime();
  }, 5000 + Math.random() * 7000);
}

function applyAmbient() {
  if (!ctx || !ambientBus) return;
  const target = prefs.ambient && ducked === 0 ? 1 : 0;
  ambientBus.gain.cancelScheduledValues(ctx.currentTime);
  ambientBus.gain.setTargetAtTime(target, ctx.currentTime, target ? 1.2 : 0.15);
}

/** Call on the first user gesture: browsers only allow audio after one. */
export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  if (prefs.ambient) {
    buildAmbient();
    applyAmbient();
  }
}

export function setAmbient(on: boolean) {
  prefs = { ...prefs, ambient: on };
  if (on) unlockAudio();
  applyAmbient();
  emit();
}

export function setClicks(on: boolean) {
  prefs = { ...prefs, clicks: on };
  emit();
}

/** Lower the soundscape while recording or while Lumi speaks. Calls nest. */
export function duck(on: boolean) {
  ducked = Math.max(0, ducked + (on ? 1 : -1));
  applyAmbient();
}

export function click() {
  if (!prefs.clicks || ducked) return;
  const c = ensure();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(740, t);
  o.frequency.exponentialRampToValueAtTime(520, t + 0.08);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.13);
}
