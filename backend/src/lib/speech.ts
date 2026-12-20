import {
  TranscribeStreamingClient,
  StartStreamTranscriptionCommand,
  type AudioStream,
  type LanguageCode,
} from '@aws-sdk/client-transcribe-streaming';
import { PollyClient, SynthesizeSpeechCommand, type VoiceId, type LanguageCode as PollyLang } from '@aws-sdk/client-polly';
import { languageOf } from './languages.js';

export const transcribeClient = new TranscribeStreamingClient({});
export const polly = new PollyClient({});

export const SAMPLE_RATE = 16000;
const CHUNK_BYTES = 8192; // ~256 ms of 16 kHz mono PCM16, under Transcribe's 32 KB frame cap

async function* chunks(pcm: Uint8Array): AsyncIterable<AudioStream> {
  for (let i = 0; i < pcm.length; i += CHUNK_BYTES) {
    yield { AudioEvent: { AudioChunk: pcm.subarray(i, i + CHUNK_BYTES) } };
  }
}

/** Transcribe a complete 16 kHz mono PCM16 (little-endian) utterance with Amazon Transcribe streaming. */
export async function transcribePcm(pcm: Uint8Array, language: string): Promise<string> {
  const lang = languageOf(language);
  const res = await transcribeClient.send(
    new StartStreamTranscriptionCommand({
      LanguageCode: lang.code as LanguageCode,
      MediaEncoding: 'pcm',
      MediaSampleRateHertz: SAMPLE_RATE,
      AudioStream: chunks(pcm),
    }),
  );
  const parts: string[] = [];
  for await (const event of res.TranscriptResultStream ?? []) {
    for (const result of event.TranscriptEvent?.Transcript?.Results ?? []) {
      if (!result.IsPartial) {
        const t = result.Alternatives?.[0]?.Transcript;
        if (t) parts.push(t);
      }
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function escapeSsml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/** Speak text with an Amazon Polly neural voice. Returns MP3 bytes. */
export async function synthesize(text: string, language: string, voiceStyle: 'calm' | 'bright' = 'calm', rate = 100): Promise<Uint8Array> {
  const lang = languageOf(language);
  const clean = text.replace(/[*_#`>]/g, '').slice(0, 2900);
  const pct = Math.min(130, Math.max(70, Math.round(rate)));
  const res = await polly.send(
    new SynthesizeSpeechCommand({
      Engine: 'neural',
      OutputFormat: 'mp3',
      VoiceId: lang.voices[voiceStyle] as VoiceId,
      LanguageCode: lang.code as PollyLang,
      TextType: 'ssml',
      Text: `<speak><prosody rate="${pct}%">${escapeSsml(clean)}</prosody></speak>`,
    }),
  );
  if (!res.AudioStream) throw new Error('Polly returned no audio');
  return await res.AudioStream.transformToByteArray();
}
