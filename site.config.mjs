// Public origin and base path for canonical URLs, social images and the sitemap.
// content:build and the Pages assembly both read this. The default is the
// Cloudflare Pages project. Set SITE_ORIGIN to https://melbourneguide.app and
// SITE_BASE_PATH to / when that domain is attached. Do not publish a placeholder host.

const DEFAULT_ORIGIN = 'https://melbourne-field-guide.pages.dev';
const DEFAULT_BASE_PATH = '/';

export function readSiteConfig(env = process.env) {
  const originValue = String(env.SITE_ORIGIN ?? '').trim() || DEFAULT_ORIGIN;
  const baseValue = String(env.SITE_BASE_PATH ?? '').trim() || DEFAULT_BASE_PATH;
  let originUrl;
  try {
    originUrl = new URL(originValue);
  } catch {
    throw new Error('SITE_ORIGIN must be an https origin such as https://melbourne-field-guide.pages.dev.');
  }
  if (originUrl.protocol !== 'https:' || originUrl.username || originUrl.password
      || originUrl.pathname !== '/' || originUrl.search || originUrl.hash) {
    throw new Error('SITE_ORIGIN must be an https origin without a path, query, fragment or credentials.');
  }
  let basePath = baseValue;
  if (!basePath.startsWith('/')) basePath = '/' + basePath;
  if (!basePath.endsWith('/')) basePath += '/';
  if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(basePath)) {
    throw new Error('SITE_BASE_PATH must be a root-relative directory such as /.');
  }
  // The production workflow falls back to the Pages alias when SITE_ORIGIN is unset.
  // Canonical links must still point at the custom domain.
  const origin = env.GITHUB_ACTIONS === 'true' && originUrl.origin === DEFAULT_ORIGIN
    ? 'https://melbourneguide.app' : originUrl.origin;
  return { origin, basePath };
}

export function siteUrl(path = '', config = readSiteConfig()) {
  return config.origin + config.basePath + String(path).replace(/^\/+/, '');
}
