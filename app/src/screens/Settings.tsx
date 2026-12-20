import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Mascot } from '../components/Mascot';
import { Icon, Option, Page, Sheet, Spinner, Switch, TopBar } from '../components/ui';
import { api, type Profile } from '../lib/api';
import { Player } from '../lib/audio';
import { isDemo } from '../lib/config';
import { useSession } from '../lib/store';
import { getSoundPrefs, onSoundChange, setAmbient, setClicks } from '../lib/sound';
import { readScreen } from '../lib/readAloud';
import { shareApp } from '../lib/shareCard';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={{ marginTop: 22 }}>
      <h2 className="eyebrow" style={{ margin: '0 0 10px 6px' }}>
        {title}
      </h2>
      <div className="card" style={{ padding: '6px 16px' }}>
        {children}
      </div>
    </section>
  );
}

function Row({ icon, label, value, onClick, right, danger, tint = 'var(--mint-soft)' }: { icon: string; label: string; value?: string; onClick?: () => void; right?: ReactNode; danger?: boolean; tint?: string }) {
  const inner = (
    <>
      <span className="icon-tile" style={{ width: 46, height: 46, background: danger ? 'var(--coral)' : tint, color: danger ? '#fff' : 'var(--ink)' }}>
        <Icon name={icon} size={22} />
      </span>
      <span className="grow" style={{ textAlign: 'left' }}>
        <span style={{ display: 'block', fontWeight: 700, fontSize: '1.05rem', color: danger ? 'var(--coral-deep)' : undefined }}>{label}</span>
        {value && <span className="small muted wrap-any" style={{ display: 'block' }}>{value}</span>}
      </span>
      {right ?? (onClick && <Icon name="chev" size={20} />)}
    </>
  );
  const style = { padding: '12px 0', borderBottom: '2px solid var(--ivory-2)', width: '100%', background: 'none', border: 0, borderBlockEnd: '2px solid var(--ivory-2)' } as const;
  return onClick ? (
    <button className="row" style={style} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className="row" style={style}>
      {inner}
    </div>
  );
}

type SheetKind = null | 'name' | 'language' | 'style' | 'time' | 'deleteData' | 'deleteAccount';

export function Settings() {
  const nav = useNavigate();
  const { profile, user, saveProfile, signOut, languages, toast } = useSession();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [name, setName] = useState(profile.name ?? '');
  const [busy, setBusy] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const a = profile.accessibility ?? {};
  const voice = profile.voice ?? {};
  const [sound, setSound] = useState(getSoundPrefs());
  useEffect(() => onSoundChange(() => setSound({ ...getSoundPrefs() })), []);

  const save = async (patch: Partial<Profile>, msg = 'Saved') => {
    try {
      await saveProfile(patch);
      toast(msg);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that');
    }
  };

  const preview = async () => {
    setPreviewing(true);
    try {
      const { audio } = await api.speak(`Hi${profile.name ? ` ${profile.name}` : ''}, this is how I’ll sound. A little time for yourself.`);
      await new Player().play(audio.base64, audio.mime);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Preview unavailable');
    } finally {
      setPreviewing(false);
    }
  };

  const langName = languages.find((l) => l.code === profile.language)?.name ?? 'English (US)';
  const styleName = { gentle: 'Gentle & unhurried', cheerful: 'Warm & cheerful', direct: 'Clear & practical' }[profile.interactionStyle ?? 'gentle'];

  return (
    <Page className="sky-lavender">
      <TopBar title="Settings" />

      <Group title="Account">
        <Row icon="user" label="Name" value={profile.name || 'Not set'} onClick={() => (setName(profile.name ?? ''), setSheet('name'))} />
        <Row icon="info" label="Email" value={user?.email || '—'} />
        <Row icon="logout" label="Sign out" onClick={() => signOut().then(() => nav('/welcome', { replace: true }))} />
      </Group>

      <Group title="Your companion">
        <Row icon="globe" label="Language" value={langName} onClick={() => setSheet('language')} tint="var(--powder-soft)" />
        <Row icon="heart" label="Lumi’s style" value={styleName} onClick={() => setSheet('style')} tint="var(--peach-soft)" />
        <Row icon="calendar" label="Daily time" value={`${profile.dailyMinutes ?? 5} min a day`} onClick={() => setSheet('time')} tint="var(--butter-soft)" />
      </Group>

      <Group title="Voice">
        <Row icon="volume" label="Speak replies aloud" value="Lumi answers with Amazon Polly" right={<Switch checked={voice.autoplay !== false} onChange={(v) => save({ voice: { autoplay: v } })} label="Speak replies aloud" />} />
        <div style={{ padding: '12px 0', borderBottom: '2px solid var(--ivory-2)' }}>
          <strong>Voice</strong>
          <div className="row" style={{ marginTop: 8, ['--gap' as string]: '8px' }}>
            {(['calm', 'bright'] as const).map((s) => (
              <button key={s} className="pill-btn" aria-pressed={(voice.style ?? 'calm') === s} onClick={() => save({ voice: { style: s } })}>
                {s === 'calm' ? '🌙 Calm' : '☀️ Bright'}
              </button>
            ))}
          </div>
        </div>
        <div style={{ padding: '12px 0', borderBottom: '2px solid var(--ivory-2)' }}>
          <label htmlFor="rate" style={{ fontWeight: 700 }}>
            Speaking speed · {voice.rate ?? 100}%
          </label>
          <input id="rate" type="range" min={70} max={130} step={5} defaultValue={voice.rate ?? 100} onChange={(e) => save({ voice: { rate: Number(e.target.value) } }, 'Speed updated')} style={{ width: '100%', minHeight: 44, accentColor: 'var(--lavender-deep)' }} />
        </div>
        <div style={{ padding: '12px 0' }}>
          <button className="btn lavender sm block" onClick={preview} disabled={previewing || isDemo()}>
            {previewing ? <Spinner /> : <><Icon name="play" size={18} /> {isDemo() ? 'Preview needs AWS' : 'Preview voice'}</>}
          </button>
        </div>
      </Group>

      <Group title="Sound">
        <Row icon="volume" label="Winter soundscape" value="Soft background music, pauses while you talk" right={<Switch checked={sound.ambient} onChange={setAmbient} label="Winter soundscape" />} tint="var(--lavender-soft)" />
        <Row icon="sparkle" label="Button sounds" right={<Switch checked={sound.clicks} onChange={setClicks} label="Button sounds" />} tint="var(--lavender-soft)" />
        <Row icon="ear" label="Read this screen to me" value="Lumi reads any screen aloud (Amazon Polly)" onClick={() => readScreen()} tint="var(--lavender-soft)" />
      </Group>

      <Group title="Accessibility">
        <Row icon="eye" label="Calmer motion" right={<Switch checked={!!a.reducedMotion} onChange={(v) => save({ accessibility: { reducedMotion: v } })} label="Calmer motion" />} />
        <Row icon="search" label="Larger text" right={<Switch checked={!!a.largerText} onChange={(v) => save({ accessibility: { largerText: v } })} label="Larger text" />} />
        <Row icon="sun" label="Higher contrast" right={<Switch checked={!!a.highContrast} onChange={(v) => save({ accessibility: { highContrast: v } })} label="Higher contrast" />} />
      </Group>

      <Group title="Privacy & data">
        <Row icon="lock" label="How your data is handled" onClick={() => nav('/legal/privacy')} />
        <Row icon="trash" label="Delete all my data" value="Journal, conversations, progress, recordings" onClick={() => (setConfirmText(''), setSheet('deleteData'))} danger />
        <Row icon="close" label="Delete my account" value="Everything, including your login" onClick={() => (setConfirmText(''), setSheet('deleteAccount'))} danger />
      </Group>

      <Group title="AfterHours v1.0.0">
        <Row icon="info" label="About Lumi & AI limits" onClick={() => nav('/legal/ai')} />
        <Row icon="flag" label="Terms of use" onClick={() => nav('/legal/terms')} />
        <Row icon="share" label="Invite a friend" value="Share AfterHours on WhatsApp and more" onClick={() => shareApp()} />
        <Row icon="phone" label="Get urgent support" onClick={() => nav('/legal/support')} />
      </Group>
      <p className="center faint small" style={{ textAlign: 'center', marginTop: 20 }}>
        Made with care · A little time for yourself
      </p>

      <Sheet open={sheet === 'name'} onClose={() => setSheet(null)} label="Edit name">
        <div className="stack">
          <h2 className="display d-md">What should we call you?</h2>
          <input className="input" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} aria-label="Name" autoFocus />
          <button className="btn green block" disabled={!name.trim()} onClick={() => save({ name: name.trim() }).then(() => setSheet(null))}>
            Save
          </button>
        </div>
      </Sheet>
      <Sheet open={sheet === 'language'} onClose={() => setSheet(null)} label="Language">
        <div className="stack">
          <h2 className="display d-md">Language</h2>
          <p className="muted" style={{ margin: 0 }}>Speech recognition, Lumi’s replies and voice all switch together.</p>
          {languages.map((l) => (
            <Option key={l.code} emoji={<Icon name="globe" />} label={l.name} selected={profile.language === l.code} onClick={() => save({ language: l.code }, 'Language updated').then(() => setSheet(null))} />
          ))}
        </div>
      </Sheet>
      <Sheet open={sheet === 'style'} onClose={() => setSheet(null)} label="Lumi’s style">
        <div className="stack">
          <h2 className="display d-md">How should Lumi talk with you?</h2>
          {[
            ['gentle', '🫶', 'Gentle & unhurried'],
            ['cheerful', '🌈', 'Warm & cheerful'],
            ['direct', '🎯', 'Clear & practical'],
          ].map(([v, e, l]) => (
            <Option key={v} emoji={e} label={l} selected={(profile.interactionStyle ?? 'gentle') === v} onClick={() => save({ interactionStyle: v as Profile['interactionStyle'] }).then(() => setSheet(null))} />
          ))}
        </div>
      </Sheet>
      <Sheet open={sheet === 'time'} onClose={() => setSheet(null)} label="Daily time">
        <div className="stack">
          <h2 className="display d-md">Daily time</h2>
          {[5, 10, 15, 20].map((m) => (
            <Option key={m} emoji="⏳" label={`${m}${m === 20 ? '+' : ''} min a day`} selected={profile.dailyMinutes === m} onClick={() => save({ dailyMinutes: m }).then(() => setSheet(null))} />
          ))}
        </div>
      </Sheet>
      <Sheet open={sheet === 'deleteData' || sheet === 'deleteAccount'} onClose={() => !busy && setSheet(null)} label="Confirm deletion">
        <div className="stack center" style={{ textAlign: 'center' }}>
          <Mascot state="thinking" size={110} />
          <h2 className="display d-md">{sheet === 'deleteAccount' ? 'Delete your account?' : 'Delete all your data?'}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {sheet === 'deleteAccount'
              ? 'This permanently deletes your login, preferences, journal, conversations, progress and any saved recordings. It can’t be undone.'
              : 'This permanently deletes your preferences, journal, conversations, progress and saved recordings. Your login stays. It can’t be undone.'}
          </p>
          <label htmlFor="confirm-del" className="small" style={{ fontWeight: 700 }}>
            Type DELETE to confirm
          </label>
          <input id="confirm-del" className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoCapitalize="characters" style={{ textAlign: 'center' }} />
          <button
            className="btn coral block"
            disabled={confirmText.trim().toUpperCase() !== 'DELETE' || busy}
            onClick={async () => {
              setBusy(true);
              try {
                if (sheet === 'deleteAccount') {
                  await api.deleteAccount();
                  await signOut().catch(() => {});
                  localStorage.clear();
                  nav('/welcome', { replace: true });
                } else {
                  await api.deleteData();
                  localStorage.removeItem('ah.profile.cache');
                  window.location.assign('/');
                }
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Deletion failed. Nothing was removed.');
                setBusy(false);
              }
            }}
          >
            {busy ? <Spinner /> : sheet === 'deleteAccount' ? 'Delete account permanently' : 'Delete all data permanently'}
          </button>
          <button className="btn ghost block sm" disabled={busy} onClick={() => setSheet(null)}>
            Cancel
          </button>
        </div>
      </Sheet>
    </Page>
  );
}

const DOCS: Record<string, { title: string; body: ReactNode }> = {
  privacy: {
    title: 'Your privacy',
    body: (
      <>
        <p><strong>What we store.</strong> Your preferences, the conversations you have with Lumi, the reflections you choose to save, and your activity history. Everything is tied to your account and encrypted at rest in Amazon DynamoDB.</p>
        <p><strong>Your voice.</strong> The microphone is only on while the record button is red. Audio is sent to Amazon Transcribe to turn it into text and is not kept, unless you switch on “Keep the voice recording” for a journal entry. Kept recordings are stored privately in an encrypted Amazon S3 bucket that only your account can reach. Teen accounts can’t keep recordings.</p>
        <p><strong>AI processing.</strong> Your messages are sent to Amazon Bedrock to generate Lumi’s replies and summaries, and replies are spoken with Amazon Polly. Summaries are only saved after you approve them.</p>
        <p><strong>No sharing.</strong> Nothing is public, nothing is shared, and we don’t sell data.</p>
        <p><strong>Your control.</strong> Edit or delete any reflection or conversation at any time. In Settings you can delete all your data, or your whole account.</p>
      </>
    ),
  },
  ai: {
    title: 'About Lumi',
    body: (
      <>
        <p>Lumi is an AI companion for everyday reflection, built on Amazon Bedrock. It can help you put thoughts into words, notice how you feel, and find small next steps.</p>
        <p><strong>Lumi is not a therapist, doctor or crisis service.</strong> It doesn’t diagnose, treat or give medical advice, and it can make mistakes. For anything that feels heavy, please talk to someone you trust or a qualified professional.</p>
        <p>Lumi is designed to encourage your real-world connections, not replace them.</p>
      </>
    ),
  },
  terms: {
    title: 'Terms of use',
    body: (
      <>
        <p>AfterHours is a wellbeing and reflection tool for people aged 13 and over. If you’re under 18, please make sure a parent or guardian knows you’re using it.</p>
        <p>AfterHours does not provide medical, psychological or emergency services. Don’t rely on it in an emergency.</p>
        <p>Please use it kindly and lawfully. You own what you write; you can delete it at any time.</p>
      </>
    ),
  },
  support: {
    title: 'Urgent support',
    body: (
      <>
        <p>If you or someone else is in immediate danger, call your local emergency number now (112 in India and the EU, 911 in the US).</p>
        <p><strong>India:</strong> Tele-MANAS, free and 24/7: <a href="tel:14416">14416</a></p>
        <p><strong>US:</strong> 988 Suicide & Crisis Lifeline: call or text <a href="tel:988">988</a></p>
        <p><strong>UK & Ireland:</strong> Samaritans: <a href="tel:116123">116 123</a></p>
        <p><strong>Elsewhere:</strong> <a href="https://findahelpline.com" target="_blank" rel="noreferrer">findahelpline.com</a> lists free helplines by country.</p>
      </>
    ),
  },
};

export function Legal() {
  const { doc } = useParams();
  const d = DOCS[doc ?? ''] ?? DOCS.privacy;
  return (
    <Page className="sky-powder">
      <TopBar title={d.title} />
      <div className="card" style={{ lineHeight: 1.65 }}>
        {d.body}
      </div>
    </Page>
  );
}
