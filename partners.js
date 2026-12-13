// Visitor links for Local info. Swap a url here when an affiliate address
// replaces the plain destination. Titles and one-line descriptions stay in
// GUIDE.md, so a url change does not touch the interface or the translations.
// sponsored: true adds rel="sponsored". Leave it false while the url is the
// official or destination page. site, when set, repeats that link once under
// the matching landmark.

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function partner(entry) {
  let url;
  try {
    url = new URL(entry.url);
  } catch {
    throw new Error('Partner url must be https: ' + entry.id);
  }
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Partner url must be https without credentials: ' + entry.id);
  }
  if (!/^local_info:[a-z0-9_]+$/.test(entry.context)) {
    throw new Error('Partner context must look like local_info:skybus: ' + entry.id);
  }
  if (typeof entry.sponsored !== 'boolean') {
    throw new Error('Partner sponsored must be true or false: ' + entry.id);
  }
  if (entry.site != null && !/^[a-z0-9-]+$/.test(entry.site)) {
    throw new Error('Partner site must be a landmark id: ' + entry.id);
  }
  return Object.freeze({
    id: entry.id,
    url: url.href,
    context: entry.context,
    sponsored: entry.sponsored,
    site: entry.site || null,
  });
}

export const partnerLinks = Object.freeze([
  partner({
    id: 'skybus',
    url: 'https://www.skybus.com.au/',
    context: 'local_info:skybus',
    sponsored: false,
  }),
  partner({
    id: 'esim',
    url: 'https://www.airalo.com/australia-esim',
    context: 'local_info:esim',
    sponsored: false,
  }),
  partner({
    id: 'skydeck',
    url: 'https://www.melbourneskydeck.com.au/',
    context: 'local_info:skydeck',
    sponsored: false,
  }),
  partner({
    // Many day tours meet at Federation Square. The other links are not tied
    // to a stop in this guide, so they stay on the Local info page only.
    id: 'tours',
    url: 'https://www.getyourguide.com/melbourne-l202/',
    context: 'local_info:tours',
    sponsored: false,
    site: 'federation',
  }),
]);

export const tipJarContext = 'tip_jar';
export const tipJarTrackThreshold = 2;
export const tipJarDismissKey = 'melbourne-field-guide:tip-jar-dismissed';

export function partnerById(id) {
  return partnerLinks.find(item => item.id === id) || null;
}

export function partnerForSite(siteId) {
  return partnerLinks.find(item => item.site === siteId) || null;
}

export function partnerRel(link) {
  const rel = ['noopener', 'noreferrer'];
  if (link?.sponsored) rel.push('sponsored');
  return rel.join(' ');
}

export function normalizeHttpsUrl(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    return url.href;
  } catch {
    return '';
  }
}

export function readTipJarFromDocument(doc) {
  const content = doc?.querySelector?.('meta[name="tip-jar-url"]')?.getAttribute('content');
  return normalizeHttpsUrl(content);
}

export function renderOutboundLink({ href, context, label, sponsored = false, className = 'guide-link' }) {
  return `<a class="${escapeHtml(className)}" href="${escapeHtml(href)}" data-track="${escapeHtml(context)}" target="_blank" rel="${partnerRel({ sponsored })}">${escapeHtml(label)} <span aria-hidden="true">↗</span></a>`;
}

export function shouldShowTipBanner({ url, started, dismissed }) {
  return Boolean(normalizeHttpsUrl(url)) && !dismissed && Number(started) >= tipJarTrackThreshold;
}

export function readTipDismissed(storage) {
  try {
    return storage?.getItem(tipJarDismissKey) === '1';
  } catch {
    return false;
  }
}

export function writeTipDismissed(storage) {
  try {
    storage?.setItem(tipJarDismissKey, '1');
    return true;
  } catch {
    return false;
  }
}

export function createAudioSession() {
  const tracks = new Set();
  const listeners = new Set();
  return {
    note(trackId) {
      if (trackId) tracks.add(String(trackId));
      const count = tracks.size;
      for (const listener of listeners) listener(count);
      return count;
    },
    size() {
      return tracks.size;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const audioSession = createAudioSession();
