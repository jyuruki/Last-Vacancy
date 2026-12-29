import * as T from 'three';
import {damp,dist,wrap} from './math.js';
import {group,dispose} from './kit.js';
import {product} from './catalogue.js';
import {parcelGuide} from './cartons.js';

export function cabinetInUse(g,item){
  return item?.kind==='cabinet'&&g.pixel?.sessions.has('repaired-'+item.id);
}
export function cabinetWarning(g,plan){
  if(!g.pixel?.sessions.size)return '';
  for(const item of g.s.home.items)if(cabinetInUse(g,item)){
    const now=plan.items.find(o=>o.id===item.id);
    if(!now||['kind','x','y','z','rot'].some(k=>item[k]!==now[k]))return 'The cabinet is in use';
  }
  return '';
}

const inHouse=v=>v.x>=-14.94&&v.x<=15&&v.z>=-18.4&&v.z<=6.42&&v.y>=0&&v.y<6.3;
function pose(q,id,grip,bad){
  // Never forward a carton record, stored fish or a not-yet-installed ID.
  const rot=Math.round(wrap(q.rot||0)*2/Math.PI);
  return {id,kind:q.kind,x:q.x,y:q.y,z:q.z,rot:rot*Math.PI/2,grip:!!grip,bad:!!bad,
    size:q.kind==='tank'?(q.aquarium?.size||1):undefined};
}
export function furniturePose(mode){
  if(mode?.id!=='place'||mode.door||!mode.next||!mode.source||!inHouse(mode.next))return;
  return pose(mode.next,mode.fromShelf?'':mode.source.id,mode.grip,mode.reason);
}
export function guestFurniture(home,a,v){
  // Remote edits are a non-solid visual suggestion. Guests can propose
  // movement of an installed piece only. The host supplies its actual model.
  if(!v||a.seat||a.space!=='town'||a.held!=='arrange'||typeof v.id!=='string')return;
  if(![v.x,v.y,v.z,v.rot].every(Number.isFinite)||!inHouse(v)||dist(a,v)>4.79||
    Math.abs(a.y-v.y)>2.78||Math.abs(v.rot)>6.284)return;
  const item=home.items.find(q=>q.id===v.id);
  if(!item||item.kind==='carton'||!Object.hasOwn(product,item.kind))return;
  return pose({...item,x:v.x,y:v.y,z:v.z,rot:v.rot},item.id,v.grip,v.bad);
}

function drawGuide(w,h,v,screen){
  const root=group(w.dynamic,v.x,v.y,v.z,v.rot);
  const tint={color:new T.Color()};
  const item=h.items.find(b=>b.id===v.id&&b.kind===v.kind);
  const sample=item||{kind:v.kind,aquarium:{size:v.size||1,theme:0,layout:0,fish:[]}};
  parcelGuide(root,sample,h,tint);
  if(item&&product[item.kind]?.type==='surface'){
    const c=Math.cos(item.rot),s=Math.sin(item.rot);
    for(const child of h.items)if(child.parent===item.id){
      const ghost=parcelGuide(root,child,h,tint),x=child.x-item.x,z=child.z-item.z;
      ghost.position.set(x*c-z*s,child.y-item.y,x*s+z*c);
      ghost.rotation.y=child.rot-item.rot;
    }
  }
  return {root,color:tint.color,screen};
}

// Keep outlines local to the removable house layer. One outline per player
// lives only while the preview is nearby, including late joins and reconnects.
export function watchFurniture(g,w){
  const objects=w.placementGuides=new Map();
  w.update.push((dt,eye)=>{
    const net=g.net;
    if(!net?.active&&!objects.size)return;
    for(const ghost of objects.values())ghost.live=false;
    if(net?.active)for(const [id,a] of net.actors){
      const v=a.placing;
      if(a.away||!v||a.space!=='town'||dist(eye,v)>14||Math.abs(eye.y-v.y)>3.25)continue;
      if(a.held!=='place'&&a.held!=='arrange'&&!a.held?.startsWith('box:'))continue;
      const screen=v.id+'/'+v.kind+'/'+(v.size||1);
      let ghost=objects.get(id);
      if(!ghost||ghost.screen!==screen){
        if(ghost)dispose(ghost.root);
        ghost=drawGuide(w,g.homeData(),v,screen);objects.set(id,ghost);
      }
      ghost.live=true;
      const {root}=ghost;
      for(const k of ['x','y','z'])root.position[k]=damp(root.position[k],v[k],22,dt);
      root.rotation.y+=wrap(v.rot-root.rotation.y)*(1-Math.exp(-dt*21));
      ghost.color.set(v.bad?'#ff825b':id===net.hostId?'#60f0bb':'#ffd173');
    }
    for(const [id,ghost] of objects)if(!ghost.live){
      dispose(ghost.root);objects.delete(id);
    }
  });
}
