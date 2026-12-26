import * as T from 'three';

// Room meshes are generated in local coordinates and split by paint. Keep
// their exact transforms, but submit one instance list per surface and
// primitive for the entire visible interior. Never change the collision data.
const ranges=[35,64,Infinity];

export function encloseInstance(box,array,i,origin){
  const x=array[i+12]+origin.x,y=array[i+13]+origin.y,z=array[i+14]+origin.z;
  const X=(Math.abs(array[i])+Math.abs(array[i+4])+Math.abs(array[i+8]))*.5;
  const Y=(Math.abs(array[i+1])+Math.abs(array[i+5])+Math.abs(array[i+9]))*.5;
  const Z=(Math.abs(array[i+2])+Math.abs(array[i+6])+Math.abs(array[i+10]))*.5;
  const a=box.min,b=box.max;
  a.x=Math.min(a.x,x-X);a.y=Math.min(a.y,y-Y);a.z=Math.min(a.z,z-Z);
  b.x=Math.max(b.x,x+X);b.y=Math.max(b.y,y+Y);b.z=Math.max(b.z,z+Z);
}
function copyTransform(a,i,out,j,origin){
  for(let k=0;k<16;k++)out[j+k]=a[i+k];
  out[j+12]+=origin.x;out[j+13]+=origin.y;out[j+14]+=origin.z;
}
function write(attribute,len){
  if(!len)return;
  attribute.clearUpdateRanges();attribute.addUpdateRange(0,len*attribute.itemSize);
  attribute.needsUpdate=true;
}
class Layer{
  constructor(type,material){
    this.type=type;this.material=material;this.total=0;this.chunks=[];this.dirty=true;
  }
  collect(source,room,index,regions,mutable){
    const origin=source.parent.position,atts=source.instanceMatrix.array;
    const chunks=new Map();
    for(let i=0;i<source.count;i++){
      const k=i*16,x=atts[k+12],y=atts[k+13],z=atts[k+14];
      const span=Math.max(
        Math.abs(atts[k])+Math.abs(atts[k+4])+Math.abs(atts[k+8]),
        Math.abs(atts[k+1])+Math.abs(atts[k+5])+Math.abs(atts[k+9]),
        Math.abs(atts[k+2])+Math.abs(atts[k+6])+Math.abs(atts[k+10]));
      const tier=span<.42?0:span<1.25?1:2;
      const key=index+'/'+Math.floor(x/10)+'/'+Math.floor(y/5)+'/'+Math.floor(z/10)+'/'+tier;
      let piece=chunks.get(key);
      if(!piece){
        let area=regions.get(key);
        if(!area){
          area={box:new T.Box3(),near:false,room,tier,show:false,layers:[]};
          regions.set(key,area);
        }
        piece={source,origin,area,indices:[],mutable};
        this.chunks.push(piece);area.layers.push(this);
        chunks.set(key,piece);
      }
      encloseInstance(piece.area.box,atts,k,origin);
      piece.indices.push(i);
    }
    this.total+=source.count;
  }
  finish(root,geo){
    const mesh=this.mesh=new T.InstancedMesh(geo,this.material,this.total);
    mesh.name='Native primitives · visible '+this.type;
    mesh.renderOrder=-9100;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(this.total*3),3).setUsage(T.DynamicDrawUsage);
    const matrices=this.matrices=new Float32Array(this.total*16);
    const colors=this.colors=new Float32Array(this.total*3);
    let start=0;
    // Keep spatial neighbours together. The original large arrays may now
    // be collected apart from lots whose scenery can still stream in.
    this.chunks=this.chunks.map(({indices,origin,source,area,mutable})=>{
      const n=indices.length,offset=start;
      for(const i of indices){
        copyTransform(source.instanceMatrix.array,i*16,matrices,start*16,origin);
        const paint=source.instanceColor.array;
        colors[3*start]=paint[3*i];colors[3*start+1]=paint[3*i+1];colors[3*start+2]=paint[3*i+2];
        if(mutable?.ids.has(i))mutable.rows.push({i,start,layer:this,origin});
        start++;
      }
      return {area,count:n,matrices:matrices.subarray(offset*16,start*16),colors:colors.subarray(offset*3,start*3)};
    });
    root.add(mesh);
  }
  draw(geo){
    const mesh=this.mesh;
    mesh.geometry=geo;
    if(!this.dirty)return;
    this.dirty=false;
    let count=0;
    for(const chunk of this.chunks){
      if(!chunk.area.show)continue;
      mesh.instanceMatrix.array.set(chunk.matrices,count*16);
      mesh.instanceColor.array.set(chunk.colors,count*3);
      count+=chunk.count;
    }
    mesh.count=count;mesh.visible=count>0;
    write(mesh.instanceMatrix,count);write(mesh.instanceColor,count);
  }
}

export class FieldBatches{
  constructor(world){
    this.world=world;
    const byPaint=new Map(),regions=new Map();
    const moving=this.moving=new Map();
    for(const records of world.sceneryFallbacks.values())for(const {mesh,index} of records){
      if(!moving.has(mesh))moving.set(mesh,{ids:new Set(),rows:[],version:mesh.instanceMatrix.version});
      moving.get(mesh).ids.add(index);
    }
    const geo=world.nativePrimitives;
    const read=(root,room,index)=>{
      for(const source of [...root.children]){
        if(!source.isInstancedMesh||!source.name.startsWith('Native primitives '))continue;
        const type=geo.indexOf(source.geometry);
        if(type<0||!source.instanceColor)continue;
        const key=type+'/'+source.material.id;
        if(!byPaint.has(key))byPaint.set(key,new Layer(type,source.material));
        byPaint.get(key).collect(source,room,index,regions,moving.get(source));
        source.removeFromParent();source.dispose();
      }
    };
    read(world.group,null,-1);
    for(const room of world.rooms)read(room.group,room,room.id);
    this.regions=Array.from(regions.values());
    this.layers=Array.from(byPaint.values());
    this.full=[geo[0],new T.CylinderGeometry(.5,.5,1,10),new T.SphereGeometry(.5,10,7)];
    this.low=[geo[0],new T.CylinderGeometry(.5,.5,1,7),new T.SphereGeometry(.5,7,5)];
    for(const list of [this.full,this.low])for(const mesh of list)world._geometries.add(mesh);
    for(const layer of this.layers)layer.finish(world.group,this.full[layer.type]);
  }
  draw(eye,visible,low){
    const geometry=low?this.low:this.full;
    const p=eye.position;
    for(const region of this.regions){
      const {box,room,tier}=region;
      let show=!room||room.group.visible;
      if(show&&tier!==2){
        const limit=ranges[tier]*(low?.72:1)*(region.near?1.16:1);
        show=region.near=box.distanceToPoint(p)<limit;
      }
      if(show)show=visible(box,eye);
      if(show===region.show)continue;
      region.show=show;
      for(const layer of region.layers)layer.dirty=true;
    }
    // SurvivalArt replaces individual placeholder props once the package
    // arrives, and restores them when it is evicted. It still owns the source.
    for(const [source,record] of this.moving){
      const attribute=source.instanceMatrix;
      if(attribute.version===record.version)continue;
      record.version=attribute.version;
      for(const {i,start,layer,origin} of record.rows){
        copyTransform(attribute.array,i*16,layer.matrices,start*16,origin);
        layer.dirty=true;
      }
    }
    for(const layer of this.layers)layer.draw(geometry[layer.type]);
  }
  dispose(){
    for(const layer of this.layers){layer.mesh.removeFromParent();layer.mesh.dispose();}
    this.moving.clear();
  }
}
