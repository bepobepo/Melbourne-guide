import test from 'node:test';
import assert from 'node:assert/strict';
import { mp3Seconds } from '../mp3.js';
import { mountVoice, stopVoice } from '../voice-player.js';
import { analytics } from '../analytics.js';
import { languages } from '../languages.js';
import { routes, routePage } from '../walks.js';
import { readSiteConfig } from '../site.config.mjs';
import { renderPublicSite } from '../scripts/build-static-pages.mjs';

test('each language and walk offers the right first story exactly once', () => {
  const { files } = renderPublicSite(readSiteConfig());
  for (const {code} of languages) {
    for (const route of [null, ...routes]) {
      const path = route ? routePage(route, code) : '/' + code + '/';
      const html = files[path.slice(1) + 'index.html'];
      const id = route ? route.stops[0] : 'flinders';
      assert.ok(html.includes('data-preview="' + id + '"'), path);
      assert.equal(html.split('id="listen"').length, 2, path);
    }
  }
});

function recording() {
  const frame = Buffer.alloc(417);
  frame.set([255, 251, 144, 100]);
  return Buffer.concat(Array(115).fill(frame));
}

test('duration comes from complete audio frames', () => {
  assert.equal(mp3Seconds(recording()), 3);
  assert.equal(mp3Seconds(recording().subarray(1)), null);
});

test('a failed request can retry and a browser block can recover via native play', async t => {
  const events = [];
  const original = analytics.enabled;
  analytics.enabled = true;
  t.after(() => { stopVoice(); analytics.enabled = original; });
  t.mock.method(analytics, 'audioDiagnostic', (event, props) => events.push([event, props]));
  const nodes = {};
  let observe;
  let requests = 0;
  class Element extends EventTarget {
    isConnected = true;
    setAttribute() {}
    removeAttribute() {}
    append() {}
    remove() {}
    replaceChildren() {}
    load() {}
    pause() {}
    async play() { throw new DOMException('test', 'NotAllowedError'); }
  }
  const mocks = {
    window: {},
    navigator: {onLine:true},
    document: {createElement: tag => (nodes[tag] = new Element())},
    IntersectionObserver: class {
      constructor(cb) { observe = cb; }
      observe() {}
      disconnect() {}
    },
    fetch: async () => ++requests === 1 ? new Response(null, {status:404})
      : new Response(recording(), {headers:{'content-type':'audio/mpeg'}}),
  };
  for (const [key, value] of Object.entries(mocks)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable:true});
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  mountVoice(new Element(), {lang:'en', id:'site/flinders', placement:'home'});
  observe([{intersectionRatio:0.6}]);
  assert.equal(requests, 0);
  assert.match(nodes.button.textContent, /English/);
  for (const reason of ['missing','blocked']) {
    nodes.button.dispatchEvent(new Event('click'));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(events.at(-1)[1].reason, reason);
    assert.equal(nodes.button.hidden, reason === 'blocked');
  }
  nodes.audio.dispatchEvent(new Event('playing'));
  nodes.audio.dispatchEvent(new Event('playing'));
  assert.deepEqual(events.map(([e]) => e), ['audio_visible','audio_clicked','audio_error',
    'audio_clicked','audio_error','audio_playing']);
  assert.ok(events.at(-1)[1].load_ms >= 0);
});
