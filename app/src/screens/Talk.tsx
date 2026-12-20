import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Mascot } from '../components/Mascot';
import { MicButton } from '../components/MicButton';
import { Waveform } from '../components/Waveform';
import { Icon, Page, Sheet, Spinner, SupportCard } from '../components/ui';
import { api, ApiError, type Conversation, type Mood } from '../lib/api';
import { MOODS, useSession } from '../lib/store';
import { STATE_LABEL, mascotFor, useVoice } from '../lib/useVoice';

export function Talk() {
  const nav = useNavigate();
  const { id } = useParams();
  const loc = useLocation() as { state?: { prompt?: string } };
  const { profile, toast } = useSession();
  const v = useVoice({ conversationId: id, language: profile.language, autoplay: profile.voice?.autoplay !== false, onConversation: (cid) => nav(`/talk/${cid}`, { replace: true }) });
  const [text, setText] = useState('');
  const [history, setHistory] = useState<Conversation[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [save, setSave] = useState<null | { loading: boolean; title: string; summary: string; mood: Mood; includeTranscript: boolean; error?: string }>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const busy = v.state === 'thinking' || v.state === 'processing';

  useEffect(() => {
    if (id && !v.messages.length) v.loadConversation(id).catch(() => toast('Couldn’t open that conversation.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [v.messages.length, v.state]);

  const openHistory = () => {
    setShowHistory(true);
    api.conversations().then((r) => setHistory(r.items)).catch(() => setHistory([]));
  };

  const startSave = async () => {
    if (!v.conversationId) return;
    setSave({ loading: true, title: '', summary: '', mood: 'calm', includeTranscript: true });
    try {
      const s = await api.summarise({ conversationId: v.conversationId });
      setSave({ loading: false, ...s, includeTranscript: true });
    } catch (e) {
      setSave({ loading: false, title: 'A conversation with Lumi', summary: '', mood: 'calm', includeTranscript: true, error: e instanceof ApiError ? e.message : 'Couldn’t draft a summary. You can write one yourself.' });
    }
  };

  const confirmSave = async () => {
    if (!save) return;
    const transcript = v.messages.map((m) => `${m.role === 'user' ? 'Me' : 'Lumi'}: ${m.text}`).join('\n\n');
    setSave({ ...save, loading: true });
    try {
      await api.createJournal({ title: save.title.trim() || 'A conversation with Lumi', summary: save.summary.trim() || undefined, body: save.includeTranscript ? transcript : '', mood: save.mood, kind: 'conversation', conversationId: v.conversationId });
      setSave(null);
      toast('Saved to your journal 📓');
    } catch (e) {
      setSave({ ...save, loading: false, error: e instanceof ApiError ? e.message : 'Saving failed. Please try again.' });
    }
  };

  const opener = loc.state?.prompt ?? (profile.name ? `Hey ${profile.name}. Your thoughts deserve a little space. What’s on your mind?` : 'Hey there. Your thoughts deserve a little space. What’s on your mind?');

  return (
    <Page className="sky-powder" >
      <div className="topbar above">
        <button className="icon-btn" onClick={() => nav('/home')} aria-label="Back to home">
          <Icon name="back" />
        </button>
        <div className="title">Talk with Lumi</div>
        <button className="icon-btn" onClick={openHistory} aria-label="Past conversations">
          <Icon name="chat" />
        </button>
      </div>

      <div className="row above" style={{ justifyContent: 'center' }}>
        <Mascot state={mascotFor(v.state)} size={v.messages.length ? 110 : 160} getLevel={v.getLevel} />
      </div>

      <div className="stack above grow" style={{ marginTop: 10, ['--gap' as string]: '12px' }} aria-live="polite">
        <div className="msg bot">{opener}</div>
        {v.messages.map((m) => (
          <div key={m.id} className={`msg ${m.role === 'user' ? 'me' : 'bot'}`}>
            {m.role === 'user' && m.source === 'voice' && (
              <span className="small muted" style={{ display: 'block', fontWeight: 700 }}>
                🎙️ You said
              </span>
            )}
            {m.text}
            {m.role === 'assistant' && !m.id.startsWith('tmp') && (
              <span className="row" style={{ marginTop: 8, ['--gap' as string]: '6px' }}>
                <button className="pill-btn" style={{ padding: '4px 12px', fontSize: '0.85rem' }} onClick={() => v.playMessage(m)} aria-label={v.playingId === m.id && !v.paused ? 'Pause' : 'Play reply aloud'}>
                  <Icon name={v.playingId === m.id && !v.paused ? 'pause' : 'play'} size={14} /> {v.playingId === m.id ? (v.paused ? 'Resume' : 'Pause') : 'Listen'}
                </button>
                {v.playingId === m.id && (
                  <button className="pill-btn" style={{ padding: '4px 12px', fontSize: '0.85rem' }} onClick={v.stopPlayback}>
                    Stop
                  </button>
                )}
              </span>
            )}
          </div>
        ))}
        {busy && (
          <div className="msg bot row" style={{ ['--gap' as string]: '6px' }}>
            <Spinner size={18} /> {STATE_LABEL[v.state]}
          </div>
        )}
        {v.support && <SupportCard resources={v.support} onClose={() => v.setSupport(null)} />}
        {v.error && (
          <div className="note row between" role="alert">
            <span>{v.error}</span>
            <button className="pill-btn" onClick={v.clearError}>
              OK
            </button>
          </div>
        )}
        <div ref={bottom} />
      </div>

      <div className="card above stack center" style={{ position: 'sticky', bottom: 'calc(10px + var(--safe-b))', marginTop: 16, borderRadius: 34, ['--gap' as string]: '8px', padding: 14 }}>
        <Waveform active={v.state === 'listening' || v.state === 'speaking'} getLevel={v.getLevel} color={v.state === 'listening' ? '#FF8A73' : '#8A6FE0'} height={36} />
        <div className="row" style={{ width: '100%', justifyContent: 'space-between' }}>
          <button className="icon-btn" onClick={() => (v.messages.length ? v.reset() : nav('/home'))} aria-label="New conversation" title="New conversation" disabled={busy}>
            <Icon name="plus" />
          </button>
          <MicButton state={v.state} onClick={v.toggleMic} getLevel={v.getLevel} size={88} />
          <button className="icon-btn" onClick={startSave} disabled={!v.conversationId || busy} aria-label="Save as a reflection" title="Save as a reflection">
            <Icon name="book" />
          </button>
        </div>
        <strong className="small" aria-live="polite">
          {v.state === 'listening' ? `Listening… ${v.elapsed}s · tap to send` : STATE_LABEL[v.state]}
        </strong>
        <form
          className="row"
          style={{ width: '100%', ['--gap' as string]: '8px' }}
          onSubmit={async (e) => {
            e.preventDefault();
            const t = text;
            setText('');
            const failed = await v.send(t, 'text');
            if (failed) setText(failed);
          }}
        >
          <label htmlFor="talk-text" className="sr-only">
            Type a message
          </label>
          <input id="talk-text" className="input" style={{ padding: '11px 16px' }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Or type here…" maxLength={4000} disabled={v.state === 'listening'} />
          <button className="icon-btn" style={{ background: 'var(--mint)' }} disabled={!text.trim() || busy} aria-label="Send message">
            <Icon name="send" />
          </button>
        </form>
      </div>

      <Sheet open={showHistory} onClose={() => setShowHistory(false)} label="Past conversations">
        <h2 className="display d-md">Past conversations</h2>
        <div className="stack" style={{ marginTop: 14, ['--gap' as string]: '10px' }}>
          {history === null && <Spinner />}
          {history?.length === 0 && <p className="muted">No conversations yet.</p>}
          {history?.map((c) => (
            <div key={c.id} className="card row" style={{ padding: 12 }}>
              <button
                className="grow"
                style={{ background: 'none', border: 0, textAlign: 'left', padding: 0 }}
                onClick={() => {
                  setShowHistory(false);
                  v.reset();
                  nav(`/talk/${c.id}`);
                  v.loadConversation(c.id).catch(() => {});
                }}
              >
                <strong style={{ display: 'block' }}>{c.title}</strong>
                <span className="small muted">
                  {new Date(c.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · {c.messageCount} messages
                </span>
              </button>
              <button
                className="icon-btn soft"
                aria-label={`Delete conversation ${c.title}`}
                onClick={async () => {
                  await api.deleteConversation(c.id).catch(() => {});
                  setHistory((h) => h?.filter((x) => x.id !== c.id) ?? null);
                  if (c.id === v.conversationId) {
                    v.reset();
                    nav('/talk', { replace: true });
                  }
                }}
              >
                <Icon name="trash" size={20} />
              </button>
            </div>
          ))}
        </div>
      </Sheet>

      <Sheet open={!!save} onClose={() => setSave(null)} label="Save as reflection">
        {save && (
          <div className="stack" style={{ ['--gap' as string]: '14px' }}>
            <h2 className="display d-md">Save this as a reflection?</h2>
            <p className="muted" style={{ margin: 0 }}>
              Lumi drafted this from your conversation. Edit anything. Nothing is saved until you say so.
            </p>
            {save.loading && !save.title ? (
              <div className="row">
                <Spinner /> Drafting a summary…
              </div>
            ) : (
              <>
                {save.error && <div className="note">{save.error}</div>}
                <div className="field">
                  <label htmlFor="sv-title">Title</label>
                  <input id="sv-title" className="input" value={save.title} maxLength={120} onChange={(e) => setSave({ ...save, title: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="sv-sum">Summary</label>
                  <textarea id="sv-sum" className="textarea" value={save.summary} maxLength={2000} onChange={(e) => setSave({ ...save, summary: e.target.value })} />
                </div>
                <MoodPicker value={save.mood} onChange={(mood) => setSave({ ...save, mood })} />
                <label className="checkbox">
                  <input type="checkbox" checked={save.includeTranscript} onChange={(e) => setSave({ ...save, includeTranscript: e.target.checked })} />
                  Include the full conversation text
                </label>
                <button className="btn green block" onClick={confirmSave} disabled={save.loading}>
                  {save.loading ? <Spinner /> : 'Save to journal'}
                </button>
                <button className="btn ghost block sm" onClick={() => setSave(null)}>
                  Don’t save
                </button>
              </>
            )}
          </div>
        )}
      </Sheet>
    </Page>
  );
}

export function MoodPicker({ value, onChange }: { value?: Mood; onChange: (m: Mood) => void }) {
  return (
    <div className="field">
      <label id="mood-label">How does it feel?</label>
      <div className="row" role="radiogroup" aria-labelledby="mood-label" style={{ flexWrap: 'wrap', ['--gap' as string]: '8px' }}>
        {(Object.keys(MOODS) as Mood[]).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={value === m} className="pill-btn" aria-pressed={value === m} onClick={() => onChange(m)} style={{ background: value === m ? MOODS[m].color : undefined }}>
            {MOODS[m].emoji} {MOODS[m].label}
          </button>
        ))}
      </div>
    </div>
  );
}
