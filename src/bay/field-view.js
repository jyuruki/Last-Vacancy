import * as T from 'three';
import {FieldBatches} from './field-batches.js';
import {venueSigns} from './field-signs.js';
import {TrailRidges} from './trail-grid.js';

// The artwork has many colour buckets, but only two primitive shapes per
// rigid assembly. Dials, gates, jets, phones and other moving parts retain
// their local pivots. Material tint moves to the instance instead.
export function fitDevice(art,state){
  const {root,prize,dial,jets,slats}=state.art;
  const moving=new Set([jets]);
  for(const {slat,lip} of slats||[]){moving.add(slat.group.mesh);moving.add(lip.group.mesh);}
  const matrix=new T.Matrix4();
  for(const parent of [root,prize,dial]){
    if(!parent)continue;
    const groups=new Map();
    for(const child of parent.children){
      if(!child.isInstancedMesh||moving.has(child)||child.material.transparent)continue;
      if(!groups.has(child.geometry))groups.set(child.geometry,[]);
      groups.get(child.geometry).push(child);
    }
    for(const [geometry,sources] of groups){
      if(sources.length<2)continue;
      const count=sources.reduce((n,mesh)=>n+mesh.count,0);
      const mesh=new T.InstancedMesh(geometry,art._material(0xffffff),count);
      let at=0;
      for(const source of sources){
        source.updateMatrix();
        for(let i=0;i<source.count;i++){
          source.getMatrixAt(i,matrix);matrix.premultiply(source.matrix);
          mesh.setMatrixAt(at,matrix);mesh.setColorAt(at++,source.material.color);
        }
        source.removeFromParent();source.dispose();
      }
      mesh.computeBoundingBox();mesh.computeBoundingSphere();parent.add(mesh);
    }
  }
  art.world.fixtureLighting.apply(root);
  if(prize?.parent!==root&&prize)art.world.fixtureLighting.apply(prize);
}

function bound(object,pad,state=null,item=null){
  object.updateWorldMatrix(true,true);
  const box=new T.Box3().setFromObject(object).expandByScalar(pad);
  return {object,box,state,item};
}

// The source panorama can have a radius over a kilometre. Place it at
// the far depth of each camera, preserving perspective and sky UVs.
export function fitPanorama(object){
  if(!object.isMesh||object.renderOrder!==100000||object.material.fog!==false)return;
  object.frustumCulled=false;
  const m=object.material;
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n gl_Position.z = gl_Position.w;');
  };
  m.customProgramCacheKey=()=>'bay-sky-v1';
}

export function drawTrail(mesh,eyes,visible,lean,ridges){
  const raw=mesh.userData.nativeSource;
  let changed=false;
  const trim=raw.tag==='TimberlineUndergrowth'||raw.tag==='TimberlineWildRiverbed';
  const limit=lean?39:68,far=raw.farDistance*(lean?.69:1);
  for(const c of raw.trailCells){
    const box=c.box??=new T.Box3(new T.Vector3(c.ax,c.ay,c.az),new T.Vector3(c.bx,c.by,c.bz));
    let show=false,distance=Infinity;
    for(const eye of eyes){
      if(!visible(box,eye)||ridges?.blocked(c))continue;
      if(trim||c.farLength)distance=Math.min(distance,box.distanceToPoint(eye.position));
      if(trim&&distance>limit+(c.show?9:0))continue;
      show=true;
    }
    if(show&&c.farLength){
      const coarse=distance>far+(c.coarse?0:7);
      if(coarse!==c.coarse){c.coarse=coarse;changed=true;}
    }
    if(c.show!==show){changed=true;c.show=show;}
  }
  const geometry=mesh.geometry;
  if(changed){
    const src=raw.trailIndex||raw.indexArray,index=geometry.index;
    let n=0;
    for(const c of raw.trailCells)if(c.show){
      const count=c.coarse?c.farLength:c.length,at=c.coarse?c.farStart:c.start;
      index.array.set((c.coarse?raw.farIndex:src).subarray(at,at+count),n);n+=count;
    }
    geometry.setDrawRange(0,n);
    if(n){
      index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true;
    }
  }
  return geometry.drawRange.count>0;
}

export class FieldView{
  constructor(opt){this.options=opt;this.devices=[];this.captions=[];this.trails=[];}
  signs(world,labels){
    if(typeof document==='undefined'||labels.length<8)return false;
    this.captions=venueSigns(world,labels);
    return true;
  }
  build(world){
    this.world=world;
    if(!world.metroPlan)this.shell=new FieldBatches(world);
    if(world.venue==='Nature')this.trails=world._nativeMeshes.filter(m=>m?.userData.nativeSource?.trailCells);
    if(world.nativeData?.trailGrid)this.ridges=new TrailRidges(world.nativeData);
  }
  belts(world,moving,belts){
    if(!belts.length)return;
    const bySurface=new Map();
    for(const belt of belts){
      const m=world._batchPalette[world.nativePalette.indexOf(belt.material)];
      if(!m)continue;
      if(!bySurface.has(m))bySurface.set(m,[]);
      bySurface.get(m).push(belt);
    }
    const tapes=[];
    for(const [material,items] of bySurface){
      if(items.length<2)continue;
      const mesh=new T.InstancedMesh(items[0].geometry,material,items.length);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for(const [i,belt] of items.entries()){
        mesh.setColorAt(i,belt.material.color);
        belt.removeFromParent();
      }
      moving.add(mesh);
      tapes.push({mesh,items});
    }
    return {
      update(){
        for(const {mesh,items} of tapes){
          for(let i=0;i<items.length;i++){
            const b=items[i];
            b.updateMatrix();mesh.setMatrixAt(i,b.matrix);
          }
          mesh.instanceMatrix.needsUpdate=true;
          if(!mesh.boundingSphere)mesh.computeBoundingSphere();
        }
      },
      dispose(){for(const {mesh} of tapes)mesh.dispose();}
    };
  }
  fit(devices){
    const {world}=this;
    world.group.traverse(fitPanorama);
    for(const [item,state] of devices.states){
      if(!state.art)continue;
      fitDevice(devices.art,state);
      this.devices.push(bound(state.art.root,.218,state,item));
    }
    for(const label of devices.art?.labels||[])label.mesh.material.forceSinglePass=true;
    for(const item of world.interactables){
      if(!item.nativeArt||!item.model?.visible)continue;
      const pad=item.type==='door'?.175:.424;
      this.devices.push(bound(item.model,pad,null,item));
    }
  }
  show(eyes,hidden,visible){
    const eye=eyes[0];
    const lean=this.options.power||this.options.render==='low';
    this.shell?.draw(eye,visible,lean);
    const ridges=eyes.length===1?this.ridges:null;
    ridges?.prepare(eye.position);
    for(const m of this.trails)if(m.visible&&!drawTrail(m,eyes,visible,lean,ridges)){
      hidden.push(m);m.visible=false;
    }
    for(const paint of this.captions)paint(eye,visible,lean);
    // A swinging shutter, spray, overhead press or passing train can leave
    // the base footprint. Its own parts retain per-mesh frustum tests.
    for(const {object,box,state,item} of this.devices){
      if(!object.visible||state?.active||item?.door?.opened||box.isEmpty())continue;
      if(!visible(box,eye)){hidden.push(object);object.visible=false;}
    }
  }
  dispose(){
    this.shell?.dispose();
    // Instance attributes belong to the mesh, not to its shared primitive.
    for(const {object} of this.devices)object.traverse(part=>{
      if(part.isInstancedMesh)part.dispose();
    });
    this.devices.length=this.captions.length=this.trails.length=0;
  }
}

const gateLabels={Chain:'UNHOOK',Shutter:'RAISE',Swing:'PUSH',CourtService:'UNCLIP',MarketDelivery:'CLEAR',MallEscalator:'RELEASE'};
// The export has both a numeric cost and lettering on each side of the
// physical gate. The lettering is baked before the use prompt exists.
export function prepareStations(stations){
  const keep=stations.filter(s=>![3,4,6].includes(s.kind));
  for(const raw of keep){
    raw.price=0;
    for(const sign of raw.art?.texts||[])if(/^\s*\d+\s*PTS\s*$/i.test(sign.text)){
      sign.text=raw.kind===1?gateLabels[raw.item]||'OPEN':'READY';
    }
  }
  return keep;
}
