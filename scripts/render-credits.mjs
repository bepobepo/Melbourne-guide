// Keep the page readable offline without running JavaScript.
import { languages, defaultLanguage } from '../languages.js';
import { sansStack, serifStack } from './font-stack.mjs';

export function renderCredits(text, sections, images) {
  const ordered = [defaultLanguage(), ...languages.filter(language => language !== defaultLanguage())];
  const escape = value => String(value).replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const label = (key, lang) => escape(text('ui.credits.' + key, lang));

  function card(image) {
    const site = sections['site.' + image.id];
    if (!site) throw new Error('No matching guide entry for image ' + image.id);
    const names = ordered.map(language => ({ language, name: escape(site[language.code].name) }));
    const title = image.source ? '<a href="' + escape(image.source) + '">' + names[0].name + '</a>' : names[0].name;
    const details = names.slice(1).map(item => '<p lang="' + item.language.htmlLang + '"' + (item.language.dir === 'rtl' ? ' dir="rtl"' : '') + '>' + item.name + '</p>');
    if (image.type === 'illustration' || image.type === 'engraving') {
      const key = image.type === 'engraving' ? 'historicalArt' : 'fieldArt';
      const year = image.year ? ' (' + escape(image.year) + ')' : '';
      const arts = ordered.map((language, index) => {
        const body = label(key, language.code) + year;
        const dir = language.dir === 'rtl' ? ' dir="rtl"' : '';
        return index === 0 ? body : '<span lang="' + language.htmlLang + '"' + dir + '>' + body + '</span>';
      }).join(' · ');
      details.push('<p>' + arts + '</p>');
    }
    if (image.author && image.license_url) {
      details.push('<p>' + escape(image.author) + ' · <a href="' + escape(image.license_url) + '">' + escape(image.license) + '</a></p>');
    }
    return '    <li><img src="./assets/' + escape(image.id) + '.jpg" loading="lazy" alt=""><div><h2>' + title + '</h2>' + details.join('') + '</div></li>';
  }

  return `<!doctype html>
<html lang="${defaultLanguage().htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#203f34">
  <title>${label('title', defaultLanguage().code)} · ${escape(text('ui.brand.name', defaultLanguage().code))}</title>
  <link rel="icon" href="./icons/apple-touch-icon.png">
  <style>
    @font-face {font-family:"DM Sans";src:url("./assets/fonts/dm-sans-latin-400-normal.woff2");font-display:swap}
    @font-face {font-family:"DM Serif Text";src:url("./assets/fonts/dm-serif-text-latin-400-normal.woff2");font-display:swap}
    @font-face {font-family:"Noto Sans Hebrew";src:url("./assets/fonts/noto-sans-hebrew-hebrew-400-normal.woff2");font-display:swap;unicode-range:U+0590-05FF,U+FB1D-FB4F}
    @font-face {font-family:"Noto Serif Hebrew";src:url("./assets/fonts/noto-serif-hebrew-hebrew-400-normal.woff2");font-display:swap;unicode-range:U+0590-05FF,U+FB1D-FB4F}
    @font-face {font-family:"Noto Sans Arabic";src:url("./assets/fonts/noto-sans-arabic-arabic-400-normal.woff2");font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E}
    @font-face {font-family:"Noto Naskh Arabic";src:url("./assets/fonts/noto-naskh-arabic-arabic-400-normal.woff2");font-display:swap;unicode-range:U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E}
    * {box-sizing:border-box}
    body {margin:0;background:#f7f5ed;color:#203f34;font:1rem/1.5 ${sansStack}}
    main {max-width:54rem;margin:auto;padding:clamp(20px,5vw,64px)}
    h1,h2 {font-family:${serifStack};font-weight:400;line-height:1.15}
    h1 {font-size:clamp(2.2rem,5vw,3.5rem);margin:2rem 0 1rem}
    h1 small {font:normal 1.25rem/1.5 Georgia,serif;display:block;margin-top:.25rem}
    a {color:inherit;text-underline-offset:.2em}
    ul {padding:0;list-style:none;margin:2rem 0}
    li {display:flex;align-items:center;gap:1rem;border-top:1px solid #ccc9ba;padding:1rem 0}
    li img {width:clamp(5.5rem,18vw,10rem);height:clamp(4.5rem,12vw,6.8rem);object-fit:cover;border-radius:3px}
    p {margin:.25rem 0;font-size:.95rem}
    h2 {font-size:1.25rem;margin:0 0 .35rem}
    a:focus-visible {outline:3px solid #ad552c;outline-offset:3px}
  </style>
</head>
<body><main>
  <a href="./">← ${ordered.map((language, index) => index === 0 ? label('back', language.code) : '<span lang="' + language.htmlLang + '"' + (language.dir === 'rtl' ? ' dir="rtl"' : '') + '>' + label('back', language.code) + '</span>').join(' · ')}</a>
    <h1>${label('title', ordered[0].code)}${ordered.slice(1).map(language => '<small lang="' + language.htmlLang + '"' + (language.dir === 'rtl' ? ' dir="rtl"' : '') + '>' + label('title', language.code) + '</small>').join('')}</h1>
  ${ordered.map((language, index) => '<p' + (index ? ' lang="' + language.htmlLang + '"' + (language.dir === 'rtl' ? ' dir="rtl"' : '') : '') + '>' + label('note', language.code) + '</p>').join('\n  ')}
  <ul>
${images.map(card).join('\n')}
  </ul>
</main></body>
</html>
`;
}
