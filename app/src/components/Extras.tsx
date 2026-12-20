import { useEffect, useState } from 'react';
import { Icon, Sheet } from './ui';
import { click, getSoundPrefs, onSoundChange, setAmbient, unlockAudio } from '../lib/sound';
import { onReadAloud, readScreen, stopReading } from '../lib/readAloud';
import type { ShareRequest } from '../lib/shareCard';
import { useLocation } from 'react-router-dom';

/** First tap unlocks audio; every button tap gets a soft click. */
export function useGlobalSounds() {
  useEffect(() => {
    let unlocked = false;
    const onDown = (e: PointerEvent) => {
      if (!unlocked) {
        unlocked = true;
        unlockAudio();
      }
      const t = (e.target as HTMLElement)?.closest('button, a, [role="radio"], [role="checkbox"], [role="switch"]');
      if (t && !(t as HTMLButtonElement).disabled && !t.classList.contains('mic-btn')) click();
    };
    window.addEventListener('pointerdown', onDown, { capture: true });
    return () => window.removeEventListener('pointerdown', onDown, { capture: true });
  }, []);
}

/** Small floating dock: soundscape on/off and "read this screen to me". */
export function SoundDock() {
  const [prefs, setPrefs] = useState(getSoundPrefs());
  const [reading, setReading] = useState(false);
  const loc = useLocation();
  useEffect(() => onSoundChange(() => setPrefs({ ...getSoundPrefs() })), []);
  useEffect(() => onReadAloud(setReading), []);
  useEffect(() => stopReading, [loc.pathname]);
  if (loc.pathname.startsWith('/talk') || loc.pathname.startsWith('/onboarding/talk')) return null; // keep voice screens clear
  return (
    <div className="sound-dock" role="group" aria-label="Sound and reading">
      <button
        className="dock-btn"
        onClick={() => setAmbient(!prefs.ambient)}
        aria-pressed={prefs.ambient}
        aria-label={prefs.ambient ? 'Turn background sound off' : 'Turn background sound on'}
        title="Winter soundscape"
      >
        <Icon name={prefs.ambient ? 'volume' : 'mute'} size={20} />
      </button>
      <button className={`dock-btn ${reading ? 'on' : ''}`} onClick={() => readScreen()} aria-pressed={reading} aria-label={reading ? 'Stop reading' : 'Read this screen to me'} title="Read this screen to me">
        <Icon name={reading ? 'stop' : 'ear'} size={20} />
      </button>
    </div>
  );
}

/** Share menu for browsers without a native share sheet (laptops, some browsers). */
export function ShareMenu() {
  const [req, setReq] = useState<ShareRequest | null>(null);
  const [copied, setCopied] = useState(false);
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<ShareRequest>).detail;
      setReq(d);
      setCopied(false);
      setImg(d.blob.size ? URL.createObjectURL(d.blob) : null);
    };
    window.addEventListener('ah:share', on);
    return () => window.removeEventListener('ah:share', on);
  }, []);
  const close = () => {
    if (img) URL.revokeObjectURL(img);
    setReq(null);
  };
  const t = encodeURIComponent(req?.text ?? '');
  const download = () => {
    if (!img || !req) return;
    const a = document.createElement('a');
    a.href = img;
    a.download = req.filename;
    a.click();
  };
  const targets = [
    { label: 'WhatsApp', e: '💬', href: `https://wa.me/?text=${t}`, bg: '#D9F7E3' },
    { label: 'Telegram', e: '✈️', href: `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${t}`, bg: '#DCEEFF' },
    { label: 'X', e: '✖️', href: `https://x.com/intent/post?text=${t}`, bg: '#ECECEC' },
    { label: 'Email', e: '✉️', href: `mailto:?subject=${encodeURIComponent('A little time for yourself')}&body=${t}`, bg: '#FFF3C4' },
  ];
  return (
    <Sheet open={!!req} onClose={close} label="Share">
      <div className="stack" style={{ ['--gap' as string]: '14px' }}>
        <h2 className="display d-md">Share</h2>
        {img && <img src={img} alt="Your AfterHours card" style={{ width: '100%', maxWidth: 260, alignSelf: 'center', borderRadius: 20, border: '2px solid var(--line)' }} />}
        <div className="grid-2">
          {targets.map((x) => (
            <a key={x.label} className="card press row" href={x.href} target="_blank" rel="noreferrer" style={{ padding: 12, textDecoration: 'none', color: 'inherit', background: x.bg }}>
              <span style={{ fontSize: '1.4rem' }}>{x.e}</span>
              <strong>{x.label}</strong>
            </a>
          ))}
        </div>
        {img && (
          <button className="btn lavender block sm" onClick={download}>
            <Icon name="download" size={20} /> Download image
          </button>
        )}
        <button
          className="btn ghost block sm"
          onClick={() => req && navigator.clipboard?.writeText(req.text).then(() => setCopied(true))}
        >
          {copied ? '✓ Copied' : 'Copy text'}
        </button>
        {img && <p className="small faint" style={{ margin: 0, textAlign: 'center' }}>Tip: download the image, then attach it in WhatsApp or Instagram.</p>}
      </div>
    </Sheet>
  );
}
