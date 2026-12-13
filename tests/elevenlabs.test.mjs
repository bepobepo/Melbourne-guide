import test from 'node:test';
import assert from 'node:assert/strict';
import { ElevenLabsError, synthesizeElevenLabs } from '../backend/elevenlabs.js';
import { completeMp3 } from '../mp3.js';
import { languages } from '../languages.js';
import { getTrack } from '../voice-tracks.js';

const chosenVoices = {
  'zh-hans': ['MI36FIkp9wRP7cpWKPTl', 'zh'],
  'zh-hant': ['9lHjugDhwqoxA5MhX0az', 'zh'],
  ja: ['3JDquces8E8bkmvbh6Bc', 'ja'],
  ko: ['ZJCNdZEjYwkOElxugmW2', 'ko'],
  vi: ['qByVAGjXwGlkcRDJoiHg', 'vi'],
  id: ['plgKUYgnlZ1DCNh54DwJ', 'id'],
  hi: ['zT03pEAEi0VHKciJODfn', 'hi'],
  es: ['Y4HwpMNrBWN5dFKi5Lw8', 'es'],
  fr: ['aQROLel5sQbj1vuIVi6B', 'fr'],
  de: ['FTNCalFNG5bRnkkaP5Ug', 'de'],
  it: ['gfKKsLN1k0oYYN9n2dXX', 'it'],
  he: ['ZiofZHcEBTn5sRySe5h8', 'he'],
  ar: ['R6nda3uM038xEEKi7GFl', 'ar'],
};

function frame() {
  const bytes = Buffer.alloc(417);
  bytes.set([0xff, 0xfb, 0x90, 0x64]);
  return bytes;
}

async function read(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

test('published ElevenLabs languages use eleven_v4 and the chosen voices', () => {
  for (const [code, [voiceId, languageCode]] of Object.entries(chosenVoices)) {
    const language = languages.find(item => item.code === code);
    const track = getTrack('site/flinders', code);
    assert.equal(language.voice.provider, 'elevenlabs');
    assert.equal(language.voice.voiceId, voiceId);
    assert.equal(track.voiceId, voiceId);
    assert.equal(track.modelId, 'eleven_v4');
    assert.equal(track.languageCode, languageCode);
  }
  assert.equal(getTrack('site/flinders', 'en').voiceId, 'Jarrah');
  assert.equal(getTrack('site/flinders', 'ru').voiceId, 'Polina');
});

test('the default ElevenLabs model is eleven_v4 and sends language_code', async () => {
  let body;
  const stream = await synthesizeElevenLabs({
    text: 'Walk together through the gardens.',
    voiceId: 'ABCDEFGH12345678',
    languageCode: 'zh',
  }, 'test-key', {
    fetch: async (url, options) => {
      body = JSON.parse(options.body);
      return new Response(frame(), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    },
  });
  assert.ok(completeMp3(await read(stream)));
  assert.equal(body.model_id, 'eleven_v4');
  assert.equal(body.language_code, 'zh');
});

test('an ElevenLabs track is one MP3 and does not send language_code to multilingual v2', async () => {
  const requests = [];
  const stream = await synthesizeElevenLabs({
    text: 'Walk together through the gardens.',
    voiceId: 'ABCDEFGH12345678',
    modelId: 'eleven_multilingual_v2',
    languageCode: 'ja',
  }, 'test-key', {
    fetch: async (url, options) => {
      requests.push({ url, options, body: JSON.parse(options.body) });
      return new Response(frame(), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    },
  });
  assert.ok(completeMp3(await read(stream)));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].options.headers['xi-api-key'], 'test-key');
  assert.equal(new URL(requests[0].url).searchParams.get('output_format'), 'mp3_44100_128');
  assert.equal(requests[0].body.model_id, 'eleven_multilingual_v2');
  assert.equal(requests[0].body.language_code, undefined);
  assert.equal(requests[0].options.redirect, 'error');
});

test('a model that accepts language_code receives it, and long text is joined', async () => {
  const requests = [];
  const text = ('Один абзац. '.repeat(500)).trim() + '\n\n' + ('Второй абзац. '.repeat(500)).trim();
  assert.ok(text.length > 8000);
  const stream = await synthesizeElevenLabs({
    text,
    voiceId: 'ABCDEFGH12345678',
    modelId: 'eleven_v4',
    languageCode: 'ru',
  }, 'test-key', {
    fetch: async (url, options) => {
      const body = JSON.parse(options.body);
      requests.push(body);
      assert.equal(body.language_code, 'ru');
      assert.equal(body.model_id, 'eleven_v4');
      return new Response(frame(), { status: 200, headers: { 'content-type': 'audio/mpeg' } });
    },
  });
  assert.ok(completeMp3(await read(stream)));
  assert.equal(requests.length, 2);
  assert.equal(requests.map(body => body.text).join('\n\n'), text);
});

test('a provider failure does not reveal the key or the response body', async () => {
  await assert.rejects(synthesizeElevenLabs({
    text: 'Hello from the guide.',
    voiceId: 'ABCDEFGH12345678',
  }, 'super-secret-key', {
    fetch: async () => new Response(JSON.stringify({ detail: 'super-secret-key and the narration' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    }),
  }), error => error instanceof ElevenLabsError
    && error.code === 'provider_unavailable'
    && !String(error.message).includes('super-secret-key')
    && !String(error.message).includes('narration'));
});

test('a non-MP3 body and an unsafe voice id are refused', async () => {
  await assert.rejects(synthesizeElevenLabs({
    text: 'Hello from the guide.',
    voiceId: 'ABCDEFGH12345678',
  }, 'test-key', {
    fetch: async () => new Response('not audio', { status: 200, headers: { 'content-type': 'audio/mpeg' } }),
  }), error => error instanceof ElevenLabsError && error.code === 'invalid_audio' && !error.message.includes('not audio'));
  await assert.rejects(
    synthesizeElevenLabs({ text: 'Hello.', voiceId: '../secret' }, 'test-key', { fetch: () => { throw new Error('called'); } }),
    error => error instanceof ElevenLabsError && error.code === 'invalid_track');
});
