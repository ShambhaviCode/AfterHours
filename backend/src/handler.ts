import { HttpError, json, log, userIdOf, type ApiEvent, type ApiResult } from './lib/http.js';
import * as voice from './routes/voice.js';
import * as data from './routes/data.js';
import * as account from './routes/account.js';

type Handler = (userId: string, event: ApiEvent, params: Record<string, string>) => Promise<ApiResult>;

/**
 * One bundle, deployed as three Lambda functions (voice, data, account) that each get
 * only the IAM permissions their routes need. API Gateway sends each route to one of them.
 */
export const routes: Record<string, Handler> = {
  'POST /transcribe': (u, e) => voice.transcribe(u, e),
  'POST /chat': (u, e) => voice.chat(u, e),
  'POST /speak': (u, e) => voice.speak(u, e),
  'POST /reflections/summarize': (u, e) => voice.summarise(u, e),
  'GET /prompt/daily': (u) => voice.dailyPrompt(u),
  'POST /insights/weekly': (u) => voice.weekly(u),
  'POST /reframe': (u, e) => voice.reframe(u, e),
  'POST /quests/plan': (u, e) => voice.questPlan(u, e),
  'GET /quests': (u) => data.listQuests(u),
  'POST /quests': (u, e) => data.createQuest(u, e),
  'PUT /quests/{id}': (u, e, p) => data.updateQuest(u, p.id, e),
  'DELETE /quests/{id}': (u, _e, p) => data.deleteQuest(u, p.id),

  'GET /profile': (u) => data.getProfile(u),
  'PUT /profile': (u, e) => data.putProfile(u, e),
  'GET /conversations': (u) => data.listConversations(u),
  'GET /conversations/{id}': (u, _e, p) => data.getConversation(u, p.id),
  'DELETE /conversations/{id}': (u, _e, p) => data.deleteConversation(u, p.id),
  'GET /journal': (u) => data.listJournal(u),
  'POST /journal': (u, e) => data.createJournal(u, e),
  'PUT /journal/{id}': (u, e, p) => data.updateJournal(u, p.id, e),
  'DELETE /journal/{id}': (u, _e, p) => data.deleteJournal(u, p.id),
  'GET /journal/{id}/audio': (u, _e, p) => data.journalAudio(u, p.id),
  'POST /journal/audio-upload': (u) => data.audioUpload(u),
  'POST /activities': (u, e) => data.createActivity(u, e),
  'GET /progress': (u, e) => data.progress(u, e),

  'DELETE /data': (u) => account.deleteData(u),
  'DELETE /account': (u, e) => account.deleteAccount(u, e),
};

export const ROUTE_GROUPS = {
  voice: ['POST /transcribe', 'POST /chat', 'POST /speak', 'POST /reflections/summarize', 'GET /prompt/daily', 'POST /insights/weekly'],
  account: ['DELETE /data', 'DELETE /account'],
};

export async function handler(event: ApiEvent): Promise<ApiResult> {
  const route = event.routeKey;
  try {
    const fn = routes[route];
    if (!fn) throw new HttpError(404, 'Not found', 'not_found');
    const userId = userIdOf(event);
    const params = Object.fromEntries(
      Object.entries(event.pathParameters ?? {}).map(([k, v]) => {
        const val = decodeURIComponent(v ?? '');
        if (!/^[a-z0-9]{1,40}$/i.test(val)) throw new HttpError(400, `Invalid ${k}`, 'invalid');
        return [k, val];
      }),
    );
    return await fn(userId, event, params);
  } catch (err: any) {
    if (err instanceof HttpError) return json(err.status, { error: err.code, message: err.message });
    const name = err?.name ?? 'Error';
    log('error', 'unhandled', { route, name, message: String(err?.message ?? err).slice(0, 300) });
    if (name === 'ThrottlingException' || name === 'TooManyRequestsException')
      return json(429, { error: 'busy', message: 'Lots of people are taking a moment right now. Please try again shortly.' });
    if (name === 'AccessDeniedException' && route.startsWith('POST /chat'))
      return json(503, { error: 'ai_unavailable', message: 'The companion is not available yet. Bedrock model access may need enabling.' });
    return json(500, { error: 'server', message: 'Something went wrong on our side. Please try again.' });
  }
}
