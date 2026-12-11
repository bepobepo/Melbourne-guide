// Published languages. The switcher, static pages, hreflang links and narration
// all read this list. English and Russian use the existing Inworld voices.
// The other languages are text-first: their voiceId values are placeholders.
// Replace each voiceId with a real ElevenLabs voice before npm run voice:generate.
// That command is not run unless ELEVENLABS_API_KEY is set, and it spends credit.

export const languages = Object.freeze([
  Object.freeze({
    code: 'en',
    htmlLang: 'en',
    locale: 'en-AU',
    ogLocale: 'en_AU',
    guideHeading: '#### English',
    labelHeading: 'English',
    shortKey: 'language.en',
    nameKey: 'language.english',
    xDefault: true,
    voice: Object.freeze({ provider: 'inworld', voiceId: 'Jarrah', language: 'en-AU' }),
  }),
  Object.freeze({
    code: 'ru',
    htmlLang: 'ru',
    locale: 'ru-RU',
    ogLocale: 'ru_RU',
    guideHeading: '#### Русский',
    labelHeading: 'Русский',
    shortKey: 'language.ru',
    nameKey: 'language.russian',
    voice: Object.freeze({ provider: 'inworld', voiceId: 'Polina', language: 'ru-RU' }),
  }),
  Object.freeze({
    code: 'zh-hans',
    htmlLang: 'zh-Hans',
    locale: 'zh-Hans',
    ogLocale: 'zh_CN',
    guideHeading: '#### 简体中文',
    labelHeading: '简体中文',
    shortKey: 'language.zh-hans',
    nameKey: 'language.zhHans',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeZhHansVoice', language: 'zh' }),
  }),
  Object.freeze({
    code: 'zh-hant',
    htmlLang: 'zh-Hant',
    locale: 'zh-Hant',
    ogLocale: 'zh_TW',
    guideHeading: '#### 繁體中文',
    labelHeading: '繁體中文',
    shortKey: 'language.zh-hant',
    nameKey: 'language.zhHant',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeZhHantVoice', language: 'zh' }),
  }),
  Object.freeze({
    code: 'ja',
    htmlLang: 'ja',
    locale: 'ja-JP',
    ogLocale: 'ja_JP',
    guideHeading: '#### 日本語',
    labelHeading: '日本語',
    shortKey: 'language.ja',
    nameKey: 'language.japanese',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeJapaneseVoice', language: 'ja' }),
  }),
  Object.freeze({
    code: 'ko',
    htmlLang: 'ko',
    locale: 'ko-KR',
    ogLocale: 'ko_KR',
    guideHeading: '#### 한국어',
    labelHeading: '한국어',
    shortKey: 'language.ko',
    nameKey: 'language.korean',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeKoreanVoice01', language: 'ko' }),
  }),
  Object.freeze({
    code: 'vi',
    htmlLang: 'vi',
    locale: 'vi-VN',
    ogLocale: 'vi_VN',
    guideHeading: '#### Tiếng Việt',
    labelHeading: 'Tiếng Việt',
    shortKey: 'language.vi',
    nameKey: 'language.vietnamese',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeVietnamVoice', language: 'vi' }),
  }),
  Object.freeze({
    code: 'id',
    htmlLang: 'id',
    locale: 'id-ID',
    ogLocale: 'id_ID',
    guideHeading: '#### Bahasa Indonesia',
    labelHeading: 'Bahasa Indonesia',
    shortKey: 'language.id',
    nameKey: 'language.indonesian',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeIndoVoice0001', language: 'id' }),
  }),
  Object.freeze({
    code: 'hi',
    htmlLang: 'hi',
    locale: 'hi-IN',
    ogLocale: 'hi_IN',
    guideHeading: '#### हिन्दी',
    labelHeading: 'हिन्दी',
    shortKey: 'language.hi',
    nameKey: 'language.hindi',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeHindiVoice001', language: 'hi' }),
  }),
  Object.freeze({
    code: 'es',
    htmlLang: 'es',
    locale: 'es-ES',
    ogLocale: 'es_ES',
    guideHeading: '#### Español',
    labelHeading: 'Español',
    shortKey: 'language.es',
    nameKey: 'language.spanish',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeSpanishVoice1', language: 'es' }),
  }),
  Object.freeze({
    code: 'fr',
    htmlLang: 'fr',
    locale: 'fr-FR',
    ogLocale: 'fr_FR',
    guideHeading: '#### Français',
    labelHeading: 'Français',
    shortKey: 'language.fr',
    nameKey: 'language.french',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeFrenchVoice001', language: 'fr' }),
  }),
  Object.freeze({
    code: 'de',
    htmlLang: 'de',
    locale: 'de-DE',
    ogLocale: 'de_DE',
    guideHeading: '#### Deutsch',
    labelHeading: 'Deutsch',
    shortKey: 'language.de',
    nameKey: 'language.german',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeGermanVoice001', language: 'de' }),
  }),
  Object.freeze({
    code: 'it',
    htmlLang: 'it',
    locale: 'it-IT',
    ogLocale: 'it_IT',
    guideHeading: '#### Italiano',
    labelHeading: 'Italiano',
    shortKey: 'language.it',
    nameKey: 'language.italian',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ReplaceMeItalianVoice01', language: 'it' }),
  }),
]);

export const languageCodes = languages.map(language => language.code);

export function languageByCode(code) {
  return languages.find(language => language.code === code) || null;
}

export function defaultLanguage() {
  return languages.find(language => language.xDefault) || languages[0];
}

// An explicit ?lang= value wins over the saved preference. Unsupported values
// are ignored. The visitor's location and browser language are not consulted.
export function resolveLanguage(queryValue, storedValue) {
  if (languageByCode(queryValue)) return queryValue;
  if (languageByCode(storedValue)) return storedValue;
  return defaultLanguage().code;
}
