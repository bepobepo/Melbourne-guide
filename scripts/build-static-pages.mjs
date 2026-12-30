import { groupSection, groupPage, groupPath } from './multilingual.mjs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { languages } from '../languages.js';
import { readSiteConfig, siteUrl } from '../site.config.mjs';
import { readPosthogConfig, applyPosthogToHtml } from './posthog-config.mjs';
import { sansStack, serifStack } from './font-stack.mjs';
import { text } from '../guide-copy.js';
import { renderNotes } from './render-field-notes.mjs';
import { sites } from '../sites.js';

import { readTipJarUrl } from './tip-jar-config.mjs';
import {icon} from '../icons.js'
import {places,page,choices,routes,stats,title,words,routePage,story,faq} from '../walks.js'
import {share,directions,addressLink} from '../journey.js'
const esc = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
// Keep each walk summary in the visitor’s language. Place names come
// from the route data so the endpoints follow any change in stop order.
function routeSummary(route, l) {
  const first = places[route.stops[0]].name[l]
  const last = places[route.stops.at(-1)].name[l]
  const duration = new Intl.NumberFormat(l, {style:'unit', unit:'minute', unitDisplay:'long'}).format(route.min)
  const endpoints = route.loop ? [...route.stops.map(id=>places[id].name[l]), first] : [first, last]
  const path = endpoints.join(['he','ar'].includes(l) ? ' ← ' : ' → ')
  const topic = {
    en:'Free Melbourne audio walk', ru:'Бесплатный аудиогид по Мельбурну',
    'zh-hans':'墨尔本免费语音漫步', 'zh-hant':'墨爾本免費語音漫步',
    ja:'メルボルンの無料音声ガイド付き散策', ko:'멜버른 무료 오디오 도보 투어',
    vi:'Đi bộ khám phá Melbourne với thuyết minh miễn phí', id:'Jelajah Melbourne dengan panduan audio gratis',
    hi:'मेलबर्न में मुफ़्त ऑडियो गाइड के साथ पैदल सैर', es:'Paseo por Melbourne con audioguía gratuita',
    fr:'Balade à Melbourne avec audioguide gratuit', de:'Melbourne zu Fuß mit kostenlosem Audioguide',
    it:'Passeggiata a Melbourne con audioguida gratuita', he:'סיור רגלי במלבורן עם מדריך קולי חינם',
    ar:'جولة سيرًا على الأقدام في ملبورن مع دليل صوتي مجاني'
  }[l]
  return { duration, path, topic, description: [topic, stats(route,l), path].join(' · ') }
}

const cards=(ids,l,number=false)=>ids.map((id,i)=>{let s=places[id];return `<a class="step" href="${page(l,id)}"><img loading="lazy" src="${s.image.slice(1)}" alt="${esc(s.alt[l])}"><div><strong>${number?(i+1)+'. ':''}${esc(s.name[l])}</strong><small>${esc(s.summary[l])}</small></div></a>`}).join('')
const directory=l=>`<h2>${text('ui.directory.title',l)}</h2><div class="all-stops">${cards(sites.map(s=>s.id),l)}</div>`
export function homeContent(tipJarUrl) {
  return `<div class="wrap explore-page"><section class="hero"><div class="hero-copy"><div class="eyebrow geo-tag">Victoria, Australia</div><h1>Explore <em>Melbourne</em><b>.</b></h1><p>${words('en')[1]}</p><div class="tools"><a href="/en/walking-route/" class="primary">Start this walk · 30 min</a><a class="quiet" href="/en/">All places</a></div></div><div class="hero-picture"><img alt="" src="/assets/station-engraving.webp"></div></section>${choices('en')}${directory('en')}${story('en',tipJarUrl)}${faq('en')}</div>`;
}

export function renderPublicSite(config = readSiteConfig(), posthog = readPosthogConfig(), tipJarUrl = readTipJarUrl()) {
const origin = siteUrl('', config).slice(0,-1)
const files = {}
const urls = [`  <url><loc>${origin}/</loc></url>`]
const img='/assets/melbourne-field-guide-social-v3.jpg'
const meta=(path,name,description,photo,entity,lang='en',type='website')=>`<title>${esc(name)}</title>
<link rel="canonical" href="${origin+path}"><meta name="description" content="${esc(description)}">
<meta property="og:site_name" content="Melbourne Field Guide"><meta property="og:title" content="${esc(name)}"><meta property="og:type" content="${type}"><meta property="og:image" content="${origin+photo}"><meta property="og:url" content="${origin+path}"><meta property="og:description" content="${esc(description)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(name)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${origin+photo}">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name,description,inLanguage:lang,url:origin+path,isAccessibleForFree:true,mainEntity:entity}).replaceAll('<','\\u003c')}</script>`
renderNotes({ origin, files, urls, meta, esc, posthog })
const list=(ids,l)=>({'@type':'ItemList',itemListElement:ids.map((id,i)=>({'@type':'ListItem',position:i+1,name:places[id].name[l],url:origin+page(l,id)}))})
const href=(id,l,r)=>'/?lang='+l+'&amp;stop='+id+(r?'&amp;walk='+r.key:'')
const ids=sites.map(s=>s.id)
const englishNames = new Intl.DisplayNames(['en'], { type: 'language' })
files[groupPath.slice(1)+'index.html'] = groupPage({meta,posthog,list,esc})
urls.push(`  <url><loc>${origin+groupPath}</loc></url>`)
for(const lang of languages){
 const l=lang.code,w=words(l),t=k=>text('ui.'+k,l),go='/?lang='+l,home='/'+l+'/'
 const dir=lang.dir==='rtl'?' dir="rtl"':''
 function emit(path,name,desc,body,entity,photo=img,id='',key=''){
 const variants=languages.map(x=>({...x,path:path.replace(home,'/'+x.code+'/'),name:text('ui.'+x.nameKey,x.code)}))
 const alternate=variants.map(x=>`<link rel="alternate" hreflang="${x.htmlLang}" href="${origin+x.path}">`).join('')+`<link rel="alternate" hreflang="x-default" href="${origin+variants[0].path}">`
 const nav=variants.map(x=>`<a lang="${x.htmlLang}" hreflang="${x.htmlLang}" href="${x.path}">${x.name}</a>`).join('')
 const depth = '../'.repeat(path.split('/').length - 2)
 const alternates = alternate.replaceAll('<link ', '<xhtml:link ').replaceAll('">','"/>')
 urls.push(`  <url><loc>${origin+path}</loc>${alternates}</url>`)
 const parent = path === home ? '' : `<a href="${home}">${esc(text('seo.landing.heading',l))}</a>`
 const html = `<!DOCTYPE html><html lang="${lang.htmlLang}"${dir}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203f34">
 ${meta(path,name,desc,photo,entity,lang.htmlLang)}${alternate}<link rel="icon" href="/icons/apple-touch-icon.png">
 <style>body{font-family:${sansStack}}h1,h2{font-family:${serifStack}}</style>
 ${['style','map','voice','walks'].map(x=>'<link rel="stylesheet" href="/'+x+'.css">').join('')}</head>
 <body data-language="${l}" data-place="${id}" data-walk="${key}"><div class="article">
 <header class="top"><a class="brand" href="${go}"><span class="brand-mark">${icon('tram',27)}</span><span class="wordmark">${t('brand.city')}<small>${t('brand.subtitle')}</small></span></a><details><summary>${icon('globe',18)} ${text('ui.'+lang.nameKey,l)}</summary><nav class="locales">${nav}</nav></details></header>
 <main>${body}</main>
 <footer>${parent}<a href="${home}about/">${text('seo.route.back',l)}</a><a href="${go}#info">${t('nav.info')}</a><a href="/install.html#${l}">${t('footer.install')}</a><a href="/photo-credits.html">${t('footer.credits')}</a></footer>
 </div><script type="module" src="/articles.js"></script></body></html>`
 const relative = html.replace(/(href|src)="\//g, (_,attr)=>attr+'="'+depth)
 files[path.slice(1)+'index.html']=applyPosthogToHtml(relative, posthog, {scriptSrc:depth+'landing-analytics.js'})
 }
 const cover=(url,alt)=>`<img class="cover" src="${url}" alt="${esc(alt)}">`
 const map=`<div class="atlas-box"><div class="atlas"></div><div class="map-controls"><button id="plus" aria-label="${t('map.zoomIn')}">${icon('plus')}</button><button id="minus" aria-label="${t('map.zoomOut')}">${icon('minus')}</button></div></div>`
 const preview = stop => `<div class="voice-preview" data-preview="${stop.id}"><strong>${esc(stop.name[l])}</strong><div id="listen"></div></div>`
 const summary=text('seo.landing.description',l)
 // Help English-speaking visitors identify the guide they are sharing.
 const guideLabel = l === 'en' ? esc(t('hero.region'))
   : `<bdi lang="en" dir="ltr">Melbourne guide in ${esc(englishNames.of(lang.htmlLang))}</bdi>`
 emit(home,text('seo.landing.title',l),summary,`<section class="intro"><div><span class="eyebrow">${guideLabel}</span><h1>${esc(text('seo.landing.heading',l))}</h1><p class="description">${esc(summary)} ${esc(w[14])}</p>${preview(places.flinders)}<a class="primary" href="${go}">${text('seo.landing.open',l)}</a></div>${cover('/assets/station-engraving.webp','')}</section>${choices(l)}${groupSection(l)}${directory(l)}<p>${esc(text('seo.landing.selfGuided',l))}</p>${story(l,tipJarUrl)}${faq(l)}`,list(ids,l))
 emit(home+'about/',text('seo.route.back',l)+' · Melbourne Field Guide',w[18],`${story(l,tipJarUrl,true)}<div class="tools"><a class="primary" href="${go}">${text('seo.landing.open',l)}</a><a class="quiet" href="${home}">${t('directory.title')}</a></div>${faq(l)}`,{'@type':'Person',name:'Benny'})
 for(const r of routes){
 const {duration,path,topic,description}=routeSummary(r,l)
 const start=places[r.stops[0]],routeTitle=title(r,l)
 const directionsLink='https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+start.lat+','+start.lon+'&destination='+[places[r.loop?start.id:r.stops.at(-1)].lat,places[r.loop?start.id:r.stops.at(-1)].lon].join(',')+'&waypoints='+r.stops.slice(1,r.loop?undefined:-1).map(id=>[places[id].lat,places[id].lon].join(',')).join('%7C')
 emit(routePage(r,l),routeTitle+' · '+duration+' · '+topic,description,`<a class="back" href="${go}">${w[2]}</a>
 <section class="intro"><div><span class="eyebrow">${esc(text('seo.route.heading',l))}</span><h1>${esc(routeTitle)}</h1><div class="time">${stats(r,l)}</div><p class="estimate">${w[20]}</p>
 ${preview(start)}<p>${r.loop?esc(t('loop.intro')):esc(path)}</p>
 <div class="actions"><a class="primary" href="${href(start.id,l,r)}">${icon('walk')} ${w[7]}</a><button class="quiet" id="download">${w[11]}</button>${share(l)}</div><div id="feedback" role="status"></div></div>${cover('/assets/'+r.photo+'.jpg',places[r.photo].alt[l])}</section>
 <div class="split"><div><h2>${text('seo.route.stopsTitle',l)}</h2>${cards(r.stops,l,true)}${r.loop?'<p>'+t('loop.return')+'</p>':''}</div><div><h2>${t('map.title')}</h2>${map}<div class="tools"><a target="_blank" rel="noopener" class="quiet" href="${esc(directionsLink)}">${t('site.directions')}</a></div></div></div>`,list(r.stops,l),'/assets/'+r.photo+'.jpg','',r.key)
 }
 for(const s of sites){
 const nearby=sites.filter(x=>x!==s).sort((a,b)=>Math.hypot(a.lat-s.lat,.79*(a.lon-s.lon))-Math.hypot(b.lat-s.lat,.79*(b.lon-s.lon))).slice(0,3)
 const related=routes.filter(r=>r.stops.includes(s.id))
 const p=page(l,s.id),image=s.image.slice(1)
 emit(p,s.name[l]+' · '+w[0],s.summary[l],`<a class="back" href="${home}">${t('directory.title')}</a><section class="intro"><div><span class="eyebrow">${t('category.'+s.category)} · ${t('map.tag')}</span><h1>${esc(s.name[l])}</h1>${!s.name[l].includes(s.name.en)?'<bdi>'+esc(s.name.en)+'</bdi>':''}<p class="description">${esc(s.summary[l])}</p>${addressLink(s,esc,l)}<div id="listen"></div><div class="tools"><a class="primary" href="${href(s.id,l)}">${text('seo.landing.open',l)}</a>${share(l)}</div></div><div>${cover(image,s.alt[l])}${s.caption?.[l]?'<small>'+esc(s.caption[l])+'</small>':''}</div></section>
 <div class="split"><div><h2>${t('nav.history')}</h2>${s.history[l].split(/\n\s*\n/).map(a=>'<p>'+esc(a)+'</p>').join('')}<h2>${t('field.title')}</h2><details><summary>${esc(s.question[l])}</summary><p>${esc(s.answer[l])}</p></details><p><a href="${esc(s.source)}" rel="noopener" target="_blank">${t('site.readMore')}</a></p></div><div>${map}<div class="tools"><a href="${esc(directions(s))}" class="quiet" target="_blank" rel="noopener">${t('site.directions')}</a></div></div></div>
 <h2>${t('nearby.places')}</h2><div class="all-stops">${cards(nearby.map(x=>x.id),l)}</div>${related.length?'<h2>'+w[2]+'</h2><div class="tools">'+related.map(r=>'<a class="quiet" href="'+routePage(r,l)+'">'+title(r,l)+'</a>').join('')+'</div>':''}`,
 {'@type':'TouristAttraction',name:s.name[l],alternateName:s.name.en,image:origin+image,description:s.summary[l],url:origin+p,geo:{'@type':'GeoCoordinates',latitude:s.lat,longitude:s.lon}},image,s.id)
 }
}
files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`
files['robots.txt'] = robots(config)
return { files }
}

function robots(config) {
  return `User-agent: *
Allow: /

Sitemap: ${siteUrl('sitemap.xml', config)}
`;
}

async function writeStable(url, contents) {
  const path = fileURLToPath(url);
  await mkdir(dirname(path), { recursive: true });
  if (await readFile(path, 'utf8').catch(() => null) === contents) return;
  const temp = path + '.' + process.pid + '.tmp';
  await writeFile(temp, contents);
  await rename(temp, path);
}

export async function generateStaticPages(root = new URL('../', import.meta.url), config = readSiteConfig(), posthog = readPosthogConfig()) {
  const { files } = renderPublicSite(config, posthog);
  for (const [name, contents] of Object.entries(files)) {
    await writeStable(new URL(name, root), contents);
  }
}
