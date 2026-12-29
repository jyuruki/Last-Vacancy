// A single clean household, both back doors and the walk home. See bay-touch.cjs.
// BAY_BEACON=1 also opens two salvage cases, crafts a lamp and installs it.
// BAY_DOSE=1 earns two samples, tries all powers and returns with free fire.
// BAY_ARCADE=1 earns two waves of scrap, restores a cabinet and plays it at home.
// BAY_BLUE_ONLY=1 returns home after Bellgrave. BAY_RED_ONLY=1 skips the watch.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
(async()=>{
 const phone=await touchPhone('world-walk');
 const {browser,page,errors,wait,delay,read,shot,tap,use,walk,look,face,boot,down,drag,up}=phone;
 const {width:w,height:h}=page.viewportSize();
 const dose=!!process.env.BAY_DOSE;
 const mains=!!process.env.BAY_MAINS;
 const redOnly=mains||dose||!!process.env.BAY_RED_ONLY,beacon=!!process.env.BAY_BEACON||dose;
 const arcade=!!process.env.BAY_ARCADE,rounds=arcade?2:1;
 const seed=beacon?'283376158':process.env.BAY_SEED||'283376046';
 const summary=()=>page.evaluate(()=>({
   world:bay.world.id,watch:bay.s.bell.watch,gear:bay.s.bell.items.length,xp:bay.s.bell.xp,
   chapter:bay.s.bell.watch?{skills:bay.s.bell.skills,claims:bay.s.bell.market,equipped:bay.s.bell.equipped,lights:bay.s.bell.lights,
     routes:Object.values(bay.s.bell.routes).map(r=>[r.id,r.checkpoint,r.cleared,r.seed,r.chests,r.claimed])}:null,
   money:bay.s.cash,kills:bay.s.lv.pending?.kills,wave:bay.s.lv.pending?.cleared,
   best:bay.s.lv.best?.Motel,parts:bay.s.parts,storage:bay.s.home.storage.map(a=>a.id)
 }));
 const cross=async(id,dest,yaw)=>{
   const state=await page.evaluate(id=>{const d=bay.world.doors.find(o=>o.id===id);return [d.open,d.t];},id);
   await look(yaw,-.064);
   if(!state[0])await use(id);
   await wait(id=>{const d=bay.world.doors.find(o=>o.id===id);return d.t===1&&d.ready;},id,26000);
   await delay(212);await shot('walk-door-'+id);
   const u=w*.132,v=h*.714;
   await down(u,v);
   try{await drag(u,v-Math.min(52,h*.13));await wait(id=>bay.world.id===id,dest,11300);}
   finally{await up();}
   await delay(319);await shot('walk-enter-'+dest);
   console.log('Through',id,await read());
 };
 const hold=async(key,run)=>{
   const r=await page.locator('[data-action="'+key+'"]').boundingBox({timeout:2000});assert.ok(r);
   await down(r.x+r.width/2,r.y+r.height/2);
   try{await run();}finally{await up();}
 };
 const fromBed=async()=>{
   await look(Math.PI/2);await walk(.03,-1.62);await look(0);await walk(0,-3.723);
   await cross('impossible','foyer',0);
 };
 const watch=async()=>{
   await walk(0,1.17);await shot('walk-foyer');await walk(3.04,1.14);await walk(3.04,-1.632);
   await cross('blue','bell',0);await wait(()=>bay.bell.me());
   await walk(-1.63,6.486,.239);
   await tap('lock');
   await wait(()=>{const a=bay.bell.live().foes[0]?.attack;return a&&a.t>=a.wind-.216&&a.t<a.wind-.096;});
   await hold('second',async()=>{await wait(()=>bay.bell.me().opportunity==='riposte',null,1610);await shot('walk-riposte');});
   await tap('main');await wait(()=>!bay.bell.live().foes.find(e=>e.kind==='warden'&&e.hp>0));
   await wait(()=>!bay.bell.me().action);
   await tap('alt');await tap('slot2');await tap('lock');
   await hold('second',async()=>{
     await wait(()=>bay.bell.me().panes>0,null,8610);await shot('walk-catch');
   });
   await tap('main');await wait(()=>bay.s.bell.watch,null,2678);await wait(()=>bay.bell.me().safe);
   await shot('walk-safe');const safe=await summary();console.log('Watch',safe);
   assert.ok(safe.watch);assert.equal(safe.xp,73);assert.equal(safe.gear,9);
   if(process.env.BAY_CHAPTER)return require('./bay-chapter.cjs').chapter(phone,{hold,button});
   await look(Math.PI,-.079);await walk(0,8.147,.187);
   await cross('toFoyer','foyer',Math.PI);
 };
 const button=async name=>{await page.getByRole('button',{name}).first().tap({timeout:3450});await delay(194);};
 const lodge=async()=>{
   if(!redOnly)await walk(3.04,.58);else await walk(0,.58);await look(-Math.PI/2);await walk(-3.04,.58);
   await look(0);await walk(-3.04,-1.66);await cross('red','motel',0);
   await walk(-.01,-1.053);await walk(-2.984,-1.12);await face(-3,-3.19,1.648);await use('planning');
   await button(/^Seed book/);const input=page.getByPlaceholder('Enter a seed');
   await input.tap();await input.fill(seed);await button(/^Replay/);await wait(seed=>bay.motel.plan.seed===seed,seed);
   await button(/^Done/);await walk(0,-1.12);await look(0);await walk(0,-5.091);
   await wait(()=>bay.motel.ready,null,30000);await cross('departure','survival',0);
   if((await read()).activity==='entry'){
     const x=w*.132,y=h*.714;await down(x,y);
     try{await drag(x,y-h*.113);await wait(()=>bay.activity?.id!=='entry',null,12400);}
     finally{await up();}
   }
   await wait(()=>bay.activity.started&&bay.activity.wave===1,null,11500);
   console.log('At lodge',await summary());
 };
 const salvage=async part=>{
   const useThing=async(key,title)=>{
     await wait(key=>bay.activity?.site?.facing?.id===key,key,2386);await delay(121);
     if(title)await shot(title);await tap('use');await delay(114);
   };
   if(part==='quartz'){
     console.log('Looking west',await read());
     await walk(66.418,-43.52,.24);await face(64.798,-43.51,1.186);
     await useThing('Door22','walk-fountain');
     await walk(60.787,-43.727,.23);await face(59.34,-43.92,.52);
     await useThing('cache/9','walk-quartz');
     await look(Math.PI/2,-.093);
     await walk(66.517,-43.52,.28);
   }else{
     await walk(66.517,-43.52,.31);
     await look(.85,-.117);
     await walk(72.5,-49.14,.28);
     await walk(74.735,-52.19,.25);
     await walk(80.171,-53.166,.23);await face(80.18,-54.886,1.187);
     await useThing('Door23','walk-caravan');
     await walk(80.171,-56.81,.271);await walk(77.487,-58.15,.241);
     await face(76.4,-59.1,.529);await useThing('cache/3','walk-copper');
   }
   const parts=await page.evaluate(()=>bay.activity.mine.parts);
   console.log('Salvage',part,parts);assert.ok(parts[part]>=2);
 };
 const waves=async()=>{
   if(beacon)await salvage('quartz');
   const aim=()=>page.evaluate(rounds=>{
     const r=bay.activity;
     if(!r?.director||r.cleared>=rounds)return 'end';
     const gun=r.mine.guns[0],reserve=gun.free+gun.paid-gun.mag;
     if(rounds>1&&r.cleared===1&&r.wave===1&&gun.mag<10&&reserve>0)return 'top up';
     const me=r.local,origin=me.position,eye=origin.clone();eye.y+=1.54;
     const picks=r.director.alive.filter(e=>e.wakeUntil<=r.time&&e.health>0).map(e=>{
       const p=e.position,dx=p.x-origin.x,dz=p.z-origin.z,dy=p.y-origin.y-.034;
       const distance=Math.hypot(dx,dz),yaw=Math.atan2(dx,-dz);
       const dir=eye.clone().set(dx,dy,dz),len=dir.length();
       if(r.world.raycastDistance(eye,dir.normalize(),len)<len-.23)return null;
       return {distance,yaw,pitch:Math.atan2(dy,distance),reserve,mag:gun.mag,hp:me.health,kills:r.mine.kills,
         resting:r.mine.reloadUntil>r.time,busy:r.mine.swing>r.time};
     }).filter(Boolean).sort((a,b)=>a.distance-b.distance);
     return picks[0]||null;
   },rounds);
   let steps=0,shots=0;
   const until=Date.now()+67100*rounds;
   while(Date.now()<until){
     const pick=await aim();
     if(pick==='end')break;
     if(pick==='top up'){await tap('second');await delay(1558);continue;}
     if(!pick){await delay(179);continue;}
     if(steps++%6===0)console.log('Pursuit',pick);
     if(arcade&&pick.busy){await delay(62);continue;}
     if(arcade&&pick.distance<1.62){
       await look(pick.yaw,pick.pitch);await tap('knife');
       const u=w*.132,v=h*.714;
       await down(u,v);await drag(u+h*.046,v+h*.128);await delay(205);await up();continue;
     }
     if(arcade&&pick.resting){await delay(84);continue;}
     if(arcade&&!pick.mag&&pick.reserve<=0){await delay(76);continue;}
     if(!pick.mag||arcade&&pick.reserve>0&&pick.mag<6&&pick.distance>10){
       await tap('second');await delay(arcade?132:1446);continue;
     }
     if(pick.distance<13.48){
       await look(pick.yaw,pick.pitch);
       if(!shots)await shot('walk-pursuit');
       if((await aim())==='end')break;
       if(arcade){await phone.press('main',3);await up(3);await delay(158);}
       else{await tap('main');await delay(87);}
       shots++;
     }else await delay(158);
   }
   await wait(n=>bay.s.lv.pending?.cleared>=n,rounds);const cleared=await summary();
   if(beacon)await salvage('copper');
   const award=await page.evaluate(()=>bay.activity.mine.cash);
   console.log('Fired',shots,'cleared',cleared,'reward',award);await shot('walk-survived');
   await tap('menu');await button(/Return home|^Leave$/);await button(/^Return$/);
   await wait(()=>bay.world.id==='town'&&bay.panel,null,22000);await delay(265);await shot('walk-earnings');
   await button(/^Stay home/);const settled=await summary();
   assert.equal(settled.money,95+award);assert.equal(settled.best,rounds);
   assert.ok(settled.parts.copper>=2);if(beacon)assert.ok(settled.parts.copper>=4&&settled.parts.quartz>=2);
   if(!redOnly){assert.equal(settled.watch,true);assert.equal(settled.xp,73);assert.equal(settled.gear,9);}
 };
 try{
   const start=await summary();assert.equal(start.money,95);assert.equal(start.world,'town');
   await fromBed();if(!redOnly)await watch();
   if(process.env.BAY_BLUE_ONLY||process.env.BAY_CHAPTER){
     await walk(.04,1.14);await look(Math.PI);await walk(.04,3.946);await cross('goHome','town',Math.PI);
   }else{
     await lodge();
    if(mains)await require('./bay-mains.cjs').restore(phone);
    else await waves();
   }
   await delay(625);const end=await summary();console.log('Returned',end);
   await page.reload({waitUntil:'domcontentloaded'});await boot();await delay(312);
   assert.deepEqual(await summary(),end);
   if(dose)await require('./bay-tide-walk.cjs').carryDose(phone,async()=>{await fromBed();await lodge();});
   else if(beacon)await require('./bay-lamp.cjs').makeBeacon(phone);
   if(arcade)await require('./bay-cabinet.cjs').restoreCabinet(phone);
   assert.deepEqual(errors,[]);
   console.log('World walk passed');
 }catch(e){
   console.error(e);console.log(await read(),await summary());
   console.log(await page.evaluate(()=>({panel:bay.panel?.name,foes:bay.bell?.live()?.foes?.map(e=>[e.kind,e.hp,e.x,e.z]),
     doors:bay.world.doors?.slice(-5).map(d=>[d.id,d.open,d.t,d.ready]),text:document.body.innerText.slice(0,305)})));
   await shot('walk-world-fail');process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
