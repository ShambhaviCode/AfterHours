import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Mascot } from '../components/Mascot';
import { MicButton } from '../components/MicButton';
import { Waveform } from '../components/Waveform';
import { Icon, Page, Sheet, Spinner, Switch, TopBar } from '../components/ui';
import { api, ApiError, uploadAudio, type JournalEntry, type Mood } from '../lib/api';
import { Recorder, micErrorMessage, type Recording } from '../lib/audio';
import { isDemo } from '../lib/config';
import { MOODS, localDay, useSession } from '../lib/store';
import { MoodPicker } from './Talk';
import { shareCard } from '../lib/shareCard';
import type { VoiceState } from '../lib/useVoice';

const KIND_LABEL: Record<string, string> = { text: '✍️ Written', voice: '🎙️ Voice', conversation: '💬 With Lumi', gratitude: '💛 Gratitude', capsule: '💌 Letter to Spring' };

export function daysUntil(iso: string) {
  return Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));
}

export function JournalList() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const kind = params.get('kind') ?? 'all';
  const mood = params.get('mood') ?? 'all';
  const day = params.get('day');

  const load = () =>
    api
      .journal()
      .then((r) => setItems(r.items))
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (items ?? []).filter(
      (e) =>
        (kind === 'all' || e.kind === kind) &&
        (mood === 'all' || e.mood === mood) &&
        (!day || localDay(e.createdAt) === day) &&
        (!needle || `${e.title} ${e.summary ?? ''} ${e.body}`.toLowerCase().includes(needle)),
    );
  }, [items, q, kind, mood, day]);

  const groups = useMemo(() => {
    const out: { label: string; items: JournalEntry[] }[] = [];
    for (const e of filtered) {
      const label = new Date(e.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      const g = out.find((x) => x.label === label);
      g ? g.items.push(e) : out.push({ label, items: [e] });
    }
    return out;
  }, [filtered]);

  const setFilter = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    v === 'all' ? next.delete(k) : next.set(k, v);
    setParams(next, { replace: true });
  };

  if (items && items.length === 0)
    return (
      <Page nav className="sky-lavender center">
        <h1 className="display d-sm" style={{ marginTop: 8 }}>
          Journal
        </h1>
        <div className="spacer" />
        <div className="speech tail-down" style={{ maxWidth: 340 }}>
          I’m ready to listen to your first thought.
        </div>
        <div style={{ marginTop: 26, background: 'radial-gradient(circle,#fff 0%,var(--lavender-soft) 65%,transparent 70%)', borderRadius: '50%', padding: 16 }}>
          <Mascot state="listening" size={170} />
        </div>
        <h2 className="display d-lg" style={{ marginTop: 18 }}>
          Your first page awaits
        </h2>
        <p className="lede">Capture a thought by voice or text, and notice how your days change over time.</p>
        <div className="spacer" />
        <button className="btn green block" onClick={() => nav('/journal/new')}>
          <Icon name="plus" /> Add a reflection
        </button>
      </Page>
    );

  return (
    <Page nav className="sky-lavender">
      <div className="row between">
        <h1 className="display d-lg">Journal</h1>
        <button className="btn green sm" onClick={() => nav('/journal/new')}>
          <Icon name="plus" size={20} /> New
        </button>
      </div>
      <div style={{ position: 'relative', marginTop: 14 }}>
        <span style={{ position: 'absolute', left: 14, top: 14, color: 'var(--ink-3)' }}>
          <Icon name="search" size={22} />
        </span>
        <label htmlFor="jsearch" className="sr-only">
          Search reflections
        </label>
        <input id="jsearch" className="input" style={{ paddingLeft: 46, background: '#fff' }} placeholder="Search your reflections" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row" style={{ overflowX: 'auto', marginTop: 12, paddingBottom: 6, ['--gap' as string]: '8px', marginInline: -22, paddingInline: 22 }}>
        {['all', 'text', 'voice', 'conversation', 'gratitude', 'capsule'].map((k) => (
          <button key={k} className="pill-btn" style={{ whiteSpace: 'nowrap' }} aria-pressed={kind === k} onClick={() => setFilter('kind', k)}>
            {k === 'all' ? 'All' : KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="row" style={{ overflowX: 'auto', marginTop: 6, paddingBottom: 6, ['--gap' as string]: '8px', marginInline: -22, paddingInline: 22 }}>
        <button className="pill-btn" aria-pressed={mood === 'all'} onClick={() => setFilter('mood', 'all')}>
          Any mood
        </button>
        {Object.entries(MOODS).map(([k, m]) => (
          <button key={k} className="pill-btn" style={{ whiteSpace: 'nowrap' }} aria-pressed={mood === k} onClick={() => setFilter('mood', k)}>
            {m.emoji} {m.label}
          </button>
        ))}
      </div>
      {day && (
        <div className="chip" style={{ marginTop: 8, alignSelf: 'flex-start' }}>
          📅 {new Date(day + 'T12:00').toLocaleDateString(undefined, { dateStyle: 'medium' })}
          <button aria-label="Clear date filter" onClick={() => setFilter('day', 'all')} style={{ border: 0, background: 'none', padding: 0 }}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
      {error && (
        <div className="note" style={{ marginTop: 12 }}>
          {error}{' '}
          <button className="link-btn" onClick={load}>
            Retry
          </button>
        </div>
      )}
      {!items && !error && (
        <div className="stack" style={{ marginTop: 16 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton" style={{ height: 90 }} />
          ))}
        </div>
      )}
      {items && !filtered.length && <p className="muted center" style={{ marginTop: 30, textAlign: 'center' }}>Nothing matches those filters yet.</p>}
      {groups.map((g) => (
        <section key={g.label} className="stack" style={{ marginTop: 20, ['--gap' as string]: '10px' }}>
          <h2 className="eyebrow">{g.label}</h2>
          {g.items.map((e) => (
            <Link key={e.id} to={`/journal/${e.id}`} className="card row" style={{ padding: 14, alignItems: 'flex-start', textDecoration: 'none', color: 'inherit' }}>
              <span className="stack center" style={{ ['--gap' as string]: '0px', minWidth: 44 }}>
                <span className="display d-sm">{new Date(e.createdAt).getDate()}</span>
                <span className="small muted" style={{ fontWeight: 700 }}>
                  {new Date(e.createdAt).toLocaleDateString(undefined, { weekday: 'short' })}
                </span>
              </span>
              <span className="grow stack" style={{ ['--gap' as string]: '4px', minWidth: 0 }}>
                <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.08rem' }}>{e.title}</strong>
                <span className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {e.locked && e.unlockAt ? `🔒 Sealed · opens ${new Date(e.unlockAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })} (${daysUntil(e.unlockAt)} days)` : e.summary || e.body}
                </span>
                <span className="row" style={{ ['--gap' as string]: '6px', flexWrap: 'wrap' }}>
                  <span className="chip">{KIND_LABEL[e.kind]}</span>
                  {e.mood && (
                    <span className="chip" style={{ background: MOODS[e.mood].color, borderColor: 'transparent' }}>
                      {MOODS[e.mood].emoji} {MOODS[e.mood].label}
                    </span>
                  )}
                </span>
              </span>
            </Link>
          ))}
        </section>
      ))}
    </Page>
  );
}

/* ---------------- New entry: write or speak ---------------- */
export function JournalNew() {
  const nav = useNavigate();
  const loc = useLocation() as { state?: { prompt?: string; kind?: 'gratitude' } };
  const { profile, toast } = useSession();
  const [mode, setMode] = useState<'choose' | 'write' | 'speak'>(loc.state?.prompt ? 'write' : 'choose');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<Mood | undefined>();
  const [summary, setSummary] = useState<string | null>(null);
  const [summarising, setSummarising] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rec] = useState(() => new Recorder());
  const [vstate, setV] = useState<VoiceState>('ready');
  const [recording, setRecording] = useState<Recording | null>(null);
  const [keepAudio, setKeepAudio] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const teen = profile.ageRange ? profile.ageRange === '13-17' : true;
  const canKeepAudio = !teen && !isDemo();

  useEffect(() => () => rec.cancel(), [rec]);
  useEffect(() => {
    if (vstate !== 'listening') return;
    const t = setInterval(() => setElapsed(Math.floor((performance.now() - rec.startedAt) / 1000)), 250);
    return () => clearInterval(t);
  }, [vstate, rec]);

  const toggleMic = async () => {
    setError(null);
    if (vstate === 'listening') {
      const r = await rec.stop();
      if (r.seconds < 0.6) {
        setV('ready');
        return setError('That was a little short. Try again?');
      }
      setRecording(r);
      setV('processing');
      try {
        const { transcript } = await api.transcribe(r.base64, profile.language);
        if (!transcript) setError('I didn’t catch any words. You can try again or type below.');
        setBody((b) => (b ? `${b}\n\n${transcript}` : transcript));
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'Transcription failed.');
      }
      setV('ready');
      return;
    }
    try {
      rec.onAutoStop = () => void toggleMic();
      await rec.start();
      setElapsed(0);
      setV('listening');
    } catch (e) {
      setError(micErrorMessage(e));
    }
  };

  const draftSummary = async () => {
    setSummarising(true);
    setError(null);
    try {
      const s = await api.summarise({ text: body });
      setSummary(s.summary);
      if (!title.trim()) setTitle(s.title);
      if (!mood) setMood(s.mood);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Couldn’t draft a summary.');
    } finally {
      setSummarising(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      let audioKey: string | undefined;
      if (keepAudio && recording && canKeepAudio) {
        try {
          audioKey = await uploadAudio(recording.wav());
        } catch (e) {
          toast(e instanceof Error ? e.message : 'Recording wasn’t saved.');
        }
      }
      const kind = loc.state?.kind ?? (mode === 'speak' ? 'voice' : 'text');
      const fallbackTitle = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
      const { item } = await api.createJournal({ title: title.trim() || fallbackTitle, body: body.trim(), summary: summary?.trim() || undefined, mood, kind, audioKey });
      toast('Saved. Thank you for making space for this 💛');
      nav(`/journal/${item.id}`, { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Saving failed. Your words are still here, so try again.');
      setSaving(false);
    }
  };

  if (mode === 'choose')
    return (
      <Page className="sky-lavender">
        <TopBar title="New reflection" />
        <div className="row" style={{ justifyContent: 'center', marginTop: 10 }}>
          <Mascot state="welcome" size={140} />
        </div>
        <h1 className="display d-lg center" style={{ textAlign: 'center', marginTop: 10 }}>
          How would you like to reflect?
        </h1>
        <div className="stack" style={{ marginTop: 22 }}>
          <button className="card press row tint-mint" onClick={() => setMode('speak')}>
            <span className="icon-tile" style={{ background: '#fff' }}>🎙️</span>
            <span className="grow">
              <strong className="display d-sm" style={{ display: 'block' }}>Speak it</strong>
              <span className="small muted">Talk freely; we’ll turn it into text</span>
            </span>
            <Icon name="chev" />
          </button>
          <button className="card press row tint-butter" onClick={() => setMode('write')}>
            <span className="icon-tile" style={{ background: '#fff' }}>✍️</span>
            <span className="grow">
              <strong className="display d-sm" style={{ display: 'block' }}>Write it</strong>
              <span className="small muted">A blank page, just for you</span>
            </span>
            <Icon name="chev" />
          </button>
        </div>
      </Page>
    );

  return (
    <Page className={mode === 'speak' ? 'sky-mint' : 'sky-butter'}>
      <TopBar title={mode === 'speak' ? 'Voice reflection' : 'Written reflection'} onBack={() => (body ? nav(-1) : setMode('choose'))} />
      {loc.state?.prompt && (
        <div className="card tint-lavender small" style={{ fontWeight: 700 }}>
          ✨ {loc.state.prompt}
        </div>
      )}
      {mode === 'speak' && (
        <div className="card stack center" style={{ marginTop: 12, ['--gap' as string]: '8px' }}>
          <Waveform active={vstate === 'listening'} getLevel={() => rec.level()} color="#FF8A73" height={40} />
          <MicButton state={vstate} onClick={toggleMic} getLevel={() => rec.level()} size={92} />
          <strong aria-live="polite">{vstate === 'listening' ? `Recording… ${elapsed}s · tap to finish` : vstate === 'processing' ? 'Transcribing with Amazon Transcribe…' : body ? 'Tap to add more' : 'Tap to start speaking'}</strong>
          <span className="small faint">Recording only happens while the button is red.</span>
        </div>
      )}
      <div className="stack" style={{ marginTop: 14 }}>
        {error && (
          <div className="note" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="j-title">Title (optional)</label>
          <input id="j-title" className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Give it a name" />
        </div>
        <div className="field">
          <label htmlFor="j-body">{mode === 'speak' ? 'Your words (edit anything)' : 'Your reflection'}</label>
          <textarea id="j-body" className="textarea" style={{ minHeight: 180 }} value={body} maxLength={20000} onChange={(e) => setBody(e.target.value)} placeholder="Start anywhere. There’s no wrong way to do this." />
        </div>
        <MoodPicker value={mood} onChange={setMood} />

        {summary !== null ? (
          <div className="card tint-lavender stack" style={{ ['--gap' as string]: '8px' }}>
            <strong>✨ Lumi’s summary (edit or remove)</strong>
            <textarea className="textarea" style={{ minHeight: 90, background: '#fff' }} value={summary} onChange={(e) => setSummary(e.target.value)} aria-label="Summary" />
            <button className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setSummary(null)}>
              Remove summary
            </button>
          </div>
        ) : (
          <button className="btn lavender sm" disabled={body.trim().length < 20 || summarising} onClick={draftSummary}>
            {summarising ? <Spinner /> : <><Icon name="sparkle" size={20} /> Draft a summary with Lumi</>}
          </button>
        )}

        {mode === 'speak' && recording && (
          <div className="card row between">
            <span>
              <strong style={{ display: 'block' }}>Keep the voice recording</strong>
              <span className="small muted">{canKeepAudio ? 'Stored privately and encrypted. Off by default.' : isDemo() ? 'Available when AWS is connected.' : 'Not available on teen accounts.'}</span>
            </span>
            <Switch checked={keepAudio && canKeepAudio} onChange={(v) => canKeepAudio && setKeepAudio(v)} label="Keep the voice recording" />
          </div>
        )}
        <button className="btn green block" disabled={(!body.trim() && !title.trim()) || saving || vstate !== 'ready'} onClick={save}>
          {saving ? <Spinner /> : 'Save reflection'}
        </button>
      </div>
    </Page>
  );
}

/* ---------------- View / edit ---------------- */
export function JournalEntryScreen() {
  const { id } = useParams();
  const nav = useNavigate();
  const { toast } = useSession();
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState<Partial<JournalEntry>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    api
      .journal()
      .then((r) => {
        const e = r.items.find((x) => x.id === id);
        if (!e) setNotFound(true);
        else {
          setEntry(e);
          setDraft(e);
        }
      })
      .catch(() => setNotFound(true));
  }, [id]);

  if (notFound)
    return (
      <Page className="sky-lavender center">
        <TopBar title="Reflection" />
        <Mascot state="thinking" size={140} />
        <p className="lede">We couldn’t find that reflection.</p>
        <button className="btn ghost" onClick={() => nav('/journal')}>
          Back to journal
        </button>
      </Page>
    );
  if (!entry)
    return (
      <Page className="sky-lavender">
        <TopBar title="Reflection" />
        <div className="skeleton" style={{ height: 300 }} />
      </Page>
    );

  const saveEdit = async () => {
    setBusy(true);
    try {
      const { item } = await api.updateJournal(entry.id, { title: draft.title?.trim() || entry.title, body: draft.body ?? '', summary: draft.summary ?? undefined, mood: draft.mood });
      setEntry(item);
      setEdit(false);
      toast('Changes saved');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Saving failed');
    } finally {
      setBusy(false);
    }
  };

  const m = entry.mood ? MOODS[entry.mood] : undefined;
  return (
    <Page className="sky-lavender">
      <TopBar
        title={new Date(entry.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
        onBack={() => nav('/journal')}
        right={
          entry.locked ? undefined : (
            <button className="icon-btn" onClick={() => setEdit(!edit)} aria-label={edit ? 'Cancel editing' : 'Edit reflection'}>
              <Icon name={edit ? 'close' : 'edit'} />
            </button>
          )
        }
      />
      {entry.locked && entry.unlockAt ? (
        <article className="stack center" style={{ textAlign: 'center', ['--gap' as string]: '14px' }}>
          <div style={{ fontSize: '5rem', lineHeight: 1 }} aria-hidden="true">💌</div>
          <span className="chip" style={{ alignSelf: 'center' }}>Letter to Spring</span>
          <h1 className="display d-lg">{entry.title}</h1>
          <div className="card tint-lavender stack center" style={{ ['--gap' as string]: '4px' }}>
            <span className="display" style={{ fontSize: '3.2rem' }}>{daysUntil(entry.unlockAt)}</span>
            <strong>days until it opens</strong>
            <span className="small muted">Sealed on {new Date(entry.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })} · opens {new Date(entry.unlockAt).toLocaleDateString(undefined, { dateStyle: 'long' })}</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>Not even you can peek. It’s kept sealed on the server until the day arrives.</p>
          <Mascot state="encouraging" size={110} />
          <button className="btn danger block sm" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" size={20} /> Delete letter
          </button>
        </article>
      ) : !edit ? (
        <article className="stack" style={{ ['--gap' as string]: '14px' }}>
          <div className="row" style={{ ['--gap' as string]: '8px', flexWrap: 'wrap' }}>
            <span className="chip">{KIND_LABEL[entry.kind]}</span>
            {m && (
              <span className="chip" style={{ background: m.color, borderColor: 'transparent' }}>
                {m.emoji} {m.label}
              </span>
            )}
            <span className="chip">{new Date(entry.createdAt).toLocaleTimeString(undefined, { timeStyle: 'short' })}</span>
          </div>
          <h1 className="display d-lg">{entry.title}</h1>
          {entry.summary && (
            <div className="card tint-lavender">
              <span className="eyebrow">✨ Summary you approved</span>
              <p style={{ margin: '6px 0 0' }}>{entry.summary}</p>
            </div>
          )}
          {entry.audioKey && (
            <div className="card row between">
              <strong>🎙️ Voice recording</strong>
              {audioUrl ? (
                <audio src={audioUrl} controls style={{ maxWidth: 200 }} />
              ) : (
                <button className="pill-btn" onClick={() => api.journalAudio(entry.id).then((r) => setAudioUrl(r.url)).catch(() => toast('Couldn’t load the recording'))}>
                  <Icon name="play" size={14} /> Play
                </button>
              )}
            </div>
          )}
          {entry.body && (
            <div className="card" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65 }}>
              {entry.body}
            </div>
          )}
          <button
            className="btn lavender block sm"
            onClick={() =>
              shareCard(
                { eyebrow: new Date(entry.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' }), title: entry.title, lines: [entry.summary || entry.body.slice(0, 320)], theme: entry.mood === 'calm' ? 'mint' : entry.mood === 'bright' ? 'butter' : 'lavender' },
                'afterhours-reflection.png',
              ).then((r) => r === 'downloaded' && toast('Card saved to your downloads'))
            }
          >
            <Icon name="sparkle" size={20} /> Share as a card
          </button>
          <p className="small faint" style={{ margin: '-6px 0 0', textAlign: 'center' }}>Only the title and summary go on the card.</p>
          <button className="btn danger block sm" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" size={20} /> Delete reflection
          </button>
        </article>
      ) : (
        <div className="stack">
          <div className="field">
            <label htmlFor="e-title">Title</label>
            <input id="e-title" className="input" value={draft.title ?? ''} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="e-sum">Summary</label>
            <textarea id="e-sum" className="textarea" style={{ minHeight: 90 }} value={draft.summary ?? ''} maxLength={2000} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="e-body">Reflection</label>
            <textarea id="e-body" className="textarea" style={{ minHeight: 220 }} value={draft.body ?? ''} maxLength={20000} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </div>
          <MoodPicker value={draft.mood} onChange={(mood) => setDraft({ ...draft, mood })} />
          <button className="btn green block" onClick={saveEdit} disabled={busy}>
            {busy ? <Spinner /> : 'Save changes'}
          </button>
        </div>
      )}
      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} label="Delete reflection">
        <div className="stack center" style={{ textAlign: 'center' }}>
          <Mascot state="thinking" size={110} />
          <h2 className="display d-md">Delete “{entry.title}”?</h2>
          <p className="muted" style={{ margin: 0 }}>
            This permanently removes the entry{entry.audioKey ? ' and its recording' : ''}. It can’t be undone.
          </p>
          <button
            className="btn coral block"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api.deleteJournal(entry.id);
                toast('Reflection deleted');
                nav('/journal', { replace: true });
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Delete failed');
                setBusy(false);
              }
            }}
          >
            {busy ? <Spinner /> : 'Delete permanently'}
          </button>
          <button className="btn ghost block sm" onClick={() => setConfirmDelete(false)}>
            Keep it
          </button>
        </div>
      </Sheet>
    </Page>
  );
}
