import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const pages = {
  '/': '<!doctype html><title>Melbourne Field Guide</title>',
  '/install': '<!doctype html><title>Install the guide</title>',
  '/photo-credits': '<!doctype html><title>Photo credits</title>',
  '/walk-together/': '<!doctype html><title>Walk together</title>',
  '/style.css': 'body{color:#123}'
};
const redirects = {
  '/index.html': '/',
  '/install.html': '/install',
  '/photo-credits.html': '/photo-credits'
};
const files = ['./index.html', './install.html', './photo-credits.html', './style.css'];

function navigation(url) {
  const request = new Request(url);
  Object.defineProperty(request, 'mode', { value: 'navigate' });
  return request;
}

function requestUrl(request) {
  return new URL(typeof request === 'string' ? request : request.url).href;
}

async function startHost() {
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://local').pathname;
    if (redirects[path]) {
      res.writeHead(308, { location: redirects[path] });
      res.end();
      return;
    }
    if (!Object.hasOwn(pages, path)) {
      res.writeHead(404, { 'content-length': '0', connection: 'close' }).end();
      return;
    }
    const type = path.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/html; charset=utf-8';
    res.writeHead(200, {
      'content-type': type,
      'cache-control': 'no-cache',
      'x-guide-asset': path
    });
    res.end(pages[path]);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    scope: 'http://127.0.0.1:' + server.address().port + '/',
    close: () => new Promise(resolve => {
      server.closeAllConnections();
      server.close(resolve);
    })
  };
}

async function loadWorker(scope, inventory = files) {
  const calls = { skipWaiting: 0, claim: 0, precache: [] };
  const stores = new Map();
  const listeners = new Map();
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async put(request, response) {
          store.set(requestUrl(request), response.clone());
        },
        async match(request) {
          const hit = store.get(requestUrl(request));
          return hit ? hit.clone() : undefined;
        },
        async delete(request) {
          return store.delete(requestUrl(request));
        },
        async addAll(requests) {
          await Promise.all([...requests].map(async request => {
            const response = await fetch(request);
            if (!response.ok) throw new TypeError('Failed to fetch ' + requestUrl(request));
            await this.put(request, response);
          }));
        }
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
    async has(name) { return stores.has(name); }
  };
  const self = {
    registration: { scope },
    skipWaiting() { calls.skipWaiting += 1; return Promise.resolve(); },
    clients: { claim() { calls.claim += 1; return Promise.resolve(); } },
    addEventListener(type, fn) {
      listeners.set(type, [...(listeners.get(type) || []), fn]);
    }
  };
  const sandbox = {
    self, caches, Request, Response, Headers, URL, console,
    importScripts() {
      self.PRECACHE = { revision: 'test-revision', files: inventory };
    },
    fetch(input, init) {
      if (input && typeof input === 'object' && input.cache === 'reload') calls.precache.push(input.url);
      return fetch(input, init);
    }
  };
  vm.runInContext(await readFile(new URL('../sw.js', import.meta.url), 'utf8'), vm.createContext(sandbox), { filename: 'sw.js' });

  return {
    calls, caches,
    async dispatch(type, extra = {}) {
      const jobs = [];
      const event = {
        ...extra,
        waitUntil(promise) { jobs.push(promise); },
        respondWith(promise) { this.response = promise; jobs.push(promise); }
      };
      for (const fn of listeners.get(type) || []) fn(event);
      await Promise.all(jobs);
      return event.response ? await event.response : undefined;
    }
  };
}

async function assertPage(response, path) {
  assert.equal(response.redirected, false);
  assert.equal(response.status, 200);
  assert.equal(response.statusText, 'OK');
  assert.equal(response.headers.get('x-guide-asset'), path);
  assert.equal(response.headers.get('cache-control'), 'no-cache');
  assert.match(response.headers.get('content-type'), path.endsWith('.css') ? /^text\/css/ : /^text\/html/);
  assert.equal(await response.text(), pages[path]);
}

test('a redirected index.html is cached clean and served for /?lang=en', async t => {
  const host = await startHost();
  t.after(host.close);
  const worker = await loadWorker(host.scope);
  const legacy = 'melbourne-field-guide:' + host.scope + ':previous';
  const poisoned = await fetch(host.scope + 'index.html');
  assert.equal(poisoned.redirected, true);
  await (await worker.caches.open(legacy)).put(host.scope + 'index.html', poisoned);

  await worker.dispatch('install');
  assert.equal(worker.calls.skipWaiting, 1);
  assert.deepEqual(worker.calls.precache.sort(), files.map(file => new URL(file, host.scope).href).sort());

  await worker.dispatch('activate');
  assert.equal(worker.calls.claim, 1);
  assert.equal(await worker.caches.has(legacy), false);
  const names = await worker.caches.keys();
  assert.deepEqual(names, ['melbourne-field-guide:' + host.scope + ':test-revision:2']);
  const cache = await worker.caches.open(names[0]);

  await assertPage(await cache.match(host.scope + 'index.html'), '/');
  await assertPage(await cache.match(host.scope + 'install.html'), '/install');
  await assertPage(await cache.match(host.scope + 'photo-credits.html'), '/photo-credits');
  await assertPage(await cache.match(host.scope + 'style.css'), '/style.css');

  await assertPage(await worker.dispatch('fetch', { request: navigation(host.scope + '?lang=en') }), '/');
  await assertPage(await worker.dispatch('fetch', { request: navigation(host.scope + 'index.html') }), '/');
  await assertPage(await worker.dispatch('fetch', { request: navigation(host.scope + 'install.html') }), '/install');
  await assertPage(await worker.dispatch('fetch', { request: new Request(host.scope + 'style.css') }), '/style.css');

  await cache.delete(host.scope + 'index.html');
  await assertPage(await worker.dispatch('fetch', { request: navigation(host.scope + 'index.html?lang=en') }), '/');

  const redirected = await fetch(host.scope + 'index.html');
  assert.equal(redirected.redirected, true);
  await cache.put(host.scope + 'index.html', redirected);
  await assertPage(await worker.dispatch('fetch', { request: navigation(host.scope + '?lang=en') }), '/');

  assert.equal(await worker.dispatch('fetch', { request: new Request(host.scope + '?lang=en', { method: 'POST' }) }), undefined);
  assert.equal(await worker.dispatch('fetch', { request: navigation('https://example.com/?lang=en') }), undefined);
  assert.equal(await worker.dispatch('fetch', { request: navigation(host.scope + 'audio/missing.mp3') }), undefined);
  assert.equal(await worker.dispatch('fetch', { request: new Request('https://eu.i.posthog.com/i/v0/e/') }), undefined);
  assert.equal(await worker.dispatch('fetch', { request: new Request('https://eu-assets.i.posthog.com/static/array.js') }), undefined);
  assert.equal(await worker.dispatch('fetch', { request: new Request('https://us.i.posthog.com/i/v0/e/') }), undefined);
  assert.equal(await worker.dispatch('fetch', { request: new Request('https://us-assets.i.posthog.com/static/array.js') }), undefined);
});

test('an offline group invitation keeps its planner page with language and route parameters', async () => {
  const host = await startHost();
  const worker = await loadWorker(host.scope, [...files, './walk-together/']);
  try {
    await worker.dispatch('install');
    await worker.dispatch('activate');
  } finally {
    await host.close();
  }
  const request = navigation(host.scope + 'walk-together/?lang=id&languages=id,en&walk=river-and-gardens');
  await assertPage(await worker.dispatch('fetch', { request }), '/walk-together/');
  assert.ok(request.url.endsWith('?lang=id&languages=id,en&walk=river-and-gardens'));
});

test('install stops when a precached asset is not available', async t => {
  const host = await startHost();
  t.after(host.close);
  const worker = await loadWorker(host.scope, ['./index.html', './missing.js']);
  await assert.rejects(() => worker.dispatch('install'), /missing\.js \(404\)/);
  assert.equal(worker.calls.skipWaiting, 0);
  assert.equal(worker.calls.claim, 0);
});

test('install refuses an inventory that does not include index.html', async () => {
  const worker = await loadWorker('https://melbourneguide.app/', ['./style.css']);
  await assert.rejects(() => worker.dispatch('install'), /missing index\.html/);
  assert.equal(worker.calls.skipWaiting, 0);
});
