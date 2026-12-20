import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mascot } from '../components/Mascot';
import { Confetti, Icon, Page, Spinner, TopBar } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/store';

/**
 * Bite-size skill lessons. Psychoeducation drawn from widely taught CBT and self-compassion
 * ideas, written in plain words. Self-help, not treatment.
 */
interface Lesson {
  id: string;
  emoji: string;
  title: string;
  blurb: string;
  tint: string;
  minutes: number;
  cards: { heading: string; body: string }[];
  practice: { prompt: string; placeholder: string; link?: { to: string; label: string } };
}

export const LESSONS: Lesson[] = [
  {
    id: 'thought-traps',
    emoji: '🪤',
    title: 'Thought traps',
    blurb: 'Spot the sneaky patterns that make a hard day feel harder.',
    tint: 'tint-lavender',
    minutes: 3,
    cards: [
      { heading: 'Thoughts aren’t facts', body: 'Our minds take shortcuts, especially when we’re tired or stressed. Some shortcuts bend the truth. CBT calls them thinking traps, and noticing them is the first skill.' },
      { heading: 'Worst-case thinking', body: '“I messed up one thing, so everything will go wrong.” Your mind jumps straight to the disaster. Ask: what’s the most likely outcome, not the worst one?' },
      { heading: 'All-or-nothing & mind reading', body: '“If it’s not perfect, it’s a failure.” “They must think I’m boring.” Life is mostly shades of grey, and we can’t actually read minds.' },
      { heading: '“Should” statements', body: '“I should be coping better.” Shoulds add pressure and guilt. Try swapping “should” for “I’d like to” and notice how it feels.' },
    ],
    practice: { prompt: 'Write one thought from this week. Which trap might it be?', placeholder: 'Thought… · Trap…', link: { to: '/grow/reframe', label: 'Reframe it with Lumi' } },
  },
  {
    id: 'self-compassion',
    emoji: '🫶',
    title: 'Self-compassion',
    blurb: 'Talk to yourself like you’d talk to a friend.',
    tint: 'tint-peach',
    minutes: 3,
    cards: [
      { heading: 'Kindness isn’t weakness', body: 'Being kind to yourself after a setback doesn’t make you lazy. Research suggests it helps people try again rather than give up.' },
      { heading: '1. Notice', body: 'Name what’s happening without exaggerating or hiding it: “This is a really hard moment.”' },
      { heading: '2. You’re not alone', body: 'Struggle is part of being human. Somewhere, many people feel exactly this way tonight.' },
      { heading: '3. Be kind', body: 'Ask: what would I say to a good friend right now? Then say it to yourself, out loud if you can.' },
    ],
    practice: { prompt: 'What would you say to a friend who had your day?', placeholder: 'Hey, that sounds tough…' },
  },
  {
    id: 'procrastination',
    emoji: '⏳',
    title: 'Getting unstuck',
    blurb: 'Procrastination is about feelings, not laziness.',
    tint: 'tint-butter',
    minutes: 3,
    cards: [
      { heading: 'It’s not about time', body: 'We usually avoid tasks that bring up uncomfortable feelings: boredom, worry, fear of doing it badly. Avoiding brings quick relief, so the habit sticks.' },
      { heading: 'Shrink it', body: 'Make the first step so small it feels almost silly: open the document, write one sentence, put on your shoes.' },
      { heading: 'The two-minute start', body: 'Promise yourself just two minutes. Starting is the hardest part; once moving, many people keep going.' },
      { heading: 'When–then plans', body: 'Pair the task with a cue: “When I finish dinner, then I’ll answer one email.” Specific plans are much easier to follow.' },
    ],
    practice: { prompt: 'Write one when–then plan for something you’ve been putting off.', placeholder: 'When…, then I’ll…', link: { to: '/grow/quests', label: 'Turn it into a Winter Quest' } },
  },
  {
    id: 'boundaries',
    emoji: '🚪',
    title: 'Kind boundaries',
    blurb: 'Saying no so you can say yes to what matters.',
    tint: 'tint-mint',
    minutes: 3,
    cards: [
      { heading: 'What a boundary is', body: 'A boundary is what you will and won’t do to look after your time, energy and wellbeing. It’s about your actions, not controlling others.' },
      { heading: 'Resentment is a signal', body: 'If you often feel drained or resentful after saying yes, that’s a sign a boundary might help.' },
      { heading: 'Keep it simple', body: '“Thanks for thinking of me. I can’t this week.” You don’t owe a long explanation. Warm and clear works best.' },
      { heading: 'Guilt fades', body: 'Feeling a bit guilty at first is normal and doesn’t mean you did something wrong. It usually eases with practice.' },
    ],
    practice: { prompt: 'Draft one kind “no” you’d like to be able to say.', placeholder: 'Thanks for asking, but…' },
  },
  {
    id: 'winter-light',
    emoji: '🌅',
    title: 'Light & rhythm in winter',
    blurb: 'Small habits that help when the days are short.',
    tint: 'tint-powder',
    minutes: 3,
    cards: [
      { heading: 'Why winter feels heavier', body: 'Less daylight can nudge our body clock, energy and mood. Many people notice they feel slower and want to hibernate. You’re not imagining it.' },
      { heading: 'Chase the morning light', body: 'Getting outside in daylight, especially earlier in the day, helps set your body clock. Even a short walk or sitting by a bright window helps.' },
      { heading: 'Keep a steady rhythm', body: 'Waking up at a similar time each day, moving your body, and keeping some plans with people all give the week a reassuring shape.' },
      { heading: 'When to get support', body: 'If low mood lasts for weeks, or every winter feels this way, it’s worth talking to a doctor. Seasonal patterns are common and very treatable.' },
    ],
    practice: { prompt: 'What’s one way you could catch a little more daylight this week?', placeholder: 'Walk to the shop at lunchtime…', link: { to: '/grow/quests', label: 'Make it a Winter Quest' } },
  },
];

const DONE_KEY = 'ah.lessons.done';
const doneSet = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(DONE_KEY) ?? '[]');
  } catch {
    return [];
  }
};

export function SkillsList() {
  const done = doneSet();
  return (
    <Page className="sky-lavender">
      <TopBar title="Skills" />
      <div className="row" style={{ alignItems: 'flex-end', ['--gap' as string]: '6px' }}>
        <h1 className="display d-md grow">Bite-size skills for calmer evenings</h1>
        <Mascot state="encouraging" size={80} />
      </div>
      <p className="muted">Three-minute lessons drawn from CBT and self-compassion practice, each with one small thing to try.</p>
      <div className="stack" style={{ marginTop: 6 }}>
        {LESSONS.map((l) => (
          <Link key={l.id} to={`/grow/skills/${l.id}`} className={`card ${l.tint} row`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <span className="icon-tile" style={{ background: '#fff', fontSize: '1.6rem', width: 56, height: 56 }}>{l.emoji}</span>
            <span className="grow">
              <strong className="display d-sm" style={{ display: 'block' }}>{l.title}</strong>
              <span className="small muted">{l.blurb}</span>
              <span className="small" style={{ display: 'block', fontWeight: 800, marginTop: 2 }}>{done.includes(l.id) ? '✅ Completed' : `${l.minutes} min · ${l.cards.length} cards`}</span>
            </span>
            <Icon name="chev" />
          </Link>
        ))}
      </div>
      <p className="small faint" style={{ textAlign: 'center', marginTop: 16 }}>Self-help learning, not therapy or medical advice.</p>
    </Page>
  );
}

export function SkillLesson() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const lesson = LESSONS.find((l) => l.id === id) ?? LESSONS[0];
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const total = lesson.cards.length + 1;
  const onPractice = i === lesson.cards.length;

  const finish = async (save: boolean) => {
    setBusy(true);
    try {
      await api.activity('reflection', { detail: `lesson:${lesson.id}` });
      if (save && answer.trim()) await api.createJournal({ title: `${lesson.title}: practice`, body: `${lesson.practice.prompt}\n\n${answer.trim()}`, kind: 'text', mood: 'calm' });
      localStorage.setItem(DONE_KEY, JSON.stringify([...new Set([...doneSet(), lesson.id])]));
      setFinished(true);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save that');
    } finally {
      setBusy(false);
    }
  };

  if (finished)
    return (
      <Page className="sky-butter center">
        <Confetti pieces={50} />
        <div className="spacer" />
        <Mascot state="celebrating" size={160} />
        <h1 className="display d-lg">Skill learned: {lesson.title}</h1>
        <p className="lede">Try it once this week. Small practice is how skills stick.</p>
        <div className="spacer" />
        <div className="stack" style={{ width: '100%' }}>
          {lesson.practice.link && <button className="btn lavender block" onClick={() => nav(lesson.practice.link!.to)}>{lesson.practice.link.label}</button>}
          <button className="btn butter block" onClick={() => nav('/grow/skills')}>More skills</button>
        </div>
      </Page>
    );

  return (
    <Page className="sky-lavender">
      <TopBar title={`${lesson.emoji} ${lesson.title}`} onBack={() => (i ? setI(i - 1) : nav('/grow/skills'))} />
      <div className="segbar" aria-label={`Card ${i + 1} of ${total}`}>
        {Array.from({ length: total }, (_, k) => (
          <span key={k}><i style={{ transform: `scaleX(${k <= i ? 1 : 0})` }} /></span>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }} className="grow stack" style={{ marginTop: 18, ['--gap' as string]: '14px' }}>
          {!onPractice ? (
            <div className={`card ${lesson.tint} stack`} style={{ minHeight: 320, justifyContent: 'center', ['--gap' as string]: '14px', padding: 26 }}>
              <span className="eyebrow">{i + 1} of {lesson.cards.length}</span>
              <h1 className="display d-md">{lesson.cards[i].heading}</h1>
              <p style={{ margin: 0, fontSize: '1.12rem', lineHeight: 1.6 }}>{lesson.cards[i].body}</p>
            </div>
          ) : (
            <div className="stack" style={{ ['--gap' as string]: '12px' }}>
              <span className="eyebrow">Try it</span>
              <h1 className="display d-md">{lesson.practice.prompt}</h1>
              <textarea className="textarea" style={{ background: '#fff' }} aria-label="Your practice" placeholder={lesson.practice.placeholder} value={answer} maxLength={4000} onChange={(e) => setAnswer(e.target.value)} />
            </div>
          )}
          <div className="row" style={{ justifyContent: 'center' }}>
            <Mascot state={onPractice ? 'encouraging' : 'idle'} size={90} />
          </div>
        </motion.div>
      </AnimatePresence>
      <div className="stack" style={{ marginTop: 14 }}>
        {!onPractice ? (
          <button className="btn lavender block" onClick={() => setI(i + 1)}>{i === lesson.cards.length - 1 ? 'Practice it' : 'Next'}</button>
        ) : (
          <>
            <button className="btn green block" disabled={busy || !answer.trim()} onClick={() => finish(true)}>{busy ? <Spinner /> : 'Save to journal & finish'}</button>
            <button className="btn ghost block sm" disabled={busy} onClick={() => finish(false)}>Finish without saving</button>
          </>
        )}
      </div>
    </Page>
  );
}
