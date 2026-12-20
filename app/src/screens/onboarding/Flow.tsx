import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mascot } from '../../components/Mascot';
import { MicButton } from '../../components/MicButton';
import { Waveform } from '../../components/Waveform';
import { Confetti, Hills, Icon, Option, Page, Particles, Segments, Spinner, SupportCard } from '../../components/ui';
import { useSession } from '../../lib/store';
import { STATE_LABEL, mascotFor, useVoice } from '../../lib/useVoice';
import type { Profile } from '../../lib/api';

export const QUESTIONS = ['name', 'age', 'language', 'style', 'routine', 'interests', 'time', 'access'] as const;
export const ONBOARDING_PATHS = [
  '/onboarding/talk',
  '/onboarding/yay',
  ...QUESTIONS.map((_, i) => `/onboarding/about/${i}`),
  '/onboarding/commit',
  '/onboarding/ready',
];

function useStep(path: string) {
  const { saveProfile, profile } = useSession();
  const idx = ONBOARDING_PATHS.indexOf(path);
  useEffect(() => {
    if (idx >= 0 && (profile.onboardingStep ?? -1) < idx && !profile.onboardingComplete) saveProfile({ onboardingStep: idx }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);
}

/* ---------------- First conversation ---------------- */
export function FirstTalk() {
  useStep('/onboarding/talk');
  const nav = useNavigate();
  const { profile, saveProfile } = useSession();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const v = useVoice({
    language: profile.language,
    onConversation: (id) => saveProfile({ firstConversationId: id }).catch(() => {}),
  });
  const lastReply = [...v.messages].reverse().find((m) => m.role === 'assistant');
  const lastMine = [...v.messages].reverse().find((m) => m.role === 'user');
  const done = !!lastReply && v.state !== 'thinking' && v.state !== 'processing';
  const busy = v.state === 'thinking' || v.state === 'processing';
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [v.messages.length, v.state]);

  return (
    <Page className="sky-powder">
      <Particles count={10} seed={21} />
      <div className="row between above">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label="Back">
          <Icon name="back" />
        </button>
        <button className="pill-btn" onClick={() => nav('/onboarding/about/0')}>
          Skip
        </button>
      </div>

      <div className="stack above" style={{ marginTop: 12, ['--gap' as string]: '12px' }}>
        <div className="speech">
          {!lastReply ? (
            <>I’m Lumi, your AfterHours companion. In your own words: what would you like a little more of in your days?</>
          ) : (
            <span style={{ fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: '1.08rem' }}>{lastReply.text}</span>
          )}
        </div>
        {lastMine && (
          <div className="msg me" style={{ alignSelf: 'flex-end' }}>
            {lastMine.text}
          </div>
        )}
        {v.support && <SupportCard resources={v.support} />}
      </div>

      <div className="row above" style={{ justifyContent: 'center', margin: '18px 0 0' }}>
        <Mascot state={mascotFor(v.state)} size={150} getLevel={v.getLevel} />
      </div>
      <div className="spacer" />

      <div className="card above stack center" style={{ borderRadius: '36px 36px 28px 28px', ['--gap' as string]: '10px' }} ref={scroller}>
        {!typing ? (
          <>
            <Waveform active={v.state === 'listening' || v.state === 'speaking'} getLevel={v.getLevel} color={v.state === 'listening' ? '#FF8A73' : '#8A6FE0'} height={44} />
            <MicButton state={v.state} onClick={v.toggleMic} getLevel={v.getLevel} />
            <div aria-live="polite" className="stack center" style={{ ['--gap' as string]: '2px' }}>
              <strong className="display d-sm">{v.state === 'listening' ? `Listening… ${v.elapsed}s` : STATE_LABEL[v.state]}</strong>
              <span className="muted small">{v.error ?? (done ? 'Say more, or carry on when you’re ready.' : 'Say as much or as little as you like.')}</span>
            </div>
            {v.state === 'speaking' && (
              <button className="pill-btn" onClick={v.stopPlayback}>
                Stop voice
              </button>
            )}
          </>
        ) : (
          <form
            className="row"
            style={{ width: '100%' }}
            onSubmit={async (e) => {
              e.preventDefault();
              const t = text;
              setText('');
              const failed = await v.send(t, 'text');
              if (failed) setText(failed);
            }}
          >
            <label htmlFor="first-text" className="sr-only">
              Your answer
            </label>
            <input id="first-text" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="A sentence or two is plenty" autoFocus maxLength={4000} />
            <button className="icon-btn" style={{ background: 'var(--mint)' }} disabled={!text.trim() || busy} aria-label="Send">
              {busy ? <Spinner /> : <Icon name="send" />}
            </button>
          </form>
        )}
        {done ? (
          <button className="btn green block" onClick={() => nav('/onboarding/yay')}>
            That’s all for now
          </button>
        ) : (
          <button className="btn ghost block sm" onClick={() => setTyping(!typing)}>
            <Icon name={typing ? 'mic' : 'keyboard'} size={20} /> {typing ? 'I’d rather talk' : 'I’d rather write'}
          </button>
        )}
        <span className="faint small">Lumi is an AI companion, not a therapist, and doesn’t give medical advice.</span>
      </div>
    </Page>
  );
}

/* ---------------- Celebration ---------------- */
export function Celebrate() {
  useStep('/onboarding/yay');
  const nav = useNavigate();
  useEffect(() => {
    const t = window.setTimeout(() => nav('/onboarding/about/0'), 3600);
    return () => window.clearTimeout(t);
  }, [nav]);
  return (
    <Page className="sky-butter center">
      <Confetti />
      <div className="spacer" />
      <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 10 }} className="stack center">
        <div style={{ background: 'radial-gradient(circle, #fff 0%, #fff3c4 60%, transparent 70%)', borderRadius: '50%', padding: 20 }}>
          <Mascot state="celebrating" size={210} />
        </div>
        <h1 className="display d-lg" style={{ marginTop: 18 }}>
          That took courage.
          <br />
          Lovely start!
        </h1>
        <p className="lede">You’ve just made a little time for yourself.</p>
      </motion.div>
      <div className="spacer" />
      <button className="btn butter block" onClick={() => nav('/onboarding/about/0')}>
        Continue
      </button>
    </Page>
  );
}

/* ---------------- Personalization ---------------- */
const SKY = ['sky-dusk', 'sky-mint', 'sky-powder', 'sky-lavender', 'sky-butter', 'sky-mint', 'sky-dusk', 'sky-powder'];

function QuestionShell({ step, title, hint, children, canContinue, onContinue, onSkip, continueLabel = 'Continue', mascot = 'idle' }: {
  step: number;
  title: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  canContinue: boolean;
  onContinue: () => void;
  onSkip?: () => void;
  continueLabel?: string;
  mascot?: 'idle' | 'encouraging' | 'thinking' | 'welcome';
}) {
  const nav = useNavigate();
  return (
    <Page className={SKY[step % SKY.length]}>
      <div className="row above">
        <button className="icon-btn" onClick={() => nav(step === 0 ? '/onboarding/yay' : `/onboarding/about/${step - 1}`)} aria-label="Back">
          <Icon name="back" />
        </button>
        <div className="grow stack" style={{ ['--gap' as string]: '6px' }}>
          <span className="eyebrow center" style={{ textAlign: 'center' }}>
            About you · {step + 1} of {QUESTIONS.length}
          </span>
          <Segments total={QUESTIONS.length} current={step} fraction={0.5} />
        </div>
        {onSkip ? (
          <button className="pill-btn" onClick={onSkip}>
            Skip
          </button>
        ) : (
          <span style={{ width: 52 }} />
        )}
      </div>
      <div className="row above" style={{ alignItems: 'flex-end', marginTop: 18, ['--gap' as string]: '6px' }}>
        <h1 className="display d-md grow">{title}</h1>
        <Mascot state={mascot} size={78} />
      </div>
      {hint && (
        <p className="muted above" style={{ margin: '8px 0 0' }}>
          {hint}
        </p>
      )}
      <AnimatePresence mode="wait">
        <motion.div key={step} className="stack above" style={{ marginTop: 18, ['--gap' as string]: '12px' }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          {children}
        </motion.div>
      </AnimatePresence>
      <div className="spacer" style={{ minHeight: 20 }} />
      <button className="btn green block above" disabled={!canContinue} onClick={onContinue}>
        {continueLabel}
      </button>
    </Page>
  );
}

const AGES = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'];
const STYLES = [
  { v: 'gentle', e: '🫶', l: 'Gentle & unhurried', h: 'Soft, reassuring, plenty of space' },
  { v: 'cheerful', e: '🌈', l: 'Warm & cheerful', h: 'Upbeat with a little playfulness' },
  { v: 'direct', e: '🎯', l: 'Clear & practical', h: 'Kind, concise, action-focused' },
] as const;
const ROUTINES = [
  { v: 'Morning', e: '🌅' },
  { v: 'Midday break', e: '🥪' },
  { v: 'Evening wind-down', e: '🌇' },
  { v: 'Before bed', e: '🌙' },
  { v: 'Whenever I need it', e: '✨' },
];
const INTERESTS = [
  { v: 'Feeling calmer', e: '🌿' },
  { v: 'Sleeping better', e: '😴' },
  { v: 'Staying focused', e: '🎯' },
  { v: 'Being kinder to myself', e: '💛' },
  { v: 'Relationships', e: '🤝' },
  { v: 'Building small habits', e: '🌱' },
  { v: 'Gratitude', e: '🙏' },
  { v: 'Confidence', e: '🦁' },
];
const TIMES = [
  { v: 5, e: '🍵', l: '5 min a day', h: 'A quick check-in' },
  { v: 10, e: '🌤️', l: '10 min a day', h: 'Talk + a short activity' },
  { v: 15, e: '🌻', l: '15 min a day', h: 'Room to reflect' },
  { v: 20, e: '🌳', l: '20+ min a day', h: 'A proper pause' },
];

export function Personalize() {
  const { step: s } = useParams();
  const step = Math.max(0, Math.min(QUESTIONS.length - 1, Number(s) || 0));
  useStep(`/onboarding/about/${step}`);
  const nav = useNavigate();
  const { profile, saveProfile, languages, signOut } = useSession();
  const [draft, setDraft] = useState<Profile>(profile);
  const [under13, setUnder13] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setDraft((d) => ({ ...profile, ...d }));
  }, [profile]);

  const go = async (patch?: Partial<Profile>) => {
    setSaving(true);
    try {
      if (patch) await saveProfile(patch);
    } catch {
      /* preferences can be edited later; keep going */
    } finally {
      setSaving(false);
    }
    nav(step < QUESTIONS.length - 1 ? `/onboarding/about/${step + 1}` : '/onboarding/commit');
  };
  const skip = () => go();
  const toggle = (key: 'routines' | 'interests', v: string) =>
    setDraft((d) => ({ ...d, [key]: (d[key] ?? []).includes(v) ? (d[key] ?? []).filter((x) => x !== v) : [...(d[key] ?? []), v] }));

  const q = QUESTIONS[step];

  if (q === 'name')
    return (
      <QuestionShell step={step} title="What should we call you?" hint="A first name or a nickname — whatever feels like you." canContinue={!!draft.name?.trim() && !saving} onContinue={() => go({ name: draft.name!.trim() })} onSkip={skip} mascot="welcome">
        <label htmlFor="name" className="sr-only">
          Your name
        </label>
        <input id="name" className="input" style={{ fontSize: '1.3rem', padding: '18px 20px' }} value={draft.name ?? ''} maxLength={50} placeholder="e.g. Alex" autoFocus onChange={(e) => setDraft({ ...draft, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && draft.name?.trim() && go({ name: draft.name.trim() })} />
        <span className="faint small" style={{ textAlign: 'right' }}>
          {(draft.name ?? '').length}/50
        </span>
      </QuestionShell>
    );

  if (q === 'age') {
    if (under13)
      return (
        <QuestionShell step={step} title="AfterHours isn’t available for under-13s yet" canContinue={false} onContinue={() => {}} mascot="encouraging" continueLabel="Not available">
          <div className="card tint-butter stack">
            <p style={{ margin: 0 }}>
              We’re building a version made especially for younger people, with grown-ups involved. Until then, talking to a parent, carer or teacher is a great way to share how you feel.
            </p>
            <button className="btn ghost block" onClick={() => signOut().then(() => nav('/welcome'))}>
              Sign out
            </button>
            <button className="link-btn" onClick={() => setUnder13(false)}>
              I chose this by mistake
            </button>
          </div>
        </QuestionShell>
      );
    const teen = draft.ageRange === '13-17';
    return (
      <QuestionShell
        step={step}
        title="What’s your age range?"
        hint="We use it only to keep Lumi’s conversations age-appropriate."
        canContinue={!!draft.ageRange && (!teen || !!draft.guardianAcknowledged) && !saving}
        onContinue={() => go({ ageRange: draft.ageRange, guardianAcknowledged: teen ? true : undefined })}
        onSkip={skip}
      >
        <Option emoji="🧸" label="Under 13" selected={false} onClick={() => setUnder13(true)} />
        {AGES.map((a) => (
          <Option key={a} emoji={a === '13-17' ? '🎒' : a === '65+' ? '🌳' : '🌱'} label={a.replace('-', '–')} selected={draft.ageRange === a} onClick={() => setDraft({ ...draft, ageRange: a, guardianAcknowledged: a === '13-17' ? draft.guardianAcknowledged : undefined })} />
        ))}
        {teen && (
          <div className="card tint-lavender">
            <label className="checkbox">
              <input type="checkbox" checked={!!draft.guardianAcknowledged} onChange={(e) => setDraft({ ...draft, guardianAcknowledged: e.target.checked })} />
              <span>
                A parent or guardian knows I’m using AfterHours. <span className="muted" style={{ fontWeight: 500 }}>Teen accounts get extra safeguards, and voice recordings are never stored.</span>
              </span>
            </label>
          </div>
        )}
      </QuestionShell>
    );
  }

  if (q === 'language')
    return (
      <QuestionShell step={step} title="Which language feels most like home?" hint="Lumi will listen and reply in this language. You can change it any time." canContinue={!!draft.language && !saving} onContinue={() => go({ language: draft.language })} onSkip={skip}>
        {(languages.length ? languages : [{ code: 'en-US', name: 'English (US)' }]).map((l) => (
          <Option key={l.code} emoji={<Icon name="globe" />} label={l.name} selected={draft.language === l.code} onClick={() => setDraft({ ...draft, language: l.code })} />
        ))}
      </QuestionShell>
    );

  if (q === 'style')
    return (
      <QuestionShell step={step} title="How would you like Lumi to talk with you?" canContinue={!!draft.interactionStyle && !saving} onContinue={() => go({ interactionStyle: draft.interactionStyle })} onSkip={skip} mascot="thinking">
        {STYLES.map((st) => (
          <Option key={st.v} emoji={st.e} label={st.l} hint={st.h} selected={draft.interactionStyle === st.v} onClick={() => setDraft({ ...draft, interactionStyle: st.v })} />
        ))}
      </QuestionShell>
    );

  if (q === 'routine')
    return (
      <QuestionShell step={step} title="When do you like to take a moment for yourself?" hint="Select all that apply." canContinue={!!draft.routines?.length && !saving} onContinue={() => go({ routines: draft.routines })} onSkip={skip} continueLabel={`Continue${draft.routines?.length ? ` (${draft.routines.length})` : ''}`}>
        {ROUTINES.map((r) => (
          <Option key={r.v} multi emoji={r.e} label={r.v} selected={!!draft.routines?.includes(r.v)} onClick={() => toggle('routines', r.v)} />
        ))}
      </QuestionShell>
    );

  if (q === 'interests')
    return (
      <QuestionShell step={step} title="What would you like to grow a little?" hint="Pick a few. They shape your daily prompts." canContinue={!!draft.interests?.length && !saving} onContinue={() => go({ interests: draft.interests })} onSkip={skip} continueLabel={`Continue${draft.interests?.length ? ` (${draft.interests.length})` : ''}`} mascot="encouraging">
        <div className="grid-2">
          {INTERESTS.map((r) => (
            <button key={r.v} type="button" className="option" role="checkbox" aria-checked={!!draft.interests?.includes(r.v)} onClick={() => toggle('interests', r.v)} style={{ flexDirection: 'column', alignItems: 'flex-start', padding: 14, gap: 8, minHeight: 110, fontSize: '1rem' }}>
              <span className="bubble" style={{ width: 44, height: 44, fontSize: '1.3rem' }}>
                {r.e}
              </span>
              {r.v}
            </button>
          ))}
        </div>
      </QuestionShell>
    );

  if (q === 'time')
    return (
      <QuestionShell step={step} title="How much time feels right each day?" hint="No guilt if you miss a day. This just helps us size things." canContinue={!!draft.dailyMinutes && !saving} onContinue={() => go({ dailyMinutes: draft.dailyMinutes })} onSkip={skip}>
        {TIMES.map((t) => (
          <Option key={t.v} emoji={t.e} label={t.l} hint={t.h} selected={draft.dailyMinutes === t.v} onClick={() => setDraft({ ...draft, dailyMinutes: t.v })} />
        ))}
      </QuestionShell>
    );

  // accessibility
  const a = draft.accessibility ?? {};
  const setA = (k: keyof NonNullable<Profile['accessibility']>) => setDraft({ ...draft, accessibility: { ...a, [k]: !a[k] } });
  return (
    <QuestionShell step={step} title="Anything that would make AfterHours easier to use?" hint="Optional. You’ll find these in Settings too." canContinue={!saving} onContinue={() => go({ accessibility: a })} onSkip={skip} mascot="encouraging">
      <Option multi emoji="🐢" label="Calmer motion" hint="Fewer animations" selected={!!a.reducedMotion} onClick={() => setA('reducedMotion')} />
      <Option multi emoji="🔎" label="Larger text" selected={!!a.largerText} onClick={() => setA('largerText')} />
      <Option multi emoji="🌓" label="Higher contrast" selected={!!a.highContrast} onClick={() => setA('highContrast')} />
      <Option multi emoji="💬" label="Always show captions" hint="Lumi’s spoken replies stay on screen" selected={a.captionsForVoice !== false} onClick={() => setDraft({ ...draft, accessibility: { ...a, captionsForVoice: a.captionsForVoice === false } })} />
    </QuestionShell>
  );
}

/* ---------------- Commitment ---------------- */
const INTENTIONS = ['Caring for my well-being', 'Moving at my own pace', 'Noticing what I feel', 'Treating myself with kindness'];

export function Commit() {
  useStep('/onboarding/commit');
  const nav = useNavigate();
  const { profile, saveProfile } = useSession();
  const [picked, setPicked] = useState<string[]>(profile.intentions?.length ? profile.intentions : INTENTIONS);
  const [signed, setSigned] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    const c = canvas.current!;
    c.width = c.clientWidth * devicePixelRatio;
    c.height = c.clientHeight * devicePixelRatio;
    const ctx = c.getContext('2d')!;
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#3A2240';
  }, []);
  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  return (
    <Page className="sky-mint">
      <div className="row between above">
        <button className="icon-btn" onClick={() => nav(`/onboarding/about/${QUESTIONS.length - 1}`)} aria-label="Back">
          <Icon name="back" />
        </button>
      </div>
      <h1 className="display d-lg above" style={{ marginTop: 8 }}>
        {profile.name ? `${profile.name}, let’s` : 'Let’s'} set a gentle intention
      </h1>
      <div className="card above stack" style={{ marginTop: 22, position: 'relative', ['--gap' as string]: '12px' }}>
        <div style={{ position: 'absolute', right: -6, top: -58 }}>
          <Mascot state="encouraging" size={90} />
        </div>
        <strong style={{ color: 'var(--botanical-deep)', fontFamily: 'var(--font-display)', fontSize: '1.1rem', paddingRight: 70 }}>From today, I’d like to make space for:</strong>
        {INTENTIONS.map((t) => {
          const on = picked.includes(t);
          return (
            <button key={t} type="button" className="row" role="checkbox" aria-checked={on} onClick={() => setPicked(on ? picked.filter((x) => x !== t) : [...picked, t])} style={{ background: 'none', border: 0, padding: '4px 0', textAlign: 'left', fontSize: '1.08rem', fontWeight: 600 }}>
              <span className="check" style={{ width: 32, height: 32, borderRadius: '50%', display: 'grid', placeItems: 'center', border: '2px solid var(--butter-deep)', background: on ? 'var(--butter)' : '#fff', flex: 'none' }}>
                {on && <Icon name="check" size={18} stroke={3} />}
              </span>
              {t}
            </button>
          );
        })}
        <hr style={{ border: 0, borderTop: '2px dashed var(--line)', width: '100%' }} />
        <span className="muted">Sign with your finger if you like. It’s just for you.</span>
        <div style={{ position: 'relative', border: '2px solid var(--line)', borderRadius: 20, background: 'var(--ivory)' }}>
          <canvas
            ref={canvas}
            aria-label="Signature pad"
            style={{ width: '100%', height: 110, touchAction: 'none', display: 'block' }}
            onPointerDown={(e) => {
              drawing.current = true;
              const ctx = canvas.current!.getContext('2d')!;
              ctx.beginPath();
              ctx.moveTo(...pos(e));
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              const ctx = canvas.current!.getContext('2d')!;
              ctx.lineTo(...pos(e));
              ctx.stroke();
              setSigned(true);
            }}
            onPointerUp={() => (drawing.current = false)}
            onPointerLeave={() => (drawing.current = false)}
          />
          {!signed && (
            <span className="faint" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
              ✍️ Sign here
            </span>
          )}
        </div>
        <div className="row between small">
          <strong>{profile.name ?? 'Me'}</strong>
          <span className="muted">{new Date().toLocaleDateString(undefined, { dateStyle: 'long' })}</span>
        </div>
      </div>
      <p className="faint small above">Your signature isn’t saved or uploaded.</p>
      <div className="spacer" />
      <button
        className="btn green block above"
        disabled={!picked.length}
        onClick={() => {
          saveProfile({ intentions: picked }).catch(() => {});
          nav('/onboarding/ready');
        }}
      >
        I’m in
      </button>
    </Page>
  );
}

/* ---------------- Personalized welcome ---------------- */
export function Ready() {
  useStep('/onboarding/ready');
  const nav = useNavigate();
  const { profile, saveProfile, languages } = useSession();
  const [busy, setBusy] = useState(false);
  const lang = languages.find((l) => l.code === profile.language)?.name ?? 'English (US)';
  const rows: { k: string; v: string; step: number; e: string }[] = [
    { k: 'Name', v: profile.name || 'Not set', step: 0, e: '👋' },
    { k: 'Language', v: lang, step: 2, e: '🌍' },
    { k: 'Lumi’s style', v: { gentle: 'Gentle & unhurried', cheerful: 'Warm & cheerful', direct: 'Clear & practical' }[profile.interactionStyle ?? 'gentle'], step: 3, e: '🫶' },
    { k: 'Best time', v: profile.routines?.join(', ') || 'Whenever', step: 4, e: '🕰️' },
    { k: 'Growing', v: profile.interests?.join(', ') || 'A bit of everything', step: 5, e: '🌱' },
    { k: 'Daily time', v: `${profile.dailyMinutes ?? 5} min`, step: 6, e: '⏳' },
  ];
  return (
    <Page className="sky-dusk">
      <Particles count={18} seed={33} />
      <div className="row above" style={{ justifyContent: 'center', marginTop: 6 }}>
        <Mascot state="celebrating" size={150} />
      </div>
      <h1 className="display d-lg above" style={{ marginTop: 10 }}>
        {profile.name ? `${profile.name}, your` : 'Your'} space is <span className="hl">ready</span>
      </h1>
      <p className="lede above">Here’s how we’ve set things up. Tap anything to change it.</p>
      <div className="stack above" style={{ marginTop: 16, ['--gap' as string]: '10px' }}>
        {rows.map((r) => (
          <button key={r.k} className="card press row" style={{ padding: 14 }} onClick={() => nav(`/onboarding/about/${r.step}`)}>
            <span className="icon-tile" style={{ background: 'var(--ivory-2)', width: 44, height: 44 }}>
              {r.e}
            </span>
            <span className="grow stack" style={{ ['--gap' as string]: '0px' }}>
              <span className="small muted" style={{ fontWeight: 700 }}>
                {r.k}
              </span>
              <span style={{ fontWeight: 700 }}>{r.v}</span>
            </span>
            <Icon name="edit" size={20} />
          </button>
        ))}
      </div>
      <div className="spacer" style={{ minHeight: 20 }} />
      <button
        className="btn green block above"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await saveProfile({ onboardingComplete: true, onboardingStep: ONBOARDING_PATHS.length }).catch(() => {});
          nav('/home', { replace: true });
        }}
      >
        {busy ? <Spinner /> : 'Take me home'}
      </button>
      <Hills tone="peach" height={120} />
    </Page>
  );
}
