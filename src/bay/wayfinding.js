import * as T from 'three';
import {bake,group,box,lit,dispose} from './kit.js';
import {place,places,paths,townGround,townBounds,crewPlace} from './geography.js';
import {mix,within,dist,range,bearing} from './math.js';

export function densify(points,step=2.34){
  const dots=[];let skip=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=range(a,b);
    if(len<.02)continue;
    for(;skip<len;skip+=step){
      const t=skip/len;
      dots.push({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),yaw:bearing(a,b)});
    }
    skip-=len;
  }
  return dots;
}
// Public wayfinding stops at the exterior door. Choosing a route at a back
// counter or upstairs must not snap to an unrelated street behind the shop.
export function startPath(world,p){
  if(world.homePlan?.rooms.some(b=>Math.abs(p.y-b.y)<2.08&&within(p,b)))return place.home.enter;
  if(within(p,place.court))return place.court.enter;
  const inside=world.interiors?.find(b=>within(p,b));
  return inside?.enter||p;
}
const routeLength=points=>points.reduce((sum,v,i)=>i?sum+range(v,points[i-1]):sum,0);
let publicEntries;
export function walkingDistances(world,p){
  const origin=startPath(world,p);
  // Named entrances and the street graph are static, even when friends
  // have moved around town. Only the source moves with the viewer.
  publicEntries??=places.map(l=>paths.nearest(l.enter));
  const routes=paths.projectedRoutes(origin,publicEntries);
  const lengths=new Map(places.map((l,i)=>[l,routeLength(routes[i])]));
  return {x:origin.x,y:origin.y,z:origin.z,lengths};
}
// A moving contact always resolves to a public walking surface. Indoors
// they share the same front step that the reverse journey starts from.
export function meeting(world,actor){
  if(!actor||!actor.id||actor.away||actor.space!=='town')return null;
  const access=startPath(world,actor),inside=access!==actor;
  const {x,y,z}=inside?access:paths.nearest(actor);
  const enter=inside?access:{x,y,z};
  return {name:actor.name,id:'crew-'+actor.id,friend:actor.id,type:'Crew',
    x:actor.x,y:actor.y||0,z:actor.z,job:crewPlace(actor),enter,inside};
}
export function samePin(a,b){
  if(!a||!b)return false;
  if(a.friend||b.friend)return !!a.friend&&a.friend===b.friend;
  return a===b||!!a.id&&a.id===b.id;
}
export function routeFrom(world,p,target){
  const start=startPath(world,p);
  const goal=target.enter||paths.nearest(target);
  const points=paths.route(start,goal);
  const length=routeLength(points);
  return {start,exit:start===p?null:start,goal,points,dots:densify(points),length};
}

export function arrowTemplate(){
  // Local -Z is forward, so the +Z ends of the wings spread outward.
  const a=group(null);
  for(const s of [-1,1]){
    box(a,s*.124,.008,0,.099,.017,.391,lit('#ffc65b'),s*.748);
    box(a,s*.124,-.002,.013,.151,.016,.432,lit('#815026'),s*.748);
  }
  bake(a);
  return a.children[0];
}
function arrowBatch(){
  const mesh=arrowTemplate();
  const batch=new T.InstancedMesh(mesh.geometry,mesh.material,22);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled=false;batch.count=0;
  return batch;
}
const frame=new T.Object3D();
export function arrowMatrix(p,out=new T.Matrix4()){
  const [x0,x1,z0,z1]=townBounds;
  const inside=p.x>=x0&&p.x<=x1&&p.z>=z0&&p.z<=z1;
  const ground=townGround(p.x,p.z,p.y),y=ground< -1?p.y:ground;
  const f=Math.sin(p.yaw),c=Math.cos(p.yaw);
  const sample=(side,ahead)=>{
    const h=townGround(p.x+f*ahead+c*side,p.z-c*ahead+f*side,y);
    return Math.abs(h-y)>.42?y:h;
  };
  const pitch=inside?0:Math.atan2(sample(0,.19)-sample(0,-.19),.38);
  const roll=inside?0:Math.atan2(sample(.19,0)-sample(-.19,0),.38);
  frame.position.set(p.x,y+(inside?.102:.066),p.z);
  frame.rotation.set(pitch,-p.yaw,roll,'YXZ');
  frame.updateMatrix();return out.copy(frame.matrix);
}

const transform=new T.Matrix4();
function positionArrows(r,p){
  const batch=r.arrows;batch.count=0;
  for(const b of r.dots){
    if(dist(b,p)>33||Math.abs(b.y-p.y)>12)continue;
    batch.setMatrixAt(batch.count++,arrowMatrix(b,transform));
    if(batch.count===batch.instanceMatrix.count)break;
  }
  batch.instanceMatrix.needsUpdate=true;
}

export function updateRoute(g,next){
  const reuse=next&&g.guidance?.root.parent===g.world?.dynamic?g.guidance:null;
  if(g.guidance&&!reuse){
    dispose(g.guidance.root);
  }
  g.guidance=null;
  if(!next||g.world.id!=='town')return;
  const p=g.activity?.eye||g.p;
  const root=reuse?.root||group(g.world.dynamic);
  const arrows=reuse?.arrows||arrowBatch();
  if(!reuse)root.add(arrows);
  g.guidance={...routeFrom(g.world,p,next),target:next,arrows,root,source:{x:p.x,y:p.y,z:p.z},check:.2};
  positionArrows(g.guidance,p);
}
export function routeTick(g,dt){
  const r=g.guidance;if(!r||g.world.id!=='town')return;
  r.check-=dt;if(r.check>0)return;r.check=.2;
  const p=g.activity?.eye||g.p;
  if(r.target.friend){
    const a=g.net.actors.get(r.target.friend);
    if(!a||a.space!=='town'||a.away||range(p,a)<2.353){updateRoute(g,null);return;}
    const step=startPath(g.world,a);
    const inside=a!==step;
    if(inside&&step===startPath(g.world,p)){updateRoute(g,null);return;}
    if(((inside||r.target.inside)&&step!==r.target.enter)||range(a,r.target)>3.14){
      const next=meeting(g.world,a);
      if(!next||range(next.enter,r.goal)>1.5){updateRoute(g,next);return;}
      // A friend moving around a room or on a boat can still share the
      // same entrance or pier. Keep the existing dotted route in that case.
      Object.assign(r.target,next);
    }
  }
  if(Math.abs(p.y-r.goal.y)<2.53&&(dist(p,r.goal)<1.889||r.target.door&&dist(p,r.target.door)<1.94)){
    updateRoute(g,null);return;
  }
  const start=startPath(g.world,p);
  if(range(p,r.source)>3.75||r.exit!==(start===p?null:start)){
    updateRoute(g,r.target);return;
  }
  positionArrows(r,p);
}
