import { setTimeout as wait } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile, rm } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { completeMp3 } from '../mp3.js';
import { allTracks, assetPath } from '../voice-tracks.js';

export const R2_BUCKET = 'melbourne-guide-audio';
export const R2_PREFIX = 'audio/';
const API = 'https://api.cloudflare.com/client/v4';

export function recordingNames(tracks = allTracks()) {
  return tracks.map(track => basename(assetPath(track)));
}

export function r2Credentials(env = process.env) {
  const accountId = String(env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(env.CLOUDFLARE_API_TOKEN || '').trim();
  if (!/^[a-f0-9]{32}$/i.test(accountId) || !apiToken || /[\r\n]/.test(apiToken)) {
    throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. The token is not printed.');
  }
  return { accountId, apiToken, bucket: R2_BUCKET };
}

// Slashes in an R2 object key must stay literal. Encoding them as %2F addresses a different key.
export function objectUrl(accountId, bucket, key) {
  const path = String(key).split('/').map(part => encodeURIComponent(part)).join('/');
  return `${API}/accounts/${accountId}/r2/buckets/${bucket}/objects/${path}`;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function objectsFrom(payload) {
  if (Array.isArray(payload?.result)) return payload.result;
  if (Array.isArray(payload?.result?.objects)) return payload.result.objects;
  return [];
}

export async function listObjectKeys(client) {
  const keys = new Set();
  let cursor = '';
  for (let page = 0; page < 50; page++) {
    const url = new URL(`${API}/accounts/${client.accountId}/r2/buckets/${client.bucket}/objects`);
    url.searchParams.set('prefix', R2_PREFIX);
    url.searchParams.set('per_page', '1000');
    if (cursor) url.searchParams.set('cursor', cursor);
    const response = await client.fetch(url, {
      headers: { Authorization: 'Bearer ' + client.apiToken },
      redirect: 'error',
    });
    if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('R2 list failed with HTTP ' + response.status + '.');
    }
    const payload = await response.json();
    if (payload.success === false) throw new Error('R2 list was rejected.');
    for (const object of objectsFrom(payload)) {
      if (typeof object?.key === 'string') keys.add(object.key);
    }
    const info = payload.result_info || {};
    if (!info.is_truncated || !info.cursor || info.cursor === cursor) break;
    cursor = info.cursor;
  }
  return keys;
}

export async function readObject(client, key, pause = wait) {
  const url = objectUrl(client.accountId, client.bucket, key);
  for (let attempt = 0; ; attempt++) {
    const response = await client.fetch(url, {
      headers: { Authorization: 'Bearer ' + client.apiToken },
      redirect: 'error',
    });
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    await response.body?.cancel?.().catch(() => {});
    if (response.status === 404) return null;
    if (attempt >= 2 || ![500, 502, 503, 504].includes(response.status)) {
      throw new Error('R2 read failed with HTTP ' + response.status + '.');
    }
    await pause(1000 * 2 ** attempt);
  }
}

export async function writeObject(client, key, bytes, contentType) {
  const response = await client.fetch(objectUrl(client.accountId, client.bucket, key), {
    method: 'PUT',
    headers: {
      Authorization: 'Bearer ' + client.apiToken,
      'Content-Type': contentType,
    },
    body: bytes,
    redirect: 'error',
  });
  if (!response.ok) {
    await response.body?.cancel?.().catch(() => {});
    throw new Error('R2 write failed with HTTP ' + response.status + '.');
  }
  await response.body?.cancel?.().catch(() => {});
}

async function writeStable(path, bytes) {
  const temp = path + '.partial';
  await writeFile(temp, bytes);
  await rename(temp, path);
}

async function localReceipt(directory, name) {
  try {
    const receipt = (await readFile(join(directory, name + '.sha256'), 'utf8')).trim();
    const bytes = await readFile(join(directory, name));
    return receipt === sha256(bytes) && completeMp3(bytes) ? receipt : null;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function safeName(name) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*\.mp3$/.test(name)) throw new Error('Unexpected recording name.');
  return name;
}

export async function pullRecordings({ directory, names, client }) {
  await mkdir(directory, { recursive: true });
  const remote = await listObjectKeys(client);
  let downloaded = 0;
  let reused = 0;
  const missing = [];
  for (const raw of names) {
    const name = safeName(raw);
    if (await localReceipt(directory, name)) {
      reused++;
      continue;
    }
    const audioKey = R2_PREFIX + name;
    const receiptKey = audioKey + '.sha256';
    if (!remote.has(audioKey) || !remote.has(receiptKey)) {
      missing.push(name);
      continue;
    }
    const bytes = await readObject(client, audioKey);
    const receiptBytes = await readObject(client, receiptKey);
    const receipt = receiptBytes?.toString('utf8').trim();
    if (!bytes || !receipt || sha256(bytes) !== receipt || !completeMp3(bytes)) {
      await rm(join(directory, name), { force: true });
      await rm(join(directory, name + '.sha256'), { force: true });
      throw new Error('R2 recording did not match its receipt: ' + name);
    }
    await writeStable(join(directory, name), bytes);
    await writeStable(join(directory, name + '.sha256'), Buffer.from(receipt + '\n'));
    downloaded++;
  }
  return { downloaded, reused, missing };
}

export async function pushRecordings({ directory, names, client }) {
  const remote = await listObjectKeys(client);
  let uploaded = 0;
  let unchanged = 0;
  for (const raw of names) {
    const name = safeName(raw);
    const receipt = await localReceipt(directory, name);
    if (!receipt) continue;
    const audioKey = R2_PREFIX + name;
    const receiptKey = audioKey + '.sha256';
    const remoteReceipt = remote.has(receiptKey)
      ? (await readObject(client, receiptKey))?.toString('utf8').trim()
      : null;
    if (remoteReceipt === receipt && remote.has(audioKey)) {
      unchanged++;
      continue;
    }
    const bytes = await readFile(join(directory, name));
    await writeObject(client, audioKey, bytes, 'audio/mpeg');
    await writeObject(client, receiptKey, Buffer.from(receipt + '\n'), 'text/plain; charset=utf-8');
    uploaded++;
  }
  return { uploaded, unchanged };
}

function clientFromEnv(fetchImpl = globalThis.fetch) {
  return { ...r2Credentials(), fetch: fetchImpl };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, directoryArg] = process.argv.slice(2);
  try {
    if (command !== 'pull' && command !== 'push') throw new Error('Use pull or push, then the recordings directory.');
    const directory = resolve(directoryArg || 'audio');
    const client = clientFromEnv();
    const names = recordingNames();
    const result = command === 'pull'
      ? await pullRecordings({ directory, names, client })
      : await pushRecordings({ directory, names, client });
    console.log(command + ' ' + JSON.stringify(result));
  } catch (error) {
    const message = String(error.message).replace(/[\r\n]/g, ' ');
    console.error((process.env.GITHUB_ACTIONS ? '::error::' : '') + message);
    process.exitCode = 1;
  }
}
