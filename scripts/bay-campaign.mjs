// Long-run Bellgrave integration check, launched with node scripts/bay-campaign.mjs.
// Single local player. No external files, profile writes, hit injection, free
// experience or console unlocks. Inputs are scripted. Rendering, UI and radio
// transport are deliberately outside this run and checked in the browser.
import assert from 'node:assert/strict';
import process from 'node:process';
import {installBell} from '../src/bay/bell.js';
import {blank,pack,unpack} from '../src/bay/save.js';
import {awardBell,equip,wearer,freePoints,learn,makeLoadout,rating,blueprint,equipment} from '../src/bay/bell-data.js';
import {roomAt,roomById,cityExit,expedition,routes} from '../src/bay/bell-routes.js';
import {passagePoints} from '../src/bay/bell-vault.js';
import {heatOK,jetOpen,prismGoal,bars,grateHot,grateOffsets} from '../src/bay/bell-rituals.js';
import {stepToGrip} from '../src/bay/bell-contact.js';
import {packetHero} from '../src/bay/bell-fight.js';
import {flank} from '../src/bay/bell-pursuit.js';
import {insideAttack} from '../src/bay/bell-foes.js';
import {trail} from '../src/bay/bell-trail.js';
import {bearing,dist} from '../src/bay/math.js';

const ctx={fillRect(){},fillText(){},createRadialGradient(){return {addColorStop(){}};}};
globalThis.document={createElement(){return {getContext(){return ctx;}};}};
const args=process.argv.slice(2),hz=args.includes('--half')?30:60,dt=1/hz;
const slot=['--sword','--staff','--axe','--bow'].findIndex(k=>args.includes(k)),build=slot<0?3:slot;
const style=['sword','staff','axe','bow'][build];
const seed=args.find(a=>!a.startsWith('--'))||'lanterns';
const trace=(...a)=>{if(args.includes('--trace'))console.log(...a);};
const fmt=p=>p&&[p.x,p.y,p.z].map(n=>Math.round(n*100)/100).join(',');
const pos=(x,z,y=0)=>({x,z,y});
const result={hz,seed,style,parries:0,caught:0,evades:0,hits:0,heals:0,time:0,steps:0,shots:0,falls:0,defeated:0,rooms:0,rewards:0,rests:0,devices:0};
const s=blank();s.id='knight';s.bell.cityId='test-'+seed;
const g={s,world:null,opt:{power:true},systems:[],factories:{},elapsed:0,travel:{spaces:new Map()},save(){},
 net:{host:false,guest:false,handle(){},grant(){},on(){},channel(){},event(){},roster:()=>[p],actor:()=>p,
   pay(to,key,body){
    assert.equal(to,g.s.id);assert.ok(!g.s.receipts[key],key);
    assert.ok(awardBell(g.s,body));g.s.receipts[key]=++result.rewards;
   }}};
g.travel.drop=id=>{g.travel.spaces.get(id)?.free();g.travel.spaces.delete(id);};
function loadSpace(id){
 if(!g.travel.spaces.has(id))g.travel.spaces.set(id,g.factories[id](g,id));
 return g.travel.spaces.get(id);
}
g.travel.space=async id=>loadSpace(id);
installBell(g);
const b=g.bell;
let p,w,z,h;
function where(){
 return {space:w?.id,room:z?.groupAt(p),p:fmt(p),hp:h?.hp,flasks:h?.flasks,stamina:h?.stamina,act:h?.action,
 foes:z&&[...z.foes.values()].filter(e=>e.hp>0).map(e=>[e.kind,Math.ceil(e.hp),fmt(e),e.attack?.key,e.stun,e.shield])};
}
function act(type,opts={}){
 const response=b.command(p,{type,...opts});return response;
}
function enter(id,entry){
 if(w){b.zones.delete(w.id);delete b.views[w.id];g.travel.drop(w.id);}
 w=g.world=loadSpace(id);
 p=g.p={id:g.s.id,space:id,walk:0,phase:0,vx:0,vz:0,...(entry||w.spawn)};
 assert.ok(w.safe(p),'unsafe entry '+fmt(p));
 assert.ok(act('arrive',{load:makeLoadout(b.city),route:w.routeId}).ok);
 z=b.zones.get(id);h=z.heroes.get(p.id);
 z.io.effect=(id,e)=>{if(e.kind==='defeat')result.defeated++;if(e.kind==='fall')result.falls++;
  if(e.kind==='parry')result.parries++;if(e.kind==='catch')result.caught++;
  if(e.kind==='evade')result.evades++;if(e.kind==='cut')result.hits++;if(e.kind==='heal')result.heals++;};
 w.tick(2,p);tick(2);
}
class Fall extends Error{}
function tick(n=1){
 for(let i=0;i<n;i++){
  if(h.down)throw new Fall('Knight fell');
  if(h.action&&h.subject?.type)stepToGrip(w,p,packetHero(h),h.subject,dt);
  if(h.action==='evade'){
   const u=h.dodgeYaw,step=dt*(h.stats.signature.flight?10.393:8.214)*(.63+.524*Math.sin(h.t/h.duration*Math.PI*1.412));
   w.move(p,Math.sin(u)*step,-Math.cos(u)*step);
  }
  for(const e of z.foes.values()){
   if(!e.hp||h.action==='evade')continue;
   const d=dist(e,p);
   if(d<e.r+.288){
    const u=bearing(e,p),step=Math.min(e.r+.288-d,5.449*dt);
    w.move(p,Math.sin(u)*step,-Math.cos(u)*step);
   }
  }
  z.tick(dt,[p]);g.elapsed+=dt;
  if(++result.steps%5===0)w.tick(dt*5,p);
 }
}
function wait(fn,seconds=6,label='input ready'){
 for(let i=0;i<hz*seconds;i++){if(fn())return;tick();}
 throw Error('Timed out waiting for '+label);
}
function ready(){wait(()=>!h.action&&!h.stun);}
function upgrade(){
 ready();wait(()=>h.safe,6,'safe for book');
 const c=b.city;c.weapon=build;
 const early=[['red','riposte','invictus','momentum'],['red','harrier','brine','covenant'],['red','momentum','invictus','riposte'],[]][build];
 for(const key of [...early,'red','flock','first','revenant','invictus','hearth','night','harrier','ravenous','brine','riposte','frost','mercy','reprisal','momentum','covenant']){
  if(!freePoints(c))break;
  if(!c.skills.includes(key))learn(c,key);
 }
 for(const slot of equipment){
  const best=c.items.filter(i=>blueprint[i.design].slot===slot).sort((a,b)=>rating(b)-rating(a))[0];
  if(best&&best.id!==wearer(c,slot).id)equip(c,best.id);
 }
 c.weapon=build;
 assert.ok(act('load',{load:makeLoadout(c)}).ok);
}
// Use a walkable line if possible. Resolve an obstructed leg via short
// orthogonal movement samples. Every resulting step still goes through move().
function line(a,t){
 const m={...a},n=Math.ceil(dist(a,t)/.139);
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
function stride(to,speed){
 const yaw=bearing(p,to),delta=Math.min(dist(p,to),speed*dt);
 w.move(p,delta*Math.sin(yaw),-delta*Math.cos(yaw));
}
const whereDevice=(room,type,index=0)=>[...w.devices.values()].find(d=>d.room===room&&d.type===type&&d.index===index);
function currentFoes(){
 const goals=[...z.foes.values()].filter(e=>e.hp>0&&!e.dormant&&z.groups.get(e.home)?.away<.2);
 return goals.sort((a,b)=>dist(a,p)-dist(b,p)+(a.shield?100:a.kind==='choir'?-100:0)-(b.shield?100:b.kind==='choir'?-100:0));
}
function fight(){
 let foes=currentFoes();
 if(!foes.length)return;
 const start=z.time,aim={r:.319,retarget:0};
 trace('fight',foes.map(e=>e.kind),fmt(p));
 while(foes.length){
  if(z.time-start>128)throw Error('Combat stalled');
  const target=foes[0],boss=foes.find(e=>e.boss),d=dist(p,target);
  const q=boss?roomById(z.route,boss.home):null;
  const attack=boss?.attack,s=boss?z.states[boss.home]||{}:{};
  const danger=foes.find(e=>{
   const a=e.attack;if(!a)return false;
   if(a.type==='peal'&&s.bellUntil>z.time&&dist(p,q)<2.79)return false;
   if(a.t<a.wind)return a.wind-a.t<.176&&insideAttack(a,p);
   return ['hands','wave'].includes(a.type)&&insideAttack(a,p,.451);
  })||z.shots.find(s=>s.kind==='spell'&&dist(p,s)<1.4);
  const rope=attack?.type==='peal'&&!(s.bellUntil>z.time)&&!(s.cool>z.time),flood=s.water;
  const fixture=q&&(rope?whereDevice(q.id,'rope'):flood?whereDevice(q.id,'drain',s.shining||0):null);
  // After a fall, deliberately lead the executioner across a lit plate.
  const lure=result.falls&&boss?.kind==='executioner'&&!boss.stun&&
    [0,1,2].map(i=>whereDevice(q.id,'plate',i)).filter(o=>!(s.cooldown?.[o.index]>z.time)).sort((a,b)=>dist(p,a)-dist(p,b))[0];
  const goal=fixture||attack?.type==='peal'&&q||lure;
  const visible=w.sight({...p,y:p.y+1.365},{...target,y:target.y+target.height*.561},.035)>.99;
  p.yaw=bearing(p,target);
  p.pitch=Math.atan2(target.y+target.height*.604-p.y-1.365+.00071*d*d,d);
  if(args.includes('--verbose')&&result.steps%Math.floor(hz*.25)===0){
   console.log(z.time.toFixed(2),target.kind,fmt(target),fmt(target.via),target.hp,visible?'LOS':'blocked',target.attack?.key||'-',fmt(p),Math.round(h.stamina),h.action|| (h.drawing?h.drawTime.toFixed(2):'-'),danger?.kind||'-',result.shots);
  }
  const swingRange=[1.826,11.827,2.433,24][build]+target.r;
  const close=build===0||build===2;
  const touch=d<swingRange&&visible;
  const melee=danger?.attack&&['line','arc'].includes(danger.attack.type);
  const canGuard=danger&&(melee&&close||danger.kind==='spell'&&(build===0||build===1));
  if(h.action!=='evade'&&h.action!=='turn'){
   if(goal&&dist(goal,p)>(fixture?fixture.reach-.28:lure?.28:1.987))stride(goal,h.drawing?2.327:4.465);
   else if(!goal&&build!==3&&!touch){
    Object.assign(aim,{x:p.x,z:p.z,y:p.y,retarget:Math.max(0,aim.retarget-dt)});
    const angle=flank(w,aim,target,z.groups.get(target.home).where);
    const dest=angle===null?target:{x:p.x+Math.sin(angle),z:p.z-Math.cos(angle)};
    const speed=h.action==='attack'?build===2?1.117:1.708:h.guard?2.162:4.172;
    stride(dest,speed);
   }else if(!goal&&!visible){
    const yaw=q?bearing(p,q):p.yaw+.903;
    stride({x:p.x+Math.sin(yaw),z:p.z-Math.cos(yaw)},2.284);
   }else if(!goal&&!close&&d<2.967){
    const yaw=q&&dist(p,q)>9?bearing(p,q):p.yaw+Math.PI;
    stride({x:p.x+Math.sin(yaw),z:p.z-Math.cos(yaw)},1.738);
   }else if(!goal&&d>15.224)stride(target,2.047);
  }
  if(canGuard&&!h.action&&(h.stamina>7||h.guard)){
   p.yaw=bearing(p,danger);
   if(!h.guard)act('guard');
  }else{
   if(h.guard)act('guardEnd');
   if(danger&&!h.action&&h.dash<=0&&h.stamina>=h.stats.roll+7)act('evade',{yaw:p.yaw+1.572});
  }
  if(!h.action&&!h.guard){
   if(fixture&&dist(fixture,p)<fixture.reach-.12){
    if(h.drawing)act('loose',{cancel:true});
    if(act('use',{id:fixture.id}).ok)result.devices++;
   }else if(h.drawing&&h.drawTime>1&&visible){
    if(act('loose').ok)result.shots++;
   }else if(!h.drawing&&!h.stun){
    if(h.hp<h.stats.hp*.47&&h.flasks)act('flask');
    else if(!fixture&&build!==3&&touch){
      const budget=[.523,.338,.756,0][build];
      const risk=foes.some(e=>e.attack&&e.attack.wind>e.attack.t&&e.attack.wind-e.attack.t<budget&&insideAttack(e.attack,p));
      if(h.opportunity||!risk&&h.stamina>=(build===2?23:build===1&&!h.panes?15:12))act('press');
    }else if(h.stamina>=13&&!fixture&&build===3)act('press');
   }
  }
  tick();foes=currentFoes();
 }
 act('break');ready();
}
function walk(to,radius=.285,speed=4.629,crossing=false){
 let plan=[],last=0;
 for(let j=0;j<60*hz;j++){
  if(!crossing&&currentFoes().length){fight();plan=[];}
  if(dist(p,to)<=radius)return;
  if(!plan.length||++last>hz*6){plan=path(to,radius);last=0;}
  const goal=plan[0];p.yaw=bearing(p,goal);p.pitch=-.117;
  stride(goal,h.carry?Math.min(speed,2.61):speed);tick();
  if(dist(p,goal)<.071)plan.shift();
 }
 throw Error('Walk stalled toward '+fmt(to));
}
function operate(o){
 assert.ok(o);
 trace('device',o.id);
 if(o.type==='chime')walk({...o,z:o.z+1.552},.243);
 else if(dist(p,o)>o.reach-.249)walk(o,o.reach-.462);
 p.yaw=bearing(p,o);p.pitch=-.25;ready();
 if(o.type==='anvil')wait(()=>heatOK(z.time));
 if(o.type==='wheel')wait(()=>!jetOpen(z.time,o.index)&&!jetOpen(z.time+.587,o.index)&&!jetOpen(z.time+.279,o.index));
 if(o.type==='font')wait(()=>h.safe);
 const r=act('use',{id:o.id});assert.ok(r.ok,o.id+' · '+r.reason);
 ready();result.devices++;
}
function solve(q){
 const item=(type,i=0)=>whereDevice(q.id,type,i),op=(type,i=0)=>operate(item(type,i));
 const solved=()=>z.route.solved[q.kind]?.complete;
 switch(q.kind){
 case 'sluice':
   for(let i=0;i<3;i++)for(let j=0;j<2;j++)op('wheel',i);
   break;
 case 'prism':
   for(let i=0;i<2;i++)for(let k=0;k<prismGoal(q,i);k++)op('mirror',i);
   break;
 case 'escort':
   op('soul');
   walk(item('light'),1.133,3.03);wait(solved,7,'soul');
   break;
 case 'hammer':
   op('hammer');p.yaw=0;act('evade',{yaw:Math.PI});
   ready();walk(pos(q.x+1.097,q.z+5.192,q.y),.18);wait(solved,4,'hammer');
   break;
 case 'anvil':
   for(let i=0;i<3;i++)op('anvil');
   break;
 case 'ladle':
   op('pot');
   for(let i=2;i>=0;i--){
    const z0=q.z+grateOffsets[i];
    if(p.z>z0+1.29)walk(pos(q.x,z0+1.292,q.y),.164);
    wait(()=>!grateHot(z.time,i)&&!grateHot(z.time+.99,i)&&!grateHot(z.time+.48,i));
    walk(pos(q.x,z0-1.213,q.y),.073);
   }
   op('mould');break;
 case 'chimes':
   for(let n=1;n<=3;n++)op('chime',bars(q).indexOf(n));
   break;
 case 'rest':op('font');result.rests++;return;
 case 'treasury':op('cache');return;
 default:return;
 }
 assert.ok(solved(),'Did not solve '+q.kind);
}
function chamber(q){
 const r=z.route;
 trace('chamber',q.id,q.kind,q.shape,fmt(p));
 if(q.kind==='guardian'){
  if(!r.victory){if(!currentFoes().length)walk(pos(q.x,q.z+4.659,q.y),1.7);fight();}
  assert.ok(r.victory);walk(pos(q.x,q.z+2.891,q.y),1.29);return;
 }
 walk(pos(q.x,q.z+1.311,q.y),.992);
 fight();
 if(!r.cleared.includes(q.id)||q.kind==='rest')solve(q);
 assert.ok(r.cleared.includes(q.id),'Uncleared '+q.id);
 upgrade();tick(Math.ceil(.324*hz));
}
function dungeon(key){
 const r=z.route;
 chamber(roomById(r,r.checkpoint));
 for(let loop=0;loop<65;loop++){
  const a=roomAt(r,p);
  assert.ok(a,'Outside rooms');
  const target=r.layout.rooms.find(q=>!r.cleared.includes(q.id));
  if(!target)break;
  const plan=trail(r,a.id,target.id);assert.ok(plan);
  const next=roomById(r,plan.next);assert.ok(next,'No progress at '+a.id);
  trace('leg',a.id,next.id);
  const {p:near,u:far}=passagePoints(a,next);
  walk(near,.14);
  const offset=next.kind==='guardian'?3.049:.534;
  walk({x:far.x+Math.sign(next.x-a.x)*offset,y:far.y,z:far.z+Math.sign(next.z-a.z)*offset},.131,4.621,true);
  fight();chamber(next);
 }
 assert.equal(r.cleared.length,r.layout.rooms.length);
 assert.ok(r.victory);
 result.rooms+=r.cleared.length;
 console.log(routes[key].dungeon,r.cleared.length,'rooms',b.city.xp,'XP',b.city.items.length,'pieces',Math.round(g.elapsed),'seconds');
}
function visitMarket(key,side){
 for(let i=0;i<2;i++){
  const chest=w.devices.get('chest-'+key+i);
  walk(pos(chest.x,chest.z+1.561),.061);operate(chest);
  const order=build===0?[0,1,2,3]:build===2?[2,3,1,0]:[3,1,0,2];
  const index=order[(key==='quay'?0:2)+i];
  walk(pos((35.854+index*4.272)*side,1.724),.214);
  assert.ok(b.takeLegend(p,{key,index}).ok);
 }
 upgrade();
}
try{
 enter('bell');upgrade();fight();assert.ok(b.city.watch);upgrade();
 for(const key of (args.includes('--red')?['ward','quay','spire']:['quay','ward','spire'])){
  const side=routes[key].side;
  if(side){
   walk(pos(18.157*side,0));walk(pos(18.157*side,-14.733));
   walk(pos(42.276*side,-14.733));fight();upgrade();
   assert.ok(b.city.districts[key].captain);
   walk(pos(42.276*side,0));walk(pos(49.744*side,.064));
  }else walk(pos(0,-8.796));
  const r=b.city.routes[key]=expedition(key,seed);r.id=key+'-'+seed;
  const trip=await b.depart(p,{key});assert.ok(trip.ok,trip.reason);
  enter('route:'+key,trip.data.dest);
  for(let attempt=0;;attempt++){
   try{dungeon(key);break;}
   catch(error){
    if(!(error instanceof Fall)||attempt>1||args.includes('--one-life'))throw error;
    const progress=()=>JSON.stringify([r.id,r.cleared,r.solved,r.checkpoint,r.claimed,b.city.xp,b.city.items,g.s.receipts]);
    const before=progress();
    assert.equal(act('rise').ok,false);
    for(let i=0;i<7*hz;i++){z.tick(dt,[p]);g.elapsed+=dt;result.steps++;}
    const respawn=act('rise');assert.ok(respawn.ok);
    Object.assign(p,respawn.data);
    assert.ok(w.safe(p)&&h.hp===h.stats.hp);assert.equal(progress(),before);
    console.log('Returned to',r.checkpoint,r.cleared.length,'rooms kept',b.city.xp,'XP');
    tick(hz);
   }
  }
  const original=b.city;
  // Close and reopen the save between expeditions. A completed route should
  // come back with the same identities, equipment and claimed rewards.
  g.s=unpack(pack(g.s,result.rewards));
  assert.deepEqual(b.city,original);
  enter('bell',cityExit(key));assert.ok(b.city.districts[key].done);
  if(side){visitMarket(key,side);walk(pos(0,0));}
 }
 assert.equal(result.rooms,49);assert.equal(b.city.market.length,4);
 assert.ok(b.city.districts.spire.done);
 result.time=Math.round(g.elapsed);result.xp=b.city.xp;result.pieces=b.city.items.length;
 console.log(JSON.stringify(result));
}catch(error){
 console.error(JSON.stringify(where()));throw error;
}finally{if(w)g.travel.drop(w.id);}
