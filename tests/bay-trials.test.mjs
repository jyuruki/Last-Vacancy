import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPONS,WEAPON_BY_ID} from '../src/data.js';
import {stockStats,handling,triggerTime} from '../src/bay/weapon-notes.js';
import {shotInterval,moveSurvivor} from '../src/bay/trip-fight.js';
import {trialTargets,trialManifest} from '../src/bay/weapon-trials.js';
import {blank} from '../src/bay/save.js';
import {packKit} from '../src/bay/packing.js';
import {fight} from './support/bay-combat.mjs';
import {WeaponTrial} from '../src/bay/proving.js';

test('all 24 field notes match the firing cycle including the full Triplicate burst',()=>{
  assert.deepEqual(Object.keys(handling).sort(),WEAPONS.map(w=>w.id).sort());
  const shooter={perks:new Set()};
  for(const gun of WEAPONS){
    assert.ok(handling[gun.id].length<115);
    assert.equal(shotInterval(shooter,gun),triggerTime(gun));
    assert.ok(stockStats(gun).damage.includes(String(gun.damage)));
  }
  assert.equal(stockStats(WEAPON_BY_ID.Coach).damage,'10 × 26 per shell');
  assert.equal(stockStats(WEAPON_BY_ID.Burst).rate,'776 rpm');
  assert.equal(stockStats(WEAPON_BY_ID.Burst).damage,'3 × 39 per burst');
});

test('the hall can lend all weapons, upgrades and field kit without touching the player’s supplies or saved slots',()=>{
  const s=blank();
  s.guns.push('SMG');s.loadout=['SMG','Pistol'];s.tuning.SMG=1;s.sights.SMG='Magnified';
  const before=structuredClone(s);
  for(const w of WEAPONS){
    const loan=packKit(trialManifest(s,{trial:w.id,power:'Live wire',tune:5,sight:'Reflex',branch:'Cryogenic'}));
    const [main,spare]=loan.guns;
    assert.equal(main.id,w.id);
    assert.equal(main.tune,3);
    assert.equal(main.sight,'Reflex');
    assert.equal(main.branch,'Cryogenic');
    assert.equal(main.paid+spare.paid,0);
    assert.equal(spare.id,w.id==='SMG'?'Pistol':'SMG');
    if(w.id!=='SMG'){
      assert.equal(spare.tune,1);
      assert.equal(spare.sight,'Magnified');
    }
    assert.deepEqual(loan.stock,{aid:2,vest:1,grenade:3,'Live wire':2});
    assert.deepEqual(s,before);
  }
  assert.deepEqual(trialManifest(blank(),{trial:'Pistol'}).loadout,['Pistol']);
});

for(const mode of [0,1,2])test('trial '+mode+' spawns five distinct valid targets and stops after the fifth defeat',t=>{
  const {r,d,g,m}=fight(t);
  const trial=Object.assign(Object.create(WeaponTrial.prototype),{
    g:{...g,tell(){}},world:r.world,director:d,settings:{mode},time:0,local:m
  });
  trial.setChallenge();
  assert.equal(trial.targets.length,5);
  assert.equal(new Set(trial.targets.map(e=>e.id)).size,5);
  for(const {x,z,options} of trialTargets(mode)){
    assert.ok(r.world.canMove(x,z,0,.42,1.86));
    assert.equal(options.stationary,!mode);
    assert.equal(options.practice,true);
    assert.equal(trial.result,undefined);
    trial.time++;
    trial.kill();
  }
  assert.deepEqual(trial.result,{won:true,time:5});
  trial.defeat();
  assert.deepEqual(trial.result,{won:true,time:5});
});

test('private practice allows walking without credit towards town distance milestones',t=>{
  const {r,g}=fight(t);
  r.w.private=true;
  for(let i=0;i<12;i++)moveSurvivor(r,1/60,{x:0,y:1});
  assert.ok(g.p.z<-.1);
  assert.equal(g.s.stats.distance,0);
  r.w.private=false;
  moveSurvivor(r,1/60,{x:0,y:1});
  assert.ok(g.s.stats.distance>0);
});
