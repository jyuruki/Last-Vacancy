// Accelerated solo integration drive, for loopback builds and disposable saves.
// node scripts/bay-siege.cjs [number of venues] [seed] [--chaos]. Chrome and Playwright.
// We enter the office and load each unlocked map directly. In the field this
// driver only feeds look / move intent and regular actions to the fixed step.
// No changes to stats, stock, currency, progress, enemies or spawn positions.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const venues=['Motel','Ferry','Mall','Nature','Inbetween','Vertigo','TerminalZero'];
const targets=[4,5,6,7,8,10,10];
const args=process.argv.slice(2),opts=args.filter(a=>!a.startsWith('--'));
const count=Number(opts[0]||1),seed=opts[1]||'283376046',chaos=args.includes('--chaos');
assert.ok(Number.isInteger(count)&&count>=1&&count<=7&&(!chaos||count===7));
assert.ok(/^[0-9]{1,14}$/.test(seed));
function makeDriver(){
 const g=window.bay,r=g.activity,m=r.local,t=r.mine;
 const S={shots:0,knives:0,low:100,step:0,decision:''};
 const held=new Map();
 const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
 const clamp=(v,a)=>Math.max(-a,Math.min(v,a));
 const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const aim=e=>{
   const o=m.position.clone(),p=e.position;
   o.y+=1.54;
   const h=e.type==='boss'?1.58*e.scale:e.crawl?.425:1.52*(e.scale||1);
   const dir=o.clone().set(p.x-o.x,p.y+h-o.y,p.z-o.z);
   const d=dir.length(),dist=range(o,p);
   if(e.wakeUntil>r.time||e.health<=0||e.convertedUntil>r.time||r.world.raycastDistance(o,dir.clone().normalize(),d)<d-.21)return;
   const yaw=Math.atan2(dir.x,-dir.z),pitch=Math.atan2(dir.y,dist);
   return {e,dist,yaw,pitch,cost:dist+Math.min(dist,1.5)*Math.abs(wrap(yaw-g.p.yaw))*.34};
 };
 let nextScan=0,pick=null,last=0;
 let nextMove=0,heading=null;
 function footwork(u){
   const p=m.position;
   if(r.time>=nextMove){
     nextMove=r.time+.118;
     const threats=r.director.alive.filter(e=>e.wakeUntil<=r.time&&e.health>0&&e.convertedUntil<=r.time&&range(e.position,p)<9&&Math.abs(e.position.y-p.y)<2.48);
     const danger=e=>e.type==='carrier'?3.8:e.type==='boss'?5.8:2.87;
     const fleeing=threats.some(e=>range(e.position,p)<danger(e)+(m.reloadUntil>r.time?1.2:0));
     const items=[...m.relics.items.filter(a=>!a.claimed).map(a=>a.position),...r.site.drops.map(o=>o.pos)];
     const costs=items.map(q=>range(p,q));
     const prize=items.map((q,j)=>({q,d:costs[j]})).filter(a=>a.d<12.5&&Math.abs(a.q.y-p.y-.9)<1.23).sort((a,b)=>a.d-b.d)[0];
     if(!fleeing&&(!prize||threats.length>2)){heading=null;return;}
     let best=-Infinity,dir;
     const start=prize?Math.atan2(prize.q.z-p.z,prize.q.x-p.x):0;
     const n=r.world;
     for(let i=0;i<16;i++){
       const x=Math.cos(start+i*Math.PI/8),z=Math.sin(start+i*Math.PI/8);
       let sum=0,y=p.y;
       for(let j=1;j<=8;j++){
         const d=.362*j,q={x:p.x+x*d,z:p.z+z*d};
         const floor=n.groundY(q.x,q.z,y);
         if(!Number.isFinite(floor)||Math.abs(y-floor)>.4||!n.canMove(q.x,q.z,floor,.34,1.757))break;
         y=floor;
         let score=fleeing?.73:0;
         for(const e of threats){
           const gap=range(q,e.position)-range(p,e.position);
           score+=gap/Math.max(1,range(p,e.position))*(fleeing?3.51:.67);
           if(range(q,e.position)<1.14)score-=2;
         }
         if(prize)score+=(prize.d-range(prize.q,q))*(fleeing?.13:1.16);
         sum+=score;
         if(!fleeing&&prize&&d>=prize.d)break;
       }
       if(heading)sum+=.326*(heading.x*x+heading.z*z);
       if(sum>best){dir={x,z};best=sum;}
     }
     heading=best>.05||fleeing?dir:null;
   }
   if(!heading)return;
   const yaw=g.p.yaw+u.dx*(g.opt.assist&&r.nearAim?.725:1)*(r.ads?.58:1);
   u.x=heading.x*Math.cos(yaw)+heading.z*Math.sin(yaw);
   u.y=heading.x*Math.sin(yaw)-heading.z*Math.cos(yaw);
   u.sprint=true;
 }
 // A pickup by the platform edge can draw the driver through a door.
 // Use the stick to leave the train at the next open stop. Simply idling
 // in a carriage can keep the remaining horde several stations away.
 let exit;
 function alight(input){
   const train=m.metro?.attached;
   if(!train&&!exit)return false;
   if(r.ads)g.trigger('alt');
   const {pitch,doorCenter,cars,halfWidth}=window.railShape;
   if(train){
     const p=train.pose,z=train.line.axis==='z';
     const dx=m.position.x-p.x,dz=m.position.z-p.z;
     const u=z?dz:dx,v=z?-dx:dz;
     const car=clamp(Math.round(u/pitch+(cars-1)/2),0,cars-1);
     const offset=u-pitch*(car-(cars-1)/2);
     const gap=(offset>=0?doorCenter:-doorCenter)-offset;
     const cross=Math.abs(gap)<.19&&p.open>.93&&p.age<7.93;
     const forward=clamp(gap*6,1),side=clamp(((cross?p.face*(halfWidth+1.52):0)-v)*6,1);
     exit={x:z?-side:forward,z:z?forward:side,until:r.time+.371};
     S.decision=cross?'alight':'ride';
   }else if(exit.until<r.time){
     exit=null;S.alights=(S.alights||0)+1;return false;
   }
   const c=Math.cos(g.p.yaw),s=Math.sin(g.p.yaw);
   input.x=exit.x*c+exit.z*s;input.y=exit.x*s-exit.z*c;
   return true;
 }
 function intent(){
   const u={x:0,y:0,dx:0,dy:0,sprint:false,held};
   if(!r.started){u.y=1;return u;}
   if(!r.wave||r.dying||m.health<=0||g.panel)return u;
   if(m.health<=48&&t.stock.aid&&m.aidUntil<=r.time&&m.swing<=r.time&&r.time>=last){
     g.trigger('aid');last=r.time+.562;S.decision='aid';
   }
   if(alight(u))return u;
   const gun=t.guns[t.slot],ammo=gun.paid+gun.free,ready=m.reloadUntil<=r.time&&m.swing<=r.time;
   if(nextScan<=r.time||pick&&(!pick.e.alive||pick.e.health<=0)){
     nextScan=r.time+1/15;
     pick=r.director.alive.map(aim).filter(Boolean).sort((a,b)=>a.cost-b.cost)[0];
   }else if(pick)pick=aim(pick.e);
   if(ready&&r.time>=last&&ammo>gun.mag&&(!gun.mag||gun.mag<gun.capacity*.64&&(!pick||pick.dist>9))){
     g.trigger('second');last=r.time+.16;S.decision='reload';
   }
   if(!ammo&&!m.knife&&t.guns.some(a=>a.paid+a.free>0)&&r.time>=last){
     g.trigger('extra');last=r.time+.1;S.decision='swap';
   }
   if(!pick){if(r.ads)g.trigger('alt');footwork(u);return u;}
   const {yaw,pitch,dist}=pick;
   if(t.stock[t.power]&&m.fieldAt<=r.time&&dist<3.5&&(r.wave>=7||m.health<55)&&
      (m.health<65||dist<1.3||r.director.alive.filter(e=>range(e.position,m.position)<6.5).length>2))g.trigger('power');
   const dx=wrap(yaw-g.p.yaw),dy=pitch-g.p.pitch;
   if((dist>5.4)!==r.ads)g.trigger('alt');
   const factor=(g.opt.assist&&r.nearAim?.725:1)*(r.ads&&ready?.58:1);
   u.dx=clamp(dx/factor,.19);u.dy=clamp(dy/factor,.136);
   footwork(u);
   // With both reserves empty, close to the actual knife reach and stay
   // through contact. Retreating on the windup only herds the pack.
   const dry=!ammo&&!t.guns.some(a=>a.free+a.paid>0);
   if(dry&&(m.swing+.114<=r.time||m.contact>r.time)&&Math.abs(dx)<.44){
     u.x=0;u.y=dist>1.68?.57:dist>1.18?.23:0;u.sprint=false;
   }
   if((!gun.mag||dist<1.2)&&dist<(dry?1.52:1.66)&&r.time>=last&&Math.abs(dx)<.27&&m.swing+.114<=r.time){
     g.trigger('knife');S.knives++;last=r.time+.16;S.decision='knife';
   }else if(ready&&gun.mag&&r.time>=Math.max(last,r.nextFire)&&dist<22&&Math.hypot(dx,dy)*Math.max(1,dist)<.059){
     g.trigger('main');S.shots++;last=r.time+.097;S.decision='fire';
   }
   return u;
 }
 const summary=()=>({
   t:+r.time.toFixed(2),wave:r.wave,cleared:t.cleared,kills:t.kills,cash:t.cash,xp:t.xp,
   guns:t.guns.map(a=>[a.id,a.mag,a.free,a.paid]),hp:+m.health.toFixed(1),low:S.low,
   shots:S.shots,knives:S.knives,relics:t.relics,parts:t.parts,rest:r.director.remaining,step:S.step,
   spent:t.spent,trophies:t.trophies,cards:t.cards,draft:m.cardDue,active:r.started,dying:!!r.dying,pos:m.position.toArray().map(a=>+a.toFixed(2)),
   target:pick&&[pick.e.type,+pick.dist.toFixed(1),pick.e.health],decision:S.decision,alights:S.alights,
   alive:r.director.alive.slice(0,3).map(e=>[e.type,+range(m.position,e.position).toFixed(2),e.health,
     e.position.toArray().map(x=>+x.toFixed(3)),e.path.slice(e.pathIndex,e.pathIndex+3).map(p=>p.toArray().map(x=>+x.toFixed(3)))])
 });
 let bossSeen=false;
 window.siege={summary,drive(steps){
   const sample=g.input.sample;
   const boundary=t.cleared;
   try{
     g.input.sample=intent;
     for(let i=0;i<steps&&!r.done&&!r.dying&&!g.panel&&boundary===t.cleared;i++){
       g.step(1/60);S.step++;S.low=Math.min(S.low,Math.floor(m.health));
       if(!bossSeen&&pick?.e.type==='boss'&&pick.e.bossAction?.phase==='windup'){
         bossSeen=true;return {...summary(),boss:pick.e.name};
       }
     }
     return summary();
   }finally{g.input.sample=sample;}
 }};
}
function status(){
 const s=bay.s,total={...s.parts};
 for(const b of s.lv.salvage)total[b.kind]+=b.amount;
 return {parts:s.parts,total,guns:s.guns,cash:s.cash,ammo:bay.s.supply.ammo,xp:bay.s.xp,loadout:bay.s.loadout,gear:[bay.s.supply.vest,bay.s.supply.aid,bay.s.supply['Live wire']],tune:bay.s.tuning,best:bay.s.lv.best,chaos:bay.s.lv.chaos,trophies:bay.s.lv.trophies,pending:!!bay.s.lv.pending,receipts:Object.keys(bay.s.receipts).filter(k=>k.startsWith('lv/')).length};
}
(async()=>{
 const h=await touchPhone('siege');
 const {page:p,wait,browser,errors,shot,delay,boot}=h;
 const log=(tag,o)=>console.log(tag,JSON.stringify(o));
 async function draft(){
   const read=()=>p.evaluate(()=>{
     const m=bay.activity.local;
     if(!m.draft||m.cardDue<0)return;
     return {due:m.cardDue,tier:m.draft.tier,redraw:m.draft.canRedraw,
       cards:{...m.t.cards},keys:m.draft.choices.map(a=>a.id)};
   });
   let hand=await read();
   if(!hand)return;
   assert.equal(new Set(hand.keys).size,3);
   if(hand.due===0)assert.equal(hand.tier,1);
   else if(hand.due%10===0)assert.ok(hand.tier>=3);
   else if(hand.due%5===0)assert.ok(hand.tier>=2);
   const priority=['familiar','impact','wire','lucky','blast','frost','bite','heart','spark','reload','pace','echo','ammoDrop','powerDrop','aidDrop','stance','blade','fragDrop','wager','glass'];
   const pick=h=>priority.filter(k=>h.keys.includes(k)).sort((a,b)=>score(h,a)-score(h,b))[0];
   function score(h,key){return priority.indexOf(key)+(h.cards[key]||0)*.86;}
   if(hand.redraw&&(!hand.due||score(hand,pick(hand))>6)){
     const old=hand;
     await p.getByRole('button',{name:'Free redraw'}).tap({timeout:4500});
     hand=await read();
     assert.equal(hand.tier,old.tier);assert.equal(hand.due,old.due);
     assert.equal(hand.redraw,false);assert.notDeepEqual(hand.keys,old.keys);
   }
   const key=pick(hand);
   log('Draft',{...hand,key});
   if([0,5,10].includes(hand.due)){await delay(252);await shot('siege-draft-'+hand.due);}
   await p.locator('[data-card="'+key+'"]').tap({timeout:4500});
   await wait(()=>bay.activity.local.cardDue<0);
 }
 async function prepare(index){
   await p.evaluate(index=>{
     const g=bay,s=g.s;
     g.close();
     const btn=name=>{
       const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith(name));
       if(!b||b.disabled)throw Error('Cannot choose '+name+' in '+g.panel?.body?.textContent.slice(0,265));
       b.click();
     };
     for(const [key,gun] of [['Carbine','Roadmaster'],['Pistol','Desk Clerk']]){
       if(s.tuning[key]!==1||s.parts.steel<3||s.cash<250||s.parts.copper<4)continue;
       if(s.parts.bars<2){g.shop('foundry');btn('Smelt two');btn('Make');}
       g.tune();btn(gun);btn('Tune');g.close();
       if(s.tuning[key]!==2)throw Error('Tuning failed');
     }
     if(index>=3){
       const power='Live wire';
       g.shop('tide');if(s.power!==power)btn(power);
       btn('Doses');
       for(let i=0;i<3&&s.supply[power]<3&&s.parts.tissue>=4&&s.cash>=90;i++){
         btn(power+' dose');btn('Make');
       }
       g.close();
     }
   },index);
 }
 async function resupply(index,goal){
   const before=await p.evaluate(status);
   const list=[];
   let cash=before.cash;
   const purchase=(name,price)=>{cash-=price;list.push(name);};
   if(index>=2&&!before.loadout.includes('Carbine')&&cash>=390)purchase('Roadmaster',280);
   let rifle=before.ammo.rifle||0,pistol=before.ammo.pistol||0;
   if(index>=2)while(rifle<Math.min(335,goal*goal*5.9)&&cash>=19){purchase('Rifle × 42',19);rifle+=42;}
   while(pistol<(index>=2?Math.min(288,Math.max(110,goal*goal*6-rifle)):goal*goal*6)&&cash>=9){
     purchase('Pistol × 36',9);pistol+=36;
   }
   if(index>=3&&cash>=49&&!before.gear[0])purchase('Lined vest',49);
   if(index>=3)for(let i=before.gear[1];i<2&&cash>=22;i++)purchase('First aid',22);
   const upgrades=[];
   if(index>=3&&cash>=68&&!before.tune.Carbine){upgrades.push('Roadmaster');cash-=68;}
   if(index>=4&&cash>=68&&!before.tune.Pistol){upgrades.push('Desk Clerk');cash-=68;}
   await p.evaluate(({list,upgrades})=>{
     const g=bay;
     const btn=s=>{
       const el=Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim().startsWith(s));
       if(!el)throw Error('Missing '+s+' in '+g.panel?.body?.textContent.slice(0,300));
       el.click();
     };
     for(const name of list){
       const gun=name==='Roadmaster';
       g.supply(true,gun?0:1);
       btn(name);btn('Buy');
       if(gun){
         g.loadout(1);btn('Roadmaster');g.loadout(0);btn('Roadmaster');
       }
     }
     for(const gun of upgrades){
       g.tune();btn(gun);btn('Tune');
     }
     g.close();
   },{list,upgrades});
   const after=await p.evaluate(status);
   assert.equal(after.cash,cash);
   assert.equal(after.ammo.pistol||0,pistol);
   assert.equal(after.ammo.rifle||0,rifle);
   log('Issued',after);
   return after;
 }
 async function sortie(index,goal,seed,mode=false){
   const venue=venues[index];
   const equip=mode?6:index;
   await prepare(equip);
   await p.evaluate(async({venue,index,seed,mode})=>{
     const g=bay;g.close();
     g.motel.configure({venue,seed,size:1,chaos:mode,worldVersion:index===6?5:4});
     if(g.motel.plan.venue!==venue||g.motel.plan.seed!==seed||g.motel.plan.chaos!==mode)throw Error('Locked '+venue);
     await g.go('motel');
   },{venue,index,seed,mode});
   const ready=await resupply(equip,goal);
   await wait(()=>bay.motel.ready||bay.motel.error,null,42000);
   await p.evaluate(async()=>{if(bay.motel.error)throw Error(bay.motel.error);await bay.go('survival');});
   await wait(()=>bay.activity?.id==='survival');
   if(index===6){
     const {RAIL}=await import('../src/metro-rail.js');
     await p.evaluate(shape=>{window.railShape=shape;},RAIL);
   }
   await p.evaluate(makeDriver);
   let state=await p.evaluate(()=>siege.summary()),last=-1,stale=0,kills=0;
   const name=mode?'Chaos':venue;
   log(name,state);
   while(state.cleared<goal&&!state.dying&&state.t<330*goal&&stale<25){
     if(mode)await draft();
     state=await p.evaluate(()=>siege.drive(420));
     if(state.boss){await delay(160);await shot('siege-boss');console.log('Duel',state.boss);}
     if(mode&&state.trophies.length)goal=state.cleared;
     if(state.cleared!==last||process.env.BAY_TRACE||stale>=20){log('battle',state);last=state.cleared;}
     stale=state.kills===kills?stale+1:0;kills=state.kills;
   }
   await delay(142);await shot('siege-'+name);
   if(!state.dying&&state.cleared>=goal)await p.evaluate(()=>bay.activity.returnAll('Returned'));
   else if(!state.dying)throw Error('No progress after '+state.t+' seconds');
   await wait(()=>bay.world.id==='town'&&!bay.motel.returning&&bay.panel,null,17000);
   const after=await p.evaluate(status);
   log('Report',after);await delay(268);await shot('siege-report-'+name);
   assert.equal(after.cash,ready.cash+state.cash);
   for(const key of Object.keys(ready.ammo))assert.equal(after.ammo[key]||0,ready.ammo[key]-(state.spent.ammo[key]||0));
   assert.equal(after.xp,ready.xp+state.xp);
   ['vest','aid','Live wire'].forEach((key,i)=>assert.equal(after.gear[i],ready.gear[i]-(state.spent[key]||0),key));
   for(const [key,n] of Object.entries(ready.total)){
     const got=n+(state.parts[key]||0);
     assert.equal(after.parts[key],Math.min(99,got),key);
     assert.equal(after.total[key],got,key+' including overflow');
   }
   assert.equal(after.pending,false);
   const board=mode?'chaos':'best';
   assert.equal(after[board][venue],Math.max(ready[board][venue]||0,state.cleared));
   if(mode)assert.deepEqual(after.best,ready.best);
   for(const name of state.trophies)assert.ok(after.trophies.includes(name));
   assert.equal(after.receipts,ready.receipts+1);
   return state;
 }
 try{
   const start=await p.evaluate(status);
   log('Fresh',start);assert.deepEqual(start.best,{});
   for(let index=0;index<count;index++){
     const goal=targets[index];
     for(let j=0;j<4;j++){
       const z=await sortie(index,goal,String(Number(seed)+j));
       if(z.cleared>=goal)break;
       assert.ok(j<3,'Fell after '+z.cleared+' at '+venues[index]);
       console.log('Retrying',venues[index],'after',z.cleared);
     }
   }
   if(chaos){
     for(let j=0;j<4;j++){
       const z=await sortie(0,13,String(Number(seed)+j),true);
       if(z.trophies.length)break;
       assert.ok(j<3,'No Chaos trophy');console.log('Chaos retry after',z.cleared);
     }
   }
   const before=await p.evaluate(status);
   await p.reload({waitUntil:'domcontentloaded'});await boot();
   const end=await p.evaluate(status);
   log('Reopened',end);assert.deepEqual(end,before);
   if(chaos){
     // The earned core should now buy a permanent exotic, with the
     // second slot and the unspent trip supplies intact after relaunch.
     assert.ok(end.parts.core>0&&end.cash>=1004);
     await p.evaluate(async()=>{await bay.go('motel');bay.supply(true,0);});
     const press=async name=>{await p.getByRole('button',{name}).first().tap({timeout:5000});await delay(259);};
     await press(/^Neon Comet/);await shot('siege-comet');await press(/^Buy$/);
     await press(/^Field gear$/);await press(/^Flux cells/);await press(/^Buy$/);
     await press(/^Loadout$/);await press(/^Neon Comet/);
     const installed=await p.evaluate(status);
     assert.equal(installed.cash,end.cash-1004);
     assert.equal(installed.ammo.cell,(end.ammo.cell||0)+12);assert.equal(installed.parts.core,end.parts.core-1);
     assert.deepEqual(installed.loadout,['Plasma','Pistol']);
     assert.deepEqual(installed.guns,[...end.guns,'Plasma']);
     await shot('siege-keeper');
     await p.reload({waitUntil:'domcontentloaded'});await boot();
     const check=await p.evaluate(status);
     log('Installed',check);assert.deepEqual(check,installed);
   }
   assert.deepEqual(errors,[]);
 }catch(e){
   console.error(e.stack);console.log(await p.evaluate(()=>window.siege?.summary()).catch(()=>{}));
   await shot('siege-stop');process.exitCode=1;
 }finally{await browser.close();}
})();
