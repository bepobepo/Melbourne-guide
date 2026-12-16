import { languages } from '../languages.js';
import { text } from '../guide-copy.js';
import { page, places, routes, routePage, title } from '../walks.js';
import { icon } from '../icons.js';
import { applyPosthogToHtml } from './posthog-config.mjs';

const loop = routes.find(route => route.key === 'walking-route');
const groupCopy = {
  en: ['One walk, different languages', 'Choose the same route on each phone. One person can listen in English and another in Indonesian, Russian or any other available language. Wait for each other at every stop.', 'Share a walk'],
  ru: ['Одна прогулка на разных языках', 'Откройте один и тот же маршрут на каждом телефоне. Слушайте рассказы на русском, английском или другом языке. На каждой остановке дождитесь друг друга.', 'Поделиться маршрутом'],
  'zh-hans': ['同一条路线，各自选择语言', '每个人都用自己的手机打开同一条路线，选择中文、英文或其他语言收听讲解。每到一站，等大家听完再一起出发。', '分享路线'],
  'zh-hant': ['同一條路線，各自選擇語言', '每個人都用自己的手機開啟同一條路線，選擇中文、英文或其他語言聆聽導覽。每到一站，等大家聽完再一起出發。', '分享路線'],
  ja: ['同じコースをそれぞれの言語で', 'それぞれのスマートフォンで同じコースを開き、日本語や英語など、お好きな言語で解説を聞けます。全員が聞き終わったら、一緒に次の場所へ進みましょう。', 'コースを共有'],
  ko: ['같은 길을 각자의 언어로', '각자 휴대폰에서 같은 코스를 열고 한국어, 영어 등 원하는 언어로 해설을 들어 보세요. 모두 다 들으면 함께 다음 장소로 이동하세요.', '코스 공유하기'],
  vi: ['Cùng một hành trình, mỗi người một ngôn ngữ', 'Mỗi người mở cùng một lộ trình trên điện thoại của mình và nghe thuyết minh bằng tiếng Việt, tiếng Anh hoặc ngôn ngữ khác. Hãy đợi nhau ở mỗi điểm dừng.', 'Chia sẻ lộ trình'],
  id: ['Satu rute, bahasa berbeda', 'Buka rute yang sama di ponsel masing-masing. Anda bisa mendengarkan cerita dalam bahasa Indonesia, sementara teman Anda mendengarkannya dalam bahasa Inggris atau bahasa lain. Tunggu sampai semua selesai sebelum melanjutkan perjalanan.', 'Bagikan rute'],
  hi: ['एक ही रास्ता, अपनी-अपनी भाषा', 'सभी अपने फ़ोन पर एक ही मार्ग खोलें। हर कोई हिंदी, अंग्रेज़ी या अपनी पसंद की किसी और भाषा में कहानियाँ सुन सकता है। हर पड़ाव पर एक-दूसरे का इंतज़ार करें।', 'मार्ग साझा करें'],
  es: ['Un mismo paseo en varios idiomas', 'Abrid la misma ruta en cada móvil. Cada persona puede escuchar las historias en español, inglés u otro idioma. Esperad a que todos terminen antes de seguir.', 'Compartir la ruta'],
  fr: ['Une même balade en plusieurs langues', 'Ouvrez le même parcours sur chaque téléphone. Chacun peut écouter les récits en français, en anglais ou dans une autre langue. Attendez-vous à chaque étape.', 'Partager le parcours'],
  de: ['Ein Spaziergang in mehreren Sprachen', 'Öffnet auf jedem Handy dieselbe Route. Alle können die Geschichten auf Deutsch, Englisch oder in einer anderen Sprache hören. Wartet an jeder Station aufeinander.', 'Route teilen'],
  it: ['Una passeggiata in più lingue', 'Aprite lo stesso percorso su ciascun telefono. Ognuno può ascoltare le storie in italiano, in inglese o in un’altra lingua. Aspettatevi a ogni tappa.', 'Condividi il percorso'],
  he: ['אותו מסלול, כל אחד בשפה שלו', 'פתחו את אותו מסלול בטלפונים שלכם. כל אחד יכול להאזין לסיפורים בעברית, באנגלית או בשפה אחרת. חכו לכולם בכל תחנה לפני שממשיכים.', 'שיתוף המסלול'],
  ar: ['مسار واحد بلغات مختلفة', 'افتحوا المسار نفسه على هاتف كلّ منكم. يمكن لكل شخص الاستماع إلى القصص بالعربية أو الإنجليزية أو بلغة أخرى. انتظروا حتى ينتهي الجميع من الاستماع في كل محطة قبل المتابعة.', 'مشاركة المسار'],
};

export function groupSection(code) {
  const [heading, body, share] = groupCopy[code];
  return `<section class="group-walk"><h2>${heading}</h2><p>${body}</p>
    <div class="tools"><a class="quiet" href="/walk-together/?lang=${code}&amp;walk=${loop.key}">${share}</a>
    <a href="/multilingual-walking-tour/" lang="en" hreflang="en" dir="ltr">Multilingual Melbourne walking tour</a></div></section>`;
}

export const groupPath = '/multilingual-walking-tour/';

export function groupPage({ meta, posthog, list, esc }) {
  const name = 'Multilingual Melbourne walking tour | Free audio in 15 languages';
  const summary = 'Walk the same Melbourne CBD route with family or friends. Each person can listen on their own phone in one of 15 languages, with a free map and no booking.';
  const en = new Intl.DisplayNames(['en'], {type:'language'});
  const links = languages.map(({code, htmlLang, nameKey}) =>
    `<a href="..${routePage(loop, code)}" hreflang="${htmlLang}"><bdi lang="${htmlLang}">${esc(text('ui.' + nameKey, code))}</bdi><span>${esc(en.of(htmlLang))}</span></a>`
  );
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#203f34">
${meta(groupPath, name, summary, '/assets/flinders.jpg', list(loop.stops, 'en'))}
<link rel="stylesheet" href="../style.css"><link rel="stylesheet" href="../walks.css">
<link rel="icon" href="../icons/apple-touch-icon.png"></head>
<body><div class="article">
<header class="top"><a class="brand" href="../"><span class="brand-mark">${icon('tram',27)}</span><span class="wordmark">Melbourne<small>Field Guide</small></span></a></header>
<main>
<section class="intro"><div><span class="eyebrow">MELBOURNE CBD · FREE AUDIO WALK</span>
<h1>One walk, ${languages.length} languages</h1>
<p class="description">Showing your parents around Melbourne? Walk together and let everyone hear the stories in their own language. You can put the translation duties on hold.</p>
<div class="tools"><a class="primary" href="../walk-together/">Choose your languages</a><a href="#loop">Try the short walk</a></div></div>
<img class="cover" src="../assets/flinders.jpg" alt="Flinders Street Station in Melbourne"></section>
<section><h2>How to walk together</h2>
<p><strong>1. Pick one route.</strong> Choose the languages your group needs. Share each link in the group chat, or let everyone scan their own QR code before you leave.</p>
<p><strong>2. Meet at the first stop.</strong> Check that everyone sees the same landmark. On each phone, open the stop and press play or read the story.</p>
<p><strong>3. Leave together.</strong> Playback is independent and the stories can differ in length. Wait for everyone to finish before moving on. If you lose your place, compare stop numbers.</p>
</section>
<section id="loop"><h2>${esc(title(loop,'en'))} · ${loop.min} minutes · ${loop.km} km</h2>
<p>Meet under the clocks at Flinders Street Station. Follow the loop in this order, then return to the clocks. Allow extra time if your group wants to linger.</p>
<div class="tools">${loop.stops.map((id, i) => `<a href="..${page('en',id)}">${i+1}. ${esc(places[id].name.en)}</a>`).join('')}</div>
<h2>A Melbourne guide in Indonesian and English</h2>
<p>Send <a href="../id/walking-route/" hreflang="id" lang="id">${esc(title(loop,'id'))}</a> to the Indonesian speakers in your family and open <a href="../en/walking-route/">${esc(title(loop,'en'))}</a> in English. Both walks visit the same four stops. At Hosier Lane, each pick one detail in the street art to show the other person.</p>
</section>
<nav class="guide-languages" aria-labelledby="language-heading"><h2 id="language-heading">Open this walk in your language</h2>
<p>Mix any languages below. Everyone follows the same route, even if nobody uses English.</p><div>${links.join('')}</div></nav>
</main><footer><a href="../">All Melbourne walks</a><a href="../walk-together/">Share a walk</a></footer>
</div></body></html>`;
  return applyPosthogToHtml(html, posthog, {scriptSrc:'../landing-analytics.js'});
}
