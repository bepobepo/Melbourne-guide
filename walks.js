import {readTipJarFromDocument,normalizeHttpsUrl,renderOutboundLink,tipJarContext} from './partners.js'
import {sites} from './sites.js'
import {walkingLoop} from './walking-route.js'
import {text} from './guide-copy.js'
import {languageCodes,languages} from './languages.js'
export const places=Object.fromEntries(sites.map(s=>[s.id,s]))
const slugs='flinders-street-station state-library-victoria block-arcade federation-square st-pauls-cathedral immigration-museum royal-arcade queen-victoria-market flagstaff-gardens carlton-gardens treasury-gardens fitzroy-gardens birrarung-marr alexandra-gardens hosier-lane chinatown'.split(' ')
export const page=(l,id)=>'/'+l+'/'+slugs[places[id].number-1]+'/'
export const routes=[
 {key:'walking-route',stops:[...walkingLoop.stops],loop:true,photo:'flinders',min:30,km:0.8},
 {key:'laneways-and-arcades',stops:['hosier','cathedral','block','royal','chinatown'],photo:'block',min:60,km:1.8},
 {key:'river-and-gardens',stops:['alexandra','birrarung','treasury','fitzroy'],photo:'fitzroy',min:90,km:3.1},
 {key:'melbourne-essentials',stops:['flinders','federation','hosier','cathedral','block','royal','chinatown','library','market'],photo:'library',min:120,km:3.6}
]
const rows=`Free Melbourne CBD walking guide|Explore 16 landmarks with free audio walks and a map in 15 languages.|Choose a walk|Under the clocks|Laneways & arcades|River & gardens|Melbourne essentials|Start this walk|Continue|Finish walk|Walk complete|Save audio|Share|Link copied|No booking or app required.|Can I use it offline?|Open the map online first. Save a walk’s audio before heading out. Only saved recordings work offline.|Built for my mum|I made this guide for my Russian-speaking mum so we could walk around Melbourne together. Now you can take it for a walk in your own language.|How much does it cost?|Times and distances are estimates, including sightseeing.|Free to use. Tips are optional.|Stop|Explore the map
Бесплатный аудиогид по центру Мельбурна|16 мест, бесплатная карта, аудиорассказы и пешие маршруты на 15 языках.|Выберите прогулку|Под часами|Переулки и пассажи|Река и сады|Главное в Мельбурне|Начать прогулку|Продолжить|Завершить прогулку|Прогулка завершена|Скачать аудио|Поделиться|Ссылка скопирована|Бронь и установка не нужны.|Можно без интернета?|Заранее откройте карту и сохраните аудиозаписи маршрута. Без сети доступны только сохранённые записи.|Для моей мамы|Я сделал этот гид для своей русскоязычной мамы, чтобы мы могли вместе гулять по Мельбурну. Теперь вы тоже можете слушать истории о городе на своём языке.|Сколько это стоит?|Время с остановками и расстояние указаны примерно.|Бесплатно. Чаевые по желанию.|Остановка|Открыть карту
墨尔本市中心免费步行指南|免费地图、16处地标、语音故事和自助步行路线，提供15种语言版本。|选择路线|大钟之下|小巷与拱廊|河畔花园|墨尔本精华|开始步行|继续|结束步行|步行完成|保存音频|分享|链接已复制|无需预约或安装。|能离线使用吗？|请先联网打开地图并保存路线音频。离线时只能播放已保存的录音。|为妈妈而作|我做这份指南是为了和说俄语的妈妈一起游览墨尔本。现在你也可以用自己的语言探索这座城市。|需要付费吗？|距离与含游览在内的时间均为估计值。|免费使用，打赏随意。|站点|查看地图
墨爾本市中心免費步行指南|免費地圖、16處地標、語音故事及自助步行路線，提供15種語言版本。|選擇路線|大鐘之下|小巷與拱廊|河畔花園|墨爾本精華|開始步行|繼續|結束步行|步行完成|儲存音訊|分享|連結已複製|免預約、免安裝。|能離線使用嗎？|請先連網開啟地圖並儲存路線音訊。離線時只能播放已儲存的錄音。|為媽媽而作|我做這份指南是為了和說俄語的媽媽一起遊覽墨爾本。現在你也可以用自己的語言探索這座城市。|需要付費嗎？|距離與含遊覽在內的時間均為估計值。|免費使用，打賞隨意。|站點|查看地圖
メルボルン中心部の無料散策ガイド|16の名所を地図と音声ガイドで巡る無料の散策コース。15言語に対応。|コースを選ぶ|時計の下で|路地とアーケード|川と庭園|メルボルンの定番|散策を始める|再開|散策を終える|散策完了|音声を保存|共有|コピーしました|予約もアプリも不要です。|オフラインでも使えますか？|事前にオンラインで地図を開き、コースの音声を保存してください。オフラインで聞けるのは保存済みの音声だけです。|母のために|ロシア語を話す母と一緒にメルボルンを歩くために作りました。皆さんもお好きな言語で街歩きをお楽しみください。|料金は？|観光を含む時間と距離は目安です。|無料です。チップは任意です。|地点|地図を見る
멜버른 도심 무료 도보 가이드|15개 언어로 만나는 명소 16곳, 무료 지도와 오디오 이야기, 자유 도보 코스.|코스 선택|시계 아래|골목과 아케이드|강과 정원|멜버른 핵심 코스|걷기 시작|계속|걷기 종료|산책 완료|오디오 저장|공유|링크 복사됨|예약이나 앱 설치가 필요 없어요.|오프라인에서도 되나요?|온라인에서 지도를 열고 코스 오디오를 저장하세요. 오프라인에서는 저장한 녹음만 들을 수 있어요.|엄마를 위해|러시아어를 쓰는 엄마와 멜버른을 함께 걸으려고 만들었어요. 이제 여러분도 편한 언어로 산책하세요.|요금은 얼마인가요?|관광을 포함한 시간과 거리는 추정치예요.|무료이며 팁은 선택이에요.|지점|지도 보기
Hướng dẫn đi bộ miễn phí ở trung tâm Melbourne|16 địa danh, bản đồ miễn phí, chuyện kể bằng âm thanh và lộ trình tự đi với 15 ngôn ngữ.|Chọn lộ trình|Dưới đồng hồ|Hẻm và hành lang mua sắm|Sông và vườn|Điểm nổi bật|Bắt đầu đi|Tiếp tục|Kết thúc|Đã hoàn thành|Lưu âm thanh|Chia sẻ|Đã sao chép|Không cần đặt chỗ hay cài ứng dụng.|Dùng ngoại tuyến được không?|Mở bản đồ khi có mạng và lưu âm thanh trước khi đi. Chỉ bản đã lưu mới dùng được ngoại tuyến.|Dành cho mẹ|Tôi làm hướng dẫn này để cùng mẹ nói tiếng Nga đi bộ khám phá Melbourne. Giờ bạn cũng có thể dùng ngôn ngữ của mình.|Chi phí bao nhiêu?|Khoảng cách và thời gian gồm cả tham quan chỉ là ước tính.|Miễn phí. Tiền ủng hộ là tùy ý.|Điểm|Xem bản đồ
Panduan jalan kaki gratis di pusat Melbourne|16 tempat, peta gratis, cerita audio dan rute mandiri dalam 15 bahasa.|Pilih rute|Di bawah jam|Gang dan arkade|Sungai dan taman|Sorotan Melbourne|Mulai berjalan|Lanjutkan|Akhiri|Selesai|Simpan audio|Bagikan|Tautan disalin|Tanpa pemesanan atau instalasi.|Bisa dipakai tanpa internet?|Buka peta saat daring dan simpan audio sebelum pergi. Hanya rekaman tersimpan yang bisa diputar luring.|Untuk ibu|Saya membuat panduan ini agar bisa menjelajahi Melbourne bersama ibu saya yang berbahasa Rusia. Kini Anda pun bisa menjelajahi kota ini dengan panduan dalam bahasa Anda sendiri.|Berapa biayanya?|Jarak dan waktu termasuk singgah adalah perkiraan.|Gratis. Tip bersifat sukarela.|Titik|Lihat peta
मेलबर्न शहर के केंद्र की मुफ़्त पैदल गाइड|15 भाषाओं में 16 जगहें, मुफ़्त नक्शा, ऑडियो कहानियाँ और पैदल मार्ग।|रास्ता चुनें|घड़ियों के नीचे|गलियाँ और आर्केड|नदी और बाग़|मेलबर्न की खास जगहें|चलना शुरू करें|जारी रखें|समाप्त करें|सैर पूरी हुई|ऑडियो सहेजें|साझा करें|लिंक कॉपी हुआ|बुकिंग या ऐप ज़रूरी नहीं।|बिना इंटरनेट चला सकते हैं?|पहले ऑनलाइन नक्शा खोलें और ऑडियो सहेजें। ऑफ़लाइन सिर्फ़ सहेजी हुई रिकॉर्डिंग चलेंगी।|माँ के लिए|मैंने रूसी बोलने वाली माँ के साथ मेलबर्न घूमने के लिए यह गाइड बनाई। अब आप भी अपनी भाषा में सैर कर सकते हैं।|कितना खर्च होगा?|दूरी और घूमने सहित समय अनुमानित हैं।|मुफ़्त है। टिप देना आपकी इच्छा है।|पड़ाव|नक्शा देखें
Guía gratuita a pie por el centro de Melbourne|Explora 16 lugares con mapa gratuito, relatos en audio y rutas a tu ritmo en 15 idiomas.|Elige una ruta|Bajo los relojes|Callejones y galerías|Río y jardines|Lo esencial de Melbourne|Empezar la ruta|Continuar|Terminar ruta|Ruta completada|Guardar audio|Compartir|Enlace copiado|Sin reservas ni instalación.|¿Funciona sin conexión?|Abre el mapa con internet y guarda los audios antes de salir. Sin conexión solo se reproducen los audios guardados.|Para mi madre|Hice esta guía para recorrer Melbourne con mi madre, que habla ruso. Ahora tú también puedes recorrerla en tu idioma.|¿Cuánto cuesta?|El tiempo con paradas y la distancia son aproximados.|Es gratis. Las propinas son opcionales.|Parada|Ver mapa
Guide gratuit à pied du centre de Melbourne|16 sites, une carte gratuite, des récits audio et des balades autonomes en 15 langues.|Choisir une balade|Sous les horloges|Ruelles et galeries|Rivière et jardins|Les incontournables|Commencer la balade|Continuer|Terminer|Balade terminée|Enregistrer les audios|Partager|Lien copié|Sans réservation ni application.|Utilisable hors ligne ?|Ouvre la carte en ligne et télécharge les audios avant de partir. Hors ligne, tu peux écouter uniquement les enregistrements téléchargés.|Pour ma mère|J’ai créé ce guide pour me promener à Melbourne avec ma mère russophone. À ton tour de découvrir la ville dans ta langue.|Combien ça coûte ?|La durée avec les arrêts et la distance sont estimées.|Gratuit. Pourboires facultatifs.|Étape|Voir la carte
Kostenloser Spaziergang durch Melbournes Zentrum|16 Sehenswürdigkeiten, kostenlose Karte, Audiogeschichten und eigene Touren in 15 Sprachen.|Rundgang wählen|Unter den Uhren|Gassen & Passagen|Fluss & Gärten|Melbournes Höhepunkte|Rundgang starten|Weiter|Beenden|Rundgang beendet|Audio speichern|Teilen|Link kopiert|Ohne Buchung oder App.|Funktioniert das offline?|Karte online öffnen und Aufnahmen vorab speichern. Offline sind nur gespeicherte Aufnahmen verfügbar.|Für meine Mutter|Ich habe diesen Guide für Spaziergänge mit meiner russischsprachigen Mutter in Melbourne erstellt. Jetzt kannst du die Stadt in deiner Sprache erkunden.|Was kostet es?|Strecke und Zeit inklusive Pausen sind Schätzwerte.|Kostenlos. Trinkgeld ist freiwillig.|Station|Karte ansehen
Guida gratuita a piedi del centro di Melbourne|16 luoghi, mappa gratuita, racconti audio e itinerari autonomi in 15 lingue.|Scegli un percorso|Sotto gli orologi|Vicoli e gallerie|Fiume e giardini|Il meglio di Melbourne|Inizia il percorso|Continua|Concludi|Percorso completato|Salva audio|Condividi|Link copiato|Senza prenotazione né app.|Funziona offline?|Apri la mappa online e salva gli audio prima di partire. Offline puoi ascoltare solo le registrazioni salvate.|Per mia madre|Ho creato questa guida per passeggiare a Melbourne con mia madre che parla russo. Ora puoi esplorarla nella tua lingua.|Quanto costa?|Durata con soste e distanze sono stimate.|Gratis. Le mance sono facoltative.|Tappa|Vedi mappa
מדריך הליכה חינמי במרכז מלבורן|16 אתרים, מפה חינמית, סיפורי שמע ומסלולים עצמאיים ב־15 שפות.|בחירת מסלול|מתחת לשעונים|סמטאות ופסאז׳ים|הנהר והגנים|המיטב של מלבורן|התחלת המסלול|המשך|סיום|המסלול הושלם|שמירת שמע|שיתוף|הקישור הועתק|אין צורך בהזמנה או בהתקנה.|אפשר בלי אינטרנט?|פתחו את המפה עם חיבור ושמרו את ההקלטות מראש. ללא חיבור ניתן להאזין רק להקלטות שנשמרו.|בשביל אמא שלי|בניתי את המדריך כדי לטייל במלבורן עם אמא שלי שדוברת רוסית. עכשיו גם אתם יכולים לטייל בשפה שלכם.|כמה זה עולה?|המרחק והזמן כולל עצירות משוערים.|בחינם. אפשר להשאיר טיפ.|תחנה|למפה
دليل مشي مجاني في وسط ملبورن|16 معلماً وخريطة مجانية وقصص صوتية ومسارات ذاتية بـ15 لغة.|اختر مساراً|تحت الساعات|الأزقة والأروقة|النهر والحدائق|أبرز معالم ملبورن|ابدأ المشي|متابعة|إنهاء الجولة|اكتملت الجولة|حفظ الصوت|مشاركة|نُسخ الرابط|لا حاجة للحجز أو تثبيت تطبيق.|هل يعمل دون إنترنت؟|افتح الخريطة واحفظ التسجيلات قبل الخروج. يعمل دون إنترنت ما حفظته فقط.|من أجل أمي|أعددت الدليل لأتمشى في ملبورن مع أمي الناطقة بالروسية. والآن يمكنك التجول بلغتك.|ما التكلفة؟|الوقت مع التوقف والمسافة تقديريان.|مجاني والإكرامية اختيارية.|محطة|عرض الخريطة`.split('\n')
export const words=l=>rows[languageCodes.indexOf(l)].split('|')
export const title=(r,l)=>words(l)[3+routes.indexOf(r)]
export const routePage=(r,l)=>'/'+l+'/'+r.key+'/'
export function stopCount(n,l){
 const count=new Intl.NumberFormat(l).format(n)
 const suffix={ja:'か所',ko:'곳','zh-hans':'个景点','zh-hant':'個景點'}[l]
 if(suffix)return count+suffix
 const counted={ar:'محطات',de:'Stationen',vi:'điểm dừng',ru:new Intl.PluralRules('ru').select(n)==='few'?'остановки':'остановок'}
 return count+' '+(counted[l]||text('seo.route.stopsTitle',l).toLocaleLowerCase(l))
}
export function heroTitle(l){
 const city='<em>'+text('ui.hero.city',l)+'</em>', lead=text('ui.hero.lead',l)
 const phrase=['ja','ko'].includes(l)?city+lead:l==='hi'?city+' '+lead:lead+(l.startsWith('zh-')?'':' ')+city
 return phrase+'<b>'+text('ui.hero.period',l)+'</b>'
}
export function stats(r,l){
 const fmt=(n,unit)=>new Intl.NumberFormat(l,{style:'unit',unit,unitDisplay:'short'}).format(n)
 return '≈ '+fmt(r.min,'minute')+' · '+fmt(r.km,'kilometer')+' · '+stopCount(r.stops.length,l)
}
export function tip(l,url=readTipJarFromDocument(globalThis.document)) {
 const href=normalizeHttpsUrl(url)
 return href ? renderOutboundLink({href,context:tipJarContext,className:'quiet',label:'☕ '+text('guide.tipTitle',l)}) : ''
}
export function choices(l){
 let w=words(l)
 return `<section class="walks" id="walks"><div class="heading-row"><h2>${w[2]}</h2><a class="jump" href="/?lang=${l}#city">${w[23]}</a></div><div class="tiles">${routes.map(r=>`<a class="tile" href="${routePage(r,l)}"><img alt="" src="/assets/${r.photo}.jpg"><div><strong>${title(r,l)}</strong><span>${stats(r,l)}</span></div></a>`).join('')}</div><p class="estimate">${w[20]}</p></section>`
}
export function story(l,url,standalone=false) {
 const heading=standalone?'h1':'h2'
 const w=words(l)
 return `<section class="story"><img loading="lazy" src="/assets/melbourne-field-guide-social-v3.jpg" alt="${text('seo.landing.imageAlt',l)}"><div><${heading}>${w[17]}</${heading}><p>${w[18]}</p><p>— Benny</p>${tip(l,url)}</div></section>`
}
// Keep the language names readable for visitors searching in English and
// those who recognise only the native script. Link to the indexable guides.
function guideDirectory() {
 const english = new Intl.DisplayNames(['en'], {type:'language'})
 const links = languages.map(({code,htmlLang,nameKey}) => {
  const native = text('ui.'+nameKey,code)
  return `<a href="/${code}/" hreflang="${htmlLang}"><bdi lang="${htmlLang}">${native}</bdi><span>${english.of(htmlLang)} audio guide</span></a>`
 })
 return `<nav class="guide-languages" aria-labelledby="guide-languages-title">
  <h2 id="guide-languages-title">Online Melbourne guides by language</h2>
  <p>Choose a language to read the map and listen to stories at all ${sites.length} stops.</p>
  <div>${links.join('')}</div>
 </nav><p><a href="/multilingual-walking-tour/">Walking with a group? Explore Melbourne together in different languages</a></p>`
}

export function faq(l){
 const w=words(l)
 const shortWalk=routes.find(route=>route.key==='walking-route')
 const questions=[
  [w[19],w[21]+' '+w[14]],
  [text('seo.landing.coversTitle',l),w[1]],
  [text('seo.landing.shortQuestion',l),`${text('seo.landing.shortAnswer',l)} <a href="${routePage(shortWalk,l)}">${title(shortWalk,l)}</a>`],
  [text('seo.landing.audioTitle',l),text('seo.landing.audioBody',l)],
  [w[15],w[16]],
  [text('ui.loop.title',l),text('ui.loop.intro',l)]
 ]
 if(l!=='en'){
  const links=languages.map(({code,htmlLang,nameKey})=>`<a href="/${code}/" lang="${htmlLang}">${text('ui.'+nameKey,code)}</a>`)
  questions.push([text('ui.language.label',l),links.join(' · ')])
 }
 const details=questions.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')
 return `<section class="faq"><h2>${text('guide.faqTitle',l)}</h2>${details}</section>${l==='en'?guideDirectory():''}`
}
