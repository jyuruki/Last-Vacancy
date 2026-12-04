import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from './assets-manifest.js';
import { loadBinaryModel } from './binary-model.js';

export const GALLERY_MODELS=['SM_Armillary','SM_RegattaCup','SM_ServiceClock','SM_WatchLamp'];
export const GALLERY_PRINTS=['HarbourDial','LaneRegistry'];

// Each gallery owns one small set of templates; stand copies share their GPU
// resources. Keep ownership here so refreshing the curator never disposes a
// geometry that another stand still uses.
export async function loadGalleryArt({signal,loadModel,loadTexture}={}) {
  const models={},textures={};let disposed=false;
  const loader=new GLTFLoader(),imageLoader=new THREE.TextureLoader();
  const dispose=()=>{
    if(disposed)return;disposed=true;
    const geometries=new Set(),materials=new Set(),maps=new Set(Object.values(textures));
    for(const root of Object.values(models))root.traverse(o=>{
      if(o.geometry)geometries.add(o.geometry);
      for(const material of [].concat(o.material||[]))materials.add(material);
    });
    for(const material of materials){for(const value of Object.values(material))if(value?.isTexture)maps.add(value);material.dispose();}
    for(const resource of [...geometries,...maps])resource.dispose();
  };
  const results=await Promise.allSettled([
    ...GALLERY_MODELS.map(async name=>{
      models[name]=loadModel?await loadModel(name): (await loadBinaryModel(loader,assetUrl(`assets/gallery/${name}.glb`))).scene;
    }),
    ...GALLERY_PRINTS.map(async name=>{
      const texture=loadTexture?await loadTexture(name):await imageLoader.loadAsync(assetUrl(`assets/gallery/${name}.png`));
      texture.colorSpace=THREE.SRGBColorSpace;textures[name]=texture;
    })
  ]);
  const error=results.find(r=>r.status==='rejected');
  if(signal?.aborted||error){dispose();throw signal?.aborted?new DOMException('Gallery loading cancelled.','AbortError'):error.reason;}
  return {models,textures,dispose};
}
