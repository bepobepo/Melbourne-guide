import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { languageCodes } from '../languages.js';
import { labels } from '../guide-copy.js';
import { sites } from '../sites.js';
import { describeOutboundLink } from '../analytics.js';
import { renderGuide, renderSiteOffer, renderTipBanner, renderTipSupport } from '../guides.js';
import { readTipJarUrl, applyTipJarToHtml } from '../scripts/tip-jar-config.mjs';
import {
  partnerLinks,
  partnerById,
  partnerForSite,
  partnerRel,
  normalizeHttpsUrl,
  readTipJarFromDocument,
  renderOutboundLink,
  shouldShowTipBanner,
  readTipDismissed,
  writeTipDismissed,
  createAudioSession,
  tipJarContext,
  tipJarDismissKey,
  tipJarTrackThreshold,
} from '../partners.js';

const root = new URL('../', import.meta.url);
const expected = {
  skybus: 'https://www.skybus.com.au/',
  esim: 'https://www.airalo.com/australia-esim',
  skydeck: 'https://www.melbourneskydeck.com.au/',
  tours: 'https://www.getyourguide.com/melbourne-l202/',
};

function hrefs(html) {
  return [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
}

function anchor(href, track) {
  return {
    getAttribute(name) {
      if (name === 'href') return href;
      if (name === 'data-track') return track;
      return null;
    },
    classList: { contains: () => false },
    closest: () => null,
  };
}

test('partner links are the four plain destination urls, with sponsored off', () => {
  assert.deepEqual(partnerLinks.map(link => link.id), ['skybus', 'esim', 'skydeck', 'tours']);
  const contexts = new Set();
  for (const link of partnerLinks) {
    assert.equal(link.url, expected[link.id]);
    assert.equal(link.sponsored, false);
    assert.equal(link.context, 'local_info:' + link.id);
    assert.equal(partnerRel(link), 'noopener noreferrer');
    assert.equal(contexts.has(link.context), false);
    contexts.add(link.context);
    assert.equal(partnerById(link.id), link);
  }
  assert.equal(partnerForSite('federation')?.id, 'tours');
  assert.equal(partnerForSite('flinders'), null);
  assert.equal(sites.some(site => site.id === 'federation'), true);
  assert.equal(partnerLinks.filter(link => link.site).length, 1);
});

test('local info renders the essentials in every language and omits the tip jar until a url is set', () => {
  for (const lang of languageCodes) {
    const html = renderGuide('info', lang);
    assert.equal(html.includes('class="tip-jar"'), false, lang);
    assert.equal(html.includes('data-track="tip_jar"'), false, lang);
    assert.equal(html.includes(labels['guide.tipTitle'][lang]), false, lang);
    assert.equal(html.includes('rel="sponsored"'), false, lang);
    assert.ok(html.includes(labels['guide.essentialsTitle'][lang]), lang);
    assert.match(html, /class="guide-section essentials-section"/);
    assert.equal([...html.matchAll(/class="essentials-list"/g)].length, 1);
    for (const link of partnerLinks) {
      const title = labels['guide.partner.' + link.id + '.title'][lang];
      const note = labels['guide.partner.' + link.id + '.note'][lang];
      assert.ok(title && !title.includes('\n'), lang + ' ' + link.id);
      assert.ok(note && !note.includes('\n'), lang + ' ' + link.id);
      assert.ok(html.includes(title), lang + ' title');
      assert.ok(html.includes(note), lang + ' note');
      const marked = `data-track="${link.context}"`;
      assert.equal([...html.matchAll(new RegExp(marked, 'g'))].length, 1, lang + ' ' + link.context);
      assert.match(html, new RegExp(`href="${link.url.replace(/[.]/g, '\\.')}"[^>]*${marked}|${marked}[^>]*href="${link.url.replace(/[.]/g, '\\.')}"`));
    }
    const outbound = hrefs(html).filter(href => href.startsWith('https://'));
    for (const href of Object.values(expected)) assert.ok(outbound.includes(href), lang + ' ' + href);
    assert.equal(html.includes('dir="ltr"'), false, lang);
  }

  const hebrew = renderGuide('info', 'he');
  const arabic = renderGuide('info', 'ar');
  const chinese = renderGuide('info', 'zh-hans');
  assert.ok(hebrew.includes('מה שכדאי לטיול'));
  assert.ok(hebrew.includes('אקספרס בין נמל התעופה של מלבורן לעיר.'));
  assert.ok(arabic.includes('ما يلزم للرحلة'));
  assert.ok(arabic.includes('خط سريع بين مطار ملبورن والمدينة.'));
  assert.ok(chinese.includes('出行备要'));
  assert.ok(chinese.includes('墨尔本机场和市区之间的机场快线。'));
  assert.equal(renderGuide('history', 'en').includes('skybus.com.au'), false);
  assert.equal(renderGuide('history', 'ar').includes('class="essentials-section"'), false);
});

test('a landmark repeats only the partner tied to that stop', () => {
  const offer = renderSiteOffer('federation', 'en');
  assert.match(offer, /href="https:\/\/www\.getyourguide\.com\/melbourne-l202\/"/);
  assert.match(offer, /data-track="local_info:tours"/);
  assert.match(offer, /rel="noopener noreferrer"/);
  assert.equal(offer.includes('sponsored'), false);
  assert.ok(offer.includes('Melbourne day tours'));
  assert.equal(renderSiteOffer('flinders', 'he'), '');
  assert.equal(renderSiteOffer('federation', 'he').includes('טיולי יום במלבורן'), true);
  assert.equal(renderSiteOffer('birrarung', 'ar'), '');

  const sponsored = renderOutboundLink({
    href: 'https://example.com/offer?ref=1&id=2',
    context: 'local_info:tours',
    label: 'Day tours',
    sponsored: true,
  });
  assert.match(sponsored, /rel="noopener noreferrer sponsored"/);
  assert.match(sponsored, /href="https:\/\/example\.com\/offer\?ref=1&amp;id=2"/);
  const described = describeOutboundLink(anchor('https://www.skybus.com.au/', 'local_info:skybus'), 'https://melbourneguide.app/');
  assert.equal(described.context, 'local_info:skybus');
  assert.equal(describeOutboundLink(anchor('https://shop.example/tip', tipJarContext), 'https://melbourneguide.app/he/').context, tipJarContext);
});

test('the tip jar is absent without a url and tracked when one is set', () => {
  const url = 'https://buymeacoffee.com/fieldguide?ref=1&via=guide';
  assert.equal(renderTipSupport('en', ''), '');
  assert.equal(renderTipSupport('en', '   '), '');
  assert.equal(renderTipSupport('he', 'http://example.com/tip'), '');
  assert.equal(renderTipBanner('ar', 'javascript:alert(1)'), '');

  for (const lang of ['en', 'zh-hant', 'he', 'ar']) {
    const card = renderTipSupport(lang, url);
    const banner = renderTipBanner(lang, url);
    assert.match(card, /class="tip-jar"/);
    assert.match(card, /data-track="tip_jar"/);
    assert.match(card, /target="_blank"/);
    assert.match(card, /rel="noopener noreferrer"/);
    assert.equal(card.includes('sponsored'), false);
    assert.ok(card.includes(labels['guide.tipTitle'][lang]), lang);
    assert.ok(card.includes(labels['guide.tipNote'][lang]), lang);
    assert.match(banner, /class="tip-banner"/);
    assert.match(banner, /data-tip-dismiss/);
    assert.ok(banner.includes(labels['guide.tipDismiss'][lang]), lang);
    assert.match(banner, /href="https:\/\/buymeacoffee\.com\/fieldguide\?ref=1&amp;via=guide"/);
    const info = renderGuide('info', lang, { tipJarUrl: url });
    assert.equal([...info.matchAll(/class="tip-jar"/g)].length, 1, lang);
    assert.equal(renderGuide('history', lang, { tipJarUrl: url }).includes('tip-jar'), false, lang);
  }
  assert.ok(renderTipBanner('en', url).includes('Buy me a flat white'));
  assert.ok(renderTipBanner('he', url).includes('קנו לי פלאט וייט'));
  assert.ok(renderTipBanner('ar', url).includes('اشتروا لي فلات وايت'));
});

test('the listening banner waits for two tracks and stays closed after dismiss', () => {
  const url = 'https://buymeacoffee.com/fieldguide';
  assert.equal(tipJarTrackThreshold, 2);
  assert.equal(shouldShowTipBanner({ url: '', started: 3, dismissed: false }), false);
  assert.equal(shouldShowTipBanner({ url, started: 1, dismissed: false }), false);
  assert.equal(shouldShowTipBanner({ url, started: 2, dismissed: false }), true);
  assert.equal(shouldShowTipBanner({ url, started: 4, dismissed: true }), false);
  assert.equal(shouldShowTipBanner({ url: 'not a url', started: 2, dismissed: false }), false);

  const session = createAudioSession();
  const seen = [];
  session.subscribe(count => seen.push(count));
  assert.equal(session.note('history'), 1);
  assert.equal(session.note('history'), 1);
  assert.equal(session.note('site/flinders'), 2);
  assert.deepEqual(seen, [1, 1, 2]);
  assert.equal(shouldShowTipBanner({ url, started: session.size(), dismissed: false }), true);

  const storage = { value: null, getItem: () => storage.value, setItem: (_key, value) => { storage.value = value; } };
  assert.equal(readTipDismissed(storage), false);
  assert.equal(writeTipDismissed(storage), true);
  assert.equal(storage.value, '1');
  assert.equal(readTipDismissed(storage), true);
  assert.equal(tipJarDismissKey, 'melbourne-field-guide:tip-jar-dismissed');
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(readTipDismissed(broken), false);
  assert.equal(writeTipDismissed(broken), false);
});

test('TIP_JAR_URL is injected only when it is an https url', async () => {
  assert.equal(readTipJarUrl({}), null);
  assert.equal(readTipJarUrl({ TIP_JAR_URL: '   ' }), null);
  assert.equal(normalizeHttpsUrl('http://example.com/tip'), '');
  assert.equal(normalizeHttpsUrl('https://user:pass@example.com/tip'), '');
  assert.throws(() => readTipJarUrl({ TIP_JAR_URL: 'http://example.com/tip' }), /https/);
  assert.throws(() => readTipJarUrl({ TIP_JAR_URL: 'https://user:secret@example.com/tip' }), /credentials/);
  const href = readTipJarUrl({ TIP_JAR_URL: ' https://buymeacoffee.com/fieldguide ' });
  assert.equal(href, 'https://buymeacoffee.com/fieldguide');

  const page = '<meta name="theme-color" content="#203f34">\n</head>';
  assert.equal(applyTipJarToHtml(page, null), page);
  const injected = applyTipJarToHtml(page, 'https://shop.example/tip?x=1&y=2');
  assert.match(injected, /name="tip-jar-url" content="https:\/\/shop\.example\/tip\?x=1&amp;y=2"/);
  assert.equal(applyTipJarToHtml(injected, null), page);
  const doc = {
    querySelector(selector) {
      assert.equal(selector, 'meta[name="tip-jar-url"]');
      return { getAttribute: () => 'https://shop.example/tip?x=1&y=2' };
    },
  };
  assert.equal(readTipJarFromDocument(doc), 'https://shop.example/tip?x=1&y=2');
  assert.equal(readTipJarFromDocument({ querySelector: () => null }), '');

  const index = await readFile(new URL('index.html', root), 'utf8');
  assert.equal(index.includes('tip-jar-url'), false);
  const workflow = await readFile(new URL('.github/workflows/voice-guides.yml', root), 'utf8');
  assert.match(workflow, /TIP_JAR_URL: \$\{\{ vars\.TIP_JAR_URL \|\| secrets\.TIP_JAR_URL \}\}/);
  const css = await readFile(new URL('guides.css', root), 'utf8');
  const added = css.slice(css.indexOf('.essentials-section'), css.indexOf('.guide-link {'));
  assert.match(added, /\.tip-banner \{[^}]*inset-inline:/);
  assert.match(added, /\.tip-banner button \{[^}]*margin-inline-start:/);
  assert.doesNotMatch(added, /margin-left|padding-left|text-align:\s*left/);
  const sheet = await readFile(new URL('style.css', root), 'utf8');
  assert.match(sheet, /\.site-offer\{[^}]*overflow-wrap:anywhere/);
});
