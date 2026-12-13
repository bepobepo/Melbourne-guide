import test from 'node:test';
import assert from 'node:assert/strict';

import { labels } from '../guide-copy.js';
import { languageCodes, languages } from '../languages.js';
import {
  pinnedCurrencies,
  selectableCurrencies,
  languageCurrencyDefaults,
  defaultCurrencyForLanguage,
  displayedCurrencies,
  resolveThirdCurrency,
  readThirdCurrencyChoice,
  selectThirdCurrency,
  referenceRates,
  ratesAreUsable,
  renderGuide,
  activateGuide,
} from '../guides.js';

const languageDefaults = {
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
};

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => { data.set(key, String(value)); },
    removeItem: key => { data.delete(key); },
  };
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function renderedCodes(html) {
  return [...html.matchAll(/data-currency="([A-Z]{3})"/g)].map(match => match[1]);
}

function optionCodes(html) {
  return [...html.matchAll(/<option value="([A-Z]{3})"/g)].map(match => match[1]);
}

function selectedCode(html) {
  const selected = [...html.matchAll(/<option value="([A-Z]{3})" selected>/g)].map(match => match[1]);
  assert.equal(selected.length, 1);
  return selected[0];
}

test('each language defaults to one currency that is not already on the page', () => {
  assert.deepEqual({ ...languageCurrencyDefaults }, languageDefaults);
  assert.equal(defaultCurrencyForLanguage('he'), 'ILS');
  assert.equal(defaultCurrencyForLanguage('pt'), 'GBP');
  for (const [lang, code] of Object.entries(languageDefaults)) {
    assert.equal(defaultCurrencyForLanguage(lang), code, lang);
    assert.equal(selectableCurrencies.includes(code), true, lang);
    assert.equal(pinnedCurrencies.includes(code), false, lang);
    assert.notEqual(code, 'AUD');
  }
  for (const language of languages) {
    const code = defaultCurrencyForLanguage(language.code);
    assert.equal(languageDefaults[language.code], code);
    assert.deepEqual(displayedCurrencies(language.code), ['USD', 'EUR', code]);
  }
});

test('a chosen third currency replaces only that slot and is ignored when it would duplicate', () => {
  const storage = memoryStorage();
  assert.equal(selectThirdCurrency('JPY', storage), 'JPY');
  assert.equal(readThirdCurrencyChoice(storage), 'JPY');
  assert.deepEqual(displayedCurrencies('en', readThirdCurrencyChoice(storage)), ['USD', 'EUR', 'JPY']);
  assert.equal(selectThirdCurrency('USD', storage), null);
  assert.equal(selectThirdCurrency('EUR', storage), null);
  assert.equal(selectThirdCurrency('AUD', storage), null);
  assert.equal(selectThirdCurrency('xxx', storage), null);
  assert.equal(readThirdCurrencyChoice(storage), 'JPY');
  assert.equal(resolveThirdCurrency('ko', 'USD'), 'KRW');
  assert.equal(resolveThirdCurrency('ko', 'AUD'), 'KRW');
  assert.equal(resolveThirdCurrency('fr', 'ILS'), 'ILS');

  for (const language of languages) {
    for (const code of selectableCurrencies) {
      const shown = displayedCurrencies(language.code, code);
      assert.deepEqual(shown, ['USD', 'EUR', code]);
      assert.equal(new Set(shown).size, shown.length);
      assert.equal(shown.includes('AUD'), false);
    }
    assert.deepEqual(displayedCurrencies(language.code, null), ['USD', 'EUR', defaultCurrencyForLanguage(language.code)]);
  }
});

test('the converter shows USD, EUR and the language default until a custom currency is saved', () => {
  const blocked = new Set(['AUD', 'USD', 'EUR']);
  for (const language of languages) {
    const html = renderGuide('info', language.code, { storage: memoryStorage() });
    const codes = renderedCodes(html);
    const expected = defaultCurrencyForLanguage(language.code);
    assert.deepEqual(codes, ['USD', 'EUR', expected], language.code);
    assert.equal(new Set(codes).size, 3);
    assert.deepEqual(optionCodes(html), [...selectableCurrencies]);
    assert.equal(optionCodes(html).some(code => blocked.has(code)), false);
    assert.equal(selectedCode(html), expected);
    assert.equal([...html.matchAll(/<select\b/g)].length, 1);
    assert.ok(html.includes('aria-label="' + escapeHtml(labels['guide.currencyPicker'][language.code]) + '"'), language.code);
    assert.equal(html.includes('data-currency="AUD"'), false);
  }

  const storage = memoryStorage();
  assert.equal(selectThirdCurrency('THB', storage), 'THB');
  for (const lang of ['en', 'ja', 'ko', 'zh-hans', 'de', 'it', 'es', 'fr']) {
    const html = renderGuide('info', lang, { storage });
    assert.deepEqual(renderedCodes(html), ['USD', 'EUR', 'THB'], lang);
    assert.equal(selectedCode(html), 'THB');
    if (defaultCurrencyForLanguage(lang) !== 'THB') {
      assert.equal(renderedCodes(html).includes(defaultCurrencyForLanguage(lang)), false, lang);
    }
  }
});

test('changing the third currency in the row keeps USD and EUR and remembers the choice', async () => {
  const storage = memoryStorage();
  const listeners = {};
  const outputs = [
    { dataset: { currency: 'USD' }, textContent: '' },
    { dataset: { currency: 'EUR' }, textContent: '' },
    { dataset: { currency: 'JPY', currencySlot: 'third' }, textContent: '' },
  ];
  const picker = {
    value: 'JPY',
    addEventListener(type, fn) { listeners[type] = fn; },
  };
  const amount = {
    value: '50',
    setAttribute() {},
    addEventListener() {},
  };
  const panel = {
    querySelector(selector) {
      if (selector === '#guide-amount') return amount;
      if (selector === '#guide-amount-error') return { hidden: true };
      if (selector === '#guide-third-currency') return picker;
      if (selector === '[data-currency-slot="third"]') return outputs[2];
      return null;
    },
    querySelectorAll(selector) {
      assert.equal(selector, '[data-currency]');
      return outputs;
    },
  };
  const root = {
    querySelector(selector) {
      assert.equal(selector, '.currency-section');
      return panel;
    },
  };
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: false }, configurable: true, writable: true,
  });
  try {
    await activateGuide(root, 'info', 'ja', { storage });
    picker.value = 'SGD';
    listeners.change();
    assert.equal(outputs[2].dataset.currency, 'SGD');
    assert.equal(readThirdCurrencyChoice(storage), 'SGD');
    assert.equal(outputs[0].dataset.currency, 'USD');
    assert.equal(outputs[1].dataset.currency, 'EUR');
    assert.notEqual(outputs[2].textContent, '—');
    assert.notEqual(outputs[0].textContent, outputs[2].textContent);

    picker.value = 'EUR';
    listeners.change();
    assert.equal(picker.value, 'SGD');
    assert.equal(outputs[2].dataset.currency, 'SGD');
    assert.deepEqual(outputs.map(output => output.dataset.currency), ['USD', 'EUR', 'SGD']);

    const html = renderGuide('info', 'en', { storage });
    assert.deepEqual(renderedCodes(html), ['USD', 'EUR', 'SGD']);
    assert.equal(selectedCode(html), 'SGD');
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
    else delete globalThis.navigator;
  }
});

test('fallback rates cover every currency the live response must include', () => {
  const required = [...pinnedCurrencies, ...selectableCurrencies];
  for (const code of required) {
    const rate = referenceRates.aud[code.toLowerCase()];
    assert.equal(Number.isFinite(rate) && rate > 0, true, code);
    assert.doesNotThrow(() => new Intl.NumberFormat('en', {
      style: 'currency', currency: code, currencyDisplay: 'narrowSymbol',
    }).format(100 * rate));
  }
  assert.equal(ratesAreUsable(referenceRates), true);
  assert.equal(referenceRates.aud.aud, undefined);
  const legacy = {
    date: referenceRates.date,
    aud: { usd: 0.66, gbp: 0.5, eur: 0.6, ils: 2.2 },
  };
  assert.equal(ratesAreUsable(legacy), false);
  const missing = { date: referenceRates.date, aud: { ...referenceRates.aud } };
  delete missing.aud.thb;
  assert.equal(ratesAreUsable(missing), false);
});

test('the currency picker and every selectable currency are translated', () => {
  for (const lang of languageCodes) {
    assert.ok(labels['guide.currencyPicker'][lang].trim(), lang);
  }
  for (const code of [...pinnedCurrencies, ...selectableCurrencies]) {
    const key = 'guide.currency.' + code;
    assert.ok(labels[key], key);
    for (const lang of languageCodes) assert.ok(labels[key][lang].trim(), key + ' / ' + lang);
  }
});
