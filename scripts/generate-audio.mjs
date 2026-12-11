import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { completeMp3 } from '../mp3.js';
import { synthesize } from '../backend/inworld.js';
import { synthesizeElevenLabs } from '../backend/elevenlabs.js';
import { allTracks, assetPath } from '../voice-tracks.js';
import { audioReadyModule, readyIdsFromDirectory } from './audio-ready.mjs';

// Placeholder ElevenLabs voices are not recorded unless a key is present.
export function tracksForRun(tracks, env = process.env) {
  if (String(env.ELEVENLABS_API_KEY || '').trim()) return tracks;
  return tracks.filter(track => track.provider !== 'elevenlabs');
}

async function inspectMp3(file) {
  const bytes = await readFile(file);
  if (!completeMp3(bytes)) return null;
  return createHash('sha256').update(bytes).digest('hex');
}

async function verifiedRecording(path) {
  try {
    const saved = await readFile(path + '.sha256', 'utf8');
    return saved.trim() === await inspectMp3(path);
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

// A receipt is written only after the complete provider stream passes validation.
export async function generateAudio({ directory, apiKey, tracks = allTracks(), render = synthesize, keyFor }) {
  await mkdir(directory, { recursive: true });
  let generated = 0;
  for (const track of tracks) {
    const name = basename(assetPath(track));
    const target = join(directory, name);
    if (await verifiedRecording(target)) continue;
    const key = keyFor ? keyFor(track) : apiKey;
    if (!key) {
      throw new Error(track.provider === 'elevenlabs'
        ? 'Set the ELEVENLABS_API_KEY Actions repository secret and run Voice guides again.'
        : 'Set the INWORLD_API_KEY Actions repository secret and run Voice guides again.');
    }
    const part = target + '.' + randomUUID() + '.part';
    try {
      const audio = await render(track, key);
      await pipeline(audio, createWriteStream(part, { flags: 'wx' }));
      const hash = await inspectMp3(part);
      if (!hash) throw new Error('Incomplete recording');
      await writeFile(part + '.sha256', hash + '\n', { flag: 'wx' });
      await rename(part, target);
      await rename(part + '.sha256', target + '.sha256');
      generated++;
      console.log('Recorded ' + name);
    } catch (error) {
      // Provider errors can include request information. Only expose a safe classification.
      const coded = (error.name === 'InworldError' || error.name === 'ElevenLabsError') && /^[a-z_]+$/i.test(error.code);
      const reason = coded ? ' (' + error.code + ')' : '';
      const providerName = track.provider === 'elevenlabs' ? 'ElevenLabs' : 'Inworld';
      throw new Error('Recording failed for ' + name + reason + '. Check the ' + providerName + ' key, quota and service availability, then rerun.');
    } finally {
      await Promise.all([part, part + '.sha256'].map(file => rm(file, { force: true })));
    }
  }
  return { generated, reused: tracks.length - generated };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const directory = resolve(process.argv[2] || 'audio');
    const selected = tracksForRun(allTracks());
    const skipped = allTracks().length - selected.length;
    if (skipped) {
      console.log('Skipped ' + skipped + ' ElevenLabs tracks. Set ELEVENLABS_API_KEY and replace the placeholder voice IDs in languages.js before recording them.');
    }
    const result = await generateAudio({
      directory,
      tracks: selected,
      apiKey: process.env.INWORLD_API_KEY,
      keyFor: track => track.provider === 'elevenlabs' ? process.env.ELEVENLABS_API_KEY : process.env.INWORLD_API_KEY,
      render: (track, key) => track.provider === 'elevenlabs' ? synthesizeElevenLabs(track, key) : synthesize(track, key),
    });
    await writeFile(new URL('../audio-ready.js', import.meta.url), audioReadyModule(await readyIdsFromDirectory(directory, allTracks())));
    console.log('Recordings ready. Generated ' + result.generated + ', reused ' + result.reused + '.');
  } catch (error) {
    console.error((process.env.GITHUB_ACTIONS ? '::error::' : '') + error.message.replace(/[\r\n]/g, ' '));
    process.exitCode = 1;
  }
}
