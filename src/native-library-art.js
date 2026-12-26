import * as THREE from 'three';
import { loadCatalog, loadLibraryModel } from './model-library.js';
import { nativeComponentMatrix } from './native-mesh-transform.js';

const sessions=new WeakMap();
const sourcePrefix='/Game/Library/';

export function nativeLibraryKey(path){
  if(typeof path!=='string'||!path.startsWith(sourcePrefix))return null;
  const [group,asset]=path.slice(sourcePrefix.length).split('/');
  const name=asset?.split('.')[0];
  return group&&name?.startsWith('SM_')?group+'/'+name.slice(3):null;
}

export function nativeLibraryPlacement(raw){
  const matrix=nativeComponentMatrix(raw);
  const [lo,hi]=raw.nativeBounds;
  const box=new THREE.Box3(new THREE.Vector3(lo[0],lo[2],lo[1]).multiplyScalar(.01),
    new THREE.Vector3(hi[0],hi[2],hi[1]).multiplyScalar(.01)).applyMatrix4(matrix);
  return {raw,key:nativeLibraryKey(raw.path),matrix,box,center:box.getCenter(new THREE.Vector3()),radius:box.getSize(new THREE.Vector3()).length()/2};
}

// Capture metadata identifies the actual chosen model. Do not repeat the C++
// reservoir selection in JS: a different RNG/order can replace the prop or fit.
class NativeLibraryAssets {
  constructor(data,{catalogLoader=loadCatalog,loadModel=loadLibraryModel}={}){
    this.records=(data.externalMeshes||[]).filter(r=>nativeLibraryKey(r.path)).map(nativeLibraryPlacement);
    this.catalogLoader=catalogLoader;this.loadModel=loadModel;
    this.models=new Map();this.pending=new Map();this.controller=new AbortController();
  }
  async catalog(){
    if(!this.catalogPromise)this.catalogPromise=this.catalogLoader().then(groups=>{
      this.index=new Map(Object.entries(groups).flatMap(([group,rows])=>rows.map(row=>[group+'/'+row.name,row])));
      for(const record of this.records)if(!this.index.has(record.key))throw new Error('The original Terminal Zero prop is missing: '+record.key);
      return this.index;
    });
    return this.catalogPromise;
  }
  async get(key){
    if(this.closed)throw new DOMException('Map art loading cancelled.','AbortError');
    if(this.models.has(key))return this.models.get(key);
    if(!this.pending.has(key)){
      const request=(async()=>{
        const index=await this.catalog(),row=index.get(key);
        if(!row)throw new Error('Unknown captured source model: '+key);
        const model=await this.loadModel(row,{signal:this.controller.signal});
        if(this.closed){model.userData.dispose?.();throw new DOMException('Map art loading cancelled.','AbortError');}
        // The PC importer assigns M_LibraryPaint to these static assets.
        model.traverse(object=>{if(object.isMesh)for(const material of [].concat(object.material||[]))material.roughness=.72;});
        model.updateMatrixWorld(true);this.models.set(key,model);return model;
      })().finally(()=>this.pending.delete(key));
      this.pending.set(key,request);
    }
    return this.pending.get(key);
  }
  release(key){const model=this.models.get(key);if(model){model.userData.dispose?.();this.models.delete(key);}}
  dispose(){if(this.closed)return;this.closed=true;this.controller.abort();for(const key of this.models.keys())this.release(key);}
}

/** Load the actual nearby furnishings before exposing the spawn view. More
 * distant blocks stream their source instances as the player approaches. */
export async function prepareNativeLibrary(data,options={}){
  if(!(data.externalMeshes||[]).some(r=>nativeLibraryKey(r.path)))return null;
  let assets=sessions.get(data);
  if(!assets){assets=new NativeLibraryAssets(data,options);sessions.set(data,assets);}
  try{
    await assets.catalog();
    const [x,z,y]=data.spawn.feet,spawn=new THREE.Vector3(x,y,z).multiplyScalar(.01);
    const initial=[...new Set(assets.records.filter(p=>p.box.distanceToPoint(spawn)<=22&&
      (p.raw.room===data.startingRoom||Math.abs(p.center.y-spawn.y)<8)).map(p=>p.key))];
    let next=0;
    await Promise.all(Array.from({length:Math.min(4,initial.length)},async()=>{
      while(next<initial.length){const key=initial[next++];await assets.get(key);}
    }));
    return assets;
  }catch(error){assets.dispose();sessions.delete(data);throw error;}
}

export class NativeLibraryArt {
  constructor(world,options={}){
    this.world=world;this.assets=sessions.get(world.nativeData)||new NativeLibraryAssets(world.nativeData,options);
    sessions.delete(world.nativeData);
    this.entries=new Map();this.clock=0;this.limit=options.limit??1400;this.keep=options.keep??100;
    this.chunks=new Map();this.preparing=new Map();this.unclaimedSince=new Map();
    this.matrix=new THREE.Matrix4();
    this.stats={placements:this.assets.records.length,visible:0,loading:0,failed:0};
  }
  async prepareChunk(records,position,{signal}={}){
    const placements=records.filter(r=>nativeLibraryKey(r.path)).map(nativeLibraryPlacement);
    const keys=[...new Set(placements.filter(record=>record.box.distanceToPoint(position)<16).map(r=>r.key))];
    const cancelled=()=>{if(signal?.aborted||this.closed)throw new DOMException('Map art loading cancelled.','AbortError');};
    cancelled();
    for(const key of keys)this.preparing.set(key,(this.preparing.get(key)||0)+1);
    let next=0;
    let abort;
    try{
      const work=Promise.all(Array.from({length:Math.min(4,keys.length)},async()=>{
        while(next<keys.length){cancelled();await this.assets.get(keys[next++]);cancelled();}
      }));
      if(signal)await Promise.race([work,new Promise((_,reject)=>{
        abort=()=>reject(new DOMException('Map art loading cancelled.','AbortError'));
        signal.addEventListener('abort',abort,{once:true});
        if(signal.aborted)abort();
      })]);else await work;
      cancelled();return placements;
    }finally{
      signal?.removeEventListener('abort',abort);
      for(const key of keys){const count=this.preparing.get(key)-1;if(count)this.preparing.set(key,count);else this.preparing.delete(key);}
    }
  }
  addChunk(id,placements){
    this.removeChunk(id);this.chunks.set(id,new Set(placements));this.assets.records.push(...placements);
    this.stats.placements=this.assets.records.length;
  }
  removeChunk(id){
    const records=this.chunks.get(id);if(!records)return;
    this.assets.records=this.assets.records.filter(record=>!records.has(record));this.chunks.delete(id);
    this.stats.placements=this.assets.records.length;
  }
  install(key,model){
    const entry={model,parts:[],used:this.clock,capacity:0,records:[]};
    model.traverse(object=>{if(object.isMesh)entry.parts.push({geometry:object.geometry,material:object.material,local:object.matrixWorld.clone(),batch:null});});
    this.entries.set(key,entry);return entry;
  }
  resize(entry,count){
    if(count<=entry.capacity)return;
    entry.capacity=2**Math.ceil(Math.log2(Math.max(4,count)));
    for(const part of entry.parts){
      part.batch?.removeFromParent();part.batch?.dispose();
      const batch=part.batch=new THREE.InstancedMesh(part.geometry,part.material,entry.capacity);
      batch.name='Original captured library / '+entry.model.name;
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.world.group.add(batch);
      this.world.fixtureLighting?.apply(batch);
    }
  }
  update(position,time){
    if(this.closed)return;this.clock=time;
    const visible=[];
    for(const record of this.assets.records){
      const room=this.world.rooms[record.raw.room];
      if(room&&!room.group.visible)continue;
      const distance=record.box.distanceToPoint(position),range=record.radius<.42?34:record.radius<1.8?85:185;
      if(distance<=range&&(!this.world.renderFilter||this.world.renderFilter.propVisible(record,position,distance)))visible.push({record,distance});
    }
    visible.sort((a,b)=>a.distance-b.distance);
    for(const entry of this.entries.values())entry.records.length=0;
    let shown=0;
    for(const {record} of visible.slice(0,this.limit)){
      let entry=this.entries.get(record.key);
      const model=this.assets.models.get(record.key);
      if(!entry&&model)entry=this.install(record.key,model);
      if(!entry){
        this.retryAt??=new Map();
        if(this.assets.pending.size<4&&!this.assets.pending.has(record.key)&&time>=(this.retryAt.get(record.key)??0)){
          this.assets.get(record.key).catch(error=>{
            if(!this.closed&&error.name!=='AbortError'){
              this.retryAt.set(record.key,this.clock+10);this.stats.failed++;
              console.warn('Original Terminal Zero prop will retry:',record.key,error.message);
            }
          });
        }
        continue;
      }
      entry.used=time;entry.records.push(record);shown++;
    }
    for(const [key,entry] of this.entries){
      this.resize(entry,entry.records.length);
      for(const part of entry.parts){
        if(!part.batch)continue;
        part.batch.count=entry.records.length;part.batch.visible=part.batch.count>0;
        if(part.batch.count){
          entry.records.forEach((record,index)=>part.batch.setMatrixAt(index,this.matrix.multiplyMatrices(record.matrix,part.local)));
          part.batch.instanceMatrix.needsUpdate=true;part.batch.computeBoundingBox();part.batch.computeBoundingSphere();
        }
      }
      if(!entry.records.length&&entry.used<time-8&&this.entries.size>this.keep){
        for(const part of entry.parts){part.batch?.removeFromParent();part.batch?.dispose();}
        this.entries.delete(key);this.assets.release(key);
      }
    }
    // A canceled block may finish an already shared model request. Such a
    // preload has no instance entry, so retire it under the same cache budget.
    for(const key of this.assets.models.keys()){
      if(this.entries.has(key)||this.preparing.has(key)){this.unclaimedSince.delete(key);continue;}
      if(!this.unclaimedSince.has(key))this.unclaimedSince.set(key,time);
      if(this.unclaimedSince.get(key)<time-8&&this.assets.models.size>this.keep){
        this.assets.release(key);this.unclaimedSince.delete(key);
      }
    }
    this.stats.visible=shown;this.stats.loading=this.assets.pending.size;
  }
  dispose(){
    if(this.closed)return;this.closed=true;
    for(const entry of this.entries.values())for(const part of entry.parts){part.batch?.removeFromParent();part.batch?.dispose();}
    this.entries.clear();this.chunks.clear();this.assets.dispose();
  }
}
