import {Bins} from './space.js';
import {citySigns} from './city-signs.js';

// Keep the collision map and all travel choices resident. Only the draw list
// is filtered. A1 shafts open from the concourse at 0 m to the street at
// 15 m. Some routes run on elevated bridges above the skyline between stops.
export class DistrictView{
  constructor(world,opt={}){
    this.world=world;this.opt=opt;this.signs=citySigns;
    if(world.cityArt)world.cityArt.options.bayCity=true;
    this.drawings=(world._nativeMeshes||[]).filter(o=>o.userData.nativeSource?.cityCells);
    this.exits=(world.nativeData.city?.exits||[]).map(e=>({x:e.door[0]/100,z:e.door[1]/100,top:e.landing?.[0]/100}));
    this.hash=new Bins(40);this.faces=[];this.live=[];
    for(const face of world._occluders){
      const {min,max}=face.box;
      this.hash.insert({x:(min.x+max.x)/2,z:(min.z+max.z)/2,w:max.x-min.x,d:max.z-min.z,face});
    }
  }
  get lean(){return this.opt.power||this.opt.render==='low'||this.throttle;}
  tier(block,p,level,above){
    if(!above)return 0;
    const [[x,z],[xx,zz]]=block.bounds;
    const d=Math.hypot(Math.max(x*.01-p.x,0,p.x-xx*.01),Math.max(z*.01-p.z,0,p.z-zz*.01));
    // A passing train can see the skyline and street facades. It won't
    // need every price tag or shelf in the blocks along the bridge.
    if(this.coach)return d<(level?106:82)?1:0;
    const scale=this.lean?.72:1;
    if(d<(level===2?53:39)*scale)return 2;
    return d<(level?132:111)*scale?1:0;
  }
  prepare(p){
    this.p=p;
    // The large street mesh starts just above 8 m. Include its entire base
    // from the bottom of every exit, before the stairs are in view.
    this.city=p.y>2.35||p.y>-.52&&this.exits.some(e=>(e.x-p.x)**2+(e.z-p.z)**2<42**2);
    this.upper=p.y>11.58;
    this.street=p.y>15.12&&!this.exits.some(e=>Math.abs(e.z-p.z)<10&&p.x>=e.top-15&&p.x<=e.x+8);
    this.rail=p.y<-.5;
    const {live,faces}=this;
    live.length=0;faces.length=0;
    for(const b of this.hash.query(p.x,p.z,30,live))faces.push(b.face);
    return faces;
  }
  render(eyes,hidden){
    const frustum=eyes[0].frustum,p=this.p;
    const omit=o=>{if(o.visible){o.visible=false;hidden.push(o);}};
    for(const mesh of this.drawings)if(mesh.visible&&!selectCells(mesh,p,frustum,this.lean))omit(mesh);
    for(const b of this.world.cityArt?.blocks||[]){
      if(!b.group)continue;
      if(!this.city){omit(b.group);continue;}
      for(const o of b.owned){
        if(!o.visible)continue;
        if(o.name==='Street lettering'){
          const {min:a,max:c}=o.geometry.boundingBox;
          if(squared(a.x,a.y,a.z,c.x,c.y,c.z,p)>67**2)omit(o);
        }else if(!selectCells(o,p,frustum,this.lean))omit(o);
      }
    }
  }
  propVisible(record,p,d){
    if(p.y>11&&record.box.max.y<6.5||p.y<-4&&record.box.min.y>5.5)return false;
    const cap=record.radius<.42?14:record.radius<1.8?29:record.radius<5?57:117;
    return d<cap*(this.lean?.8:1);
  }
  show({box,object}){
    const {min,max}=box,p=this.p;
    if(!this.city&&(min.y>7.95||object.name.startsWith('PC39/City/')))return false;
    if(this.upper&&max.y<-2.2)return false;
    if(this.street&&max.y<12.1)return false;
    // A wall on the other side of a station cannot be seen through the
    // tunnel shell. Its connecting ramp or stair still shares this band.
    if(this.rail&&min.y-p.y>10.35)return false;
    const dx=Math.max(0,min.x-p.x,p.x-max.x),dz=Math.max(0,min.z-p.z,p.z-max.z);
    if(dx*dx+dz*dz>(this.city?412**2:153**2))return false;
    if(this.rail&&max.y<p.y-9.65)return false;
    return true;
  }
}

const squared=(ax,ay,az,bx,by,bz,p)=>{
  const x=Math.max(ax-p.x,0,p.x-bx),y=Math.max(ay-p.y,0,p.y-by),z=Math.max(az-p.z,0,p.z-bz);
  return x*x+y*y+z*z;
};
const box=({ax,ay,az,bx,by,bz})=>({min:{x:ax,y:ay,z:az},max:{x:bx,y:by,z:bz}});
const limits=[23**2,59**2,173**2,484**2];

export function selectCells(mesh,p,frustum,power=false){
  const raw=mesh.userData.nativeSource,cells=raw?.cityCells;
  if(!cells)return true;
  let changed=false;
  for(const c of cells){
    const distance=squared(c.ax,c.ay,c.az,c.bx,c.by,c.bz,p);
    const threshold=limits[c.tier]*(power&&c.tier<2?.66:1)*(c.near?1.32:1);
    c.near=distance<threshold;
    const show=c.near&&frustum.intersectsBox(c.box??=box(c));
    if(show!==c.show){c.show=show;changed=true;}
  }
  const geometry=mesh.geometry,index=geometry.index;
  if(changed){
    const data=raw.indexArray;
    let b=0;
    for(const c of cells)if(c.show){
      index.array.set(data.subarray(c.start,c.start+c.length),b);b+=c.length;
    }
    geometry.setDrawRange(0,b);
    if(b){
      index.clearUpdateRanges();index.addUpdateRange(0,b);
      index.needsUpdate=true;
    }
  }
  return geometry.drawRange.count>0;
}
