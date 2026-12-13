// Optional support link. An empty or missing TIP_JAR_URL publishes nothing.
// Set it to an https page, such as a coffee or tip page, at build time.

import { normalizeHttpsUrl } from '../partners.js';

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

export function readTipJarUrl(env = process.env) {
  const raw = String(env.TIP_JAR_URL ?? '').trim();
  if (!raw) return null;
  const href = normalizeHttpsUrl(raw);
  if (!href) throw new Error('TIP_JAR_URL must be an https URL without credentials.');
  return href;
}

const metaPattern = /\n[ \t]*<meta name="tip-jar-url" content="[^"]*">/g;

export function applyTipJarToHtml(html, tipJarUrl) {
  const stripped = html.replace(metaPattern, '');
  if (!tipJarUrl) return stripped;
  const meta = '\n  <meta name="tip-jar-url" content="' + escapeHtml(tipJarUrl) + '">';
  const anchor = '<meta name="theme-color" content="#203f34">';
  if (!stripped.includes(anchor)) throw new Error('The page is missing the theme-color meta tag.');
  return stripped.replace(anchor, anchor + meta);
}
