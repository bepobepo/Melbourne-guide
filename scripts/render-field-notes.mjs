import { notes } from '../content/field-notes.mjs';
import { places, page, routes, routePage } from '../walks.js';
import { applyPosthogToHtml } from './posthog-config.mjs';

const directory = '/field-notes/';
const link = note => directory + note.slug + '/';

export function renderNotes({ origin, files, urls, meta, esc, posthog }) {
  const image = note => `<img src="/assets/${note.image}.jpg" alt="${esc(places[note.image].alt.en)}">`;
  function emit(path, title, description, photo, schema, body) {
    const depth = '../'.repeat(path.split('/').length - 2);
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#203f34">
${meta(path, title, description, '/assets/' + photo + '.jpg', schema, 'en', schema['@type'] === 'Article' ? 'article' : 'website')}
<link rel="icon" href="/icons/apple-touch-icon.png"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/field-notes/notes.css">
</head>
<body class="notes">
<header><a href="/">Melbourne Field Guide</a><a href="/en/">Choose a walk →</a></header>
<main>${body}</main>
<footer><a href="/">Melbourne Field Guide</a><a href="/photo-credits.html">Photo credits</a></footer>
</body>
</html>\n`;
    files[path.slice(1) + 'index.html'] = applyPosthogToHtml(
      html.replace(/(href|src)="\//g, '$1="' + depth), posthog,
      { scriptSrc: depth + 'landing-analytics.js' });
    urls.push(`  <url><loc>${origin + path}</loc></url>`);
  }
  const slugs = new Set();
  for (const note of notes) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(note.slug) || slugs.has(note.slug)) throw new Error('Invalid or duplicate field note slug');
    slugs.add(note.slug);
    const route = routes.find(r => r.key === note.route);
    if (note.route && !route) throw new Error('Unknown route in ' + note.slug);
    const action = route ? `<a class="open-walk" href="${routePage(route, 'en')}">Open the walk · ${route.km} km →</a>` : '';
    const sections = note.sections.map(({ stop, title, paragraphs }) => {
      const stopLink = stop ? `<a href="${page('en', stop)}">${esc(places[stop].name.en)} →</a>` : '';
      return `<section><h2>${esc(title)}</h2>${paragraphs.map(p => '<p>' + esc(p) + '</p>').join('')}${stopLink}</section>`;
    }).join('\n');
    emit(link(note), note.title, note.description, note.image, {
      '@type': 'Article', headline: note.title, description: note.description, inLanguage: 'en',
      image: origin + '/assets/' + note.image + '.jpg', mainEntityOfPage: origin + link(note),
      author: note.author ? { '@type': 'Person', name: note.author } : { '@type': 'Organization', name: 'Melbourne Field Guide', url: origin + '/' }
    }, `<article>
<a class="tag" href="/field-notes/">Field notes</a> · <span class="tag">${esc(note.category)}</span>
<h1>${esc(note.title)}</h1>
${note.author ? '<p>By ' + esc(note.author) + '</p>' : ''}
<p class="lead">${esc(note.description)}</p>${action}
${image(note)}
<div class="copy"><p>${esc(note.intro)}</p>
${sections}
${action}</div>
</article>`);
  }
  emit(directory, 'Melbourne field notes', 'Practical ideas for walking around Melbourne’s CBD, with routes, meeting points and audio guides.', notes[0].image, {
    '@type': 'ItemList', itemListElement: notes.map((note, i) => ({
      '@type': 'ListItem', position: i + 1, url: origin + link(note), name: note.title
    }))
  }, `<span class="tag">Melbourne, Australia</span><h1>Field notes</h1>
${notes.map(note => `<a class="feature" href="${link(note)}">${image(note)}<div>
<span class="tag">${esc(note.category)}</span>
<h2>${esc(note.title)}</h2><p>${esc(note.description)}</p><strong>Read the guide →</strong>
</div></a>`).join('\n')}`);
}
