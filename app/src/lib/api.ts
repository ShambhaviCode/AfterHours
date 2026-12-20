import { getConfig, isDemo } from './config';
import { idToken } from './auth';
import { demoRequest } from './demo';

export type Mood = 'bright' | 'calm' | 'mixed' | 'heavy' | 'tender';

export interface Profile {
  name?: string;
  ageRange?: string;
  guardianAcknowledged?: boolean;
  teenMode?: boolean;
  language?: string;
  interactionStyle?: 'gentle' | 'cheerful' | 'direct';
  routines?: string[];
  interests?: string[];
  intentions?: string[];
  dailyMinutes?: number;
  accessibility?: { reducedMotion?: boolean; largerText?: boolean; highContrast?: boolean; captionsForVoice?: boolean };
  voice?: { style?: 'calm' | 'bright'; rate?: number; autoplay?: boolean };
  onboardingStep?: number;
  onboardingComplete?: boolean;
  firstConversationId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  source?: 'voice' | 'text';
}

export interface SupportResource {
  label: string;
  detail: string;
  href?: string;
}

export interface ChatResponse {
  conversationId: string;
  message: ChatMessage;
  reply: ChatMessage;
  audio?: { mime: string; base64: string };
  safety?: { level: 'support'; resources: SupportResource[] };
}

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  kind: 'text' | 'voice' | 'conversation' | 'gratitude' | 'capsule';
  unlockAt?: string;
  locked?: boolean;
  hasAudio?: boolean;
  summary?: string;
  mood?: Mood;
  tags?: string[];
  conversationId?: string;
  audioKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  achievedAt?: string;
}

export interface Progress {
  totals: Record<string, number>;
  totalMoments: number;
  todayTasks: { checkin: boolean; reflection: boolean; breathing: boolean; talk: boolean };
  daysActiveThisMonth: number;
  breathingMinutes: number;
  milestones: Milestone[];
  moodCounts: Record<string, number>;
  recent: { id: string; type: string; createdAt: string; durationSec?: number }[];
}

export interface Quest {
  id: string;
  title: string;
  goal?: string;
  steps: { text: string; done: boolean }[];
  createdAt: string;
  completedAt?: string;
}
export interface Reframe {
  noticed: string;
  reframe: string;
  evidence: string;
  tinyStep: string;
  safety?: { level: 'support'; resources: SupportResource[] };
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (isDemo()) return demoRequest<T>(method, path, body);
  const token = await idToken();
  let res: Response;
  try {
    res = await fetch(`${getConfig().apiUrl}${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'We couldn’t reach AfterHours. Check your connection and try again.', 'network');
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new ApiError(res.status, data.message ?? `Request failed (${res.status})`, data.error);
  return data as T;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const api = {
  profile: () => request<{ profile: Profile; languages: { code: string; name: string }[] }>('GET', '/profile'),
  saveProfile: (patch: Partial<Profile>) => request<{ profile: Profile }>('PUT', '/profile', patch),
  transcribe: (audio: string, language?: string) => request<{ transcript: string }>('POST', '/transcribe', { audio, language }),
  chat: (message: string, opts: { conversationId?: string; source: 'voice' | 'text'; speak: boolean }) =>
    request<ChatResponse>('POST', '/chat', { message, ...opts }),
  speak: (text: string) => request<{ audio: { mime: string; base64: string } }>('POST', '/speak', { text }),
  summarise: (input: { conversationId?: string; text?: string }) => request<{ title: string; summary: string; mood: Mood }>('POST', '/reflections/summarize', input),
  reframe: (thought: string) => request<Reframe>('POST', '/reframe', { thought }),
  planQuest: (goal: string) => request<{ title: string; steps: string[]; safety?: Reframe['safety'] }>('POST', '/quests/plan', { goal }),
  quests: () => request<{ items: Quest[] }>('GET', '/quests'),
  createQuest: (q: { title: string; goal?: string; steps: { text: string }[] }) => request<{ item: Quest }>('POST', '/quests', q),
  updateQuest: (id: string, done: boolean[]) => request<{ item: Quest }>('PUT', `/quests/${id}`, { done }),
  deleteQuest: (id: string) => request<{ deleted: boolean }>('DELETE', `/quests/${id}`),
  weeklyInsight: () => request<{ headline: string; insight: string; tinyStep: string; empty?: boolean }>('POST', '/insights/weekly'),
  dailyPrompt: () => request<{ date: string; prompt: string; source: string }>('GET', '/prompt/daily'),
  conversations: () => request<{ items: Conversation[] }>('GET', '/conversations'),
  conversation: (id: string) => request<{ conversation: Conversation; messages: ChatMessage[] }>('GET', `/conversations/${id}`),
  deleteConversation: (id: string) => request<{ deleted: boolean }>('DELETE', `/conversations/${id}`),
  journal: () => request<{ items: JournalEntry[] }>('GET', '/journal'),
  createJournal: (e: Partial<JournalEntry>) => request<{ item: JournalEntry }>('POST', '/journal', e),
  updateJournal: (id: string, e: Partial<JournalEntry>) => request<{ item: JournalEntry }>('PUT', `/journal/${id}`, e),
  deleteJournal: (id: string) => request<{ deleted: boolean }>('DELETE', `/journal/${id}`),
  journalAudio: (id: string) => request<{ url: string }>('GET', `/journal/${id}/audio`),
  audioUploadTarget: () => request<{ key: string; url: string; fields: Record<string, string> }>('POST', '/journal/audio-upload'),
  activity: (type: 'breathing' | 'gratitude' | 'reflection' | 'habit' | 'checkin' | 'reframe', extra: { durationSec?: number; detail?: string } = {}) =>
    request<{ item: unknown }>('POST', '/activities', { type, ...extra }),
  progress: () => request<Progress>('GET', `/progress?today=${today()}`),
  deleteData: () => request<{ deleted: unknown }>('DELETE', '/data'),
  deleteAccount: () => request<{ deleted: boolean }>('DELETE', '/account'),
};

/** Upload a user-approved WAV straight to the private S3 bucket with a presigned POST. */
export async function uploadAudio(wav: Blob): Promise<string | undefined> {
  if (isDemo()) return undefined;
  const target = await api.audioUploadTarget();
  const form = new FormData();
  Object.entries(target.fields).forEach(([k, v]) => form.append(k, v));
  form.append('file', wav);
  const res = await fetch(target.url, { method: 'POST', body: form });
  if (!res.ok) throw new ApiError(res.status, 'Saving the recording failed. Your words were still saved.');
  return target.key;
}
