import { Readable } from 'node:stream';
import { completeMp3, joinMp3 } from '../mp3.js';

const ENDPOINT = 'https://api.elevenlabs.io/v1/text-to-speech/';
const DEFAULT_MODEL = 'eleven_multilingual_v2';
const PART_LIMIT = 8000;
const MAX_TEXT = 40000;
const MAX_AUDIO_BYTES = 16 * 1024 * 1024;

/** Deliberately contains no provider response, request text, or credentials. */
export class ElevenLabsError extends Error {
  constructor(code) {
    super(code);
    this.name = 'ElevenLabsError';
    this.code = code;
  }
}

// Prefer a paragraph or sentence boundary so a long history chapter stays one
// recording without exceeding the provider's per-request text limit.
function splitNarration(text) {
  const parts = [];
  let remaining = text.trim();
  while (remaining.length > PART_LIMIT) {
    const window = remaining.slice(0, PART_LIMIT + 1);
    const matches = pattern => [...window.matchAll(pattern)].map(match => match.index + match[0].trimEnd().length)
      .filter(index => index > 0 && index <= PART_LIMIT).at(-1);
    const paragraph = matches(/\n\s*\n/g);
    let end = paragraph >= PART_LIMIT / 2 ? paragraph :
      matches(/[.!?…][»”"')]*\s+/gu) || paragraph || matches(/\s+/gu) || PART_LIMIT;
    if (/[\uD800-\uDBFF]/u.test(remaining[end - 1])) end--;
    parts.push(remaining.slice(0, end).trimEnd());
    remaining = remaining.slice(end).trimStart();
  }
  if (remaining) parts.push(remaining);
  return parts;
}

async function synthesizePart(track, apiKey, text, options) {
  const modelId = track.modelId || DEFAULT_MODEL;
  const body = { text, model_id: modelId };
  // language_code is rejected by eleven_multilingual_v2. Send it only for a model that accepts it.
  if (track.languageCode && modelId !== DEFAULT_MODEL) body.language_code = track.languageCode;
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 120000;
  const signal = options.signal ?? AbortSignal.timeout(timeoutMs);
  const response = await fetchImpl(ENDPOINT + encodeURIComponent(track.voiceId) + '?output_format=mp3_44100_128', {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify(body),
    signal,
    redirect: 'error',
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new ElevenLabsError(response.status === 429 ? 'provider_rate_limited' : 'provider_unavailable');
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_AUDIO_BYTES || !completeMp3(bytes)) throw new ElevenLabsError('invalid_audio');
  return bytes;
}

/**
 * Return one MP3 stream for a guide track. Callers must read it to completion
 * before publishing the file. `fetch` is injectable for tests. This does not
 * run unless a published language sets voice.provider to "elevenlabs".
 */
export async function synthesizeElevenLabs(track, apiKey, options = {}) {
  if (typeof apiKey !== 'string' || !apiKey.trim() || /[\r\n]/.test(apiKey)) {
    throw new ElevenLabsError('voice_not_configured');
  }
  if (!track || typeof track.text !== 'string' || !track.text.trim() || track.text.length > MAX_TEXT
      || typeof track.voiceId !== 'string' || !/^[A-Za-z0-9]{8,64}$/.test(track.voiceId)) {
    throw new ElevenLabsError('invalid_track');
  }
  if (track.languageCode && !/^[a-z]{2,3}$/.test(track.languageCode)) {
    throw new ElevenLabsError('invalid_track');
  }
  const parts = splitNarration(track.text);
  const encoded = [];
  let total = 0;
  for (const text of parts) {
    const bytes = await synthesizePart(track, apiKey, text, options);
    total += bytes.length;
    if (total > MAX_AUDIO_BYTES) throw new ElevenLabsError('provider_response_too_large');
    encoded.push(bytes);
  }
  const audio = Buffer.from(encoded.length === 1 ? encoded[0] : joinMp3(encoded));
  if (audio.length > MAX_AUDIO_BYTES || !completeMp3(audio)) throw new ElevenLabsError('invalid_audio');
  // One chunk. Readable.from(buffer) would iterate individual bytes.
  return Readable.from([audio]);
}
