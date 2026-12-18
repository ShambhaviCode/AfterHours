import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type ChatMessage, type SupportResource } from './api';
import { Recorder, Player, micErrorMessage, type Recording } from './audio';
import type { MascotState } from '../components/Mascot';

export type VoiceState = 'ready' | 'listening' | 'processing' | 'thinking' | 'speaking' | 'error';

export const STATE_LABEL: Record<VoiceState, string> = {
  ready: 'Tap and talk',
  listening: 'Listening… tap to finish',
  processing: 'Catching your words…',
  thinking: 'Lumi is thinking…',
  speaking: 'Lumi is speaking',
  error: 'Let’s try that again',
};

export const mascotFor = (s: VoiceState): MascotState =>
  ({ ready: 'idle', listening: 'listening', processing: 'thinking', thinking: 'thinking', speaking: 'speaking', error: 'encouraging' } as const)[s];

interface Options {
  conversationId?: string;
  language?: string;
  autoplay?: boolean;
  onConversation?: (id: string) => void;
}

/** The voice loop: real mic → Amazon Transcribe → Amazon Bedrock → Amazon Polly → playback. */
export function useVoice(opts: Options = {}) {
  const [state, setState] = useState<VoiceState>('ready');
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string | undefined>(opts.conversationId);
  const [support, setSupport] = useState<SupportResource[] | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef(new Recorder());
  const player = useRef(new Player());
  const audioCache = useRef(new Map<string, { mime: string; base64: string }>());
  const lastRecording = useRef<Recording | null>(null);
  const convRef = useRef(conversationId);
  convRef.current = conversationId;

  useEffect(() => {
    const p = player.current;
    p.onEnd = () => {
      setPlayingId(null);
      setPaused(false);
      setState((s) => (s === 'speaking' ? 'ready' : s));
    };
    p.onPause = () => setPaused(true);
    return () => {
      recorder.current.cancel();
      p.stop();
    };
  }, []);

  useEffect(() => {
    if (state !== 'listening') return;
    const t = window.setInterval(() => setElapsed(Math.floor((performance.now() - recorder.current.startedAt) / 1000)), 250);
    return () => window.clearInterval(t);
  }, [state]);

  const fail = (msg: string) => {
    setError(msg);
    setState('error');
  };

  const playAudio = useCallback(async (id: string, audio: { mime: string; base64: string }) => {
    audioCache.current.set(id, audio);
    setPlayingId(id);
    setPaused(false);
    setState('speaking');
    try {
      await player.current.play(audio.base64, audio.mime);
    } catch {
      // Autoplay can be blocked until the person taps; the play button still works.
      setPlayingId(null);
      setState('ready');
    }
  }, []);

  const send = useCallback(
    async (text: string, source: 'voice' | 'text') => {
      const clean = text.trim();
      if (!clean) return;
      setError(null);
      setState('thinking');
      const temp: ChatMessage = { id: `tmp-${Date.now()}`, role: 'user', text: clean, createdAt: new Date().toISOString(), source };
      setMessages((m) => [...m, temp]);
      try {
        const res = await api.chat(clean, { conversationId: convRef.current, source, speak: source === 'voice' || !!opts.autoplay });
        if (!convRef.current) {
          setConversationId(res.conversationId);
          opts.onConversation?.(res.conversationId);
        }
        setMessages((m) => [...m.filter((x) => x.id !== temp.id), res.message, res.reply]);
        if (res.safety) setSupport(res.safety.resources);
        if (res.audio) await playAudio(res.reply.id, res.audio);
        else setState('ready');
      } catch (e) {
        setMessages((m) => m.filter((x) => x.id !== temp.id));
        fail(e instanceof ApiError ? e.message : 'Lumi couldn’t answer just now. Please try again.');
        return clean;
      }
    },
    [opts, playAudio],
  );

  const startListening = useCallback(async () => {
    setError(null);
    player.current.stop();
    setPlayingId(null);
    try {
      recorder.current.onAutoStop = () => void stopListening();
      await recorder.current.start();
      setElapsed(0);
      setState('listening');
    } catch (e) {
      fail(micErrorMessage(e));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopListening = useCallback(async () => {
    if (!recorder.current.active) return;
    const rec = await recorder.current.stop();
    lastRecording.current = rec;
    if (rec.seconds < 0.6) return fail('That was a little short. Hold on a moment longer, then tap to finish.');
    setState('processing');
    try {
      const { transcript } = await api.transcribe(rec.base64, opts.language);
      if (!transcript) return fail('I didn’t quite catch that. Try again a little closer to the mic, or type instead.');
      await send(transcript, 'voice');
    } catch (e) {
      fail(e instanceof ApiError ? e.message : 'Transcription failed. Please try again.');
    }
  }, [opts.language, send]);

  const toggleMic = useCallback(() => {
    if (state === 'listening') return stopListening();
    if (state === 'ready' || state === 'error' || state === 'speaking') return startListening();
  }, [state, startListening, stopListening]);

  const playMessage = useCallback(
    async (msg: ChatMessage) => {
      if (playingId === msg.id) {
        if (paused) {
          await player.current.resume();
          setPaused(false);
          setState('speaking');
        } else player.current.pause();
        return;
      }
      const cached = audioCache.current.get(msg.id);
      try {
        const audio = cached ?? (await api.speak(msg.text)).audio;
        await playAudio(msg.id, audio);
      } catch (e) {
        fail(e instanceof Error ? e.message : 'Playback failed.');
      }
    },
    [playingId, paused, playAudio],
  );

  const stopPlayback = useCallback(() => {
    player.current.stop();
    setPlayingId(null);
    setPaused(false);
    setState((s) => (s === 'speaking' ? 'ready' : s));
  }, []);

  const cancel = useCallback(() => {
    recorder.current.cancel();
    setState('ready');
  }, []);

  const getLevel = useCallback(() => (recorder.current.active ? recorder.current.level() : player.current.level()), []);

  const loadConversation = useCallback(async (id: string) => {
    const res = await api.conversation(id);
    setConversationId(id);
    setMessages(res.messages);
  }, []);

  const reset = useCallback(() => {
    player.current.stop();
    recorder.current.cancel();
    setMessages([]);
    setConversationId(undefined);
    setSupport(null);
    setError(null);
    setState('ready');
  }, []);

  return {
    state,
    error,
    messages,
    conversationId,
    support,
    setSupport,
    playingId,
    paused,
    elapsed,
    lastRecording,
    send,
    toggleMic,
    startListening,
    stopListening,
    playMessage,
    stopPlayback,
    cancel,
    getLevel,
    loadConversation,
    reset,
    clearError: () => {
      setError(null);
      setState('ready');
    },
  };
}
