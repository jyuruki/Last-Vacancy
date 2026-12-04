import * as THREE from 'three';
import { loadCatalog, loadLibraryModel } from './model-library.js';
import { clearSight } from './relics.js';

function canvasTexture(width,height,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  paint(canvas.getContext('2d'));
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

export function createRelicArt(scene,gift,position) {
  const root=new THREE.Group(), spin=new THREE.Group();
  root.name=gift.label; root.position.copy(position); root.add(spin);
  const tint=new THREE.Color(...gift.tint), hex='#'+tint.getHexString();
  // An additive halo stays visible during the range request. Unlike another
  // point light it does not change the venue's shader variants in either eye.
  const glowMap=canvasTexture(64,64,ctx=>{
    const glow=ctx.createRadialGradient(32,32,0,32,32,32);
    glow.addColorStop(0,'#fff'); glow.addColorStop(.27,'rgba(255,255,255,.66)');
    glow.addColorStop(1,'rgba(255,255,255,0)'); ctx.fillStyle=glow; ctx.fillRect(0,0,64,64);
  });
  const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:tint,opacity:.6,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  root.add(glow);
  const captionMap=canvasTexture(512,112,ctx=>{
    ctx.fillStyle='rgba(8,16,20,.95)'; ctx.fillRect(0,0,512,112);
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillStyle=hex; ctx.font='bold 36px Arial,sans-serif'; ctx.fillText(gift.label.toUpperCase(),256,31,482);
    ctx.fillStyle='#fff'; ctx.font='28px Arial,sans-serif'; ctx.fillText(gift.effect,256,79,482);
  });
  const caption=new THREE.Sprite(new THREE.SpriteMaterial({map:captionMap,depthWrite:false,toneMapped:false}));
  caption.position.y=.48; caption.scale.set(1.5,.328,1); caption.visible=false; root.add(caption);
  const bar=new THREE.Sprite(new THREE.SpriteMaterial({color:tint,depthWrite:false,toneMapped:false}));
  bar.position.y=.318; bar.scale.set(1.5,.012,1); bar.visible=false; root.add(bar);
  scene.add(root);
  const controller=new AbortController();
  let model=null, nextSight=0;
  async function load(){
    try {
      const catalog=await loadCatalog();
      if (controller.signal.aborted) return;
      const descriptor=catalog.Wonder?.find(row=>row.name===gift.id);
      if (!descriptor) throw new Error('Missing Wonder catalog entry '+gift.id);
      model=await loadLibraryModel(descriptor,{signal:controller.signal});
      if (controller.signal.aborted) { model.userData.dispose(); model=null; return; }
      const bounds=new THREE.Box3().setFromObject(model), size=bounds.getSize(new THREE.Vector3());
      const scale=.54/Math.max(.0001,size.x,size.y,size.z);
      const centered=new THREE.Group(); centered.scale.setScalar(scale);
      model.position.sub(bounds.getCenter(new THREE.Vector3())); centered.add(model); spin.add(centered);
    } catch(error) { if (!controller.signal.aborted) console.warn('Relic artwork unavailable',gift.id,error); }
  }
  load();
  return {
    update(age,eye,world) {
      const beat=Math.sin(age*3.2), reveal=THREE.MathUtils.smoothstep(age,0,.28);
      spin.position.y=glow.position.y=.05*beat;
      spin.rotation.set(.14*beat,age*THREE.MathUtils.degToRad(48),0);
      spin.scale.setScalar(reveal);
      glow.scale.setScalar((.87+.07*beat)*reveal);
      if (age>=nextSight) {
        nextSight=age+.12;
        caption.visible=bar.visible=root.position.distanceToSquared(eye)<=6.2**2 && clearSight(world,eye,root.position);
      }
      bar.scale.x=1.5*Math.max(0,1-age/30);
    },
    dispose() {
      controller.abort(); root.removeFromParent(); model?.userData.dispose(); model=null;
      glowMap.dispose(); captionMap.dispose(); glow.material.dispose(); caption.material.dispose(); bar.material.dispose();
    }
  };
}
