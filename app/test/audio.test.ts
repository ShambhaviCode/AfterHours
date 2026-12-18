import { describe, it, expect } from 'vitest';
import { resample, floatToPcm16, pcmToWav, bytesToBase64 } from '../src/lib/audio';

describe('audio encoding', () => {
  it('resamples 48 kHz to 16 kHz', () => {
    const input = new Float32Array(48000).map((_, i) => Math.sin(i / 10));
    const out = resample(input, 48000);
    expect(out.length).toBe(16000);
    expect(out[1]).toBeCloseTo(input[3], 5);
  });
  it('clips and converts to PCM16', () => {
    const pcm = floatToPcm16(new Float32Array([0, 1, -1, 2, -2, 0.5]));
    expect([...pcm]).toEqual([0, 32767, -32768, 32767, -32768, 16383]);
  });
  it('writes a valid WAV header', async () => {
    const wav = pcmToWav(new Int16Array(160));
    const buf = new Uint8Array(await wav.arrayBuffer());
    expect(String.fromCharCode(...buf.slice(0, 4))).toBe('RIFF');
    expect(String.fromCharCode(...buf.slice(8, 12))).toBe('WAVE');
    expect(buf.length).toBe(44 + 320);
    expect(new DataView(buf.buffer).getUint32(24, true)).toBe(16000);
  });
  it('base64-encodes large buffers', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i % 256);
    const b64 = bytesToBase64(bytes);
    expect(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))).toEqual(bytes);
  });
});
