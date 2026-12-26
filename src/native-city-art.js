import * as THREE from 'three';
import { generateNativeCityBlockAsync, remapNativeCityChunk } from './native-runtime.js';
import { nativePosition, nativeQuaternion } from './native-collision.js';

const ZERO=new THREE.Vector3();

export function nativeCityTier(block,position,tier,above){
  if(!above)return 0;
  const [[x,z],[xx,zz]]=block.bounds;
  const distance=Math.hypot(Math.max(x/100-position.x,0,position.x-xx/100),Math.max(z/100-position.z,0,position.z-zz/100));
  return distance<(tier===2?80:62)?2:distance<(tier?174:146)?1:0;
}

/** Source-authored blocks stream independently of permanent collision. One
 * worker at a time mirrors the PC's nearest-block scheduling and prevents a
 * large city from allocating every shop interior on a phone at startup. */
export class NativeCityArt {
  constructor(world,{generate=generateNativeCityBlockAsync}={}){
    this.world=world;this.generate=generate;
    const data=world.nativeData;
    this.options={venue:'TerminalZero',worldVersion:5,size:data.size,seed:data.nativeSeed??data.seed,facilitySeed:data.facilitySeed};
    this.blocks=data.city.blocks.map((block,index)=>({block,id:block.id??index,tier:0,want:0,group:null,far:[],retryAt:0}));
    this.byId=new Map(this.blocks.map(state=>[state.id,state]));
    for(const mesh of world._nativeMeshes){
      const match=/^PC39\/City\/(\d+)\/Distant(?:\/|$)/.exec(mesh.name);
      if(match)this.byId.get(Number(match[1]))?.far.push(mesh);
    }
    this.position=new THREE.Vector3();this.clock=0;
    this.stats={pending:false,detailed:0,middle:0,failures:0};
  }
  above(position){
    const eye=position.y+1.68;
    if(eye>2.5)return true;
    if(eye<=0)return false;
    return (this.world.nativeData.city.exits||[]).some(exit=>Math.hypot(position.x-exit.door[0]/100,position.z-exit.door[1]/100)<23.5);
  }
  update(position,time){
    if(this.closed)return;this.position.copy(position);this.clock=time;
    const above=this.above(position);
    let candidate=null,score=Infinity;
    for(const state of this.blocks){
      state.want=this.world.renderFilter?.tier?.(state.block,position,state.tier,above)??nativeCityTier(state.block,position,state.tier,above);
      if(!state.want){if(state.tier)this.release(state);continue;}
      if(state.want===state.tier||state.retryAt>time)continue;
      const [[x,z],[xx,zz]]=state.block.bounds;
      const distance=Math.hypot(Math.max(x/100-position.x,0,position.x-xx/100),Math.max(z/100-position.z,0,position.z-zz/100))+(state.tier>state.want?60:0);
      if(distance<score){score=distance;candidate=state;}
    }
    if(this.pending&&!this.pending.state.want)this.pending.controller.abort();
    if(candidate&&!this.pending)this.load(candidate,candidate.want);
    this.stats.detailed=this.blocks.filter(s=>s.tier===2).length;
    this.stats.middle=this.blocks.filter(s=>s.tier===1).length;
  }
  async load(state,tier){
    const controller=new AbortController();this.pending={state,controller};this.stats.pending=true;
    try{
      const capture=await this.generate(this.options,state.id,{signal:controller.signal,tier});
      if(this.closed||!state.want)return;
      const chunk=remapNativeCityChunk(this.world.nativeData,capture);
      const placements=await this.world.libraryArt.prepareChunk(chunk.externalMeshes||[],this.position,{signal:controller.signal});
      if(this.closed||!state.want)return;
      const group=new THREE.Group();group.name=`Native city block ${state.id} / tier ${tier}`;
      const owned=[];
      try{
        for(const raw of chunk.meshes||[])owned.push(this.world._nativeMesh(raw,group,ZERO));
        if(this.world.renderFilter?.signs)owned.push(...this.world.renderFilter.signs(group,chunk.texts||[]));
        else for(const raw of chunk.texts||[])owned.push(this.world._nativeText(raw,group,ZERO));
        for(const raw of chunk.shapes||[]){
          if(raw[0]===3||raw[13]===false)continue;
          const primitive=this.world.nativePrimitives[raw[0]];if(!primitive)throw new Error('Unknown captured city primitive.');
          const rgb=chunk.palette[raw[1]],material=new THREE.MeshStandardMaterial({color:new THREE.Color().setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,THREE.SRGBColorSpace),roughness:.86});
          const mesh=new THREE.Mesh(primitive.clone(),material);
          mesh.position.copy(nativePosition(raw.slice(2,5)));mesh.quaternion.copy(nativeQuaternion(raw[8],raw[9],raw[10]));mesh.scale.set(raw[5]/100,raw[7]/100,raw[6]/100);
          group.add(mesh);owned.push(mesh);
        }
      }catch(error){this.disposeMeshes(owned);throw error;}
      this.release(state);
      state.group=group;state.owned=owned;state.tier=tier;
      this.world.group.add(group);this.world.fixtureLighting?.apply(group);
      this.world.libraryArt.addChunk(state.id,placements);
      for(const far of state.far)far.visible=false;
    }catch(error){
      if(!this.closed&&error.name!=='AbortError'){
        state.retryAt=this.clock+12;this.stats.failures++;
        console.warn(`Terminal Zero city block ${state.id} will retry:`,error.message);
      }
    }finally{if(this.pending?.controller===controller)this.pending=null;this.stats.pending=false;}
  }
  disposeMeshes(objects){
    for(const object of objects){
      if(!object)continue;
      object.removeFromParent();this.world._geometries.delete(object.geometry);object.geometry.dispose();
      for(const material of [].concat(object.material||[])){
        if(material.map?.isCanvasTexture){this.world.textures.delete(material.map);material.map.dispose();}
        for(const [key,value] of this.world.materials)if(value===material)this.world.materials.delete(key);
        material.dispose();
      }
    }
  }
  release(state){
    if(state.group){state.group.removeFromParent();this.disposeMeshes(state.owned||[]);state.group=null;state.owned=null;}
    this.world.libraryArt?.removeChunk(state.id);state.tier=0;
    for(const far of state.far)far.visible=true;
  }
  dispose(){
    if(this.closed)return;this.closed=true;this.pending?.controller.abort();
    for(const state of this.blocks)this.release(state);
  }
}
