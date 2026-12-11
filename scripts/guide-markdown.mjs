// GUIDE.md uses standard Markdown headings, bold field names and one column per
// published language. The columns and #### headings come from languages.js.
import { languages } from '../languages.js';

const fields = {
  site: ['name', 'summary', 'history', 'question', 'answer', 'alt'],
  chapter: ['period', 'title', 'story'],
  transport: ['title', 'story'],
};

const headingToLang = { '#### Place details': 'details' };
for (const language of languages) headingToLang[language.guideHeading] = language.code;

function cellsOf(line) {
  if (!line.startsWith('|') || !line.endsWith('|')) return null;
  return line.split('|').slice(1, -1).map(cell => cell.replace(/^ /, '').replace(/ $/, ''));
}

function isSeparator(cells) {
  return cells.length > 0 && cells.every(cell => /^:?-+:?$/.test(cell));
}

export function parseGuide(markdown) {
  const sections = {};
  const labels = {};
  let section, lang, field, labelColumns = null, lines = [];
  function finish() {
    if (field) {
      const value = lines.join('\n').trim();
      if (!value) throw new Error(`Empty ${section} / ${lang} / ${field}`);
      sections[section][lang][field] = value;
    }
    field = null;
    lines = [];
  }
  for (const line of markdown.replace(/\r\n/g, '\n').split('\n')) {
    if (/^#{1,4} /.test(line)) {
      finish();
      labelColumns = null;
      if (!line.startsWith('#### ')) {
        section = null;
        lang = null;
        const match = /^### .* `((?:site|chapter|transport)\.[a-z0-9-]+)`$/.exec(line);
        if (match) {
          section = match[1];
          if (sections[section]) throw new Error('Duplicate section ' + section);
          sections[section] = {};
        }
      } else if (section) {
        lang = headingToLang[line];
        if (!lang || sections[section][lang]) throw new Error('Unexpected heading in ' + section + ': ' + line);
        sections[section][lang] = {};
      }
    } else if (section && lang && /^\*\*[^*]+\*\*$/.test(line)) {
      finish();
      field = line.slice(2, -2).toLowerCase();
      if (Object.hasOwn(sections[section][lang], field)) throw new Error(`Duplicate ${section} / ${field}`);
    } else if (field) {
      lines.push(line);
    } else if (line.startsWith('|')) {
      const cells = cellsOf(line);
      if (!cells || cells.length < 2) throw new Error('Invalid translation row: ' + line);
      if (isSeparator(cells)) continue;
      if (cells[0] === 'Key') {
        const expected = languages.map(language => language.labelHeading);
        const codes = cells.slice(1).map(heading => {
          const language = languages.find(item => item.labelHeading === heading);
          if (!language) throw new Error('Unknown language column "' + heading + '". Expected ' + expected.join(', ') + '.');
          return language.code;
        });
        if (codes.length !== new Set(codes).size) throw new Error('Duplicate language column in: ' + line);
        const missing = languages.filter(language => !codes.includes(language.code));
        if (missing.length) {
          throw new Error('Translation table must include columns for ' + expected.join(', ') + '.');
        }
        labelColumns = codes;
        continue;
      }
      const keyMatch = /^`([a-zA-Z][\w.-]+)`$/.exec(cells[0]);
      if (!keyMatch || labels[keyMatch[1]]) throw new Error('Invalid or duplicate translation row: ' + line);
      if (!labelColumns) throw new Error('Translation row before a Key header: ' + line);
      if (cells.length !== labelColumns.length + 1) throw new Error('Wrong number of translations for ' + keyMatch[1]);
      const values = {};
      for (const language of languages) {
        values[language.code] = cells[labelColumns.indexOf(language.code) + 1];
      }
      if (languages.some(language => !String(values[language.code]).trim())) {
        throw new Error('Missing translation for ' + keyMatch[1]);
      }
      const tokens = value => [...value.matchAll(/%\w+%/g)].map(match => match[0]).sort().join(' ');
      const expectedTokens = tokens(values[languages[0].code]);
      for (const language of languages) {
        if (tokens(values[language.code]) !== expectedTokens) {
          throw new Error('Different placeholders in translations of ' + keyMatch[1]);
        }
      }
      labels[keyMatch[1]] = values;
    }
  }
  finish();
  for (const [id, entry] of Object.entries(sections)) {
    const kind = id.split('.')[0];
    for (const language of languages) {
      for (const key of fields[kind]) {
        if (!entry[language.code]?.[key]) throw new Error(`Missing ${id} / ${language.code} / ${key}`);
      }
    }
    if (kind === 'site' && (!entry.details?.address || !/^https:\/\//.test(entry.details?.source))) {
      throw new Error('Missing address or HTTPS source for ' + id);
    }
  }
  for (const language of languages) {
    for (const key of ['ui.' + language.shortKey, 'ui.' + language.nameKey]) {
      if (!labels[key]?.[language.code]) throw new Error('Missing translation for ' + key);
    }
  }
  if (!Object.keys(labels).length || !Object.keys(sections).length) throw new Error('Missing guide sections or translations.');
  return { sections, labels };
}
