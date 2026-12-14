import { labels, sections, text } from './guide-copy.js';
import { languageByCode } from './languages.js';
import { analytics } from './analytics.js';
import {
  partnerLinks,
  partnerForSite,
  renderOutboundLink,
  tipJarContext,
  normalizeHttpsUrl,
} from './partners.js';

function localeFor(lang) {
  return languageByCode(lang)?.locale || 'en-AU';
}

// USD and EUR are always shown. The third row is another currency, never AUD.
export const pinnedCurrencies = Object.freeze(['USD', 'EUR']);
export const selectableCurrencies = Object.freeze([
  'AED', 'BRL', 'CAD', 'CHF', 'CNY', 'GBP', 'HKD', 'IDR', 'ILS', 'INR',
  'JPY', 'KRW', 'MXN', 'MYR', 'NOK', 'NZD', 'PHP', 'PLN', 'RUB', 'SEK',
  'SGD', 'THB', 'TWD', 'VND', 'ZAR',
]);
// Eurozone languages use a non-euro default because EUR is already on the page.
// English uses GBP for the same reason. Arabic opens on the UAE dirham.
export const languageCurrencyDefaults = Object.freeze({
  ja: 'JPY',
  ko: 'KRW',
  'zh-hans': 'CNY',
  'zh-hant': 'TWD',
  vi: 'VND',
  id: 'IDR',
  hi: 'INR',
  ru: 'RUB',
  he: 'ILS',
  ar: 'AED',
  en: 'GBP',
  es: 'MXN',
  fr: 'CAD',
  de: 'CHF',
  it: 'CHF',
});
const supportedCurrencies = [...pinnedCurrencies, ...selectableCurrencies];
const thirdCurrencyKey = 'melbourne-field-guide:third-currency';
let memoryChoice = null;

const html = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

export function defaultCurrencyForLanguage(lang) {
  const code = languageCurrencyDefaults[lang];
  return selectableCurrencies.includes(code) ? code : 'GBP';
}

function storageOf(storage) {
  return storage === undefined ? globalThis.localStorage : storage;
}

export function readThirdCurrencyChoice(storage) {
  try {
    const value = storageOf(storage)?.getItem(thirdCurrencyKey);
    if (selectableCurrencies.includes(value)) return value;
  } catch { /* Storage may be unavailable in a private browsing session. */ }
  if (storage === undefined && selectableCurrencies.includes(memoryChoice)) return memoryChoice;
  return null;
}

export function writeThirdCurrencyChoice(code, storage) {
  if (!selectableCurrencies.includes(code)) return false;
  if (storage === undefined) memoryChoice = code;
  try { storageOf(storage)?.setItem(thirdCurrencyKey, code); } catch { /* In-memory fallback. */ }
  return true;
}

export function resolveThirdCurrency(lang, storedCode = null) {
  return selectableCurrencies.includes(storedCode) ? storedCode : defaultCurrencyForLanguage(lang);
}

export function displayedCurrencies(lang, storedCode = null) {
  return [...pinnedCurrencies, resolveThirdCurrency(lang, storedCode)];
}

export function selectThirdCurrency(code, storage) {
  return writeThirdCurrencyChoice(code, storage) ? code : null;
}

function pageCopy(lang, format = value => value, spoken = false) {
  const copy = {};
  for (const [key, pair] of Object.entries(labels)) {
    if (/^guide\.\w+$/.test(key)) copy[key.slice(6)] = format(pair[lang]);
  }
  const records = prefix => Object.entries(sections)
    .filter(([id]) => id.startsWith(prefix + '.')).map(([, section]) => section[lang]);
  copy.chapters = records('chapter').map(s => [s.period, s.title, s.story].map(format));
  copy.sections = records('transport').map(s => [s.title, spoken ? s.story : (s.display ?? s.story)].map(format));
  return copy;
}

function currencyName(code, lang) {
  return html(text('guide.currency.' + code, lang));
}

// Shared by the guide pages and the audio track catalogue.
export function guideNarration(id, lang) {
  const c = pageCopy(lang, undefined, true);
  if (id === 'history') {
    const chapters = c.chapters.map(([, title, story]) => title + '. ' + story);
    return [c.historyTitle + '.', ...chapters].join('\n\n');
  }
  if (id === 'transport') {
    const sections = c.sections.map(([title, advice]) => title + '. ' + advice);
    return [c.transport + '.', ...sections].join('\n\n');
  }
  return null;
}

// Snapshot of @fawazahmed0/currency-api aud.json for 2026-11-22. Every code the
// picker can select is included, so a failed refresh still converts all of them.
export const referenceRates = Object.freeze({
  date: '2026-11-22',
  aud: Object.freeze({
    usd: 0.66208946, eur: 0.60354761, aed: 2.43152353, brl: 3.93033084,
    cad: 0.94981, chf: 0.55577155, cny: 4.41805907, gbp: 0.5060331,
    hkd: 5.19004863, idr: 12096.4257965, ils: 2.20296221, inr: 61.36089928,
    jpy: 104.98037978, krw: 891.19724311, mxn: 12.68436131, myr: 2.72465274,
    nok: 6.46778306, nzd: 1.21026803, php: 42.30160449, pln: 2.69195105,
    rub: 53.95888585, sek: 6.7720574, sgd: 0.8539346, thb: 22.49580334,
    twd: 21.82969102, vnd: 17074.52412131, zar: 11.62750596,
  }),
});
const cacheKey = 'melbourne-field-guide:exchange-rates:v2';
let lastRates = referenceRates;

function sourceUrl(version) {
  return `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${version}/v1/currencies/aud.json`;
}

function validRates(record) {
  if (!record || typeof record.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) return false;
  const day = Date.parse(record.date + 'T00:00:00Z');
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === record.date
    && day <= Date.now() + 86400000 && supportedCurrencies.every(code => {
      const rate = record.aud?.[code.toLowerCase()];
      return Number.isFinite(rate) && rate > 0;
    });
}

export function ratesAreUsable(record) {
  return validRates(record);
}

function savedRates() {
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (validRates(cached) && cached.date >= lastRates.date) lastRates = cached;
  } catch { /* Storage may be unavailable in a private browsing session. */ }
  return lastRates;
}

function rateNote(date, lang, refreshed = false) {
  const c = pageCopy(lang);
  const day = new Intl.DateTimeFormat(localeFor(lang), {
    dateStyle: 'long', timeZone: 'UTC',
  }).format(new Date(date + 'T00:00:00Z'));
  return c.rateNote.replace(/%(kind|date|fees)%/g, (_, key) => ({kind:refreshed ? c.latestRates : c.savedRates, date:day, fees:c.fees})[key]);
}

function formatCurrency(amount, code, lang) {
  return new Intl.NumberFormat(localeFor(lang), {
    style: 'currency', currency: code, currencyDisplay: 'narrowSymbol',
  }).format(amount);
}

function paragraphs(formatted) {
  return formatted.split(/\n\s*\n/).map(p => '<p>' + p + '</p>').join('');
}

function externalLink(url, label) {
  return `<a class="guide-link" href="${url}" target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span></a>`;
}

function partnerCopy(id, lang) {
  return {
    title: text('guide.partner.' + id + '.title', lang),
    note: text('guide.partner.' + id + '.note', lang),
  };
}

function essentialsSection(lang) {
  const items = partnerLinks.map(link => {
    const copy = partnerCopy(link.id, lang);
    const anchor = renderOutboundLink({
      href: link.url,
      context: link.context,
      label: copy.title,
      sponsored: link.sponsored,
    });
    return `<li>${anchor}<p>${html(copy.note)}</p></li>`;
  }).join('');
  return `<section class="guide-section essentials-section" aria-labelledby="essentials-heading">
    <h2 id="essentials-heading">${html(text('guide.essentialsTitle', lang))}</h2>
    <ul class="essentials-list">${items}</ul>
  </section>`;
}

export function renderSiteOffer(siteId, lang) {
  const link = partnerForSite(siteId);
  if (!link) return '';
  const copy = partnerCopy(link.id, lang);
  const anchor = renderOutboundLink({
    href: link.url,
    context: link.context,
    label: copy.title,
    sponsored: link.sponsored,
  });
  return `<p class="site-offer">${anchor}<span class="site-offer-note"> · ${html(copy.note)}</span></p>`;
}

function tipJarLink(lang, url) {
  const href = normalizeHttpsUrl(url);
  if (!href) return '';
  return renderOutboundLink({
    href,
    context: tipJarContext,
    label: text('guide.tipTitle', lang),
    sponsored: false,
  });
}

export function renderTipSupport(lang, url) {
  const link = tipJarLink(lang, url);
  if (!link) return '';
  return `<aside class="tip-jar">${link}<p>${html(text('guide.tipNote', lang))}</p></aside>`;
}

export function renderTipBanner(lang, url) {
  const link = tipJarLink(lang, url);
  if (!link) return '';
  const title = html(text('guide.tipTitle', lang));
  const dismiss = html(text('guide.tipDismiss', lang));
  return `<div class="tip-banner" role="region" aria-label="${title}"><p>${link} ${html(text('guide.tipNote', lang))}</p><button type="button" data-tip-dismiss>${dismiss}</button></div>`;
}

function fixedCurrencyRow(code, rates, lang) {
  const amount = formatCurrency(rates.aud[code.toLowerCase()] * 100, code, lang);
  return `<div><dt><span class="guide-ccy">${code}</span><span>${currencyName(code, lang)}</span></dt><dd data-currency="${code}">${amount}</dd></div>`;
}

function thirdCurrencyRow(code, rates, lang, copy) {
  const amount = formatCurrency(rates.aud[code.toLowerCase()] * 100, code, lang);
  const options = selectableCurrencies.map(option => {
    const selected = option === code ? ' selected' : '';
    return `<option value="${option}"${selected}>${option} — ${currencyName(option, lang)}</option>`;
  }).join('');
  return `<div class="guide-rate-choice"><dt><select id="guide-third-currency" aria-label="${copy.currencyPicker}">${options}</select></dt><dd data-currency="${code}" data-currency-slot="third">${amount}</dd></div>`;
}

export function renderGuide(view, lang = 'en', options = {}) {
  const c = pageCopy(lang, html);
  if (view === 'history') {
    return `<section class="guide-page" aria-labelledby="guide-heading">
      <header class="guide-heading"><h1 id="guide-heading">${c.historyTitle}</h1><p>${c.historyIntro}</p></header>
      <div class="history-layout"><div class="history-timeline">
      ${c.chapters.map(([year, title, text]) => {
        const numeric = /^[\d\s.\u2013\u2014-]+$/.test(year);
        return `<article class="history-chapter"><span class="chapter-date"${numeric ? ' dir="ltr"' : ''}>${year}</span><h2>${title}</h2>${paragraphs(text)}</article>`;
      }).join('')}
      ${externalLink('https://collections.museumsvictoria.com.au/', c.moreHistory)}
      </div><figure class="history-picture"><img src="./assets/flinders.jpg" alt="${c.historyPhoto}"><figcaption>${c.photoCaption}</figcaption></figure></div>
    </section>`;
  }
  const rates = savedRates();
  const codes = displayedCurrencies(lang, readThirdCurrencyChoice(options.storage));
  const rows = codes.map((code, index) => index === codes.length - 1
    ? thirdCurrencyRow(code, rates, lang, c)
    : fixedCurrencyRow(code, rates, lang));
  return `<section class="guide-page" aria-labelledby="guide-heading">
    <header class="guide-heading"><h1 id="guide-heading">${c.infoTitle}</h1><p>${c.infoIntro}</p></header>
    <div class="local-layout">
      <section class="guide-section currency-section" aria-labelledby="currency-heading">
        <h2 id="currency-heading">${c.converter}</h2>
        <label for="guide-amount">${c.label}</label>
        <div class="guide-input-wrap"><input type="text" id="guide-amount" inputmode="decimal" value="100" autocomplete="off" aria-describedby="guide-amount-error"><span>AUD</span></div>
        <p id="guide-amount-error" class="guide-field-error" hidden>${c.invalid}</p>
        <dl class="guide-rates" aria-live="polite" aria-atomic="true">
          ${rows.join('')}
        </dl><p class="guide-rate-note">${html(rateNote(rates.date, lang))}</p>${externalLink(sourceUrl(rates.date.replaceAll('-', '.')), c.rateLink)}
      </section>
      <div class="local-aside">
      <details class="guide-section transport-section">
        <summary><h2>${c.transport}</h2></summary>
        ${c.sections.map(([title, text]) => `<details class="transport-topic" name="transport-topics">
          <summary>${title}</summary>${paragraphs(text)}</details>`).join('')}
        <div class="transport-links">${externalLink('https://transport.vic.gov.au/journey', c.transportLink)}
          ${externalLink('https://transport.vic.gov.au/tickets-and-myki', c.ticketLink)}</div>
      </details>
      ${essentialsSection(lang)}
      ${renderTipSupport(lang, options.tipJarUrl)}
      </div>
    </div></section>`;
}

export async function activateGuide(root, view, lang = 'en', options = {}) {
  if (view !== 'info') return;
  const panel = root.querySelector('.currency-section');
  if (!panel) return;
  const amount = panel.querySelector('#guide-amount');
  const error = panel.querySelector('#guide-amount-error');
  const outputs = panel.querySelectorAll('[data-currency]');
  const picker = panel.querySelector('#guide-third-currency');
  const thirdOutput = panel.querySelector('[data-currency-slot="third"]');
  let rates = savedRates();
  function calculate() {
    const value = amount.value.trim().replace(',', '.');
    const number = Number(value);
    const valid = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && [...outputs].every(output => {
      const rate = rates.aud[output.dataset.currency.toLowerCase()];
      return Number.isFinite(number * rate);
    });
    error.hidden = valid || !value.length;
    amount.setAttribute('aria-invalid', String(!error.hidden));
    outputs.forEach(output => {
      const code = output.dataset.currency;
      output.textContent = valid ? formatCurrency(number * rates.aud[code.toLowerCase()], code, lang) : '—';
    });
  }
  amount.addEventListener('input', calculate);
  picker?.addEventListener('change', () => {
    const code = selectThirdCurrency(picker.value, options.storage);
    if (!code) {
      picker.value = thirdOutput.dataset.currency;
      return;
    }
    thirdOutput.dataset.currency = code;
    calculate();
    analytics.currencyChanged({ currency: code, lang });
  });
  if (navigator.onLine === false) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(sourceUrl('latest'), {
      signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
    });
    if (!response.ok) return;
    const fresh = await response.json();
    if (!validRates(fresh) || fresh.date < savedRates().date) return;
    // Keep every rate the picker can show, so a later choice does not need another request.
    rates = {
      date: fresh.date,
      aud: Object.fromEntries(supportedCurrencies.map(code => [code.toLowerCase(), fresh.aud[code.toLowerCase()]])),
    };
    lastRates = rates;
    try { localStorage.setItem(cacheKey, JSON.stringify(rates)); } catch { /* In-memory fallback. */ }
    calculate();
    panel.querySelector('.guide-rate-note').textContent = rateNote(rates.date, lang, true);
    panel.querySelector('.guide-link').href = sourceUrl(rates.date.replaceAll('-', '.'));
  } catch { /* The saved reference rates are already visible. */ }
  finally { clearTimeout(timeout); }
}
