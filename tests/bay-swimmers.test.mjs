import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {swimmers} from '../src/bay/aquarium.js';
import {tanks,tankShape,shoal} from '../src/bay/fish-data.js';
import {swimPlan,swimAt} from '../src/bay/tank-life.js';
import {dispose} from '../src/bay/kit.js';

const fill=(size,kind)=>{
  const t=tanks[size-1],types=shoal.filter(f=>f.min<=t.max);
  return {size,fish:Array.from({length:t.spots},(_,i)=>{
    const f=kind||types[i%types.length];
    return {id:'f-'+i,kind:f.key,mark:31749,length:Math.min(t.max,f.max)};
  })};
};
for(const [i,t] of tanks.entries()){
  test(t.name+' contains the actual fins, mouths, tails and bubbles at maximum occupancy',()=>{
    const point=new Vector3();
    for(const kind of [null,...shoal.filter(f=>f.min<=t.max)]){
      const tank=fill(i+1,kind),scale=tankShape(tank);
      const root=new Group(),view=swimmers(root,tank),mesh=view.fish.mesh;
      assert.equal(mesh.skeleton.bones.length,2*t.spots);
      let count=0;root.traverse(o=>{if(o.isMesh)count++;});assert.equal(count,2);
      for(let h=0;h<35;h++){
        view.animate(h*.742);root.updateMatrixWorld(true);
        root.traverse(o=>{
          if(!o.isMesh)return;
          const {position,skinIndex}=o.geometry.attributes;
          for(let k=0;k<position.count;k++){
            const transform=skinIndex?o.skeleton.bones[skinIndex.getX(k)].matrixWorld:o.matrixWorld;
            point.fromBufferAttribute(position,k).applyMatrix4(transform);
            if(!(Math.abs(point.x)<.895*scale.x&&Math.abs(point.z)<.375*scale.z&&point.y>.812*scale.y&&point.y<1.41*scale.y))
              assert.fail(JSON.stringify({t,kind,point}));
          }
        });
      }
      mesh.skeleton.computeBoneTexture();dispose(root);
      assert.equal(mesh.skeleton.boneTexture,null);
    }
  });
}
test('continuous turns and independent depths keep the largest shoals moving without stacking',()=>{
  for(const [i,kind] of ['scup','tog','tunny'].entries()){
    const routes=swimPlan(fill(i+1,shoal.find(f=>f.key===kind)));
    assert.equal(routes.length,tanks[i].spots);
    for(let j=0;j<226;j++){
      const t=j*.15,points=routes.map(a=>new Vector3().copy(swimAt(a,t)));
      for(const [n,p] of points.entries()){
        const l=p.distanceTo(swimAt(routes[n],t+1/60));
        assert.ok(l>.001&&l<.012);
        for(let m=0;m<n;m++)assert.ok(p.distanceTo(points[m])>.118);
      }
    }
  }
});
test('a completely empty cabinet still bubbles without allocating a fish skeleton',()=>{
  const root=new Group(),m=swimmers(root,{size:1,fish:[]});m.animate(300);
  assert.equal(m.fish,null);assert.equal(m.school.children.length,1);dispose(root);
});
