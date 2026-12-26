import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { languageCodes } from '../languages.js'
import { assetPath, getTrack } from '../voice-tracks.js'
import { routes } from '../walks.js'
import { together } from '../together-copy.js'
import { plan, publicUrl } from '../walk-together/plan.js'
import { matrix } from '../walk-together/qr.js'

test('group links default to the current language and English, and only accept known codes', () => {
  assert.deepEqual(plan('').selected,new Set(['en']))
  assert.deepEqual(plan('?lang=id').selected,new Set(['en','id']))
  const group = plan('?lang=he&languages=ru,he,ru,invalid&walk=river-and-gardens')
  assert.equal(group.lang,'he')
  assert.equal(group.route.key,'river-and-gardens')
  assert.deepEqual(group.selected,new Set(['he','ru']))
  const fallback = plan('?lang=unknown&walk=../unrelated&languages=unknown')
  assert.equal(fallback.route,routes[0])
  assert.deepEqual(fallback.selected,new Set(['en']))
})

test('all group QR codes match independently decoded route fixtures and published pages', async () => {
  const digest = createHash('sha256')
  for (const lang of languageCodes) {
    assert.equal(together[lang].length,5)
    for (const route of routes) {
      const url = publicUrl(route,lang)
      assert.equal(url,`https://melbourneguide.app/${lang}/${route.key}/`)
      const html = await readFile(new URL(`../${lang}/${route.key}/index.html`,import.meta.url),'utf8')
      assert.ok(html.includes(`?lang=${lang}&amp;stop=${route.stops[0]}&amp;walk=${route.key}`))
      digest.update(JSON.stringify(matrix(url)))
    }
  }
  // All 60 matrices were decoded with ZBar. Recheck scans if the set changes.
  assert.equal(digest.digest('hex'),'f4f779979e1613a6197e033ac330d11b1258c25a6ac495ef24dd9382998b161a')
  assert.throws(() => matrix('x'.repeat(63)), RangeError)
})

test('the published guide includes the planner and its offline dependencies', async t => {
  const { mkdtemp, rm, stat, writeFile } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { execFileSync } = await import('node:child_process')
  const dir = await mkdtemp(join(tmpdir(), 'together-'))
  t.after(() => rm(dir,{recursive:true,force:true}))
  const recordings = await mkdtemp(join(tmpdir(), 'group-audio-'))
  t.after(() => rm(recordings,{recursive:true,force:true}))
  const track = getTrack('site/hosier','he')
  const path = assetPath(track)
  const frame = Buffer.alloc(417)
  frame.set([255, 251, 144, 100])
  const mp3 = Buffer.concat(Array(115).fill(frame))
  await writeFile(join(recordings, path.split('/').at(-1)), mp3)
  execFileSync(process.execPath,['scripts/build-voice-pages.mjs',dir,recordings],{
    cwd:new URL('../',import.meta.url),
    env:{...process.env,VOICE_WORKER_URL:'https://voice.example.com/audio'},
  })
  const inventory = await readFile(join(dir,'precache.js'),'utf8')
  const planner = await readFile(join(dir,'walk-together/index.html'),'utf8')
  assert.match(planner, /noindex/)
  assert.doesNotMatch(await readFile(join(dir,'sitemap.xml'),'utf8'), /walk-together/)
  const ready = await readFile(join(dir,'audio-ready.js'),'utf8')
  assert.ok(ready.includes('"site/hosier/he":3'))
  assert.deepEqual(await readFile(join(dir,path)),mp3)
  assert.ok(!inventory.includes('.mp3'))
  for (const lang of languageCodes) {
    const home = await readFile(join(dir,lang,'index.html'),'utf8')
    assert.equal(home.match(/data-preview="flinders"/g)?.length,1,lang)
    assert.equal(home.match(/class="group-walk"/g)?.length,1,lang)
    assert.ok(home.includes(`href="../walk-together/?lang=${lang}&amp;walk=walking-route"`),lang)
    for (const route of routes) {
      const target = new URL(publicUrl(route,lang)).pathname
      const html = await readFile(join(dir,target,'index.html'),'utf8')
      assert.ok(html.includes(`data-preview="${route.stops[0]}"`),target)
      assert.equal(html.match(/id="listen"/g)?.length,1,target)
      assert.ok(html.includes('id="download"'),target)
    }
  }
  assert.ok(inventory.includes('"./walk-together/"'))
  for (const file of ['together-copy.js','walk-together/group.css','walk-together/group.js','walk-together/plan.js','walk-together/qr.js']) {
    assert.ok((await stat(join(dir,file))).isFile())
    assert.ok(inventory.includes('"./'+file+'"'))
  }
})
