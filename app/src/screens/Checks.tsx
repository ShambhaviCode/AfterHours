import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Mascot } from '../components/Mascot';
import { Confetti, Icon, Option, Page, Spinner, SupportCard, TopBar } from '../components/ui';
import { api, type SupportResource } from '../lib/api';
import { useSession } from '../lib/store';

/**
 * Self-checks built on validated, freely available questionnaires.
 * Scores are computed on the device and are NOT stored on the server unless the person saves one to their journal.
 * Every result says clearly that it is a screening tool, not a diagnosis.
 */
type Choice = { label: string; value: number };
interface Item {
  text: string;
  /** For forced-choice items: two statements, the first scores `a`, the second scores `b`. */
  pair?: [string, string];
  a?: number;
  b?: number;
  key?: string;
  reverse?: boolean;
  threshold?: number;
}
interface Result {
  title: string;
  summary: string;
  detail?: string;
  level: 'low' | 'mid' | 'high';
  bars?: { label: string; value: number; max: number }[];
  urgent?: boolean;
}
interface Check {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  tool: string;
  source: string;
  minutes: number;
  adultsOnly?: boolean;
  intro: string;
  warning?: string;
  stem?: string;
  choices?: Choice[];
  items: Item[];
  score: (answers: number[]) => Result;
  tint: string;
}

const FREQ4: Choice[] = [
  { label: 'Not at all', value: 0 },
  { label: 'Several days', value: 1 },
  { label: 'More than half the days', value: 2 },
  { label: 'Nearly every day', value: 3 },
];
const FREQ5: Choice[] = ['Never', 'Rarely', 'Sometimes', 'Often', 'Very often'].map((label, value) => ({ label, value }));
const ACCURATE5: Choice[] = ['Very inaccurate', 'Moderately inaccurate', 'Neither', 'Moderately accurate', 'Very accurate'].map((label, i) => ({ label, value: i + 1 }));
const YESNO: Choice[] = [
  { label: 'No', value: 0 },
  { label: 'Yes', value: 1 },
];
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export const CHECKS: Check[] = [
  {
    id: 'mood',
    emoji: '🌧️',
    title: 'Mood check',
    subtitle: 'Low mood over the last two weeks',
    tool: 'PHQ-9',
    source: 'Patient Health Questionnaire-9 (Kroenke, Spitzer & Williams). Free to use, no permission required.',
    minutes: 2,
    tint: 'tint-powder',
    intro: 'Nine questions about how you’ve felt over the last 2 weeks. Doctors use this questionnaire as a first step. It can’t diagnose anything on its own.',
    stem: 'Over the last 2 weeks, how often have you been bothered by…',
    choices: FREQ4,
    items: [
      'Little interest or pleasure in doing things',
      'Feeling down, depressed, or hopeless',
      'Trouble falling or staying asleep, or sleeping too much',
      'Feeling tired or having little energy',
      'Poor appetite or overeating',
      'Feeling bad about yourself, or that you are a failure or have let yourself or your family down',
      'Trouble concentrating on things, such as reading or watching television',
      'Moving or speaking so slowly that other people could have noticed, or being so fidgety or restless that you’ve been moving around a lot more than usual',
      'Thoughts that you would be better off dead, or of hurting yourself in some way',
    ].map((text) => ({ text })),
    score: (a) => {
      const s = sum(a);
      const band = s <= 4 ? 'minimal' : s <= 9 ? 'mild' : s <= 14 ? 'moderate' : s <= 19 ? 'moderately severe' : 'severe';
      return {
        title: `Score ${s} of 27 · ${band}`,
        level: s <= 4 ? 'low' : s <= 9 ? 'mid' : 'high',
        urgent: a[8] > 0,
        summary:
          s <= 9
            ? 'Your answers suggest low mood isn’t weighing on you heavily right now. Keep the small things that help.'
            : 'Your answers suggest low mood has been weighing on you. That’s worth taking seriously. Please consider talking to a doctor or counsellor; low mood is common and very treatable.',
        detail: 'Bands: 0–4 minimal, 5–9 mild, 10–14 moderate, 15–19 moderately severe, 20–27 severe.',
        bars: [{ label: 'Total', value: s, max: 27 }],
      };
    },
  },
  {
    id: 'anxiety',
    emoji: '🌀',
    title: 'Worry & anxiety check',
    subtitle: 'Nervousness and worry over two weeks',
    tool: 'GAD-7',
    source: 'Generalized Anxiety Disorder-7 (Spitzer, Kroenke, Williams & Löwe). Free to use, no permission required.',
    minutes: 2,
    tint: 'tint-lavender',
    intro: 'Seven questions about worry and nerves over the last 2 weeks.',
    stem: 'Over the last 2 weeks, how often have you been bothered by…',
    choices: FREQ4,
    items: [
      'Feeling nervous, anxious, or on edge',
      'Not being able to stop or control worrying',
      'Worrying too much about different things',
      'Trouble relaxing',
      'Being so restless that it is hard to sit still',
      'Becoming easily annoyed or irritable',
      'Feeling afraid, as if something awful might happen',
    ].map((text) => ({ text })),
    score: (a) => {
      const s = sum(a);
      const band = s <= 4 ? 'minimal' : s <= 9 ? 'mild' : s <= 14 ? 'moderate' : 'severe';
      return {
        title: `Score ${s} of 21 · ${band}`,
        level: s <= 4 ? 'low' : s <= 9 ? 'mid' : 'high',
        summary:
          s <= 9
            ? 'Your answers suggest worry is present but manageable right now. Breathing breaks and Reframe a thought can help on busy days.'
            : 'Your answers suggest worry has been taking up a lot of room. Talking to a doctor or counsellor could really help, and you don’t have to wait until it gets worse.',
        detail: 'Bands: 0–4 minimal, 5–9 mild, 10–14 moderate, 15–21 severe.',
        bars: [{ label: 'Total', value: s, max: 21 }],
      };
    },
  },
  {
    id: 'attention',
    emoji: '🎯',
    title: 'Attention & focus check',
    subtitle: 'Adult ADHD screener',
    tool: 'ASRS v1.1 (Part A)',
    source: 'Adult ADHD Self-Report Scale v1.1 Screener © World Health Organization. Used for non-commercial self-screening.',
    minutes: 2,
    adultsOnly: true,
    tint: 'tint-butter',
    intro: 'Six questions about the last 6 months. This is the short screener used in many clinics. Only a qualified professional can assess ADHD.',
    stem: 'Over the past 6 months…',
    choices: FREQ5,
    items: [
      { text: 'How often do you have trouble wrapping up the final details of a project, once the challenging parts have been done?', threshold: 2 },
      { text: 'How often do you have difficulty getting things in order when you have to do a task that requires organization?', threshold: 2 },
      { text: 'How often do you have problems remembering appointments or obligations?', threshold: 2 },
      { text: 'When you have a task that requires a lot of thought, how often do you avoid or delay getting started?', threshold: 3 },
      { text: 'How often do you fidget or squirm with your hands or feet when you have to sit down for a long time?', threshold: 3 },
      { text: 'How often do you feel overly active and compelled to do things, like you were driven by a motor?', threshold: 3 },
    ],
    score: (a) => {
      const marked = a.filter((v, i) => v >= (CHECKS[2].items[i].threshold ?? 3)).length;
      return {
        title: `${marked} of 6 screener items marked`,
        level: marked >= 4 ? 'high' : marked >= 2 ? 'mid' : 'low',
        summary:
          marked >= 4
            ? 'Your answers match the pattern the screener flags for a fuller check. That isn’t a diagnosis. If focus is affecting your life, a doctor or psychologist can do a proper assessment.'
            : 'Your answers don’t match the pattern this screener flags. Focus still varies for everyone; the Getting unstuck skill may help on hard days.',
        detail: 'Four or more marked items suggests a fuller evaluation may be worthwhile.',
        bars: [{ label: 'Marked items', value: marked, max: 6 }],
      };
    },
  },
  {
    id: 'childhood',
    emoji: '🧸',
    title: 'Childhood experiences',
    subtitle: 'Adverse Childhood Experiences (ACE)',
    tool: 'ACE questionnaire',
    source: 'Adapted from the CDC–Kaiser Permanente Adverse Childhood Experiences study questionnaire.',
    minutes: 3,
    adultsOnly: true,
    tint: 'tint-peach',
    warning: 'These questions ask about difficult things that may have happened before you turned 18, including abuse and neglect. Only continue if now feels like a safe time. You can stop at any point.',
    intro: 'Ten yes-or-no questions about your first 18 years. The score counts types of experiences. It can’t measure how they affected you, and it doesn’t define your future.',
    stem: 'Before your 18th birthday…',
    choices: YESNO,
    items: [
      'Did a parent or other adult in the household often swear at you, insult you, put you down or humiliate you, or act in a way that made you afraid you might be physically hurt?',
      'Did a parent or other adult in the household often push, grab, slap or throw something at you, or ever hit you so hard that you had marks or were injured?',
      'Did an adult or person at least 5 years older than you ever touch you in a sexual way, or make you touch them, or try to have any kind of sexual contact with you?',
      'Did you often feel that no one in your family loved you or thought you were important or special, or that your family didn’t look out for each other or feel close?',
      'Did you often feel that you didn’t have enough to eat, had to wear dirty clothes, had no one to protect you, or that your parents were too drunk or high to take care of you?',
      'Were your parents ever separated or divorced?',
      'Was a parent or caregiver often pushed, grabbed, slapped, or had something thrown at them, or ever hit, kicked or threatened?',
      'Did you live with anyone who had a problem with drinking or used street drugs?',
      'Was a household member depressed or mentally ill, or did a household member attempt suicide?',
      'Did a household member go to prison?',
    ].map((text) => ({ text })),
    score: (a) => {
      const s = sum(a);
      return {
        title: `ACE score: ${s} of 10`,
        level: s === 0 ? 'low' : s <= 3 ? 'mid' : 'high',
        urgent: s >= 4,
        summary:
          s === 0
            ? 'You didn’t report any of these experiences.'
            : `Thank you for answering something so personal. Experiences like these are more common than people think, and they’re never the child’s fault. ${s >= 4 ? 'A higher score means it may really help to talk with a counsellor or therapist about how your past affects you now.' : 'If any of this still weighs on you, talking to someone you trust or a counsellor can help.'} People heal, and support, relationships and self-care make a real difference.`,
        bars: [{ label: 'Experiences', value: s, max: 10 }],
      };
    },
  },
  {
    id: 'narcissism',
    emoji: '🪞',
    title: 'Narcissistic traits',
    subtitle: 'Self-focus and confidence style',
    tool: 'NPI-16',
    source: 'Narcissistic Personality Inventory-16 (Ames, Rose & Anderson, 2006). Research measure of everyday traits.',
    minutes: 3,
    adultsOnly: true,
    tint: 'tint-mint',
    intro: 'Sixteen pairs of statements: pick the one closest to you. This measures everyday traits like confidence and wanting attention. It is not a test for any personality disorder.',
    stem: 'Which is more like you?',
    items: [
      { text: '', pair: ['I really like to be the center of attention', 'It makes me uncomfortable to be the center of attention'], a: 1, b: 0 },
      { text: '', pair: ['I am no better or no worse than most people', 'I think I am a special person'], a: 0, b: 1 },
      { text: '', pair: ['Everybody likes to hear my stories', 'Sometimes I tell good stories'], a: 1, b: 0 },
      { text: '', pair: ['I usually get the respect that I deserve', 'I insist upon getting the respect that is due me'], a: 0, b: 1 },
      { text: '', pair: ['I don’t mind following orders', 'I like having authority over people'], a: 0, b: 1 },
      { text: '', pair: ['I am going to be a great person', 'I hope I am going to be successful'], a: 1, b: 0 },
      { text: '', pair: ['People sometimes believe what I tell them', 'I can make anybody believe anything I want them to'], a: 0, b: 1 },
      { text: '', pair: ['I expect a great deal from other people', 'I like to do things for other people'], a: 1, b: 0 },
      { text: '', pair: ['I like to be the center of attention', 'I prefer to blend in with the crowd'], a: 1, b: 0 },
      { text: '', pair: ['I am much like everybody else', 'I am an extraordinary person'], a: 0, b: 1 },
      { text: '', pair: ['I always know what I am doing', 'Sometimes I am not sure of what I am doing'], a: 1, b: 0 },
      { text: '', pair: ['I don’t like it when I find myself manipulating people', 'I find it easy to manipulate people'], a: 0, b: 1 },
      { text: '', pair: ['Being an authority doesn’t mean that much to me', 'People always seem to recognize my authority'], a: 0, b: 1 },
      { text: '', pair: ['I know that I am good because everybody keeps telling me so', 'When people compliment me I sometimes get embarrassed'], a: 1, b: 0 },
      { text: '', pair: ['I try not to be a show off', 'I am apt to show off if I get the chance'], a: 0, b: 1 },
      { text: '', pair: ['I am more capable than other people', 'There is a lot that I can learn from other people'], a: 1, b: 0 },
    ],
    score: (a) => {
      const s = sum(a);
      return {
        title: `${s} of 16 · ${s <= 4 ? 'below average' : s <= 8 ? 'around average' : 'above average'}`,
        level: s <= 4 ? 'low' : s <= 8 ? 'mid' : 'high',
        summary:
          s <= 8
            ? 'Your answers are in the typical range. Most people score around 5–7: a healthy mix of confidence and openness to others.'
            : 'You lean towards confidence, ambition and enjoying the spotlight. Those can be strengths; balance them with listening and appreciating others. This is not a diagnosis of anything.',
        bars: [{ label: 'Self-focus', value: s, max: 16 }],
      };
    },
  },
  {
    id: 'personality',
    emoji: '🌈',
    title: 'Personality type',
    subtitle: 'The Big Five, a science-based alternative to type tests',
    tool: 'Mini-IPIP (Big Five)',
    source: 'Mini-IPIP (Donnellan et al., 2006), from the public-domain International Personality Item Pool.',
    minutes: 3,
    tint: 'tint-butter',
    intro: 'Twenty quick statements. Say how accurately each describes you as you generally are now.',
    stem: 'How accurately does this describe you?',
    choices: ACCURATE5,
    items: [
      { text: 'Am the life of the party.', key: 'E' },
      { text: 'Sympathize with others’ feelings.', key: 'A' },
      { text: 'Get chores done right away.', key: 'C' },
      { text: 'Have frequent mood swings.', key: 'N' },
      { text: 'Have a vivid imagination.', key: 'O' },
      { text: 'Don’t talk a lot.', key: 'E', reverse: true },
      { text: 'Am not interested in other people’s problems.', key: 'A', reverse: true },
      { text: 'Often forget to put things back in their proper place.', key: 'C', reverse: true },
      { text: 'Am relaxed most of the time.', key: 'N', reverse: true },
      { text: 'Am not interested in abstract ideas.', key: 'O', reverse: true },
      { text: 'Talk to a lot of different people at parties.', key: 'E' },
      { text: 'Feel others’ emotions.', key: 'A' },
      { text: 'Like order.', key: 'C' },
      { text: 'Get upset easily.', key: 'N' },
      { text: 'Have difficulty understanding abstract ideas.', key: 'O', reverse: true },
      { text: 'Keep in the background.', key: 'E', reverse: true },
      { text: 'Am not really interested in others.', key: 'A', reverse: true },
      { text: 'Make a mess of things.', key: 'C', reverse: true },
      { text: 'Seldom feel blue.', key: 'N', reverse: true },
      { text: 'Do not have a good imagination.', key: 'O', reverse: true },
    ],
    score: (a) => {
      const t: Record<string, number> = { E: 0, A: 0, C: 0, N: 0, O: 0 };
      CHECKS[5].items.forEach((it, i) => (t[it.key!] += it.reverse ? 6 - a[i] : a[i]));
      const names: Record<string, [string, string]> = {
        O: ['Curious explorer', 'Openness'],
        C: ['Steady planner', 'Conscientiousness'],
        E: ['Social spark', 'Extraversion'],
        A: ['Warm heart', 'Agreeableness'],
        N: ['Deep feeler', 'Emotional sensitivity'],
      };
      const top = (['O', 'C', 'E', 'A'] as const).slice().sort((x, y) => t[y] - t[x])[0];
      return {
        title: `You’re a ${names[top][0]}`,
        level: 'low',
        summary: `Your strongest trait is ${names[top][1].toLowerCase()}. There’s no good or bad personality: each trait comes with its own strengths. Notice how yours show up in your winter routines.`,
        bars: (['O', 'C', 'E', 'A', 'N'] as const).map((k) => ({ label: names[k][1], value: t[k], max: 20 })),
      };
    },
  },
];

const BADGES_KEY = 'ah.checks.badges';
const badges = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(BADGES_KEY) ?? '[]');
  } catch {
    return [];
  }
};

function teenOrUnknown(ageRange?: string) {
  return !ageRange || ageRange === '13-17';
}

export function ChecksList() {
  const { profile } = useSession();
  const earned = badges();
  const teen = teenOrUnknown(profile.ageRange);
  const list = CHECKS.filter((c) => !(c.adultsOnly && teen));
  return (
    <Page className="sky-powder">
      <TopBar title="Self-checks" />
      <div className="row" style={{ alignItems: 'flex-end', ['--gap' as string]: '6px' }}>
        <h1 className="display d-md grow">Get to know yourself a little better</h1>
        <Mascot state="thinking" size={80} />
      </div>
      <p className="muted">Short, validated questionnaires. Your answers and results stay on this device unless you choose to save them.</p>
      <div className="card tint-butter row" style={{ padding: 12 }}>
        <span style={{ fontSize: '1.5rem' }}>🏅</span>
        <span className="grow" style={{ fontWeight: 700 }}>{earned.length} of {list.length} badges earned</span>
        <span>{list.map((c) => (earned.includes(c.id) ? c.emoji : '⚪')).join(' ')}</span>
      </div>
      <div className="stack" style={{ marginTop: 12 }}>
        {list.map((c) => (
          <Link key={c.id} to={`/grow/checks/${c.id}`} className={`card ${c.tint} row`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <span className="icon-tile" style={{ background: '#fff', fontSize: '1.5rem', width: 54, height: 54 }}>{c.emoji}</span>
            <span className="grow">
              <strong className="display d-sm" style={{ display: 'block' }}>{c.title}</strong>
              <span className="small muted">{c.subtitle}</span>
              <span className="small" style={{ display: 'block', fontWeight: 800, marginTop: 2 }}>
                {earned.includes(c.id) ? '🏅 Completed · ' : ''}{c.tool} · {c.minutes} min
              </span>
            </span>
            <Icon name="chev" />
          </Link>
        ))}
      </div>
      {teen && <p className="small muted" style={{ marginTop: 12 }}>Some checks are only for adults (18+). They appear once your age range is set to 18 or over in Settings.</p>}
      <p className="small faint" style={{ textAlign: 'center', marginTop: 16 }}>Self-checks are screening tools, not diagnoses. For any concern about your health, talk to a qualified professional.</p>
    </Page>
  );
}

export function CheckRun() {
  const { id } = useParams();
  const nav = useNavigate();
  const { profile, toast } = useSession();
  const check = CHECKS.find((c) => c.id === id) ?? CHECKS[0];
  const blocked = check.adultsOnly && teenOrUnknown(profile.ageRange);
  const [started, setStarted] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const i = answers.length;
  const item = check.items[i];

  const answer = (v: number) => {
    const next = [...answers, v];
    if (next.length === check.items.length) {
      const r = check.score(next);
      setResult(r);
      localStorage.setItem(BADGES_KEY, JSON.stringify([...new Set([...badges(), check.id])]));
    }
    setAnswers(next);
  };

  const save = async () => {
    if (!result) return;
    setSaving(true);
    try {
      await api.createJournal({ title: `${check.title} · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`, body: `${check.tool}\n${result.title}\n\n${result.summary}\n\n(Self-check, not a diagnosis.)`, summary: result.title, kind: 'text' });
      setSaved(true);
      toast('Saved privately to your journal');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Saving failed');
    } finally {
      setSaving(false);
    }
  };

  if (blocked)
    return (
      <Page className="sky-powder center">
        <TopBar title={check.title} />
        <Mascot state="encouraging" size={130} />
        <h1 className="display d-md">This check is for adults</h1>
        <p className="lede">It’s designed for people 18 and over. If something’s on your mind, talking to a parent, carer, school counsellor or doctor is a great step.</p>
        <button className="btn ghost" onClick={() => nav('/grow/checks')}>Back to self-checks</button>
      </Page>
    );

  if (!started)
    return (
      <Page className="sky-powder">
        <TopBar title={check.title} />
        <div className="row" style={{ justifyContent: 'center' }}><span style={{ fontSize: '4rem' }} aria-hidden="true">{check.emoji}</span></div>
        <h1 className="display d-lg center" style={{ textAlign: 'center' }}>{check.title}</h1>
        <p className="lede" style={{ textAlign: 'center' }}>{check.intro}</p>
        {check.warning && <div className="note" style={{ marginTop: 12 }}>⚠️ {check.warning}</div>}
        <div className="card small" style={{ marginTop: 12 }}>
          <strong>{check.tool}</strong> · {check.items.length} questions · about {check.minutes} min
          <div className="muted" style={{ marginTop: 4 }}>{check.source}</div>
        </div>
        <div className="spacer" style={{ minHeight: 16 }} />
        <button className="btn green block" onClick={() => setStarted(true)}>Start</button>
        <p className="small faint" style={{ textAlign: 'center' }}>Not a diagnosis. Results stay on this device unless you save them.</p>
      </Page>
    );

  if (result) {
    const color = result.level === 'high' ? 'var(--coral)' : result.level === 'mid' ? 'var(--butter-deep)' : 'var(--mint-deep)';
    const urgentResources: SupportResource[] = [
      { label: 'In immediate danger?', detail: 'Call your local emergency number now (112 in India and the EU, 911 in the US).' },
      { label: 'India: Tele-MANAS', detail: 'Free, 24/7: call 14416', href: 'tel:14416' },
      { label: 'US: 988 Lifeline', detail: 'Call or text 988', href: 'tel:988' },
      { label: 'UK & Ireland: Samaritans', detail: 'Call 116 123', href: 'tel:116123' },
      { label: 'Elsewhere', detail: 'findahelpline.com', href: 'https://findahelpline.com' },
    ];
    return (
      <Page className="sky-powder">
        {!result.urgent && <Confetti pieces={30} />}
        <TopBar title={check.title} onBack={() => nav('/grow/checks')} />
        <div className="stack" style={{ ['--gap' as string]: '12px' }}>
          <div className="row" style={{ justifyContent: 'center' }}><Mascot state={result.urgent ? 'encouraging' : 'celebrating'} size={110} /></div>
          {!result.urgent && <span className="chip" style={{ alignSelf: 'center' }}>🏅 Badge earned: {check.title}</span>}
          {result.urgent && <SupportCard resources={urgentResources} />}
          <div className="card stack" style={{ ['--gap' as string]: '10px' }}>
            <span className="eyebrow">{check.tool}</span>
            <h1 className="display d-md">{result.title}</h1>
            {result.bars?.map((b) => (
              <div key={b.label} className="stack" style={{ ['--gap' as string]: '4px' }}>
                {result.bars!.length > 1 && <span className="small" style={{ fontWeight: 700 }}>{b.label}</span>}
                <div className="bar" style={{ height: 16 }}><span style={{ width: `${(b.value / b.max) * 100}%`, background: result.bars!.length > 1 ? 'var(--lavender)' : color }} /></div>
              </div>
            ))}
            <p style={{ margin: 0 }}>{result.summary}</p>
            {result.detail && <p className="small muted" style={{ margin: 0 }}>{result.detail}</p>}
          </div>
          <div className="note info small">This is a self-check, not a diagnosis. Only a qualified professional can diagnose a health condition.</div>
          <button className="btn lavender block" onClick={() => nav('/talk')}><Icon name="mic" size={20} /> Talk it through with Lumi</button>
          <button className="btn ghost block sm" onClick={save} disabled={saving || saved}>{saving ? <Spinner /> : saved ? '✓ Saved to journal' : 'Save result to my private journal'}</button>
          <button className="link-btn" onClick={() => { setAnswers([]); setResult(null); setSaved(false); }}>Retake</button>
        </div>
      </Page>
    );
  }

  return (
    <Page className="sky-powder">
      <TopBar title={check.title} onBack={() => (i ? setAnswers(answers.slice(0, -1)) : setStarted(false))} />
      <div className="segbar" aria-label={`Question ${i + 1} of ${check.items.length}`}>
        <span><i style={{ transform: `scaleX(${i / check.items.length})` }} /></span>
      </div>
      <p className="eyebrow" style={{ marginTop: 14 }}>Question {i + 1} of {check.items.length}</p>
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.2 }} className="stack" style={{ ['--gap' as string]: '10px' }}>
          {check.stem && <span className="muted" style={{ fontWeight: 700 }}>{check.stem}</span>}
          {item.pair ? (
            <>
              <Option label={item.pair[0]} selected={false} onClick={() => answer(item.a ?? 0)} />
              <Option label={item.pair[1]} selected={false} onClick={() => answer(item.b ?? 0)} />
            </>
          ) : (
            <>
              <h1 className="display d-sm" style={{ margin: '4px 0 6px' }}>{item.text}</h1>
              {check.choices!.map((c) => (
                <Option key={c.label} label={c.label} selected={false} onClick={() => answer(c.value)} />
              ))}
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="spacer" />
      <p className="small faint" style={{ textAlign: 'center' }}>You can stop at any time. Nothing is saved until you choose to.</p>
    </Page>
  );
}
