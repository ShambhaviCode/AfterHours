import { describe, it, expect, beforeEach } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  DeleteCommand,
  UpdateCommand,
  BatchWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { TranscribeStreamingClient, StartStreamTranscriptionCommand } from '@aws-sdk/client-transcribe-streaming';
import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly';
import { S3Client, ListObjectsV2Command, DeleteObjectsCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { CognitoIdentityProviderClient, AdminDeleteUserCommand } from '@aws-sdk/client-cognito-identity-provider';

process.env.TABLE_NAME = 'tbl';
process.env.AUDIO_BUCKET = 'bucket';
process.env.USER_POOL_ID = 'pool';
process.env.AWS_REGION = 'us-east-1';

const { handler } = await import('../src/handler.js');

/* ---------- in-memory DynamoDB ---------- */
let store: Map<string, Record<string, any>>;
const k = (key: { pk: string; sk: string }) => `${key.pk}|${key.sk}`;
const ddb = mockClient(DynamoDBDocumentClient);
const bedrock = mockClient(BedrockRuntimeClient);
const transcribe = mockClient(TranscribeStreamingClient);
const polly = mockClient(PollyClient);
const s3 = mockClient(S3Client);
const cognito = mockClient(CognitoIdentityProviderClient);
let lastSystemPrompt = '';
let transcribedBytes = 0;

beforeEach(() => {
  store = new Map();
  for (const m of [ddb, bedrock, transcribe, polly, s3, cognito]) m.reset();
  ddb.on(GetCommand).callsFake((i) => ({ Item: store.get(k(i.Key)) }));
  ddb.on(PutCommand).callsFake((i) => (store.set(k(i.Item), structuredClone(i.Item)), {}));
  ddb.on(DeleteCommand).callsFake((i) => (store.delete(k(i.Key)), {}));
  ddb.on(UpdateCommand).callsFake((i) => {
    const item = store.get(k(i.Key));
    if (!item) throw Object.assign(new Error('cond'), { name: 'ConditionalCheckFailedException' });
    for (const [nk, field] of Object.entries<string>(i.ExpressionAttributeNames)) item[field] = i.ExpressionAttributeValues[nk.replace('#f', ':v')];
    return {};
  });
  ddb.on(QueryCommand).callsFake((i) => {
    const pk = i.ExpressionAttributeValues[':pk'];
    const p = i.ExpressionAttributeValues[':p'] ?? '';
    // Mirror real DynamoDB validation: empty strings are not allowed as key-condition values.
    if (Object.values(i.ExpressionAttributeValues).some((v) => v === '')) throw Object.assign(new Error('empty AttributeValue'), { name: 'ValidationException' });
    let items = [...store.values()].filter((it) => it.pk === pk && it.sk.startsWith(p)).sort((a, b) => a.sk.localeCompare(b.sk));
    if (i.ScanIndexForward === false) items.reverse();
    if (i.Limit) items = items.slice(0, i.Limit);
    return { Items: items.map((x) => structuredClone(x)) };
  });
  ddb.on(BatchWriteCommand).callsFake((i) => {
    for (const r of Object.values<any[]>(i.RequestItems)[0]) store.delete(k(r.DeleteRequest.Key));
    return {};
  });
  bedrock.on(ConverseCommand).callsFake((i) => {
    lastSystemPrompt = i.system[0].text;
    const asksJson = lastSystemPrompt.includes('Return only JSON');
    if (lastSystemPrompt.includes('thought records'))
      return { output: { message: { role: 'assistant', content: [{ text: '{"noticed":"Jumping to the worst case","reframe":"One hard day does not decide everything. I can try again tomorrow.","evidence":"What would I tell a friend?","tinyStep":"Write one thing that went okay."}' }] } } };
    if (lastSystemPrompt.includes('Winter Quest'))
      return { output: { message: { role: 'assistant', content: [{ text: '```json\n{"title":"Morning light walks","steps":["Put shoes by the door","Walk 5 minutes after breakfast","Walk 10 minutes twice","Invite a friend once"]}\n```' }] } } };
    if (lastSystemPrompt.includes('weekly look-back'))
      return { output: { message: { role: 'assistant', content: [{ text: '{"headline":"Lighter on walking days","insight":"You showed up four times. Your bright days followed walks.","tinyStep":"Take one short walk before dark."}' }] } } };
    return {
      output: {
        message: {
          role: 'assistant',
          content: [{ text: asksJson ? '{"title":"A softer evening","summary":"You talked about a long day.","mood":"calm"}' : 'That sounds like a full day. What part of it is still with you?' }],
        },
      },
    };
  });
  transcribe.on(StartStreamTranscriptionCommand).callsFake(async (i) => {
    transcribedBytes = 0;
    for await (const ev of i.AudioStream) transcribedBytes += ev.AudioEvent.AudioChunk.length;
    return {
      TranscriptResultStream: (async function* () {
        yield { TranscriptEvent: { Transcript: { Results: [{ IsPartial: true, Alternatives: [{ Transcript: 'I had a' }] }] } } };
        yield { TranscriptEvent: { Transcript: { Results: [{ IsPartial: false, Alternatives: [{ Transcript: 'I had a long day.' }] }] } } };
      })(),
    };
  });
  polly.on(SynthesizeSpeechCommand).resolves({ AudioStream: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) } as any });
  s3.on(ListObjectsV2Command).resolves({ Contents: [{ Key: 'users/u1/audio/a.wav' }] });
  s3.on(DeleteObjectsCommand).resolves({});
  s3.on(DeleteObjectCommand).resolves({});
  cognito.on(AdminDeleteUserCommand).resolves({});
});

function call(routeKey: string, body?: unknown, params?: Record<string, string>, sub: string | null = 'u1') {
  const [, path] = routeKey.split(' ');
  return handler({
    routeKey,
    rawPath: path,
    body: body === undefined ? undefined : JSON.stringify(body),
    isBase64Encoded: false,
    pathParameters: params,
    requestContext: { authorizer: { jwt: { claims: sub ? { sub, 'cognito:username': sub } : {}, scopes: [] } } },
  } as any) as Promise<{ statusCode: number; body: string }>;
}
const body = (r: { body: string }) => JSON.parse(r.body);

describe('auth and routing', () => {
  it('rejects requests without a user', async () => {
    expect((await call('GET /profile', undefined, undefined, null)).statusCode).toBe(401);
  });
  it('404s unknown routes', async () => {
    expect((await call('GET /nope')).statusCode).toBe(404);
  });
  it('rejects malformed path ids', async () => {
    expect((await call('DELETE /journal/{id}', undefined, { id: '../x' })).statusCode).toBe(400);
  });
});

describe('profile', () => {
  it('saves and merges preferences, sets teen mode', async () => {
    let r = await call('PUT /profile', { name: 'Asha', ageRange: '13-17', voice: { style: 'bright' } });
    expect(r.statusCode).toBe(200);
    r = await call('PUT /profile', { language: 'hi-IN', voice: { rate: 90 } });
    const p = body(await call('GET /profile')).profile;
    expect(p).toMatchObject({ name: 'Asha', language: 'hi-IN', teenMode: true, voice: { style: 'bright', rate: 90 } });
  });
  it('validates input', async () => {
    expect((await call('PUT /profile', { ageRange: '9' })).statusCode).toBe(400);
    expect((await call('PUT /profile', { hacker: true })).statusCode).toBe(400);
  });
});

describe('voice journey', () => {
  it('transcribes PCM through Transcribe streaming', async () => {
    const pcm = Buffer.alloc(32000 * 2); // 2 s of silence
    const r = await call('POST /transcribe', { audio: pcm.toString('base64') });
    expect(r.statusCode).toBe(200);
    expect(body(r).transcript).toBe('I had a long day.');
    expect(transcribedBytes).toBe(pcm.length);
  });
  it('rejects too-short audio', async () => {
    expect((await call('POST /transcribe', { audio: Buffer.alloc(200).toString('base64') })).statusCode).toBe(400);
  });
  it('chats, stores history, speaks, and records the conversation activity', async () => {
    await call('PUT /profile', { name: 'Sam', ageRange: '25-34' });
    const r1 = body(await call('POST /chat', { message: 'I had a long day.', source: 'voice', speak: true }));
    expect(r1.reply.text).toContain('full day');
    expect(r1.audio.mime).toBe('audio/mpeg');
    expect(lastSystemPrompt).toContain('spoken aloud');
    expect(lastSystemPrompt).toContain('Sam');
    expect(lastSystemPrompt).not.toContain('teenager');

    await call('POST /chat', { conversationId: r1.conversationId, message: 'Work mostly.' });
    const conv = body(await call('GET /conversations/{id}', undefined, { id: r1.conversationId }));
    expect(conv.messages).toHaveLength(4);
    const convs = body(await call('GET /conversations')).items;
    expect(convs[0].messageCount).toBe(4);

    const prog = body(await call('GET /progress'));
    expect(prog.totals.conversation).toBe(1);
    expect(prog.todayTasks.talk).toBe(true);
    expect(prog.milestones.find((m: any) => m.id === 'first-talk').achieved).toBe(true);
  });
  it('uses teen safeguards when age is unknown', async () => {
    await call('POST /chat', { message: 'hi' });
    expect(lastSystemPrompt).toContain('teenager');
  });
  it('flags crisis language and returns support resources', async () => {
    const r = body(await call('POST /chat', { message: 'honestly I want to die' }));
    expect(r.safety.level).toBe('support');
    expect(r.safety.resources.length).toBeGreaterThan(2);
    expect(lastSystemPrompt).toContain('may be at risk');
  });
  it('404s an unknown conversation', async () => {
    expect((await call('POST /chat', { conversationId: 'abc123', message: 'hi' })).statusCode).toBe(404);
  });
});

describe('journal', () => {
  it('summarises for approval, then creates, edits, lists and deletes', async () => {
    const c = body(await call('POST /chat', { message: 'Long day' }));
    const s = body(await call('POST /reflections/summarize', { conversationId: c.conversationId }));
    expect(s).toEqual({ title: 'A softer evening', summary: 'You talked about a long day.', mood: 'calm' });
    // nothing saved yet
    expect(body(await call('GET /journal')).items).toHaveLength(0);

    const created = await call('POST /journal', { title: s.title, body: 'Long day', summary: s.summary, mood: s.mood, kind: 'conversation' });
    expect(created.statusCode).toBe(201);
    const id = body(created).item.id;
    const upd = body(await call('PUT /journal/{id}', { title: 'Edited' }, { id }));
    expect(upd.item.title).toBe('Edited');
    expect(body(await call('GET /journal')).items[0].title).toBe('Edited');
    expect(body(await call('GET /progress')).todayTasks.reflection).toBe(true);
    expect((await call('DELETE /journal/{id}', undefined, { id })).statusCode).toBe(200);
    expect(body(await call('GET /journal')).items).toHaveLength(0);
  });
  it('refuses audio keys from another user', async () => {
    const r = await call('POST /journal', { title: 't', audioKey: 'users/u2/audio/x.wav' });
    expect(r.statusCode).toBe(403);
  });
  it('404s editing a missing entry', async () => {
    expect((await call('PUT /journal/{id}', { title: 'x' }, { id: 'missing1' })).statusCode).toBe(404);
  });
});

describe('activities and deletion', () => {
  it('tracks activities and erases everything on account deletion', async () => {
    await call('POST /activities', { type: 'breathing', durationSec: 120 });
    await call('POST /activities', { type: 'gratitude', detail: 'tea' });
    await call('POST /activities', { type: 'checkin' });
    const prog = body(await call('GET /progress'));
    expect(prog.breathingMinutes).toBe(2);
    expect(prog.todayTasks.breathing).toBe(true);
    expect(prog.totals.gratitude).toBe(1);

    await call('PUT /profile', { name: 'x' });
    const r = await call('DELETE /account');
    expect(r.statusCode).toBe(200);
    expect([...store.keys()].filter((key) => key.startsWith('USER#u1'))).toHaveLength(0);
    expect(cognito.commandCalls(AdminDeleteUserCommand)[0].args[0].input.Username).toBe('u1');
    expect(s3.commandCalls(DeleteObjectsCommand)).toHaveLength(1);
  });
  it('isolates users', async () => {
    await call('POST /journal', { title: 'mine' }, undefined, 'u1');
    expect(body(await call('GET /journal', undefined, undefined, 'u2')).items).toHaveLength(0);
  });
});

describe('letters to spring', () => {
  it('seals a letter on the server until its unlock date', async () => {
    const future = new Date(Date.now() + 90 * 86_400_000).toISOString();
    const c = await call('POST /journal', { title: 'Dear spring me', body: 'You made it through winter.', kind: 'capsule', unlockAt: future });
    expect(c.statusCode).toBe(201);
    const listed = body(await call('GET /journal')).items[0];
    expect(listed.locked).toBe(true);
    expect(listed.body).toBe('');
    expect(JSON.stringify(listed)).not.toContain('made it through');
    expect((await call('PUT /journal/{id}', { body: 'peek' }, { id: listed.id })).statusCode).toBe(423);
    // once the date passes, it opens
    const key = [...store.keys()].find((k) => k.includes('JOURNAL#'))!;
    store.get(key)!.unlockAt = new Date(Date.now() - 1000).toISOString();
    const opened = body(await call('GET /journal')).items[0];
    expect(opened.locked).toBeUndefined();
    expect(opened.body).toBe('You made it through winter.');
  });
  it('validates unlock dates', async () => {
    expect((await call('POST /journal', { title: 'x', kind: 'capsule', unlockAt: new Date().toISOString() })).statusCode).toBe(400);
    expect((await call('POST /journal', { title: 'x', kind: 'text', unlockAt: new Date(Date.now() + 9e8).toISOString() })).statusCode).toBe(400);
  });
});

describe('reframe and quests', () => {
  it('reframes a thought with Bedrock, and routes crisis language to support instead', async () => {
    const r = body(await call('POST /reframe', { thought: 'I failed my exam so I will fail at everything' }));
    expect(r.noticed).toContain('worst case');
    expect(lastSystemPrompt).toContain('never diagnose');
    const s = body(await call('POST /reframe', { thought: 'I want to end my life' }));
    expect(s.safety.level).toBe('support');
  });
  it('plans, saves, progresses and completes a quest', async () => {
    const plan = body(await call('POST /quests/plan', { goal: 'get more daylight' }));
    expect(plan.steps).toHaveLength(4);
    const created = body(await call('POST /quests', { title: plan.title, goal: 'get more daylight', steps: plan.steps.map((t: string) => ({ text: t })) }));
    const id = created.item.id;
    let u = body(await call('PUT /quests/{id}', { done: [true, true, false, false] }, { id }));
    expect(u.item.completedAt).toBeUndefined();
    u = body(await call('PUT /quests/{id}', { done: [true, true, true, true] }, { id }));
    expect(u.item.completedAt).toBeTruthy();
    expect(body(await call('GET /progress')).totals.habit).toBe(4);
    expect(body(await call('GET /quests')).items).toHaveLength(1);
    expect((await call('DELETE /quests/{id}', undefined, { id })).statusCode).toBe(200);
    expect((await call('PUT /quests/{id}', { done: [true] }, { id })).statusCode).toBe(404);
  });
});

describe('weekly insight', () => {
  it('asks for more data when the week is empty, then uses Bedrock and caches', async () => {
    let r = body(await call('POST /insights/weekly'));
    expect(r.empty).toBe(true);
    await call('POST /activities', { type: 'breathing', durationSec: 60 });
    await call('POST /journal', { title: 'Walk', mood: 'bright' });
    r = body(await call('POST /insights/weekly'));
    expect(r.headline).toBe('Lighter on walking days');
    expect(lastSystemPrompt).toContain('Never diagnose');
    r = body(await call('POST /insights/weekly'));
    expect(r.cached).toBe(true);
  });
});

describe('errors', () => {
  it('maps Bedrock access errors to a clear 503', async () => {
    bedrock.on(ConverseCommand).rejects(Object.assign(new Error('no access'), { name: 'AccessDeniedException' }));
    const r = await call('POST /chat', { message: 'hi' });
    expect(r.statusCode).toBe(503);
  });
  it('falls back to a curated daily prompt when Bedrock fails', async () => {
    bedrock.on(ConverseCommand).rejects(new Error('boom'));
    const r = body(await call('GET /prompt/daily'));
    expect(r.source).toBe('curated');
    expect(r.prompt.length).toBeGreaterThan(10);
  });
});
