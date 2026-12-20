import { SoundMenu } from './Extras';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import type { SupportResource } from '../lib/api';

/* ---------------- Icons ---------------- */
const paths: Record<string, ReactNode> = {
  back: <path d="M15 5l-7 7 7 7M8 12h12" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  home: <path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  book: <path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z M12 6v13.5" />,
  sprout: <path d="M12 21v-9M12 12c0-4 3-7 8-7 0 5-3 8-8 7zM12 14c0-3-2-6-7-6 0 4 2.5 6.5 7 6" />,
  user: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4.5-6 8-6s7 2 8 6" />,
  mic: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />,
  stop: <rect x="7" y="7" width="10" height="10" rx="2.5" />,
  send: <path d="M12 19V5M6 11l6-6 6 6" />,
  play: <path d="M8 5.5v13l11-6.5z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  replay: <path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5" />,
  gear: <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h0a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v0a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  chev: <path d="M9 5l7 7-7 7" />,
  chevL: <path d="M15 5l-7 7 7 7" />,
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />,
  keyboard: <path d="M3 7h18v10H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10" />,
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  wind: <path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7" />,
  sun: <path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />,
  lock: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />,
  globe: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z" />,
  volume: <path d="M4 10v4h4l5 4V6L8 10zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />,
  logout: <path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" />,
  info: <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01" />,
  eye: <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />,
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  flag: <path d="M5 21V4M5 4h12l-2 4 2 4H5" />,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  calendar: <path d="M4 6h16v14H4zM4 10h16M9 3v5M15 3v5" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  mute: <path d="M4 10v4h4l5 4V6L8 10zM17 9l5 6M22 9l-5 6" />,
  ear: <path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-5.5 1.6M9.5 9.5a2.5 2.5 0 0 1 5 0" />,
  share: <path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" />,
};

export function Icon({ name, size = 24, stroke = 2.4, fill = false }: { name: keyof typeof paths | string; size?: number; stroke?: number; fill?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

/* ---------------- Layout pieces ---------------- */
export function TopBar({ title, onBack, right }: { title?: ReactNode; onBack?: (() => void) | false; right?: ReactNode }) {
  const nav = useNavigate();
  return (
    <div className="topbar">
      {onBack !== false ? (
        <button className="icon-btn" onClick={onBack ?? (() => nav(-1))} aria-label="Go back">
          <Icon name="back" />
        </button>
      ) : (
        <span style={{ width: 52 }} />
      )}
      <div className="title">{title}</div>
      {right ?? <SoundMenu />}
    </div>
  );
}

export function BottomNav() {
  const item = (to: string, icon: string, label: string) => (
    <NavLink to={to} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
      <span className="nav-ico">
        <Icon name={icon} size={24} />
      </span>
      {label}
    </NavLink>
  );
  return (
    <nav className="bottom-nav" aria-label="Main">
      {item('/home', 'home', 'Home')}
      {item('/journal', 'book', 'Journal')}
      <NavLink to="/talk" className="nav-talk" aria-label="Talk with Lumi">
        <Icon name="mic" size={34} stroke={2.6} />
      </NavLink>
      {item('/grow', 'sprout', 'Grow')}
      {item('/me', 'user', 'Me')}
    </nav>
  );
}

export function Segments({ total, current, fraction = 1 }: { total: number; current: number; fraction?: number }) {
  return (
    <div className="segbar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current + fraction}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i}>
          <i style={{ transform: `scaleX(${i < current ? 1 : i === current ? fraction : 0})` }} />
        </span>
      ))}
    </div>
  );
}

export function Option({
  emoji,
  label,
  hint,
  selected,
  onClick,
  multi,
}: {
  emoji?: ReactNode;
  label: ReactNode;
  hint?: ReactNode;
  selected: boolean;
  onClick: () => void;
  multi?: boolean;
}) {
  return (
    <button type="button" className="option" role={multi ? 'checkbox' : 'radio'} aria-checked={selected} onClick={onClick}>
      {emoji !== undefined && <span className="bubble">{emoji}</span>}
      <span className="stack" style={{ gap: 0 }}>
        <span>{label}</span>
        {hint && <span className="small muted" style={{ fontWeight: 500 }}>{hint}</span>}
      </span>
      {selected && (
        <span className="check">
          <Icon name="check" size={18} stroke={3} />
        </span>
      )}
    </button>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="sheet-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grabber" />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Decoration ---------------- */
const PALETTE = ['#FF8A73', '#FFE08A', '#C9B4FF', '#BCDCFF', '#BDEED6', '#FFC9A6'];

export function Particles({ count = 22, seed = 1 }: { count?: number; seed?: number }) {
  const dots = useMemo(() => {
    let s = seed * 9301;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    return Array.from({ length: count }, () => ({
      left: rnd() * 100,
      top: rnd() * 70,
      size: 4 + rnd() * 9,
      color: PALETTE[Math.floor(rnd() * PALETTE.length)],
      d: 6 + rnd() * 8,
      x: (rnd() - 0.5) * 30,
      y: -10 - rnd() * 24,
    }));
  }, [count, seed]);
  return (
    <div className="particles" aria-hidden="true">
      {dots.map((p, i) => (
        <i
          key={i}
          style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, background: p.color, ['--d' as string]: `${p.d}s`, ['--x' as string]: `${p.x}px`, ['--y' as string]: `${p.y}px` }}
        />
      ))}
    </div>
  );
}

export function Hills({ tone = 'mint', height = 240 }: { tone?: 'mint' | 'lavender' | 'peach' | 'powder'; height?: number }) {
  const c = {
    mint: ['#DDF4E7', '#C9EDD9', '#B3E3C8'],
    lavender: ['#EEE6FF', '#E0D3FF', '#D0BEFF'],
    peach: ['#FFE9DA', '#FFDCC5', '#FFCBAE'],
    powder: ['#E5F1FF', '#D3E7FF', '#BFDCFF'],
  }[tone];
  return (
    <svg className="hills" viewBox="0 0 400 240" preserveAspectRatio="none" style={{ height }} aria-hidden="true">
      <path d="M0 120 L70 80 L150 128 L240 60 L320 112 L400 76 V240 H0Z" fill={c[0]} stroke="#E0CCA9" strokeWidth="1.5" strokeOpacity="0.6" />
      <path d="M0 160 L90 118 L190 168 L290 112 L400 150 V240 H0Z" fill={c[1]} />
      <path d="M0 200 Q100 170 200 196 T400 186 V240 H0Z" fill={c[2]} />
    </svg>
  );
}

export function Confetti({ pieces = 70 }: { pieces?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const w = (c.width = c.clientWidth * devicePixelRatio);
    const h = (c.height = c.clientHeight * devicePixelRatio);
    const parts = Array.from({ length: pieces }, () => ({
      x: Math.random() * w,
      y: -Math.random() * h * 0.6,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2 + Math.random() * 3.5,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.2,
      s: (6 + Math.random() * 10) * devicePixelRatio,
      c: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      round: Math.random() > 0.6,
    }));
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        p.x += p.vx * devicePixelRatio;
        p.y += p.vy * devicePixelRatio;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.s / 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (t - start < 4500) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pieces]);
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 40 }} />;
}

export function SupportCard({ resources, onClose }: { resources: SupportResource[]; onClose?: () => void }) {
  return (
    <div className="card tint-coral stack" role="alert" style={{ ['--gap' as string]: '10px' }}>
      <div className="row between">
        <h3 className="display d-xs">You deserve support right now</h3>
        {onClose && (
          <button className="icon-btn soft" style={{ width: 40, height: 40 }} onClick={onClose} aria-label="Hide support options">
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
      <p className="small" style={{ margin: 0 }}>
        Lumi is an AI companion and can’t help in an emergency. These people can, any time:
      </p>
      {resources.map((r) => (
        <div key={r.label} className="row" style={{ alignItems: 'flex-start' }}>
          <span className="icon-tile" style={{ width: 38, height: 38, background: '#fff', borderRadius: 12 }}>
            <Icon name="phone" size={18} />
          </span>
          <div>
            <strong>{r.label}</strong>
            <div className="small">{r.href ? <a href={r.href}>{r.detail}</a> : r.detail}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Spinner({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ animation: 'spin 0.9s linear infinite' }}>
      <style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Page({ children, className = '', nav = false }: { children: ReactNode; className?: string; nav?: boolean }) {
  return (
    <motion.main
      className={`screen ${nav ? 'with-nav' : ''} ${className}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
    >
      {children}
    </motion.main>
  );
}
