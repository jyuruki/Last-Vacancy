import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,migrate,recover,pack} from '../src/bay/save.js';
import {freshPlan,reserveTrip} from '../src/bay/survival-data.js';
import {ticketKey,tripResult} from '../src/bay/settlement.js';

function oldKit(){
  const p=blank();p.schema=2;
  p.guns.push('SMG','SMG','Blade');p.lenses.push('Reflex','Reflex');
  p.sights={Pistol:'Reflex',SMG:'Magnified',Relay:'Reflex'};p.loadout=['SMG','SMG','Relay','Blade'];
  p.presets=[null,{guns:['Pistol','Relay','SMG'],sights:{Pistol:'Reflex',SMG:'Holographic',Blade:'Reflex'},power:'Cold front'}];
  p.lv.seeds=[{venue:'Ferry',seed:157}];p.lv.best.Motel=5;p.lv.chaos.Ferry=3;
  p.supply.ammo.pistol=119;p.supply.Overdrive=3;p.mastery.SMG=9;p.lv.finishes.SMG='Outbreak';
  return p;
}
test('Restoring legacy equipment removes stale selections without granting the related purchases',()=>{
  const p=oldKit(),q=migrate(p);
  assert.deepEqual(q.guns,['Pistol','SMG','Blade']);assert.deepEqual(q.lenses,['Iron','Reflex']);
  assert.deepEqual(q.loadout,['SMG','Blade']);assert.deepEqual(q.sights,{Pistol:'Reflex'});
  assert.deepEqual(q.presets,[null,{guns:['Pistol','SMG'],sights:{Pistol:'Reflex',SMG:'Iron'},power:'Cold front'}]);
  assert.deepEqual(q.lv.seeds,[freshPlan('Ferry',false,'157')]);assert.equal(q.lv.chaos.Ferry,3);
  assert.equal(q.supply.ammo.pistol,119);assert.equal(q.lv.finishes.SMG,'Outbreak');
  assert.deepEqual(migrate(q),q);assert.equal(p.guns.length,4);
  p.guns=[];p.lenses=[];p.power='old';const fallback=migrate(p);
  assert.deepEqual(fallback.loadout,['Pistol']);assert.deepEqual(fallback.lenses,['Iron']);assert.equal(fallback.power,'Overdrive');
});
test('A full early trip is reduced to a receipt without one-run equipment and spent ammo is never applied twice',()=>{
  const p=oldKit(),t=reserveTrip(p,freshPlan(),'old-run');p.lv.pending=t;
  t.spent.ammo.pistol=8;t.guns.push({id:'Relay',free:100,loan:true});t.found.push('Relay');t.cards.heart=4;
  t.cash=37;t.completed=true;
  const q=migrate(p);assert.deepEqual(q.lv.pending,{...tripResult(t),completed:true});assert.deepEqual(migrate(q),q);
  assert.equal(q.guns.includes('Relay'),false);assert.equal(q.cash,95);assert.equal(q.supply.ammo.pistol,119);
  q.receipts[ticketKey(t)]=18;
  assert.equal(migrate(q).lv.pending,null);
});
test('Semantically corrupt gear, map progress and mid-wave invoices recover from the valid household',()=>{
  const p=oldKit();p.lv.pending=tripResult(reserveTrip(p,freshPlan(),'old-run'));
  const older=pack(p,8);
  for(const ruin of [
    q=>q.guns.push('Unissued'),q=>q.lenses.push('Broken'),q=>q.tuning.SMG=4,
    q=>q.mastery.SMG=-1,q=>q.supply.ammo.pistol=1.1,q=>q.supply.ammo.cell=1200,q=>q.supply.vest=100,
    q=>q.parts.quartz='3',q=>q.lv.records.Ferry={classic:{cash:-4}},q=>q.lv.seeds.push({}),
    q=>q.lv.seeds[0].size=4,q=>q.lv.lastPlan={venue:'Unknown',seed:'aaa'},q=>q.lv.chaos.Ferry=-1,
    q=>q.lv.pending.spent.ammo.pistol=121,q=>q.lv.pending.spent.ammo.heavy=1,
    q=>q.lv.pending.spent.grenade=1,q=>q.lv.pending.cash=-1,q=>q.lv.pending.parts.gold=2,
    q=>q.lv.pending.plan=null,q=>q.lv.pending.trophies=null,q=>q.lv.discoveries.prototypes=1,
    q=>q.lv.achievements={broken:2},q=>q.lv.salvage.push({amount:-1,kind:'core'}),
  ]){
    const next=structuredClone(p);next.cash=505;ruin(next);
    const result=recover([pack(next,9),older]);
    assert.equal(result.rev,8,ruin.toString());assert.ok(result.recovered);
    assert.equal(result.data.cash,95);assert.equal(result.data.supply.ammo.pistol,119);
  }
});

test('A fresh trip bank holds the locally reserved limits through restart',()=>{
  const p=blank();
  p.supply.ammo={pistol:90,rifle:168};p.supply.vest=2;p.supply['Cold front']=3;
  const t=p.lv.pending=tripResult(reserveTrip(p,freshPlan(),'receipt-'+p.id));
  t.issued={ammo:{pistol:90},vest:1,aid:0,grenade:0,Overdrive:0};
  t.spent={ammo:{pistol:6},vest:1};
  const previous=pack(p,1);
  assert.deepEqual(migrate(p).lv.pending,t);
  for(const update of [
    {issued:{...t.issued,ammo:{pistol:91}}},
    {issued:{...t.issued,ammo:{pistol:3}}},
    {issued:{...t.issued,'Cold front':1}},
    {spent:{ammo:{rifle:3}}},
    {spent:{ammo:{},'Cold front':1}}
  ]){
    const q=structuredClone(p);Object.assign(q.lv.pending,update);
    const state=recover([previous,pack(q,2)]);
    assert.equal(state.rev,1);assert.deepEqual(state.data.lv.pending,t);
  }
});
