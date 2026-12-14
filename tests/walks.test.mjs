import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {renderPublicSite} from '../scripts/build-static-pages.mjs'
import {languages} from '../languages.js'
import {routes,places,page,words} from '../walks.js'
import {addressText} from '../journey.js'
import {allTracks} from '../voice-tracks.js'
for (let l of languages){
 assert.equal(words(l.code).length,24)
 for (let r of routes) for(let id of r.stops)assert(existsSync('.'+page(l.code,id)+'index.html'))
}
assert.equal(new Set(allTracks().map(t=>t.revision)).size,270)

let pins = 0
for (const {code} of languages) for (const place of Object.values(places)) {
 const doc = readFileSync('.'+page(code,place.id)+'index.html','utf8')
 const matches = [...doc.matchAll(/<a class="detail-address map-address" href="([^"]+)" target="_blank" rel="noopener noreferrer"[^>]*><svg[^>]*>.*?<\/svg><span dir="auto">([^<]+)<\/span><\/a>/g)]
 assert.equal(matches.length,1,code+' '+place.id)
 const url=new URL(matches[0][1].replaceAll('&amp;','&'))
 assert.equal(url.origin+url.pathname,'https://www.google.com/maps/search/')
 assert.equal(url.searchParams.get('api'),'1')
 assert.equal(url.searchParams.get('query'),place.lat+','+place.lon)
 assert.equal(matches[0][2].replaceAll('&amp;','&').replaceAll('&#39;',"'"),addressText(place,code))
 pins++
}
assert.equal(pins,240)
console.log('Checked Google Maps destinations:',pins)

import {text,labels,sections} from '../guide-copy.js'
import {renderGuide,renderTipSupport,renderTipBanner} from '../guides.js'
import {stats,heroTitle,faq,tip} from '../walks.js'
import {parseGuide} from '../scripts/guide-markdown.mjs'
assert.deepEqual(parseGuide(readFileSync('GUIDE.md','utf8')),{sections,labels})
assert.equal(text('guide.tipTitle','en'),'Buy me a coffee')
const support='https://example.org/coffee'
const {files}=renderPublicSite(undefined,null,support)
assert.equal(tip('en',null),'')
assert.equal(tip('en','javascript:alert()'),'')
let checked=0
for(const {code:l} of languages){
 const title=text('guide.tipTitle',l)
 for(const html of [tip(l,support),renderTipSupport(l,support),renderTipBanner(l,support),renderGuide('info',l,{tipJarUrl:support}),...['','about/'].map(p=>files[l+'/'+p+'index.html'])]){
  assert(html.includes(title),l+' '+title)
  assert(html.includes(support))
  assert(!/flat white|馥芮白|フラットホワイト|플랫 화이트|फ्लैट व्हाइट|флэт уайт|פלאט וייט|فلات وايت/i.test(html))
 }
 assert(readFileSync('install.html','utf8').includes(text('ui.install.note',l)))
 for(const v of [...Object.values(labels).map(field=>field[l]),...Object.values(sections).flatMap(section=>Object.values(section[l])),...words(l)]){
  assert(v.trim().length>0)
  assert(!v.includes('�'))
  checked++
 }
 for(const html of [faq(l),heroTitle(l),renderGuide('history',l),...routes.map(r=>stats(r,l))])assert(!/undefined|\[object Object\]|%\w+%/.test(html))
}
console.log('Verified translation fields:',checked,'Languages:',languages.length)
