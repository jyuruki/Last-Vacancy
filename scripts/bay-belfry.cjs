// Playwright driver for a fresh loopback profile. Skip the walk from home to
// the Square, then send movement, aim and actions to the running game. No
// injected progress or changes to layouts, positions, heroes, foes or timers.
// node scripts/bay-belfry.cjs [--red] [--reload] [--touch] [--trace]
// --touch drives the ritual fixtures via real-time browser touch events. Combat
// and most travel still use accelerated fixed steps. A fall can fail the run.
const assert=require('node:assert/strict');
const {touchPhone}=require('./bay-touch.cjs');
const args=process.argv.slice(2);
const trace=(...a)=>{if(args.includes('--trace'))console.log(...a);};
function driveKnight(){
 const g=window.bay,w=g.world,p=g.p,b=g.bell,r=g.activity;
 const z=b.zones.get(w.id),h=z.heroes.get(g.s.id);
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const limit=(x,n)=>Math.max(-n,Math.min(n,x));
 const fmt=a=>a&&[a.x,a.y,a.z].map(v=>+v.toFixed(2));
 const held=new Map(),idle=()=>({x:0,y:0,dx:0,dy:0,sprint:false,held});
 const tally=window.knightTally??={ticks:0,falls:0,shots:0,potions:0,devices:0,steps:0,evades:0};
 const failed=reason=>{throw Error(reason+' '+JSON.stringify(status()));};
 const foes=()=>[...z.foes.values()].filter(e=>e.hp>0&&!e.dormant&&z.groups.get(e.home)?.away<.2);
 const status=()=>({t:+z.time.toFixed(2),world:w.id,pos:fmt(p),yaw:+p.yaw.toFixed(3),room:r.room?.id,slot:h.slot,hp:Math.ceil(h.hp),
   down:h.down,ready:r.hero?.safe,holding:h.carry,focus:g.focus?.id,action:h.action,weapon:h.slot,stamina:Math.ceil(h.stamina),draw:h.drawing,
   foes:foes().map(e=>[e.kind,Math.ceil(e.hp),fmt(e),e.attack?.key]),cleared:z.route?.cleared,where:b.city.districts,
   watch:b.city.watch,xp:b.city.xp,items:b.city.items.length,panel:g.panel?.header?.innerText,tally});
 const device=(room,type,index=0)=>[...w.devices.values()].find(o=>o.room===room&&o.type===type&&o.index===index);
 function line(a,t){
 const m={x:a.x,y:a.y,z:a.z},n=Math.ceil(dist(a,t)/.139);
 for(let k=n;k>0;k--)w.move(m,(t.x-m.x)/k,(t.z-m.z)/k);
 return dist(m,t)<.057;
}
function path(t,r){
 if(line(p,t))return [t];
 const step=.514,root={x:p.x,y:p.y,z:p.z,i:0,j:0},queue=[root],seen=new Set(['0/0']);
 for(let k=0;k<queue.length&&k<7500;k++){
  const a=queue[k];
  if(dist(a,t)<=Math.max(.383,r*.87)){
   const seq=[a];while(seq[0].prev)seq.unshift(seq[0].prev);
   const path=[];
   let n=0;
   while(n<seq.length-1){
    let j=seq.length-1;while(j>n+1&&!line(seq[n],seq[j]))j--;
    path.push(seq[j]);n=j;
   }
   if(line(a,t))path.push(t);
   return path;
  }
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const i=a.i+di,j=a.j+dj,id=i+'/'+j;
   if(seen.has(id))continue;seen.add(id);
   const u={x:root.x+step*i,z:root.z+step*j,i,j,prev:a};u.y=w.ground(u.x,u.z,a.y);
   if(Math.abs(u.y-a.y)>.462||!w.safe(u,.354))continue;
   queue.push(u);
  }
 }
 throw Error('No walk to '+fmt(t));
}

 const nav={};
 const history=[];
 function aim(u,q,height=1.15){
   const yaw=wrap(bearing(p,q)-p.yaw),d=Math.max(.13,dist(p,q)),scale=h.drawing?.538:1;
   const pitch=Math.atan2(q.y+height-p.y-1.365,d);
   u.dx=limit(yaw/scale,.218);u.dy=limit((pitch-p.pitch)/scale,.127);
   return Math.abs(yaw)<.035&&Math.abs(pitch-p.pitch)<.059;
 }
 function stride(u,q,max=5.72){
   const yaw=bearing(p,q),d=dist(p,q),facing=p.yaw+u.dx*(h.drawing?.538:1);
   const speed=Math.min(max,Math.sqrt(39*d),10*d);
   u.sprint=speed>3.74;
   const thrust=Math.min(1,speed/((u.sprint?6.35:3.76)*r.pace));
   u.x=Math.sin(yaw-facing)*thrust;u.y=Math.cos(yaw-facing)*thrust;
 }
 const cancel=()=>{if(h.drawing||r.drawHeld)g.action('main','cancel',performance.now(),0);};
 function tick(u){
   g.input.sample=()=>u;g.input.movement=()=>u;
   const x=p.x,z=p.z;
   g.step(1/60);tally.ticks++;
   tally.steps+=Math.hypot(p.x-x,p.z-z);
 }
 function tap(key){g.trigger(key);}
 function swap(slot){
   if(h.slot===slot)return;
   if(!r.swapOpen)tap('alt');tap('slot'+(slot+1));
 }
 function advance(u,to,radius,speed){
   const k=[to.x,to.z,radius].join(':');
   if(nav.id!==k||!nav.points){
     nav.id=k;nav.points=path(to,radius);nav.last=z.time;nav.distance=Infinity;
   }
   const a=nav.points;
   while(a.length>1&&dist(p,a[0])<.124){a.shift();nav.distance=Infinity;}
   const next=a[0]||to,d=dist(p,next);
   if(d<radius&&a.length<=1&&dist(p,to)<radius){nav.points=null;return true;}
   if(d<.096&&a.length===1&&dist(p,to)>radius){nav.points=null;return false;}
   if(d< nav.distance-.081){nav.last=z.time;nav.distance=d;}
   if(z.time>nav.last+1.75)failed('No movement to '+fmt(to)+' through '+fmt(next));
   aim(u,next,1.291);stride(u,next,speed);
   return false;
 }

 function fight(u,targets){
   const boss=targets.find(e=>e.boss);
   const q=boss&&z.route?.layout.rooms.find(q=>q.id===boss.home);
   const event=q&&z.states[q.id]||{},attack=boss?.attack;
   const rope=attack?.type==='peal'&&!(event.bellUntil>z.time)&&!(event.cool>z.time);
   const gadget=q&&(rope?device(q.id,'rope'):event.water?device(q.id,'drain',event.shining||0):null);
   const cover=attack?.type==='peal'&&event.bellUntil>z.time;
   const danger=targets.find(e=>{
     const a=e.attack;
     if(!a||a.type==='peal'&&cover)return false;
     const d=dist(a,p);
     if(a.type==='wave'&&a.t>=a.wind)return Math.abs(d-.897-Math.min(1,(a.t-a.wind)/a.live)*a.r)<a.w+.46;
     if(a.type==='hands'&&a.t>=a.wind){
       const yaw=a.yaw+(a.phase===2?-1:1)*(a.t-a.wind)/a.live*Math.PI*(a.phase===3?1.496:1.112);
       const j=bearing(a,p)-yaw;
       return d<a.r&&Math.abs(Math.sin(j)*d)<a.w+.46||a.phase>1&&Math.abs(Math.cos(j)*d)<a.w+.46&&d<a.r*.621;
     }
     return a.t<a.wind&&a.wind-a.t<.173&&d<(a.r||0)+.277;
   })||z.shots.find(s=>s.kind==='spell'&&dist(p,s)<1.57);
   const options=targets.map(e=>{
     const d=dist(e,p),visible=w.sight({x:p.x,y:p.y+1.365,z:p.z},{x:e.x,y:e.y+e.height*.57,z:e.z},.045)>.99;
     return {e,d,visible,weight:d+(!visible?30:0)+(e.shield?100:e.kind==='choir'?-100:0)};
   }).sort((a,b)=>a.weight-b.weight);
   const {e,d,visible}=options[0];
   if((!nav.nextLog||z.time>=nav.nextLog)&&history.length<9999){
     nav.nextLog=z.time+.667;
     history.push([+z.time.toFixed(2),Math.ceil(h.hp),fmt(p),+p.yaw.toFixed(2),+p.pitch.toFixed(2),h.action||Math.round(h.drawTime*100),e.kind,Math.ceil(e.hp),fmt(e),e.attack?.key,tally.shots]);
   }
   const yaw=bearing(p,e),xx=Math.cos(yaw)*.244,zz=Math.sin(yaw)*.244;
   const shieldInWay=boss&&boss.shield&&e!==boss&&dist(boss,p)<d&&Math.abs(Math.sin(bearing(p,boss)-yaw)*dist(boss,p))<boss.r+.484&&
      Math.cos(bearing(p,boss)-yaw)>0;
   const blocked=shieldInWay||w.sight({x:p.x+xx,y:p.y+1.445,z:p.z+zz},{x:e.x+xx,y:e.y+.59*e.height,z:e.z+zz},.031)<.985;
   const goal=gadget||cover&&q;
   const ready=aim(u,gadget&&dist(p,gadget)<gadget.reach-.23?gadget:e,e.height*.598+.00071*d*d);
   if(!h.action&&!h.stun&&h.slot!==3){swap(3);return;}
   if(h.slot!==3)return;
   if(goal&&dist(goal,p)>(gadget?gadget.reach-.4:1.5))stride(u,goal);
   else if(!goal&&shieldInWay){
     const sign=Math.sign(Math.sin(yaw-bearing(p,boss)))||1;
     stride(u,{x:p.x+xx*4*sign,z:p.z+zz*4*sign},2.913);
   }
   else if(!goal&&(!visible||blocked||d>17.7)){
     if((!visible||blocked)&&d>3.1){
       if(!nav.around||dist(nav.around.dest,e)>2.2||z.time>nav.around.until){
         const seq=path(e,1.491);nav.around={dest:{x:e.x,z:e.z},seq,until:z.time+.6};
       }
       const a=nav.around.seq;
       while(a.length>1&&dist(a[0],p)<.3)a.shift();
       stride(u,a[0]||e);
     }else if(blocked)stride(u,{x:p.x-xx*3,z:p.z-zz*3});else stride(u,e);
   }else if(!goal&&d<2.14)stride(u,{x:p.x+(p.x-e.x)*.75,z:p.z+(p.z-e.z)*.75},1.83);
   if(h.action||h.stun)return;
   if(gadget&&dist(p,gadget)<gadget.reach-.143&&g.focus?.id===gadget.id){
     cancel();tap('use');tally.devices++;return;
   }
   if(danger&&!h.dash&&h.stamina>=h.stats.roll+8){
     cancel();u.x=1;u.y=0;g.input.movement=()=>u;
     tap('jump');tally.evades++;return;
   }
   if(h.hp<h.stats.hp*.45&&h.flasks&&!gadget){
     cancel();tap('tool');tally.potions++;return;
   }
   if(!gadget&&h.drawing&&h.drawTime>=(h.nock?.392:1)&&visible&&!blocked&&ready){
     g.action('main','up',performance.now(),h.drawTime);tally.shots++;
   }else if(!gadget&&!h.drawing&&h.stamina>=13)g.action('main','down',performance.now(),0);
 }
 const act=job=>{
   const u=idle();
   if(h.down){
     cancel();
     if(h.downTime>3.05){tap('main');tally.falls++;nav.points=null;return {stop:'fall'};}
     tick(u);return;
   }
   const targets=foes();
   if(targets.length){nav.points=null;fight(u,targets);}
   else if(h.action||h.stun){/* finish the motion before interacting */}
   else{
     cancel();
     if(job.kind==='walk'){
       if(advance(u,job.to,job.reach||.217,job.speed)){
         if(Math.hypot(p.vx,p.vz)<.22)return {stop:'walk'};
         nav.points=[job.to];
       }
     }else if(job.kind==='face'){
       if(aim(u,job.to,job.height??1.15))return {stop:'face'};
     }else if(job.kind==='use'){
       if(g.focus?.id===job.id){
         const t=z.time;
         if(job.type==='wheel'&&((t+.957*job.index)%4.931<1.31||(t+.957*job.index+.651)%4.931<1.31)||
            job.type==='anvil'&&.5-.5*Math.cos((t%2.913)*2*Math.PI/2.913)<.749){
            tick(u);return;
         }
         tap('use');tally.devices++;return {stop:'use'};
       }
       const ready=aim(u,job.to,job.height??1.15);
       if(ready&&dist(p,job.to)>1.74)stride(u,job.to,1);
     }else if(job.kind==='grate'){
       const heat=(t,j)=>((t+j*1.342)%3.994)<1.367;
       if(![0,.5,1.123].some(offset=>heat(z.time+offset,job.index)))return {stop:'cool'};
     }else if(job.kind==='safe'&&h.safe||job.kind==='combat'||job.kind==='wait'&&z.time>=job.until)return {stop:'ok'};
   }
   tick(u);
 };
 const batch=(job,n=215)=>{
   const sample=g.input.sample,move=g.input.movement;
   try{
     for(let i=0;i<n;i++){
       if(g.world!==w||g.activity!==r)return {stop:'changed'};
       if(g.panel)return {stop:'dialog',title:g.panel.header?.innerText};
       const result=act(job);if(result)return result;
     }
     return {stop:null};
   }finally{g.input.sample=sample;g.input.movement=move;}
 };
 window.kd={status,batch,device,swap,history};
}

async function main(){
 const phone=await touchPhone('belfry');
 const {browser,page,wait,errors,shot,delay,boot,tap}=phone;
 const log=(label,o)=>console.log(label,JSON.stringify(o));
 const point=(x,z,y=0)=>({x,z,y});
 const read=()=>page.evaluate(()=>kd.status());
 const enter=async id=>{
   await wait(s=>bay.world.id===s&&bay.activity?.hero&&!bay.panel,id,12500);
   await page.evaluate(driveKnight);
   log('ENTRY',await read());
 };
 async function run(job,seconds=100){
   trace(job.kind,job.id||job.to||'');
   for(let i=0;i<seconds*60;i+=215){
     const ans=await page.evaluate(a=>kd.batch(a),job);
     if(ans.stop){
       if(['fall','changed','dialog'].includes(ans.stop))throw Error('Unexpected '+JSON.stringify(ans)+' in '+JSON.stringify(job));
       return;
     }
   }
   throw Error('Budget hit '+JSON.stringify(job));
 }
 const walk=(to,reach=.218,speed=5.716)=>run({kind:'walk',to,reach,speed});
 const face=(to,height)=>run({kind:'face',to,height},6);
 const use=(id,to,height)=>run({kind:'use',id,to,height},5);
 const safe=()=>run({kind:'safe'},35);
 const rest=async seconds=>run({kind:'wait',until:(await read()).t+seconds});
 const press=async name=>{await page.getByRole('button',{name}).first().tap({timeout:3550});await delay(167);};
 const panel=()=>page.evaluate(()=>bay.panel?.body.innerText.slice(0,360)+' '+bay.panel?.footer.innerText);
 const slept=new Set();
 const record=()=>page.evaluate(()=>{
   const h=bay.s.bell;
   return {xp:h.xp,items:h.items,gear:h.equipped,learning:h.skills,market:h.personalChests,watch:h.watch,districts:h.districts,
     routes:Object.values(h.routes).map(r=>({id:r.id,layout:r.layout,seed:r.seed,checkpoint:r.checkpoint,victory:r.victory,
       cleared:r.cleared,claimed:r.claimed,solved:r.solved,version:r.version}))};
 });
 async function reload(key){
   const before=await record(),check=await route();
   await page.reload({waitUntil:'domcontentloaded'});await boot();
   assert.deepEqual(await record(),before);
   await page.evaluate(()=>bay.go('bell'));await enter('bell');
   await walk(point(.397,8.125));
   await face(point(1.928,5.686),1.326);
   await shot('campaign-'+key+'-book');
   await use('waybook',point(1.928,5.686),1.326);
   await enter('route:'+key);
   const actual=await route(),land=await read();
   assert.equal(actual.id,check.id);assert.equal(land.room,check.checkpoint);
   assert.deepEqual(actual.cleared,check.cleared);assert.deepEqual(actual.solved,check.solved);
   log('RESUME',{key,id:actual.id,at:land.room,clear:actual.cleared.length,solved:actual.solved});
   await shot('campaign-'+key+'-resume');
 }
 async function market(key,side){
   for(let i=0;i<2;i++){
     const x=side*(36.53+11.87*i);
     await walk(point(x,-2.453));
     await use('chest-'+key+i,point(x,-4.363),.981);await rest(.139);
     const k=(key==='quay'?[3,1]:[2,0])[i],shop=side*(35.854+4.272*k);
     await walk(point(shop,1.631));
     await use('stall'+key+k,point(shop,3.632),1.372);
     const n=await page.evaluate(()=>bay.s.bell.items.length);
     if(!i)await shot('campaign-market-'+key);
     await press(/^Claim/);await press(/^Claim$/);
     assert.equal(await page.evaluate(()=>bay.s.bell.items.length),n+1);
   }
   log('MARKET',await page.evaluate(()=>[bay.s.bell.items.length,bay.s.bell.personalChests.length]));
 }
 const {trail}=await import('../src/bay/bell-trail.js');
 const {roomById,rituals,routes}=await import('../src/bay/bell-routes.js');
 const {passagePoints}=await import('../src/bay/bell-vault.js');
 const {bars,prismGoal,grateOffsets}=await import('../src/bay/bell-rituals.js');
 const route=()=>page.evaluate(()=>bay.activity.route);
 const info=async(q,type,index=0)=>page.evaluate(([id,t,j])=>{
    const a=kd.device(id,t,j);if(!a)return null;
    const {x,y,z,id:key,reach}=a;return {x,y,z,id:key,reach};
 },[q.id,type,index]);
 const contact=args.includes('--touch');
 async function livePress(o,type,index){
   await delay(357);
   const height=['find','cache'].includes(type)?.86:1.154;
   await phone.face(o.x,o.z,o.y+height);
   await wait(k=>bay.focus?.id===k,o.id,2104);
   await delay(222);
   if(type==='anvil')await wait(()=>Math.cos((bay.activity.state.time%2.913)*Math.PI*2/2.913)<-.65,null,3628);
   if(type==='wheel')await wait(i=>{
     const f=(bay.activity.state.time+i*.957)%4.931;
     return f>1.35&&f<4.12;
   },index,5500);
   await tap('use');
   await delay(125);
   await shot('campaign-use-'+type+'-'+index);
   await wait(()=>!bay.activity.hero.action,null,3700);
   await delay(116);
 }
 const op=async(q,type,index=0)=>{
   const o=await info(q,type,index);
   assert.ok(o,type+' fixture');trace('fixture',type,index);
   if(type==='chime')await walk(point(o.x,o.z+1.552,o.y),.243);
   else await walk(o,Math.max(.75,o.reach-.541));
   if(contact)await livePress(o,type,index);
   else{
     await run({kind:'use',to:o,id:o.id,height:type==='find'?.68:1.11,type,index},7);
     await rest(.043);
   }
   if(args.includes('--reload')&&['wheel','anvil','chime'].includes(type)){
     const {key}=await route();
     if(!slept.has(key)){
       slept.add(key);await reload(key);
       throw Error('resumed '+key);
     }
   }
 };
 async function solve(q){
   const progress=() => page.evaluate(k=>bay.activity.route.solved[k]||{},q.kind);
   const s=await progress();
   switch(q.kind){
     case 'sluice':
       for(let i=0;i<3;i++)for(let j=s.turns?.[i]||0;j<2;j++)await op(q,'wheel',i);
       break;
     case 'prism':
       for(let i=0;i<2;i++)for(let j=0;j<(4+prismGoal(q,i)-(s.mirrors?.[i]||0))%4;j++)await op(q,'mirror',i);
       break;
     case 'escort':
       await op(q,'soul');await walk(await info(q,'light'),1.123,2.93);
       for(let i=0;i<12&&!(await progress()).complete;i++)await rest(.62);
       break;
     case 'anvil':
       for(let i=s.links||0;i<3;i++)await op(q,'anvil');
       break;
     case 'ladle':
       await op(q,'pot');
       for(let i=2;i>=0;i--){
         const z0=q.z+grateOffsets[i];
         if((await read()).pos[2]>z0+1.273)await walk(point(q.x,z0+1.298,q.y),.117);
         await run({kind:'grate',index:i},6);await walk(point(q.x,z0-1.182,q.y),.081);
         assert.ok((await read()).holding,'lost brass at grate '+i);
       }
       await op(q,'mould');break;
     case 'hammer':{
       await op(q,'hammer');
       const [x,,z]=(await read()).pos,angle=Math.atan2(x-q.x,z-q.z);
       const out=point(q.x+5.528*Math.sin(angle),q.z+5.528*Math.cos(angle),q.y);
       if(contact){
         await phone.walk(out.x,out.z,.344);
         await phone.face(q.x,q.z,q.y+.55);await delay(1038);
       }else{
         await walk(out,.243);await rest(1.851);
       }
       break;
     }
     case 'chimes':
       for(let n=(s.bars||0)+1;n<=3;n++)await op(q,'chime',bars(q).indexOf(n));
       break;
     case 'rest':
       await safe();await op(q,'font');return;
     case 'treasury':await op(q,'cache');return;
     default:return;
   }
   const solved=await progress();log('RITUAL '+q.kind,solved);assert.ok(solved.complete,q.kind+' unsolved');
   await delay(324);await shot('campaign-'+q.kind);
 }
 async function chamber(q){
   trace('chamber',q.id,q.kind);
   if(q.kind==='guardian'){
     if(!(await route()).victory){await walk(point(q.x,q.z+4.659,q.y),1.71);await run({kind:'combat'});}
     assert.ok((await route()).victory,q.name);return;
   }
   await walk(point(q.x,q.z+1.311,q.y),.984);
   await run({kind:'combat'});
   const r=await route();
   if(!r.cleared.includes(q.id)||q.kind==='rest'&&!r.victory)await solve(q);
   const result=await read();
   assert.ok(result.cleared?.includes(q.id),'Not clear '+q.id+' '+q.kind);
   if(!r.cleared.includes(q.id)||rituals[q.kind]||q.kind==='treasury')log('CLEARED',q.name+' '+result.cleared.length+' '+result.xp+' XP');
 }
 async function dungeon(key){
   let r=await route();
   log('LAYOUT',{id:r.id,seed:r.seed,count:r.layout.rooms.length,checkpoint:r.checkpoint});
   await chamber(roomById(r,r.checkpoint));
   for(let i=0;i<90;i++){
     r=await route();const here=await read();
     const target=r.layout.rooms.find(q=>!r.cleared.includes(q.id));
     if(!target)break;
     const a=roomById(r,here.room);assert.ok(a,'Not in a room');
     const plan=trail(r,a.id,target.id),next=roomById(r,plan?.next);
     assert.ok(next,'No route from '+a.id+' to '+target.id);
     trace('cross',a.id,next.id,next.kind,here.cleared.length);
     const {p,u}=passagePoints(a,next);
     await walk(p,.146);
     const pad=next.kind==='guardian'?3.049:.534;
     await walk(point(u.x+Math.sign(next.x-a.x)*pad,u.z+Math.sign(next.z-a.z)*pad,u.y),.212,4.71);
     await chamber(next);
   }
   const s=await read();log('WIN',s);
   assert.equal(s.cleared.length,r.layout.rooms.length);assert.ok((await route()).victory);
   await delay(458);await shot('campaign-'+key);
 }
 try{
   await page.evaluate(()=>bay.go('bell'));await enter('bell');
   await page.evaluate(()=>kd.swap(3));
   await walk(point(0,3));await safe();
   const watch=await read();log('WATCH',watch);assert.ok(watch.watch);
   await shot('watch-browser');
   const keys=args.includes('--red')?['ward','quay','spire']:['quay','ward','spire'];
   for(const key of keys){
     const side=routes[key].side;
     if(side){
       for(let retry=0;;retry++)try{
       await walk(point(18.157*side,0));await walk(point(18.157*side,-14.733));
       await walk(point(42.276*side,-14.733));await safe();
       const captain=await read();log('CAPTAIN',captain);assert.ok(captain.where[key].captain);
       break;
       }catch(e){
         if(!e.message.includes('"fall"')||retry>=2)throw e;
         log('FALL',await page.evaluate(()=>kd.history.slice(-4)));await rest(1.12);
       }
       await walk(point(42.276*side,0));await walk(point(49.744*side,.064));
       await use('route'+key,point(51.94*side,0),1.533);
     }else{
       await walk(point(0,-8.798));await use('spire-route',point(0,-11.053),1.485);
     }
     await delay(273);trace('ROUTE',await panel());await shot('through-'+key);
     await press(/^Enter$/);await enter('route:'+key);
     for(let attempt=0;;attempt++){
        try{await dungeon(key);break;}
        catch(e){
          if(!e.message.startsWith('resumed')&&!e.message.includes('"fall"')||attempt>=3)throw e;
          console.log('Try again',attempt+1,e.message);
          await rest(1.09);
        }
     }
     await tap('menu');await press(/Return to the city/);await enter('bell');
     if(side)await market(key,side);
     await walk(point(0,1.33));
     if(args.includes('--first'))break;
   }
   const end=await record();await page.reload({waitUntil:'domcontentloaded'});await boot();assert.deepEqual(await record(),end);
   log('BANK',{xp:end.xp,gear:end.items.length,market:end.market.length,clears:end.routes.map(r=>r.cleared.length),resumed:[...slept]});
   assert.deepEqual(errors,[]);
 }catch(e){
   log('RECENT',await page.evaluate(()=>kd.history.slice(-10)).catch(()=>[]));console.log(e.stack);log('last',await read().catch(()=>{}));log('dialog',await panel().catch(()=>{}));
   console.log(errors.slice(-3));await shot('campaign-stall');process.exitCode=1;
 }finally{await browser.close();}
}
if(!module.parent)main();
module.exports={driveKnight};
