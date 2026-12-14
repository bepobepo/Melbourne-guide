import { readFile, writeFile, rename } from 'node:fs/promises';
import { parseGuide } from './guide-markdown.mjs';
import { renderInstall } from './render-install.mjs';
import { renderCredits } from './render-credits.mjs';
import { languages, defaultLanguage } from '../languages.js';
import { readSiteConfig, siteUrl } from '../site.config.mjs';
import { readPosthogConfig, applyPosthogToHtml } from './posthog-config.mjs';
import { readTipJarUrl, applyTipJarToHtml } from './tip-jar-config.mjs';

const root = new URL('../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
async function write(name, value) {
  if (await read(name).catch(() => null) === value) return;
  const temp = new URL(name + '.' + process.pid + '.tmp', root);
  await writeFile(temp, value);
  await rename(temp, new URL(name, root));
}

const { sections, labels } = parseGuide(await read('GUIDE.md'));
function text(key, lang) {
  const value = labels[key]?.[lang];
  if (value === undefined) throw new Error('Missing guide text: ' + key + ' / ' + lang);
  return value;
}
const module = '// Generated from GUIDE.md. Edit that file, then run npm run content:build.\n'
  + 'export const sections = ' + JSON.stringify(sections, null, 2) + ';\n'
  + 'export const labels = ' + JSON.stringify(labels, null, 2) + ';\n'
  + 'export ' + text.toString() + '\n';
await write('guide-copy.js', module);
await write('install.html', renderInstall(text));

const escapeHtml = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
// Canonical URLs are fixed here, before the Pages artifact is assembled.
const config = readSiteConfig();
const posthog = readPosthogConfig();
const tipJarUrl = readTipJarUrl();
const home = siteUrl('', config);
const social = siteUrl('assets/melbourne-field-guide-social-v3.jpg', config);
const title = 'Free Melbourne CBD walking tour & audio guide · Melbourne Field Guide';
const { generateStaticPages, homeContent } = await import('./build-static-pages.mjs');
const primary = defaultLanguage();
const notes = languages.map(language => {
  const note = escapeHtml(text('seo.landing.selfGuided', language.code));
  const attr = language === primary ? '' : ` lang="${language.htmlLang}"`;
  return `<p${attr}>${note}</p>`;
}).join('');
const links = languages.map(language => {
  const name = escapeHtml(text('ui.' + language.nameKey, language.code));
  return `<a href="./${language.code}/" hreflang="${language.htmlLang}" lang="${language.htmlLang}">${name}</a>`;
}).join(' · ');
const noscript = `<noscript id="static-fallback">${notes}<p>${links}</p></noscript>`;
function replaceOnce(html, pattern, value) {
  if (!pattern.test(html)) throw new Error('The app shell is missing ' + pattern);
  return html.replace(pattern, () => value);
}
let index = await read('index.html');
index = replaceOnce(index, /<title>[\s\S]*?<\/title>/, '<title>' + escapeHtml(title) + '</title>');
index = replaceOnce(index, /<meta name="description" content="[^"]*">/,
  '<meta name="description" content="' + escapeHtml(text('ui.document.description', 'en')) + '">');
index = replaceOnce(index, /(<a class="skip" href="#main">)[\s\S]*?(<\/a>)/,
  '<a class="skip" href="#main">' + escapeHtml(text('ui.nav.skip', 'en')) + '</a>');
index = replaceOnce(index, /<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + escapeHtml(home) + '">');
index = replaceOnce(index, /<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + escapeHtml(home) + '">');
index = replaceOnce(index, /<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + escapeHtml(social) + '">');
index = replaceOnce(index, /<meta name="twitter:image" content="[^"]*">/, '<meta name="twitter:image" content="' + escapeHtml(social) + '">');
index = replaceOnce(index, /<noscript id="static-fallback">[\s\S]*?<\/noscript>/, noscript);
const description = text('ui.document.description', 'en');
for (const property of ['property="og:', 'name="twitter:']) {
  for (const [key, value] of Object.entries({title, description})) {
    const start = '<meta ' + property + key + '" content="';
    index = replaceOnce(index, new RegExp(start + '[^"]*">'), start + escapeHtml(value) + '">');
  }
}
const schema = JSON.stringify({
  '@context': 'https://schema.org', '@type': 'WebSite', name: 'Melbourne Field Guide',
  url: home, description, isAccessibleForFree: true, inLanguage: languages.map(l => l.htmlLang)
}).replaceAll('<', '\\u003c');
index = replaceOnce(index, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, '<script type="application/ld+json">' + schema + '</script>');
index = replaceOnce(index, /<!-- guide:start -->[\s\S]*?<!-- guide:end -->/, '<!-- guide:start -->' + homeContent(tipJarUrl) + '<!-- guide:end -->');
index = applyPosthogToHtml(index, posthog);
index = applyTipJarToHtml(index, tipJarUrl);
await write('index.html', index);
const manifest = JSON.parse(await read('manifest.webmanifest'));
const metadata = {
  name: text('ui.brand.name', 'en'),
  short_name: text('ui.app.shortName', 'en'),
  description: text('ui.app.description', 'en')
};
if (Object.keys(metadata).some(key => metadata[key] !== manifest[key])) {
  await write('manifest.webmanifest', JSON.stringify({ ...manifest, ...metadata }, null, 2) + '\n');
}

await write('photo-credits.html', renderCredits(text, sections, JSON.parse(await read('assets/photos.json'))));


await generateStaticPages(root, config, posthog);

const { allTracks } = await import('../voice-tracks.js');
const { readyIdsFromDirectory, audioReadyModule } = await import('./audio-ready.mjs');
const { fileURLToPath } = await import('node:url');
const readyIds = await readyIdsFromDirectory(fileURLToPath(new URL('audio/', root)), allTracks());
await write('audio-ready.js', audioReadyModule(readyIds));
