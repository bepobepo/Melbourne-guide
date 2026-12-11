import { sites } from './sites.js';
import { guideNarration } from './guides.js';
import { languages, languageByCode } from './languages.js';

export const TTS_SETTINGS = Object.freeze({
  modelId: 'inworld-tts-2',
  deliveryMode: 'CREATIVE',
  audioConfig: Object.freeze({ audioEncoding: 'MP3', speakingRate: 1 }),
});

// FNV-1a over UTF-8 gives the server and browser the same synchronous cache key.
function revisionFor(settings) {
  const bytes = new TextEncoder().encode(JSON.stringify(settings));
  let hash = 0xcbf29ce484222325n;
  for (const byte of bytes) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

export function getTrack(id, lang) {
  const language = languageByCode(lang);
  if (typeof id !== 'string' || !language?.voice) return null;
  let text;
  if (id.startsWith('site/')) {
    const site = sites.find(place => place.id === id.slice('site/'.length));
    if (!site) return null;
    text = [site.name[lang] + '.', site.history[lang], site.question[lang]].join('\n\n');
  } else {
    text = guideNarration(id, lang);
    if (!text) return null;
  }
  const voice = language.voice;
  const provider = voice.provider || 'inworld';
  // Keep the Inworld revision input unchanged so existing recordings stay cached.
  const revision = revisionFor(provider === 'elevenlabs'
    ? [text, voice.voiceId, voice.language, provider, voice.modelId || 'eleven_multilingual_v2']
    : [text, voice.voiceId, voice.language, TTS_SETTINGS]);
  return {
    id,
    lang,
    text,
    voiceId: voice.voiceId,
    language: voice.language,
    provider,
    modelId: voice.modelId || (provider === 'elevenlabs' ? 'eleven_multilingual_v2' : null),
    languageCode: voice.languageCode || null,
    revision,
  };
}

export function allTracks() {
  const ids = [...sites.map(site => 'site/' + site.id), 'history', 'transport'];
  return ids.flatMap(id => languages.map(language => getTrack(id, language.code)));
}

export function assetPath(track) {
  return './audio/' + track.id.replaceAll('/', '-') + '-' + track.lang + '-' + track.revision + '.mp3';
}
