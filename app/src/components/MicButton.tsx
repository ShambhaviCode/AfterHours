import { useEffect, useRef } from 'react';
import { Icon, Spinner } from './ui';
import type { VoiceState } from '../lib/useVoice';

/** The voice focal point. The outer ring scales with the real microphone level. */
export function MicButton({ state, onClick, getLevel, size = 112 }: { state: VoiceState; onClick: () => void; getLevel: () => number; size?: number }) {
  const ring = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (state !== 'listening') {
      if (ring.current) ring.current.style.transform = 'scale(1)';
      return;
    }
    let raf = 0;
    const tick = () => {
      if (ring.current) ring.current.style.transform = `scale(${1 + getLevel() * 0.45})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, getLevel]);

  const busy = state === 'processing' || state === 'thinking';
  const label =
    state === 'listening' ? 'Stop recording and send' : state === 'speaking' ? 'Interrupt and start talking' : busy ? 'Working on it' : 'Start talking';
  const wrap = size + 20;
  return (
    <div className="mic-wrap" style={{ width: wrap, height: wrap }}>
      <span ref={ring} className="mic-ring" style={{ background: state === 'listening' ? 'var(--coral-soft)' : 'var(--mint)' }} />
      {state === 'ready' && <span className="mic-pulse" />}
      <button
        type="button"
        className={`mic-btn ${state === 'listening' ? 'recording' : ''} ${busy ? 'busy' : ''}`}
        style={{ width: size, height: size }}
        onClick={onClick}
        disabled={busy}
        aria-label={label}
        aria-pressed={state === 'listening'}
      >
        {busy ? <Spinner size={38} /> : <Icon name={state === 'listening' ? 'stop' : 'mic'} size={size * 0.38} stroke={2.6} fill={state === 'listening'} />}
      </button>
    </div>
  );
}
