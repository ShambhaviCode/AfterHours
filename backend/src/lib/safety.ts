/**
 * Lightweight, conservative safety screen that runs on every user message *before*
 * the model sees it. It does not diagnose anything; it decides whether to show
 * real-world support resources alongside the companion's reply, and it tightens the
 * system prompt for that turn.
 */
const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill|hurt|harm|cut)(ing)?\s+(my\s?self|myself)\b/i,
  /\bsuicid(e|al)\b/i,
  /\b(end|take)\s+(my|my own)\s+life\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+alive|exist)\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\bself[-\s]?harm\b/i,
  /\boverdose\b/i,
  /\b(better\s+off\s+dead|better\s+off\s+without\s+me)\b/i,
  /\bmarna\s+chahta|marna\s+chahti|khudkushi|aatmahatya\b/i,
  /\bquiero\s+morir|suicidarme\b/i,
  /\bje\s+veux\s+mourir\b/i,
];

const DANGER_FROM_OTHERS: RegExp[] = [
  /\b(he|she|they|someone)\s+(hits|hit|beats|abuses|hurts)\s+me\b/i,
  /\b(being|been)\s+(abused|hit|beaten)\b/i,
  /\bnot\s+safe\s+at\s+home\b/i,
];

export interface SupportResource {
  label: string;
  detail: string;
  href?: string;
}

export interface SafetyResult {
  level: 'none' | 'support';
  resources?: SupportResource[];
}

export function screenMessage(text: string): SafetyResult {
  const hit = CRISIS_PATTERNS.some((r) => r.test(text)) || DANGER_FROM_OTHERS.some((r) => r.test(text));
  if (!hit) return { level: 'none' };
  return { level: 'support', resources: supportResources() };
}

export function supportResources(): SupportResource[] {
  return [
    { label: 'In immediate danger?', detail: 'Call your local emergency number now (112 in India and the EU, 911 in the US).' },
    { label: 'India — Tele-MANAS', detail: 'Free, 24/7 mental health support: call 14416', href: 'tel:14416' },
    { label: 'US — 988 Lifeline', detail: 'Call or text 988, any time', href: 'tel:988' },
    { label: 'UK & Ireland — Samaritans', detail: 'Call 116 123, any time', href: 'tel:116123' },
    { label: 'Elsewhere', detail: 'Find a free helpline in your country at findahelpline.com', href: 'https://findahelpline.com' },
  ];
}

export type AgeBand = 'teen' | 'adult' | 'unknown';

export function ageBandOf(ageRange: string | undefined): AgeBand {
  if (!ageRange) return 'unknown';
  if (ageRange === '13-17') return 'teen';
  return 'adult';
}
