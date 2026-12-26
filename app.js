import {together} from './together-copy.js'
import {routes,title,routePage,page,words,choices,story,faq,heroTitle} from './walks.js'
import {setStop,routeFor,journey,finish,share,progress,addressLink,addressText} from './journey.js'
import {text} from './guide-copy.js';
import {sites} from './sites.js';
import {mountMap} from './map.js';
import {renderGuide, activateGuide, renderSiteOffer, renderTipBanner} from './guides.js';
import {audioSession, readTipJarFromDocument, shouldShowTipBanner, readTipDismissed, writeTipDismissed} from './partners.js';
import {icon} from './icons.js';
import {mountVoice, stopVoice} from './voice-player.js';
import {languages, languageByCode, resolveLanguage, defaultLanguage} from './languages.js';

import {analytics} from './analytics.js';

const main = document.querySelector('#main');
const sheet = document.querySelector('#sheet');
const byId = id => sites.find(site => site.id === id);
const params = new URLSearchParams(location.search);
let storedLanguage = null;
try { storedLanguage = localStorage.getItem('melbourne-language'); } catch {}
let lang = resolveLanguage(params.get('lang'), storedLanguage);
if (languageByCode(params.get('lang'))) {
  try { localStorage.setItem('melbourne-language', lang); } catch {}
}
const htmlLang = code => languageByCode(code)?.htmlLang || code;
const rtlBases = new Set(['ar', 'fa', 'he', 'ur']);
function languageDirection(code) {
  if (code === 'he') return 'rtl';
  const language = languageByCode(code);
  if (language?.dir === 'rtl' || language?.dir === 'ltr') return language.dir;
  const base = String(language?.htmlLang || '').toLowerCase().split('-')[0];
  return rtlBases.has(base) ? 'rtl' : 'ltr';
}
function applyDocumentLanguage() {
  document.documentElement.lang = htmlLang(lang);
  document.documentElement.dir = languageDirection(lang);
}
applyDocumentLanguage();
const locale = () => languageByCode(lang)?.locale || lang;
let view, reportedTab = null, selected = 'flinders', map, locationState = 'idle', userLocation = null, locateRequest = 0;
function u(key, values = {}) {
  return text('ui.' + key, lang).replace(/%([a-zA-Z]+)%/g, (token, name) => values[name] ?? token);
}

function html(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
}

const label = (key, values) => html(u(key, values));
function historyParagraphs(value) {
  return value.trim().split(/\n\s*\n/).map(p => `<p class="detail-history">${html(p)}</p>`).join('');
}
const category = c => u('category.' + c);
const reference = {lat:-37.81798,lon:144.96709};
const currentView = () => ['history','info'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'explore';
function distance(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
  return 12742000*Math.asin(Math.min(1, Math.sqrt(h)));
}
function formatDistance(site) {
  const d=distance(userLocation||reference,site);
  const nf=new Intl.NumberFormat(locale(),{maximumFractionDigits:1});
  return d < 1000 ? u('distance.metres',{distance:nf.format(Math.round(d/10)*10)}) : u('distance.kilometres',{distance:nf.format(d/1000)});
}
function ranked() { return userLocation ? [...sites].sort((a,b)=>distance(userLocation,a)-distance(userLocation,b)) : sites; }
function chooseLanguage(code, source) {
  if (!languageByCode(code)) return false;
  const from = lang;
  const changed = code !== lang;
  lang = code;
  try { localStorage.setItem('melbourne-language', lang); } catch {}
  const nextUrl = new URL(location.href);
  nextUrl.searchParams.set('lang', lang);
  history.replaceState(null, '', nextUrl);
  if (changed) analytics.languageChanged({ from_lang: from, to_lang: code, source });
  render();
  return true;
}
function header() {
  const links=[['explore','compass',u('nav.explore')],['history','book',u('nav.history')],['info','info',u('nav.info')]];
  const languageButtons=languages.map(language=>`<button data-lang="${language.code}" lang="${language.htmlLang}" aria-label="${label(language.nameKey)}" aria-pressed="${lang===language.code}">${label(language.shortKey)}</button>`).join('');
  const languageOptions=languages.map(language=>`<option value="${html(language.code)}" lang="${language.htmlLang}"${lang===language.code?' selected':''}>${label(language.nameKey)}</option>`).join('');
  document.querySelector('#header').innerHTML=`<div class="bar wrap">
  <div class="brand-row">
  <a class="brand" href="#explore" aria-label="${label('brand.name')}"><span class="brand-mark">${icon('tram',27)}</span><span class="wordmark">${label('brand.city')}<small>${label('brand.subtitle')}</small></span></a>
  <label class="language-menu">${icon('globe',15)}<span class="language-menu-current" aria-hidden="true">${label(languageByCode(lang).shortKey)}</span><span class="language-menu-chevron" aria-hidden="true">${icon('down',14)}</span><select aria-label="${label('language.label')}">${languageOptions}</select></label>
  </div>
  <nav class="nav" aria-label="${label('nav.label')}">${links.map(([key,symbol,name])=>`<a href="#${key}" ${view===key?'aria-current="page"':''}>${icon(symbol)}<span>${html(name)}</span></a>`).join('')}</nav>
  <div class="language" role="group" aria-label="${label('language.label')}">${icon('globe',16)}${languageButtons}</div></div>`;
  document.querySelector('.skip').textContent=u('nav.skip');
  document.querySelectorAll('.language [data-lang]').forEach(button=>button.onclick=()=>{
    const code=button.dataset.lang;
    if (!chooseLanguage(code, 'pill')) return;
    document.querySelector(`.language [data-lang="${code}"]`)?.focus({preventScroll:true});
  });
  const menu=document.querySelector('.language-menu select');
  menu.value=lang;
  menu.onchange=()=>{
    const code=menu.value;
    if (!chooseLanguage(code, 'mobile_select')) return;
    document.querySelector('.language-menu select')?.focus({preventScroll:true});
  };
  document.querySelector('#footer').innerHTML=`<div class="wrap footer-line"><span>${icon('tram',17)} ${label('brand.name')}</span>${lang === 'en' ? '<a href="./field-notes/">Field notes</a>' : ''}<a href="./install.html#${lang}">${label('footer.install')}</a><a href="./photo-credits.html">${label('footer.credits')}</a></div>`;
  syncHeaderClearance();
}
function syncHeaderClearance() {
  const headerEl = document.querySelector('#header');
  if (!headerEl) return;
  document.documentElement.style.setProperty('--header-clearance', Math.ceil(headerEl.getBoundingClientRect().height) + 'px');
}
function card(site) {
  return `<a href="${page(lang,site.id)}" class="place-card" data-site="${html(site.id)}">
    <span class="card-photo"><img src="${html(site.image)}" alt=""><span class="photo-number">${String(site.number).padStart(2,'0')}</span></span>
    <span class="card-copy"><span class="place-category ${html(site.category)}"><i></i>${html(category(site.category))}</span><strong>${html(site.name[lang])}</strong><span class="card-description">${html(site.summary[lang])}</span><span class="card-distance" dir="auto">${icon('pin',14)}${userLocation ? label('distance.away',{distance:formatDistance(site)}) : html(addressText(site,lang))}</span></span>
    </a>`;
}
function nearby() {
  document.querySelector('#near-title').textContent=userLocation?u('nearby.title'):u('nearby.discover');
  document.querySelector('#near-cards').innerHTML=ranked().slice(0,3).map(card).join('');
}
function locationBar() {
  const bar=document.querySelector('#location-bar');
  if(!bar)return;
  const within=userLocation&&distance(reference,userLocation)<4000;
  const heading=userLocation?(within?u('location.using'):u('location.outside')):u('location.intro');
  const statusLabel=({idle:u('location.idle'),pending:u('location.pending'),denied:u('location.denied'),error:u('location.error'),found:u('location.found')})[locationState];
  bar.innerHTML=`<span class="location-symbol">${icon('locate',20)}</span><span class="location-copy"><strong>${html(heading)}</strong><small>${html(statusLabel)}</small></span><button class="loc-btn" id="locate" ${locationState==='pending'?'disabled':''}>${icon('locate',14)}${html(userLocation?u('location.refresh'):u('location.locate'))}</button>`;
  document.querySelector('#locate').onclick=()=>getLocation(true);
}
function reportNearYou(result) {
  const inCbd = result === 'granted' && !!userLocation && distance(reference, userLocation) < 4000;
  analytics.nearYouRefreshed({ lang, result, in_cbd: inCbd });
}
function getLocation(recenter=false) {
  if(!navigator.geolocation) {locationState='error';locationBar();reportNearYou('error');return;}
  const req=++locateRequest;
  locationState='pending'; locationBar();
  navigator.geolocation.getCurrentPosition(result=>{
    if(req!==locateRequest)return;
    userLocation={lat:result.coords.latitude, lon:result.coords.longitude}; locationState='found';
    reportNearYou('granted');
    if(view==='explore') { nearby(); locationBar(); updateMap(); if(recenter && distance(reference,userLocation)<4000)map.locate(userLocation); }
  },err=>{ if(req!==locateRequest)return; locationState=err.code===1?'denied':'error';
    userLocation=null;
    reportNearYou(locationState);
    if(view==='explore'){ nearby(); locationBar(); updateMap(); } },{timeout:10000,maximumAge:recenter?0:120000,enableHighAccuracy:false});
}
function updateMap() {
  map?.destroy();
  map=mountMap(document.querySelector('#map'),{sites,lang,selected,onSelect:id=>openSite(id,false,false,new Set(),'map_pin'),userLocation:userLocation&&distance(reference,userLocation)<4000?userLocation:null});
}
function fieldNote(){
  const site=byId(selected);
  return `<div class="note-art" aria-hidden="true">${icon('binoculars',46)}</div><div class="note-copy"><span class="eyebrow">${label('field.label')}</span><h3>${label('field.title')}</h3><p>${html(site.question[lang])}</p></div><button data-prompt="${html(site.id)}" class="ink-btn">${label('field.open')} ${icon('right',16)}</button>`;
}
function explore() {
 main.innerHTML=`<div class="wrap explore-page">
 <section class="hero"><div class="hero-copy"><div class="eyebrow geo-tag"><span></span>${label('hero.region')}</div><h1>${heroTitle(lang)}</h1><p>${words(lang)[1]}</p><div class="tools"><a class="primary" href="/?lang=${lang}&amp;walk=walking-route&amp;stop=flinders">${icon('walk',19)} ${words(lang)[7]} · ${new Intl.NumberFormat(lang,{style:"unit",unit:"minute",unitDisplay:"short"}).format(30)}</a><button class="quiet" id="show-map">${icon('map',18)} ${words(lang)[23]}</button></div></div><div class="hero-picture"><img alt="" src="./assets/station-engraving.webp"><span dir="ltr">${label('hero.coordinates')}</span></div></section>
 ${choices(lang)}
 <a class="jump" href="/walk-together/?lang=${lang}">${icon('globe',18)} ${together[lang][0]}</a>
 <div class="discover-grid" id="city"><section class="map-section"><div class="heading-row"><h2>${icon('map',22)}${label('map.title')}</h2><span class="map-count"><i></i>${label('counts.' + new Intl.PluralRules(locale()).select(sites.length), {count:sites.length})}</span></div>
 <div class="map-shell"><div class="map-view"><div id="map"></div><span class="map-tag">${icon('pin',13)} ${label('map.tag')}</span><div class="map-controls"><button id="zoom-in" aria-label="${label('map.zoomIn')}">${icon('plus',17)}</button><button id="zoom-out" aria-label="${label('map.zoomOut')}">${icon('minus',17)}</button></div><span class="north" aria-hidden="true">${label('map.north')}<i></i></span></div><div id="location-bar" aria-live="polite"></div></div></section>
 <section class="near-section"><div class="heading-row"><h2>${icon('pin',22)}<span id="near-title"></span></h2><button class="link-btn" data-all>${label('nearby.all')} ${icon('right',16)}</button></div><div id="near-cards"></div></section></div>
 <section class="field-note" id="field-note">${fieldNote()}</section>
 ${story(lang)}${faq(lang)}<nav class="extra"><a href="/${lang}/about/">${text("seo.route.back",lang)}</a><a href="/${lang}/">${label("directory.title")}</a><a href="/hosts/">${text("guide.hostCard",lang)}</a></nav></div>`;
  nearby();locationBar();updateMap();
  document.querySelector('#show-map').onclick=()=>document.querySelector('#city').scrollIntoView()
  main.querySelector('#walks .jump')?.remove()
  if(location.hash==='#city')requestAnimationFrame(()=>document.querySelector('#city').scrollIntoView())
  exploreResume()
  document.title=words(lang)[0]
  document.querySelector('#zoom-in').onclick=()=>map.zoom(1);
  document.querySelector('#zoom-out').onclick=()=>map.zoom(-1);
}
function exploreResume(){
  document.querySelector(".hero .resume")?.remove()
  const recent=routes.find(r=>progress(r)>0)
  if(recent)document.querySelector('.hero .tools')?.insertAdjacentHTML('afterend',`<a class="resume" href="/?lang=${lang}&walk=${recent.key}&stop=${recent.stops[progress(recent)]}">${words(lang)[8]} · ${title(recent,lang)}</a>`)

}
function modal(content,accessibleName) {
  stopVoice();
  sheet.innerHTML=`<button class="modal-close" data-close aria-label="${label('dialog.close')}">${icon('cross',19)}</button>${content}`;
  sheet.setAttribute('aria-label',accessibleName);
  if(!sheet.open) sheet.showModal();
  sheet.scrollTop=0;
  document.body.classList.add('modal-open');
}
function openSite(id,prompt=false,fromList=false,visited=new Set(),source='list') {
  const s=byId(id);if(!s)return;
  analytics.landmarkOpened({ site_id: s.id, site_name: s.name[lang], lang, source });
  visited.add(id);
  if (visited.size === sites.length) visited = new Set([id]);
  const route=routeFor(id), index=route?.stops.indexOf(id)
  setStop(id,lang,route)
  const next = route ? byId(route.stops[index+1]) : sites.filter(site => !visited.has(site.id))
    .sort((a, b) => distance(s, a) - distance(s, b))[0];
  const nextButton = next ? `<button type="button" class="next-stop"><span><small>${label('site.next')}</small>
    <strong>${html(next.name[lang])}</strong></span></button>` : route ? `<button class="next-stop" data-finish><strong>${words(lang)[9]}</strong></button>` : '';
  selected=id;map?.select(id);
  if(route)exploreResume();
  const field=document.querySelector('#field-note');if(field)field.innerHTML=fieldNote();
  const offer = renderSiteOffer(s.id, lang);
  const image = `<img class="detail-photo" src="${html(s.image)}" alt="${html(s.alt[lang])}">`;
  const caption = s.caption?.[lang];
  const figure = caption ? `<figure class="site-image">${image}<figcaption class="site-image-caption">${html(caption)}</figcaption></figure>` : image;
  const backArrow = document.documentElement.dir === 'rtl' ? '→' : '←';
  modal(`${figure}<div class="detail-body">${route?journey(route,index,lang):""}${fromList?`<button class="back-list" data-all>${backArrow} ${label('directory.title')}</button>`:''}<span class="place-category ${html(s.category)}"><i></i>${html(category(s.category))}</span><h2 tabindex="-1">${html(s.name[lang])}</h2>${addressLink(s,html,lang)}${offer}<div class="site-voice"></div>${historyParagraphs(s.history[lang])}
  <details class="question" ${prompt?'open':''}><summary>${icon('binoculars',20)} ${label('field.title')} ${icon('down',16)}</summary><p>${html(s.question[lang])}</p><button class="reveal" aria-expanded="false">${label('field.reveal')}</button><p class="answer" hidden>${html(s.answer[lang])}</p></details><div class="detail-links"><a href="https://www.google.com/maps/dir/?api=1&destination=${html(s.lat)},${html(s.lon)}&travelmode=walking" target="_blank" rel="noopener noreferrer">${icon('walk',17)} ${label('site.directions')} ${icon('arrowup',13)}</a><a href="${html(s.source)}" target="_blank" rel="noopener noreferrer">${label('site.readMore')} ${icon('arrowup',13)}</a></div><div class="tools">${share(lang)}<a class="quiet" href="${page(lang,id)}">${label('nav.history')}</a>${index>0?`<button class="quiet" data-prev>${html(byId(route.stops[index-1]).name[lang])}</button>`:''}</div>${nextButton}</div>`,s.name[lang]);
  sheet.querySelector('[data-prev]')?.addEventListener('click',()=>openSite(route.stops[index-1]))
  sheet.querySelector('[data-finish]')?.addEventListener('click',()=>modal(finish(route,lang),words(lang)[10]))
  if (next) sheet.querySelector('.next-stop').onclick = () => {
    openSite(next.id, false, fromList, visited);
    sheet.querySelector('.detail-body h2').focus({preventScroll:true});
  };
  mountVoice(sheet.querySelector('.site-voice'), {id:'site/'+s.id, lang});
  sheet.querySelector('.reveal').onclick=e=>{ const a=sheet.querySelector('.answer');a.hidden=!a.hidden;e.currentTarget.setAttribute('aria-expanded',String(!a.hidden));e.currentTarget.textContent=a.hidden?u('field.reveal'):u('field.hide'); };
  if(prompt) sheet.querySelector('.question').scrollIntoView({block:'nearest'});
}
function allPlaces() {
 setStop(null,lang);const title=u('directory.title');
 modal(`<div class="directory"><div class="eyebrow">${label('directory.region')}</div><h2>${html(title)}</h2><label class="search">${icon('search')}<input type="search" id="site-search" placeholder="${label('directory.search')}" aria-label="${label('directory.search')}"></label><div class="filters">${['all','architecture','culture','history','parks'].map(k=>`<button data-filter="${k}" aria-pressed="${k==='all'}">${html(k==='all'?u('directory.all'):category(k))}</button>`).join('')}</div><div class="directory-results"></div></div>`,title);
 let filter='all';
 function refresh(){
 const q=sheet.querySelector('input').value.trim().toLocaleLowerCase(locale());
 const found=ranked().filter(s=>(filter==='all'||s.category===filter)&&[...Object.values(s.name),s.address,addressText(s,lang)].some(v=>String(v).toLocaleLowerCase(locale()).includes(q)));
 sheet.querySelector('.directory-results').innerHTML=found.map(card).join('') || `<p>${label('directory.empty')}</p>`;
 }
 sheet.querySelector('input').oninput=refresh;
 sheet.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter; sheet.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',x===b));refresh()});refresh();
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a[data-site]');if(!el)return;
 if(el.matches('a[data-site]')){if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault()}
 if(el.hasAttribute('data-close'))sheet.close();
 else if(el.hasAttribute('data-all'))allPlaces();
 else if(el.dataset.site)openSite(el.dataset.site,false,!!el.closest('.directory'));
 else if(el.dataset.prompt)openSite(el.dataset.prompt,true);
});
sheet.addEventListener('close',()=>{
  if(sheet.open)return;
  setStop(null,lang);
  if(view==='explore')exploreResume()
  document.body.classList.remove('modal-open');
  if(view==='explore')stopVoice();
});
sheet.addEventListener('click',e=>{if(e.target!==sheet)return;const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)sheet.close()});
let tipDismissed = false;
function tipJarStorage() {
  try { return sessionStorage; } catch { return null; }
}
function syncTipBanner() {
  const url = readTipJarFromDocument(document);
  const show = view !== 'info' && shouldShowTipBanner({
    url,
    started: audioSession.size(),
    dismissed: tipDismissed || readTipDismissed(tipJarStorage()),
  });
  const current = document.querySelector('.tip-banner');
  if (!show) {
    current?.remove();
    document.body.classList.remove('tip-open');
    return;
  }
  const markup = renderTipBanner(lang, url);
  if (!markup) {
    current?.remove();
    document.body.classList.remove('tip-open');
    return;
  }
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  const next = holder.firstElementChild;
  next.querySelector('[data-tip-dismiss]').addEventListener('click', () => {
    tipDismissed = true;
    writeTipDismissed(tipJarStorage());
    next.remove();
    document.body.classList.remove('tip-open');
  });
  if (current) current.replaceWith(next);
  else document.body.append(next);
  document.body.classList.add('tip-open');
}
function render() {
  stopVoice();
  view=currentView();applyDocumentLanguage();
  document.title=u('document.title',{section:u('nav.'+view),brand:u('brand.name')});
  if(sheet.open)sheet.close();map?.destroy();map=null;
  header();
  if(view==='explore') {
    explore();

  } else {
    main.innerHTML=renderGuide(view,lang,{tipJarUrl:readTipJarFromDocument(document)});
    activateGuide(main,view,lang);
    const anchor = view==='history' ? '.guide-heading' : '.transport-section > summary';
    const player = document.createElement('div');
    main.querySelector(anchor).insertAdjacentElement('afterend',player);
    mountVoice(player,{id:view==='history'?'history':'transport',lang});
  }
  if (view !== reportedTab) {
    reportedTab = view;
    analytics.tabViewed({ tab: view, lang });
  }
  syncTipBanner();
}
audioSession.subscribe(() => syncTipBanner());
window.addEventListener('hashchange',()=>{render();if(location.hash!=='#city')window.scrollTo(0,0);});
window.addEventListener('resize', syncHeaderClearance);
document.fonts?.ready.then(syncHeaderClearance);
analytics.useContext(() => ({ lang, dir: languageDirection(lang) }));
analytics.start();
const urlLanguage = params.get('lang');
if (languageByCode(urlLanguage)) {
  const from = languageByCode(storedLanguage) ? storedLanguage : defaultLanguage().code;
  if (from !== lang) analytics.languageChanged({ from_lang: from, to_lang: lang, source: 'url' });
}
render();
const requestedStop = params.get('stop');
if (requestedStop && byId(requestedStop) && currentView()==='explore') openSite(requestedStop, false, false, new Set(), 'url');
if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn('Offline setup:',error.message));
