import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,pack,unpack} from '../src/bay/save.js';
import {designs,blueprint,learn,replaceSkill,freePoints,ensureKnight,wearer,receiveGear,forge,exchange,makeLoadout,readLoadout,battleStats,equip,signature,choices,awardBell} from '../src/bay/bell-data.js';
import {graph,expedition,accessible,routes,rituals,recordClear,gateOpen,roomById,bossRoom,layoutOK,trackEvent,eligible,publicCity} from '../src/bay/bell-routes.js';

test('Graph identity, connected stairs, required seals and both way detours over 160 seeds per route',()=>{
 for(const [key,d] of Object.entries(routes)){
  const layouts=new Set();
  for(let i=0;i<160;i++){
   const r=expedition(key,'trial-'+i),{rooms,links}=r.layout;
   assert.ok(layoutOK(r));assert.deepEqual(graph(key,r.seed),r.layout);
   layouts.add(links.map(l=>l.id).join('-')+rooms.map(r=>r.shape).join('/'));
   const start=r.checkpoint;
   for(const room of rooms){
    assert.ok(room.neighbors.length>0);
    assert.ok(room.neighbors.every(k=>roomById(r,k).neighbors.includes(room.id)));
    assert.ok(rooms.filter(b=>b!==room).every(b=>Math.abs(room.x-b.x)>(room.w+b.w)*.5||Math.abs(room.z-b.z)>(room.d+b.d)*.5));
   }
   for(const l of links){
    const a=roomById(r,l.a),b=roomById(r,l.b);assert.ok(a.x===b.x||a.z===b.z);
    if(a.y!==b.y)assert.ok((Math.abs(a.z-b.z)-.5*(a.d+b.d))>Math.abs(a.y-b.y)*1.51);
   }
   for(const q of rooms.filter(q=>q.kind!=='guardian'))recordClear(r,q.id);
   for(const k of d.rituals)assert.equal(rooms.filter(q=>q.kind===k).length,1);
   assert.ok(!accessible(r,start).includes(bossRoom(r).id));
   for(const q of rooms.filter(q=>rituals[q.kind])){
    assert.ok(accessible(r,start).includes(q.id));r.solved[q.kind]={complete:true};
   }
   assert.equal(accessible(r,start).length,rooms.length);
  }
  assert.ok(layouts.size>=22);
 }
});
test('Host checkpoint, finds, progress and contributor survive schema roundtrip',()=>{
 const p=blank(),h=ensureKnight(p.bell),r=h.routes.quay=expedition('quay','wetfeet');
 const q=r.layout.rooms.find(d=>d.kind==='combat'&&d.primary)||r.layout.rooms.find(d=>d.kind==='lock');
 trackEvent(r,q.id,'ghost');recordClear(r,q.id);r.solved.sluice={steps:[2,1,0]};r.claimed.cache={ghost:true};
 const clone=unpack(pack(p,19)),state=clone.bell.routes.quay;
 assert.equal(state.checkpoint,q.id);assert.ok(eligible(state,q.id,'ghost'));assert.deepEqual(state,r);
 assert.ok(!JSON.stringify(publicCity(h)).includes('ghost'));
 assert.equal(publicCity(h).routes.quay.layout.rooms.length,21);
});
test('48 knight designs, independent spend and respec, signature bound to its active item',()=>{
 assert.equal(designs.length,48);assert.equal(new Set(designs.map(o=>o.key)).size,48);
 const hero=ensureKnight(blank().bell);assert.equal(freePoints(hero),1);assert.ok(learn(hero,'night'));assert.ok(!learn(hero,'red'));assert.ok(learn(hero,'night'));assert.equal(freePoints(hero),1);
 const a=forge('sword-2',3),b=forge('axe-3',3),c=forge('boots-2',1);
 for(const i of [a,b,c])receiveGear(hero,i);
 assert.ok(exchange(hero,a.id,0,b.id,1));assert.ok(!exchange(hero,c.id,0,b.id,1));
 assert.equal(signature(a)[0],'dawn');let stats=battleStats(readLoadout(makeLoadout(hero)));
 assert.ok(!stats.signature.dawn);
 assert.ok(equip(hero,a.id));stats=battleStats(readLoadout(makeLoadout(hero)));assert.ok(stats.signature.dawn);assert.equal(stats.dmg,1+a.stats.power*.013);
 assert.ok(equip(hero,b.id));stats=battleStats(readLoadout(makeLoadout(hero)));assert.equal(stats.signature.dawn,undefined);
 assert.ok(stats.signature.sunder);
});
test('Legendary choices require earned district keys and never auto-complete a visitor’s city',()=>{
 const p=blank(),owner='host-town',side='quay',slot='sword';
 awardBell(p,{chest:{owner,side,id:'one'}});assert.equal(choices(p.bell,owner,side).keys,1);
 const body={market:{owner,side,slot},item:forge('sword-2',3)};
 assert.equal(awardBell(p,body),true);assert.equal(awardBell(p,body),false);
 awardBell(p,{chest:{owner,side,id:'two'}});
 assert.equal(awardBell(p,body),false);
 assert.equal(choices(p.bell,owner,side).keys,1);assert.equal(p.bell.watch,false);assert.equal(p.cash,95);
});

test('one learned skill can fund a different discipline in a single saved loadout',()=>{
 const s=blank(),h=ensureKnight(s.bell);
 h.xp=106;learn(h,'flock');learn(h,'mercy');
 assert.equal(freePoints(h),0);
 for(const pair of [['flock','mercy'],['flock','flock'],['unknown','red'],['mercy','constructor'],['mercy',null]])
  assert.equal(replaceSkill(h,...pair),false);
 assert.deepEqual(h.skills,['flock','mercy']);
 assert.ok(replaceSkill(h,'flock','red'));
 assert.equal(freePoints(h),0);
 assert.deepEqual(unpack(pack(s,3)).bell.skills,['red','mercy']);
 const live=readLoadout(makeLoadout(h));
 assert.ok(live.skills.includes('red')&&!live.skills.includes('flock'));
});
