import { z } from 'zod';
import { LANGUAGE_CODES } from './lib/languages.js';

const shortText = (max: number) => z.string().trim().max(max);

export const ProfileUpdate = z
  .object({
    name: shortText(50).optional(),
    ageRange: z.enum(['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+']).optional(),
    guardianAcknowledged: z.boolean().optional(),
    language: z.enum(LANGUAGE_CODES).optional(),
    interactionStyle: z.enum(['gentle', 'cheerful', 'direct']).optional(),
    routines: z.array(shortText(40)).max(8).optional(),
    interests: z.array(shortText(40)).max(8).optional(),
    intentions: z.array(shortText(80)).max(6).optional(),
    dailyMinutes: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]).optional(),
    accessibility: z
      .object({
        reducedMotion: z.boolean().optional(),
        largerText: z.boolean().optional(),
        highContrast: z.boolean().optional(),
        captionsForVoice: z.boolean().optional(),
      })
      .optional(),
    voice: z
      .object({
        style: z.enum(['calm', 'bright']).optional(),
        rate: z.number().min(70).max(130).optional(),
        autoplay: z.boolean().optional(),
      })
      .optional(),
    onboardingStep: z.number().int().min(0).max(50).optional(),
    onboardingComplete: z.boolean().optional(),
    firstConversationId: shortText(40).optional(),
  })
  .strict();

// 16 kHz * 2 bytes * 90 s = 2.88 MB raw, ~3.84 MB base64.
export const TranscribeBody = z.object({
  audio: z.string().min(100).max(3_900_000),
  language: z.enum(LANGUAGE_CODES).optional(),
});

export const ChatBody = z.object({
  conversationId: shortText(40).optional(),
  message: z.string().trim().min(1).max(4000),
  source: z.enum(['voice', 'text']).default('text'),
  speak: z.boolean().default(false),
});

export const SpeakBody = z.object({ text: z.string().trim().min(1).max(2900) });

export const SummariseBody = z
  .object({ conversationId: shortText(40).optional(), text: z.string().trim().max(12000).optional() })
  .refine((b) => b.conversationId || b.text, 'conversationId or text is required');

export const JournalCreate = z.object({
  title: shortText(120).min(1),
  body: z.string().trim().max(20000).default(''),
  kind: z.enum(['text', 'voice', 'conversation', 'gratitude', 'capsule']).default('text'),
  unlockAt: z.string().datetime().optional(),
  summary: shortText(2000).optional(),
  mood: z.enum(['bright', 'calm', 'mixed', 'heavy', 'tender']).optional(),
  tags: z.array(shortText(30)).max(10).optional(),
  conversationId: shortText(40).optional(),
  audioKey: shortText(200).optional(),
});

export const JournalUpdate = JournalCreate.omit({ kind: true, unlockAt: true }).partial().strict();

export const ActivityCreate = z.object({
  type: z.enum(['breathing', 'gratitude', 'reflection', 'habit', 'checkin', 'reframe']),
  durationSec: z.number().int().min(0).max(7200).optional(),
  detail: shortText(500).optional(),
});

export const ReframeBody = z.object({ thought: z.string().trim().min(3).max(2000) });
export const QuestPlanBody = z.object({ goal: z.string().trim().min(3).max(500) });
export const QuestCreate = z.object({
  title: shortText(80).min(1),
  goal: shortText(500).optional(),
  steps: z.array(z.object({ text: shortText(140).min(1), done: z.boolean().default(false) })).min(1).max(8),
});
export const QuestUpdate = z.object({ done: z.array(z.boolean()).max(8) }).strict();
