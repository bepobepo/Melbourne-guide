import { languages, resolveLanguage } from '../languages.js'
import { routes, routePage } from '../walks.js'

export function plan(query) {
  const params = new URLSearchParams(query)
  const lang = resolveLanguage(params.get('lang'))
  const route = routes.find(r => r.key === params.get('walk')) || routes[0]
  const requested = (params.get('languages') || '').split(',')
  const chosen = languages.filter(l => requested.includes(l.code)).map(l => l.code)
  return { lang, route, selected: new Set(chosen.length ? chosen : [lang,'en']) }
}

// QR codes should keep working outside preview builds and never include
// attribution parameters or the preferences of the other walkers.
export function publicUrl(route, code) {
  return 'https://melbourneguide.app' + routePage(route, code)
}
