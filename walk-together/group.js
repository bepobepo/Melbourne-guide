import { languages, languageByCode } from '../languages.js'
import { text } from '../guide-copy.js'
import { routes, title, words, stats } from '../walks.js'
import { together } from '../together-copy.js'
import { icon } from '../icons.js'
import { plan, publicUrl } from './plan.js'
import { qr } from './qr.js'

const { lang, route, selected } = plan(location.search)
const [heading, intro, choose, links, copy] = together[lang]
const ui = languageByCode(lang)
const names = new Intl.DisplayNames([ui.locale], { type:'language' })
const native = language => text('ui.' + language.nameKey, language.code)
const w = words(lang)

document.documentElement.lang = ui.htmlLang
document.documentElement.dir = ui.dir || 'ltr'
document.title = heading + ' · Melbourne Field Guide'
const back = document.querySelector('#back')
back.href = '../?lang=' + lang + '#walks'
back.innerHTML = icon('tram',21) + text('ui.credits.back',lang)
const planner = document.querySelector('#planner')
planner.innerHTML = `
  <h1>${heading}</h1>
  <p>${intro}</p>
  <fieldset><legend>${w[2]}</legend>
    <div id="routes">${routes.map(r => `
      <label>
        <input type="radio" name="walk" value="${r.key}" ${r === route ? 'checked' : ''}>
        <img src="../assets/${r.photo}.jpg" alt="">
        <span>${title(r,lang)}<small>${stats(r,lang)}</small></span>
      </label>`).join('')}</div>
  </fieldset>
  <fieldset><legend>${choose}</legend>
    <div id="languages">${languages.map(l => `
      <label>
        <input type="checkbox" name="languages" value="${l.code}" ${selected.has(l.code) ? 'checked' : ''}>
        <span><bdi lang="${l.htmlLang}">${native(l)}</bdi>
        ${l.code === lang ? '' : `<small>${names.of(l.htmlLang)}</small>`}</span>
      </label>`).join('')}</div>
  </fieldset>
  <h2>${links} <span id="count" role="status"></span></h2>
  <div id="cards"></div>`

const cards = document.querySelector('#cards')
function refresh() {
  const walk = routes.find(r => r.key === planner.querySelector('input[name=walk]:checked').value)
  const chosen = [...planner.querySelectorAll('input[type=checkbox]:checked')].map(el => languageByCode(el.value))
  document.querySelector('#count').textContent = chosen.length
  cards.innerHTML = chosen.length ? chosen.map(l => {
    const url = publicUrl(walk,l.code)
    return `<article aria-labelledby="lang-${l.code}">
      <h3 id="lang-${l.code}"><bdi lang="${l.htmlLang}">${native(l)}</bdi></h3>
      <a href="${url}" lang="${l.htmlLang}" dir="auto">${qr(url)}${title(walk,l.code)}</a>
      <div class="actions">
        ${navigator.share ? `<button data-share>${w[12]}</button>` : ''}
        <button data-copy>${copy}</button>
      </div>
      <div role="status"></div>
    </article>`
  }).join('') : `<p>${choose}</p>`
}

planner.addEventListener('change', refresh)
cards.addEventListener('click', async event => {
  const button = event.target.closest('button')
  if (!button) return
  const card = button.closest('article')
  const link = card.querySelector('a')
  const status = card.querySelector('[role=status]')
  status.replaceChildren()
  if (button.hasAttribute('data-share')) {
    try {
      await navigator.share({ title:link.textContent, url:link.href })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  } else {
    try {
      await navigator.clipboard.writeText(link.href)
      status.textContent = w[13]
      return
    } catch { /* Expose a selectable link if clipboard access is denied. */ }
  }
  const field = document.createElement('input')
  field.value = link.href
  field.readOnly = true
  field.dir = 'ltr'
  field.setAttribute('aria-label',copy)
  status.append(field)
  field.focus()
  field.select()
})
refresh()
