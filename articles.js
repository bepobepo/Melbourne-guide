import {analytics} from './analytics.js'
import {places,words,routes,title} from './walks.js'
import {progress} from './journey.js'
import {mountVoice,saveTrack} from './voice-player.js'
import {mountMap} from './map.js'
import {text} from './guide-copy.js'
const l=document.body.dataset.language
const place=places[document.body.dataset.place],r=routes.find(x=>x.key===document.body.dataset.walk)
const mapPoints=r?r.stops.map((id,i)=>({...places[id],number:i+1})):place?[place]:[]
const link=id=>'/?lang='+l+(r?'&walk='+r.key:'')+'&stop='+id
if(mapPoints.length){
 const target=document.querySelector('.atlas')
 const map=mountMap(target,{sites:mapPoints,lang:l,selected:mapPoints[0].id,onSelect:id=>location.assign(link(id))})
 document.querySelector('#plus').onclick=()=>map.zoom(1)
 document.querySelector('#minus').onclick=()=>map.zoom(-1)
}
const preview=document.querySelector('[data-preview]')
const narration=place||places[preview?.dataset.preview]
if(narration)mountVoice(document.querySelector('#listen'),{
 lang:l,id:'site/'+narration.id,placement:place?'landmark':r?'route':'home'
})
if(r){
 const step=progress(r)
 if(step>0&&r.stops[step])document.querySelector('.actions').insertAdjacentHTML('afterbegin',`<a class="primary" href="${link(r.stops[step])}">${words(l)[8]} · ${step+1}/${r.stops.length}</a>`)
 const b=document.querySelector('#download'),msg=document.querySelector('#feedback')
 b.onclick=async()=>{
 if(b.disabled)return
 b.disabled=true;let count=0
 for(const [i,id] of r.stops.entries()){
 msg.textContent=text('ui.voice.loading',l)+' '+(i+1)+' / '+r.stops.length
 try{await saveTrack('site/'+id,l);count++}catch{}
 }
 analytics.audioDownloadResult(r,l,count)
 b.disabled=false;msg.textContent=count+'/'+r.stops.length+' · '+text(count===r.stops.length?'ui.voice.saved':'ui.voice.error',l)
 }
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
