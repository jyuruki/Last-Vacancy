import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { prepareBestiary,clearBestiary } from '../src/bestiary.js';
import { ProvingHall } from '../src/proving-hall.js';
import { EnemyDirector } from '../src/enemies.js';
import { createZombie } from '../src/models.js';
import { authoredHitRig } from '../src/authored-hit-regions.js';

test('the authored boss anatomy, moving appendages and crawling hit regions stay aligned',async t=>{
  const originalFetch=globalThis.fetch;
  // Exercise the shipped browser asset loader with the checked-in PC geometry bank.
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)));
  t.after(()=>{globalThis.fetch=originalFetch;clearBestiary();});
  await prepareBestiary('');
  const hall=new ProvingHall(new THREE.Scene(),{venue:'TerminalZero',seed:5});
  const director=new EnemyDirector(hall.scene,hall);
  t.after(()=>{director.dispose();hall.dispose();});
  for(let id=1;id<=8;id++){
    const e=director.spawn('boss',hall.bossSpawn,{practice:true,species:id,wave:18});
    assert.equal(e.rig.authored,true);
    const head=e.hitFit.regions.find(r=>r.region==='head');
    const target=e.rig.head.localToWorld(head.offset.clone());
    const start=target.clone().add(new THREE.Vector3(0,0,3));
    const hit=director.raycast(start,new THREE.Vector3(0,0,-1),6,true)[0];
    assert.equal(hit?.enemy,e);assert.equal(hit.region,'head');assert.equal(hit.headshot,true);
    assert.ok(e.hitFit.crown*e.scale>2.5);
    if(id===8){
      assert.ok(e.hitFit.regions.some(r=>r.i>=15&&r.region==='torso'));
      const limb=e.group.getObjectByName(e.rig.sprites.find(([,motion])=>motion===1)[0]);
      const rotation=limb.quaternion.clone();
      director.update(.02,.75,{position:hall.spawn.clone(),velocity:new THREE.Vector3(),health:100,maxHealth:100});
      assert.ok(limb.quaternion.angleTo(rotation)>1e-5);
    }
    director.damage(e,1e6,{weaponId:'Pistol'});
  }
  const e=director.spawn('stalker',hall.bossSpawn,{practice:true,wave:18});
  const player={position:hall.spawn.clone(),velocity:new THREE.Vector3(),health:100,maxHealth:100};
  director.update(.02,1,player);
  assert.equal(e.rig.authored,true);assert.equal(e.crawl.contacts.length,4);
  const head=e.hitFit.regions.find(r=>r.region==='head');
  const target=e.rig.head.localToWorld(head.offset.clone());
  assert.ok(target.y<1);
  const hit=director.raycast(target.clone().add(new THREE.Vector3(0,0,2)),new THREE.Vector3(0,0,-1),4,true)[0];
  assert.equal(hit?.enemy,e);assert.equal(hit.headshot,true);
});

test('mutation ornaments leave core boss hit regions unchanged and wrists keep the PC capsule shape',async t=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)));
  t.after(()=>{globalThis.fetch=originalFetch;clearBestiary();});
  await prepareBestiary('');
  for(let id=1;id<=8;id++){
    const plain=createZombie('boss',id,{bossId:id});
    const adorned=createZombie('boss',id,{bossId:id,mutations:['Armored','Adaptive','Volatile']});
    try{
      const base=authoredHitRig(plain,id),overlay=authoredHitRig(adorned,id);
      assert.deepEqual(overlay.regions.filter(r=>r.i<15),base.regions.filter(r=>r.i<15));
      for(const i of [5,8]){
        const wrist=base.regions.find(r=>r.i===i);
        assert.ok(wrist.radius>0);assert.ok(wrist.height>=wrist.radius);assert.equal(wrist.half,undefined);
      }
      assert.equal(base.regions.find(r=>r.i===0).offset.y,.02);
    }finally{plain.group.userData.dispose();adorned.group.userData.dispose();}
  }
});
