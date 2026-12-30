import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { snapshot, changes } from './indexnow.mjs';
import { r2Credentials, readObject, writeObject } from './sync-r2-audio.mjs';

const stateKey = 'search/melbourneguide.app/sitemap-dates-v1.json';
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

export function advance(previous, hashes, date) {
  if (!validDate(date)) throw new Error('Invalid release date');
  // Never assign today's date to a page just because we have no history.
  const changed = new Set(previous ? changes(previous.hashes, hashes) : []);
  const dates = {};
  for (const url of Object.keys(hashes)) {
    const value = changed.has(url) ? date : previous?.dates?.[url];
    if (validDate(value) && value <= date) dates[url] = value;
  }
  return { hashes, dates };
}

export function decorate(xml, dates) {
  return xml.replace(/<loc>([^<]+)<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?/g, (_, url) =>
    '<loc>' + url + '</loc>' + (validDate(dates[url]) ? '<lastmod>' + dates[url] + '</lastmod>' : ''));
}

export async function prepare(dir, date, client, save = false, request = fetch) {
  const file = join(dir, 'sitemap.xml');
  const xml = await readFile(file, 'utf8');
  const hashes = await snapshot(dir, xml);
  const stored = await readObject(client, stateKey);
  let previous = stored ? JSON.parse(stored.toString()) : null;
  if (!previous) {
    const baseline = await readObject(client, 'search/melbourneguide.app/indexnow-v1.json');
    if (baseline) previous = { hashes: JSON.parse(baseline.toString()), dates: {} };
  }
  const state = advance(previous, hashes, date);
  const updated = decorate(xml, state.dates);
  if (save) {
    const response = await request('https://melbourneguide.app/sitemap.xml', {
      redirect:'error', cache:'no-store', signal:AbortSignal.timeout(20000)
    });
    if (response.status !== 200 || (await response.text()).trim() !== updated.trim()) {
      throw new Error('Live sitemap does not match release. Keeping prior dates.');
    }
    await writeObject(client, stateKey, Buffer.from(JSON.stringify(state)), 'application/json');
  } else {
    const zh = join(dir, 'sitemap-zh.xml');
    await writeFile(zh, decorate(await readFile(zh, 'utf8'), state.dates));
  }
  await writeFile(file, updated);
  console.log('Sitemap dates verified for ' + Object.keys(state.dates).length + ' URLs with known changes.');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const client = { ...r2Credentials(), fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(20000) }) };
  await prepare(process.argv[2], new Date(process.argv[3]).toISOString().slice(0,10), client, process.argv[4] === '--save');
}
