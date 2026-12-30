import { notes } from '../content/field-notes.mjs';
import { publishSearchFiles } from './search-files.mjs';
import { mp3Seconds } from '../mp3.js';
import { readFile, access, cp, copyFile, mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeInventory } from './prepare-offline.mjs';
import { allTracks, assetPath } from '../voice-tracks.js';
import { languages } from '../languages.js';
import { audioReadyModule } from './audio-ready.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const destination = resolve(process.argv[2]);
const recordings = resolve(process.argv[3]);
const worker = process.env.VOICE_WORKER_URL?.trim() || '';
if (worker) {
  const url = new URL(worker);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('VOICE_WORKER_URL must be a public HTTPS audio endpoint without credentials, query or fragment.');
  }
}

// Always assemble a fresh artifact. Server code, local environment files, cache receipts,
// repository metadata, tests and tooling live outside the public directories.
await mkdir(destination, { recursive: true });
if ((await readdir(destination)).length) throw new Error('The Pages staging directory must be empty.');
// Only publish the files listed by the current editorial build.
for (const path of ['index.html', 'notes.css', ...notes.map(note => note.slug + '/index.html')]) {
  const target = join(destination, 'field-notes', path);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(join(root, 'field-notes', path), target);
}
const languageDirs = new Set(languages.map(language => language.code));
const publishedFiles = new Set(['sitemap.xml', 'robots.txt', 'welcome.svg']);
for (const entry of await readdir(root, { withFileTypes: true })) {
  const { name } = entry;
  if (entry.isDirectory() && (['assets', 'icons', 'fonts', 'hosts', 'walk-together'].includes(name) || languageDirs.has(name))) {
    await cp(join(root, name), join(destination, name), { recursive: true });
  } else if (!name.startsWith('.') && entry.isFile() && (publishedFiles.has(name) || ['.html', '.css', '.js', '.webmanifest'].includes(extname(name)))) {
    await copyFile(join(root, name), join(destination, name));
  }
}
await mkdir(join(destination, 'multilingual-walking-tour'), { recursive: true });
await copyFile(join(root, 'multilingual-walking-tour/index.html'), join(destination, 'multilingual-walking-tour/index.html'));
await writeFile(join(destination, 'voice-config.js'), 'export const voiceEndpoint = ' + JSON.stringify(worker) + ';\n');
// Inworld tracks can be synthesized by the worker. ElevenLabs languages are files.
const staticTracks = allTracks().filter(track => !worker || track.provider !== 'inworld');
const durations = {};
const copiedEleven = [];
let audioDir = false;
for (const track of staticTracks) {
  const path = assetPath(track).replace(/^\.\/audio\//, '');
  const source = join(recordings, path);
  try {
    await access(source);
  } catch (error) {
    if (error.code === 'ENOENT' && track.provider === 'elevenlabs') continue;
    throw error;
  }
  if (!audioDir) {
    await mkdir(join(destination, 'audio'), { recursive: true });
    audioDir = true;
  }
  const seconds = mp3Seconds(await readFile(source));
  if (seconds) durations[track.id + '/' + track.lang] = seconds;
  await copyFile(source, join(destination, 'audio', path));
  if (track.provider === 'elevenlabs') copiedEleven.push(track.id + '/' + track.lang);
}
await writeFile(join(destination, 'audio-ready.js'), audioReadyModule(copiedEleven, durations));
await publishSearchFiles(destination);
await writeFile(join(destination, 'precache.js'), await makeInventory(destination));
