import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {fight} from './support/bay-combat.mjs';
import {fieldButton,showField} from '../src/bay/field-power.js';

function equip(t,power){
  const ctx=fight(t),m=ctx.m;
  m.t.power=power;m.t.stock[power]=2;
  return {...ctx,use:()=>ctx.command('power')};
}

test('active free fire preserves ammunition and rejects a second Overdrive charge',t=>{
  const {m,gun,signals,use,tick,command}=equip(t,'Overdrive'),clip=gun.mag;
  assert.equal(use().ok,true);assert.equal(m.t.spent.Overdrive,1);
  const event=signals.find(e=>e.kind==='field');
  assert.equal(event.by,m.id);assert.deepEqual(event.ends,[]);
  tick(4);assert.equal(fieldButton(m,4).label,'9s');
  assert.equal(use().ok,false);
  command('fire');assert.equal(gun.mag,clip);
  tick(13.02);command('fire');assert.equal(gun.mag,clip-1);
  m.infiniteUntil=35;assert.equal(use().ok,false);
  assert.equal(m.t.stock.Overdrive,1);
});

test('Cold front needs an exposed pursuer, respects boss resistance and consumes a loan before paid gear',t=>{
  const {m,r,d,use,enemy}=equip(t,'Cold front');
  m.t.bonusStock={'Cold front':1};
  const boss=d.spawn('boss',new Vector3(0,0,-4),{practice:true,species:2,wave:6});
  const ally=enemy(-2);d.convert(ally,4);
  const outside=enemy(-10);
  assert.match(use().reason,/resists/);
  boss.position.z=-16;assert.equal(use().ok,false);
  const walker=enemy(-2.7),cast=r.world.raycastDistance;
  r.world.raycastDistance=()=>.21;assert.equal(use().ok,false);
  assert.equal(m.t.stock['Cold front'],2);
  r.world.raycastDistance=cast;assert.ok(use().ok);
  assert.equal(walker.frozenUntil,6);assert.equal(walker.statusArt,'ice');
  for(const e of [boss,ally,outside])assert.equal(e.frozenUntil,0);
  assert.equal(m.t.stock['Cold front'],1);assert.equal(m.t.spent['Cold front']||0,0);
});

test('Live wire is spent once per valid pulse while a guest draws the contacts without damage authority',t=>{
  const {m,signals,use,enemy,tick}=equip(t,'Live wire');
  const z=enemy();z.health=z.maxHealth=780;z.traits.clear();
  assert.ok(use().ok);assert.equal(z.health,470);assert.equal(use().ok,false);
  assert.equal(fieldButton(m,1.5).label,'2s');tick(3.1);assert.equal(fieldButton(m,3.1).label,'Wire 1');
  const pulse=JSON.parse(JSON.stringify(signals.find(e=>e.kind==='field')));
  const other=fight(t),r=other.r;
  r.myId='other';showField(r,pulse);
  assert.deepEqual(r.fx.active.map(o=>o.shape),['beam','ring']);
  assert.equal(z.health,470);
  assert.ok(use().ok);assert.equal(z.health,160);assert.equal(m.t.spent['Live wire'],2);
  tick(7);assert.equal(use().ok,false);assert.match(fieldButton(m,7).hint,/Empty/);
});
