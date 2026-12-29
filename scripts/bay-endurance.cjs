// Loopback-only stress test. This deliberately stages doors, unlocks and travel
// on a disposable profile. Timing samples are desktop browser measurements.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {writeFileSync}=require('node:fs');
const venues=['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'];
const url=new URL(process.env.BAY_URL||'http://127.0.0.1:4188/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname));
url.searchParams.set('lab','endurance');
const passes=Number(process.env.BAY_LOOPS||3);
const power=process.env.BAY_NORMAL!=='1';
const soak=Number(process.env.BAY_SOAK||0);
const file=process.env.BAY_RESULTS;
const entries=[],issues=[];
const mb=n=>Math.round(n/10485.76)/100;
const capture=()=>{if(file)writeFileSync(file,JSON.stringify({url:url.origin,passes,power,entries,issues},null,2))};

(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.BAY_CHROME||'chrome',
   args:['--mute-audio','--enable-precise-memory-info','--disable-renderer-backgrounding','--disable-background-timer-throttling',
     ...(process.env.BAY_SOFT?['--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']:[])]});
 const context=await browser.newContext({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const page=await context.newPage(),cdp=await context.newCDPSession(page);
 const wait=(fn,arg,timeout=30000)=>page.waitForFunction(fn,arg,{timeout});
 const step=async n=>{const end=await page.evaluate(n=>bay.frame+n,n);await wait(end=>bay.frame>=end,end);};
 page.on('pageerror',e=>{issues.push(e.message);console.error('page error',e);});
 page.on('crash',()=>issues.push('renderer crash'));
 const start=Date.now();
 const snapshot=async(label,collect=false)=>{
   if(collect)await cdp.send('HeapProfiler.collectGarbage');
   const metrics=await cdp.send('Runtime.getHeapUsage');
   const {nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters');
   const info=await page.evaluate(()=>{
     const g=bay,r=g.renderer.info,w=g.world;
     return {world:w.id,spaces:[...g.travel.spaces.keys()],targets:g.travel.targets.size,geos:r.memory.geometries,
       textures:r.memory.textures,programs:r.programs.length,voices:g.sound.continuous.size,frames:g.frame,
       fps:g.stats.fps,calls:g.stats.calls,tris:g.stats.triangles,saves:g.store.issue||null,lost:g.renderer.getContext().isContextLost(),
       battles:g.bell.zones.size,routeCache:Object.keys(g.bell.views).length,renderer:[g.renderer.domElement.width,g.renderer.domElement.height]};
   });
   const entry={s:Math.round((Date.now()-start)/100)/10,label,gc:collect,mb:mb(metrics.usedSize),buffers:mb(metrics.backingStorageSize||0),
     native:mb(metrics.embedderHeapUsedSize||0),nodes,jsEventListeners,...info};
   entries.push(entry);capture();
   console.log(entry.s,label,info.world,entry.mb,entry.buffers,info.geos,info.textures,info.programs,info.voices,info.fps);
   assert.ok(!info.lost&&!info.saves);assert.deepEqual(issues,[]);
   return entry;
 };
 const change=async (id,pos={})=>{
   await page.evaluate(async({id,pos})=>{bay.close();await bay.go(id,pos);},{id,pos});
   await wait(id=>bay.world.id===id,id);await step(9);
 };
 const dungeon=async i=>{
   const key=['quay','ward','spire'][i%3],s=key==='quay'?-1:key==='ward'?1:0;
   await change('bell',{x:s*49.471,z:s?0:-8.596,yaw:s*Math.PI/2,pitch:-.24});
   await wait(()=>bay.bell.me()?.safe);
   await page.evaluate(key=>bay.bell.startRoute(key),key);
   await wait(key=>bay.world.id==='route:'+key,key,9000);
   await step(14);await snapshot('inside-'+key);
   await change('bell');
 };
 try{
   await page.goto(url.href,{waitUntil:'domcontentloaded'});await wait(()=>window.bay?.frame>3);
   await page.evaluate(({venues,power})=>{
     bay.opt.power=power;bay.resize();
     const c=bay.s.bell;
     c.watch=c.cityCleared.watch=c.cityCleared['quay-captain']=c.cityCleared['ward-captain']=true;
     c.districts={quay:{captain:true,done:true},ward:{captain:true,done:true}};
     for(const v of venues)bay.s.lv.best[v]=12;
   },{venues,power});
   await step(35);await snapshot('fresh',true);
   for(let i=0;i<passes*venues.length;i++){
     const index=i%venues.length,venue=venues[index];
     await change('foyer',{z:1.3});
     await dungeon(i);
     await change('foyer',{z:-.83});
     const load=Date.now();
     const seed=String(6789123+Math.floor(i/venues.length)*4187);
     await page.evaluate(({venue,seed,index})=>{
       bay.motel.configure({venue,seed,size:1,chaos:false,worldVersion:index===6?5:4});
     },{venue,seed,index});
     await change('motel');
     await wait(()=>bay.motel.ready||bay.motel.error);
     const status=await page.evaluate(()=>({error:bay.motel.error,name:bay.motel.plan.venue}));
     assert.equal(status.name,venue);assert.ok(!status.error,status.error);
     const loadMs=Date.now()-load;
     await change('survival');
     // The threshold is a reversible preview. Stage the player just beyond
     // it, then require a live enemy and an actual trip before collecting.
     await page.evaluate(()=>{
       const w=bay.world,p=w.spawn;
       const safe=[0,.7,-.7,1.4,-1.4,2,-2,3].map(a=>({x:p.x+1.6*Math.sin(p.yaw+a),y:p.y,z:p.z-1.6*Math.cos(p.yaw+a)})).find(q=>w.safe(q));
       if(!safe)throw Error('No valid point clear of the threshold');
       bay.activity.land(safe);
     });
     await wait(()=>bay.activity?.started&&bay.activity?.director?.enemies.some(e=>e.alive),null,14000);
     if(soak)await page.waitForTimeout(soak);
     const play=await snapshot('wave-'+venue);play.loadMs=loadMs;
     assert.equal(play.spaces.filter(id=>id==='survival').length,1);
     await page.evaluate(()=>bay.activity.returnAll('Testing'));
     await wait(()=>bay.world.id==='town'&&!bay.motel.returning);
     await page.evaluate(()=>bay.close());await step(24);
     const home=await snapshot('home-'+venue,true);
     assert.ok(!home.spaces.some(id=>id==='survival'||id.startsWith('route:')));
     assert.equal(home.battles,0);
   }
   await step(61);await snapshot('rest',true);
   assert.deepEqual(issues,[]);console.log('Endurance finished',passes,venues.length);
 }catch(e){
   console.error(e);
   if(!page.isClosed())console.log(await page.evaluate(()=>({id:window.bay?.world?.id,text:document.body.innerText.slice(0,289)})).catch(()=>null));
   issues.push(e.message);process.exitCode=1;
 }finally{capture();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
