import { languageByCode } from './languages.js';
import { routes } from './walks.js';

// Cookieless product analytics. With no injected key and host, every call
// returns before a script, a request or a console message.

const MILESTONES = Object.freeze([25, 50, 75, 100]);
const QUEUE_METHODS = Object.freeze([
  'capture', 'register', 'register_once', 'register_for_session', 'unregister',
  'unregister_for_session', 'getFeatureFlag', 'getFeatureFlagResult', 'isFeatureEnabled',
  'reloadFeatureFlags', 'updateEarlyAccessFeatureEnrollment', 'getEarlyAccessFeatures',
  'on', 'onFeatureFlags', 'onSessionId', 'getSurveys', 'getActiveMatchingSurveys',
  'renderSurvey', 'canRenderSurvey', 'getNextSurveyStep', 'identify', 'setPersonProperties',
  'group', 'resetGroups', 'setPersonPropertiesForFlags', 'resetPersonPropertiesForFlags',
  'setGroupPropertiesForFlags', 'resetGroupPropertiesForFlags', 'reset', 'get_distinct_id',
  'getGroups', 'get_session_id', 'get_session_replay_url', 'alias', 'set_config',
  'startSessionRecording', 'stopSessionRecording', 'sessionRecordingStarted',
  'captureException', 'loadToolbar', 'get_property', 'getSessionProperty',
  'createPersonProfile', 'opt_in_capturing', 'opt_out_capturing', 'has_opted_in_capturing',
  'has_opted_out_capturing', 'clear_opt_in_out_capturing', 'debug',
]);

export function posthogAssetsHost(apiHost) {
  const url = new URL(apiHost);
  // PostHog's web snippet swaps the ingest hostname for its assets hostname.
  url.hostname = url.hostname.replace('.i.posthog.com', '-assets.i.posthog.com');
  url.pathname = '/';
  url.search = '';
  url.hash = '';
  return url.origin;
}

export function posthogScriptUrl(apiHost) {
  return posthogAssetsHost(apiHost) + '/static/array.js';
}

export function posthogInitOptions(apiHost) {
  return {
    api_host: apiHost,
    person_profiles: 'identified_only',
    persistence: 'memory',
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: false,
    disable_session_recording: true,
  };
}

export function trackType(id) {
  if (id === 'history' || id === 'transport') return id;
  if (typeof id === 'string' && id.startsWith('site/')) return 'site';
  return null;
}

export function readPageConfig(doc) {
  if (!doc?.querySelector) return null;
  const key = doc.querySelector('meta[name="posthog-key"]')?.getAttribute('content')?.trim() || '';
  const host = doc.querySelector('meta[name="posthog-host"]')?.getAttribute('content')?.trim() || '';
  if (!key || !host) return null;
  return { key, host };
}

export function languageFromPath(pathname) {
  const parts = String(pathname || '').split('/').filter(Boolean);
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    if (parts[index] === 'walking-route' || parts[index] === 'index.html') continue;
    if (languageByCode(parts[index])) return parts[index];
  }
  return null;
}

function queueMethod(target, name) {
  target[name] = function queued() {
    target.push([name].concat(Array.prototype.slice.call(arguments, 0)));
  };
}

// The stub matches PostHog's snippet: calls made before array.js arrives are
// queued, and a failed download does not reject or log.
export function bootPosthog(win, doc, config) {
  const existing = win.posthog;
  if (existing?.__loaded || (existing && existing.__SV && !Array.isArray(existing))) return existing;
  if (existing?.__SV && Array.isArray(existing._i)) return existing;
  const stub = Array.isArray(existing) ? existing : [];
  stub._i = stub._i || [];
  stub.people = stub.people || [];
  for (const name of QUEUE_METHODS) queueMethod(stub, name);
  let script = null;
  stub.init = function init(key, options, name) {
    const settings = options || {};
    if (!script) {
      script = doc.createElement('script');
      script.type = 'text/javascript';
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = posthogScriptUrl(settings.api_host || config.host);
      script.onerror = () => { script = null; };
      const anchor = doc.getElementsByTagName('script')[0];
      if (anchor?.parentNode) anchor.parentNode.insertBefore(script, anchor);
      else (doc.head || doc.documentElement).appendChild(script);
    }
    stub._i.push([key, settings, name || 'posthog']);
  };
  stub.__SV = 1;
  win.posthog = stub;
  stub.init(config.key, posthogInitOptions(config.host));
  return stub;
}

function linkContext(anchor, url) {
  const marked = anchor.getAttribute?.('data-track');
  if (marked) return marked;
  const href = anchor.getAttribute?.('href') || '';
  if (anchor.classList?.contains?.('open')) return 'cta';
  if (/(?:[?&])(?:lang|stop)=/.test(href)) return 'cta';
  if (/(?:^|\.)google\.com$/.test(url.hostname) && url.pathname.includes('/maps')) return 'directions';
  if (anchor.closest?.('.transport-links')) return 'transport';
  if (anchor.closest?.('.history-timeline, .history-layout')) return 'history';
  if (anchor.closest?.('.detail-links, .stops')) return 'read_more';
  return 'external';
}

export function describeOutboundLink(anchor, pageHref, { appCtas = false } = {}) {
  const raw = anchor?.getAttribute?.('href') ?? '';
  if (!raw || raw.startsWith('#') || /^(?:mailto|tel|javascript):/i.test(raw)) return null;
  let url;
  let page;
  try {
    url = new URL(raw, pageHref);
    page = new URL(pageHref);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  const external = url.origin !== page.origin;
  const context = linkContext(anchor, url);
  if (external) return { href: url.href, host: url.host, context };
  if (appCtas && context === 'cta') return { href: url.href, host: url.host, context: 'cta' };
  return null;
}

function playKey(props) {
  return String(props.track_id) + '\0' + String(props.lang);
}

// Only predefined route and language values may reach PostHog. Never attach
// coordinates, raw query values, storage keys or download errors to an event.
function walkProperties(route, lang) {
  if (!routes.includes(route) || !languageByCode(lang)) return null;
  return { walk_id: route.key, lang, stop_count: route.stops.length };
}

export function createAnalytics({ config = null, win, doc, getContext } = {}) {
  const enabled = Boolean(config?.key && config?.host);
  const plays = new Map();
  const walks = new Map();
  const queue = [];
  let booted = false;
  let clicks = false;
  let appCtas = false;
  let context = getContext || (() => ({}));

  function currentContext() {
    try {
      return context() || {};
    } catch {
      return {};
    }
  }

  function deliver(kind, first, second) {
    const posthog = win?.posthog;
    if (!posthog) return;
    try {
      if (kind === 'capture') posthog.capture(first, second);
      else posthog.register(first);
    } catch { /* A broken client must not break the guide. */ }
  }

  function enqueue(kind, first, second) {
    if (!enabled) return;
    if (!booted) {
      queue.push([kind, first, second]);
      return;
    }
    deliver(kind, first, second);
  }

  function capture(event, properties) {
    enqueue('capture', event, properties);
  }

  function register(properties) {
    enqueue('register', properties);
  }

  function installClicks() {
    if (clicks || !doc?.addEventListener) return;
    clicks = true;
    doc.addEventListener('click', event => {
      const anchor = event.target?.closest?.('a[href]');
      if (!anchor) return;
      const pageHref = doc.baseURI || win?.location?.href;
      if (!pageHref) return;
      const target = describeOutboundLink(anchor, pageHref, { appCtas });
      if (!target) return;
      capture('outbound_link_clicked', { ...target, lang: currentContext().lang });
    });
  }

  return {
    enabled,
    useContext(fn) { context = fn; },
    start(options = {}) {
      if (!enabled || booted) return false;
      appCtas = Boolean(options.appCtas);
      try {
        bootPosthog(win, doc, config);
        booted = true;
        deliver('register', currentContext());
        for (const job of queue.splice(0)) deliver(job[0], job[1], job[2]);
        installClicks();
        return true;
      } catch {
        booted = false;
        queue.length = 0;
        return false;
      }
    },
    languageChanged(props) {
      if (!enabled) return;
      register(currentContext());
      capture('language_changed', {
        from_lang: props.from_lang,
        to_lang: props.to_lang,
        source: props.source,
      });
    },
    tabViewed(props) {
      capture('tab_viewed', { tab: props.tab, lang: props.lang });
    },
    landmarkOpened(props) {
      capture('landmark_opened', {
        site_id: props.site_id,
        site_name: props.site_name,
        lang: props.lang,
        source: props.source,
      });
    },
    walkStop(route, lang, stopId) {
      if (!enabled) return;
      const props = walkProperties(route, lang);
      if (!props) return;
      const number = route.stops.indexOf(stopId) + 1;
      if (!number) return;
      const state = walks.get(route.key);
      if (!state) {
        // A link to a later stop or a page reload seeds the current position.
        // Count real forward motion from there without inventing a new start.
        const navigation = win?.performance?.getEntriesByType?.('navigation')?.[0]?.type;
        walks.set(route.key, { entry_stop: number, current: number, furthest: number });
        if (number === 1 && navigation !== 'reload' && navigation !== 'back_forward') {
          capture('walk_started', props);
        }
        return;
      }
      state.current = number;
      if (number <= state.furthest) return;
      state.furthest = number;
      capture('walk_progress', { ...props, entry_stop: state.entry_stop, stop_number: number });
    },
    walkCompleted(route, lang) {
      if (!enabled) return;
      const props = walkProperties(route, lang);
      if (!props) return;
      const state = walks.get(route.key);
      if (state?.current !== props.stop_count) return;
      walks.delete(route.key);
      capture('walk_completed', { ...props, entry_stop: state.entry_stop });
    },
    audioDownloadResult(route, lang, saved) {
      if (!enabled) return;
      const props = walkProperties(route, lang);
      if (!props || !Number.isInteger(saved) || saved < 0 || saved > props.stop_count) return;
      const result = saved === props.stop_count ? 'success' : saved ? 'partial' : 'failure';
      capture('audio_download_result', { ...props, saved_count: saved, result });
    },
    audioDiagnostic(event, {track_id, track_type, lang, placement, reason, load_ms}) {
      if (!enabled || !['audio_visible', 'audio_clicked', 'audio_playing', 'audio_error'].includes(event)) return;
      const data = {track_id, track_type, lang, placement};
      if (Number.isFinite(load_ms)) data.load_ms = Math.round(load_ms);
      if (['offline', 'missing', 'unconfigured', 'changed', 'download', 'blocked', 'playback', 'media'].includes(reason)) {
        data.reason = reason;
      }
      capture(event, data);
    },
    audioStarted(props) {
      if (!enabled) return;
      plays.set(playKey(props), new Set());
      capture('audio_started', {
        track_id: props.track_id,
        track_type: props.track_type,
        lang: props.lang,
        duration_sec: Number.isFinite(props.duration_sec) ? Math.round(props.duration_sec) : null,
      });
    },
    audioProgress(props) {
      if (!enabled || !Number.isFinite(props.percent)) return;
      const key = playKey(props);
      let seen = plays.get(key);
      if (!seen) {
        seen = new Set();
        plays.set(key, seen);
      }
      for (const milestone of MILESTONES) {
        if (props.percent < milestone || seen.has(milestone)) continue;
        seen.add(milestone);
        capture('audio_progress', {
          track_id: props.track_id,
          track_type: props.track_type,
          lang: props.lang,
          milestone,
        });
      }
    },
    audioPaused(props) {
      const percent = Number.isFinite(props.percent_listened)
        ? Math.max(0, Math.min(100, Math.round(props.percent_listened)))
        : 0;
      capture('audio_paused', {
        track_id: props.track_id,
        track_type: props.track_type,
        lang: props.lang,
        percent_listened: percent,
      });
    },
    nearYouRefreshed(props) {
      capture('near_you_refreshed', {
        lang: props.lang,
        result: props.result,
        in_cbd: Boolean(props.in_cbd),
      });
    },
    currencyChanged(props) {
      capture('currency_changed', { currency: props.currency, lang: props.lang });
    },
  };
}

export function startLandingAnalytics({
  doc = typeof document === 'undefined' ? undefined : document,
  pathname = typeof location === 'undefined' ? '' : location.pathname,
  analytics = pageAnalytics,
} = {}) {
  const lang = languageFromPath(pathname);
  const dir = doc?.documentElement?.getAttribute?.('dir') === 'rtl' ? 'rtl' : 'ltr';
  if (lang) analytics.useContext(() => ({ lang, dir }));
  analytics.start({ appCtas: true });
  return analytics;
}

const pageAnalytics = createAnalytics({
  config: typeof document === 'undefined' ? null : readPageConfig(document),
  win: typeof window === 'undefined' ? undefined : window,
  doc: typeof document === 'undefined' ? undefined : document,
});

export const analytics = pageAnalytics;
