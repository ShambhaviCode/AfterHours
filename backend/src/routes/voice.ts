import { converse, companionSystemPrompt, normaliseHistory, summariseReflection, generateDailyPrompt, fallbackPrompt, type Profile } from '../lib/ai.js';
import { transcribePcm, synthesize } from '../lib/speech.js';
import { screenMessage } from '../lib/safety.js';
import { getItem, putItem, queryPrefix, newId, updateFields } from '../lib/db.js';
import { HttpError, parseBody, json, log, type ApiEvent } from '../lib/http.js';
import { ChatBody, SpeakBody, SummariseBody, TranscribeBody } from '../schemas.js';

type StoredProfile = Profile & { voice?: { style?: 'calm' | 'bright'; rate?: number } };

export async function loadProfile(userId: string): Promise<StoredProfile> {
  return (await getItem<StoredProfile>(userId, 'PROFILE')) ?? {};
}

export async function transcribe(userId: string, event: ApiEvent) {
  const body = parseBody(event, TranscribeBody);
  const profile = await loadProfile(userId);
  const pcm = Buffer.from(body.audio, 'base64');
  if (pcm.length < 3200) throw new HttpError(400, 'That recording was too short to hear anything.', 'too_short');
  if (pcm.length % 2 !== 0) throw new HttpError(400, 'Audio must be 16-bit PCM', 'bad_audio');
  const started = Date.now();
  const transcript = await transcribePcm(pcm, body.language ?? profile.language ?? 'en-US');
  log('info', 'transcribed', { ms: Date.now() - started, seconds: pcm.length / 32000, empty: !transcript });
  return json(200, { transcript });
}

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  source?: string;
}

export async function chat(userId: string, event: ApiEvent) {
  const body = parseBody(event, ChatBody);
  const profile = await loadProfile(userId);
  const now = new Date().toISOString();

  let conversationId = body.conversationId;
  if (conversationId) {
    const conv = await getItem(userId, `CONV#${conversationId}`);
    if (!conv) throw new HttpError(404, 'Conversation not found', 'not_found');
  } else {
    conversationId = newId();
    await putItem(userId, `CONV#${conversationId}`, {
      id: conversationId,
      title: body.message.slice(0, 60),
      createdAt: now,
      updatedAt: now,
      messageCount: 0,
    });
    const actId = newId();
    await putItem(userId, `ACT#${actId}`, { id: actId, type: 'conversation', createdAt: now, detail: conversationId });
  }

  const recent = (await queryPrefix<Msg>(userId, `MSG#${conversationId}#`, { newestFirst: true, limit: 16 })).reverse();
  const safety = screenMessage(body.message);
  const system = companionSystemPrompt(profile, safety, body.speak ? 'voice' : 'text');
  const history = normaliseHistory([...recent.map((m) => ({ role: m.role, text: m.text })), { role: 'user' as const, text: body.message }]);

  const started = Date.now();
  const reply = await converse(system, history, body.speak ? 260 : 450);
  log('info', 'bedrock_reply', { ms: Date.now() - started, safety: safety.level });

  const userMsg: Msg = { id: newId(), role: 'user', text: body.message, createdAt: now, source: body.source };
  const botMsg: Msg = { id: newId(Date.now() + 1), role: 'assistant', text: reply, createdAt: new Date().toISOString() };
  await putItem(userId, `MSG#${conversationId}#${userMsg.id}`, { ...userMsg, conversationId });
  await putItem(userId, `MSG#${conversationId}#${botMsg.id}`, { ...botMsg, conversationId });
  await updateFields(userId, `CONV#${conversationId}`, { updatedAt: botMsg.createdAt, messageCount: recent.length + 2 });

  let audio: { mime: string; base64: string } | undefined;
  if (body.speak) {
    try {
      const mp3 = await synthesize(reply, profile.language ?? 'en-US', profile.voice?.style ?? 'calm', profile.voice?.rate ?? 100);
      audio = { mime: 'audio/mpeg', base64: Buffer.from(mp3).toString('base64') };
    } catch (err) {
      log('warn', 'polly_failed', { err: String(err) });
    }
  }

  return json(200, {
    conversationId,
    message: userMsg,
    reply: botMsg,
    audio,
    safety: safety.level === 'support' ? safety : undefined,
  });
}

export async function speak(userId: string, event: ApiEvent) {
  const body = parseBody(event, SpeakBody);
  const profile = await loadProfile(userId);
  const mp3 = await synthesize(body.text, profile.language ?? 'en-US', profile.voice?.style ?? 'calm', profile.voice?.rate ?? 100);
  return json(200, { audio: { mime: 'audio/mpeg', base64: Buffer.from(mp3).toString('base64') } });
}

export async function summarise(userId: string, event: ApiEvent) {
  const body = parseBody(event, SummariseBody);
  const profile = await loadProfile(userId);
  let text = body.text ?? '';
  if (body.conversationId) {
    const msgs = await queryPrefix<Msg>(userId, `MSG#${body.conversationId}#`);
    if (!msgs.length) throw new HttpError(404, 'Conversation not found', 'not_found');
    text = msgs.map((m) => `${m.role === 'user' ? 'Me' : 'Lumi'}: ${m.text}`).join('\n');
  }
  if (!text.trim()) throw new HttpError(400, 'Nothing to summarise yet', 'empty');
  // Returned for the person to review and edit. Nothing is saved until they approve it.
  return json(200, await summariseReflection(text, profile));
}

export async function dailyPrompt(userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const cached = await getItem<{ date: string; text: string }>(userId, 'PROMPT#daily');
  if (cached?.date === today) return json(200, { date: today, prompt: cached.text, source: 'ai' });
  const profile = await loadProfile(userId);
  try {
    const text = await generateDailyPrompt(profile, today);
    await putItem(userId, 'PROMPT#daily', { date: today, text });
    return json(200, { date: today, prompt: text, source: 'ai' });
  } catch (err) {
    log('warn', 'daily_prompt_fallback', { err: String(err) });
    return json(200, { date: today, prompt: fallbackPrompt(today), source: 'curated' });
  }
}
