import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,pack,unpack} from '../src/bay/save.js';
import {reservedShelves,freeShelves} from '../src/bay/catalogue.js';
import {collectRepairs} from '../src/bay/construction.js';
import {redeem} from '../src/bay/pixel/lineup.js';
import {buy,stow,priceLine,canBuy,itemFor,arms,craft,recipes,supplyItems,ammoTypes,daily} from '../src/bay/economy.js';

const supply=sku=>supplyItems.find(i=>i.sku===sku);
const reload=p=>unpack(pack(p,1));
const paid=()=>Object.assign(blank(),{cash:50000,tickets:500});
function unchanged(p,run,reason){
  const before=structuredClone(p);assert.match(run(),reason);assert.deepEqual(p,before);
}

test('The last garage space follows a paid carton through a save, including prize and automatic repair attempts',()=>{
  const p=paid();
  while(p.home.storage.length<47)p.home.storage.push({id:String(p.home.storage.length),kind:'chair'});
  const box=itemFor('fern');
  unchanged(p,()=>buy(p,[box,box]),/full/);
  assert.equal(buy(p,[box]),'');
  const s=reload(p);
  assert.equal(reservedShelves(s),1);assert.equal(freeShelves(s),0);
  unchanged(s,()=>redeem(s,'bear','first'),/shelf/);
  unchanged(s,()=>buy(s,[box],true),/full/);
  unchanged(s,()=>craft(s,recipes.find(a=>a.home==='beacon')),/full/);
  s.home.setAside=[{id:'old',kind:'fern'}];
  assert.equal(collectRepairs(s.home,reservedShelves(s)),0);
  const parcel=s.parcels[0];
  assert.ok(stow(s,parcel));assert.equal(s.home.storage.at(-1).id,parcel.id);
  assert.equal(s.home.storage.length,48);assert.equal(stow(s,parcel),false);
  assert.equal(s.home.storage.length,48);assert.equal(reservedShelves(s),0);
  s.home.storage.shift();assert.equal(collectRepairs(s.home,reservedShelves(s)),1);
  assert.equal(s.home.storage.at(-1).id,'old');
});

test('Every ammo type accounts for single loose rounds, the full unpaid cart and boxes already in hand',()=>{
  for(const [key,{size}] of Object.entries(ammoTypes)){
    const p=paid(),item=supply(key);
    p.supply.ammo[key]=size*97+1;
    unchanged(p,()=>buy(p,[item,item]),/crate full/);
    assert.equal(buy(p,[item]),'');
    for(const direct of [true,false])unchanged(p,()=>buy(p,[item],direct),/crate full/);
    p.supply.ammo[key]--;
    assert.equal(buy(p,[item],true),'');
    const s=reload(p);assert.ok(stow(s,s.parcels[0]));
    assert.equal(s.supply.ammo[key],99*size);
    unchanged(s,()=>buy(s,[item]),/crate full/);
  }
});

test('Crafting and a second checkout cannot consume a paid field kit slot',()=>{
  const p=paid(),kit=supply('aid');
  p.supply.aid=97;p.parts.cloth=5;
  assert.equal(buy(p,[kit,kit]),'');
  unchanged(p,()=>craft(p,recipes.find(r=>r.gear==='aid')),/full/);
  unchanged(p,()=>buy(p,[kit]),/full/);
  for(const item of [...p.parcels])assert.equal(stow(p,item),true);
  assert.equal(p.supply.aid,99);
});

test('Only 12 paid parcels travel and persistent IDs route to the correct storage',()=>{
  const p=paid(),things=[supply('Reflex'),arms[1],supply('vest'),itemFor('chair'),...Array(8).fill(supply('shell'))];
  assert.equal(buy(p,things),'');
  unchanged(p,()=>buy(p,[supply('aid')]),/12 parcel/);
  const s=reload(p);
  assert.equal(new Set(s.parcels.map(a=>a.id)).size,12);
  for(const item of [things[0],things[1]])unchanged(s,()=>buy(s,[item],true),/packed/);
  for(const a of [...s.parcels].reverse())assert.ok(stow(s,a));
  assert.ok(s.lenses.includes('Reflex'));assert.ok(s.guns.includes(arms[1].sku));
  assert.equal(s.supply.vest,1);assert.equal(s.home.storage.at(-1).kind,'chair');
  assert.equal(s.supply.ammo.shell,8*ammoTypes.shell.size);assert.equal(s.parcels.length,0);
  assert.equal(s.ledger.length,1);
});

test('A rejected mixed basket changes neither inventory nor ledger and focus keeps the price',()=>{
  const p=blank(),shot=arms[1];
  assert.match(priceLine(p,shot),/\$245.*Need \$150/);
  assert.match(priceLine(p,arms.at(-1)),/\$.*Reach level/);
  assert.equal(canBuy(p,arms[0]),'Owned');
  for(const invalid of [{kind:'other',price:10},{...supply('aid'),sku:'other'},{...supply('aid'),price:-1}]){
    unchanged(p,()=>buy(p,[supply('aid'),invalid]),/Invalid/);
  }
});

test('Ada stocks four distinct pieces by the shared day, including the arcade table on day one',()=>{
  const p=paid(),guest=paid();guest.time+=43*2160;
  for(let day=1;day<=36;day++){
    assert.deepEqual(daily(p,day),daily(guest,day));
    assert.equal(new Set(daily(p,day).map(r=>r.home)).size,4);
  }
  const table=daily(guest,1).find(r=>r.home==='cabinet');assert.ok(table);
  unchanged(guest,()=>craft(guest,table,2),/changed/);
  unchanged(guest,()=>craft(guest,table,1),/3 Copper scrap.*2 Steel/);
  Object.assign(guest.parts,table.parts);
  assert.equal(craft(guest,table,1),'');
  assert.equal(guest.home.storage.at(-1).kind,'cabinet');
  unchanged(guest,()=>craft(guest,table,1),/Sold/);
});

test('Four scrap at the Foundry become the exact two bars for a sealed Beacon lamp at Lamplight',()=>{
  const p=blank(),lamp=recipes.find(r=>r.home==='beacon');
  Object.assign(p.parts,{copper:4,quartz:2});
  assert.equal(craft(p,recipes.find(r=>r.out?.bars)),'');
  assert.equal(p.parts.bars,2);assert.equal(p.parts.copper,0);
  const s=reload(p);assert.equal(craft(s,lamp),'');
  assert.equal(s.parts.bars,0);assert.equal(s.parts.quartz,0);
  assert.equal(s.home.storage.at(-1).kind,'beacon');assert.equal(s.home.storage.at(-1).sealed,true);
  assert.equal(s.cash,p.cash);
});
