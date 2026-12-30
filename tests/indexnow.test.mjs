import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { changes, locations, snapshot, notify, key } from '../scripts/indexnow.mjs';
import { prepare } from '../scripts/sitemap-dates.mjs';
import { readSiteConfig } from '../site.config.mjs';
import { publishSearchFiles } from '../scripts/search-files.mjs';
import { renderPublicSite } from '../scripts/build-static-pages.mjs';

const origin = 'https://melbourneguide.app';
const config = { origin, basePath: '/' };
const site = renderPublicSite(config, null, null).files;
const xml = site['sitemap.xml'];
const root = new URL('../', import.meta.url);

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'guide-indexnow-'));
  t.after(() => rm(dir, {recursive:true, force:true}));
  const home = (await readFile(new URL('index.html', root), 'utf8'))
    .replace(/<link rel="canonical" href="[^"]+">/, '<link rel="canonical" href="' + origin + '/">');
  await writeFile(join(dir, 'index.html'), home);
  for (const [file, html] of Object.entries(site)) {
    await mkdir(join(dir, file, '..'), { recursive: true });
    await writeFile(join(dir, file), html);
  }
  return dir;
}

test('production files include the public proof and only Chinese canonical URLs in the Baidu sitemap', async t => {
  const dir = await fixture(t);
  await publishSearchFiles(dir, { BAIDU_SITE_VERIFICATION:'code-AB_123', YANDEX_VERIFICATION:'abc123' });
  const read = name => readFile(join(dir,name), 'utf8');
  assert.equal(await read(key + '.txt'), key);
  const zh = await read('sitemap-zh.xml');
  assert.doesNotMatch(zh, /hreflang|pages\.dev/);
  assert.deepEqual([...zh.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]), locations(xml).filter(url=>url.includes('/zh-')));
  for (const lang of ['zh-hans','zh-hant']) assert.ok(zh.includes('<loc>'+origin+'/'+lang+'/</loc>'));
  const html = await read('index.html');
  assert.match(html, /<meta name="baidu-site-verification" content="code-AB_123">/);
  assert.match(html, /<meta name="yandex-verification" content="abc123">/);
  assert.doesNotMatch(html, /msvalidate\.01|naver-site-verification/);
  await assert.rejects(publishSearchFiles(dir,{ BAIDU_SITE_VERIFICATION:'"><script>' }), /Invalid public code/);
});

test('reject untrusted origins, query strings, duplicates and invalid saved paths', () => {
  for (const path of ['https://example.com/',origin+'/?lang=he',origin+'/../',origin+'/']) {
    assert.throws(()=>locations('<loc>'+origin+'/</loc><loc>'+path+'</loc>'));
  }
  assert.throws(()=>changes({'https://example.com/':'b'.repeat(64)},{}));
  assert.deepEqual(changes({[origin+'/old/']:'a'.repeat(64)},{[origin+'/new/']:'b'.repeat(64)}), [origin+'/new/',origin+'/old/']);
});

test('verify live ownership before sending, keep failed pages pending, then send only changed text', async t => {
  const dir = await fixture(t);
  let state, posts = [], result = 429, proof = 'wrong', liveMap = xml;
  const client = { accountId:'0'.repeat(32), bucket:'test', apiToken:'private',
    async fetch(url, init) {
      assert.match(url,/^https:\/\/api\.cloudflare\.com\/.*\/objects\/search\/melbourneguide.app\/indexnow-v1.json$/);
      if (init.method==='PUT') state = init.body;
      return state ? new Response(state) : new Response(null,{status:404});
    }
  };
  const request = async(url,init) => {
    assert.ok(!JSON.stringify(init).includes('private'));
    assert.equal(init.redirect,'error');
    if(url===origin+'/'+key+'.txt') return new Response(proof);
    if(url===origin+'/sitemap.xml') return new Response(liveMap);
    assert.equal(url,'https://api.indexnow.org/indexnow');
    assert.equal(init.method,'POST');
    const batch = JSON.parse(init.body);
    assert.equal(batch.host,'melbourneguide.app');
    assert.equal(batch.key, key);
    assert.equal('keyLocation' in batch, false);
    posts.push(batch.urlList);
    return new Response(null,{status:result});
  };
  await assert.rejects(notify(dir,client,request), /out of date/);
  proof=key;
  liveMap='stale';
  await assert.rejects(notify(dir,client,request), /out of date/);
  assert.equal(posts.length,0);
  liveMap=xml;
  await assert.rejects(notify(dir,client,request), /429/);
  assert.equal(state,undefined);
  result=202;
  assert.match(await notify(dir,client,request),/pending/);
  assert.deepEqual(posts[1],locations(xml));
  const page=join(dir,'he/index.html');
  await writeFile(page,site['he/index.html'].replace('</head>','<style>body{margin:0}</style></head>'));
  assert.match(await notify(dir,client,request),/No changes/);
  assert.equal(posts.length,2);
  await writeFile(page,site['he/index.html'].replace('<h1>','<h1>מדריך חדש '));
  result=200;
  assert.match(await notify(dir,client,request),/200, 1 URL/);
  assert.deepEqual(posts[2],[origin+'/he/']);
  await writeFile(page,site['he/index.html'].replace('</head>','<meta name="robots" content="noindex"></head>'));
  await assert.rejects(snapshot(dir,xml),/indexing directive/);
});

test('403 triggers one delayed independent verification, without losing unaccepted batches', async t => {
  const dir = await fixture(t);
  const posts = [];
  let writes = 0, waits = 0, checks = 0, badProof = false, secondary = 403;
  const client = {accountId:'0'.repeat(32), bucket:'test', apiToken:'private',
    async fetch(url, init) {
      if (init.method === 'PUT') {
        writes++;
        return new Response(null, {status:200});
      }
      return new Response(null, {status:404});
    }
  };
  const pause = async ms => { assert.equal(ms, 60000); waits++; };
  async function request(url, init) {
    if (url === origin+'/'+key+'.txt') {
      checks++;
      return new Response(badProof && checks === 2 ? 'missing' : key);
    }
    if (url === origin+'/sitemap.xml') return new Response(xml);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    assert.deepEqual(JSON.parse(init.body),{host:'melbourneguide.app',key,urlList:locations(xml)});
    assert.equal(JSON.stringify(init).includes('private'),false);
    posts.push(url);
    return new Response(null,{status:url === 'https://api.indexnow.org/indexnow' ? 403 : secondary});
  }
  badProof = true;
  await assert.rejects(notify(dir,client,request,pause), /out of date/);
  assert.equal(posts.length,1);
  assert.equal(writes,0);
  badProof = false;
  await assert.rejects(notify(dir,client,request,pause), /403 from yandex.com/);
  assert.equal(writes,0);
  secondary = 200;
  assert.match(await notify(dir,client,request,pause), /yandex.com HTTP 200/);
  assert.deepEqual(posts.slice(-2),['https://api.indexnow.org/indexnow','https://yandex.com/indexnow']);
  assert.equal(writes,1);
  assert.equal(checks,6);
  assert.equal(waits,3);
});

test('the Actions fallback dates new pages consistently in the main and Chinese sitemaps', async t => {
  const fallback = readSiteConfig({ GITHUB_ACTIONS: 'true', SITE_ORIGIN: 'https://melbourne-field-guide.pages.dev' });
  assert.deepEqual(fallback, config);
  const dir = await fixture(t);
  await publishSearchFiles(dir, {});
  const baselineWithChanges = await snapshot(dir, xml);
  const baseline = { ...baselineWithChanges };
  const changed = ['/multilingual-walking-tour/', '/field-notes/', '/zh-hans/', '/zh-hant/'];
  for (const path of changed) delete baseline[origin + path];
  const client = {
    accountId: 'a'.repeat(32), apiToken: 'test', bucket: 'test',
    fetch: async (url, init) => {
      assert.notEqual(init.method, 'PUT');
      return url.endsWith('/indexnow-v1.json') ? Response.json(baseline) : new Response(null, {status:404});
    },
  };
  await prepare(dir, '2026-12-26', client);
  for (const file of ['sitemap.xml', 'sitemap-zh.xml']) {
    const output = await readFile(join(dir,file), 'utf8');
    const dated = [...output.matchAll(/<loc>([^<]+)<\/loc><lastmod>2026-12-26<\/lastmod>/g)].map(m => m[1]);
    const expected = changed.filter(path => file === 'sitemap.xml' || path.startsWith('/zh-'));
    assert.deepEqual(dated.sort(), expected.map(path => origin + path).sort());
    assert.doesNotMatch(output, /walk-together/);
    if (file === 'sitemap.xml') assert.deepEqual(await snapshot(dir, output), baselineWithChanges);
  }
});
