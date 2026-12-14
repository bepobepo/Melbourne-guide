import {analytics} from './analytics.js'
import {words, title,routes,routePage,places,tip} from './walks.js'
import {icon} from './icons.js'
import {text,labels} from './guide-copy.js'
export function progress(r,n){
 try{if(n===undefined)return Number(localStorage.getItem('walk:'+r.key)||0)
 if(n<0)localStorage.removeItem('walk:'+r.key)
 else localStorage.setItem('walk:'+r.key,n)
 }catch{}return 0
}
export function routeFor(id){
 const key=new URL(location.href).searchParams.get('walk')
 return routes.find(r=>r.key===key&&r.stops.includes(id))
}
export function setStop(id,l,r){
 const url=new URL(location.href)
 if(id){
 url.searchParams.set('lang',l)
 url.searchParams.set('stop',id)
 url.hash=''
 }else url.searchParams.delete('stop')
 if(!r)url.searchParams.delete('walk')
 history.replaceState(null,'',url)
 if(id){
 document.title=places[id].name[l]+' · Melbourne Field Guide'
 if(r){
 progress(r,r.stops.indexOf(id))
 analytics.walkStop(r,l,id)
 }
 }else if(!url.hash||url.hash==='#explore')document.title=words(l)[0]
}
export function journey(r,n,l){
 let w=words(l)
 return `<div class="journey"><a href="${routePage(r,l)}">${title(r,l)}</a> <span>${w[22]} ${n+1} / ${r.stops.length}</span><progress value="${n+1}" max="${r.stops.length}"></progress></div>`
}
export function finish(r,l){
 const support=tip(l);progress(r,-1);setStop(null,l)
 analytics.walkCompleted(r,l)
 const end=r.loop?`<p>${text('ui.loop.return',l)}</p><a class="quiet" href="${directions(places.flinders)}" target="_blank" rel="noopener">${text('ui.site.directions',l)}</a>`:''
 return `<div class="end"><img class="detail-photo" src="/assets/${r.photo}.jpg" alt=""><div class="detail-body"><span class="eyebrow">${title(r,l)}</span><h2>${words(l)[10]}</h2>${end}${support ? '<p>'+text('guide.tipNote',l)+'</p>'+support : ''}<p><a class="primary" href="/?lang=${l}">${words(l)[2]}</a></p></div></div>`
}
// Show the same viewing point as the guide pin, without starting directions.
export function addressText(site,lang) {
  if(lang==='en')return site.address
  const hint=labels['ui.address.'+site.id]?.[lang]
  if(hint)return hint
  return ['hosier','chinatown'].includes(site.id)?site.address.replace(' at ',' & '):site.address
}
export function addressLink(site, escape, lang) {
  const point = encodeURIComponent(site.lat + ',' + site.lon)
  const url = 'https://www.google.com/maps/search/?api=1&amp;query=' + point
  const address = escape(addressText(site,lang))
  return `<a class="detail-address map-address" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${address} · Google Maps">${icon('pin',17)}<span dir="auto">${address}</span></a>`
}
export const directions=s=>'https://www.google.com/maps/dir/?api=1&destination='+s.lat+','+s.lon+'&travelmode=walking'
export function share(l){
 return `<button class="quiet" data-share="${l}">${words(l)[12]}</button>`
}
if(typeof document!=='undefined'){
 document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-share]')
 if(!b)return
 const url=location.href
 try{
 if(navigator.share){await navigator.share({url,title:document.title});return}
 await navigator.clipboard.writeText(url)
 b.textContent=words(b.dataset.share)[13]
 }catch(err){if(err.name!=='AbortError')prompt('URL',url)}
 })
}
