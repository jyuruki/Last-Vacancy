import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {prepareBestiary,clearBestiary} from '../src/bestiary.js';
import {createZombie} from '../src/models.js';
import {authoredHitRig} from '../src/authored-hit-regions.js';
import {EnemyDirector} from '../src/enemies.js';
import {ProvingHall} from '../src/proving-hall.js';

async function load(t){
  const original=globalThis.fetch;
  globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)));
  t.after(()=>{globalThis.fetch=original;clearBestiary();});
  await Promise.all([prepareBestiary('Motel'),prepareBestiary('Ferry')]);
}

test('source uniforms retain their hit regions and mutation clothing does not expand the core anatomy',async t=>{
  await load(t);
  const make=(type,options)=>{const rig=createZombie(type,0,options);t.after(()=>rig.group.userData.dispose());return rig;};
  const uniform=make('normal',{venue:'Motel',residentId:181}),fit=authoredHitRig(uniform,0);
  assert.equal(uniform.creature,181);
  const head=fit.regions.find(r=>r.region==='head'),hand=fit.regions.find(r=>r.i===5),hips=fit.regions.find(r=>r.i===0);
  assert.equal(head.radius,.101);assert.equal(head.height,.13);
  assert.equal(hand.radius,.0405);assert.equal(hand.height,.068);assert.equal(hand.half,undefined);
  assert.equal(hips.offset.y,.02);
  const base=make('normal',{venue:'Motel',mutations:['Berserker']});
  const layered=make('normal',{venue:'Motel',mutations:['Berserker','Armored','Regenerative']});
  assert.ok(layered.mesh.geometry.attributes.position.count>base.mesh.geometry.attributes.position.count);
  assert.deepEqual(authoredHitRig(layered,0).regions,authoredHitRig(base,0).regions);
  for(let species=1;species<=8;species++){
    const boss=make('boss',{venue:'Motel',bossId:species});
    const contact=authoredHitRig(boss,species).regions.find(r=>r.i===5);
    assert.ok(contact.radius>0&&contact.height>=contact.radius);assert.equal(contact.half,undefined);
  }
});

test('floating and scuttling base poses are rebuilt without drift and long appendages stay inside their render bounds',async t=>{
  await load(t);
  const hall=new ProvingHall(new THREE.Scene(),{venue:'Motel',seed:4}),d=new EnemyDirector(hall.scene,hall);
  t.after(()=>{d.dispose();hall.dispose();});
  const snapshot=e=>e.rig.mesh.skeleton.bones.flatMap(b=>[...b.position.toArray(),...b.quaternion.toArray(),...b.scale.toArray()]);
  for(const species of [2,5,6,8]){
    const e=d.spawn('boss',hall.bossSpawn,{species,practice:true,wave:18});
    const hipY=e.rig.hips.position.y;
    e.velocity.set(2,0,0);d.time=.7;d._animate(e,.02);
    if(species===2||species===6)assert.ok(e.rig.hips.position.y>hipY+.009);
    if(species===5)assert.ok(Math.abs(e.rig.limbs.leftLeg.rotation.y)>1e-5);
    const expected=snapshot(e);
    // Zero elapsed time must reproduce the same pose, including all offsets.
    d._animate(e,0);assert.deepEqual(snapshot(e),expected);
    if(species===8){
      assert.ok(e.rig.mesh.boundingSphere.radius>2.3);
      hall.scene.updateMatrixWorld(true);e.rig.mesh.skeleton.update();
      const point=new THREE.Vector3(),sphere=e.rig.mesh.boundingSphere;
      for(let i=0;i<e.rig.mesh.geometry.attributes.position.count;i++){
        e.rig.mesh.getVertexPosition(i,point);
        assert.ok(sphere.containsPoint(point),'render envelope contains the articulated tail');
      }
    }
  }
});
