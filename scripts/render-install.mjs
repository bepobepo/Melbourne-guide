// Render the standalone install page from the same copy as the app.
import { languages, defaultLanguage } from '../languages.js';
import { sansStack, serifStack } from './font-stack.mjs';

export function renderInstall(text) {
  const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch]);
  const label = (key, lang) => escape(text('ui.' + key, lang));
  const ordered = [defaultLanguage(), ...languages.filter(language => language !== defaultLanguage())];

  function step(key, lang) {
    // Only the named OS control gets emphasis; guide prose is always plain text.
    return label('install.' + key, lang).replace(/%([a-zA-Z]+)%/g, (_, control) =>
      '<strong>' + label('install.control.' + control, lang) + '</strong>');
  }

  function section(language, primary) {
    const lang = language.code;
    const title = primary ? 'h1' : 'h2';
    const heading = primary ? 'h2' : 'h3';
    const dir = language.dir === 'rtl' ? ' dir="rtl"' : '';
    const forward = language.dir === 'rtl' ? '←' : '→';
    return `    <section id="${lang}" lang="${language.htmlLang}"${dir} aria-labelledby="${lang}-title">
      <${title} class="lang-title" id="${lang}-title">${label('install.title', lang)}</${title}>
      <p>${label('install.note', lang)}</p>
      <a class="open" href="./?lang=${lang}">${label('install.open', lang)} ${forward}</a>
      <${heading} class="platform">${label('install.ios', lang)}</${heading}>
      <ol>
        ${['iosShare', 'iosHome', 'iosAdd'].map(key => '<li>' + step(key, lang) + '</li>').join('\n        ')}
      </ol>
      <${heading} class="platform">${label('install.android', lang)}</${heading}>
      <ol>
        ${['androidMenu', 'androidInstall'].map(key => '<li>' + step(key, lang) + '</li>').join('\n        ')}
      </ol>
    </section>`;
  }

  return `<!doctype html>
<html lang="${defaultLanguage().htmlLang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#203f34">
  <title>${label('install.documentTitle', defaultLanguage().code).replace('%brand%', () => label('brand.name', defaultLanguage().code))}</title>
  <link rel="icon" href="./icons/apple-touch-icon.png">
  <style>
    @font-face { font-family: "DM Sans"; src: url("./assets/fonts/dm-sans-latin-400-normal.woff2"); font-display: swap }
    @font-face { font-family: "DM Serif Text"; src: url("./assets/fonts/dm-serif-text-latin-400-normal.woff2"); font-display: swap }
    @font-face { font-family: "Noto Sans Hebrew"; src: url("./assets/fonts/noto-sans-hebrew-hebrew-400-normal.woff2"); font-display: swap; unicode-range: U+0590-05FF, U+FB1D-FB4F }
    @font-face { font-family: "Noto Serif Hebrew"; src: url("./assets/fonts/noto-serif-hebrew-hebrew-400-normal.woff2"); font-display: swap; unicode-range: U+0590-05FF, U+FB1D-FB4F }
    @font-face { font-family: "Noto Sans Arabic"; src: url("./assets/fonts/noto-sans-arabic-arabic-400-normal.woff2"); font-display: swap; unicode-range: U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E }
    @font-face { font-family: "Noto Naskh Arabic"; src: url("./assets/fonts/noto-naskh-arabic-arabic-400-normal.woff2"); font-display: swap; unicode-range: U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200E }
    * { box-sizing: border-box }
    body { margin: 0; background: #f7f5ed; color: #203f34; font: 1rem/1.55 ${sansStack} }
    main { margin: auto; padding: 1.25rem clamp(1.1rem, 5vw, 3.4rem) 3rem; max-width: 46rem }
    header, nav, .brand { display: flex; align-items: center; gap: .75rem }
    header { flex-wrap: wrap; justify-content: space-between; border-bottom: 1px solid #c8c9b9; padding-bottom: 1rem }
    .brand { text-decoration: none; font: 1.3rem ${serifStack} }
    img { border-radius: .4rem }
    nav { flex-wrap: wrap; max-width: 100% }
    nav a { padding-block: .6rem }
    a { color: inherit; text-underline-offset: .2em }
    a:focus-visible { outline: 3px solid #ac552c; outline-offset: 3px }
    section { scroll-margin: 1rem; padding-block: 1.6rem }
    section + section { border-top: 1px solid #c8c9b9 }
    h1, h2, h3 { font-family: ${serifStack}; line-height: 1.15; font-weight: 400 }
    h1, .lang-title { margin: 0 0 .5rem; font-size: clamp(2rem, 6.5vw, 3.2rem) }
    .platform { font-size: 1.45rem; margin: 1.5rem 0 .55rem }
    p { margin: 0 0 1rem }
    ol { margin: 0; padding-inline-start: 1.6rem }
    li { padding-inline-start: .2rem; margin-bottom: .4rem }
    [dir="rtl"] h1, [dir="rtl"] h2, [dir="rtl"] h3 { letter-spacing: 0 }
    .open { display: inline-block; background: #203f34; color: #fffdf4; border-radius: .35rem; padding: .65rem 1.15rem; text-decoration: none }
  </style>
</head>
<body>
  <main>
    <header>
      <a class="brand" href="./"><img src="./icons/icon-192.png" width="38" height="38" alt="">${label('brand.name', defaultLanguage().code)}</a>
      <nav aria-label="${label('language.label', defaultLanguage().code)}">${ordered.map(language => `<a href="#${language.code}" lang="${language.htmlLang}">${label(language.nameKey, language.code)}</a>`).join('')}</nav>
    </header>
${ordered.map((language, index) => section(language, index === 0)).join('\n')}
  </main>
</body>
</html>
`;
}
