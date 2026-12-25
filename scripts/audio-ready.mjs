import { readdir } from 'node:fs/promises';
import { basename } from 'node:path';
import { assetPath } from '../voice-tracks.js';

// ElevenLabs tracks are requested only after an MP3 is actually on disk.
// Until then the player shows the guide's "not available yet" line and does not fetch.
export function audioReadyModule(ids, durations = {}) {
  return '// Generated from MP3s that exist. ElevenLabs languages left out are not requested.\n'
    + 'export const readyAudio = ' + JSON.stringify(ids, null, 2) + ';\n\n'
    + 'export const audioSeconds = ' + JSON.stringify(durations) + ';\n'
    + 'export function isAudioReady(track) {\n'
    + '  if (!track || track.provider !== \'elevenlabs\') return true;\n'
    + '  return readyAudio.includes(track.id + \'/\' + track.lang);\n'
    + '}\n';
}

export async function readyIdsFromDirectory(directory, tracks) {
  const names = new Set(await readdir(directory).catch(() => []));
  return tracks
    .filter(track => track.provider === 'elevenlabs' && names.has(basename(assetPath(track))))
    .map(track => track.id + '/' + track.lang);
}
