import test from 'node:test';
import assert from 'node:assert/strict';
import {Household,blank,pack,recover} from '../src/bay/save.js';
import {freshPlan,reserveTrip,creditTrip,settleTrip,emergency,shootRound,reloadGun,freeClips,addSalvage,lockReason,destinations,draft,rarity,fusions} from '../src/bay/survival-data.js';
import {supplyItems,buy} from '../src/bay/economy.js';
import {setupMember,loan} from '../src/bay/trip-fight.js';
const store=p=>({data:p,rev:4,tail:Promise.resolve(),save:async function(){this.durable=++this.rev;return true;},reward:Household.prototype.reward});
const fire=(t,g,n)=>{for(let i=0;i<n;i++){if(!g.mag)reloadGun(g);assert.ok(shootRound(t,g));}};
test('Shared pistol boxes, free allowance and loan credits are independent',async()=>{
 const p=blank();p.guns.push('SMG');p.loadout.push('SMG');p.supply.ammo.pistol=35;
 const baseline=JSON.stringify(p),t=reserveTrip(p,freshPlan(),'one'),[a,b]=t.guns;
 assert.equal(JSON.stringify(p),baseline);assert.deepEqual([a.free,a.paid,b.paid],[36,18,17]);
 fire(t,a,40);fire(t,b,4);freeClips(t,1);fire(t,a,8);
 assert.equal(t.spent.ammo.pistol,8);
 const m=setupMember('p',t,{x:0,y:0,z:0,yaw:0,pitch:0},null,1.3);
 loan(m,'Rewind');fire(t,t.guns[2],4);
 t.cash=38;t.cleared=4;t.parts={copper:4,core:1};t.kills=7;
 p.lv.pending=t;
 const state=recover([pack(p,4)]).data;
 const s=store(state);await settleTrip(s,state.lv.pending,'Recovered');await settleTrip(s,t,'Duplicate');
 assert.deepEqual([state.supply.ammo.pistol,state.cash,state.parts.copper,state.parts.core,state.lv.pending,state.lv.kills,state.lv.best.Motel,state.reports.length],[27,133,4,1,null,7,4,1]);
 assert.equal(state.guns.includes('Rewind'),false);
});
test('Empty pair gets the Desk Clerk once, permanent loadout unchanged',()=>{
 const p=blank();p.guns.push('Carbine','Coach');p.loadout=['Carbine','Coach'];
 const t=reserveTrip(p,freshPlan());
 assert.equal(emergency(t),true);const g=t.guns[t.slot];assert.equal(g.id,'Pistol');fire(t,g,36);
 assert.equal(emergency(t),false);assert.equal(shootRound(t,g),false);
 assert.deepEqual(p.loadout,['Carbine','Coach']);assert.deepEqual(t.spent.ammo,{});
});
test('Reserve stops at 8 boxes and excess is stored',()=>{
 const p=blank();p.cash=1000;const item=supplyItems.find(i=>i.sku==='pistol');
 assert.ok(!buy(p,Array(10).fill(item),true));
 const t=reserveTrip(p,freshPlan());assert.equal(t.guns[0].paid,288);
 fire(t,t.guns[0],40);creditTrip(p,t);assert.equal(p.supply.ammo.pistol,356);
});
test('Only cleared waves open each route. Chaos records stay separate',()=>{
 const p=blank();
 for(const [j,d] of destinations.entries()){
  const next=destinations[j+1];
  assert.equal(lockReason(p,d.id),'');
  if(next)assert.ok(lockReason(p,next.id));
  const t=reserveTrip(p,freshPlan(d.id));t.cleared=d.waves-1;creditTrip(p,t);if(next)assert.ok(lockReason(p,next.id));
  t.cleared=d.waves;creditTrip(p,t);
 }
 assert.equal(lockReason(p,'Motel',true),'');
 const t=reserveTrip(p,freshPlan('Motel',true));t.cleared=19;creditTrip(p,t);assert.equal(p.lv.best.Motel,4);assert.equal(p.lv.chaos.Motel,19);
});
test('Chaos odds, redraw, and two chained star fusions',()=>{
 const first=draft('run',0,'1');assert.equal(first.tier,1);
 const other=draft('run',0,'1',{},first.choices.map(c=>c.id));
 assert.equal(other.tier,first.tier);assert.equal([...other.choices,...first.choices].length,6);
 assert.equal(new Set([...other.choices,...first.choices]).size,6);
 for(const [w,weights] of [[2,[50,30,14,5,1]],[5,[0,0,70,25,5]],[10,[0,0,0,80,20]]]){
  const results=[0,0,0,0,0];for(let i=0;i<100;i++)results[rarity(w,()=>(i+.5)/100)]++;
  assert.deepEqual(results,weights);
 }
 assert.deepEqual(fusions({wire:1,familiar:1,frost:1}),['stars','winter']);
});
