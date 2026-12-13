// DM Sans and DM Serif Text ship as Latin-only files. The browser uses the next
// listed face that has a glyph, so Hebrew, Arabic, Cyrillic and CJK families must come
// before the generic family. A generic family always matches and would hide later names.

function quoteFamily(family) {
  return /[^A-Za-z0-9-]/.test(family) ? `'${family}'` : family;
}

export const sansFamilies = [
  'DM Sans',
  'Noto Sans Hebrew',
  'Noto Sans Arabic',
  'Arial Hebrew',
  'Geeza Pro',
  'Arial',
  'Segoe UI',
  'Noto Sans',
  'Helvetica Neue',
  'PingFang SC',
  'Hiragino Sans GB',
  'Microsoft YaHei',
  'Noto Sans CJK SC',
  'PingFang TC',
  'Hiragino Sans CNS',
  'Microsoft JhengHei',
  'Noto Sans CJK TC',
  'Hiragino Sans',
  'Hiragino Kaku Gothic ProN',
  'Yu Gothic',
  'Noto Sans CJK JP',
  'Apple SD Gothic Neo',
  'Malgun Gothic',
  'Noto Sans CJK KR',
  'Nirmala UI',
  'Noto Sans Devanagari',
  'Kohinoor Devanagari',
  'Devanagari Sangam MN',
  'Mangal',
];

export const serifFamilies = [
  'DM Serif Text',
  'Noto Serif Hebrew',
  'Noto Naskh Arabic',
  'David',
  'Georgia',
  'Iowan Old Style',
  'Palatino Linotype',
  'Songti SC',
  'Songti TC',
  'Hiragino Mincho ProN',
  'Yu Mincho',
  'Batang',
];

export const sansStack = sansFamilies.map(quoteFamily).join(', ') + ', sans-serif';
export const serifStack = serifFamilies.map(quoteFamily).join(', ') + ', serif';
