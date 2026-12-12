// Public origin and base path for canonical URLs, social images and the sitemap.
// The default is the current GitHub Pages project. A custom domain is a rebuild
// with SITE_ORIGIN and SITE_BASE_PATH set. Do not put a placeholder host here.

const DEFAULT_ORIGIN = 'https://bepobepo.github.io';
const DEFAULT_BASE_PATH = '/Melbourne-guide/';

export function readSiteConfig(env = process.env) {
  const originValue = String(env.SITE_ORIGIN ?? '').trim() || DEFAULT_ORIGIN;
  const baseValue = String(env.SITE_BASE_PATH ?? '').trim() || DEFAULT_BASE_PATH;
  let originUrl;
  try {
    originUrl = new URL(originValue);
  } catch {
    throw new Error('SITE_ORIGIN must be an https origin such as https://bepobepo.github.io.');
  }
  if (originUrl.protocol !== 'https:' || originUrl.username || originUrl.password
      || originUrl.pathname !== '/' || originUrl.search || originUrl.hash) {
    throw new Error('SITE_ORIGIN must be an https origin without a path, query, fragment or credentials.');
  }
  let basePath = baseValue;
  if (!basePath.startsWith('/')) basePath = '/' + basePath;
  if (!basePath.endsWith('/')) basePath += '/';
  if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(basePath)) {
    throw new Error('SITE_BASE_PATH must be a root-relative directory such as /Melbourne-guide/ or /.');
  }
  return { origin: originUrl.origin, basePath };
}

export function siteUrl(path = '', config = readSiteConfig()) {
  return config.origin + config.basePath + String(path).replace(/^\/+/, '');
}

// GitHub Actions Pages ignores a CNAME file and uses the repository setting.
// The hostname is still useful for a branch publish and for checking the artifact.
export function customDomainHost(config = readSiteConfig()) {
  const host = new URL(config.origin).hostname;
  if (host === 'github.io' || host.endsWith('.github.io')) return null;
  return host;
}
