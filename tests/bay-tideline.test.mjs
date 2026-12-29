import test from 'node:test';
import assert from 'node:assert/strict';
import {TargetTable,slidePiece,tableClear,readTable,tableFrame} from '../src/bay/target-table.js';
import {benches} from '../src/bay/bench-plan.js';
import {BenchClaims} from '../src/bay/bench-motion.js';
import {fieldRules} from '../src/bay/field-rules.js';
import {fieldPowers} from '../src/bay/kit-state.js';
import {stands} from '../src/bay/tideline.js';
import {blank} from '../src/bay/save.js';
import {craft} from '../src/bay/economy.js';
import {fieldManifest} from '../src/bay/packing.js';

test('Each display gives the exact price and makes one dose for a single selected field action',()=>{
 const s=blank();
 assert.deepEqual(stands.map(q=>q.key),fieldPowers);
 for(const {recipe,key} of stands){
   s.power=key;
   const cash=s.cash;
   assert.match(craft(s,recipe),/Missing/);
   assert.equal(s.cash,cash);
   s.parts.tissue=recipe.parts.tissue;
   assert.equal(craft(s,recipe),'');
   assert.equal(s.parts.tissue,0);assert.equal(s.cash,cash-recipe.cost);
   const pack=fieldManifest(s);
   assert.equal(pack.power,key);assert.equal(pack.stock.at(-1),1);
 }
});
test('Overdrive lets a player finish the table without spending a practice round, including during reload',()=>{
 const a=new TargetTable('Overdrive');
 for(const i of [1,3,4,4]){assert.equal(a.shoot(i),'hit');a.tick(.23);}
 assert.equal(a.rounds,0);assert.equal(a.shoot(4),'Reloading');
 assert.ok(a.cast().free);assert.equal(a.shoot(4),'hit');assert.equal(a.rounds,0);
 assert.ok(a.cast().why);a.tick(1.64);assert.equal(a.rounds,4);
 slidePiece(a.p,-11.7,4.4);assert.equal(a.shoot(0),'hit');assert.equal(a.rounds,4);
 a.tick(11);slidePiece(a.p,10,5);assert.equal(a.shoot(2),'hit');assert.equal(a.rounds,3);
 assert.equal(a.shoot(2),undefined);assert.equal(a.defeated,5);
});
test('Frost freezes exposed targets but not bosses. Wire leaves the boss standing and cannot cross cover.',()=>{
 const a=new TargetTable('Cold front');
 assert.equal(a.shoot(0),'Behind cover · Move the white piece');assert.equal(a.rounds,4);
 const cast=a.cast();assert.ok(cast.resist);assert.ok(cast.hits);
 const unit=a.targets[1],before=unit.x,boss=a.targets[4];
 assert.equal(boss.freeze,0);assert.equal(unit.freeze,fieldRules[a.power].time);
 a.tick(4.75);assert.equal(unit.x,before);a.tick(.45);assert.notEqual(unit.x,before);
 a.cycle();const hit=a.cast();assert.ok(hit.hits>=2);assert.ok(a.cast().why);
 assert.equal(a.targets[0].hp,100);assert.equal(a.targets[4].hp,300-fieldRules[a.power].bossHit);
 assert.equal(a.targets[1].hp,0);a.tick(2.19);a.cast();
 assert.equal(a.targets[4].hp,30);
});
test('Dragging cannot tunnel through the cover slabs or out of the tray',()=>{
 const p={x:-12,z:0};
 assert.ok(!tableClear(p,{x:12,z:0}));slidePiece(p,12,-19);
 assert.equal(p.x,-12);assert.equal(p.z,-6.6);
 slidePiece(p,121,-12);assert.equal(p.x,14.5);
 slidePiece(p,0,121);assert.equal(p.z,6.6);assert.equal(p.x,0);
 assert.ok(!tableClear({x:6,z:-5.74},{x:6,z:5}));
});
test('The host replicates the exercise only for its operator and never accepts a charge or payout',()=>{
 const b=benches.pool,id=b.id,claims=new BenchClaims(),actor={id:'sailor',space:'town',...b.stand};
 const res=claims.command(actor,{op:'take',id},0);assert.ok(res.ok);
 const token=res.data;actor.held='workbench';
 const a=new TargetTable('Live wire');a.cast();
 const f=tableFrame(a);
 for(const power of fieldPowers){
   const a=new TargetTable(power);a.cast();
   for(let i=0;i<880;i++){
     a.tick(1/60);const entry=tableFrame(a,i%2===0);assert.ok(readTable(entry));
   }
 }
 const send=(panel,player=actor.id)=>claims.update(player,{id,token,u:1,panel},.56);
 for(const bad of [null,[],Array(f.length),[9,...f.slice(1)],f.map((x,i)=>i===9?77:x),f.map((x,i)=>i===12?NaN:x)]){
   assert.equal(readTable(bad),null);send(bad);
 }
 send(f,'spectator');assert.equal(claims.snapshot()[0].panel,undefined);
 send(f);assert.deepEqual(claims.snapshot()[0].panel,f);
 const charge=claims.command(actor,{op:'contact',id,token},.69);
 assert.equal(charge.ok,false);assert.match(charge.reason,/Practice only/);
 claims.expire(12,()=>actor);assert.equal(claims.snapshot().length,0);
});
