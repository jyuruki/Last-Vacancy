import * as THREE from 'three';
import { loadCatalog, loadLibraryModel } from './model-library.js';

// These source collections are authored around the trunk's terrain contact.
// A leaning crown can put the bounding-box centre well away from that point.
const rootedCollections = new Set(['Trees', 'RidgeTrees', 'ValleyTrees']);

// Weighted selection prefers a good fit at native scale. Uniform scale also
// keeps a repeated destination crest identical when viewed from another room.
export function selectScenery(catalog,lot){
  let group=lot.group;
  if(group==='Lost Property'){
    const names=Object.keys(catalog).filter(k=>catalog[k].length&&!catalog[k][0].rigged);
    group=names[lot.collectionKey%names.length];
  }
  const rows=catalog[group]||[],terms=lot.match?lot.match.split('|'):null;
  let chosen=null,sum=0,state=lot.key;
  for(const model of rows) {
    if(model.rigged||terms&&!terms.some(t=>model.name.includes(t)||model.label.includes(t)))continue;
    const [w,d,h]=model.metres, [length,width,height]=lot.selectionSize||lot.size;
    const scale=Math.min(lot.maxScale??1,length/(d*100),width/(w*100),height/(h*100));
    if(!(scale>0))continue;
    const weight=Math.max(.002,w*d*10000*scale**2/(length*width)*Math.sqrt(h*100*scale/height))*Math.min(1,scale);
    sum+=weight;state=(Math.imul(state,196314165)+907633515)>>>0;
    if(!chosen||(state/4294967296)*sum<weight)chosen=model;
  }
  return chosen;
}
export class SurvivalArt {
  constructor(world,options={}){
    this.world=world;this.limit=options.limit??48;this.keep=30;
    this.replaced=new Set();this.hiddenMatrix=new THREE.Matrix4().makeScale(0,0,0);
    this.catalog=options.catalog||null;this.request=options.loadModel||loadLibraryModel;
    this.catalogLoader=options.loadCatalog||loadCatalog;
    this.cache=new Map();this.chosen=new WeakMap();this.pending=0;this.lastCatalogAttempt=-Infinity;
    this.controller=new AbortController();this.clock=0;
    this.matrix=new THREE.Matrix4();this.rotation=new THREE.Matrix4();this.centering=new THREE.Matrix4();this.scale=new THREE.Vector3();
    this.sectors=new Map();
    for(const lot of world.nativeData.scenery){
      const [x,z]=lot.position,key=this.sector(Math.floor(x/2400),Math.floor(z/2400));
      if(!this.sectors.has(key))this.sectors.set(key,[]);this.sectors.get(key).push(lot);
    }
  }
  sector(x,z){return x+'/'+z;}
  async fetchTemplate(row,entry){
    this.pending++;
    try{
      const root=await this.request(row,{signal:this.controller.signal});
      if(this.closed){root.userData.dispose?.();return;}
      root.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(root);
      entry.model=root;entry.extent=bounds.getSize(new THREE.Vector3());
      entry.base=rootedCollections.has(row.group)?new THREE.Vector3():bounds.getCenter(new THREE.Vector3()).setY(bounds.min.y);
      entry.parts=[];
      root.traverse(o=>{
        if(!o.isMesh)return;
        const batch=new THREE.InstancedMesh(o.geometry,o.material,this.limit);
        batch.name='Scenery / '+row.label;batch.count=0;batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        entry.parts.push({batch,local:o.matrixWorld.clone()});this.world.group.add(batch);this.world.fixtureLighting?.apply(batch);
      });
    }catch(error){
      if(!this.closed)entry.retryAt=this.clock+20;
    }finally{entry.loading=false;this.pending--;}
  }
  update(position,time){
    if(this.closed)return;this.clock=time;
    if(!this.catalog){
      if(!this.loadingCatalog&&time-this.lastCatalogAttempt>=15){
        this.loadingCatalog=true;this.lastCatalogAttempt=time;
        this.catalogLoader().then(c=>{if(!this.closed)this.catalog=c;}).catch(()=>{}).finally(()=>{this.loadingCatalog=false;});
      }
      return;
    }
    const x=position.x*100,z=position.z*100,y=position.y*100,cx=Math.floor(x/2400),cz=Math.floor(z/2400),near=[];
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const lot of this.sectors.get(this.sector(cx+i,cz+j))||[]){
      const p=lot.position,dy=y-p[2];if(Math.abs(dy)>2300)continue;
      const distance=(x-p[0])**2+(z-p[1])**2+dy*dy*2;
      if(distance<=4800**2)near.push({lot,distance});
    }
    near.sort((a,b)=>a.distance-b.distance);
    for(const entry of this.cache.values())entry.count=0;
    let visible=0;const replacements=new Set();
    for(const {lot} of near){
      if(visible>=this.limit)break;
      if(!this.chosen.has(lot)){
        const selected=selectScenery(this.catalog,lot);this.chosen.set(lot,selected);
        if(selected&&lot.labelPlaque){
          this.world._nativeText({...lot.labelPlaque,room:lot.room,text:selected.label,height:Math.min(7,96/selected.label.length),color:[243,239,212]});
        }
      }
      const row=this.chosen.get(lot);if(!row)continue;
      let entry=this.cache.get(row);
      if(!entry){
        if(this.pending>=2)continue;
        entry={count:0,used:time};this.cache.set(row,entry);
      }
      entry.used=time;
      if(!entry.model){
        if(this.pending<2&&!entry.loading&&!(time<(entry.retryAt||0))){
          entry.loading=true;this.fetchTemplate(row,entry);
        }
        continue;
      }
      const [depth,width,height]=lot.size,[px,pz,py]=lot.position,b=entry.base,d=entry.extent;
      const scale=Math.min(lot.maxScale??1,.01*width/Math.max(.00001,d.x),.01*height/Math.max(.00001,d.y),.01*depth/Math.max(.00001,d.z));
      this.matrix.makeRotationY((90-lot.yaw)*Math.PI/180).scale(this.scale.setScalar(scale));
      this.matrix.setPosition(px/100,py/100,pz/100);this.centering.makeTranslation(-b.x,-b.y,-b.z);
      this.matrix.multiply(this.centering);
      for(const part of entry.parts)part.batch.setMatrixAt(entry.count,this.rotation.multiplyMatrices(this.matrix,part.local));
      if(this.world.sceneryFallbacks?.has(lot))replacements.add(lot);
      entry.count++;visible++;
    }
    for(const lot of this.replaced)if(!replacements.has(lot))this.showFallback(lot,true);
    for(const lot of replacements)if(!this.replaced.has(lot))this.showFallback(lot,false);
    this.replaced=replacements;
    for(const [row,entry] of this.cache){
      for(const part of entry.parts||[]){
        part.batch.count=entry.count;part.batch.visible=entry.count>0;
        if(entry.count){part.batch.instanceMatrix.needsUpdate=true;part.batch.computeBoundingSphere();}
      }
      if(!entry.count&&!entry.loading&&entry.used<time-4&&this.cache.size>this.keep){this.release(entry);this.cache.delete(row);}
    }
  }
  showFallback(lot,visible){
    for(const {mesh,index,matrix} of this.world.sceneryFallbacks.get(lot)){
      mesh.setMatrixAt(index,visible?matrix:this.hiddenMatrix);
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  release(entry){
    for(const {batch} of entry.parts||[]){batch.removeFromParent();batch.dispose();}
    entry.model?.userData.dispose?.();
  }
  dispose(){
    this.closed=true;this.controller.abort();
    for(const lot of this.replaced)this.showFallback(lot,true);this.replaced.clear();
    for(const e of this.cache.values())this.release(e);
    this.cache.clear();this.sectors.clear();
  }
}
