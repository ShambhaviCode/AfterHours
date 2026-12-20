import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mascot } from '../components/Mascot';
import { Icon, Page, Particles } from '../components/ui';
import { api, ApiError, type JournalEntry, type Progress } from '../lib/api';
import { shareCard } from '../lib/shareCard';
import { AffirmationCard } from './Tools';
import { MOODS, greeting, useSession } from '../lib/store';

const CHECKIN_KEY = 'ah.checkin';

export function Home() {
  const nav = useNavigate();
  const { profile, toast } = useSession();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [recent, setRecent] = useState<JournalEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [week, setWeek] = useState<null | 'loading' | { headline: string; insight: string; tinyStep: string; empty?: boolean }>(null);
  const loadWeek = async () => {
    setWeek('loading');
    try {
      setWeek(await api.weeklyInsight());
    } catch (e) {
      setWeek(null);
      toast(e instanceof ApiError ? e.message : 'Couldn’t look back on your week just now.');
    }
  };

  useEffect(() => {
    const today = new Date().toDateString();
    if (localStorage.getItem(CHECKIN_KEY) !== today) {
      api.activity('checkin').then(() => localStorage.setItem(CHECKIN_KEY, today)).catch(() => {});
    }
    api.progress().then(setProgress).catch(() => setFailed(true));
    api.dailyPrompt().then((r) => setPrompt(r.prompt)).catch(() => setPrompt('What is one small thing that went better than expected today?'));
    api.journal().then((r) => setRecent(r.items.slice(0, 3))).catch(() => setRecent([]));
  }, []);

  const tasks = progress?.todayTasks;
  const list = [
    { key: 'checkin', done: true, title: 'Check in', sub: 'You opened AfterHours today', icon: '🌅', tint: 'var(--mint)', to: undefined },
    { key: 'talk', done: !!tasks?.talk, title: 'Talk with Lumi', sub: 'A short voice chat', icon: '🎙️', tint: 'var(--powder)', to: '/talk' },
    { key: 'reflection', done: !!tasks?.reflection, title: 'Save a reflection', sub: 'Voice or text, any length', icon: '📓', tint: 'var(--lavender-soft)', to: '/journal/new' },
    { key: 'breathing', done: !!tasks?.breathing, title: 'Take a breathing break', sub: 'One minute is enough', icon: '🌬️', tint: 'var(--peach-soft)', to: '/grow/breathe' },
  ];
  const doneCount = list.filter((t) => t.done).length;

  return (
    <Page nav className="sky-dusk">
      <Particles count={14} seed={5} />
      <header className="row between above" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="muted" style={{ fontWeight: 700 }}>
            {greeting()},
          </div>
          <h1 className="display d-lg">{profile.name || 'friend'}</h1>
        </div>
        <button className="icon-btn" onClick={() => nav('/settings')} aria-label="Settings">
          <Icon name="gear" />
        </button>
      </header>

      {/* Today card */}
      <section className="card tint-mint above row" style={{ marginTop: 16, alignItems: 'center', ['--gap' as string]: '10px' }} aria-label="Today’s moments">
        <Mascot state={doneCount === 4 ? 'celebrating' : 'idle'} size={92} />
        <div className="grow stack" style={{ ['--gap' as string]: '8px' }}>
          <div className="row between">
            <h2 className="display d-sm">Today’s little moments</h2>
            <span className="chip" style={{ fontSize: '1rem' }}>
              {doneCount}/4
            </span>
          </div>
          <div className="bar" role="progressbar" aria-valuenow={doneCount} aria-valuemax={4} aria-label="Moments completed today">
            <span style={{ width: `${(doneCount / 4) * 100}%` }} />
          </div>
          <span className="small muted">{doneCount === 4 ? 'All four. Lovely care today 💛' : 'Small steps count. No pressure.'}</span>
        </div>
      </section>

      <AffirmationCard />

      {/* Prompt */}
      <section className="card tint-lavender above stack" style={{ marginTop: 18, ['--gap' as string]: '12px' }}>
        <span className="chip" style={{ alignSelf: 'flex-start', background: 'var(--butter)', borderColor: 'var(--butter-deep)', color: 'var(--ink)' }}>
          ✨ Today’s reflection
        </span>
        {prompt ? <p className="display d-sm" style={{ margin: 0 }}>{prompt}</p> : <div className="skeleton" style={{ height: 52 }} />}
        <div className="row" style={{ ['--gap' as string]: '10px' }}>
          <button className="btn lavender sm grow" onClick={() => nav('/talk', { state: { prompt } })}>
            <Icon name="mic" size={20} /> Talk it out
          </button>
          <button className="btn ghost sm grow" onClick={() => nav('/journal/new', { state: { prompt } })}>
            <Icon name="edit" size={20} /> Write
          </button>
        </div>
      </section>

      {/* Weekly insight */}
      <section className="card tint-peach above stack" style={{ marginTop: 18, ['--gap' as string]: '10px' }} aria-live="polite">
        <div className="row between">
          <span className="chip" style={{ background: '#fff' }}>🔍 Your week, gently noticed</span>
          <Mascot state={week === 'loading' ? 'thinking' : week && typeof week === 'object' ? 'encouraging' : 'idle'} size={54} />
        </div>
        {week && typeof week === 'object' ? (
          <>
            <h2 className="display d-sm">{week.headline}</h2>
            <p style={{ margin: 0 }}>{week.insight}</p>
            {week.tinyStep && <p className="small" style={{ margin: 0, fontWeight: 700 }}>🌱 Tiny step: {week.tinyStep}</p>}
            {!week.empty && (
              <button className="btn ghost sm" onClick={() => shareCard({ eyebrow: 'My week, gently noticed', title: week.headline, lines: [week.insight, week.tinyStep ? `Tiny step: ${week.tinyStep}` : ''].filter(Boolean), theme: 'butter' }, 'afterhours-week.png')}>
                Share as a card
              </button>
            )}
          </>
        ) : (
          <>
            <p className="muted" style={{ margin: 0 }}>Lumi looks back over your last 7 days of reflections and moods, and spots one kind pattern.</p>
            <button className="btn butter sm" disabled={week === 'loading'} onClick={loadWeek}>
              {week === 'loading' ? 'Looking back…' : 'Look back on my week'}
            </button>
          </>
        )}
      </section>

      {/* Big talk */}
      <button className="card press above row" onClick={() => nav('/talk')} style={{ marginTop: 18, background: 'linear-gradient(120deg,#c8efb2,#a6dd8f)', borderColor: '#6aa858', boxShadow: '0 6px 0 #6aa858' }}>
        <span className="icon-tile" style={{ background: '#fff', borderRadius: '50%', width: 60, height: 60 }}>
          <Icon name="mic" size={30} />
        </span>
        <span className="grow">
          <span className="display d-sm" style={{ display: 'block', color: 'var(--forest)' }}>
            Ready for a tiny reset?
          </span>
          <span style={{ color: '#2b5a2a', fontWeight: 600 }}>Tap to talk with Lumi</span>
        </span>
        <Icon name="chev" />
      </button>

      {/* Tasks */}
      <h2 className="display d-sm above" style={{ marginTop: 26 }}>
        Daily moments
      </h2>
      <div className="stack above" style={{ marginTop: 12, ['--gap' as string]: '10px' }}>
        {list.map((t) => (
          <button key={t.key} className="card press row" style={{ padding: 14 }} onClick={() => (t.to ? nav(t.to) : toast('You’re here. That counts 🌱'))}>
            <span className="icon-tile" style={{ background: t.tint }}>
              {t.icon}
            </span>
            <span className="grow">
              <strong style={{ display: 'block', fontFamily: 'var(--font-display)', fontSize: '1.1rem', textDecoration: t.done ? 'line-through' : 'none', textDecorationColor: 'var(--coral)' }}>{t.title}</strong>
              <span className="small muted">{t.sub}</span>
            </span>
            <span style={{ width: 32, height: 32, borderRadius: '50%', border: '2px solid var(--line-deep)', background: t.done ? 'var(--butter)' : '#fff', display: 'grid', placeItems: 'center' }} aria-label={t.done ? 'Done' : 'Not yet'}>
              {t.done && <Icon name="check" size={18} stroke={3} />}
            </span>
          </button>
        ))}
      </div>
      {failed && <p className="small muted above">Couldn’t load today’s progress. Pull down or reopen to try again.</p>}

      {/* Quick activities */}
      <h2 className="display d-sm above" style={{ marginTop: 26 }}>
        Quick resets
      </h2>
      <div className="row above" style={{ marginTop: 12, overflowX: 'auto', paddingBottom: 8, ['--gap' as string]: '10px', marginInline: -22, paddingInline: 22 }}>
        {[
          { to: '/grow/breathe', e: '🌬️', l: 'Breathe', c: 'tint-powder' },
          { to: '/grow/reframe', e: '💭', l: 'Reframe', c: 'tint-lavender' },
          { to: '/grow/quests', e: '🧭', l: 'Quests', c: 'tint-mint' },
          { to: '/grow/gratitude', e: '💛', l: 'Gratitude', c: 'tint-butter' },
          { to: '/grow/reflect', e: '🪞', l: 'Reflect', c: 'tint-lavender' },
          { to: '/grow/habits', e: '🌱', l: 'Habits', c: 'tint-mint' },
          { to: '/grow/letter', e: '💌', l: 'Letter to Spring', c: 'tint-peach' },
        ].map((a) => (
          <Link key={a.to} to={a.to} className={`card ${a.c} stack center`} style={{ minWidth: 110, padding: 14, textDecoration: 'none', color: 'inherit', ['--gap' as string]: '4px' }}>
            <span style={{ fontSize: '2rem' }}>{a.e}</span>
            <strong style={{ fontFamily: 'var(--font-display)' }}>{a.l}</strong>
          </Link>
        ))}
      </div>

      {/* Progress overview */}
      {progress && (
        <section className="grid-2 above" style={{ marginTop: 16 }}>
          <div className="card tint-peach">
            <div className="display d-lg">{progress.daysActiveThisMonth}</div>
            <div className="small muted" style={{ fontWeight: 700 }}>
              days you showed up this month
            </div>
          </div>
          <div className="card tint-powder">
            <div className="display d-lg">{progress.totalMoments}</div>
            <div className="small muted" style={{ fontWeight: 700 }}>
              moments for yourself so far
            </div>
          </div>
        </section>
      )}

      {/* Recent */}
      <div className="row between above" style={{ marginTop: 26 }}>
        <h2 className="display d-sm">Recent reflections</h2>
        <Link to="/journal" className="small" style={{ fontWeight: 800 }}>
          See all
        </Link>
      </div>
      <div className="stack above" style={{ marginTop: 12, ['--gap' as string]: '10px' }}>
        {recent === null && <div className="skeleton" style={{ height: 76 }} />}
        {recent?.length === 0 && (
          <div className="card stack center" style={{ ['--gap' as string]: '6px' }}>
            <span style={{ fontSize: '1.8rem' }}>📓</span>
            <strong>Your journal is waiting</strong>
            <span className="small muted">Your first reflection will appear here.</span>
          </div>
        )}
        {recent?.map((e) => (
          <Link key={e.id} to={`/journal/${e.id}`} className="card row" style={{ padding: 14, textDecoration: 'none', color: 'inherit' }}>
            <span className="icon-tile" style={{ background: MOODS[e.mood ?? 'calm']?.color }}>
              {MOODS[e.mood ?? 'calm']?.emoji}
            </span>
            <span className="grow" style={{ minWidth: 0 }}>
              <strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title}</strong>
              <span className="small muted">{new Date(e.createdAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
            </span>
            <Icon name="chev" />
          </Link>
        ))}
      </div>
    </Page>
  );
}
