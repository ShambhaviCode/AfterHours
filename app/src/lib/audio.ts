/**
 * Real microphone capture for AfterHours.
 * - Captures only between start() and stop(); the stream is fully released afterwards.
 * - An AnalyserNode exposes live input level for the waveform and mascot.
 * - Output: 16 kHz mono PCM16 (for Amazon Transcribe streaming) and an optional WAV blob.
 */
import { duck } from './sound';

export const TARGET_RATE = 16000;
export const MAX_SECONDS = 90;

export type MicErrorKind = 'unsupported' | 'denied' | 'no-device' | 'insecure' | 'unknown';

export class MicError extends Error {
  constructor(public kind: MicErrorKind, message: string) {
    super(message);
  }
}

export function micErrorMessage(err: unknown): string {
  if (err instanceof MicError) return err.message;
  return 'The microphone couldn’t start. You can type instead.';
}

export async function micPermission(): Promise<PermissionState | 'unknown'> {
  try {
    const p = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    return p?.state ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Linear-interpolation resample of Float32 audio to 16 kHz. */
export function resample(input: Float32Array, fromRate: number, toRate = TARGET_RATE): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const outLen = Math.floor(input.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.floor(pos);
    const i1 = Math.min(i0 + 1, input.length - 1);
    const frac = pos - i0;
    out[i] = input[i0] * (1 - frac) + input[i1] * frac;
  }
  return out;
}

export function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(bin);
}

export function pcmToWav(pcm: Int16Array, rate = TARGET_RATE): Blob {
  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length * 2, true);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return new Blob([buf], { type: 'audio/wav' });
}

export interface Recording {
  pcm: Int16Array;
  base64: string;
  seconds: number;
  wav: () => Blob;
}

export class Recorder {
  private ctx?: AudioContext;
  private stream?: MediaStream;
  private node?: AudioWorkletNode;
  private source?: MediaStreamAudioSourceNode;
  private chunks: Float32Array[] = [];
  private length = 0;
  private timer?: number;
  analyser?: AnalyserNode;
  startedAt = 0;
  onAutoStop?: () => void;

  get active() {
    return !!this.stream;
  }

  async start() {
    if (!window.isSecureContext) throw new MicError('insecure', 'The microphone needs a secure (https) connection.');
    if (!navigator.mediaDevices?.getUserMedia) throw new MicError('unsupported', 'This browser can’t record audio. You can type instead.');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (e: any) {
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError')
        throw new MicError('denied', 'Microphone access is off. Allow it in your browser’s site settings, or type instead.');
      if (e?.name === 'NotFoundError') throw new MicError('no-device', 'No microphone was found. You can type instead.');
      throw new MicError('unknown', 'The microphone couldn’t start. You can type instead.');
    }
    this.ctx = new AudioContext();
    await this.ctx.audioWorklet.addModule('/pcm-worklet.js');
    this.source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.6;
    this.node = new AudioWorkletNode(this.ctx, 'pcm-capture');
    this.node.port.onmessage = (e: MessageEvent<Float32Array>) => {
      this.chunks.push(e.data);
      this.length += e.data.length;
    };
    this.source.connect(this.analyser);
    this.source.connect(this.node);
    // Worklet must reach the destination to be pulled; a muted gain keeps it silent.
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    this.node.connect(mute).connect(this.ctx.destination);
    this.chunks = [];
    this.length = 0;
    this.startedAt = performance.now();
    duck(true);
    this.timer = window.setTimeout(() => this.onAutoStop?.(), MAX_SECONDS * 1000);
  }

  /** Current input level, 0..1, from the live analyser (RMS of the time-domain signal). */
  level(): number {
    if (!this.analyser) return 0;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const s of buf) sum += s * s;
    return Math.min(1, Math.sqrt(sum / buf.length) * 4);
  }

  async stop(): Promise<Recording> {
    const rate = this.ctx?.sampleRate ?? 48000;
    window.clearTimeout(this.timer);
    this.release();
    const all = new Float32Array(this.length);
    let o = 0;
    for (const c of this.chunks) {
      all.set(c, o);
      o += c.length;
    }
    this.chunks = [];
    const pcm = floatToPcm16(resample(all, rate));
    return {
      pcm,
      base64: bytesToBase64(new Uint8Array(pcm.buffer)),
      seconds: pcm.length / TARGET_RATE,
      wav: () => pcmToWav(pcm),
    };
  }

  cancel() {
    window.clearTimeout(this.timer);
    this.release();
    this.chunks = [];
  }

  private release() {
    if (this.stream) duck(false);
    this.node?.port.close();
    this.node?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.ctx?.close().catch(() => {});
    this.stream = undefined;
    this.node = undefined;
    this.source = undefined;
    this.analyser = undefined;
    this.ctx = undefined;
  }
}

/** Plays Polly MP3 audio and exposes the real output level so Lumi can "talk" in time. */
export class Player {
  private audio?: HTMLAudioElement;
  private ctx?: AudioContext;
  private analyser?: AnalyserNode;
  private url?: string;
  onEnd?: () => void;
  onPause?: () => void;

  get playing() {
    return !!this.audio && !this.audio.paused;
  }
  get loaded() {
    return !!this.audio;
  }

  async play(base64: string, mime = 'audio/mpeg') {
    this.stop();
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    this.url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = new Audio(this.url);
    this.audio = a;
    try {
      this.ctx = new AudioContext();
      const src = this.ctx.createMediaElementSource(a);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      src.connect(this.analyser).connect(this.ctx.destination);
    } catch {
      /* level falls back to 0.5 while playing */
    }
    a.onended = () => {
      this.onEnd?.();
      this.cleanup();
    };
    duck(true);
    this.ducking = true;
    a.onpause = () => {
      if (!a.ended) this.onPause?.();
    };
    try {
      await a.play();
    } catch (e) {
      this.cleanup();
      throw e;
    }
  }

  pause() {
    this.audio?.pause();
  }
  async resume() {
    await this.ctx?.resume();
    await this.audio?.play();
  }
  stop() {
    if (this.audio) {
      this.audio.onpause = null;
      this.audio.pause();
    }
    this.cleanup();
  }

  level(): number {
    if (!this.playing) return 0;
    if (!this.analyser) return 0.5;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const s of buf) sum += s * s;
    return Math.min(1, Math.sqrt(sum / buf.length) * 5);
  }

  private ducking = false;
  private cleanup() {
    if (this.ducking) duck(false);
    this.ducking = false;
    this.ctx?.close().catch(() => {});
    if (this.url) URL.revokeObjectURL(this.url);
    this.audio = undefined;
    this.ctx = undefined;
    this.analyser = undefined;
    this.url = undefined;
  }
}
