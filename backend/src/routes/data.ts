import { S3Client, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getItem, putItem, queryPrefix, newId, updateFields, deleteItem, strip } from '../lib/db.js';
import { HttpError, json, parseBody, type ApiEvent } from '../lib/http.js';
import { computeProgress, type ActivityItem, type JournalLite } from '../lib/progress.js';
import { ProfileUpdate, JournalCreate, JournalUpdate, ActivityCreate, QuestCreate, QuestUpdate } from '../schemas.js';
import { LANGUAGES } from '../lib/languages.js';

export const s3 = new S3Client({});
const BUCKET = () => {
  const b = process.env.AUDIO_BUCKET;
  if (!b) throw new Error('AUDIO_BUCKET is not configured');
  return b;
};
export const userPrefix = (userId: string) => `users/${userId}/`;

/* ---------- profile ---------- */
export async function getProfile(userId: string) {
  const p = await getItem<Record<string, unknown>>(userId, 'PROFILE');
  return json(200, { profile: p ? strip(p) : {}, languages: Object.values(LANGUAGES).map(({ code, name }) => ({ code, name })) });
}

export async function putProfile(userId: string, event: ApiEvent) {
  const patch = parseBody(event, ProfileUpdate);
  const existing = (await getItem<Record<string, any>>(userId, 'PROFILE')) ?? {};
  const merged = {
    ...strip(existing),
    ...patch,
    accessibility: { ...(existing.accessibility ?? {}), ...(patch.accessibility ?? {}) },
    voice: { ...(existing.voice ?? {}), ...(patch.voice ?? {}) },
    updatedAt: new Date().toISOString(),
    createdAt: existing.createdAt ?? new Date().toISOString(),
  };
  // Teen mode keeps stricter safeguards on (prompting, no audio retention) whatever else is set.
  (merged as Record<string, unknown>).teenMode = merged.ageRange ? merged.ageRange === '13-17' : true;
  await putItem(userId, 'PROFILE', merged);
  return json(200, { profile: merged });
}

/* ---------- conversations ---------- */
export async function listConversations(userId: string) {
  const convs = await queryPrefix<Record<string, unknown>>(userId, 'CONV#');
  const items = convs.map(strip).sort((a: any, b: any) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return json(200, { items });
}

export async function getConversation(userId: string, id: string) {
  const conv = await getItem<Record<string, unknown>>(userId, `CONV#${id}`);
  if (!conv) throw new HttpError(404, 'Conversation not found', 'not_found');
  const messages = (await queryPrefix<Record<string, unknown>>(userId, `MSG#${id}#`)).map(strip);
  return json(200, { conversation: strip(conv), messages });
}

export async function deleteConversation(userId: string, id: string) {
  const msgs = await queryPrefix<{ sk: string }>(userId, `MSG#${id}#`);
  for (const m of msgs) await deleteItem(userId, m.sk);
  await deleteItem(userId, `CONV#${id}`);
  return json(200, { deleted: true });
}

/* ---------- journal ---------- */
/** Letters to Spring stay sealed on the server until their unlock date. */
export function seal<T extends Record<string, any>>(item: T, now = Date.now()): T {
  if (item.kind !== 'capsule' || !item.unlockAt || Date.parse(item.unlockAt) <= now) return item;
  const { body: _b, summary: _s, audioKey: _a, ...rest } = item;
  return { ...rest, body: '', locked: true, hasAudio: !!item.audioKey } as unknown as T;
}

export async function listJournal(userId: string) {
  const items = (await queryPrefix<Record<string, unknown>>(userId, 'JOURNAL#', { newestFirst: true })).map((i) => seal(strip(i)));
  return json(200, { items });
}

function checkAudioKey(userId: string, key?: string) {
  if (key && !key.startsWith(`${userPrefix(userId)}audio/`)) throw new HttpError(403, 'That audio does not belong to you', 'forbidden');
}

export async function createJournal(userId: string, event: ApiEvent) {
  const body = parseBody(event, JournalCreate);
  checkAudioKey(userId, body.audioKey);
  if (body.kind === 'capsule') {
    const t = Date.parse(body.unlockAt ?? '');
    if (!t || t <= Date.now() + 60_000 || t > Date.now() + 400 * 86_400_000)
      throw new HttpError(400, 'Choose an unlock date between tomorrow and about a year from now.', 'invalid');
  } else if (body.unlockAt) throw new HttpError(400, 'Only letters can have an unlock date.', 'invalid');
  const now = new Date().toISOString();
  const id = newId();
  const item = { id, ...body, createdAt: now, updatedAt: now };
  await putItem(userId, `JOURNAL#${id}`, item);
  return json(201, { item: seal(item) });
}

export async function updateJournal(userId: string, id: string, event: ApiEvent) {
  const body = parseBody(event, JournalUpdate);
  checkAudioKey(userId, body.audioKey);
  const existing = await getItem<Record<string, any>>(userId, `JOURNAL#${id}`);
  if (existing && seal(existing).locked) throw new HttpError(423, `This letter is sealed until ${existing.unlockAt.slice(0, 10)}.`, 'sealed');
  try {
    await updateFields(userId, `JOURNAL#${id}`, { ...body, updatedAt: new Date().toISOString() });
  } catch (err: any) {
    if (err?.name === 'ConditionalCheckFailedException') throw new HttpError(404, 'Entry not found', 'not_found');
    throw err;
  }
  const item = await getItem<Record<string, unknown>>(userId, `JOURNAL#${id}`);
  return json(200, { item: item && seal(strip(item)) });
}

export async function deleteJournal(userId: string, id: string) {
  const item = await getItem<{ audioKey?: string }>(userId, `JOURNAL#${id}`);
  if (!item) throw new HttpError(404, 'Entry not found', 'not_found');
  if (item.audioKey) await s3.send(new DeleteObjectCommand({ Bucket: BUCKET(), Key: item.audioKey }));
  await deleteItem(userId, `JOURNAL#${id}`);
  return json(200, { deleted: true });
}

/** Presigned POST so the browser uploads a user-approved recording straight to the private bucket. */
export async function audioUpload(userId: string) {
  const key = `${userPrefix(userId)}audio/${newId()}.wav`;
  const post = await createPresignedPost(s3, {
    Bucket: BUCKET(),
    Key: key,
    Conditions: [
      ['content-length-range', 1000, 6_000_000],
      ['eq', '$Content-Type', 'audio/wav'],
    ],
    Fields: { 'Content-Type': 'audio/wav' },
    Expires: 300,
  });
  return json(200, { key, url: post.url, fields: post.fields });
}

export async function journalAudio(userId: string, id: string) {
  const item = await getItem<{ audioKey?: string; kind?: string; unlockAt?: string }>(userId, `JOURNAL#${id}`);
  if (item && seal(item as Record<string, any>).locked) throw new HttpError(423, 'This letter is still sealed.', 'sealed');
  if (!item?.audioKey) throw new HttpError(404, 'No audio saved for this entry', 'not_found');
  checkAudioKey(userId, item.audioKey);
  const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET(), Key: item.audioKey }), { expiresIn: 300 });
  return json(200, { url });
}

/* ---------- activities & progress ---------- */
export async function createActivity(userId: string, event: ApiEvent) {
  const body = parseBody(event, ActivityCreate);
  const now = new Date().toISOString();
  if (body.type === 'checkin') {
    // One check-in per day, idempotent.
    const key = `CHECKIN#${now.slice(0, 10)}`;
    await putItem(userId, key, { type: 'checkin', createdAt: now });
    return json(200, { item: { type: 'checkin', createdAt: now } });
  }
  const id = newId();
  const item = { id, ...body, createdAt: now };
  await putItem(userId, `ACT#${id}`, item);
  return json(201, { item });
}

export async function progress(userId: string, event: ApiEvent) {
  const today = /^\d{4}-\d{2}-\d{2}$/.test(event.queryStringParameters?.today ?? '')
    ? event.queryStringParameters!.today!
    : new Date().toISOString().slice(0, 10);
  const [acts, journal] = await Promise.all([
    queryPrefix<ActivityItem>(userId, 'ACT#'),
    queryPrefix<JournalLite>(userId, 'JOURNAL#'),
  ]);
  const recent = [...acts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 10)
    .map(({ id, type, createdAt, durationSec }) => ({ id, type, createdAt, durationSec }));
  return json(200, { ...computeProgress(acts, journal, today), recent });
}

/* ---------- winter quests ---------- */
type Quest = { id: string; title: string; goal?: string; steps: { text: string; done: boolean }[]; createdAt: string; completedAt?: string };

export async function listQuests(userId: string) {
  const items = (await queryPrefix<Quest>(userId, 'QUEST#', { newestFirst: true })).map((q) => strip(q as any));
  return json(200, { items });
}

export async function createQuest(userId: string, event: ApiEvent) {
  const body = parseBody(event, QuestCreate);
  const id = newId();
  const item: Quest = { id, ...body, createdAt: new Date().toISOString() };
  await putItem(userId, `QUEST#${id}`, item);
  return json(201, { item });
}

export async function updateQuest(userId: string, id: string, event: ApiEvent) {
  const { done } = parseBody(event, QuestUpdate);
  const q = await getItem<Quest>(userId, `QUEST#${id}`);
  if (!q) throw new HttpError(404, 'Quest not found', 'not_found');
  const now = new Date().toISOString();
  const newly = q.steps.filter((s, i) => !s.done && done[i]);
  const steps = q.steps.map((s, i) => ({ ...s, done: done[i] ?? s.done }));
  const complete = steps.every((s) => s.done);
  for (const s of newly) {
    const aid = newId();
    await putItem(userId, `ACT#${aid}`, { id: aid, type: 'habit', detail: s.text.slice(0, 500), createdAt: now });
  }
  const item = { ...strip(q as any), steps, completedAt: complete ? q.completedAt ?? now : undefined };
  await putItem(userId, `QUEST#${id}`, item);
  return json(200, { item });
}

export async function deleteQuest(userId: string, id: string) {
  await deleteItem(userId, `QUEST#${id}`);
  return json(200, { deleted: true });
}
