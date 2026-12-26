import * as T from 'three';
import {citySigns} from './city-signs.js';

// Group static signs by paint sheet. Only the index list changes as a
// corridor comes into view. Interactive panels keep independent textures.
export function signSheet(object,world){
  const geometry=object.geometry,index=geometry.index,attr=geometry.attributes.position;
  const corner=new T.Vector3();
  const spans=object.userData.spans.map(({room,height},i)=>{
    const box=new T.Box3();
    for(let k=0;k<4;k++)box.expandByPoint(corner.fromBufferAttribute(attr,4*i+k));
    box.expandByScalar(.008);
    return {object,box,source:i*4,room:world.rooms[room],height,show:null,near:false};
  });
  delete object.userData.spans;
  object.frustumCulled=false;
  object.name='Station lettering';
  index.setUsage(T.DynamicDrawUsage);
  return function draw(eye,visible,low){
    let changed=false;
    for(const item of spans){
      const {room,box}=item;
      let must=!room||room.group.visible;
      if(must&&world.renderFilter)must=world.renderFilter.show(item);
      if(must){
        const cap=Math.max(24,item.height*157)*(low?.77:1)*(item.near?1.15:1);
        item.near=box.distanceToPoint(eye.position)<cap;
        must=item.near&&visible(box,eye);
      }
      if(must!==item.show){changed=true;item.show=must;}
    }
    if(!changed)return;
    let i=0;
    for(const item of spans)if(item.show){
      const v=item.source;
      index.array[i++]=v;index.array[i++]=v+1;index.array[i++]=v+2;
      index.array[i++]=v;index.array[i++]=v+2;index.array[i++]=v+3;
    }
    object.visible=i>0;
    geometry.setDrawRange(0,i);
    if(i>0){index.clearUpdateRanges();index.addUpdateRange(0,i);index.needsUpdate=true;}
  };
}
export function venueSigns(world,raw){
  const signs=citySigns(world.group,raw,true);
  return signs.map(mesh=>{
    world._geometries.add(mesh.geometry);
    world.materials.set('signs-'+mesh.id,mesh.material);
    world.textures.add(mesh.material.map);
    return signSheet(mesh,world);
  });
}
