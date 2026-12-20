import { useEffect, useId, useRef } from 'react';

/**
 * Lumi — AfterHours' original companion: a small glowing firefly-moon puff.
 * Each state maps to a real app state (welcome, idle, listening, thinking, speaking,
 * encouraging, celebrating). Listening/speaking read a live audio level via getLevel().
 */
export type MascotState = 'welcome' | 'idle' | 'listening' | 'thinking' | 'speaking' | 'encouraging' | 'celebrating';

interface Props {
  state?: MascotState;
  size?: number;
  getLevel?: () => number;
  className?: string;
  label?: string;
}

const LABELS: Record<MascotState, string> = {
  welcome: 'Lumi waving hello',
  idle: 'Lumi, your companion',
  listening: 'Lumi is listening',
  thinking: 'Lumi is thinking',
  speaking: 'Lumi is speaking',
  encouraging: 'Lumi cheering you on',
  celebrating: 'Lumi celebrating',
};

export function Mascot({ state = 'idle', size = 180, getLevel, className = '', label }: Props) {
  const uid = useId().replace(/:/g, '');
  const mouthRef = useRef<SVGEllipseElement>(null);
  const glowL = useRef<SVGCircleElement>(null);
  const glowR = useRef<SVGCircleElement>(null);
  const live = state === 'listening' || state === 'speaking';

  useEffect(() => {
    if (!live || !getLevel) return;
    let raf = 0;
    let smooth = 0;
    const tick = () => {
      const l = getLevel();
      smooth = smooth * 0.6 + l * 0.4;
      if (mouthRef.current) mouthRef.current.setAttribute('ry', String(2 + smooth * 13));
      const r = String(7 + smooth * 8);
      glowL.current?.setAttribute('r', r);
      glowR.current?.setAttribute('r', r);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, getLevel]);

  const happy = state === 'celebrating' || state === 'encouraging';
  const wide = state === 'listening';
  const lookUp = state === 'thinking';
  const motion = state === 'celebrating' ? 'lumi-bounce' : 'lumi-float';

  return (
    <svg
      viewBox="0 0 200 215"
      width={size}
      height={(size * 215) / 200}
      className={`${motion} ${className}`}
      role="img"
      aria-label={label ?? LABELS[state]}
      style={{ overflow: 'visible' }}
    >
      <defs>
        <radialGradient id={`body${uid}`} cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFF8DC" />
          <stop offset="0.45" stopColor="#FFE07E" />
          <stop offset="1" stopColor="#FFAE7E" />
        </radialGradient>
        <radialGradient id={`glow${uid}`}>
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="0.35" stopColor="#E6DAFF" />
          <stop offset="1" stopColor="#C9B4FF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`wing${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E5F1FF" />
          <stop offset="1" stopColor="#BCDCFF" />
        </linearGradient>
      </defs>

      <ellipse cx="100" cy="205" rx={state === 'celebrating' ? 36 : 46} ry="7" fill="#3A2240" opacity="0.1" />

      {/* wings */}
      <path className="lumi-wing-l" d="M48 92 C14 70 10 112 34 124 C44 128 52 118 56 108 Z" fill={`url(#wing${uid})`} stroke="#9CC4F0" strokeWidth="2" opacity="0.95" />
      <path className="lumi-wing-r" d="M152 92 C186 70 190 112 166 124 C156 128 148 118 144 108 Z" fill={`url(#wing${uid})`} stroke="#9CC4F0" strokeWidth="2" opacity="0.95" />

      {/* antennae */}
      <path d="M84 64 Q76 38 62 26" stroke="#E9B73F" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M116 64 Q124 38 138 26" stroke="#E9B73F" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle ref={glowL} cx="62" cy="24" r="12" fill={`url(#glow${uid})`} />
      <circle ref={glowR} cx="138" cy="24" r="12" fill={`url(#glow${uid})`} />
      <circle cx="62" cy="24" r="6.5" fill="#C9B4FF" stroke="#8A6FE0" strokeWidth="2" />
      <circle cx="138" cy="24" r="6.5" fill="#C9B4FF" stroke="#8A6FE0" strokeWidth="2" />

      {/* arms */}
      <ellipse cx="42" cy="146" rx="13" ry="17" fill="#FFC98F" stroke="#E9A35A" strokeWidth="2" transform="rotate(25 42 146)" />
      <g className={state === 'welcome' || state === 'celebrating' ? 'lumi-arm-wave' : ''}>
        <ellipse
          cx={state === 'welcome' || state === 'celebrating' ? 166 : 158}
          cy={state === 'welcome' || state === 'celebrating' ? 112 : 146}
          rx="13"
          ry="17"
          fill="#FFC98F"
          stroke="#E9A35A"
          strokeWidth="2"
          transform={state === 'welcome' || state === 'celebrating' ? 'rotate(-30 166 112)' : 'rotate(-25 158 146)'}
        />
      </g>

      {/* body */}
      <path
        d="M100 54 C146 54 170 92 168 134 C166 176 136 196 100 196 C64 196 34 176 32 134 C30 92 54 54 100 54 Z"
        fill={`url(#body${uid})`}
        stroke="#E9A35A"
        strokeWidth="2.5"
      />
      <ellipse cx="76" cy="86" rx="15" ry="9" fill="#FFFFFF" opacity="0.7" transform="rotate(-28 76 86)" />
      <ellipse cx="100" cy="160" rx="40" ry="24" fill="#FFFFFF" opacity="0.35" />

      {/* cheeks */}
      <ellipse cx="62" cy="136" rx="12" ry="7" fill="#FF8A73" opacity="0.55" />
      <ellipse cx="138" cy="136" rx="12" ry="7" fill="#FF8A73" opacity="0.55" />

      {/* eyes */}
      {happy ? (
        <g stroke="#3A2240" strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M68 118 Q78 106 88 118" />
          <path d="M112 118 Q122 106 132 118" />
        </g>
      ) : (
        <g className="lumi-eyes">
          <ellipse cx="78" cy="116" rx={wide ? 9 : 8} ry={wide ? 12 : 10} fill="#3A2240" />
          <ellipse cx="122" cy="116" rx={wide ? 9 : 8} ry={wide ? 12 : 10} fill="#3A2240" />
          <circle cx={lookUp ? 82 : 81} cy={lookUp ? 109 : 111} r="3.4" fill="#fff" />
          <circle cx={lookUp ? 126 : 125} cy={lookUp ? 109 : 111} r="3.4" fill="#fff" />
          <circle cx="75" cy="121" r="1.6" fill="#fff" opacity="0.8" />
          <circle cx="119" cy="121" r="1.6" fill="#fff" opacity="0.8" />
        </g>
      )}
      {lookUp && (
        <g stroke="#3A2240" strokeWidth="3.5" strokeLinecap="round">
          <path d="M68 98 L86 95" />
          <path d="M114 95 L132 98" />
        </g>
      )}

      {/* mouth */}
      {state === 'speaking' || state === 'listening' ? (
        <ellipse ref={mouthRef} cx="100" cy="140" rx={state === 'listening' ? 6 : 9} ry={state === 'listening' ? 4 : 6} fill="#3A2240" />
      ) : state === 'celebrating' ? (
        <g>
          <path d="M84 134 Q100 160 116 134 Z" fill="#3A2240" stroke="#3A2240" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="100" cy="146" rx="7" ry="4.5" fill="#FF8A9A" />
        </g>
      ) : state === 'thinking' ? (
        <circle cx="104" cy="141" r="4.5" fill="#3A2240" />
      ) : (
        <path d={happy ? 'M86 136 Q100 152 114 136' : 'M88 137 Q100 147 112 137'} stroke="#3A2240" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      )}

      {/* state extras */}
      {state === 'thinking' && (
        <g fill="#8A6FE0">
          <circle className="think-dot" cx="156" cy="62" r="5" style={{ animationDelay: '0s' }} />
          <circle className="think-dot" cx="170" cy="46" r="7" style={{ animationDelay: '0.2s' }} />
          <circle className="think-dot" cx="188" cy="26" r="9" style={{ animationDelay: '0.4s' }} />
        </g>
      )}
      {state === 'listening' && (
        <g stroke="#5CC595" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.9">
          <path className="think-dot" d="M178 120 Q186 134 178 148" />
          <path className="think-dot" d="M190 112 Q202 134 190 156" style={{ animationDelay: '0.25s' }} />
        </g>
      )}
      {state === 'celebrating' && (
        <g fill="#FFC531">
          <path className="sparkle" d="M22 60 l5 12 12 5 -12 5 -5 12 -5 -12 -12 -5 12 -5z" />
          <path className="sparkle" d="M176 150 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4z" style={{ animationDelay: '0.5s' }} />
          <path className="sparkle" fill="#FF8A73" d="M170 56 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" style={{ animationDelay: '0.9s' }} />
        </g>
      )}
      {state === 'encouraging' && (
        <path className="sparkle" d="M168 70 c-6-10-20-4-14 8 l14 14 14-14 c6-12-8-18-14-8z" fill="#FF8A73" />
      )}
    </svg>
  );
}
