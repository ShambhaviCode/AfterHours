import { useEffect, useRef } from 'react';

/**
 * Live waveform driven only by real audio levels (microphone or Polly playback).
 * When inactive it draws a calm flat line — it never animates on its own.
 */
export function Waveform({
  getLevel,
  active,
  color = '#5CC595',
  height = 64,
  bars = 42,
}: {
  getLevel?: () => number;
  active: boolean;
  color?: string;
  height?: number;
  bars?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const history = useRef<number[]>([]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let raf = 0;
    let last = 0;
    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      if (canvas.width !== w * dpr) {
        canvas.width = w * dpr;
        canvas.height = height * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (active && getLevel && t - last > 45) {
        last = t;
        history.current.push(getLevel());
        if (history.current.length > bars) history.current.shift();
      }
      ctx.clearRect(0, 0, w, height);
      const gap = w / bars;
      const bw = Math.max(3, gap * 0.55);
      ctx.fillStyle = color;
      const h = history.current;
      for (let i = 0; i < bars; i++) {
        const lvl = active ? h[i - (bars - h.length)] ?? 0 : 0;
        const bh = Math.max(4, Math.min(height - 4, lvl * height * 1.1));
        const x = i * gap + (gap - bw) / 2;
        const y = (height - bh) / 2;
        ctx.globalAlpha = active ? 0.45 + 0.55 * Math.min(1, lvl * 2) : 0.35;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, bw / 2);
        ctx.fill();
      }
      if (active) raf = requestAnimationFrame(draw);
    };
    if (!active) history.current = [];
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [active, getLevel, color, height, bars]);

  return <canvas ref={ref} style={{ width: '100%', height }} aria-hidden="true" />;
}
