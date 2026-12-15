import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { key, locations } from './indexnow.mjs';

export async function publishSearchFiles(directory, env = process.env) {
  const xml = await readFile(join(directory, 'sitemap.xml'), 'utf8');
  if (!xml.includes('<loc>https://melbourneguide.app/</loc>')) return;
  const chinese = locations(xml).filter(url => /^\/zh-(hans|hant)\//.test(new URL(url).pathname));
  if (!chinese.length) throw new Error('Chinese pages missing from the sitemap.');
  const sitemap = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...chinese.map(url => '  <url><loc>' + url + '</loc></url>'), '</urlset>', ''].join('\n');
  await writeFile(join(directory, 'sitemap-zh.xml'), sitemap);
  await writeFile(join(directory, key + '.txt'), key);

  // These are public HTML verification codes, never private submission tokens.
  const names = {
    BAIDU_SITE_VERIFICATION: 'baidu-site-verification',
    YANDEX_VERIFICATION: 'yandex-verification',
    BING_SITE_VERIFICATION: 'msvalidate.01',
    NAVER_SITE_VERIFICATION: 'naver-site-verification',
  };
  const tags = [];
  for (const [variable, name] of Object.entries(names)) {
    const value = env[variable]?.trim();
    if (!value) continue;
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(value)) throw new Error('Invalid public code in ' + variable);
    tags.push(`<meta name="${name}" content="${value}">`);
  }
  if (tags.length) {
    const path = join(directory, 'index.html');
    const html = await readFile(path, 'utf8');
    if (!html.includes('</head>')) throw new Error('Missing homepage head.');
    await writeFile(path, html.replace('</head>', tags.join('\n') + '\n</head>'));
  }
}
