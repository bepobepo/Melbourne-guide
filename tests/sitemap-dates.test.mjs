import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, decorate, prepare } from '../scripts/sitemap-dates.mjs';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = 'https://melbourneguide.app/';
const id = home + 'id/';
const first = '2026-12-15', later = '2026-12-16';
const a = 'a'.repeat(64), b = 'b'.repeat(64);
test('unknown dates omitted, changed and new URLs dated, reruns stable, deleted URLs dropped', () => {
  const base = advance(null, {[home]:a}, first);
  assert.deepEqual(base.dates, {});
  const next = advance(base, {[home]:b,[id]:a}, first);
  assert.deepEqual(next.dates,{[home]:first,[id]:first});
  assert.deepEqual(advance(next,next.hashes,later),next);
  assert.deepEqual(advance(next,{[id]:b},later).dates,{[id]:later});
  const xml = '<loc>'+id+'</loc><xhtml:link/>';
  const dated = decorate(xml,next.dates);
  assert.equal(dated, '<loc>'+id+'</loc><lastmod>'+first+'</lastmod><xhtml:link/>');
  assert.equal(decorate(dated,next.dates),dated);
  assert.equal(decorate(xml,{[id]:'2026-02-30'}),xml);
});

test('two jobs reproduce identical XML and save dates only after matching production', async t => {
  const dir = await mkdtemp(join(tmpdir(),'dates-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const xml = '<url><loc>'+home+'</loc></url>';
  const file = join(dir,'sitemap.xml');
  await writeFile(file,xml);
  await writeFile(join(dir,'sitemap-zh.xml'),'<urlset/>');
  await writeFile(join(dir,'index.html'),'<link rel="canonical" href="'+home+'"><title>A</title><meta name="description" content="B"><main>New story</main>');
  let saved;
  const client={accountId:'a'.repeat(32),apiToken:'test',bucket:'test',fetch:async (url,init)=>{
    if(url.endsWith('indexnow-v1.json')) return Response.json({[home]:a});
    if(init.method==='PUT') saved=init.body;
    return saved ? new Response(saved) : new Response(null,{status:404});
  }};
  await prepare(dir,first,client);
  const live=await readFile(file,'utf8');
  assert.ok(live.includes('<lastmod>'+first+'</lastmod>'));
  await writeFile(file,xml);
  await assert.rejects(prepare(dir,first,client,true,async()=>new Response(xml)),/does not match/);
  assert.equal(saved,undefined);
  await prepare(dir,first,client,true,async()=>new Response(live));
  assert.equal(JSON.parse(saved).dates[home],first);
  await prepare(dir,later,client);
  assert.equal(await readFile(file,'utf8'),live);
});
