import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { notes } from '../content/field-notes.mjs';
import { parseGuide } from '../scripts/guide-markdown.mjs';
import { labels } from '../guide-copy.js';
import { sections } from '../guide-copy.js';
import { allTracks, getTrack } from '../voice-tracks.js';
import { languages, resolveLanguage, defaultLanguage } from '../languages.js';
import { isAudioReady } from '../audio-ready.js';
import { tracksForRun } from '../scripts/generate-audio.mjs';
import { readSiteConfig, siteUrl } from '../site.config.mjs';
import { routes, places, page, routePage } from '../walks.js';
import { renderPublicSite } from '../scripts/build-static-pages.mjs';
import { sansStack, serifStack } from '../scripts/font-stack.mjs';

const root = new URL('../', import.meta.url);
const rootPath = fileURLToPath(root);
const guide = await readFile(new URL('GUIDE.md', root), 'utf8');
// content:build stamps SITE_ORIGIN into the files on disk before the tests run.
// Empty config is the published default; readSiteConfig() is the origin in this process.
const defaultOrigin = 'https://melbourne-field-guide.pages.dev/';
const siteConfig = readSiteConfig();
const pages = renderPublicSite(siteConfig);
const origin = siteConfig.origin + siteConfig.basePath;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function canonical(html) {
  return html.match(/<link rel="canonical" href="([^"]+)">/)[1];
}

function hreflang(html) {
  return Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)]
    .map(match => [match[1], match[2]]));
}

test('published narration revisions stay stable for the existing Inworld voices', () => {
  assert.equal(getTrack('site/flinders', 'en').revision, 'e7267c6115e84ca8');
  assert.equal(getTrack('site/flinders', 'ru').revision, '4f9c063bd80120cf');
  assert.equal(getTrack('history', 'en').revision, 'a6efc20bbc0f2466');
  assert.equal(getTrack('history', 'ru').revision, '0abecf8ac59edd5a');
  assert.equal(getTrack('transport', 'en').revision, '75f7b79ec27dd535');
  assert.equal(getTrack('transport', 'ru').revision, 'df5ae9932b40fe99');
  assert.equal(getTrack('site/flinders', 'en').provider, 'inworld');
  assert.equal(getTrack('site/flinders', 'ja').provider, 'elevenlabs');
  assert.equal(isAudioReady(getTrack('site/flinders', 'ja')), false);
  assert.equal(isAudioReady(getTrack('site/flinders', 'en')), true);
  assert.equal(tracksForRun(allTracks(), {}).some(track => track.provider === 'elevenlabs'), false);
  assert.equal(tracksForRun(allTracks(), { ELEVENLABS_API_KEY: 'present' }).length, allTracks().length);
});

test('an explicit language parameter wins, and unsupported values are ignored', () => {
  assert.equal(resolveLanguage('ru', 'en'), 'ru');
  assert.equal(resolveLanguage('en', 'ru'), 'en');
  assert.equal(resolveLanguage(null, 'ru'), 'ru');
  assert.equal(resolveLanguage('', null), defaultLanguage().code);
  assert.equal(resolveLanguage('zz', 'ru'), 'ru');
  assert.equal(resolveLanguage('RU', 'en'), 'en');
  assert.equal(resolveLanguage('zh-hans', 'en'), 'zh-hans');
  assert.equal(resolveLanguage('zh-Hans', null), 'en');
  assert.equal(resolveLanguage(' ru ', 'en'), 'en');
});

test('the app does not choose a language from the browser or a hardcoded pair', async () => {
  const app = await readFile(new URL('app.js', root), 'utf8');
  const routing = await readFile(new URL('languages.js', root), 'utf8');
  assert.equal(app.includes('navigator.language'), false);
  assert.equal(routing.includes('navigator.language'), false);
  assert.match(app, /resolveLanguage/);
  assert.match(app, /languages\.map/);
  assert.match(app, /language-menu/);
  assert.match(app, /<select/);
  assert.match(app, /documentElement\.dir/);
  assert.match(app, /searchParams\.set\('lang'/);
  assert.doesNotMatch(app, /\['en',\s*'ru'\]/);
  assert.doesNotMatch(app, /<option[^>]*>English</);
});

test('static pages, canonicals, hreflang, sitemap and robots agree', async () => {
  for (const [name, html] of Object.entries(pages.files)) {
    assert.equal(await readFile(new URL(name, root), 'utf8'), html, name);
  }
  const ru = pages.files['ru/index.html'];
  const en = pages.files['en/index.html'];
  const ruRoute = pages.files['ru/walking-route/index.html'];
  const enRoute = pages.files['en/walking-route/index.html'];
  assert.match(ru, /Аудиогид по Мельбурну на русском/);
  assert.match(ruRoute, /Пешеходный маршрут по центру Мельбурна/);
  assert.match(ru, /не заказанная экскурсия/);
  const expectedLocs = [origin];
  expectedLocs.push(origin + 'field-notes/', ...notes.map(note => origin + 'field-notes/' + note.slug + '/'));
  for (const language of languages) {
    const landing = pages.files[language.code + '/index.html'];
    const route = pages.files[language.code + '/walking-route/index.html'];
    const htmlOpen = '<html lang="' + language.htmlLang + '"' + (language.dir === 'rtl' ? ' dir="rtl"' : '') + '>';
    assert.ok(landing.includes(htmlOpen), language.code);
    assert.ok(route.includes(htmlOpen), language.code);
    const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
    assert.ok(route.includes(escapeHtml(labels['ui.loop.intro'][language.code])), language.code);
    assert.doesNotMatch(landing + route, /noindex/i);
    for (const html of [landing, route]) {
      const scripts = [...html.matchAll(/<script\b([^>]*)>/g)];
      const jsonLd = scripts.filter(script => /application\/ld\+json/.test(script[1]));
      const modules = scripts.filter(script => /type="module"/.test(script[1]));
      assert.equal(jsonLd.length, 1);
      assert.match(modules[0][1], /articles\.js/);
      assert.equal(modules.length, html.includes('name="posthog-key"') ? 2 : 1);
      if (modules.length === 2) assert.match(modules[1][1], /landing-analytics\.js/);
      assert.equal(scripts.length, modules.length+1);
      assert.doesNotMatch(html, /href="\//);
    }
    const landingLinks = hreflang(landing);
    const routeLinks = hreflang(route);
    assert.equal(landingLinks['x-default'], origin + 'en/');
    assert.equal(routeLinks['x-default'], origin + 'en/walking-route/');
    for (const other of languages) {
      assert.equal(landingLinks[other.htmlLang], origin + other.code + '/');
      assert.equal(routeLinks[other.htmlLang], origin + other.code + '/walking-route/');
    }
    const l = language.code;
    for (const path of ['/'+l+'/', '/'+l+'/about/', ...routes.map(r=>routePage(r,l)), ...Object.keys(places).map(id=>page(l,id))]) {
      const file = pages.files[path.slice(1)+'index.html'];
      assert.equal(canonical(file), origin+path.slice(1));
      assert.equal(Object.keys(hreflang(file)).length, languages.length+1);
      assert.doesNotMatch(file, /noindex|undefined|chatgpt\.site|\/support\//i);
      JSON.parse(file.match(/ld\+json">([\s\S]+?)<\/script>/)[1]);
      expectedLocs.push(origin+path.slice(1));
    }
  }
  expectedLocs.push(origin + 'multilingual-walking-tour/');
  const locs = [...pages.files['sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.deepEqual(locs.sort(), expectedLocs.sort());
  assert.equal([...pages.files['sitemap.xml'].matchAll(/hreflang="x-default"/g)].length, languages.length * (2 + routes.length + Object.keys(places).length));
  assert.match(pages.files['robots.txt'], new RegExp('Sitemap: ' + origin.replace(/[.]/g, '\\.') + 'sitemap\\.xml'));
  assert.doesNotMatch(pages.files['robots.txt'], /github\.io/);
  assert.equal([...pages.files['robots.txt'].matchAll(/^Disallow:/gm)].length, 0);
  assert.match(ruRoute, /href="\.\.\/\.\.\/\?lang=ru&amp;stop=flinders&amp;walk=walking-route"/);
  assert.match(ru, /href="\.\.\/\?lang=ru"/);
  assert.match(ru, /href="\.\.\/en\/"/);
  assert.match(enRoute, /href="\.\.\/\.\.\/ru\/walking-route\/"/);
});

test('a custom domain changes only absolute URLs', () => {
  const config = readSiteConfig({ SITE_ORIGIN: 'https://melbourneguide.app', SITE_BASE_PATH: '/' });
  assert.equal(readSiteConfig({}).origin, 'https://melbourne-field-guide.pages.dev');
  assert.equal(readSiteConfig({}).basePath, '/');
  assert.throws(() => readSiteConfig({ SITE_ORIGIN: 'http://melbourneguide.app' }), /https/);
  assert.throws(() => readSiteConfig({ SITE_ORIGIN: 'https://melbourneguide.app/guide' }), /path/);
  assert.equal(readSiteConfig({ SITE_BASE_PATH: '/' }).basePath, '/');
  assert.equal(siteUrl('ru/', readSiteConfig({})), defaultOrigin + 'ru/');
  const custom = renderPublicSite(config);
  for (const name of Object.keys(pages.files)) {
    assert.equal(pages.files[name].replaceAll(origin, 'https://melbourneguide.app/'), custom.files[name]);
  }
  assert.match(custom.files['ru/index.html'], /rel="canonical" href="https:\/\/melbourneguide\.app\/ru\/"/);
  assert.match(custom.files['sitemap.xml'], /<loc>https:\/\/melbourneguide\.app\/en\/walking-route\/<\/loc>/);
  assert.match(custom.files['robots.txt'], /Sitemap: https:\/\/melbourneguide\.app\/sitemap\.xml/);
});

test('an unknown translation column is rejected before publication', () => {
  const extra = guide.replace('| Key | English | Русский |', '| Key | English | Русский | Klingon |');
  assert.throws(() => parseGuide(extra), /Unknown language column/);
});

test('Cyrillic and CJK faces are in the font stack before the generic family', async () => {
  const css = await readFile(new URL('style.css', root), 'utf8');
  assert.ok(css.includes(sansStack));
  assert.ok(css.includes(serifStack));
  assert.ok(sansStack.indexOf('PingFang SC') < sansStack.indexOf('sans-serif'));
  assert.ok(sansStack.indexOf('Noto Sans CJK JP') < sansStack.indexOf('sans-serif'));
  assert.ok(sansStack.indexOf('Malgun Gothic') < sansStack.indexOf('sans-serif'));
  assert.ok(pages.files['ru/index.html'].includes(sansStack));
  assert.ok(pages.files['ru/walking-route/index.html'].includes('Noto Sans CJK SC'));
});

test('the deployment artifact keeps the app and adds the public pages', async t => {
  const dest = await mkdtemp(join(tmpdir(), 'melbourne-pages-'));
  t.after(() => rm(dest, { recursive: true, force: true }));
  execFileSync(process.execPath, ['scripts/build-voice-pages.mjs', dest, join(dest, 'recordings')], {
    cwd: rootPath,
    env: { ...process.env, VOICE_WORKER_URL: 'https://voice.example.com/audio', SITE_ORIGIN: '', SITE_BASE_PATH: '' },
  });
  for (const language of languages) {
    for (const file of [language.code + '/index.html', language.code + '/walking-route/index.html']) {
      assert.equal((await stat(join(dest, file))).isFile(), true, file);
    }
  }
  for (const file of ['sitemap.xml', 'robots.txt', 'index.html', 'app.js', 'sw.js', 'manifest.webmanifest', 'languages.js',
    'hosts/index.html', 'welcome.svg', 'articles.js', 'walks.css', 'en/flinders-street-station/index.html', 'walking-route.js', 'audio-ready.js', 'icons/icon-192.png', 'assets/fonts/dm-sans-latin-400-normal.woff2', 'style.css']) {
    assert.equal((await stat(join(dest, file))).isFile(), true, file);
  }
  for (const file of ['notes.css', 'index.html', ...notes.map(note => note.slug + '/index.html')]) {
    assert.ok((await stat(join(dest, 'field-notes', file))).isFile());
  }
  assert.match(await readFile(join(dest, 'audio-ready.js'), 'utf8'), /export const readyAudio = \[]/);
  await assert.rejects(stat(join(dest, 'CNAME')));
  await assert.rejects(stat(join(dest, 'backend')));
  await assert.rejects(stat(join(dest, 'tests')));
  await assert.rejects(stat(join(dest, 'GUIDE.md')));
  assert.ok((await stat(join(dest, 'multilingual-walking-tour/index.html'))).isFile());
  const packed = await readFile(join(dest, 'ru/index.html'), 'utf8');
  assert.match(packed, /Аудиогид по Мельбурну на русском/);
  assert.match(packed, new RegExp('rel="canonical" href="' + escapeRegExp(origin + 'ru/') + '"'));
  const precache = await readFile(join(dest, 'precache.js'), 'utf8');
  assert.match(precache, /\.\/index\.html/);
  assert.match(precache, /\.\/app\.js/);
  assert.match(precache, /\.\/languages\.js/);
  assert.match(precache, /\.\/manifest\.webmanifest/);
  assert.match(precache, /\.\/assets\/fonts\/dm-sans-latin-400-normal\.woff2/);
  assert.match(precache, /\.\/walking-route\.js/);
  assert.doesNotMatch(precache, /zh-hans\/index\.html/);
  assert.doesNotMatch(precache, /ru\/index\.html/);
  assert.doesNotMatch(precache, /walking-route\/index\.html/);
  assert.doesNotMatch(precache, /sitemap\.xml/);
  assert.doesNotMatch(precache, /robots\.txt/);
});

test('Cloudflare Pages output does not include a CNAME file', async t => {
  const dest = await mkdtemp(join(tmpdir(), 'melbourne-cname-'));
  t.after(() => rm(dest, { recursive: true, force: true }));
  execFileSync(process.execPath, ['scripts/build-voice-pages.mjs', dest, join(dest, 'recordings')], {
    cwd: rootPath,
    env: {
      ...process.env,
      VOICE_WORKER_URL: 'https://voice.example.com/audio',
      SITE_ORIGIN: 'https://melbourneguide.app',
      SITE_BASE_PATH: '/',
    },
  });
  await assert.rejects(stat(join(dest, 'CNAME')));
});

test('the dev server serves language directories, the sitemap and robots.txt', async t => {
  const port = 41731;
  const child = spawn(process.execPath, ['server.mjs', '--port=' + port], {
    cwd: rootPath,
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  t.after(() => child.kill());
  const base = 'http://127.0.0.1:' + port;
  const started = Date.now();
  let ready = false;
  while (Date.now() - started < 5000) {
    try {
      const probe = await fetch(base + '/');
      if (probe.ok) { ready = true; break; }
    } catch { /* The process is still binding the port. */ }
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  assert.equal(ready, true, stderr);
  const ru = await fetch(base + '/ru/');
  assert.equal(ru.status, 200);
  assert.match(ru.headers.get('content-type'), /text\/html/);
  assert.match(await ru.text(), /Аудиогид по Мельбурну на русском/);
  const route = await fetch(base + '/en/walking-route');
  assert.equal(route.status, 200);
  assert.match(await route.text(), /A walking route through central Melbourne/);
  const bare = await fetch(base + '/ru');
  assert.equal(bare.status, 200);
  const sitemap = await fetch(base + '/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(await sitemap.text(), new RegExp(escapeRegExp(origin + 'ru/walking-route/')));
  const robots = await fetch(base + '/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(await robots.text(), new RegExp('Sitemap: ' + escapeRegExp(origin + 'sitemap.xml')));
  assert.doesNotMatch(await (await fetch(base + '/robots.txt')).text(), /github\.io/);
  const app = await fetch(base + '/?lang=ru');
  assert.equal(app.status, 200);
  assert.match(await app.text(), /app\.js/);
  assert.equal(languages.length >= 2, true);
});

test('every locale has a standalone About heading and route-specific search summaries', () => {
  for (const {code} of languages) {
    assert.equal(pages.files[code+'/about/index.html'].match(/<h1>/g)?.length, 1);
    for (const route of routes) {
      const html = pages.files[routePage(route,code).slice(1)+'index.html'];
      const duration = new Intl.NumberFormat(code, {style:'unit',unit:'minute',unitDisplay:'long'}).format(route.min);
      assert.ok(html.match(/<title>(.*?)<\/title>/)[1].includes(duration));
      const description = html.match(/name="description" content="(.*?)"/)[1];
      const entity = JSON.parse(html.match(/ld\+json">([\s\S]+?)<\/script>/)[1]);
      assert.ok(description.includes('→') || description.includes('←'));
      assert.ok(entity.description.includes(places[route.stops[0]].name[code]));
      assert.ok(entity.description.includes(places[route.stops[route.loop?1:route.stops.length-1]].name[code]));
    }
  }
});

test('English readers can reach every translated guide with or without JavaScript', async () => {
  const shell = await readFile(new URL('index.html', root), 'utf8');
  const english = new Intl.DisplayNames(['en'], { type: 'language' });
  for (const [html, prefix] of [[shell, '/'], [pages.files['en/index.html'], '../']]) {
    const directory = html.match(/<nav class="guide-languages"[^>]+>([\s\S]+?)<\/nav>/)?.[1];
    assert.ok(directory);
    assert.equal((directory.match(/<a /g) || []).length, languages.length);
    for (const { code, htmlLang, nameKey } of languages) {
      const nativeName = labels['ui.' + nameKey][code];
      assert.ok(directory.includes(`href="${prefix}${code}/" hreflang="${htmlLang}">` +
        `<bdi lang="${htmlLang}">${nativeName}</bdi><span>${english.of(htmlLang)} audio guide</span>`), code);
    }
  }
});

test('each language has a localised guide, short walk and return path from every child page', () => {
  const titles = new Set();
  for (const { code } of languages) {
    const html = pages.files[code + '/index.html'];
    const field = key => labels['seo.landing.' + key][code];
    const schema = JSON.parse(html.match(/ld\+json">([\s\S]+?)<\/script>/)[1]);
    titles.add(schema.name);
    assert.equal(schema.name, field('title'));
    assert.equal(schema.description, field('description'));
    assert.ok(html.includes('<h1>' + field('heading') + '</h1>'), code);
    assert.ok(html.includes('<summary>' + field('shortQuestion') + '</summary>'), code);
    assert.ok(html.includes(field('shortAnswer') + ` <a href="../${code}/walking-route/">`), code);
    for (const [path, child] of Object.entries(pages.files)) {
      if (!path.startsWith(code + '/') || path === code + '/index.html') continue;
      assert.ok(child.includes(`<footer><a href="../../${code}/">${field('heading')}</a>`), path);
    }
  }
  assert.equal(titles.size, languages.length);
});

test('translated landing pages identify their language in English alongside the local heading', () => {
  const english = new Intl.DisplayNames(['en'], { type: 'language' });
  for (const { code, htmlLang } of languages) {
    const html = pages.files[code + '/index.html'];
    const label = code === 'en' ? labels['ui.hero.region'].en :
      `<bdi lang="en" dir="ltr">Melbourne guide in ${english.of(htmlLang)}</bdi>`;
    assert.ok(html.includes(`<span class="eyebrow">${label}</span><h1>${labels['seo.landing.heading'][code]}</h1>`), code);
  }
  assert.ok(pages.files['id/index.html'].includes('Melbourne guide in Indonesian</bdi>'));
});

test('multilingual groups can open the same route in each language', async () => {
  const html = pages.files['multilingual-walking-tour/index.html'];
  assert.equal(canonical(html), origin + 'multilingual-walking-tour/');
  assert.doesNotMatch(html, /noindex|undefined|href="\//);
  assert.match(html, /href="..\/walk-together\/"/);
  assert.match(await readFile(new URL('index.html', root), 'utf8'), /href="\/multilingual-walking-tour\/"/);
  for (const {code, htmlLang} of languages) {
    const landing = pages.files[code + '/index.html'];
    assert.ok(landing.includes('href="../multilingual-walking-tour/"'), code);
    assert.ok(landing.includes(`href="../walk-together/?lang=${code}&amp;walk=walking-route"`), code);
    assert.ok(html.includes(`href="../${code}/walking-route/" hreflang="${htmlLang}"`), code);
  }
});

test('field notes have discoverable article links, valid metadata and matching walk stops', async () => {
  const shell = await readFile(new URL('index.html', root), 'utf8');
  assert.ok(shell.includes('href="./field-notes/"'));
  const collection = pages.files['field-notes/index.html'];
  assert.equal(canonical(collection), origin + 'field-notes/');
  for (const note of notes) {
    assert.ok(collection.includes(`href="./${note.slug}/"`) || collection.includes(`href="../field-notes/${note.slug}/"`));
    const file = pages.files['field-notes/' + note.slug + '/index.html'];
    assert.equal(canonical(file), origin + 'field-notes/' + note.slug + '/');
    const article = JSON.parse(file.match(/ld\+json">([\s\S]+?)<\/script>/)[1]).mainEntity;
    assert.equal(article['@type'], 'Article');
    assert.equal(article.headline, note.title);
    assert.equal(article.mainEntityOfPage, canonical(file));
    assert.doesNotMatch(file, /undefined|noindex/);
    if (note.route) {
      const route = routes.find(r => r.key === note.route);
      assert.ok(file.includes('href="../..' + routePage(route, 'en') + '"'));
      assert.deepEqual(note.sections.filter(s => s.stop).map(s => s.stop), route.stops);
    }
  }
});
