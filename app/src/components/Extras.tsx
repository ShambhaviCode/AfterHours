import { useEffect, useRef, useState } from 'react';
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

/** Header sound button: soundscape on/off and "read this screen to me" in a small menu.
 *  Lives in each screen's header so it never floats over content on any screen size. */
export function SoundMenu() {
  const [prefs, setPrefs] = useState(getSoundPrefs());
  const [reading, setReading] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const loc = useLocation();
  useEffect(() => onSoundChange(() => setPrefs({ ...getSoundPrefs() })), []);
  useEffect(() => onReadAloud(setReading), []);
  useEffect(() => {
    setOpen(false);
    return () => stopReading();
  }, [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  if (reading)
    return (
      <button className="icon-btn sound-btn on" onClick={() => stopReading()} aria-label="Stop reading" title="Stop reading">
        <Icon name="stop" size={22} />
      </button>
    );
  return (
    <div className="sound-menu" ref={ref}>
      <button
        className="icon-btn sound-btn"
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Sound and read aloud"
        title="Sound and read aloud"
      >
        <Icon name={prefs.ambient ? 'volume' : 'mute'} size={22} />
      </button>
      {open && (
        <div className="sound-pop card" role="menu">
          <button
            role="menuitemcheckbox"
            aria-checked={prefs.ambient}
            className="sound-item"
            onClick={() => setAmbient(!prefs.ambient)}
          >
            <Icon name={prefs.ambient ? 'volume' : 'mute'} size={20} />
            <span className="grow">Winter soundscape</span>
            <span className={`mini-switch ${prefs.ambient ? 'on' : ''}`} aria-hidden="true" />
          </button>
          <button
            role="menuitem"
            className="sound-item"
            onClick={() => {
              setOpen(false);
              readScreen();
            }}
          >
            <Icon name="ear" size={20} />
            <span className="grow">Read this screen to me</span>
          </button>
        </div>
      )}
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
