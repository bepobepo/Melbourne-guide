import {text} from './guide-copy.js';
import { completeMp3 } from './mp3.js';
import { getTrack, assetPath } from './voice-tracks.js';
import { voiceEndpoint } from './voice-config.js';
import { languageByCode } from './languages.js';
import { audioSeconds, isAudioReady } from './audio-ready.js';
import { analytics, trackType } from './analytics.js';
import { audioSession } from './partners.js';

const cacheName = 'melbourne-field-guide-audio-v1';
let disposeCurrent;

export function stopVoice() {
  disposeCurrent?.();
  disposeCurrent = undefined;
}

function abortIfStopped(signal) {
  if (signal.aborted) throw new DOMException('Playback stopped', 'AbortError');
}

async function validatedBlob(blob) {
  if (!completeMp3(new Uint8Array(await blob.arrayBuffer()))) throw new Error('Invalid MP3');
  return blob;
}

// Wait for one MediaSource operation. Remove listeners also on navigation,
// unsupported MSE implementations and synchronous appendBuffer failures.
function mediaStep(target, event, signal, start) {
  return new Promise((resolve, reject) => {
    const finish = failure => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stopped);
      target.removeEventListener(event, done);
      target.removeEventListener('error', failed);
      target.removeEventListener('abort', failed);
      if (failure) reject(failure); else resolve();
    };
    const done = () => finish();
    const failed = () => finish(new Error('Media buffer unavailable'));
    const stopped = () => finish(new DOMException('Playback stopped', 'AbortError'));
    const timer = setTimeout(failed, 4000);
    signal.addEventListener('abort', stopped, { once: true });
    target.addEventListener(event, done, { once: true });
    target.addEventListener('error', failed, { once: true });
    target.addEventListener('abort', failed, { once: true });
    try {
      abortIfStopped(signal);
      start();
    } catch (err) { finish(err); }
  });
}

// The optional worker synthesizes with Inworld. ElevenLabs languages are static MP3s.
function usesWorker(track) {
  return Boolean(voiceEndpoint) && track.provider !== 'elevenlabs';
}

function recordingURL(track) {
  if (!usesWorker(track)) return new URL(assetPath(track), import.meta.url);
  const url = new URL(voiceEndpoint, document.baseURI);
  url.searchParams.set('id', track.id);
  url.searchParams.set('lang', track.lang);
  return url;
}

async function download(track, signal, player) {
  const response = await fetch(recordingURL(track), { signal, credentials: 'omit', cache: 'no-store' });
  if (response.status !== 200) {
    const err = new Error('Recording request failed');
    if (response.status === 404 || response.status === 410) err.messageKey = 'missing';
    if (response.status === 503 && response.headers.get('content-type')?.includes('application/json')) {
      const reason = await response.json().catch(() => null);
      if (reason?.error === 'voice_not_configured') err.messageKey = 'unconfigured';
    }
    throw err;
  }
  // A cached app shell can briefly use an older catalogue than the Worker.
  const etag = response.headers.get('etag');
  if (usesWorker(track) && etag && etag !== '"' + track.revision + '"') {
    const err = new Error('Narration revisions differ');
    err.messageKey = 'changed';
    throw err;
  }
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type && !['audio/mpeg', 'audio/mp3', 'application/octet-stream'].includes(type)) {
    throw new Error('Expected an MP3 response');
  }
  if (!response.body || !window.MediaSource?.isTypeSupported('audio/mpeg')) {
    return { blob: await validatedBlob(new Blob([await response.blob()], { type: 'audio/mpeg' })), streaming: false };
  }

  // Keep the bytes from the same request for offline use and for browsers
  // that advertise MSE but cannot append this particular recording.
  let source = new MediaSource();
  let buffer;
  try {
    await mediaStep(source, 'sourceopen', signal, () => player.setSource(source));
    buffer = source.addSourceBuffer('audio/mpeg');
  } catch {
    abortIfStopped(signal);
    source = null;
  }

  const chunks = [];
  const reader = response.body.getReader();
  let started = false;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    abortIfStopped(signal);
    chunks.push(value);
    if (source) {
      try {
        await mediaStep(buffer, 'updateend', signal, () => buffer.appendBuffer(value));
        if (!started && buffer.buffered.length) {
          started = true;
          player.start(true);
        }
      } catch {
        abortIfStopped(signal);
        source = null;
      }
    }
  }
  const blob = await validatedBlob(new Blob(chunks, { type: 'audio/mpeg' }));
  abortIfStopped(signal);
  if (source) {
    try { source.endOfStream(); } catch { source = null; }
  }
  return { blob, streaming: Boolean(source && started) };
}

export function mountVoice(container, { id, lang, placement = 'app' }) {
  stopVoice();
  const word = key => text('ui.voice.' + key, lang);
  const root = document.createElement('section');
  root.className = 'voice-player';
  root.setAttribute('aria-label', word('listen'));
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = word('listen');
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload = 'auto';
  audio.hidden = true;
  audio.setAttribute('aria-label', word('listen'));
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  root.append(button, audio, status);
  container.replaceChildren(root);

  const track = getTrack(id, lang);
  let clickedAt;
  let observer;
  let controller;
  let objectURL;
  let autoplayBlocked = false;
  const resetSource = () => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = undefined;
  };
  disposeCurrent = () => {
    observer?.disconnect();
    clickedAt = undefined;
    controller?.abort();
    resetSource();
    root.remove();
  };
  // Missing ElevenLabs files are skipped here so the map and text stay usable
  // and the browser is not asked for a recording that was never generated.
  if (!track || !isAudioReady(track)) {
    button.hidden = true;
    status.textContent = word('missing');
    return;
  }

  const type = trackType(id);
  const seconds = audioSeconds[id + '/' + lang];
  const language = text('ui.' + languageByCode(lang).nameKey, lang);
  const time = seconds ? ' · \u2066' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') + '\u2069' : '';
  const label = key => word(key) + ' · ' + language + time;
  button.textContent = label('listen');
  audio.setAttribute('aria-label', label('listen'));
  const report = (event, reason) => analytics.audioDiagnostic(event, {
    track_id: id, track_type: type, lang, placement, reason,
    load_ms: clickedAt == null ? undefined : performance.now() - clickedAt,
  });
  if (analytics.enabled && typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(entries => {
      if (button.isConnected && entries.some(entry => entry.intersectionRatio >= 0.5)) {
        observer.disconnect();
        report('audio_visible');
      }
    }, { threshold: 0.5 });
    observer.observe(button);
  }
  audio.addEventListener('playing', () => {
    if (clickedAt == null) return;
    report('audio_playing');
    clickedAt = undefined;
  });
  let listening = false;
  function fail(reason) {
    if (!controller || controller.signal.aborted) return;
    report('audio_error', reason);
    clickedAt = undefined;
    controller.abort();
    listening = false;
    resetSource();
    audio.hidden = true;
    status.textContent = word(['offline','missing','unconfigured','changed'].includes(reason) ? reason : 'error');
    button.textContent = label('retry');
    button.hidden = false;
    button.disabled = false;
  }
  audio.addEventListener('error', () => {
    if (audio.error && audio.hasAttribute('src')) fail('media');
  });
  const durationSec = () => Number.isFinite(audio.duration) ? Math.round(audio.duration) : null;
  const percentListened = () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round(audio.currentTime / audio.duration * 100)));
  };
  audio.addEventListener('play', () => {
    if (listening && audio.currentTime >= 0.3) return;
    listening = true;
    audioSession.note(id);
    analytics.audioStarted({ track_id: id, track_type: type, lang, duration_sec: durationSec() });
  });
  audio.addEventListener('timeupdate', () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
    analytics.audioProgress({
      track_id: id, track_type: type, lang,
      percent: audio.currentTime / audio.duration * 100,
    });
  });
  audio.addEventListener('ended', () => {
    analytics.audioProgress({ track_id: id, track_type: type, lang, percent: 100 });
  });
  audio.addEventListener('pause', () => {
    if (!listening || audio.ended) return;
    analytics.audioPaused({
      track_id: id, track_type: type, lang, percent_listened: percentListened(),
    });
  });

  const setSource = source => {
    resetSource();
    objectURL = URL.createObjectURL(source);
    audio.src = objectURL;
    audio.load();
  };
  async function play(signal, streaming = false) {
    abortIfStopped(signal);
    const moveFocus = document.activeElement === button;
    audio.hidden = false;
    button.hidden = true;
    if (moveFocus) audio.focus({ preventScroll: true });
    if (streaming) status.textContent = word('streaming');
    try { await audio.play(); }
    catch (err) {
      if (!signal.aborted && err.name === 'NotAllowedError') {
        report('audio_error', 'blocked');
        autoplayBlocked = true;
        status.textContent = word('tap');
      } else if (!signal.aborted) fail('playback');
    }
  }

  button.addEventListener('click', async () => {
    if (button.disabled) return;
    report('audio_clicked');
    clickedAt = performance.now();
    controller = new AbortController();
    const { signal } = controller;
    button.disabled = true;
    autoplayBlocked = false;
    status.textContent = word('loading');
    try {
      const cacheKey = new URL('./.voice-cache/' + encodeURIComponent(assetPath(track)), import.meta.url).href;
      let cache;
      let blob;
      try {
        cache = await window.caches?.open(cacheName);
        const saved = await cache?.match(cacheKey);
        if (saved) {
          try { blob = await validatedBlob(await saved.blob()); }
          catch { await cache.delete(cacheKey); }
        }
      } catch { /* Audio can still play when storage is unavailable. */ }
      abortIfStopped(signal);
      if (blob) {
        setSource(blob);
        status.textContent = word('saved');
        void play(signal);
        return;
      }
      const result = await download(track, signal, { setSource, start: streaming => void play(signal, streaming) });
      abortIfStopped(signal);
      if (!result.streaming) {
        setSource(result.blob);
        void play(signal);
      }
      let stored = false;
      if (cache) {
        try {
          await cache.put(cacheKey, new Response(result.blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
          stored = true;
        } catch { /* Saving is optional, playback remains available. */ }
      }
      if (!signal.aborted && !autoplayBlocked) status.textContent = stored ? word('saved') : word('ready');
    } catch (err) {
      if (signal.aborted) return;
      fail(!navigator.onLine ? 'offline' : err.messageKey || 'download');
    }
  });
}

export async function saveTrack(id, lang) {
  const track = getTrack(id, lang);
  if (!track || !isAudioReady(track)) throw new Error('Recording unavailable');
  const cache = await caches.open(cacheName);
  const key = new URL('./.voice-cache/' + encodeURIComponent(assetPath(track)), import.meta.url).href;
  if (await cache.match(key)) return;
  const response = await fetch(recordingURL(track), { credentials: 'omit', signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error('Recording unavailable');
  const blob = await validatedBlob(await response.blob());
  await cache.put(key, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
}
