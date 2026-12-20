import { SoundMenu } from '../components/Extras';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mascot } from '../components/Mascot';
import { Icon, Page } from '../components/ui';
import { api, type JournalEntry } from '../lib/api';
import { MOODS, localDay, useSession } from '../lib/store';

export function Me() {
  const nav = useNavigate();
  const { profile, user } = useSession();
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [range, setRange] = useState<7 | 30 | 0>(7);

  useEffect(() => {
    api.journal().then((r) => setEntries(r.items)).catch(() => setEntries([]));
  }, []);

  const byDay = useMemo(() => {
    const m = new Map<string, JournalEntry[]>();
    for (const e of entries ?? []) {
      const k = localDay(e.createdAt);
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return m;
  }, [entries]);

  const today = localDay(new Date().toISOString());
  const cells = useMemo(() => {
    const first = new Date(month);
    const offset = (first.getDay() + 6) % 7; // Monday first
    const start = new Date(first);
    start.setDate(1 - offset);
    const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const count = Math.ceil((offset + daysInMonth) / 7) * 7;
    return Array.from({ length: count }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [month]);
  const isCurrentMonth = month.getFullYear() === new Date().getFullYear() && month.getMonth() === new Date().getMonth();

  const dist = useMemo(() => {
    const cutoff = range ? Date.now() - range * 86_400_000 : 0;
    const counts: Record<string, number> = {};
    for (const e of entries ?? []) if (e.mood && Date.parse(e.createdAt) >= cutoff) counts[e.mood] = (counts[e.mood] ?? 0) + 1;
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return { counts, total };
  }, [entries, range]);

  return (
    <Page nav className="sky-dusk">
      <div className="row between">
        <h1 className="display d-lg">Me</h1>
        <div className="row header-actions">
          <SoundMenu />
          <button className="icon-btn" onClick={() => nav('/settings')} aria-label="Settings">
            <Icon name="gear" />
          </button>
        </div>
      </div>

      <div className="card tint-butter row" style={{ marginTop: 14 }}>
        <Mascot state="idle" size={70} />
        <div className="grow">
          <strong className="display d-sm wrap-any" style={{ display: 'block' }}>
            {profile.name || 'Friend'}
          </strong>
          <span className="small muted wrap-any" style={{ display: 'block' }}>{user?.email}</span>
          {!!profile.intentions?.length && <div className="small" style={{ marginTop: 4, fontWeight: 700 }}>🌱 {profile.intentions[0]}</div>}
        </div>
      </div>

      {/* Calendar */}
      <section className="card" style={{ marginTop: 18 }} aria-label="Reflections calendar">
        <div className="row between">
          <div>
            <h2 className="display d-sm">Reflections calendar</h2>
            <span className="muted">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span>
          </div>
          <div className="row" style={{ ['--gap' as string]: '8px' }}>
            <button className="icon-btn" style={{ width: 44, height: 44 }} aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              <Icon name="chevL" size={20} />
            </button>
            <button className="icon-btn" style={{ width: 44, height: 44 }} aria-label="Next month" disabled={isCurrentMonth} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              <Icon name="chev" size={20} />
            </button>
          </div>
        </div>
        <div className="cal" style={{ marginTop: 14 }}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <span key={d} className="dow">
              {d}
            </span>
          ))}
          {cells.map((d) => {
            const k = localDay(d.toISOString());
            const es = byDay.get(k);
            const mood = es?.find((e) => e.mood)?.mood;
            const future = k > today;
            const out = d.getMonth() !== month.getMonth();
            return (
              <button
                key={k}
                className={`day ${out ? 'out' : ''} ${k === today ? 'today' : ''}`}
                disabled={future}
                aria-label={`${d.toDateString()}${es ? `, ${es.length} reflection${es.length > 1 ? 's' : ''}` : ''}`}
                onClick={() => (es ? nav(`/journal?day=${k}`) : nav('/journal/new'))}
              >
                <span className="dot" style={{ background: es ? (mood ? MOODS[mood].color : 'var(--mint)') : undefined, color: 'var(--ink-3)' }}>
                  {es ? (mood ? MOODS[mood].emoji : '📝') : future ? '' : '+'}
                </span>
                <span className="num">{d.getDate()}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mood distribution */}
      <section className="card" style={{ marginTop: 18 }} aria-label="Mood distribution">
        <h2 className="display d-sm">Mood distribution</h2>
        <div className="row" style={{ marginTop: 12, ['--gap' as string]: '8px', flexWrap: 'wrap' }}>
          {([7, 30, 0] as const).map((r) => (
            <button key={r} className="pill-btn" aria-pressed={range === r} onClick={() => setRange(r)}>
              {r ? `Last ${r} days` : 'All time'}
            </button>
          ))}
        </div>
        {dist.total === 0 ? (
          <p className="muted" style={{ marginTop: 16 }}>No moods recorded for this period yet. Add a mood when you save a reflection.</p>
        ) : (
          <div className="stack" style={{ marginTop: 16, ['--gap' as string]: '10px' }}>
            {Object.entries(MOODS).map(([k, m]) => {
              const n = dist.counts[k] ?? 0;
              return (
                <div key={k} className="row" style={{ ['--gap' as string]: '10px' }}>
                  <span style={{ width: 92, fontWeight: 700 }}>
                    {m.emoji} {m.label}
                  </span>
                  <div className="bar grow" style={{ height: 18 }}>
                    <span style={{ width: `${(n / dist.total) * 100}%`, background: m.color }} />
                  </div>
                  <span style={{ width: 24, textAlign: 'right', fontWeight: 800 }}>{n}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </Page>
  );
}
