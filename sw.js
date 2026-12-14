// The inventory is generated from the static files, including every guide photo.
importScripts('./precache.js');

const scope = self.registration.scope;
const prefix = 'melbourne-field-guide:' + scope + ':';
// :2 retires caches that stored Cloudflare Pages' redirected /index.html.
const version = prefix + self.PRECACHE.revision + ':2';
const assets = new Set(self.PRECACHE.files.map(path => new URL(path, scope).href));
const entry = new URL('./index.html', scope).href;

// Chrome rejects a navigation response whose redirected flag is still set.
async function cleanResponse(response) {
  return new Response(await response.arrayBuffer(), {
    status: response.status,
    statusText: response.statusText,
    headers: new Headers(response.headers)
  });
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    if (!assets.has(entry)) throw new Error('The offline inventory is missing index.html');
    const fetched = await Promise.all([...assets].map(async url => {
      const response = await fetch(new Request(url, { cache: 'reload' }));
      if (!response.ok) throw new Error('The offline inventory could not fetch ' + url + ' (' + response.status + ')');
      return [url, response.redirected ? await cleanResponse(response) : response];
    }));
    const cache = await caches.open(version);
    for (const [url, response] of fetched) await cache.put(url, response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Ingest and asset hosts stay on the network. A failed analytics script must
  // not be claimed by the cache, or the installed guide would wait on it.
  if (url.hostname === 'posthog.com' || url.hostname.endsWith('.posthog.com')) return;
  if (!url.href.startsWith(scope)) return;
  // The HTML and its modules are served as one version, including when offline.
  const isHome = request.mode === 'navigate' &&
    (url.pathname === new URL(scope).pathname || url.pathname === new URL(entry).pathname);
  url.search = '';
  const key = isHome ? entry : url.href;
  if (!assets.has(key)) {
    // Keep previously visited walk and stop pages available on the street.
    if (request.mode !== 'navigate' || !url.pathname.endsWith('/')) return;
    event.respondWith((async () => {
      const cache = await caches.open(version);
      try {
        const response = await fetch(request);
        if (response.ok && !response.redirected) await cache.put(key, response.clone()).catch(() => {});
        return response;
      } catch {
        return (await cache.match(key)) || Response.redirect(scope);
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await (await caches.open(version)).match(key);
    if (cached) return request.mode === 'navigate' && cached.redirected ? cleanResponse(cached) : cached;
    const response = await fetch(request);
    return request.mode === 'navigate' && response.redirected ? cleanResponse(response) : response;
  })());
});
