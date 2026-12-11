// Published languages. The switcher, static pages, hreflang links and narration
// all read this list. Add a language here only in the same change as its
// GUIDE.md column, headings and voice. See RUNBOOK.md.
//
// Next planned codes, not published until their text and audio exist:
// zh-hans (html lang zh-Hans), zh-hant (zh-Hant), ja and ko.
// Those narrations are generated with ElevenLabs. Leaving a code out of this
// array keeps it off the site, the sitemap and the language switcher.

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
