import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { completeMp3 } from '../mp3.js';
import {
  R2_BUCKET, objectUrl, pullRecordings, pushRecordings, r2Credentials, readObject,
} from '../scripts/sync-r2-audio.mjs';
import { readSiteConfig, siteUrl } from '../site.config.mjs';

const accountId = 'a'.repeat(32);
const token = 'test-token-value';

function frame() {
  const bytes = Buffer.alloc(417);
  bytes.set([0xff, 0xfb, 0x90, 0x64]);
  return bytes;
}

function receipt(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function client(store, calls) {
  return {
    accountId,
    apiToken: token,
    bucket: R2_BUCKET,
    fetch: async (url, options = {}) => {
      const href = String(url);
      calls.push({ href, method: options.method || 'GET', auth: options.headers?.Authorization });
      assert.equal(options.headers.Authorization, 'Bearer ' + token);
      assert.equal(href.includes(token), false);
      if (href.includes('/objects?') || href.includes('/objects?'.replace('?', '?'))) {
        if (href.includes('prefix=')) {
          return json({
            success: true,
            result: [...store.keys()].map(key => ({ key })),
            result_info: { is_truncated: false },
          });
        }
      }
      const key = decodeKey(href);
      if ((options.method || 'GET') === 'GET') {
        if (!store.has(key)) return new Response('missing', { status: 404 });
        return new Response(store.get(key));
      }
      if (options.method === 'PUT') {
        const body = Buffer.from(options.body);
        store.set(key, body);
        return json({ success: true, result: { key } });
      }
      return new Response('no', { status: 500 });
    },
  };
}

function json(value) {
  return new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
}

function decodeKey(href) {
  const marker = '/objects/';
  const start = href.indexOf(marker);
  if (start === -1) return '';
  return href.slice(start + marker.length).split('/').map(decodeURIComponent).join('/');
}

test('the public origin defaults to Cloudflare Pages at the site root', () => {
  const config = readSiteConfig({});
  assert.equal(config.origin, 'https://melbourne-field-guide.pages.dev');
  assert.equal(config.basePath, '/');
  assert.equal(siteUrl('ru/', config), 'https://melbourne-field-guide.pages.dev/ru/');
  assert.equal(siteUrl('sitemap.xml', readSiteConfig({
    SITE_ORIGIN: 'https://melbourneguide.app',
    SITE_BASE_PATH: '/',
  })), 'https://melbourneguide.app/sitemap.xml');
});

test('R2 object URLs keep the audio slash literal', () => {
  const url = objectUrl(accountId, R2_BUCKET, 'audio/site-flinders-en-abc.mp3');
  assert.match(url, /\/objects\/audio\/site-flinders-en-abc\.mp3$/);
  assert.equal(url.includes('%2F'), false);
  assert.throws(() => r2Credentials({}), /CLOUDFLARE_ACCOUNT_ID/);
});

test('pull restores a missing pair and push uploads only a changed recording', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'r2-audio-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const kept = frame();
  const keptHash = receipt(kept);
  const fresh = frame();
  fresh[fresh.length - 1] = 9;
  const freshHash = receipt(fresh);
  const store = new Map([
    ['audio/kept.mp3', kept],
    ['audio/kept.mp3.sha256', Buffer.from(keptHash + '\n')],
    ['audio/fresh.mp3', fresh],
    ['audio/fresh.mp3.sha256', Buffer.from(freshHash + '\n')],
  ]);
  await writeFile(join(directory, 'kept.mp3'), kept);
  await writeFile(join(directory, 'kept.mp3.sha256'), keptHash + '\n');
  const calls = [];
  const result = await pullRecordings({
    directory,
    names: ['kept.mp3', 'fresh.mp3', 'absent.mp3'],
    client: client(store, calls),
  });
  assert.deepEqual(result, { downloaded: 1, reused: 1, missing: ['absent.mp3'] });
  assert.equal(receipt(await readFile(join(directory, 'fresh.mp3'))), freshHash);
  assert.ok(completeMp3(await readFile(join(directory, 'fresh.mp3'))));
  const objectCalls = calls.filter(call => call.href.includes('/objects/'));
  assert.ok(objectCalls.length > 0);
  assert.equal(objectCalls.some(call => call.href.includes('%2F')), false);

  const edited = frame();
  edited[edited.length - 1] = 4;
  const editedHash = receipt(edited);
  await writeFile(join(directory, 'fresh.mp3'), edited);
  await writeFile(join(directory, 'fresh.mp3.sha256'), editedHash + '\n');
  const uploaded = await pushRecordings({
    directory,
    names: ['kept.mp3', 'fresh.mp3', 'absent.mp3'],
    client: client(store, calls),
  });
  assert.equal(uploaded.uploaded, 1);
  assert.equal(store.get('audio/fresh.mp3.sha256').toString('utf8').trim(), editedHash);
  assert.equal(store.has('audio/absent.mp3'), false);
  assert.equal(JSON.stringify(uploaded).includes(token), false);
});

test('a rejected R2 list does not reveal the token', async () => {
  await assert.rejects(pullRecordings({
    directory: '/tmp',
    names: ['kept.mp3'],
    client: {
      accountId,
      apiToken: token,
      bucket: R2_BUCKET,
      fetch: async () => new Response('token ' + token, { status: 403, headers: { 'content-type': 'text/plain' } }),
    },
  }), error => error.message.includes('HTTP 403') && !error.message.includes(token));
});

test('R2 reads retry temporary server failures twice, never missing objects or client errors', async () => {
  const delays = [];
  const statuses = [500, 503, 200, 404, 403, 429, 502, 504, 500];
  const client = { accountId, apiToken: token, bucket: R2_BUCKET,
    fetch: async () => new Response('data', { status: statuses.shift() }),
  };
  const read = () => readObject(client, 'audio/test.mp3', async ms => delays.push(ms));
  assert.equal((await read()).toString(), 'data');
  assert.equal(await read(), null);
  await assert.rejects(read(), /HTTP 403/);
  await assert.rejects(read(), /HTTP 429/);
  await assert.rejects(read(), /HTTP 500/);
  assert.deepEqual(delays, [1000, 2000, 1000, 2000]);
  assert.equal(statuses.length, 0);
});
