import { SoundMenu } from '../components/Extras';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mascot } from '../components/Mascot';
import { Confetti, Icon, Page, Spinner, TopBar } from '../components/ui';
import { api, ApiError, type Progress } from '../lib/api';
import { Recorder, micErrorMessage } from '../lib/audio';
import { MicButton } from '../components/MicButton';
import { Waveform } from '../components/Waveform';
import type { VoiceState } from '../lib/useVoice';
import { useSession } from '../lib/store';
import { shareCard } from '../lib/shareCard';

const ACTIVITIES = [
  { to: '/grow/skills', e: '📚', t: 'Skills', d: '3-minute lessons from CBT & self-compassion', c: 'tint-butter' },
  { to: '/grow/checks', e: '🧩', t: 'Self-checks', d: 'Mood, worry, focus, personality & more, with badges', c: 'tint-powder' },
  { to: '/grow/reframe', e: '🌱', t: 'Reframe a thought', d: 'Spot the pattern, find a kinder view (CBT skill)', c: 'tint-lavender' },
  { to: '/grow/quests', e: '🧭', t: 'Winter Quests', d: 'Lumi turns a goal into small, gentle steps', c: 'tint-mint' },
  { to: '/grow/letter', e: '💌', t: 'Letter to Spring', d: 'A note to future you, sealed until winter ends', c: 'tint-peach' },
  { to: '/grow/breathe', e: '🌬️', t: 'Breathing break', d: '1–5 minutes of slow, guided breaths', c: 'tint-powder' },
  { to: '/grow/gratitude', e: '💛', t: 'Gratitude moment', d: 'Three good things, big or tiny', c: 'tint-butter' },
  { to: '/grow/reflect', e: '🪞', t: 'Self-reflection', d: 'One thoughtful question, a few lines', c: 'tint-lavender' },
  { to: '/grow/habits', e: '🌱', t: 'Tiny habits', d: 'Small kind things for your day', c: 'tint-mint' },
];

export function GrowHub() {
  const [p, setP] = useState<Progress | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    api.progress().then(setP).catch(() => setErr(true));
  }, []);
  const achieved = p?.milestones.filter((m) => m.achieved).length ?? 0;
  return (
    <Page nav className="sky-mint">
      <div className="row between">
        <h1 className="display d-lg">Grow</h1>
        <SoundMenu />
      </div>
      <p className="lede" style={{ marginTop: 6 }}>
        Little resets for everyday life. Pick whatever feels right.
      </p>
      <div className="stack" style={{ marginTop: 18 }}>
        {ACTIVITIES.map((a) => (
          <Link key={a.to} to={a.to} className={`card ${a.c} row`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <span className="icon-tile" style={{ background: '#fff', fontSize: '1.7rem', width: 58, height: 58 }}>
              {a.e}
            </span>
            <span className="grow">
              <strong className="display d-sm" style={{ display: 'block' }}>
                {a.t}
              </strong>
              <span className="small muted">{a.d}</span>
            </span>
            <Icon name="chev" />
          </Link>
        ))}
      </div>

      <h2 className="display d-md" style={{ marginTop: 28 }}>
        Your growth
      </h2>
      {err && <p className="muted">Couldn’t load your progress right now.</p>}
      {!p && !err && <div className="skeleton" style={{ height: 160, marginTop: 12 }} />}
      {p && (
        <>
          <div className="card tint-peach row" style={{ marginTop: 12 }}>
            <Mascot state={achieved ? 'encouraging' : 'idle'} size={76} />
            <p style={{ margin: 0, fontWeight: 600 }}>
              {p.totalMoments === 0
                ? 'Every journey starts somewhere. Your first moment will show up here.'
                : `You’ve made time for yourself ${p.totalMoments} ${p.totalMoments === 1 ? 'time' : 'times'}${p.breathingMinutes ? `, including ${p.breathingMinutes} minute${p.breathingMinutes === 1 ? '' : 's'} of slow breathing` : ''}. That matters.`}
            </p>
          </div>
          <div className="grid-2" style={{ marginTop: 12 }}>
            {[
              ['💬', 'Conversations', p.totals.conversation ?? 0],
              ['📓', 'Reflections', p.totals.journal ?? 0],
              ['🌬️', 'Breathing', p.totals.breathing ?? 0],
              ['💛', 'Gratitude', p.totals.gratitude ?? 0],
            ].map(([e, l, n]) => (
              <div key={l as string} className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: '1.4rem' }}>{e}</div>
                <div className="display d-md">{n}</div>
                <div className="small muted" style={{ fontWeight: 700 }}>
                  {l}
                </div>
              </div>
            ))}
          </div>
          <h3 className="eyebrow" style={{ marginTop: 22 }}>
            Milestones · {achieved} of {p.milestones.length}
          </h3>
          <div className="stack" style={{ marginTop: 10, ['--gap' as string]: '10px' }}>
            {p.milestones.map((m) => (
              <div key={m.id} className="card row" style={{ padding: 14, opacity: m.achieved ? 1 : 0.7 }}>
                <span className="icon-tile" style={{ background: m.achieved ? 'var(--butter)' : 'var(--ivory-2)' }}>
                  {m.achieved ? '🏅' : <Icon name="lock" size={20} />}
                </span>
                <span className="grow">
                  <strong style={{ display: 'block' }}>{m.title}</strong>
                  <span className="small muted">{m.description}</span>
                </span>
                {m.achievedAt && <span className="small faint">{new Date(m.achievedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>}
              </div>
            ))}
          </div>
        </>
      )}
    </Page>
  );
}

/* ---------------- Breathing ---------------- */
const PHASES = [
  { label: 'Breathe in', secs: 4, scale: 1 },
  { label: 'Hold', secs: 4, scale: 1 },
  { label: 'Breathe out', secs: 6, scale: 0.55 },
];

export function Breathe() {
  const nav = useNavigate();
  const [minutes, setMinutes] = useState(1);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState(0);
  const [left, setLeft] = useState(0);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const started = useRef(0);

  useEffect(() => {
    if (!running) return;
    let p = 0;
    setPhase(0);
    const total = minutes * 60;
    started.current = Date.now();
    setLeft(total);
    let phaseEnd = Date.now() + PHASES[0].secs * 1000;
    const t = setInterval(() => {
      const elapsed = (Date.now() - started.current) / 1000;
      setLeft(Math.max(0, Math.ceil(total - elapsed)));
      if (Date.now() >= phaseEnd) {
        p = (p + 1) % PHASES.length;
        setPhase(p);
        phaseEnd = Date.now() + PHASES[p].secs * 1000;
      }
      if (elapsed >= total) {
        clearInterval(t);
        setRunning(false);
        setDone(true);
        setSaving(true);
        api.activity('breathing', { durationSec: total }).finally(() => setSaving(false));
      }
    }, 200);
    return () => clearInterval(t);
  }, [running, minutes]);

  const stopEarly = () => {
    const secs = Math.round((Date.now() - started.current) / 1000);
    setRunning(false);
    if (secs >= 30) {
      setDone(true);
      api.activity('breathing', { durationSec: secs }).catch(() => {});
    }
  };

  const ph = PHASES[phase];
  return (
    <Page className="sky-powder center">
      {done && <Confetti pieces={50} />}
      <TopBar title="Breathing break" onBack={() => nav(-1)} />
      <div className="spacer" />
      {done ? (
        <div className="stack center">
          <Mascot state="celebrating" size={170} />
          <h1 className="display d-lg">Nicely done.</h1>
          <p className="lede">Notice how your shoulders feel now.</p>
          {saving && <Spinner />}
        </div>
      ) : (
        <>
          <div style={{ position: 'relative', width: 280, height: 280, display: 'grid', placeItems: 'center' }}>
            <motion.div
              animate={{ scale: running ? ph.scale : 0.75 }}
              transition={{ duration: running ? ph.secs : 0.6, ease: 'easeInOut' }}
              style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #ffffff, #bcdcff 55%, #c9b4ff)', boxShadow: '0 0 0 14px rgba(188,220,255,.45), 0 0 0 30px rgba(201,180,255,.25)' }}
            />
            <div className="stack center" style={{ position: 'relative', ['--gap' as string]: '2px' }} aria-live="polite">
              <strong className="display d-md">{running ? ph.label : 'Ready?'}</strong>
              {running && <span className="muted" style={{ fontWeight: 700 }}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}
            </div>
          </div>
          <p className="muted" style={{ marginTop: 26 }}>In for 4 · hold for 4 · out for 6</p>
        </>
      )}
      <div className="spacer" />
      {!running && !done && (
        <div className="row" role="radiogroup" aria-label="Duration" style={{ justifyContent: 'center', marginBottom: 16 }}>
          {[1, 3, 5].map((m) => (
            <button key={m} className="pill-btn" role="radio" aria-checked={minutes === m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
              {m} min
            </button>
          ))}
        </div>
      )}
      {done ? (
        <button className="btn green block" onClick={() => nav('/home')}>
          Back home
        </button>
      ) : running ? (
        <button className="btn ghost block" onClick={stopEarly}>
          Finish early
        </button>
      ) : (
        <button className="btn lavender block" onClick={() => setRunning(true)}>
          Start
        </button>
      )}
    </Page>
  );
}

/* ---------------- Gratitude ---------------- */
export function Gratitude() {
  const nav = useNavigate();
  const { toast } = useSession();
  const [items, setItems] = useState(['', '', '']);
  const [toJournal, setToJournal] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const filled = items.filter((i) => i.trim());
  const save = async () => {
    setBusy(true);
    try {
      await Promise.all(filled.map((g) => api.activity('gratitude', { detail: g.trim().slice(0, 500) })));
      if (toJournal) await api.createJournal({ title: 'Three good things', body: filled.map((g) => `• ${g.trim()}`).join('\n'), kind: 'gratitude', mood: 'bright' });
      setDone(true);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Saving failed');
    } finally {
      setBusy(false);
    }
  };
  if (done)
    return (
      <Page className="sky-butter center">
        <Confetti pieces={50} />
        <div className="spacer" />
        <Mascot state="celebrating" size={170} />
        <h1 className="display d-lg">Your heart says thank you.</h1>
        <div className="spacer" />
        <div className="stack" style={{ width: '100%' }}>
          <button className="btn lavender block" onClick={() => shareCard({ eyebrow: 'Three good things', title: 'Small joys this winter', lines: filled.map((g) => `• ${g.trim()}`), theme: 'butter' }, 'afterhours-good-things.png')}>
            Share my good things
          </button>
          <button className="btn butter block" onClick={() => nav('/home')}>
            Back home
          </button>
        </div>
      </Page>
    );
  return (
    <Page className="sky-butter">
      <TopBar title="Gratitude moment" />
      <div className="row" style={{ ['--gap' as string]: '6px', alignItems: 'flex-end' }}>
        <h1 className="display d-md grow">What are three good things from today?</h1>
        <Mascot state="encouraging" size={80} />
      </div>
      <p className="muted">Tiny counts: a warm drink, a kind message, a song you liked.</p>
      <div className="stack" style={{ marginTop: 10 }}>
        {items.map((v, i) => (
          <div key={i} className="row" style={{ ['--gap' as string]: '10px' }}>
            <span className="icon-tile" style={{ background: ['#FFE08A', '#FFD8CE', '#BDEED6'][i], width: 44, height: 44, borderRadius: '50%', fontFamily: 'var(--font-display)', fontWeight: 700 }}>
              {i + 1}
            </span>
            <label htmlFor={`g${i}`} className="sr-only">
              Good thing {i + 1}
            </label>
            <input id={`g${i}`} className="input" style={{ background: '#fff' }} value={v} maxLength={300} placeholder={['Something that made me smile…', 'Someone I appreciate…', 'A small comfort…'][i]} onChange={(e) => setItems(items.map((x, k) => (k === i ? e.target.value : x)))} />
          </div>
        ))}
        <label className="checkbox" style={{ marginTop: 6 }}>
          <input type="checkbox" checked={toJournal} onChange={(e) => setToJournal(e.target.checked)} />
          Also save these to my journal
        </label>
      </div>
      <div className="spacer" />
      <button className="btn butter block" disabled={!filled.length || busy} onClick={save}>
        {busy ? <Spinner /> : `Save ${filled.length || ''} good thing${filled.length === 1 ? '' : 's'}`}
      </button>
    </Page>
  );
}

/* ---------------- Self-reflection ---------------- */
const REFLECT = [
  'What drained my energy today, and what gave some back?',
  'What would I say to a friend who had my day?',
  'What is one thing I’m proud of this week, however small?',
  'What do I need more of right now? What do I need less of?',
  'Which moment today do I want to remember?',
  'What’s one worry I can set down until tomorrow?',
];

export function Reflect() {
  const nav = useNavigate();
  const { toast } = useSession();
  const [i, setI] = useState(() => new Date().getDate() % REFLECT.length);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (journal: boolean) => {
    setBusy(true);
    try {
      await api.activity('reflection', { detail: REFLECT[i] });
      if (journal) await api.createJournal({ title: REFLECT[i].slice(0, 110), body: text.trim(), kind: 'text' });
      toast(journal ? 'Saved to your journal 📓' : 'Reflection complete 🌱');
      nav('/grow');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Saving failed');
      setBusy(false);
    }
  };
  return (
    <Page className="sky-lavender">
      <TopBar title="Self-reflection" />
      <div className="card tint-lavender stack" style={{ ['--gap' as string]: '12px' }}>
        <span className="eyebrow">Question {i + 1} of {REFLECT.length}</span>
        <p className="display d-md" style={{ margin: 0 }}>{REFLECT[i]}</p>
        <button className="link-btn" style={{ alignSelf: 'flex-start', paddingInline: 0 }} onClick={() => setI((i + 1) % REFLECT.length)}>
          Try a different question
        </button>
      </div>
      <label htmlFor="reflect-text" className="sr-only">
        Your answer
      </label>
      <textarea id="reflect-text" className="textarea" style={{ marginTop: 16, minHeight: 200, background: '#fff' }} value={text} maxLength={20000} onChange={(e) => setText(e.target.value)} placeholder="A few honest lines is plenty." />
      <div className="spacer" style={{ minHeight: 16 }} />
      <div className="stack">
        <button className="btn lavender block" disabled={!text.trim() || busy} onClick={() => save(true)}>
          {busy ? <Spinner /> : 'Save to journal'}
        </button>
        <button className="btn ghost block sm" disabled={!text.trim() || busy} onClick={() => save(false)}>
          Done, but don’t keep my words
        </button>
      </div>
    </Page>
  );
}

/* ---------------- Habits ---------------- */
const HABITS = [
  { e: '💧', t: 'Drink a glass of water' },
  { e: '🚶', t: 'Step outside for five minutes' },
  { e: '🧘', t: 'Stretch for one minute' },
  { e: '📵', t: 'Phone-free for 30 minutes' },
  { e: '💌', t: 'Message someone you care about' },
  { e: '🛏️', t: 'Get ready for bed a little earlier' },
];

export function Habits() {
  const { toast } = useSession();
  const key = `ah.habits.${new Date().toDateString()}`;
  const [done, setDone] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '[]');
    } catch {
      return [];
    }
  });
  const mark = async (t: string) => {
    if (done.includes(t)) return;
    const next = [...done, t];
    setDone(next);
    localStorage.setItem(key, JSON.stringify(next));
    try {
      await api.activity('habit', { detail: t });
      toast('Lovely. That counts 🌱');
    } catch {
      toast('Couldn’t save that one. Try again?');
      setDone(done);
    }
  };
  return (
    <Page className="sky-mint">
      <TopBar title="Tiny habits" />
      <div className="row" style={{ alignItems: 'flex-end', ['--gap' as string]: '6px' }}>
        <h1 className="display d-md grow">Small, kind things for today</h1>
        <Mascot state={done.length ? 'encouraging' : 'idle'} size={80} />
      </div>
      <p className="muted">Do any, all or none. Tap one when you’ve done it.</p>
      <div className="stack" style={{ marginTop: 8 }}>
        {HABITS.map((h) => {
          const on = done.includes(h.t);
          return (
            <button key={h.t} className="option" aria-pressed={on} onClick={() => mark(h.t)}>
              <span className="bubble">{h.e}</span>
              <span>{h.t}</span>
              {on && (
                <span className="check">
                  <Icon name="check" size={18} stroke={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Page>
  );
}

/* ---------------- Letters to Spring ---------------- */
function nextSpring(now = new Date()) {
  const y = now.getMonth() > 2 || (now.getMonth() === 2 && now.getDate() >= 20) ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(y, 2, 20, 9, 0, 0);
}
const UNLOCKS = () => {
  const now = new Date();
  const inDays = (d: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 9, 0, 0);
  return [
    { id: 'spring', label: 'First day of spring', date: nextSpring(now), e: '🌷' },
    { id: 'month', label: 'In one month', date: inDays(30), e: '🗓️' },
    { id: 'quarter', label: 'In three months', date: inDays(91), e: '🌱' },
  ];
};

export function Letter() {
  const nav = useNavigate();
  const { profile, toast } = useSession();
  const opts = UNLOCKS();
  const [pick, setPick] = useState(opts[0].id);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [rec] = useState(() => new Recorder());
  const [vstate, setV] = useState<VoiceState>('ready');
  const [busy, setBusy] = useState(false);
  const [sealed, setSealed] = useState<Date | null>(null);
  useEffect(() => () => rec.cancel(), [rec]);
  const when = opts.find((o) => o.id === pick)!.date;

  const mic = async () => {
    if (vstate === 'listening') {
      const r = await rec.stop();
      if (r.seconds < 0.6) return setV('ready');
      setV('processing');
      try {
        const { transcript } = await api.transcribe(r.base64, profile.language);
        setBody((b) => (b ? `${b} ${transcript}` : transcript));
      } catch (e) {
        toast(e instanceof ApiError ? e.message : 'Transcription failed');
      }
      return setV('ready');
    }
    try {
      await rec.start();
      setV('listening');
    } catch (e) {
      toast(micErrorMessage(e));
    }
  };

  const seal = async () => {
    setBusy(true);
    try {
      await api.createJournal({ title: title.trim() || `Dear me, on ${when.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}`, body: body.trim(), kind: 'capsule', unlockAt: when.toISOString() });
      setSealed(when);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t seal your letter');
      setBusy(false);
    }
  };

  if (sealed)
    return (
      <Page className="sky-lavender center">
        <Confetti pieces={50} />
        <div className="spacer" />
        <div style={{ fontSize: '5rem' }} aria-hidden="true">💌</div>
        <Mascot state="celebrating" size={150} />
        <h1 className="display d-lg">Sealed until {sealed.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</h1>
        <p className="lede">Future you will open this when the days are longer. Until then it stays locked, even from you.</p>
        <div className="spacer" />
        <button className="btn lavender block" onClick={() => nav('/journal?kind=capsule')}>See my letters</button>
      </Page>
    );

  return (
    <Page className="sky-lavender">
      <TopBar title="Letter to Spring" />
      <div className="row" style={{ alignItems: 'flex-end', ['--gap' as string]: '6px' }}>
        <h1 className="display d-md grow">Write to the you who made it through winter</h1>
        <Mascot state="encouraging" size={80} />
      </div>
      <p className="muted">What do you hope for? What are you getting through right now? It stays sealed until the day you pick.</p>
      <div className="stack" style={{ ['--gap' as string]: '10px' }} role="radiogroup" aria-label="When should it open?">
        {opts.map((o) => (
          <button key={o.id} type="button" className="option" role="radio" aria-checked={pick === o.id} onClick={() => setPick(o.id)} style={{ minHeight: 64 }}>
            <span className="bubble" style={{ width: 44, height: 44 }}>{o.e}</span>
            <span className="stack" style={{ gap: 0 }}>
              <span>{o.label}</span>
              <span className="small muted" style={{ fontWeight: 500 }}>{o.date.toLocaleDateString(undefined, { dateStyle: 'long' })}</span>
            </span>
            {pick === o.id && <span className="check"><Icon name="check" size={18} stroke={3} /></span>}
          </button>
        ))}
      </div>
      <div className="card stack center" style={{ marginTop: 14, ['--gap' as string]: '6px' }}>
        <Waveform active={vstate === 'listening'} getLevel={() => rec.level()} color="#8A6FE0" height={34} />
        <MicButton state={vstate} onClick={mic} getLevel={() => rec.level()} size={78} />
        <span className="small" style={{ fontWeight: 700 }}>{vstate === 'listening' ? 'Listening… tap to finish' : vstate === 'processing' ? 'Turning your voice into words…' : 'Speak it, or write below'}</span>
      </div>
      <div className="stack" style={{ marginTop: 12 }}>
        <input className="input" aria-label="Letter title" placeholder="Title (optional)" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="textarea" aria-label="Your letter" placeholder="Dear future me…" value={body} maxLength={20000} onChange={(e) => setBody(e.target.value)} />
        <button className="btn lavender block" disabled={!body.trim() || busy || vstate !== 'ready'} onClick={seal}>
          {busy ? <Spinner /> : `💌 Seal until ${when.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`}
        </button>
      </div>
    </Page>
  );
}
