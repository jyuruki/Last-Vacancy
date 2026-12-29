import test from 'node:test';
import assert from 'node:assert/strict';
import {expedition,layoutOK,recordClear,trackEvent} from '../src/bay/bell-routes.js';
import {blank,pack,unpack,migrate,recover} from '../src/bay/save.js';
import {awardBell,ensureKnight,forge,receiveGear,equip,exchange,learn,makeLoadout,readLoadout,gearRecord,battleStats,designs} from '../src/bay/bell-data.js';

function knight(){
 const p=blank(),b=ensureKnight(p.bell);
 b.xp=199;learn(b,'red');learn(b,'night');
 const items=[forge('sword-2',3,'dawn'),forge('bow-1',2,'wood'),forge('cloak-1',1,'cove')];
 for(const item of items)assert.ok(receiveGear(b,item));
 assert.ok(exchange(b,'dawn',0,'wood',1));equip(b,'dawn');
 return p;
}
function fallback(changes,source=knight()){
 const safe=pack(source,34);
 for(const mutate of changes){
  const p=structuredClone(source);mutate(p.bell);
  const bad=pack(p,35);
  const pair=recover([bad,safe]);
  assert.equal(pair.rev,34,mutate.toString());assert.ok(pair.recovered);
  assert.equal(pair.data.id,source.id);assert.deepEqual(pair.data.bell,source.bell);
  assert.ok(recover([bad]).blocked);
 }
}
test('every design and tier recovers the seeded roll, including an exchanged socket and a missing stat cache',()=>{
 const p=knight(),b=p.bell;
 for(const d of designs)for(let tier=0;tier<4;tier++)receiveGear(b,forge(d.key,tier,'test-'+d.key+'-'+tier));
 const raw=structuredClone(p);
 for(const [i,a] of raw.bell.items.entries())if(i%2)a.stats={power:8e8};else delete a.stats;
 raw.bell.counter=1;
 const pkt=pack(raw,18),h=unpack(pkt).bell;
 assert.deepEqual(h,b);assert.equal(raw.bell.items[1].stats.power,8e8);
 assert.ok(battleStats(readLoadout(makeLoadout(h))).signature.dawn);
 assert.equal(h.items.find(i=>i.id==='dawn').sockets[0],'');
});
test('a valid checksum cannot hide lost gear, invalid talents, duplicate identities or damaged exchanges',()=>{
 fallback([
  b=>b.items=null,b=>b.items[1]=null,b=>b.items.push(b.items[2]),b=>b.items[1].design='unmade',
  b=>b.items[0].tier=3,b=>b.equipped.cuirass='dawn',b=>b.equipped.helm='missing',b=>b.equipped=[],
  b=>b.skills=['ghost'],b=>b.skills.push('night'),b=>b.skills=['red','mercy','night','frost'],
  b=>b.xp=-3,b=>b.weapon=1.4,b=>b.items[8].sockets=['','sun'],b=>b.items[9].sockets.pop(),
  b=>b.items[8].serial='known',b=>b.items[10].tier=99
 ]);
});
test('an older save can start with empty equipment and gains its starter set once',()=>{
 const p=blank();p.schema=1;delete p.bell;
 const b=migrate(p).bell;assert.deepEqual(b.items,[]);
 ensureKnight(b);ensureKnight(b);assert.equal(b.items.length,8);
});
test('malformed finds cannot change XP or a market slot and corrupt public loadouts receive the basic item',()=>{
 const p=knight(),copy=structuredClone(p);
 for(const v of [{id:'two',design:'axe-2',tier:3,sockets:['silt','']},{design:'constructor'},forge('helm-2',2,'plain-sword')]){
  assert.equal(gearRecord(v),undefined);
  assert.equal(awardBell(p,{item:v,heroXP:83}),false);assert.deepEqual(p,copy);
 }
 const packet=makeLoadout(p.bell);packet.items[0][1]=313;packet.items[3][3]=['thorn','ember'];packet.items[4][0]=['helm-1'];
 const worn=readLoadout(packet);
 assert.deepEqual([0,3,4].map(i=>worn.items[i].id),['plain-sword','plain-bow','plain-helm']);
});

function market(){
 const p=knight(),h=p.bell;
 for(const owner of ['home','friend'])for(const side of ['quay','ward'])for(let n=0;n<2;n++){
  assert.ok(awardBell(p,{chest:{owner,side,id:owner+'/'+side+n}}));
 }
 for(const owner of ['home','friend']){
  const side=owner==='home'?'quay':'ward';
  assert.ok(awardBell(p,{market:{owner,side,slot:'sword'},item:forge('sword-'+(side==='quay'?2:3),3,'gift-'+owner)}));
 }
 h.ledger.alice={keys:{ward:1,quay:2},slots:['staff']};
 h.claims['chest-quay1']={alice:true};h.contributions.watch={alice:44};
 h.districts.quay={captain:true,done:true,times:1,seed:'briar'};h.cityCleared.watch=true;h.watch=true;
 return p;
}
test('the same weapon can be earned in two different cities and both ledgers survive a round trip',async()=>{
 const {choices}=await import('../src/bay/bell-data.js');
 const p=market(),b=unpack(pack(p,15)).bell;
 assert.deepEqual(b,p.bell);
 assert.deepEqual(choices(b,'home','ward'),{keys:2,taken:['sword']});
 assert.deepEqual(choices(b,'home','quay'),{keys:1,taken:['sword']});
 assert.deepEqual(choices(b,'friend','ward'),{keys:1,taken:['sword']});
 assert.deepEqual(choices(b,'friend','quay'),{keys:2,taken:['sword']});
});
test('a mismatched legendary, third key, bogus town grant or duplicate mark cannot spend a choice',()=>{
 const p=market(),before=structuredClone(p),owner='home',side='quay';
 const claim={owner,side,slot:'axe'};
 for(const grant of [
  {market:claim},{market:claim,item:forge('axe-2',2)},{market:claim,item:forge('axe-3',3)},
  {market:claim,item:forge('sword-2',3)},{market:{...claim,slot:'sword'},item:forge('sword-2',3)},
  {heroXP:5,chest:{owner,side,id:'third'}},{chest:{owner,side,id:'home/quay0'}},
  {chest:{owner,side:'spire',id:'last'}},{cash:9,item:forge('sword-1',1)},
  {heroXP:-5,item:forge('sword-2',1)},{heroXP:17,mark:['old']}
 ]){
  assert.equal(awardBell(p,grant),false);assert.deepEqual(p,before);
 }
 assert.ok(awardBell(p,{market:claim,item:forge('axe-2',3)}));
});
test('a bank cannot reset a market by losing claims, earning a third key or replacing a ledger with a string',()=>{
 fallback([
  b=>b.market=null,b=>b.market.push(b.market[0]),b=>b.market[0].owner='elsewhere',
  b=>b.personalChests.splice(0,2),b=>b.personalChests.push(b.personalChests[0]),
  b=>b.personalChests[0].side='ward',b=>b.ledger.alice='forgot',b=>b.ledger.alice.keys.ward=3,
  b=>b.ledger.alice.slots.push('staff'),b=>b.claims['chest-quay1']=1,
  b=>b.contributions.watch.alice=-100,b=>b.districts.ward=false,b=>b.found=['key','key'],b=>b.cityId={}
 ],market());
});

function routes(){
 const p=market(),h=p.bell;
 const wet=h.routes.quay=expedition('quay','first-tide');
 const fire=h.routes.ward=expedition('ward',71235);
 const spire=h.routes.spire=expedition('spire','lantern');
 const room=(r,k)=>r.layout.rooms.find(q=>q.kind===k);
 const q=room(wet,'escort');
 wet.solved={sluice:{turns:[2,2,1]},prism:{mirrors:[3,1]},escort:{soul:{x:q.x,y:q.y,z:q.z+2}}};
 wet.layout.rooms[1].name='The original threshold';
 fire.solved={anvil:{links:2},ladle:{complete:true},hammer:{}};
 spire.solved={chimes:{bars:2}};
 for(const r of [wet,fire,spire]){
  const k=room(r,'lock').id;
  recordClear(r,k);trackEvent(r,k,'late',24);r.claimed[k]={late:true};
 }
 return p;
}
test('three saved layouts, partial rituals, claims and contributor records are kept verbatim',()=>{
 const p=routes(),before=structuredClone(p.bell.routes);
 const r=unpack(pack(p,408)).bell.routes;
 assert.deepEqual(r,before);
 assert.equal(r.quay.layout.rooms[1].name,'The original threshold');
 assert.equal(r.ward.solved.anvil.links,2);assert.equal(r.spire.solved.chimes.bars,2);
});
test('a lock cannot require its own unreachable room and a closed circuit cannot strand the bellkeeper',()=>{
 const r=expedition('spire','closed');
 r.layout.links[0].gate=r.layout.rooms[1].id;
 assert.equal(layoutOK(r),false);r.layout.links[0].gate='chimes';assert.equal(layoutOK(r),false);
 r.layout.links[0].gate='';assert.equal(layoutOK(r),true);
});
test('bad layout or progress in only one expedition selects the intact bank without regenerating any route',()=>{
 fallback([
  h=>h.routes.ward.layout.rooms[0]=null,h=>h.routes.quay.layout.rooms[0].w=99999,
  h=>h.routes.ward.layout.links[0].a='missing',h=>h.routes.ward.layout.rooms[2].neighbors.pop(),
  h=>h.routes.ward.layout.links.pop(),h=>h.routes.quay.layout.rooms[9].y='high',
  h=>h.routes.quay.layout.rooms[12].z+=.01,h=>h.routes.quay.layout.rooms[1].id=h.routes.quay.layout.rooms[0].id,
  h=>h.routes.spire.layout.rooms.at(-1).mobs=[],h=>h.routes.spire.layout.rooms[2].mobs.push('nobody'),
  h=>h.routes.spire.layout.version++,h=>h.routes.ward.layout.seed=881,
  h=>h.routes.ward.checkpoint='gone',h=>h.routes.ward.cleared=[],h=>h.routes.ward.contributions='?',
  h=>h.routes.quay.solved.sluice.turns[1]=3,h=>h.routes.quay.solved.prism.mirrors=null,
  h=>h.routes.quay.solved.escort.soul.x=999,h=>h.routes.ward.solved.anvil.links=4,
  h=>h.routes.spire.solved.chimes.bars=-1,h=>h.routes.ward.claimed={locker:[]},
  h=>h.routes.ward.victory=true,h=>h.routes.ward.chests=[h.routes.ward.checkpoint]
 ],routes());
});
