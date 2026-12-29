import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,Household} from '../src/bay/save.js';
import {Party} from '../src/bay/net.js';
import {reserveTrip,freshPlan} from '../src/bay/survival-data.js';
import {Trip} from '../src/bay/trip.js';
import {installMotel} from '../src/bay/motel.js';
import {ticketKey,tripResult,coversProgress} from '../src/bay/settlement.js';

function fixture(){
  const s=blank();
  const store={data:s,rev:1,tail:Promise.resolve(),async save(){this.durable=++this.rev;return true;},reward:Household.prototype.reward};
  const g={s,store,save:store.save.bind(store),systems:[],factories:{}};
  g.net=new Party(g);installMotel(g);
  const desk=g.motel,t=reserveTrip(s,freshPlan(),'run-'+s.id);
  const r=desk.trip=Object.assign(Object.create(Trip.prototype),{g,desk,local:{t},triggered:true});
  return {s,desk,t,g,r};
}
test('Suspension while still in the doorway or returning cannot commit a trip',()=>{
  const {r,s,desk}=fixture();
  r.suspend();assert.equal(r.triggered,false);assert.equal(s.lv.pending,null);
  r.started=true;r.done=true;r.suspend();assert.equal(s.lv.pending,null);
  r.done=false;desk.trip=null;r.suspend();assert.equal(s.lv.pending,null);
});
test('Mid-wave staging captures spend and rewards together without saving the temporary weapons',()=>{
  const {r,s,t,g,desk}=fixture();
  r.started=true;r.stageCheckpoint();
  t.cash+=20;t.xp+=4;t.revives=1;t.parts.steel=2;
  t.spent.ammo.pistol=5;t.spent.grenade=1;t.found.push('Rewind');
  t.guns.push({id:'Rewind',loan:true});
  r.suspend();
  assert.deepEqual(s.lv.pending,tripResult(t));assert.equal(g.store.rev,1);
  assert.equal(s.lv.pending.guns,undefined);assert.equal(s.lv.pending.cards,undefined);
  t.parts.steel=4;assert.equal(s.lv.pending.parts.steel,2);
  s.receipts[ticketKey(t)]=2;
  assert.equal(desk.stage(t),false);assert.equal(s.lv.pending.parts.steel,2);
});
test('An earlier guest frame cannot undo a checkpoint arriving before backgrounding',()=>{
  const {r,s,t,g,desk}=fixture();
  g.net.guest=true;r.started=true;
  const newer=structuredClone(t);
  newer.cash=92;newer.xp=7;newer.spent.ammo.pistol=8;newer.found=['Plasma'];
  assert.ok(desk.stage(newer));r.suspend();assert.deepEqual(s.lv.pending,tripResult(newer));
  const current=tripResult(newer);
  for(const older of [{xp:6},{spent:{ammo:{pistol:7}}},{found:[]},{spent:{ammo:{}}}]){
    assert.equal(coversProgress({...current,...older},current),false);
  }
  // The rescue pact spends cash without rolling back any other counters.
  r.local.t=newer;newer.cash=46;r.suspend();assert.equal(s.lv.pending.cash,46);
  assert.ok(desk.stage(newer,true));newer.cash=63;r.suspend();assert.equal(s.lv.pending.cash,46);
});

test('A guest invoice cannot spend unpacked supplies, even if its total fits a crate',async()=>{
  const {r,s,t,g,desk}=fixture();
  g.net.guest=true;r.started=true;
  Object.assign(s.supply,{aid:1,vest:3,grenade:1,Overdrive:2,'Live wire':3,ammo:{pistol:53,heavy:60}});
  const issued={ammo:{pistol:53},aid:1,vest:1,grenade:1,Overdrive:2};
  r.ticket={run:t.run,plan:t.plan,issued};
  assert.ok(desk.stage(t));
  const key=ticketKey(t),baseline=structuredClone(s);
  for(const spent of [{ammo:{heavy:1}},{ammo:{pistol:54}},{ammo:{},grenade:2},{ammo:{},'Live wire':1}]){
    const fake={...tripResult(t),issued:{...issued,...spent},cash:333,spent};
    assert.equal(desk.stage(fake),false);
    assert.equal(await desk.accept(key,{kind:'trip',t:fake}),false);
    assert.deepEqual(s,baseline);
  }
  assert.equal(tripResult(s.lv.pending).issued,undefined);
  desk.trip=null;
  assert.equal(await desk.accept(key,{kind:'trip',t:{...tripResult(t),spent:{ammo:{heavy:2}}}}),false);
  const valid={kind:'trip',t:{...tripResult(t),spent:{ammo:{pistol:3},vest:1},cash:42}};
  assert.equal(await desk.accept(key,valid),true);assert.equal(await desk.accept(key,valid),true);
  assert.equal(s.cash,137);assert.equal(s.supply.ammo.heavy,60);assert.equal(s.supply.ammo.pistol,50);
  assert.equal(s.supply.vest,2);assert.equal(s.lv.pending,null);
});
