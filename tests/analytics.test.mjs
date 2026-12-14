import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { routes } from '../walks.js';
import { readSiteConfig } from '../site.config.mjs';
import { readPosthogConfig, applyPosthogToHtml } from '../scripts/posthog-config.mjs';
import { renderPublicSite } from '../scripts/build-static-pages.mjs';
import {
  analytics,
  createAnalytics,
  describeOutboundLink,
  languageFromPath,
  posthogAssetsHost,
  posthogInitOptions,
  posthogScriptUrl,
  startLandingAnalytics,
  trackType,
} from '../analytics.js';

const root = new URL('../', import.meta.url);
const configured = { key: 'phc_test', host: 'https://eu.i.posthog.com' };

function fakeDocument(baseURI = 'https://melbourneguide.app/') {
  const scripts = [];
  const listeners = [];
  const doc = {
    baseURI,
    documentElement: {
      getAttribute(name) { return name === 'dir' ? 'ltr' : null; },
    },
    head: {
      appendChild(node) {
        scripts.push(node);
        node.parentNode = doc.head;
      },
    },
    getElementsByTagName(tag) {
      return tag === 'script' ? scripts.filter(node => node.tag === 'script') : [];
    },
    createElement(tag) {
      return { tag, type: '', async: false, src: '', crossOrigin: null, onerror: null, parentNode: null };
    },
    addEventListener(type, fn) { listeners.push({ type, fn }); },
  };
  return { doc, scripts, listeners };
}

function captures(stub) {
  return [...stub].filter(item => item[0] === 'capture').map(item => ({ event: item[1], properties: item[2] }));
}

function anchor(href, { className = '', track = null, closest = {} } = {}) {
  return {
    href,
    getAttribute(name) {
      if (name === 'href') return href;
      if (name === 'data-track') return track;
      return null;
    },
    classList: { contains: name => name === className },
    closest: selector => closest[selector] ? {} : null,
  };
}

test('analytics is a no-op when the key or host is missing', () => {
  assert.equal(readPosthogConfig({}), null);
  assert.equal(readPosthogConfig({ POSTHOG_KEY: 'phc_test' }), null);
  assert.equal(readPosthogConfig({ POSTHOG_HOST: 'https://eu.i.posthog.com' }), null);
  assert.equal(readPosthogConfig({ POSTHOG_KEY: '   ', POSTHOG_HOST: '   ' }), null);
  assert.equal(analytics.enabled, false);

  const { doc, scripts } = fakeDocument();
  const win = {};
  const quiet = createAnalytics({ config: null, win, doc });
  assert.equal(quiet.enabled, false);
  assert.equal(quiet.start(), false);
  quiet.languageChanged({ from_lang: 'en', to_lang: 'ru', source: 'url' });
  quiet.tabViewed({ tab: 'explore', lang: 'en' });
  quiet.landmarkOpened({ site_id: 'flinders', site_name: 'Flinders Street', lang: 'en', source: 'list' });
  quiet.audioStarted({ track_id: 'history', track_type: 'history', lang: 'en', duration_sec: 40 });
  quiet.audioProgress({ track_id: 'history', track_type: 'history', lang: 'en', percent: 100 });
  quiet.audioPaused({ track_id: 'history', track_type: 'history', lang: 'en', percent_listened: 10 });
  quiet.nearYouRefreshed({ lang: 'en', result: 'granted', in_cbd: true });
  quiet.walkStop(routes[0], 'en', routes[0].stops[0]);
  quiet.walkCompleted(routes[0], 'en');
  quiet.audioDownloadResult(routes[0], 'en', 1);
  quiet.currencyChanged({ currency: 'JPY', lang: 'ja' });
  assert.equal(scripts.length, 0);
  assert.equal(win.posthog, undefined);
});

test('a configured helper loads PostHog asynchronously and dedupes audio milestones', () => {
  assert.equal(posthogAssetsHost('https://eu.i.posthog.com'), 'https://eu-assets.i.posthog.com');
  assert.equal(posthogAssetsHost('https://us.i.posthog.com/'), 'https://us-assets.i.posthog.com');
  assert.equal(posthogScriptUrl('https://eu.i.posthog.com'), 'https://eu-assets.i.posthog.com/static/array.js');
  assert.equal(posthogScriptUrl('https://us.i.posthog.com'), 'https://us-assets.i.posthog.com/static/array.js');
  assert.equal(trackType('site/flinders'), 'site');
  assert.equal(trackType('history'), 'history');
  assert.equal(trackType('transport'), 'transport');

  const { doc, scripts, listeners } = fakeDocument('https://melbourneguide.app/ru/');
  const win = {};
  let lang = 'ru';
  const client = createAnalytics({
    config: configured,
    win,
    doc,
    getContext: () => ({ lang, dir: lang === 'he' ? 'rtl' : 'ltr' }),
  });
  assert.equal(client.start(), true);
  assert.equal(client.start(), false);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].async, true);
  assert.equal(scripts[0].crossOrigin, 'anonymous');
  assert.equal(scripts[0].src, 'https://eu-assets.i.posthog.com/static/array.js');
  assert.doesNotThrow(() => scripts[0].onerror());
  assert.deepEqual(win.posthog._i[0][1], posthogInitOptions('https://eu.i.posthog.com'));
  assert.equal(win.posthog._i[0][0], 'phc_test');
  assert.deepEqual(win.posthog.find(item => item[0] === 'register')[1], { lang: 'ru', dir: 'ltr' });

  const track = { track_id: 'site/flinders', track_type: 'site', lang: 'en' };
  client.audioStarted({ ...track, duration_sec: 90.2 });
  client.audioProgress({ ...track, percent: 10 });
  client.audioProgress({ ...track, percent: 25 });
  client.audioProgress({ ...track, percent: 25 });
  client.audioProgress({ ...track, percent: 60 });
  client.audioProgress({ ...track, percent: 100 });
  client.audioStarted({ ...track, duration_sec: 90 });
  client.audioProgress({ ...track, percent: 30 });
  client.audioProgress({ track_id: 'transport', track_type: 'transport', lang: 'en', percent: 50 });
  client.audioPaused({ ...track, percent_listened: 33.4 });

  const events = captures(win.posthog);
  const progress = events.filter(item => item.event === 'audio_progress').map(item => item.properties.milestone);
  assert.deepEqual(progress, [25, 50, 75, 100, 25, 25, 50]);
  assert.deepEqual(events.find(item => item.event === 'audio_started').properties, {
    track_id: 'site/flinders', track_type: 'site', lang: 'en', duration_sec: 90,
  });
  assert.equal(events.filter(item => item.event === 'audio_paused')[0].properties.percent_listened, 33);

  lang = 'he';
  client.languageChanged({ from_lang: 'ru', to_lang: 'he', source: 'pill' });
  client.tabViewed({ tab: 'history', lang: 'he' });
  client.landmarkOpened({ site_id: 'flinders', site_name: 'Flinders Street Station', lang: 'he', source: 'map_pin' });
  client.nearYouRefreshed({ lang: 'he', result: 'denied', in_cbd: false });
  client.currencyChanged({ currency: 'ILS', lang: 'he' });
  const named = captures(win.posthog);
  assert.deepEqual(named.find(item => item.event === 'language_changed').properties, {
    from_lang: 'ru', to_lang: 'he', source: 'pill',
  });
  assert.deepEqual(named.find(item => item.event === 'tab_viewed').properties, { tab: 'history', lang: 'he' });
  assert.equal(named.find(item => item.event === 'landmark_opened').properties.source, 'map_pin');
  assert.deepEqual(named.find(item => item.event === 'near_you_refreshed').properties, {
    lang: 'he', result: 'denied', in_cbd: false,
  });
  assert.deepEqual(named.find(item => item.event === 'currency_changed').properties, { currency: 'ILS', lang: 'he' });
  assert.deepEqual(win.posthog.filter(item => item[0] === 'register').at(-1)[1], { lang: 'he', dir: 'rtl' });

  const click = listeners.find(item => item.type === 'click').fn;
  click({ target: { closest: () => anchor('https://www.google.com/maps/dir/?api=1&destination=1,2') } });
  click({ target: { closest: () => anchor('../?lang=he', { className: 'open' }) } });
  click({ target: { closest: () => anchor('./walking-route/') } });
  click({ target: { closest: () => anchor('https://shop.example/tip', { track: 'tip_jar' }) } });
  const links = captures(win.posthog).filter(item => item.event === 'outbound_link_clicked');
  assert.deepEqual(links.map(item => item.properties), [
    {
      href: 'https://www.google.com/maps/dir/?api=1&destination=1,2',
      host: 'www.google.com',
      context: 'directions',
      lang: 'he',
    },
    {
      href: 'https://shop.example/tip',
      host: 'shop.example',
      context: 'tip_jar',
      lang: 'he',
    },
  ]);
});

test('landing pages track calls to action into the app when analytics is configured', () => {
  assert.equal(languageFromPath('/ru/walking-route/'), 'ru');
  assert.equal(languageFromPath('/zh-hans/'), 'zh-hans');
  const { doc, listeners } = fakeDocument('https://melbourneguide.app/en/walking-route/');
  doc.documentElement.getAttribute = name => name === 'dir' ? 'rtl' : null;
  const win = {};
  const client = createAnalytics({ config: configured, win, doc });
  startLandingAnalytics({
    doc, pathname: '/he/walking-route/', analytics: client,
  });
  listeners.find(item => item.type === 'click').fn({
    target: { closest: () => anchor('../../?lang=he&stop=flinders', { className: 'open' }) },
  });
  const [click] = captures(win.posthog).filter(item => item.event === 'outbound_link_clicked');
  assert.equal(click.properties.context, 'cta');
  assert.equal(click.properties.lang, 'he');
  assert.equal(click.properties.host, 'melbourneguide.app');
  assert.match(click.properties.href, /lang=he/);
  assert.equal(win.posthog.find(item => item[0] === 'register')[1].dir, 'rtl');
});

test('describeOutboundLink ignores same-site links except configured calls to action', () => {
  const page = 'https://melbourneguide.app/en/';
  assert.equal(describeOutboundLink(anchor('#info'), page), null);
  assert.equal(describeOutboundLink(anchor('mailto:guide@example.com'), page), null);
  assert.equal(describeOutboundLink(anchor('../photo-credits.html'), page), null);
  assert.equal(describeOutboundLink(anchor('../?lang=en'), page), null);
  assert.deepEqual(describeOutboundLink(anchor('../?lang=en', { className: 'open' }), page, { appCtas: true }), {
    href: 'https://melbourneguide.app/?lang=en',
    host: 'melbourneguide.app',
    context: 'cta',
  });
  assert.equal(describeOutboundLink(anchor('https://collections.museumsvictoria.com.au/', {
    closest: { '.history-timeline, .history-layout': true },
  }), page).context, 'history');
  assert.equal(describeOutboundLink(anchor('https://transport.vic.gov.au/journey', {
    closest: { '.transport-links': true },
  }), page).context, 'transport');
  assert.equal(describeOutboundLink(anchor('https://example.com/place', {
    closest: { '.detail-links, .stops': true },
  }), page).context, 'read_more');
});

test('the build injects POSTHOG_KEY and POSTHOG_HOST only when both are set', async () => {
  assert.deepEqual(readPosthogConfig({
    POSTHOG_KEY: ' phc_test ',
    POSTHOG_HOST: 'https://us.i.posthog.com/',
  }), { key: 'phc_test', host: 'https://us.i.posthog.com' });
  assert.throws(() => readPosthogConfig({
    POSTHOG_KEY: 'phc_test',
    POSTHOG_HOST: 'http://eu.i.posthog.com',
  }), /https/);

  const config = readSiteConfig({});
  const plain = renderPublicSite(config, null);
  const built = renderPublicSite(config, { key: 'phc_test', host: 'https://us.i.posthog.com' });
  assert.equal(plain.files['en/index.html'].includes('posthog'), false);
  assert.equal(plain.files['en/walking-route/index.html'].includes('landing-analytics.js'), false);
  assert.match(built.files['en/index.html'], /name="posthog-key" content="phc_test"/);
  assert.match(built.files['en/index.html'], /name="posthog-host" content="https:\/\/us\.i\.posthog\.com"/);
  assert.match(built.files['en/index.html'], /src="\.\.\/landing-analytics\.js"/);
  assert.match(built.files['he/walking-route/index.html'], /src="\.\.\/\.\.\/landing-analytics\.js"/);
  assert.match(built.files['he/walking-route/index.html'], /name="posthog-host" content="https:\/\/us\.i\.posthog\.com"/);
  assert.equal(built.files['sitemap.xml'].includes('posthog'), false);
  assert.equal(applyPosthogToHtml(built.files['en/index.html'], null).includes('posthog'), false);

  const index = await readFile(new URL('index.html', root), 'utf8');
  assert.equal(index.includes('posthog'), false);
  const injected = applyPosthogToHtml(index, configured);
  assert.match(injected, /name="posthog-key" content="phc_test"/);
  assert.match(injected, /name="posthog-host" content="https:\/\/eu\.i\.posthog\.com"/);
  assert.equal(injected.includes('landing-analytics.js'), false);
  assert.equal(applyPosthogToHtml(injected, null), index);
  assert.equal(applyPosthogToHtml(injected, configured), injected);

  const helper = await readFile(new URL('analytics.js', root), 'utf8');
  const build = await readFile(new URL('scripts/posthog-config.mjs', root), 'utf8');
  const workflow = await readFile(new URL('.github/workflows/voice-guides.yml', root), 'utf8');
  assert.doesNotMatch(helper + build, /https:\/\/[a-z0-9.-]*posthog\.com/);
  assert.doesNotMatch(helper + build + workflow, /phc_[A-Za-z0-9]/);
  assert.match(workflow, /POSTHOG_KEY: \$\{\{ vars\.POSTHOG_KEY \|\| secrets\.POSTHOG_KEY \}\}/);
  assert.match(workflow, /POSTHOG_HOST: \$\{\{ vars\.POSTHOG_HOST \|\| secrets\.POSTHOG_HOST \}\}/);
});

function walkClient(navigationType = 'navigate') {
  const { doc } = fakeDocument();
  const win = { performance: { getEntriesByType: () => [{ type: navigationType }] } };
  const client = createAnalytics({ config: configured, win, doc });
  client.start();
  return { client, events: () => captures(win.posthog) };
}

test('a walk emits one start, new forward positions, and one explicit finish per attempt', () => {
  for (const route of routes) {
    const { client, events } = walkClient();
    const props = { walk_id: route.key, lang: 'ru', stop_count: route.stops.length };
    const stop = index => client.walkStop(route, 'ru', route.stops[index]);
    stop(0);
    stop(0);
    stop(1);
    stop(0);
    client.walkCompleted(route, 'ru');
    for (let i = 1; i < route.stops.length; i++) stop(i);
    stop(route.stops.length - 2);
    client.walkCompleted(route, 'ru');
    stop(route.stops.length - 1);
    assert.deepEqual(events(), [
      { event: 'walk_started', properties: props },
      ...route.stops.slice(1).map((_, i) => ({
        event: 'walk_progress', properties: { ...props, entry_stop: 1, stop_number: i + 2 },
      })),
    ]);
    client.walkCompleted(route, 'ru');
    client.walkCompleted(route, 'ru');
    assert.equal(events().length, route.stops.length + 1);
    assert.deepEqual(events().at(-1), {
      event: 'walk_completed', properties: { ...props, entry_stop: 1 },
    });
    stop(0);
    assert.equal(events().at(-1).event, 'walk_started');
  }
});

test('reloading or resuming an existing stop does not add a start or count that stop twice', () => {
  const route = routes[0];
  for (const navigationType of ['reload', 'back_forward']) {
    const { client, events } = walkClient(navigationType);
    client.walkStop(route, 'ja', route.stops[0]);
    assert.deepEqual(events(), []);
    client.walkStop(route, 'ja', route.stops[1]);
    assert.equal(events()[0].properties.stop_number, 2);
  }
  const { client, events } = walkClient();
  client.walkStop(route, 'he', route.stops[1]);
  client.walkStop(route, 'he', route.stops[0]);
  client.walkStop(route, 'ar', route.stops[1]);
  assert.deepEqual(events(), []);
  client.walkStop(route, 'ar', route.stops[2]);
  assert.deepEqual(events(), [{
    event: 'walk_progress',
    properties: { walk_id: route.key, lang: 'ar', stop_count: 4, entry_stop: 2, stop_number: 3 },
  }]);
});

test('download outcomes count saved recordings, including previously cached tracks', () => {
  const { client, events } = walkClient();
  const route = routes[0];
  const props = { walk_id: route.key, lang: 'zh-hans', stop_count: 4 };
  for (const saved of [4, 2, 0]) client.audioDownloadResult(route, 'zh-hans', saved);
  assert.deepEqual(events(), [
    { event: 'audio_download_result', properties: { ...props, saved_count: 4, result: 'success' } },
    { event: 'audio_download_result', properties: { ...props, saved_count: 2, result: 'partial' } },
    { event: 'audio_download_result', properties: { ...props, saved_count: 0, result: 'failure' } },
  ]);
});

test('walk analytics ignores unknown URLs, invalid stop and language values and impossible counts', () => {
  const { client, events } = walkClient();
  const route = routes[0];
  const unknown = { ...route, key: 'private' };
  client.walkStop(unknown, 'en', route.stops[0]);
  client.walkStop(route, 'en', 'private');
  client.walkStop(route, 'private', route.stops[0]);
  client.walkCompleted(unknown, 'en');
  client.audioDownloadResult(unknown, 'en', 1);
  client.audioDownloadResult(route, 'private', 1);
  for (const invalid of [NaN, -1, 1.5, route.stops.length + 1, 'error']) {
    client.audioDownloadResult(route, 'en', invalid);
  }
  assert.deepEqual(events(), []);
});
