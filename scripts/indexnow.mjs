import { setTimeout as wait } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { r2Credentials, readObject, writeObject } from './sync-r2-audio.mjs';

const origin = 'https://melbourneguide.app';
const endpoint = 'https://api.indexnow.org/indexnow';
const yandex = 'https://yandex.com/indexnow';
// Public ownership proof. The protocol requires serving this exact content.
export const key = 'b44905d3c56c55def3d9cf482eae84ed';
const proof = origin + '/' + key + '.txt';
const receipt = 'search/melbourneguide.app/indexnow-v1.json';
const valid = url => /^https:\/\/melbourneguide\.app\/(?:[a-z0-9-]+\/)*$/.test(url);

// Only read the <loc> entries produced by build-static-pages.mjs. In particular,
// hreflang links, app query strings, preview domains and third parties never enter the queue.
export function locations(xml) {
  const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), m => m[1]);
  if (urls.length !== new Set(urls).size || !urls.includes(origin + '/') || !urls.every(valid)) {
    throw new Error('Expected unique production sitemap URLs including the homepage.');
  }
  return urls;
}

export async function snapshot(directory, xml) {
  const result = {};
  for (const url of locations(xml)) {
    const file = join(directory, new URL(url).pathname, 'index.html');
    const html = await readFile(file, 'utf8');
    if (!html.includes(`<link rel="canonical" href="${url}">`) || /\bnoindex\b/i.test(html)) {
      throw new Error('Unexpected canonical or indexing directive for ' + url);
    }
    // Ignore analytics, verification codes, scripts and style-only changes.
    const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const summary = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    if (!main || !title || !summary) throw new Error('Missing guide content for ' + url);
    const copy = main.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    result[url] = createHash('sha256').update(JSON.stringify([title, summary, copy])).digest('hex');
  }
  return result;
}

export function changes(previous, current) {
  if (!previous || typeof previous !== 'object' || Array.isArray(previous) ||
      !Object.entries(previous).every(([url, hash]) => valid(url) && /^[a-f0-9]{64}$/.test(hash))) {
    throw new Error('Unexpected IndexNow receipt.');
  }
  const urls = [...new Set([...Object.keys(current), ...Object.keys(previous)])];
  if (!urls.every(valid) || urls.length > 10000) throw new Error('Invalid IndexNow batch.');
  return urls.filter(url => previous[url] !== current[url]);
}

async function verifyProduction(xml, request) {
  for (const [url, expected] of [[proof, key], [origin + '/sitemap.xml', xml]]) {
    const response = await request(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000) });
    if (response.status !== 200 || (await response.text()).trim() !== expected.trim()) {
      throw new Error('Production file missing or out of date at ' + url);
    }
  }
}

async function submit(urlList, xml, request, pause) {
  // Root proof is already at /{key}.txt. Use standard key discovery.
  const body = JSON.stringify({ host: new URL(origin).hostname, key, urlList });
  for (const target of [endpoint, yandex]) {
    await verifyProduction(xml, request);
    const response = await request(target, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { 'Content-Type': 'application/json; charset=utf-8' }, body,
    });
    const status = response.status;
    const engine = new URL(target).hostname;
    if (status === 200 || status === 202) return { engine, status };
    // A 403 rejects the entire batch. Give the proof time to propagate
    // before asking another participating engine to verify the same file.
    if (target === endpoint && status === 403) {
      console.warn('IndexNow HTTP 403. Rechecking the live proof in 60s before one Yandex submission.');
      await pause(60000);
      continue;
    }
    const hint = status === 403 ? ' Check crawler access to the root proof file.' : '';
    throw new Error('IndexNow returned HTTP ' + status + ' from ' + engine + '.' + hint);
  }
}

export async function notify(directory, client, request = fetch, pause = wait) {
  const xml = await readFile(join(directory, 'sitemap.xml'), 'utf8');
  const current = await snapshot(directory, xml);
  const last = await readObject(client, receipt);
  const urlList = changes(last === null ? {} : JSON.parse(last.toString('utf8')), current);
  if (!urlList.length) return 'No changes to submit.';
  const result = await submit(urlList, xml, request, pause);
  await writeObject(client, receipt, Buffer.from(JSON.stringify(current)), 'application/json');
  const status = result.status === 202 ? 'received, key verification pending' : 'received';
  return `${result.engine} HTTP ${result.status}, ${urlList.length} URL${urlList.length === 1 ? "" : "s"} ${status}. Indexing is not guaranteed.`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const client = { ...r2Credentials(), fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(20000) }) };
    console.log('::notice::IndexNow ' + await notify(process.argv[2], client));
  } catch (error) {
    console.error('::error::IndexNow notification incomplete. ' + error.message.replace(/[\r\n]/g, ' '));
    process.exitCode = 1;
  }
}
