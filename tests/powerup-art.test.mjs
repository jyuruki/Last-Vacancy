import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {POWERUP_BADGES, makePowerupBadge} from '../src/powerup-art.js';

const sourceMarks={
  MaxAmmo:{ink:[[0,2],[-7,3],[7,3],[0,-9.4]],enamel:[[-3.5,1],[4,-12]]},
  InfiniteAmmo:{ink:[[0,0],[12.8,0]],enamel:[[7,0],[0,13]]},
  Nuke:{ink:[[0,0],[0,8]],enamel:[[7,1],[0,-9]]},
  InstaKill:{ink:[[0,6],[0,-6]],enamel:[[-4.5,2.1],[4.5,2.1],[0,-2.1]]},
  DoublePoints:{ink:[[-8,-7],[7.5,-1.5]],enamel:[[0,6],[-8,2]]}
};

function swatch(mesh,x,y,side) {
  const ray=new THREE.Raycaster(new THREE.Vector3(x*side/100,y/100,side),new THREE.Vector3(0,0,-side));
  const hits=ray.intersectObject(mesh,false);
  assert.ok(hits.length,'enamel badge should be solid at the sampled point');
  return new THREE.Color().fromBufferAttribute(mesh.geometry.attributes.color,hits[0].face.a);
}

for (const [type,marks] of Object.entries(sourceMarks)) test(type+' retains its native marks on both faces under any exposure',()=>{
  const badge=makePowerupBadge(type);
  const ink=new THREE.Color(...POWERUP_BADGES[type].tint);
  const dark=new THREE.Color(.018,.033,.030);
  assert.equal(badge.name,POWERUP_BADGES[type].label+' enamel badge');
  assert.equal(badge.material.isMeshBasicMaterial,true);
  assert.equal(badge.material.toneMapped,false);
  for(const side of [1,-1]){
    for(const [label,points] of Object.entries(marks)){
      const correct=label==='ink'?ink:dark;
      for(const [x,y] of points) {
        const col=swatch(badge,x,y,side);
        assert.ok(Math.abs(col.r-correct.r)+Math.abs(col.g-correct.g)+Math.abs(col.b-correct.b)<1e-6,
          `${type} ${label} at ${x},${y}, side ${side}: ${col.toArray()}`);
      }
    }
  }
  badge.geometry.computeBoundingBox();
  const box=badge.geometry.boundingBox;
  assert.ok(Math.abs(box.max.x-box.min.x-.46)<1e-6);
  assert.ok(Math.abs(box.max.y-box.min.y-.46)<1e-6);
  badge.geometry.dispose(); badge.material.dispose();
});

test('older headsets accept only registered power-ups',t=>{
  const hasOwn = Object.hasOwn;
  t.after(() => { Object.hasOwn = hasOwn; });
  Object.hasOwn = undefined;
  const badge = makePowerupBadge('MaxAmmo');
  badge.geometry.dispose();
  badge.material.dispose();
  assert.equal(makePowerupBadge('constructor'),null);
  assert.equal(makePowerupBadge('Carpenter'),null);
  assert.equal(new Set(Object.values(POWERUP_BADGES).map(x=>x.tint.toString())).size,5);
});
