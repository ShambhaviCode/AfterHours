/**
 * Languages AfterHours supports end to end: Amazon Transcribe streaming (speech in),
 * the AI companion (text), and Amazon Polly neural voices (speech out).
 */
export interface LanguageInfo {
  code: string;
  name: string;
  voices: { calm: string; bright: string };
}

export const LANGUAGES: Record<string, LanguageInfo> = {
  'en-US': { code: 'en-US', name: 'English (US)', voices: { calm: 'Joanna', bright: 'Matthew' } },
  'en-GB': { code: 'en-GB', name: 'English (UK)', voices: { calm: 'Amy', bright: 'Brian' } },
  'en-IN': { code: 'en-IN', name: 'English (India)', voices: { calm: 'Kajal', bright: 'Kajal' } },
  'hi-IN': { code: 'hi-IN', name: 'Hindi', voices: { calm: 'Kajal', bright: 'Kajal' } },
  'es-US': { code: 'es-US', name: 'Spanish (US)', voices: { calm: 'Lupe', bright: 'Pedro' } },
  'fr-FR': { code: 'fr-FR', name: 'French', voices: { calm: 'Lea', bright: 'Remi' } },
  'de-DE': { code: 'de-DE', name: 'German', voices: { calm: 'Vicki', bright: 'Daniel' } },
  'pt-BR': { code: 'pt-BR', name: 'Portuguese (Brazil)', voices: { calm: 'Camila', bright: 'Thiago' } },
  'ja-JP': { code: 'ja-JP', name: 'Japanese', voices: { calm: 'Kazuha', bright: 'Takumi' } },
};

export const LANGUAGE_CODES = Object.keys(LANGUAGES) as [string, ...string[]];

export function languageOf(code: string | undefined): LanguageInfo {
  return LANGUAGES[code ?? ''] ?? LANGUAGES['en-US'];
}
