/* global EDITION, FILES */
/* EDITION and FILES are written by the Vite build. */
const scope=self.registration.scope;
const ROOT='bay-cache/'+new URL(scope).pathname+'/';
const SHELL=ROOT+'shell-'+EDITION;
const DATA=ROOT+'media-v1';
const base=new URL('index.html',scope).href;
const records=FILES.map(([path,bytes,rev,shell,versioned])=>{
  const url=new URL(path,scope).href;
  return {url,bytes,rev,shell,versioned,key:shell?url:url+'?bay-rev='+rev};
});
const byPath=new Map(records.map(a=>[new URL(a.url).pathname,a]));
const media=records.filter(a=>!a.shell);
const total=media.reduce((v,r)=>v+r.bytes,0);
let download=null,cancel=false;
async function fetchOne(r,cache){
  const res=await fetch(r.url,{cache:r.versioned?'force-cache':'no-cache',credentials:'same-origin'});
  if(!res.ok||res.type==='opaque')throw Error('Missing resource');
  await cache.put(r.key,res.clone());
  return res;
}
async function stage(){
  const shell=await caches.open(SHELL);
  const previous=(await caches.keys()).filter(k=>k.startsWith(ROOT+'shell-')&&k!==SHELL);
  // Only Vite outputs with a content hash can move between editions. A
  // Home Screen update must fetch the current HTML, icons and manifest.
  async function keep(r){
    if(r.versioned)for(const cacheName of previous){
      const old=await caches.match(r.url,{cacheName});
      if(old?.ok&&old.status===200)return shell.put(r.key,old);
    }
    await fetchOne(r,shell);
  }
  let index=0;
  const core=records.filter(a=>a.shell);
  await Promise.all(Array.from({length:4},async()=>{
    while(index<core.length)await keep(core[index++]);
  }));
}
self.addEventListener('install',e=>e.waitUntil(stage()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith(ROOT+'shell-')&&k!==SHELL)await caches.delete(k);
  const store=await caches.open(DATA),keys=new Set(media.map(a=>a.key));
  for(const req of await store.keys())if(!keys.has(req.url))await store.delete(req);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin||!url.href.startsWith(scope))return;
  const r=byPath.get(url.pathname);
  if(req.mode==='navigate'&&(url.pathname===new URL(scope).pathname||url.pathname===new URL(base).pathname)){
    e.respondWith(caches.open(SHELL).then(cache=>cache.match(base)).then(r=>r||fetch(req)));return;
  }
  if(!r)return;
  const op=(async()=>{
    const cache=await caches.open(r.shell?SHELL:DATA);
    const hit=await cache.match(r.key);
    const range=req.headers.get('range');
    if(hit&&range){
      const m=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(m){
        const file=await hit.blob(),n=file.size;
        const start=m[1]?+m[1]:Math.max(0,n-Number(m[2])),end=m[1]&&m[2]?Math.min(n-1,+m[2]):n-1;
        if(start>end||!n)return {res:new Response('',{status:416,headers:{'Content-Range':'bytes */'+n}})};
        const headers=new Headers({'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+n,
          'Content-Type':file.type||'application/octet-stream','Content-Length':end-start+1});
        return {res:new Response(file.slice(start,end+1),{status:206,headers})};
      }
    }
    if(hit)return {res:hit};
    const res=await fetch(req);
    const saving=res.ok&&res.status===200?cache.put(r.key,res.clone()).catch(()=>{}):null;
    return {res,saving};
  })();
  e.respondWith(op.then(q=>q.res));e.waitUntil(op.then(q=>q.saving).catch(()=>{}));
});
async function tell(state){
  for(const client of await self.clients.matchAll({includeUncontrolled:true,type:'window'}))client.postMessage({type:'bayStorage',edition:EDITION,total,...state});
}
async function count(store){
  const saved=new Set((await store.keys()).map(k=>k.url));
  const todo=media.filter(r=>!saved.has(r.key)),bytes=total-todo.reduce((v,r)=>v+r.bytes,0);
  return {todo,bytes};
}
async function fill(){
  const store=await caches.open(DATA),status=await count(store);
  let index=0,bytes=status.bytes;cancel=false;
  try{
    await Promise.all(Array.from({length:3},async()=>{
      while(!cancel&&index<status.todo.length){
        const r=status.todo[index++];
        await fetchOne(r,store);bytes+=r.bytes;
        if(index%5===0)await tell({busy:true,bytes});
      }
    }));
    const result=await count(store);
    await tell({busy:false,bytes:result.bytes,ready:!result.todo.length});
  }catch{cancel=true;await tell({busy:false,bytes,error:'Some files could not be saved. Check space or connection and try again.'});}
}
self.addEventListener('message',e=>{
  const kind=e.data?.kind;
  if(kind==='download'){
    download??=fill().finally(()=>{download=null;});
    e.waitUntil(download);
  }else if(kind==='pause')cancel=true;
  else if(kind==='status')e.waitUntil((async()=>{
    const status=await count(await caches.open(DATA));await tell({busy:!!download,bytes:status.bytes,ready:!status.todo.length});
  })());
});
