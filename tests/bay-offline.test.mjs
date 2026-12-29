import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {versioned} from '../server/offline.mjs';

test('only generated outputs with hashes use immutable browser caching',()=>{
  for(const name of ['assets/main-aQc31_-c.js','assets/latin-weight-C_977k12.woff2','assets/main-bCA92F81.css'])assert.equal(versioned(name),true);
  for(const name of ['index.html','bay-worker.js','bay-mark.svg','assets/models/gun.js','assets/data.json','assets/main.js','assets/main-12345678.glb'])assert.equal(versioned(name),false);
});

const source=await readFile(new URL('../src/bay/cache-worker.js',import.meta.url),'utf8');
async function stage(fail=false){
  const base='https://example.org/Last-Vacancy/';
  const old='bay-cache//Last-Vacancy//shell-old',now='bay-cache//Last-Vacancy//shell-new';
  const core=['index.html','assets/stay-12345678.js','assets/change-22222222.css','bay-mark.svg'];
  const saved=new Map(),requests=[],handlers={},prev=new Map(core.filter(v=>!v.includes('change-')).map(v=>[base+v,new Response('previous '+v)]));
  const env={EDITION:'new',FILES:core.map(v=>[v,5,'id',true,versioned(v)]),URL,location:new URL(base),
    self:{registration:{scope:base},addEventListener(name,fn){handlers[name]=fn;}},
    caches:{
      async open(k){assert.equal(k,now);return {put:(name,res)=>saved.set(name,res)};},
      async keys(){return ['unrelated-cache',old,now];},
      async match(url,{cacheName}){assert.equal(cacheName,old);return prev.get(url);}
    },
    async fetch(url,o){
      requests.push([url.slice(base.length),o.cache]);
      return new Response('new '+url,{status:fail&&url.endsWith('.css')?503:200});
    }
  };
  vm.runInNewContext(source,env);
  let pending;
  handlers.install({waitUntil(v){pending=v;}});
  if(fail)await assert.rejects(pending,/Missing resource/);else await pending;
  assert.equal(prev.size,3);
  return {requests,saved,base};
}
test('a new shell reuses unchanged hashed modules but refreshes the icons and entry document',async()=>{
  const {requests,saved,base}=await stage();
  assert.deepEqual(requests.sort(),[['assets/change-22222222.css','force-cache'],['bay-mark.svg','no-cache'],['index.html','no-cache']]);
  assert.equal(saved.size,4);
  assert.match(await saved.get(base+'assets/stay-12345678.js').text(),/^previous/);
  assert.match(await saved.get(base+'index.html').text(),/^new/);
});
test('an incomplete update rejects installation and leaves the previous offline edition intact',async()=>{
  const {saved,base}=await stage(true);
  assert.equal(saved.has(base+'assets/change-22222222.css'),false);
});
