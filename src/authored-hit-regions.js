import * as THREE from 'three';

const fits=new WeakMap();
const clamp=THREE.MathUtils.clamp;
const vec=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const localRay=new THREE.Ray(), inverse=new THREE.Matrix4(), sphere=new THREE.Sphere();
const box=new THREE.Box3(), point=vec(), hit=vec(), end=vec(), center=vec(), axisScale=vec();

function fitTemplate(rig,species){
  const mesh=rig.mesh,bones=mesh.skeleton.bones,geometry=mesh.geometry;
  const positions=geometry.getAttribute('position'),indices=geometry.getAttribute('skinIndex');
  const bounds=bones.map(()=>new THREE.Box3());
  for(let i=0;i<positions.count;i++)bounds[indices.getX(i)].expandByPoint(point.fromBufferAttribute(positions,i));
  const rest=new Map(),origins=bones.map(bone=>{
    const p=bone.position.clone().add(rest.get(bone.parent)||vec());rest.set(bone,p);return p;
  });
  const crown=Math.max(1.55,...bounds.map((b,i)=>b.isEmpty()?0:origins[i].y+b.max.y+.06));
  // Keep ornaments in the visual clearance above, but use only the source
  // body's vertices for its fifteen core damage regions (MotelBestiary.cpp).
  geometry.userData.authoredCoreBounds?.forEach((bound,i)=>{bounds[i]=bound;});
  const regions=[];
  const volume=(i,region,offset,half)=>regions.push({i,region,offset,half});
  const capsule=(i,region,offset,radius,height)=>regions.push({i,region,offset,radius,height});
  for(let i=0;i<15;i++){
    if(bounds[i].isEmpty())continue;
    const bound=bounds[i],size=bound.getSize(vec()).multiplyScalar(.5),c=bound.getCenter(vec());
    if(i===0)volume(i,'torso',vec(0,.02,0),vec(clamp(.79*size.x,.14,.29),.10,clamp(.76*size.z,.11,.28)));
    else if(i===1){
      const h=clamp(bones[2].position.y,.32,.70),half=vec(clamp(.77*size.x,.14,.36),h*.27,clamp(.72*size.z,.11,.30));
      for(const f of [.25,.74])volume(i,'torso',vec(0,h*f,0),half);
    }else{
      const head=i===2,region=head?'head':bones[i].name.replace(/Elbow|Hand/,'Arm').replace(/Knee|Foot/,'Leg');
      if([11,14].includes(i)){
        volume(i,region,c,vec(clamp(size.x,.04,.12),clamp(size.y,.04,.10),clamp(size.z,.04,.21)));
      }else{
        const radius=clamp(.76*Math.min(size.z,size.x),.04,head?.21:.15);
        capsule(i,region,vec(clamp(c.x,-.14,.14),head?clamp(c.y,.07,.22):c.y,clamp(c.z,-.15,.20)),radius,clamp(.93*size.y,radius,head?.26:.36));
      }
    }
  }
  if(species===5)volume(0,'torso',vec(0,.28,-.37),vec(.29,.37,.38));
  if(species===8)for(const [name,motion] of rig.sprites||[]){
    const i=bones.findIndex(b=>b.name===name);
    if(motion===1&&i>=15&&!bounds[i].isEmpty())volume(i,'torso',vec(0,.03,.03),bounds[i].getSize(vec()).multiplyScalar(.41));
  }
  return {regions,crown};
}
export function authoredHitRig(rig,species){
  let fit=fits.get(rig.mesh.geometry);
  if(!fit){fit=fitTemplate(rig,species);fits.set(rig.mesh.geometry,fit);}
  return fit;
}

function capsuleHit(ray,offset,radius,height,sweep){
  const r=radius+sweep,half=height-radius,dx=ray.origin.x-offset.x,dz=ray.origin.z-offset.z;
  const d=ray.direction,aa=d.x*d.x+d.z*d.z,bb=dx*d.x+dz*d.z,cc=dx*dx+dz*dz-r*r;
  let nearest=Infinity;
  if(aa>1e-8&&bb*bb>=aa*cc){
    const root=Math.sqrt(bb*bb-aa*cc);
    for(const t of [(-bb-root)/aa,(-bb+root)/aa]){
      if(t>=0&&Math.abs(ray.origin.y+d.y*t-offset.y)<=half)nearest=Math.min(nearest,t);
    }
  }
  for(const sign of [-1,1]){
    sphere.center.copy(offset);sphere.center.y+=sign*half;sphere.radius=r;
    if(ray.intersectSphere(sphere,end))nearest=Math.min(nearest,end.distanceTo(ray.origin));
  }
  return Number.isFinite(nearest)?ray.at(nearest,point):null;
}

export function authoredRayHit(enemy,ray,limit,sweep=0){
  const {rig,hitFit}=enemy,bones=rig.mesh.skeleton.bones;
  // Updating the hierarchy once keeps contacts aligned even before the first render.
  rig.group.updateWorldMatrix(true,true);
  let best=null;
  for(const region of hitFit.regions){
    const bone=bones[region.i],matrix=bone.matrixWorld;
    center.copy(region.offset).applyMatrix4(matrix);
    axisScale.setFromMatrixScale(matrix);
    const localBound=region.half?region.half.length():region.height;
    const largest=Math.max(axisScale.x,axisScale.y,axisScale.z);
    if(ray.distanceSqToPoint(center)>(localBound*largest+sweep)**2)continue;
    localRay.copy(ray).applyMatrix4(inverse.copy(matrix).invert());
    const pad=sweep/Math.max(.01,Math.min(axisScale.x,axisScale.y,axisScale.z));
    let found;
    if(region.half){
      box.min.copy(region.offset).sub(region.half).addScalar(-pad);
      box.max.copy(region.offset).add(region.half).addScalar(pad);
      found=localRay.intersectBox(box,point);
    }else found=capsuleHit(localRay,region.offset,region.radius,region.height,pad);
    if(!found)continue;
    hit.copy(found).applyMatrix4(matrix);const distance=ray.origin.distanceTo(hit);
    if(distance<=limit&&(!best||distance<best.distance))best={enemy,distance,headshot:region.region==='head',region:region.region,point:hit.clone()};
  }
  return best;
}
