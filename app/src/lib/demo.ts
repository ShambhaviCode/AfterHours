/**
 * DEMO MODE — a local, in-browser stand-in for the AWS API so the interface can be
 * previewed without a deployment. The app shows a "Demo mode" banner whenever this is
 * active. Nothing here calls Bedrock, Transcribe or Polly: replies are fixed sample text
 * and transcription returns a notice. Data lives only in this browser's localStorage.
 */
const KEY = 'ah.demo.db';

interface DemoDb {
  quests?: any[];
  profile: Record<string, any>;
  journal: any[];
  activities: any[];
  conversations: Record<string, { meta: any; messages: any[] }>;
}

const load = (): DemoDb => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as DemoDb;
  } catch {
    return { profile: {}, journal: [], activities: [], conversations: {} };
  }
};
const save = (db: DemoDb) => localStorage.setItem(KEY, JSON.stringify(db));
const id = () => Date.now().toString(36) + Math.random().toString(16).slice(2, 8);
const seal = (j: any) => (j.kind === 'capsule' && j.unlockAt && Date.parse(j.unlockAt) > Date.now() ? { ...j, body: '', summary: undefined, locked: true } : j);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const SAMPLE_REPLIES = [
  'Thank you for sharing that with me. (Sample reply — in demo mode Lumi isn’t connected to Amazon Bedrock yet.) What feels most important about it right now?',
  'That sounds like a lot to hold. (Sample reply.) If you could set one small thing down tonight, what would it be?',
  'I’m glad you took a moment for yourself. (Sample reply.) What helped, even a little, today?',
];

export async function demoRequest<T>(method: string, rawPath: string, body: any): Promise<T> {
  await sleep(250);
  const db = load();
  const [path, query] = rawPath.split('?');
  const segs = path.split('/');
  const pid = segs[2];
  if ((segs[1] === 'journal' || segs[1] === 'conversations' || segs[1] === 'quests') && pid && pid !== 'audio-upload' && pid !== 'plan') segs[2] = '{id}';
  const route = `${method} ${segs.join('/')}`;
  const now = new Date().toISOString();
  let out: any;

  switch (route) {
    case 'GET /profile':
      out = { profile: db.profile, languages: [{ code: 'en-US', name: 'English (US)' }, { code: 'en-IN', name: 'English (India)' }, { code: 'hi-IN', name: 'Hindi' }] };
      break;
    case 'PUT /profile':
      db.profile = { ...db.profile, ...body, voice: { ...db.profile.voice, ...body.voice }, accessibility: { ...db.profile.accessibility, ...body.accessibility } };
      db.profile.teenMode = db.profile.ageRange ? db.profile.ageRange === '13-17' : true;
      out = { profile: db.profile };
      break;
    case 'POST /transcribe':
      await sleep(600);
      out = { transcript: '(Demo mode: your recording was captured, but speech-to-text runs on Amazon Transcribe once AWS is connected.)' };
      break;
    case 'POST /chat': {
      await sleep(900);
      let cid = body.conversationId;
      if (!cid || !db.conversations[cid]) {
        cid = id();
        db.conversations[cid] = { meta: { id: cid, title: body.message.slice(0, 60), createdAt: now, updatedAt: now, messageCount: 0 }, messages: [] };
        db.activities.push({ id: id(), type: 'conversation', createdAt: now });
      }
      const c = db.conversations[cid];
      const message = { id: id(), role: 'user', text: body.message, createdAt: now, source: body.source };
      const reply = { id: id(), role: 'assistant', text: SAMPLE_REPLIES[c.messages.length / 2 % SAMPLE_REPLIES.length], createdAt: new Date().toISOString() };
      c.messages.push(message, reply);
      c.meta.updatedAt = reply.createdAt;
      c.meta.messageCount = c.messages.length;
      out = { conversationId: cid, message, reply };
      break;
    }
    case 'POST /speak':
      throw Object.assign(new Error('Voice playback uses Amazon Polly and needs AWS to be connected.'), { status: 501 });
    case 'POST /reflections/summarize':
      await sleep(700);
      out = { title: 'A moment for me', summary: 'Sample summary (demo mode). With AWS connected, Amazon Bedrock writes this from your own words for you to review.', mood: 'calm' };
      break;
    case 'POST /reframe':
      await sleep(700);
      out = { noticed: 'Sample (demo mode): jumping to the worst case', reframe: 'With AWS connected, Amazon Bedrock suggests a kinder, balanced way to see your thought.', evidence: 'What would you tell a friend who thought this?', tinyStep: 'Write down one thing that went okay today.' };
      break;
    case 'POST /quests/plan':
      await sleep(700);
      out = { title: 'Sample quest (demo mode)', steps: ['Put your shoes by the door tonight', 'Step outside for five minutes tomorrow', 'Walk ten minutes before sunset', 'Invite someone to join you once'] };
      break;
    case 'GET /quests':
      out = { items: [...(db.quests ?? [])].reverse() };
      break;
    case 'POST /quests': {
      const item = { id: id(), ...body, steps: body.steps.map((x: any) => ({ text: x.text, done: false })), createdAt: now };
      db.quests = [...(db.quests ?? []), item];
      out = { item };
      break;
    }
    case 'PUT /quests/{id}': {
      const q = (db.quests ?? []).find((x) => x.id === pid);
      if (!q) throw Object.assign(new Error('Quest not found'), { status: 404 });
      q.steps.forEach((st: any, i: number) => {
        if (!st.done && body.done[i]) db.activities.push({ id: id(), type: 'habit', detail: st.text, createdAt: now });
        st.done = body.done[i] ?? st.done;
      });
      q.completedAt = q.steps.every((x: any) => x.done) ? q.completedAt ?? now : undefined;
      out = { item: q };
      break;
    }
    case 'DELETE /quests/{id}':
      db.quests = (db.quests ?? []).filter((x) => x.id !== pid);
      out = { deleted: true };
      break;
    case 'POST /insights/weekly':
      await sleep(700);
      out = db.journal.length + db.activities.length < 2
        ? { empty: true, headline: 'Your week is just beginning', insight: 'Save a couple of reflections or take a breathing break, and Lumi will gently notice patterns for you here.', tinyStep: 'Try one two-minute voice reflection tonight.' }
        : { headline: 'Sample insight (demo mode)', insight: 'With AWS connected, Amazon Bedrock looks at your week’s reflections and moods and gently notices a pattern.', tinyStep: 'Take one short walk before dark.' };
      break;
    case 'GET /prompt/daily':
      out = { date: now.slice(0, 10), prompt: 'What is one small thing that went better than expected today?', source: 'curated' };
      break;
    case 'GET /conversations':
      out = { items: Object.values(db.conversations).map((c) => c.meta).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) };
      break;
    case 'GET /conversations/{id}':
      out = { conversation: db.conversations[pid]?.meta, messages: db.conversations[pid]?.messages ?? [] };
      break;
    case 'DELETE /conversations/{id}':
      delete db.conversations[pid];
      out = { deleted: true };
      break;
    case 'GET /journal':
      out = { items: [...db.journal].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(seal) };
      break;
    case 'POST /journal': {
      const item = { id: id(), kind: 'text', body: '', ...body, createdAt: now, updatedAt: now };
      db.journal.push(item);
      out = { item: seal(item) };
      break;
    }
    case 'PUT /journal/{id}': {
      const i = db.journal.findIndex((j) => j.id === pid);
      if (i < 0) throw Object.assign(new Error('Entry not found'), { status: 404 });
      db.journal[i] = { ...db.journal[i], ...body, updatedAt: now };
      out = { item: db.journal[i] };
      break;
    }
    case 'DELETE /journal/{id}':
      db.journal = db.journal.filter((j) => j.id !== pid);
      out = { deleted: true };
      break;
    case 'POST /activities':
      if (body.type !== 'checkin') db.activities.push({ id: id(), ...body, createdAt: now });
      out = { item: body };
      break;
    case 'GET /progress': {
      const t = new URLSearchParams(query).get('today') ?? now.slice(0, 10);
      const all = [...db.activities.map((a) => ({ k: a.type, at: a.createdAt })), ...db.journal.map((j) => ({ k: 'journal', at: j.createdAt }))];
      const todayK = new Set(all.filter((x) => x.at.slice(0, 10) === t).map((x) => x.k));
      const count = (k: string) => all.filter((x) => x.k === k).length;
      const first = (k: string) => all.filter((x) => x.k === k).map((x) => x.at).sort()[0];
      const moodCounts: Record<string, number> = {};
      db.journal.forEach((j) => j.mood && (moodCounts[j.mood] = (moodCounts[j.mood] ?? 0) + 1));
      out = {
        totals: { breathing: count('breathing'), gratitude: count('gratitude'), reflection: count('reflection'), habit: count('habit'), conversation: count('conversation'), journal: db.journal.length },
        totalMoments: all.length,
        todayTasks: { checkin: true, reflection: todayK.has('journal'), breathing: todayK.has('breathing'), talk: todayK.has('conversation') },
        daysActiveThisMonth: new Set(all.filter((x) => x.at.startsWith(t.slice(0, 7))).map((x) => x.at.slice(0, 10))).size,
        breathingMinutes: Math.round(db.activities.filter((a) => a.type === 'breathing').reduce((s, a) => s + (a.durationSec ?? 0), 0) / 60),
        milestones: [
          { id: 'first-talk', title: 'First hello', description: 'Had your first conversation with Lumi', achieved: !!first('conversation'), achievedAt: first('conversation') },
          { id: 'first-reflection', title: 'First page', description: 'Saved your first reflection', achieved: !!first('journal'), achievedAt: first('journal') },
          { id: 'first-breath', title: 'Deep breath', description: 'Finished a breathing exercise', achieved: !!first('breathing'), achievedAt: first('breathing') },
          { id: 'gratitude-3', title: 'Thankful heart', description: 'Noted three things you are grateful for', achieved: count('gratitude') >= 3 },
          { id: 'reflections-5', title: 'Story keeper', description: 'Saved five reflections', achieved: db.journal.length >= 5 },
          { id: 'moments-10', title: 'Ten little moments', description: 'Made time for yourself ten times', achieved: all.length >= 10 },
        ],
        moodCounts,
        recent: [...db.activities].reverse().slice(0, 10),
      };
      break;
    }
    case 'DELETE /data':
      localStorage.removeItem(KEY);
      return { deleted: true } as T;
    case 'DELETE /account':
      localStorage.removeItem(KEY);
      localStorage.removeItem('ah.demo.user');
      return { deleted: true } as T;
    default:
      throw Object.assign(new Error(`Not available in demo mode: ${route}`), { status: 404 });
  }
  save(db);
  return JSON.parse(JSON.stringify(out)) as T;
}
