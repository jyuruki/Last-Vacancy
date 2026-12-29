import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {bearing,dist,clamp} from '../src/bay/math.js';
import {ensureKnight,makeLoadout,forge,receiveGear,equip} from '../src/bay/bell-data.js';
import {expedition,recordClear,bossRoom,roomById} from '../src/bay/bell-routes.js';
import {evadeTime,evadeStep} from '../src/bay/bell-evade.js';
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

import {stepToGrip,gripPose,contact} from '../src/bay/bell-contact.js';
test('Physical devices require sight, release on disconnect, and prevent overlapping turns',()=>{
 const {z,h,city,actors,actor,find,tick,act}=arena('quay','prism');
 const left=find('mirror',0),right=find('mirror',1);
 const guest={...actor,id:'guest'};
 const aim=o=>({x:o.x,y:o.y,z:o.z+1.931});
 Object.assign(actor,aim(left));Object.assign(guest,aim(left));
 actors.push(guest);z.visit(guest,makeLoadout(city));
 const hidden=z.w.sight;z.w.sight=()=>.51;
 assert.equal(act('use',{id:left.id}).ok,false);
 z.w.sight=hidden;
 assert.equal(z.command(guest,{type:'use',id:left.id}).ok,true);
 assert.match(act('use',{id:left.id}).reason,/companion/);
 assert.equal(h.action,'');
 Object.assign(actor,aim(right));
 assert.equal(act('use',{id:right.id}).ok,true);
 actors.pop();tick(1);
 assert.deepEqual(z.route.solved.prism.mirrors,[0,1]);
 Object.assign(actor,aim(left));assert.equal(act('use',{id:left.id}).ok,true);
 tick(1);assert.deepEqual(z.route.solved.prism.mirrors,[1,1]);
});
for(const hz of [30,60])test('Step, turn, contact and release at '+hz+' Hz',()=>{
 const {actor,z,find,h}=arena('quay','sluice'),o=find('wheel');
 const pose={id:actor.id,channel:o.id,action:'turn',progress:0};
 Object.assign(actor,{x:o.x,z:o.z+2.622,walk:0,phase:0,vy:0,vx:3});
 assert.equal(contact({world:z.w},pose),o);
 const dt=1/hz;
 for(let t=0;t<.41;t+=dt){
  const old=actor.z;pose.progress=t/.839;
  stepToGrip(z.w,actor,pose,o,dt);
  assert.ok(Math.abs(actor.z-old)<=6*dt&&actor.vx===0);
 }
 assert.ok(Math.abs(dist(actor,o)-.93)<.001);
 const palm=[-.23,1.054,.039],other=[.263,1.082,.107];
 for(const angle of [0,1.1,2.2]){
  o.spin=angle;
  const {hands,yaw}=gripPose(actor,pose,o,palm,other);
  assert.equal(yaw,0);
  assert.ok(Math.abs(hands[0][0]+.541*Math.cos(angle))<1e-5);
  assert.ok(Math.abs(hands[0][1]-1.171-.541*Math.sin(angle))<1e-5);
  assert.ok(Math.abs(hands[1][1]+hands[0][1]-2.342)<1e-5);
 }
 pose.progress=1;
 assert.deepEqual(gripPose(actor,pose,o,palm,other).hands,[palm,other]);
});

test('A sleeping carrier releases brass and a half-completed lift cannot finish on resume',()=>{
 const {z,h,actor,find,tick,use,act,city,actors}=arena('ward','ladle');
 h.invincible=30;assert.ok(use('pot',0,.183).ok);
 assert.equal(h.action,'take');
 actor.away=true;tick(.29);
 assert.equal(h.action,'');actor.away=false;tick(1);
 assert.equal(h.carry,'');
 assert.ok(use('pot').ok);assert.ok(h.carry);actor.away=true;tick(.043);
 assert.equal(h.carry,'');
 const partner={...actor,id:'other',away:false};actors.push(partner);
 const other=z.visit(partner,makeLoadout(city));
 assert.equal(z.command(partner,{type:'use',id:find('pot').id}).ok,true);
 tick(.931);assert.ok(other.carry);
 actor.away=false;tick(.1);
 assert.equal(act('use',{id:find('pot').id}).ok,false);
 assert.equal(h.carry,'');assert.ok(other.carry);
});
test('Passing players cannot divert a soul, but the procession survives a guide leaving',()=>{
 const {z,h,actor,actors,city,find,q,tick,use}=arena('quay','escort');
 h.invincible=45;assert.ok(use('soul').ok);
 const soul=z.states[q.id].soul;
 const visitor={...actor,id:'other',x:soul.x,z:soul.z-.172};actors.push(visitor);
 const other=z.visit(visitor,makeLoadout(city));other.invincible=45;
 actor.z=soul.z-2.241;const before=soul.z;tick(.24);
 assert.ok(soul.z<before-.36);assert.equal(soul.guide,h.id);
 actor.away=true;visitor.z=soul.z-2.723;tick(.217);
 assert.equal(soul.guide,other.id);assert.equal(z.states[q.id].soul,soul);
});

test('Long range arrows retain the bow at release after a quick swap without publishing gear stats',()=>{
 const {z,h,city,actor,act,tick}=arena(),[e,c]=z.foes.values();
 const bow=forge('bow-2',3,'glass-flight');bow.sockets[0]='ember';
 receiveGear(city,bow);equip(city,bow.id);city.weapon=3;h.safe=true;z.visit(actor,makeLoadout(city));
 e.x=0;e.z=actor.z-22.51;e.hp=e.max=1000;e.speed=0;c.x=6;c.delay=e.delay=20;
 assert.ok(act('press').ok);tick(1.06);
 const original=h.stats.dmg;
 assert.ok(act('loose').ok);assert.equal(z.shots.length,1);
 assert.equal(z.state().shots[0].stats,undefined);
 assert.ok(!JSON.stringify(z.state().shots).includes('ember'));tick(.459);
 assert.ok(act('swap',{slot:0}).ok);assert.notEqual(h.stats.dmg,original);
 assert.equal(e.hp,1000);tick(.162);
 assert.ok(e.hp<1000-72*original&&e.hp>1000-74*original);
 assert.ok(e.burn>2);assert.equal(h.stats.runes.ember,undefined);
});
test('A captured spell primes one Reprisal and a distant miss cannot steal it',()=>{
 const {z,h,city,actor,act,tick,events}=arena(),[e,c]=z.foes.values();
 city.skills=['reprisal'];city.weapon=1;h.safe=true;z.visit(actor,makeLoadout(city));
 e.x=actor.x;e.z=actor.z-1.8;e.hp=e.max=500;e.speed=c.speed=0;c.x=actor.x;c.z=actor.z-8;
 h.invincible=0;e.delay=c.delay=12;
 assert.ok(act('guard').ok);z.hurt(h,c,21,'spell',c);act('guardEnd');
 assert.equal(h.panes,1);assert.ok(h.charged);
 actor.yaw=Math.PI;act('press');tick(.846);assert.ok(h.charged);
 actor.yaw=0;act('press');tick(.882);assert.equal(h.charged,0);
 act('press');tick(.934);
 assert.equal(events.filter(e=>e.kind==='shock').length,1);assert.ok(e.hp<400);
});

test('an arrow tapped during the end of nocking retains the release direction through recovery',()=>{
 const {z,h,actor,act,tick}=arena();
 for(const e of z.foes.values())e.delay=10;
 act('swap',{slot:3});act('guard');tick(.34);
 assert.equal(h.action,'nock');act('press');
 actor.yaw=1.26;actor.pitch=.237;
 assert.equal(act('loose').ok,true);
 actor.yaw=-.43;actor.pitch=-.17;actor.x+=.4;
 tick(.167);
 assert.equal(z.shots.length,1);assert.equal(h.drawing,false);
 assert.equal(h.p,actor);assert.equal(h.p.yaw,-.43);
 assert.equal(z.shots[0].yaw,1.26);assert.ok(z.shots[0].vy>0);
});

test('a delayed bow cancellation cannot eat a pending sword follow-up',()=>{
 const {z,h,act,tick}=arena();
 for(const e of z.foes.values())e.delay=10;
 act('press');tick(.32);
 act('press');assert.equal(h.pending.type,'press');
 act('loose',{cancel:true});tick(.2);
 assert.equal(h.swing,2);assert.equal(h.action,'attack');
});

for(const slot of [0,2])test('a short guard tap completes one timed '+(slot?'brace':'parry')+' with the same window as the HUD',()=>{
 for(const hz of [30,60,120]){
  const {z,h,actor,act}=arena();
  const e=[...z.foes.values()][0];actor.yaw=bearing(actor,e);h.invincible=0;
  if(slot)act('swap',{slot});
  act('guard');z.tickHero(h,1/hz);
  act('guardEnd',{tap:true});assert.equal(packetHero(h).parry,true);
  const span=slot?.31:.278;
  while(h.guardTime+1/hz<span)z.tickHero(h,1/hz);
  assert.equal(packetHero(h).parry,true);
  z.hurt(h,e,22);assert.equal(h.opportunity,slot?'counter':'riposte');
  assert.equal(packetHero(h).opening,1);
  const stamina=h.stamina;
  z.tickHero(h,1/hz);assert.equal(h.guard,false);assert.equal(packetHero(h).parry,false);
  assert.equal(act('press').ok,true);assert.equal(h.stamina,stamina);
 }
});

test('a cancelled touch drops the guard. Repeating taps cannot refresh the same parry window',()=>{
 const {z,h,actor,act}=arena(),e=[...z.foes.values()][0];
 actor.yaw=bearing(actor,e);h.invincible=0;
 act('guard');act('guardEnd',{tap:false});assert.equal(h.guard,false);
 act('guard');assert.ok(h.guard);assert.ok(!packetHero(h).parry);
 act('guardEnd',{tap:true});assert.equal(h.guard,false);
 z.tickHero(h,.45);act('guard');act('guardEnd',{tap:true});z.tickHero(h,.16);
 act('guard');z.tickHero(h,.121);assert.equal(h.guard,true);assert.equal(packetHero(h).parry,false);
 const hp=h.hp;z.hurt(h,e,21);assert.ok(h.hp<hp);assert.equal(h.opportunity,'');
});

test('the guard cue is tied to an oncoming blade with a clear path and a ready defender',async()=>{
 const {guardCue}=await import('../src/bay/bell-guard.js');
 const p={x:0,y:0,z:0,yaw:0},h={slot:0,stamina:40},w={sight:()=>1};
 const e={x:0,y:0,z:-2};
 const a=e.attack={type:'arc',yaw:Math.PI,x:0,z:-2,r:2.44,w:.823,wind:.912,t:.68};
 const cue=()=>guardCue(w,p,h,[e]);
 assert.equal(cue(),true);a.t=.627;assert.equal(cue(),false);
 h.slot=2;assert.equal(cue(),true);
 p.yaw=Math.PI;assert.equal(cue(),false);
 p.yaw=0;a.type='cast';assert.equal(cue(),false);
 a.type='line';a.started=true;assert.equal(cue(),false);
 a.started=false;w.sight=()=>.73;assert.equal(cue(),false);
 w.sight=()=>1;h.guard=true;assert.equal(cue(),false);
 h.guard=false;h.rearm=true;assert.equal(cue(),false);
 h.rearm=false;p.x=3;assert.equal(cue(),false);
});

for(const hz of [30,60])test('A flask is spent exactly at the sip, including when struck or healed by a friend at '+hz+' Hz',()=>{
 for(const mode of ['before','after','heal','hearth','far','alone']){
  const {actor,city,z,h,events,messages,act}=arena();
  assert.equal(act('flask').ok,false);
  const friend=z.visit({...actor,id:'helper',x:actor.x+.942},makeLoadout(city));
  if(mode==='hearth'||mode==='far'){
   const has=h.stats.has;h.stats.has=key=>key==='hearth'||has(key);
   friend.hp=13;
   if(mode==='far')friend.p.y=actor.y+6.1;
  }
  h.invincible=0;h.hp=23;
  assert.ok(act('flask').ok);assert.ok(!act('flask').ok);
  const advance=()=>z.tickHero(h,1/hz);
  while(h.t+1/hz<h.duration*h.contact)advance();
  assert.equal(h.hp,23);assert.equal(h.flasks,3);
  const hit=()=>z.hurt(h,friend.p,7);
  if(mode==='before')hit();
  if(['heal','hearth','far'].includes(mode))z.restore(h,h.stats.hp);
  advance();
  const spent=['alone','after','hearth'].includes(mode);
  assert.equal(h.flasks,spent?2:3,mode);
  if(mode==='after')hit();
  if(!spent&&mode!=='before')assert.ok(messages.at(-1).includes('kept'));
  if(mode==='hearth')assert.equal(friend.hp,40);
  if(mode==='far')assert.equal(friend.hp,13);
  for(let i=0;i<hz;i++)advance();
  assert.equal(h.action,'');
  assert.equal(h.flasks,spent?2:3);
  if(mode==='before')assert.ok(h.hp<23);
  if(mode==='alone'){
   assert.equal(h.hp,23+h.stats.flask);
   assert.deepEqual(events.filter(e=>e.kind==='heal').map(e=>[e.to,e.amount]),[[h.id,h.stats.flask]]);
  }
 }
});

import {rescueChoice,helper} from '../src/bay/bell-aid.js';

function rescueScene(){
 const a=arena(),{z,actor,city,actors}=a;
 for(const e of z.foes.values())e.delay=17;
 const patient={...actor,id:'hurt',z:actor.z-.758};
 const second={...actor,id:'second',x:.347,z:actor.z-1.314,yaw:Math.PI};
 const third={...actor,id:'third',x:1.263};
 const fallen=z.visit(patient,makeLoadout(city)),reserve=z.visit(second,makeLoadout(city));
 z.visit(third,makeLoadout(city));actors.push(patient,second,third);
 fallen.invincible=0;z.hurt(fallen,actor,501);assert.ok(fallen.down);
 return {...a,patient,second,third,fallen,reserve,assist:{type:'aid',target:patient.id}};
}

test('One rescuer at a time. Evade, damage or backgrounding gives another companion the chance to help',()=>{
 for(const how of ['evade','hit','away']){
  const {z,actor,second,reserve,assist,patient,fallen,h,tick,events,city}=rescueScene();
  assert.ok(z.command(actor,assist).ok);
  assert.equal(helper(z.state().heroes,fallen.id).id,h.id);
  assert.equal(z.command(second,assist).ok,false);
  tick(.51);
  if(how==='evade')assert.ok(z.command(actor,{type:'evade'}).ok);
  if(how==='hit'){h.invincible=0;z.hurt(h,second,6);}
  if(how==='away')actor.away=true;
  assert.ok(z.command(second,assist).ok);
  assert.equal(helper(z.heroes.values(),patient.id),reserve);
  tick(2.62);
  assert.equal(fallen.down,false);
  assert.equal(events.filter(e=>e.kind==='up').length,1);
  assert.ok(city.contributions.watch.second);
  assert.ok(!city.contributions.watch.friend);
 }
});
for(const hz of [30,60])test('A last-tick loss of contact releases aid before any reward at '+hz+' Hz',()=>{
 for(const how of ['away','leave','cover','distance','height','rise']){
  const {z,actor,actors,assist,patient,fallen,h,events,city}=rescueScene();
  assert.ok(z.command(actor,assist).ok);
  while(h.t+1/hz<h.duration*h.contact)z.tick(1/hz,actors);
  const frame=actors.map(p=>({...p}));
  if(how==='leave')frame.splice(1,1);
  if(how==='away')frame[1].away=true;
  if(how==='cover')z.w.sight=()=>.44;
  if(how==='distance')frame[1].x+=1.2;
  if(how==='height')frame[1].y+=1;
  if(how==='rise'){
   fallen.downTime=3.1;z.w.spawn={x:0,z:8.52,y:0};
   assert.ok(z.command(patient,{type:'rise'}).ok);
  }
  z.tick(1/hz,frame);
  assert.equal(h.action,'',how);assert.equal(h.subject,null);
  assert.equal(fallen.down,how!=='rise');
  assert.equal(events.filter(e=>e.kind==='up').length,0);
  assert.ok(!city.contributions.watch?.friend);
 }
});
test('The revive prompt prefers the facing target and obeys the same cover, space and availability checks',()=>{
 const {z,actor,h,actors,fallen,second,patient,third,assist}=rescueScene();
 const g={p:actor,s:{id:h.id},world:z.w,net:{actor:id=>actors.find(p=>p.id===id)}};
 const choice=()=>rescueChoice(g,packetHero(h),z.state().heroes)?.id;
 assert.equal(choice(),fallen.id);
 assert.ok(z.command(second,assist).ok);assert.equal(choice(),undefined);
 const alt=z.heroes.get(third.id);
 Object.assign(third,{x:-.672,z:actor.z-.893});alt.invincible=0;z.hurt(alt,actor,900);
 assert.equal(choice(),third.id);
 second.away=true;assert.equal(choice(),fallen.id);
 patient.space='town';third.away=true;
 assert.equal(choice(),undefined);assert.equal(z.command(actor,assist).ok,false);
 patient.space='bell';z.w.sight=()=>.25;
 assert.equal(choice(),undefined);assert.equal(z.command(actor,assist).ok,false);
});

test('holding Draw immediately after Nock or a shot survives recovery without charging early',()=>{
 for(const hz of [30,60,120])for(const follow of [false,true]){
  const {z,h,act,actor}=arena();
  for(const e of z.foes.values())e.delay=10;
  act('swap',{slot:3});
  if(follow){act('press');act('loose');}else act('guard');
  const frames=t=>{for(let i=0;i<Math.floor(hz*t);i++)z.tickHero(h,1/hz);};
  frames(.1);act('press');frames(.1);
  assert.equal(h.action,follow?'shot':'nock');
  assert.equal(packetHero(h).preparing,true);
  assert.equal(h.drawing,false);
  for(let i=0;i<hz&&h.action;i++)z.tickHero(h,1/hz);
  assert.ok(h.drawing);assert.equal(packetHero(h).preparing,undefined);
  assert.equal(packetHero(h).draw,0);
  frames(.24);assert.ok(packetHero(h).draw>0&&packetHero(h).draw<1);
  frames(follow?.86:.27);assert.equal(packetHero(h).draw,1);
  actor.yaw=-1.47;
  assert.ok(act('loose').ok);
  assert.equal(z.shots.length,follow?2:1);
  assert.equal(z.shots.at(-1).yaw,actor.yaw);
  assert.equal(z.shots.at(-1).power,1);
 }
});

test('lifting early or interrupting a buffered draw leaves the nocked arrow in hand',()=>{
 for(const type of ['loose','cancel','break']){
  const {z,h,act,tick}=arena();
  for(const e of z.foes.values())e.delay=10;
  act('swap',{slot:3});act('guard');act('press');tick(type==='loose'?.099:.317);
  act(type==='cancel'?'loose':type,{cancel:type==='cancel'});
  tick(.59);assert.ok(h.nock);assert.equal(h.drawing,false);
  assert.equal(h.pending,null);assert.equal(z.shots.length,0);
 }
});

test('the distant Cantor keeps fighting through a backstep at either captain threshold',()=>{
 for(const hz of [30,60])for(const sign of [-1,1])for(const boots of [false,true]){
  const {z,actor,h,city}=arena(),dt=1/hz;
  z.forget('watch');city.watch=true;
  const key=sign<0?'quay-captain':'ward-captain';
  const run=()=>z.tick(dt,[actor]);
  Object.assign(actor,{x:sign*26,z:-14.72,yaw:sign*Math.PI/2});
  run();assert.equal(z.groups.has(key),false);
  actor.x=sign*29.23;run();
  const g=z.groups.get(key),[captain,cantor]=g.enemies;
  captain.hp=0;cantor.delay=0;
  for(let i=0;i*dt<evadeTime;i++){
   evadeStep(z.w,actor,-actor.yaw,boots,i*dt,dt);
   run();
  }
  assert.equal(z.groupAt(actor),'');
  assert.ok(dist(cantor,actor)>10.728);
  const before=dist(cantor,actor);
  for(let i=0;i<hz;i++)run();
  assert.ok(dist(cantor,actor)<before||cantor.attack||z.shots.length);
  assert.ok(z.state().foes.some(e=>e.kind==='cantor'&&e.hp>0));
  assert.equal(g.away,0);assert.equal(h.safe,false);
  actor.x=0;actor.z=0;
  for(let i=0;i<7*hz;i++)run();
  assert.equal(z.groups.has(key),false);
  assert.equal(h.safe,true);
  assert.ok(!city.cityCleared[key]);
 }
});
