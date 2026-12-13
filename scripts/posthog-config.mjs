// Build-time PostHog settings. Both values must be present together.
// The repository does not store a project token or an ingest host.

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

export function readPosthogConfig(env = process.env) {
  const key = String(env.POSTHOG_KEY ?? '').trim();
  const host = String(env.POSTHOG_HOST ?? '').trim();
  if (!key || !host) return null;
  let url;
  try {
    url = new URL(host);
  } catch {
    throw new Error('POSTHOG_HOST must be an https origin without a path, query, fragment or credentials.');
  }
  if (url.protocol !== 'https:' || url.username || url.password
      || (url.pathname !== '/' && url.pathname !== '') || url.search || url.hash) {
    throw new Error('POSTHOG_HOST must be an https origin without a path, query, fragment or credentials.');
  }
  return { key, host: url.origin };
}

const metaPattern = /\n[ \t]*<meta name="posthog-(?:key|host)" content="[^"]*">/g;
const scriptPattern = /\n[ \t]*<script type="module" src="[^"]*landing-analytics\.js"><\/script>/g;

export function applyPosthogToHtml(html, posthog, { scriptSrc = '' } = {}) {
  const stripped = html.replace(metaPattern, '').replace(scriptPattern, '');
  if (!posthog?.key || !posthog?.host) return stripped;
  const meta = '\n  <meta name="posthog-key" content="' + escapeHtml(posthog.key) + '">'
    + '\n  <meta name="posthog-host" content="' + escapeHtml(posthog.host) + '">';
  const anchor = '<meta name="theme-color" content="#203f34">';
  if (!stripped.includes(anchor)) throw new Error('The page is missing the theme-color meta tag.');
  let next = stripped.replace(anchor, anchor + meta);
  if (scriptSrc) {
    if (!next.includes('</body>')) throw new Error('The page is missing a body.');
    next = next.replace('</body>', '\n  <script type="module" src="' + escapeHtml(scriptSrc) + '"></script>\n</body>');
  }
  return next;
}
