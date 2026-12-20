import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mascot } from '../components/Mascot';
import { Confetti, Icon, Page, Spinner, SupportCard, TopBar } from '../components/ui';
import { api, ApiError, type Quest, type Reframe as ReframeResult } from '../lib/api';
import { useSession } from '../lib/store';
import { Player } from '../lib/audio';
import { isDemo } from '../lib/config';

/* ---------------- Daily affirmation ---------------- */
export const AFFIRMATIONS = [
  'Even on the shortest days, I can make a little light for myself.',
  'I don’t have to do everything today. One kind thing is enough.',
  'Rest is not falling behind. It is how I keep going.',
  'My feelings are visitors. I can notice them and let them pass.',
  'I am allowed to take up space, even on quiet evenings.',
  'Small steps still move me forward.',
  'I can be gentle with myself while I grow.',
  'Spring always comes back, and so will my energy.',
  'Asking for help is a strength I’m allowed to use.',
  'Today I will notice one thing that is going okay.',
  'I am more than one hard day.',
  'Warmth can be a cup of tea, a message, or a deep breath.',
  'I can start again at any hour, even after hours.',
  'My pace is the right pace for me.',
];

export function todaysAffirmation(d = new Date()) {
  const day = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86_400_000);
  return AFFIRMATIONS[day % AFFIRMATIONS.length];
}

const affPlayer = new Player();
export function AffirmationCard() {
  const { toast } = useSession();
  const text = todaysAffirmation();
  const [busy, setBusy] = useState(false);
  const hear = async () => {
    setBusy(true);
    try {
      if (isDemo()) {
        const u = new SpeechSynthesisUtterance(text);
        window.speechSynthesis?.speak(u);
      } else {
        const { audio } = await api.speak(text);
        await affPlayer.play(audio.base64, audio.mime);
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t play that');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card tint-butter row" style={{ marginTop: 18, padding: 16, alignItems: 'center' }} aria-label="Today’s affirmation">
      <span className="grow">
        <span className="eyebrow">☀️ Today’s affirmation</span>
        <span className="display d-xs" style={{ display: 'block', marginTop: 4 }}>“{text}”</span>
      </span>
      <button className="icon-btn" onClick={hear} disabled={busy} aria-label="Hear today’s affirmation from Lumi">
        {busy ? <Spinner size={18} /> : <Icon name="volume" size={20} />}
      </button>
    </section>
  );
}

/* ---------------- Reframe a thought ---------------- */
export function Reframe() {
  const nav = useNavigate();
  const { toast } = useSession();
  const [thought, setThought] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<ReframeResult | null>(null);
  const [saved, setSaved] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const r = await api.reframe(thought);
      setRes(r);
      if (!r.safety) api.activity('reframe').catch(() => {});
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Lumi couldn’t help with that just now.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!res) return;
    try {
      await api.createJournal({ title: 'A kinder way to see it', body: `Thought: ${thought}\n\nWhat I noticed: ${res.noticed}\n\nAnother way to see it: ${res.reframe}\n\nTiny step: ${res.tinyStep}`, summary: res.reframe, kind: 'text', mood: 'tender' });
      setSaved(true);
      toast('Saved to your journal 📓');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Saving failed');
    }
  };

  return (
    <Page className="sky-lavender">
      <TopBar title="Reframe a thought" />
      {!res ? (
        <>
          <div className="row" style={{ alignItems: 'flex-end', ['--gap' as string]: '6px' }}>
            <h1 className="display d-md grow">What thought keeps circling tonight?</h1>
            <Mascot state="thinking" size={80} />
          </div>
          <p className="muted">Write it as it sounds in your head. Lumi will help you spot the pattern and find a kinder, more balanced way to see it, a self-help skill from CBT.</p>
          <textarea className="textarea" style={{ background: '#fff' }} aria-label="Your thought" placeholder="e.g. “I messed up that presentation, so everyone thinks I’m useless.”" value={thought} maxLength={2000} onChange={(e) => setThought(e.target.value)} />
          <div className="spacer" style={{ minHeight: 16 }} />
          <button className="btn lavender block" disabled={thought.trim().length < 3 || busy} onClick={run}>
            {busy ? <Spinner /> : <><Icon name="sparkle" size={20} /> Find a kinder view</>}
          </button>
          <p className="small faint" style={{ textAlign: 'center' }}>A self-help exercise, not therapy or a diagnosis.</p>
        </>
      ) : res.safety ? (
        <div className="stack">
          <h1 className="display d-md">Thank you for telling me.</h1>
          <p className="muted" style={{ margin: 0 }}>What you wrote sounds really heavy. Please reach out to someone who can be with you right now.</p>
          <SupportCard resources={res.safety.resources} />
          <button className="btn ghost block" onClick={() => nav('/talk')}>Talk with Lumi</button>
        </div>
      ) : (
        <div className="stack" style={{ ['--gap' as string]: '12px' }}>
          <div className="row" style={{ justifyContent: 'center' }}>
            <Mascot state="encouraging" size={110} />
          </div>
          <div className="card"><span className="eyebrow">💭 Your thought</span><p style={{ margin: '6px 0 0' }}>{thought}</p></div>
          <div className="card tint-peach"><span className="eyebrow">🔍 What I noticed</span><p style={{ margin: '6px 0 0' }}>{res.noticed}</p></div>
          <div className="card tint-mint"><span className="eyebrow">🌱 Another way to see it</span><p className="display d-xs" style={{ margin: '6px 0 0' }}>{res.reframe}</p></div>
          {res.evidence && <div className="card tint-powder"><span className="eyebrow">❓ Ask yourself</span><p style={{ margin: '6px 0 0' }}>{res.evidence}</p></div>}
          {res.tinyStep && <div className="card tint-butter"><span className="eyebrow">✨ Tiny step</span><p style={{ margin: '6px 0 0' }}>{res.tinyStep}</p></div>}
          <button className="btn green block" onClick={save} disabled={saved}>{saved ? '✓ Saved' : 'Save to journal'}</button>
          <button className="btn ghost block sm" onClick={() => { setRes(null); setThought(''); setSaved(false); }}>Reframe another thought</button>
        </div>
      )}
    </Page>
  );
}

/* ---------------- Winter Quests ---------------- */
export function Quests() {
  const { toast } = useSession();
  const [items, setItems] = useState<Quest[] | null>(null);
  const [goal, setGoal] = useState('');
  const [plan, setPlan] = useState<{ title: string; steps: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    api.quests().then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);

  const makePlan = async () => {
    setBusy(true);
    try {
      const r = await api.planQuest(goal);
      if (r.safety) toast('That sounds heavy. Please talk to someone you trust, or open Settings → Get urgent support.');
      else setPlan({ title: r.title, steps: r.steps });
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Couldn’t plan that just now.');
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      const { item } = await api.createQuest({ title: plan.title.trim() || goal, goal, steps: plan.steps.filter((x) => x.trim()).map((text) => ({ text: text.trim() })) });
      setItems((xs) => [item, ...(xs ?? [])]);
      setPlan(null);
      setGoal('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t start the quest');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (q: Quest, i: number) => {
    const done = q.steps.map((s, k) => (k === i ? !s.done : s.done));
    setItems((xs) => xs?.map((x) => (x.id === q.id ? { ...x, steps: x.steps.map((s, k) => ({ ...s, done: done[k] })) } : x)) ?? null);
    try {
      const { item } = await api.updateQuest(q.id, done);
      setItems((xs) => xs?.map((x) => (x.id === q.id ? item : x)) ?? null);
      if (item.completedAt && !q.completedAt) setCelebrate(true);
    } catch {
      toast('Couldn’t save that step. Try again?');
    }
  };

  return (
    <Page className="sky-mint">
      {celebrate && <Confetti pieces={60} />}
      <TopBar title="Winter Quests" />
      <div className="row" style={{ alignItems: 'flex-end', ['--gap' as string]: '6px' }}>
        <h1 className="display d-md grow">One small goal, a few gentle steps</h1>
        <Mascot state={celebrate ? 'celebrating' : 'encouraging'} size={80} />
      </div>

      {!plan ? (
        <div className="card stack" style={{ marginTop: 10, ['--gap' as string]: '10px' }}>
          <label htmlFor="goal" style={{ fontWeight: 800 }}>What would you like to grow this winter?</label>
          <input id="goal" className="input" value={goal} maxLength={500} placeholder="e.g. Get more daylight, sleep earlier, call family more" onChange={(e) => setGoal(e.target.value)} />
          <div className="row" style={{ flexWrap: 'wrap', ['--gap' as string]: '6px' }}>
            {['Get more daylight', 'Go to bed earlier', 'Call family weekly', 'Less doom-scrolling'].map((g) => (
              <button key={g} className="pill-btn" style={{ fontSize: '0.85rem', padding: '6px 12px' }} onClick={() => setGoal(g)}>{g}</button>
            ))}
          </div>
          <button className="btn green block sm" disabled={goal.trim().length < 3 || busy} onClick={makePlan}>
            {busy ? <Spinner /> : <><Icon name="sparkle" size={18} /> Plan my quest with Lumi</>}
          </button>
        </div>
      ) : (
        <div className="card tint-butter stack" style={{ marginTop: 10, ['--gap' as string]: '10px' }}>
          <span className="eyebrow">Your quest (edit anything)</span>
          <input className="input" aria-label="Quest title" value={plan.title} maxLength={80} onChange={(e) => setPlan({ ...plan, title: e.target.value })} style={{ background: '#fff', fontWeight: 700 }} />
          {plan.steps.map((st, i) => (
            <div key={i} className="row" style={{ ['--gap' as string]: '8px' }}>
              <span className="icon-tile" style={{ width: 34, height: 34, borderRadius: '50%', background: '#fff', fontWeight: 800 }}>{i + 1}</span>
              <input className="input" aria-label={`Step ${i + 1}`} value={st} maxLength={140} style={{ background: '#fff', padding: '10px 12px' }} onChange={(e) => setPlan({ ...plan, steps: plan.steps.map((x, k) => (k === i ? e.target.value : x)) })} />
            </div>
          ))}
          <button className="btn green block sm" disabled={busy} onClick={start}>{busy ? <Spinner /> : 'Start this quest'}</button>
          <button className="link-btn" onClick={() => setPlan(null)}>Start over</button>
        </div>
      )}

      <h2 className="eyebrow" style={{ marginTop: 22 }}>My quests</h2>
      {items === null && <div className="skeleton" style={{ height: 120, marginTop: 10 }} />}
      {items?.length === 0 && <p className="muted">No quests yet. Pick something small to start.</p>}
      <div className="stack" style={{ marginTop: 10 }}>
        {items?.map((q) => {
          const n = q.steps.filter((s) => s.done).length;
          return (
            <div key={q.id} className={`card ${q.completedAt ? 'tint-mint' : ''} stack`} style={{ ['--gap' as string]: '8px' }}>
              <div className="row between">
                <strong className="display d-xs">{q.completedAt ? '🏆 ' : '🧭 '}{q.title}</strong>
                <button className="icon-btn soft" style={{ width: 36, height: 36 }} aria-label={`Delete quest ${q.title}`} onClick={() => api.deleteQuest(q.id).then(() => setItems((xs) => xs?.filter((x) => x.id !== q.id) ?? null))}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
              <div className="bar" role="progressbar" aria-valuenow={n} aria-valuemax={q.steps.length} aria-label="Quest progress"><span style={{ width: `${(n / q.steps.length) * 100}%` }} /></div>
              {q.steps.map((s, i) => (
                <button key={i} className="row" role="checkbox" aria-checked={s.done} onClick={() => toggle(q, i)} style={{ background: 'none', border: 0, padding: '4px 0', textAlign: 'left', fontWeight: 600 }}>
                  <span style={{ width: 28, height: 28, borderRadius: '50%', flex: 'none', border: '2px solid var(--line-deep)', background: s.done ? 'var(--butter)' : '#fff', display: 'grid', placeItems: 'center' }}>{s.done && <Icon name="check" size={16} stroke={3} />}</span>
                  <span style={{ textDecoration: s.done ? 'line-through' : 'none', textDecorationColor: 'var(--coral)' }}>{s.text}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </Page>
  );
}
