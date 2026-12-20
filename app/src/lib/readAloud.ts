import { api } from './api';
import { Player } from './audio';
import { isDemo } from './config';

/** "Read this screen to me": reads the visible screen with Amazon Polly (device voice in demo mode). */
const player = new Player();
let speaking = false;
const listeners = new Set<(on: boolean) => void>();
export const onReadAloud = (fn: (on: boolean) => void): (() => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const set = (on: boolean) => {
  speaking = on;
  listeners.forEach((f) => f(on));
};
player.onEnd = () => set(false);

export function screenText(): string {
  const main = document.querySelector('.app-scroll main') as HTMLElement | null;
  if (!main) return '';
  // innerText of the live element keeps the visual line breaks, so sentences read naturally.
  const text = (main.innerText || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (/[.,!?:;…]$/.test(l) ? l : `${l}.`))
    .join(' ')
    .replace(/\s+/g, ' ');
  return text.slice(0, 1500);
}

export function stopReading() {
  player.stop();
  window.speechSynthesis?.cancel();
  set(false);
}

export async function readScreen(): Promise<void> {
  if (speaking) return stopReading();
  const text = screenText();
  if (!text) return;
  set(true);
  if (!isDemo()) {
    try {
      const { audio } = await api.speak(text);
      await player.play(audio.base64, audio.mime);
      return;
    } catch {
      /* fall back to the device voice */
    }
  }
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.98;
    u.onend = () => set(false);
    u.onerror = () => set(false);
    window.speechSynthesis.speak(u);
  } else set(false);
}
