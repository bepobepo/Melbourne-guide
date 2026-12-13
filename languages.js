// Published languages. The switcher, static pages, hreflang links and narration
// all read this list. English and Russian use the existing Inworld voices.
// The other languages use ElevenLabs eleven_v4 with the voice IDs below.
// npm run voice:generate records them only when ELEVENLABS_API_KEY is set, and that spends credit.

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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'MI36FIkp9wRP7cpWKPTl', language: 'zh', languageCode: 'zh' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: '9lHjugDhwqoxA5MhX0az', language: 'zh', languageCode: 'zh' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: '3JDquces8E8bkmvbh6Bc', language: 'ja', languageCode: 'ja' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ZJCNdZEjYwkOElxugmW2', language: 'ko', languageCode: 'ko' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'qByVAGjXwGlkcRDJoiHg', language: 'vi', languageCode: 'vi' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'plgKUYgnlZ1DCNh54DwJ', language: 'id', languageCode: 'id' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'zT03pEAEi0VHKciJODfn', language: 'hi', languageCode: 'hi' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'Y4HwpMNrBWN5dFKi5Lw8', language: 'es', languageCode: 'es' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'aQROLel5sQbj1vuIVi6B', language: 'fr', languageCode: 'fr' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'FTNCalFNG5bRnkkaP5Ug', language: 'de', languageCode: 'de' }),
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
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'gfKKsLN1k0oYYN9n2dXX', language: 'it', languageCode: 'it' }),
  }),
  Object.freeze({
    code: 'he',
    htmlLang: 'he',
    locale: 'he-IL',
    ogLocale: 'he_IL',
    guideHeading: '#### עברית',
    labelHeading: 'עברית',
    shortKey: 'language.he',
    nameKey: 'language.hebrew',
    dir: 'rtl',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'ZiofZHcEBTn5sRySe5h8', language: 'he', languageCode: 'he' }),
  }),
  Object.freeze({
    code: 'ar',
    htmlLang: 'ar',
    locale: 'ar',
    ogLocale: 'ar_AR',
    guideHeading: '#### العربية',
    labelHeading: 'العربية',
    shortKey: 'language.ar',
    nameKey: 'language.arabic',
    dir: 'rtl',
    voice: Object.freeze({ provider: 'elevenlabs', voiceId: 'R6nda3uM038xEEKi7GFl', language: 'ar', languageCode: 'ar' }),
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
