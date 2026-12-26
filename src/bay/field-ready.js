import * as T from 'three';
import {clearBestiary,prepareBestiary} from '../bestiary.js';
import {createZombie,prepareWeaponArt,createGun} from '../models.js';
import {group,glow,dispose} from './kit.js';

// A board change can overlap the old room finishing its preview on the GPU.
// Do not release the new cast's animation data with the cancelled room.
let readers=0;
export function reserveCast(venue){
  let held=true;
  readers++;
  return {ready:prepareBestiary(venue),release(){
    if(!held)return;
    held=false;
    if(!--readers)clearBestiary();
  }};
}

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
// Upload only images in reach of the doorway. A simultaneous upload of
// every floor would defeat city streaming. Yield between small batches.
export function entryTextures(scene,camera,weapon,budget=15e6){
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const textures=new Set();
  const remember=map=>{
    if(!map||!map.version||map.isRenderTargetTexture||textures.has(map)||!map.image?.width||map.image.complete===false)return;
    const pixels=map.image.width*map.image.height;
    if(!pixels||pixels>budget)return;
    budget-=pixels;textures.add(map);
  };
  const visit=node=>{
    if(!node.isMesh||!node.material)return;
    for(const m of [].concat(node.material)){
      remember(m.map);remember(m.metalnessMap);remember(m.roughnessMap);remember(m.normalMap);
    }
  };
  weapon?.traverse(visit);
  scene.updateMatrixWorld();
  scene.traverseVisible(node=>{
    if(node.isMesh&&(!node.frustumCulled||frustum.intersectsObject(node)))visit(node);
  });
  return textures;
}
async function stageTextures(g,w,camera,weapon,signal){
  const textures=entryTextures(w.scene,camera,weapon,g.opt.power?8e6:15e6);
  let at=performance.now(),count=0;
  for(const texture of textures){
    if(signal.aborted||g.contextLost)return;
    g.renderer.initTexture(texture);
    if(++count===12||performance.now()-at>3.25){
      await nextFrame();count=0;at=performance.now();
    }
  }
}

function previewPrograms(r,w,cam){
  // The through-door view uses an offscreen target and one clipping plane.
  // Set up exactly that pipeline in a one-pixel target. Never clear or move
  // the user's open view. Restore renderer state before yielding to input.
  const old=r.getRenderTarget(),planes=r.clippingPlanes,shadow=r.shadowMap.needsUpdate;
  const target=new T.WebGLRenderTarget(1,1),blank=new T.Scene();
  target.texture.colorSpace=T.SRGBColorSpace;
  try{
    r.setRenderTarget(target);
    r.clippingPlanes=[new T.Plane(new T.Vector3(0,0,-1),0)];
    r.shadowMap.needsUpdate=false;
    r.render(blank,cam);
    return r.compileAsync(w.scene,cam);
  }finally{
    r.clippingPlanes=planes;
    try{r.render(blank,cam);}
    finally{
      r.setRenderTarget(old);
      r.shadowMap.needsUpdate=shadow;
      target.dispose();
    }
  }
}

async function readyHands(g){
  if(g.opt.power||g.opt.render==='low')return;
  const id=g.s.loadout[0]||'Pistol',packed=g.s.tuning[id]===3;
  try{
    await prepareWeaponArt(id,'default',{packed});
    return createGun(id,'default',{packed});
  }catch{
    // FirstPersonKit also has a lightweight model if asset loading fails.
  }
}

function firstDraw(g,w,cam,weapon){
  const r=g.renderer,old=r.toneMapping;
  const cast=createZombie('normal',0,{venue:w.native.venue});
  const actors=new T.Group(),moment=group(actors);
  // The first arrival can see a resident, a lit device or a salvage beacon
  // immediately. Keep their programs until the room is released.
  // Catalog props stream in independently. Their instance matrices and
  // vertex colours use one program even when the network is still busy.
  const prop=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),1);
  // Packed scenery has RGBA vertices, including opaque models. Three.js
  // chooses a different program for a three-channel attribute.
  prop.geometry.setAttribute('color',new T.Uint8BufferAttribute(new Uint8Array(4*prop.geometry.attributes.position.count).fill(255),4,true));
  moment.add(prop);
  actors.add(cast.group);
  w.native.fixtureLighting.apply(actors);
  glow(moment,0,0,0,1,'#ff9944');
  if(weapon)actors.add(weapon);
  w.cleanup.unshift(()=>{
    cast.group.userData.dispose();prop.dispose();
    dispose(moment);
  });
  try{
    r.toneMapping=T.ACESFilmicToneMapping;
    // compileAsync consumes the current target, lighting and tone mapping
    // synchronously. Leave the office on its own pipeline while the driver works.
    if(g.avatar?.root)r.compile(g.avatar.root,cam,w.scene);
    return Promise.all([r.compileAsync(w.scene,cam),r.compileAsync(actors,cam,w.scene)]);
  }finally{r.toneMapping=old;}
}

export async function prepareEntry(g,w,signal){
  const r=g.renderer;
  if(!r?.compileAsync||g.contextLost||signal.aborted)return;
  const camera=g.camera.clone();
  camera.position.copy(w.native.spawn);camera.position.y+=1.54;
  camera.position.x-=Math.sin(w.spawn.yaw)*1.795;
  camera.position.z+=Math.cos(w.spawn.yaw)*1.795;
  camera.rotation.set(-.03,-w.spawn.yaw,0,'YXZ');
  camera.updateMatrixWorld();
  let weapon,closed=false;
  w.cleanup.unshift(()=>{closed=true;weapon?.userData.dispose();});
  // A slow optional art request must not block the back door or retain the
  // room after a plan change.
  readyHands(g).then(model=>{
    if(closed||signal.aborted)model?.userData.dispose();
    else weapon=model;
  });
  try{
    await nextFrame();
    if(!signal.aborted&&!g.contextLost){
      // The avatar's sleeves are hidden until they reach for the handle.
      if(g.avatar?.root)r.compile(g.avatar.root,camera,g.world.scene);
      w.native.sceneryArt?.update(w.native.spawn,0);
      await previewPrograms(r,w,camera);
    }
    await nextFrame();
    if(!signal.aborted&&!g.contextLost){
      await firstDraw(g,w,camera,weapon);
      if(!signal.aborted&&!g.contextLost)await stageTextures(g,w,camera,weapon,signal);
      return;
    }
  }catch(error){
    // A driver without an asynchronous path can still render on first use.
    if(!signal.aborted)console.warn('The room will finish drawing at the door',error);
  }
}
