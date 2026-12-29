import test from 'node:test';
import assert from 'node:assert/strict';
import {blank} from '../src/bay/save.js';
import {WEAPONS} from '../src/data.js';
import {caliber,ammoTypes} from '../src/bay/economy.js';
import {fieldManifest,packKit,limitManifest,crateContents} from '../src/bay/packing.js';
import {freshPlan,reserveTrip,startTrip} from '../src/bay/survival-data.js';

test('The crates, personal packing view and host agree on every ordered weapon pair with partial and excess boxes',()=>{
  const p=blank(),plan=freshPlan();
  p.guns=WEAPONS.map(w=>w.id);
  p.power='Cold front';
  Object.assign(p.supply,{aid:3,vest:2,grenade:11,'Cold front':2,Overdrive:4,'Live wire':42});
  for(const [i,key] of p.guns.entries()){
    p.tuning[key]=i%4;p.sights[key]=i%2?'Magnified':'Holographic';
  }
  for(const key of p.guns)for(const other of [null,...p.guns]){
    if(key===other)continue;
    p.loadout=[key,other].filter(Boolean);
    for(const n of [0,1,13,41,123,337,443]){
      const source={pistol:n,shell:n,rifle:n,heavy:n,cell:n};
      p.supply.ammo={...source};
      const msg=fieldManifest(p),{guns,stock,fallback}=packKit(msg);
      const visitor=limitManifest(JSON.parse(JSON.stringify(msg)));
      const host=startTrip(visitor,plan,'room');
      const solo=reserveTrip(p,plan,'room');
      assert.deepEqual(host,solo);
      assert.deepEqual(host.guns,guns);
      assert.deepEqual(stock,{aid:2,vest:1,grenade:3,'Cold front':2});
      assert.equal((fallback?.free||0)+guns.reduce((s,g)=>s+g.free,0),36);
      for(const row of crateContents(p,msg)){
        const matching=guns.filter(g=>caliber(g.id)===row.key);
        const total=matching.reduce((s,g)=>s+g.paid,0);
        assert.equal(total,row.packed);
        assert.equal(total,matching.length?Math.min(8*ammoTypes[row.key].size,n):0);
        assert.equal(row.boxed+row.packed,n);
        assert.equal(row.slots.reduce((s,v)=>s+v,0)+row.overflow,n);
        if(matching.length===2)assert.equal(matching[0].paid-matching[1].paid,total%2);
      }
      assert.deepEqual(p.supply.ammo,source);
    }
  }
});
test('A malformed or duplicated guest slot cannot relabel a later weapon or increase the stock ceiling',()=>{
  const clean=limitManifest({loadout:['unknown','Magnum','Magnum','SMG','Coach'],tune:[3,1,3,2,3],
    sights:['Magnified','Reflex','Magnified','Holographic'],finish:[null,'Kinetic','Kinetic','bad'],
    ammo:{pistol:Infinity,shell:3,heavy:500},stock:[-1,10,1.5,40],power:'Live wire'});
  assert.deepEqual(clean,{loadout:['Magnum','SMG'],ammo:{heavy:128,pistol:0},stock:[0,1,0,3],power:'Live wire',
    tune:[1,2],sights:['Reflex','Holographic'],finish:['Kinetic',undefined]});
  assert.deepEqual(limitManifest(clean),clean);
  assert.deepEqual(limitManifest(null),fieldManifest(blank()));
  assert.deepEqual(limitManifest({loadout:['constructor','__proto__',null,[]]}),fieldManifest(blank()));
});
test('The backup pistol never receives a second allotment or leaks non-selected equipment on the wire',()=>{
  const p=blank();p.sights.Pistol='Magnified';p.tuning.Pistol=3;
  p.guns.push('MachinePistol','SMG');p.loadout=['MachinePistol','SMG'];p.supply.ammo.pistol=5;
  const packet=fieldManifest(p);
  assert.equal(JSON.stringify(packet).includes('Magnified'),false);
  const {guns,fallback}=packKit(packet);
  assert.deepEqual(guns.map(g=>[g.id,g.paid,g.free,g.mag]),[['MachinePistol',3,0,3],['SMG',2,0,2]]);
  assert.deepEqual([fallback.id,fallback.paid,fallback.free,fallback.sight,fallback.tune],['Pistol',0,36,'Iron',0]);
});

test('Only paid rounds and issued gear appear in the exact return statement',async()=>{
  const {supplyReport,issuedStock}=await import('../src/bay/packing.js');
  const {creditTrip,shootRound,reloadGun,spendSupply}=await import('../src/bay/survival-data.js');
  const s=blank();s.guns.push('SMG');s.loadout.push('SMG');s.power='Live wire';
  s.supply={ammo:{pistol:351,rifle:108},aid:2,vest:2,grenade:4,'Live wire':4,'Cold front':3,Overdrive:2};
  const issued=issuedStock(fieldManifest(s)),trip=reserveTrip(s,freshPlan(),'r');
  s.lv.pending={run:'r',issued};
  const [clerk,smg]=trip.guns;
  for(let i=0;i<36;i++){if(!clerk.mag)reloadGun(clerk);shootRound(trip,clerk);}
  smg.free=4;for(let i=0;i<11;i++)shootRound(trip,smg);
  shootRound(trip,smg,true);
  trip.bonusStock={grenade:1};trip.stock.grenade++;spendSupply(trip,'grenade');
  spendSupply(trip,'Live wire');spendSupply(trip,'aid');
  const data=supplyReport(issued,trip.spent,s.supply);
  assert.deepEqual(data,[
    {key:'pistol',used:7,unused:281,remaining:344},
    {key:'aid',used:1,unused:1,remaining:1},
    {key:'vest',used:0,unused:1,remaining:2},
    {key:'grenade',used:0,unused:3,remaining:4},
    {key:'Live wire',used:1,unused:2,remaining:3}
  ]);
  creditTrip(s,trip);assert.deepEqual(s.reports[0].field.supplies,data);
  assert.equal(s.supply.ammo.pistol,344);assert.equal(s.supply.ammo.rifle,108);
  s.supply.ammo.pistol+=36;s.supply.aid++;
  assert.deepEqual(s.reports[0].field.supplies,data);
  assert.deepEqual(supplyReport(null,{ammo:{pistol:5}},s.supply),[{key:'pistol',used:5,unused:null,remaining:375}]);
});
