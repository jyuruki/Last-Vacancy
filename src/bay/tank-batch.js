import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {fishModel} from './fish-art.js';
import {swimAt,swimPlan} from './tank-life.js';
import {tankShape} from './fish-data.js';

// The normal product models have a moving body and a hinged tail. Give
// each piece a rigid bone in a single mesh per cabinet. Geometry stays
// still on the GPU and only the small joint palette changes each frame.
export function schoolMesh(school,a){
  const paths=swimPlan(a),parts=[],bones=[],rigs=[];
  if(!paths.length)return null;
  let material;
  for(const path of paths){
    const fish=fishModel(null,path.f,false);
    fish.root.scale.setScalar(path.length);
    for(const group of [fish.trunk,fish.tail]){
      const bone=new T.Bone(),index=bones.length;
      bones.push(bone);
      for(const mesh of [...group.children]){
        const geo=mesh.geometry,n=geo.attributes.position.count;
        const ids=new Uint8Array(n*4),weights=new Uint8Array(n*4);
        for(let i=0;i<n;i++){ids[i*4]=index;weights[i*4]=255;}
        geo.setAttribute('skinIndex',new T.Uint8BufferAttribute(ids,4));
        geo.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4,true));
        material=mesh.material;parts.push(geo);mesh.removeFromParent();
      }
      group.add(bone);
    }
    rigs.push({fish,path,motion:{}});
  }
  const geometry=mergeGeometries(parts);
  for(const geo of parts)geo.dispose();
  const mesh=new T.SkinnedMesh(geometry,material),scale=tankShape(a);
  mesh.name='Aquarium school';mesh.userData.mobile=true;
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,1.105*scale.y,0),1.1*scale.x);
  const skeleton=new T.Skeleton(bones,bones.map(()=>new T.Matrix4()));
  mesh.bind(skeleton,new T.Matrix4());
  geometry.addEventListener('dispose',()=>skeleton.dispose());
  school.add(mesh);
  for(const {fish} of rigs)mesh.add(fish.root);
  const animate=t=>{
    for(const {path,fish,motion} of rigs){
      const p=swimAt(path,t,motion);
      fish.root.position.copy(p);
      fish.root.rotation.set(0,p.yaw,p.pitch,'YXZ');
      fish.swim(p.tail,p.strength);
    }
  };
  animate(0);
  return {mesh,animate,targets:rigs.map(({fish,path})=>({root:fish.root,catch:path.f}))};
}
