import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {bearing,dist,clamp} from '../src/bay/math.js';
import {ensureKnight,makeLoadout,forge,receiveGear,equip} from '../src/bay/bell-data.js';
import {expedition,recordClear,bossRoom,roomById} from '../src/bay/bell-routes.js';
import {BellArena,packetHero} from '../src/bay/bell-fight.js';
import {routeFixtures,jetOpen,heatOK,prismGoal,bars} from '../src/bay/bell-rituals.js';
import {insideAttack,regionAttack} from '../src/bay/bell-foes.js';

function arena(key='',kind='',seed=38){
 const city=ensureKnight(blank().bell),r=key?city.routes[key]=expedition(key,seed):null;
 const q=r?.layout.rooms.find(q=>q.kind===kind);
 const w={id:key?'route:'+key:'bell',devices:key?routeFixtures(r):new Map(),safe:()=>true,sight:()=>1,ground:()=>q?.y||0,move:(p,dx,dz)=>{p.x+=dx;p.z+=dz;return false;}};
 const actor={id:'friend',space:w.id,x:q?.x||0,y:q?.y||0,z:(q?.z||0)+4.4,yaw:0,pitch:0};
 const events=[],messages=[];
 const io={effect:(s,e)=>events.push(e),hint:(id,t)=>messages.push(t),save:()=>{},respawn:(h,p)=>Object.assign(h.p,p),
  clear:(z,g)=>{if(r)recordClear(r,g.key);else city.cityCleared[g.key]=true;}};
 const z=new BellArena(w,city,io),h=z.visit(actor,makeLoadout(city)),actors=[actor];
 function tick(t){for(let i=0;i<Math.round(t*60);i++)z.tick(1/60,actors);}
 const act=(type,options={})=>z.command(actor,{type,...options});
 const find=(type,i=0)=>[...w.devices.values()].find(a=>a.type===type&&a.index===i&&a.room===q.id);
 const use=(type,i=0,wait=1.13)=>{
  const o=find(type,i);assert.ok(o,type);actor.x=o.x;actor.z=o.z+1;
  const result=act('use',{id:o.id});if(wait)tick(wait);return result;
 };
 tick(.016677);
 return {actor,actors,z,r,q,city,events,messages,tick,act,h,find,use};
}
test('Watch drills teach precise guard and riposte, a charged pane outranges the Cantor',()=>{
 const {z,actor,tick,act,h,events,city}=arena();
 const [e,c]=z.foes.values();assert.ok(e&&c);
 for(let k=0;k<300&&(!e.attack||e.attack.t<e.attack.wind-.156);k++)tick(1/60);
 assert.ok(e.attack);assert.equal(c.attack,null);
 actor.yaw=bearing(actor,e);assert.ok(act('guard').ok);tick(.268);
 assert.equal(h.opportunity,'riposte');assert.equal(h.hp,h.stats.hp);
 assert.ok(act('press').ok);tick(.651);assert.equal(e.hp,0);
 assert.ok(act('swap',{slot:1}).ok);actor.yaw=bearing(actor,c);act('guard');
 for(let k=0;k<500&&!h.panes;k++){actor.yaw=bearing(actor,c);tick(1/60);}
 assert.ok(h.panes);assert.ok(events.some(e=>e.kind==='catch'));
 actor.yaw=bearing(actor,c);act('press');tick(.69);
 assert.ok(city.cityCleared.watch);assert.equal(h.panes,0);
});
test('Brace counters are free. Late shields take chip damage. Movement and invulnerability have separate windows',()=>{
 const {z,actor,h,tick,act}=arena(),[e]=z.foes.values();h.invincible=0;e.delay=9;actor.yaw=bearing(actor,e);
 act('guard');tick(.534);z.hurt(h,e,24);assert.ok(h.hp<h.stats.hp);assert.equal(h.opportunity,'');
 act('guardEnd');tick(.487);act('swap',{slot:2});act('guard');z.hurt(h,e,24);
 assert.equal(h.opportunity,'counter');const before=h.stamina;act('press');assert.equal(h.stamina,before);
 tick(.866);act('evade',{yaw:1.2});assert.ok(h.invincible);assert.equal(h.dodgeYaw,1.2);
 tick(.386);assert.ok(!h.invincible&&h.action==='evade');tick(.137);assert.equal(h.action,'');
});
test('Full draw, cancellation, quick nock and piercing use actual projectile travel',()=>{
 const {z,actor,city,h,tick,act}=arena(),[e,c]=z.foes.values();
 const bow=forge('bow-2',3);receiveGear(city,bow);assert.ok(equip(city,bow.id));h.safe=true;z.visit(actor,makeLoadout(city));
 e.x=c.x=0;e.z=.554;c.z=-2.474;e.delay=5;
 act('press');tick(.3);act('loose',{cancel:true});assert.equal(z.shots.length,0);
 act('guard');tick(.53);assert.ok(h.nock);act('press');tick(.448);assert.equal(packetHero(h).draw,1);
 act('loose');assert.equal(z.shots[0].pierce,3);assert.equal(z.shots[0].dmg,73);
 tick(.34);assert.equal(e.hp,0);assert.equal(c.hp,0);
});
test('A downed companion may wait, be revived or return after the delay',()=>{
 const {z,actors,actor,act,h,tick,city}=arena();const p={...actor,id:'two',x:.781};
 const other=z.visit(p,makeLoadout(city));actors.push(p);
 for(const e of z.foes.values())e.delay=10;
 other.invincible=0;z.hurt(other,actor,500);assert.ok(other.down);
 assert.ok(!z.command(p,{type:'rise'}).ok);
 assert.ok(act('aid',{target:'two'}).ok);tick(2.49);
 assert.ok(other.hp>0&&!other.down);assert.ok(city.contributions.watch.friend);
 other.invincible=0;z.hurt(other,actor,500);tick(3.1);assert.ok(z.command(p,{type:'rise'}).ok);
 assert.equal(other.hp,other.stats.hp);
});
test('An empty room resets living foes and preserves solved steps and contributions',()=>{
 const {z,q,r,tick,actors,act,actor,h,use}=arena('quay','prism');
 const [e]=z.foes.values();e.delay=10;z.hit(h,e,15);
 assert.ok(use('mirror',0).ok);assert.equal(r.solved.prism.mirrors[0],1);
 actors.pop();tick(7.12);assert.ok(!z.foes.size);assert.ok(r.contributions[q.id].friend);
 actors.push(actor);z.visit(actor,makeLoadout(z.city));tick(.075);
 const next=[...z.foes.values()][0];assert.equal(next.hp,next.max);assert.equal(r.solved.prism.mirrors[0],1);
});
test('All seven rituals can be performed solo through host actions, including the physical escape ring',()=>{
 for(const [key,kinds] of [['quay',['sluice','prism','escort']],['ward',['ladle','anvil','hammer']],['spire',['chimes']]]){
  for(const kind of kinds){
   const {z,r,q,h,actor,act,find,use,tick}=arena(key,kind,kind);
   for(const e of z.foes.values())z.hit(h,e,500);
   if(kind==='prism')for(let i=0;i<2;i++)for(let j=0;j<prismGoal(q,i);j++)assert.ok(use('mirror',i).ok);
   if(kind==='sluice')for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    while(jetOpen(z.time,i)||jetOpen(z.time+.531,i))tick(.1);assert.ok(use('wheel',i).ok);
   }
   if(kind==='escort'){
    use('soul');const light=find('light');for(let j=0;j<310;j++){
     const yaw=bearing(actor,light);actor.x+=Math.sin(yaw)*.053;actor.z-=Math.cos(yaw)*.053;tick(1/60);
     if(dist(actor,light)<1)break;
    }tick(1.34);
   }
   if(kind==='anvil'){
    assert.ok(!use('anvil',0,0).ok);
    for(let i=0;i<3;i++){while(!heatOK(z.time))tick(.085);assert.ok(use('anvil').ok);}
   }
   if(kind==='ladle'){assert.ok(use('pot').ok);assert.ok(h.carry);assert.ok(!act('press').ok);assert.ok(use('mould').ok);assert.ok(!h.carry);}
   if(kind==='hammer'){use('hammer');actor.x=q.x+5;tick(1.97);}
   if(kind==='chimes')for(let i=1;i<=3;i++)assert.ok(use('chime',bars(q).indexOf(i)).ok);
   assert.ok(r.solved[kind]?.complete,kind+' ritual unsolved');assert.ok(r.cleared.includes(q.id));
  }
 }
});
test('Leviathan controls the flood. Only the shining wheel drains it and creates an opening',()=>{
 const {z,q,actor,tick,h,use,find}=arena('quay','guardian');
 const boss=[...z.foes.values()][0];
 const s=z.states[q.id]??={};
 boss.attack=regionAttack(boss,'flood',h,q);tick(2.451);
 assert.equal(s.water,1);assert.ok(!use('drain',2,0).ok);
 const prev=boss.hp;assert.ok(use('drain',0).ok);
 assert.equal(s.water,0);assert.equal(s.shining,1);assert.ok(boss.stun>0);assert.ok(boss.hp<prev);
});
test('Casting plates stun the pursuing executioner once, then cool down',()=>{
 const {z,q,actor,tick,h,use,find}=arena('ward','guardian');
 const e=[...z.foes.values()][0],plate=find('plate',0);e.delay=10;
 actor.z=plate.z+2.674;actor.x=plate.x;const hp=e.hp;tick(3.711);
 assert.ok(e.stun>0);assert.ok(z.states[q.id].cooldown[0]>z.time);
 assert.ok(e.hp<hp);const after=e.hp;tick(.828);assert.equal(e.hp,after);
});
test('Belfry shield links, choir weakness, clock hand sweep, bell cover and reflected peal',()=>{
 const {z,q,actor,tick,h,use,find}=arena('spire','guardian');
 const boss=[...z.foes.values()][0];boss.hp=boss.max*.573;boss.attack=null;tick(.121);
 assert.equal(boss.phase,2);tick(1.741);
 assert.ok(boss.shield);const old=boss.hp;z.hit(h,boss,122);assert.equal(boss.hp,old);
 const choir=[...z.foes.values()].filter(e=>e.kind==='choir');
 assert.equal(choir.length,2);for(const e of choir)z.hit(h,e,140);
 assert.ok(!boss.shield);
 const clock=regionAttack(boss,'clock',h,q);clock.t=clock.wind;
 assert.ok(insideAttack(clock,actor));clock.t+=clock.live*.186;assert.ok(!insideAttack(clock,actor));
 boss.stun=0;boss.attack=regionAttack(boss,'peal',h,q);tick(.457);
 assert.ok(use('rope').ok);actor.x=q.x;actor.z=q.z;const hp=h.hp;
 tick(3.766);assert.equal(hp,h.hp);assert.ok(boss.hp<old-200);
});
test('Queued guard released during recovery cannot stick. Cancelled draws spend no stamina',()=>{
 const {z,actor,tick,h,act}=arena();for(const e of z.foes.values())e.delay=10;
 act('press');tick(.342);act('guard');act('guardEnd');tick(.278);assert.equal(h.guard,false);
 act('swap',{slot:3});const before=h.stamina;
 act('press');tick(.947);act('loose',{cancel:true});assert.ok(!h.drawing);assert.ok(h.stamina>=before);assert.equal(z.shots.length,0);
});
