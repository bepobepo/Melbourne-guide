import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { languages, defaultLanguage } from '../languages.js';
import { readSiteConfig, siteUrl } from '../site.config.mjs';
import { readPosthogConfig, applyPosthogToHtml } from './posthog-config.mjs';
import { walkingLoop } from '../walking-route.js';
import { sansStack, serifStack } from './font-stack.mjs';
import { sections, text } from '../guide-copy.js';
import { sites } from '../sites.js';

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function jsonLd(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function asset(depth, path) {
  return '../'.repeat(depth) + String(path).replace(/^\.\//, '');
}

function appHref(depth, lang, { hash = '', stop = '' } = {}) {
  const params = new URLSearchParams();
  params.set('lang', lang);
  if (stop) params.set('stop', stop);
  return '../'.repeat(depth) + '?' + params.toString() + (hash ? '#' + hash : '');
}

function languageHref(depth, kind, language) {
  const target = kind === 'landing' ? language.code + '/' : language.code + '/walking-route/';
  return '../'.repeat(depth) + target;
}

function pagePath(language, kind) {
  return kind === 'landing' ? language.code + '/' : language.code + '/walking-route/';
}

function alternates(kind, config) {
  const links = languages.map(language => ({
    hreflang: language.htmlLang,
    href: siteUrl(pagePath(language, kind), config),
  }));
  links.push({
    hreflang: 'x-default',
    href: siteUrl(pagePath(defaultLanguage(), kind), config),
  });
  return links;
}

function stopById(id) {
  const site = sites.find(item => item.id === id);
  if (!site) throw new Error('Walking route is missing ' + id);
  return site;
}

function head({ language, kind, title, description, config, depth }) {
  const canonical = siteUrl(pagePath(language, kind), config);
  const image = siteUrl('assets/melbourne-field-guide-social-v3.jpg', config);
  const imageAlt = text('seo.landing.imageAlt', language.code);
  const brand = text('ui.brand.name', language.code);
  const prefix = asset(depth, '');
  const alternateLocales = languages
    .filter(item => item.code !== language.code)
    .map(item => `<meta property="og:locale:alternate" content="${item.ogLocale}">`)
    .join('\n  ');
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#203f34">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  ${alternates(kind, config).map(link => `<link rel="alternate" hreflang="${link.hreflang}" href="${escapeHtml(link.href)}">`).join('\n  ')}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(brand)}">
  <meta property="og:locale" content="${language.ogLocale}">
  ${alternateLocales}
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(imageAlt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">
  <meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}">
  <link rel="icon" href="${prefix}icons/apple-touch-icon.png">
  <style>
    @font-face{font-family:"DM Sans";src:url("${prefix}assets/fonts/dm-sans-latin-400-normal.woff2") format("woff2");font-weight:400;font-display:swap}
    @font-face{font-family:"DM Sans";src:url("${prefix}assets/fonts/dm-sans-latin-700-normal.woff2") format("woff2");font-weight:700;font-display:swap}
    @font-face{font-family:"DM Serif Text";src:url("${prefix}assets/fonts/dm-serif-text-latin-400-normal.woff2") format("woff2");font-weight:400;font-display:swap}
    @font-face{font-family:"Noto Sans Hebrew";src:url("${prefix}assets/fonts/noto-sans-hebrew-hebrew-400-normal.woff2") format("woff2");font-weight:400;font-display:swap;unicode-range:U+0590-05FF,U+FB1D-FB4F}
    @font-face{font-family:"Noto Sans Hebrew";src:url("${prefix}assets/fonts/noto-sans-hebrew-hebrew-700-normal.woff2") format("woff2");font-weight:700;font-display:swap;unicode-range:U+0590-05FF,U+FB1D-FB4F}
    @font-face{font-family:"Noto Serif Hebrew";src:url("${prefix}assets/fonts/noto-serif-hebrew-hebrew-400-normal.woff2") format("woff2");font-weight:400;font-display:swap;unicode-range:U+0590-05FF,U+FB1D-FB4F}
    @font-face{font-family:"Noto Sans Arabic";src:url("${prefix}assets/fonts/noto-sans-arabic-arabic-400-normal.woff2") format("woff2");font-weight:400;font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E}
    @font-face{font-family:"Noto Sans Arabic";src:url("${prefix}assets/fonts/noto-sans-arabic-arabic-700-normal.woff2") format("woff2");font-weight:700;font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E}
    @font-face{font-family:"Noto Naskh Arabic";src:url("${prefix}assets/fonts/noto-naskh-arabic-arabic-400-normal.woff2") format("woff2");font-weight:400;font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E}
    *{box-sizing:border-box}
    body{margin:0;background:#f7f5ed;color:#243e33;font:1rem/1.6 ${sansStack}}
    a{color:inherit}
    a:focus-visible{outline:3px solid #aa5837;outline-offset:3px}
    .skip{position:absolute;inset-inline-start:12px;top:-40px;background:#fff;padding:8px 12px}
    [dir="rtl"] h1,[dir="rtl"] h2,[dir="rtl"] h3{letter-spacing:0}
    [dir="rtl"] .address,[dir="rtl"] .stops{text-align:start}
    .skip:focus{top:8px}
    header,footer{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;justify-content:space-between}
    header,main,footer{width:min(44rem,calc(100% - 32px));margin-inline:auto}
    header{padding:18px 0;border-bottom:1px solid #dcded1}
    .brand{font-family:${serifStack};font-size:1.35rem;text-decoration:none}
    nav{display:flex;flex-wrap:wrap;gap:8px 14px}
    nav a[aria-current="page"]{font-weight:700}
    main{padding:28px 0 12px}
    h1,h2,h3{font-family:${serifStack};font-weight:400;line-height:1.15;letter-spacing:-.03em}
    h1{font-size:clamp(2rem,6vw,3.15rem);margin:0 0 12px}
    h2{font-size:1.7rem;margin:1.6rem 0 .4rem}
    h3{font-size:1.25rem;margin:0 0 .3rem}
    p{margin:0 0 .9rem}
    .notice{background:#f3eee0;border:1px solid #dfd5be;border-radius:10px;padding:12px 14px;font-weight:700}
    .actions{display:flex;flex-wrap:wrap;gap:12px 18px;align-items:center;margin:16px 0 8px}
    .open{display:inline-block;background:#203f34;color:#fffdf4;text-decoration:none;border-radius:6px;padding:12px 16px;font-weight:700}
    .hero-img,.stops img{display:block;width:100%;height:auto;border-radius:10px;margin:8px 0 16px}
    .stops{list-style:none;padding:0;margin:0}
    .stops li{border-top:1px solid #dcded1;padding:16px 0}
    .stops img{max-height:240px;object-fit:cover}
    .address{color:#687168;font-size:.95rem}
    footer{border-top:1px solid #dcded1;padding:16px 0 32px;color:#5c675c;font-size:.95rem}
  </style>
</head>`;
}

function structuredData(language, kind, title, description, config) {
  const canonical = siteUrl(pagePath(language, kind), config);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: canonical,
    inLanguage: language.htmlLang,
    isAccessibleForFree: true,
    isPartOf: {
      '@type': 'WebSite',
      name: text('ui.brand.name', language.code),
      url: siteUrl('', config),
    },
    about: {
      '@type': 'Place',
      name: 'Melbourne CBD',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Melbourne',
        addressRegion: 'VIC',
        addressCountry: 'AU',
      },
    },
  };
  if (kind === 'landing') {
    data.primaryImageOfPage = siteUrl('assets/melbourne-field-guide-social-v3.jpg', config);
  } else {
    data.mainEntity = {
      '@type': 'ItemList',
      itemListElement: walkingLoop.stops.map((id, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: stopById(id).name[language.code],
        url: siteUrl('?lang=' + language.code + '&stop=' + id, config),
      })),
    };
  }
  return `<script type="application/ld+json">${jsonLd(data)}</script>`;
}

function chrome(language, kind, depth, body) {
  const code = language.code;
  const brand = escapeHtml(text('ui.brand.name', code));
  const navLabel = escapeHtml(text('ui.language.label', code));
  const links = languages.map(item => {
    const current = item.code === code ? ' aria-current="page"' : '';
    const name = escapeHtml(text('ui.' + item.nameKey, item.code));
    return `<a href="${languageHref(depth, kind, item)}" hreflang="${item.htmlLang}" lang="${item.htmlLang}"${current}>${name}</a>`;
  }).join('');
  const install = escapeHtml(text('ui.footer.install', code));
  const credits = escapeHtml(text('ui.footer.credits', code));
  return `<body>
  <a class="skip" href="#content">${escapeHtml(text('ui.nav.skip', code))}</a>
  <header>
    <a class="brand" href="${escapeHtml(appHref(depth, code))}">${brand}</a>
    <nav aria-label="${navLabel}">${links}</nav>
  </header>
  <main id="content">
    ${body}
  </main>
  <footer>
    <a href="${asset(depth, 'install.html')}#${code}">${install}</a>
    <a href="${asset(depth, 'photo-credits.html')}">${credits}</a>
  </footer>
</body>`;
}

function landingPage(language, config, posthog) {
  const code = language.code;
  const title = text('seo.landing.title', code);
  const description = text('seo.landing.description', code);
  const documentTitle = title + ' · ' + text('ui.brand.name', code);
  const depth = 1;
  const copy = key => escapeHtml(text(key, code));
  const body = `
    <h1>${copy('seo.landing.heading')}</h1>
    <p class="notice">${copy('seo.landing.selfGuided')}</p>
    <p>${copy('seo.landing.lede')}</p>
    <p class="actions"><a class="open" href="${escapeHtml(appHref(depth, code))}">${copy('seo.landing.open')}</a>
      <a href="./walking-route/">${copy('seo.landing.routeLink')}</a></p>
    <img class="hero-img" src="${asset(depth, 'assets/melbourne-field-guide-social-v3.jpg')}" width="1200" height="630" alt="${copy('seo.landing.imageAlt')}">
    <section>
      <h2>${copy('seo.landing.coversTitle')}</h2>
      <p>${copy('seo.landing.coversBody')}</p>
    </section>
    <section>
      <h2>${copy('seo.landing.routeTitle')}</h2>
      <p>${copy('seo.landing.routeBody')}</p>
      <p><a href="./walking-route/">${copy('seo.landing.routeLink')}</a></p>
    </section>
    <section>
      <h2>${copy('seo.landing.audioTitle')}</h2>
      <p>${copy('seo.landing.audioBody')}</p>
    </section>
    <section>
      <h2>${copy('seo.landing.practicalTitle')}</h2>
      <p>${copy('seo.landing.practicalBody')}</p>
      <p><a href="${escapeHtml(appHref(depth, code, { hash: 'info' }))}">${copy('seo.landing.practicalLink')}</a></p>
    </section>`;
  return documentOf(language, 'landing', documentTitle, description, config, depth, body, posthog);
}

function routePage(language, config, posthog) {
  const code = language.code;
  const title = text('seo.route.title', code);
  const description = text('seo.route.description', code);
  const documentTitle = title + ' · ' + text('ui.brand.name', code);
  const depth = 2;
  const copy = key => escapeHtml(text(key, code));
  const items = walkingLoop.stops.map(id => {
    const site = stopById(id);
    const href = escapeHtml(appHref(depth, code, { stop: id }));
    return `<li><article>
      <img src="${asset(depth, site.image)}" alt="${escapeHtml(site.alt[code])}">
      <h3><a href="${href}">${escapeHtml(site.name[code])}</a></h3>
      <p class="address" dir="ltr">${escapeHtml(site.address)}</p>
      <p>${escapeHtml(site.summary[code])}</p>
      <p><a href="${escapeHtml(site.source)}" target="_blank" rel="noopener noreferrer">${copy('ui.site.readMore')}</a></p>
    </article></li>`;
  }).join('\n');
  const returning = stopById(walkingLoop.returnsTo);
  const body = `
    <h1>${copy('seo.route.heading')}</h1>
    <p class="notice">${copy('seo.landing.selfGuided')}</p>
    <p>${copy('seo.route.note')}</p>
    <p class="actions"><a class="open" href="${escapeHtml(appHref(depth, code))}">${copy('seo.landing.open')}</a>
      <a href="../">${copy('seo.route.back')}</a></p>
    <section>
      <h2>${copy('seo.route.directionsTitle')}</h2>
      <p>${copy('ui.loop.intro')}</p>
    </section>
    <section>
      <h2>${copy('seo.route.stopsTitle')}</h2>
      <ol class="stops">
        ${items}
        <li><a href="${escapeHtml(appHref(depth, code, { stop: returning.id }))}">${copy('ui.loop.return')}</a></li>
      </ol>
    </section>
    <p><a href="${escapeHtml(appHref(depth, code, { hash: 'info' }))}">${copy('seo.landing.practicalLink')}</a></p>`;
  return documentOf(language, 'route', documentTitle, description, config, depth, body, posthog);
}

function documentOf(language, kind, title, description, config, depth, body, posthog = null) {
  // These documents are readable without JavaScript. They do not register the
  // service worker or link the web app manifest, so installation stays on the
  // guide itself and the manifest scope stays the site root. Analytics, when
  // configured, is a deferred module and is omitted entirely otherwise.
  const htmlHead = head({ language, kind, title, description, config, depth })
    .replace('</head>', structuredData(language, kind, title, description, config) + '\n</head>');
  const html = `<!doctype html>
<html lang="${language.htmlLang}"${language.dir === 'rtl' ? ' dir="rtl"' : ''}>
${htmlHead}
${chrome(language, kind, depth, body)}
</html>
`;
  return applyPosthogToHtml(html, posthog, {
    scriptSrc: posthog ? asset(depth, 'landing-analytics.js') : '',
  });
}

function sitemap(config) {
  const urls = languages.flatMap(language => ['landing', 'route'].map(kind => {
    const loc = siteUrl(pagePath(language, kind), config);
    const links = alternates(kind, config).map(link =>
      `    <xhtml:link rel="alternate" hreflang="${link.hreflang}" href="${escapeHtml(link.href)}"/>`).join('\n');
    return `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n${links}\n  </url>`;
  }));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
}

function robots(config) {
  return `User-agent: *
Allow: /

Sitemap: ${siteUrl('sitemap.xml', config)}
`;
}

export function renderPublicSite(config = readSiteConfig(), posthog = readPosthogConfig()) {
  const files = {};
  for (const language of languages) {
    files[language.code + '/index.html'] = landingPage(language, config, posthog);
    files[language.code + '/walking-route/index.html'] = routePage(language, config, posthog);
  }
  files['sitemap.xml'] = sitemap(config);
  files['robots.txt'] = robots(config);
  // Touch the parsed guide so a missing section fails here rather than as an empty page.
  if (!sections['site.flinders']) throw new Error('GUIDE.md did not produce landmark text.');
  return { files };
}

async function writeStable(url, contents) {
  const path = fileURLToPath(url);
  await mkdir(dirname(path), { recursive: true });
  if (await readFile(path, 'utf8').catch(() => null) === contents) return;
  const temp = path + '.' + process.pid + '.tmp';
  await writeFile(temp, contents);
  await rename(temp, path);
}

export async function generateStaticPages(root = new URL('../', import.meta.url), config = readSiteConfig(), posthog = readPosthogConfig()) {
  const { files } = renderPublicSite(config, posthog);
  for (const [name, contents] of Object.entries(files)) {
    await writeStable(new URL(name, root), contents);
  }
}
