/**
 * AfterHours soundscape, generated live with Web Audio (no audio files):
 * a soft music-box melody over a very quiet warm chord (no noise), and gentle UI clicks.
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

  // A very quiet, warm chord of pure sine tones (no noise, nothing that hums like a fan).
  const pad = c.createGain();
  pad.gain.value = 0.018;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  pad.connect(lp).connect(ambientBus);
  [261.6, 329.6, 392].forEach((f) => {
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    o.connect(pad);
    o.start();
  });
  const breath = c.createOscillator();
  breath.frequency.value = 0.07;
  const breathDepth = c.createGain();
  breathDepth.gain.value = 0.008;
  breath.connect(breathDepth).connect(pad.gain);
  breath.start();

  scheduleChime();
}

// Soft music-box melody: pentatonic notes, gentle attack, long fade.
const MELODY = [523.3, 659.3, 784, 659.3, 587.3, 523.3, 440, 523.3, 587.3, 784, 880, 784];
let step = 0;

function bell(freq: number, when: number, gain: number) {
  if (!ctx || !ambientBus) return;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = freq;
  const h = ctx.createOscillator(); // a quiet octave overtone makes it sound like a music box
  h.type = 'sine';
  h.frequency.value = freq * 2;
  const hg = ctx.createGain();
  hg.gain.value = 0.25;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain, when + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 2.8);
  o.connect(g);
  h.connect(hg).connect(g);
  g.connect(ambientBus);
  o.start(when);
  h.start(when);
  o.stop(when + 2.9);
  h.stop(when + 2.9);
}

function scheduleChime() {
  window.clearTimeout(chimeTimer);
  chimeTimer = window.setTimeout(() => {
    if (ctx && ambientBus && prefs.ambient && ducked === 0) {
      const t = ctx.currentTime + 0.05;
      bell(MELODY[step % MELODY.length], t, 0.03);
      if (step % 4 === 3) bell(MELODY[(step + 2) % MELODY.length] / 2, t + 0.4, 0.018);
      step++;
    }
    scheduleChime();
  }, 1400 + Math.random() * 900);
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
