import * as T from 'three';
import {segmentBox,dist,clamp,TAU} from './math.js';
import {inGarden} from './garden.js';

const lights={
  lamp:[1.323,'#ffd899',2.65],beacon:[1.087,'#ffb973',2.331],
  neon:[.383,'#ff6445',2.69,.211],ferry:[.924,'#ffbd76',2.293],
  nature:[1.081,'#ffad47',2.381,.1],rail:[.405,'#9cdedb',2.191,.213]
};
export function placedLight(item,chart,plan){
  if(item.on===false||!Object.hasOwn(lights,item.kind))return;
  const [height,color,radius,reach=0]=lights[item.kind];
  const x=item.x+Math.sin(item.rot)*reach,z=item.z+Math.cos(item.rot)*reach;
  const yard=inGarden(plan,item),floor=item.y>3?3.26:.04;
  const a=yard?null:chart.near(x,z,floor);
  return {x,z,y:item.y+height,floor,radius,a,tone:{color,power:.607},id:item.id};
}
export function lampReachable(w,a,item){
  if(!w||!a||!item||!Object.hasOwn(lights,item.kind)||a.space!=='town'||a.away)return false;
  if(w.objects?.get('item:'+item.id)?.disabled)return false;
  if(Math.abs(item.y-a.y)>2.59||dist(a,item)>2.525)return false;
  const [height,,,reach=0]=lights[item.kind];
  const aim={x:item.x+Math.sin(item.rot)*reach,y:item.y+height,z:item.z+Math.cos(item.rot)*reach};
  return w.sight({x:a.x,y:a.y+1.56,z:a.z},aim,.002,'item:'+item.id)>.978;
}
function poolEdges(o,plan){
  const from={x:o.x,y:o.floor+.391,z:o.z};
  // The wall base, closed threshold and step opening clip the pool. Do
  // this once per placement, with no new ray casts during a frame.
  const barriers=plan.walls.filter(b=>Math.abs(o.x-b.x)<b.w*.5+o.radius&&Math.abs(o.z-b.z)<b.d*.5+o.radius);
  for(const d of plan.doors){
    if(dist(d,o)>o.radius+1)continue;
    const side=Math.abs(Math.sin(d.dir))>.5;
    barriers.push({x:d.x,y:(d.y||.04)+1,z:d.z,w:side?.121:d.w,d:side?d.w:.121,h:2});
  }
  if(o.floor>3)barriers.push({...plan.stairs.gap,y:3.66,h:1.2});
  if(!o.a&&plan.garden)barriers.push(...plan.garden.rails);
  const edges=[];
  for(let i=0;i<24;i++){
    const a=i*TAU/24,dx=Math.sin(a)*o.radius,dz=Math.cos(a)*o.radius;
    const to={x:o.x+dx,y:from.y,z:o.z+dz};
    let len=1;
    for(const b of barriers)len=Math.min(len,segmentBox(from,to,b,.002));
    edges.push({dx,dz,len});
  }
  return edges;
}
export function addLightPools(w,stuff,items){
  const lamps=stuff.emitters=[],plan=w.homePlan;
  stuff.lamps=[];
  for(const item of items){
    const l=placedLight(item.on===false?{...item,on:true}:item,w.rooms,plan);
    if(l)lamps.push({...l,item});
  }
  for(const p of w.gardenBulbs||[])lamps.push({...p,floor:.04,radius:2.243,a:null,tone:{color:'#ffbe69',power:.391}});
  if(!lamps.length)return;
  const vertices=[],colors=[],triangles=[];
  for(const o of lamps){
    const edges=poolEdges(o,plan),tint=new T.Color(o.tone.color);
    const s=vertices.length/3,n=edges.length;
    o.begin=colors.length;
    for(let j=0;j<=4;j++)for(const [i,{dx,dz,len}] of edges.entries()){
      const h=Math.min(j*.25,len);
      const v=(1-h*h)**3*(o.id?.86:.543);
      vertices.push(o.x+dx*h,o.floor+(o.a?.009:.023),o.z+dz*h);
      colors.push(tint.r*v,tint.g*v,tint.b*v);
      if(j>0){
        const a=s+(j-1)*n+i,b=s+(j-1)*n+(i+1)%n;
        triangles.push(a,a+n,b+n);
        if(j>1)triangles.push(a,b+n,b);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  const base=new Float32Array(colors);
  for(let i=0;i<lamps.length;i++){
    const o=lamps[i];
    o.rgb=base.subarray(o.begin,lamps[i+1]?.begin??base.length);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(triangles);geometry.computeBoundingSphere();
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.13});
  const pools=stuff.lightPools=new T.Mesh(geometry,mat);
  pools.renderOrder=2;stuff.root.add(pools);
  updateLightPools(stuff,!!w.night,true);
}
export function updateLightPools(stuff,night,near){
  const pools=stuff?.lightPools;
  if(!pools)return;
  pools.visible=near;
  if(!near)return;
  const rgb=pools.geometry.attributes.color;
  let dirty=false;
  for(const o of stuff.emitters){
    const enabled=!o.id||o.item.on!==false&&stuff.things?.[o.id]?.visible!==false;
    if(o.enabled===enabled)continue;
    o.enabled=enabled;
    if(enabled)rgb.array.set(o.rgb,o.begin);
    else rgb.array.fill(0,o.begin,o.begin+o.rgb.length);
    dirty=true;
  }
  if(dirty){
    rgb.needsUpdate=true;
    stuff.lamps=stuff.emitters.filter(o=>o.enabled);
  }
  pools.material.opacity=night?.229:.061;
}
// A lamp can light the avatar and walls using the existing point-light
// slot. It belongs to one room only, including when directly under the loft.
export function localLamp(stuff,area,eye,nearest,d){
  const lamps=stuff?.lamps;
  if(!lamps?.length)return nearest;
  let best=nearest,score=d;
  for(const o of lamps){
    if(o.a!==area||Math.abs(o.floor-eye.y)>1.94||o.id&&stuff.things[o.id]?.visible===false)continue;
    const r=dist(o,eye);
    if(r>o.radius+1.291)continue;
    const weight=clamp(r/(o.radius+1.291));
    const cost=r*(.573+weight*.474);
    if(cost<score){score=cost;best=o;}
  }
  return best;
}
