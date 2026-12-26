import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,Household} from '../src/bay/save.js';
import {fieldManifest,ticketKey,tripResult,verifiesTrip} from '../src/bay/settlement.js';
import {reserveTrip,freshPlan,creditTrip,settleTrip} from '../src/bay/survival-data.js';
import {Party} from '../src/bay/net.js';
import {installMotel} from '../src/bay/motel.js';

const visitor=()=>{
 const s=blank(),store={data:s,tail:Promise.resolve(),rev:4,durable:4,
   async save(){this.durable=++this.rev;return true;},reward:Household.prototype.reward};
 const g={s,store,save:store.save.bind(store),systems:[],factories:{}};
 g.net=new Party(g);g.net.active=true;g.net.guest=true;
 installMotel(g);
 const t=reserveTrip(s,freshPlan('Motel',false,'view'),'channel-'+s.id);
 s.supply.ammo.pistol=71;s.supply.grenade=2;
 Object.assign(t,{cash:27,cleared:1,xp:22,kills:5,spent:{ammo:{pistol:7},grenade:1},mastery:{SMG:4,Knife:1}});
 const key=ticketKey(t);
 s.lv.pending=tripResult(t);
 return {s,g,store,t,key};
};
test('the host learns only the two equipped guns and the supplies that fit',()=>{
 const p=blank();p.guns.push('SMG','Carbine','Magnum','Coach');p.loadout.push('SMG');
 p.supply={aid:12,vest:7,grenade:6,Overdrive:23,'Cold front':1,'Live wire':2,ammo:{pistol:500,rifle:99,heavy:213,cell:10}};
 p.tuning={Pistol:3,Carbine:1,SMG:1};p.sights={Pistol:'Holographic',Coach:'Magnified'};
 p.power='Cold front';p.supply.ammo.pistol=362;
 const send=fieldManifest(p);
 assert.deepEqual(send,{loadout:['Pistol','SMG'],ammo:{pistol:288},stock:[2,1,3,1],power:'Cold front',
   tune:[3,1],sights:['Holographic','Iron'],finish:[undefined,undefined]});
 assert.equal(p.supply.ammo.pistol,362);
 assert.deepEqual(fieldManifest({...p,loadout:['Unowned','Other']}).loadout,['Pistol']);
});
test('old, malformed and unrelated settlement data cannot replace the current trip',async()=>{
 const {t,key,g,s}=visitor();
 const valid=tripResult(t);
 assert.ok(verifiesTrip(valid,t,s.id));
 assert.equal(valid.guns,undefined);assert.equal(valid.stock,undefined);assert.equal(valid.cards,undefined);
 for(const bad of [{run:'wrong'}, {plan:{...t.plan,venue:'Ferry'}}, {spent:{ammo:{shell:400}}},
    {spent:{ammo:{pistol:-4}}},{spent:{ammo:{},unknown:2}},{cash:1.5},{xp:-3},{kills:Infinity},
    {parts:{toString:7}},{mastery:{constructor:12}},{found:[1]},{trophies:'The Other'}]){
   assert.equal(await g.net.redeem(key,{kind:'trip',t:{...valid,...bad}}),false);
 }
 assert.equal(s.cash,95);assert.deepEqual(s.receipts,{});
 assert.equal(s.lv.pending.cash,27);
});
test('a receipt delivered twice and a recovered local checkpoint share one credit and supply debit',async()=>{
 const {g,s,key,store,t}=visitor();
 const body={kind:'trip',t:tripResult(t),reason:'Crew down'};
 const checks=await Promise.all([g.net.redeem(key,body),g.net.redeem(key,body),settleTrip(store,t,'Recovered')]);
 assert.ok(checks.every(Boolean));
 assert.equal(s.cash,122);assert.equal(s.supply.ammo.pistol,64);assert.equal(s.supply.grenade,1);
 assert.equal(s.lv.kills,5);assert.equal(s.lv.pending,null);
 assert.equal(s.reports.length,1);assert.equal(Object.keys(s.receipts).length,1);
 const other=reserveTrip(s,freshPlan(),'another');
 s.lv.pending=other;assert.ok(await g.net.redeem(key,body));assert.equal(s.lv.pending,other);
 creditTrip(s,{...t,run:'different'});assert.equal(s.lv.pending,other);
});
test('host queues a private immutable report before dispatch and retains it until the correct ack',async()=>{
 const {s,t,key}=visitor(),out=[],host=blank();let complete;
 const g={s:host,save:()=>new Promise(ok=>{complete=ok;})};
 const n=g.net=new Party(g);n.active=true;n.members.set(s.id,{id:s.id});
 n.send=m=>out.push(m);
 const body={kind:'trip',t:tripResult(t),reason:'Crew down'};
 const delivered=n.deliver(s.id,key,body);
 body.t.cash=51;
 assert.equal(out.length,0);assert.equal(host.outbox[key].body.t.cash,27);
 complete(true);assert.ok(await delivered);
 assert.equal(out.length,1);assert.equal(out[0].key,key);assert.equal(out[0].to,s.id);
 assert.equal(out[0].body.t.cash,27);
 n.receive({type:'ack',from:'other',key});assert.ok(host.outbox[key]);
 n.receive({type:'ack',from:s.id,key});assert.equal(host.outbox[key],undefined);
});
test('a full store postpones payment acknowledgement until the same revision is safe',async()=>{
 const {g,s,key,store,t}=visitor();
 const body={kind:'trip',t:tripResult(t)};
 const save=store.save;
 store.save=async function(){this.rev++;return false;};
 assert.equal(await g.net.redeem(key,body),false);
 assert.equal(s.cash,122);assert.equal(s.reports.length,1);
 store.save=save;
 assert.ok(await g.net.redeem(key,body));assert.equal(s.cash,122);assert.equal(s.reports.length,1);
});
