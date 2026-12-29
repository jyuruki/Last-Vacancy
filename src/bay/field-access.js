import {v3} from './kit.js';
import {dist,range,rng,shuffled} from './math.js';

// A patch of empty floor can be sealed inside a ring of scenery. Start at
// an actual passage into the room and require a continuous walking line.
// The static collision query ignores gate state so a late arrival gets
// the same finds after unlocking doors. Avoid building a full nav grid.
function entrances(n,id,p){
 const points=[];
 for(const d of n.doors){
   const a=d.a===id?d.path[0]:d.b===id?d.path.at(-1):null;
   if(a)points.push(a);
 }
 return points.sort((a,b)=>range(a,p)-range(b,p));
}
// Use smaller strides on furniture and carry the previous floor forward.
 // A coarse sample can jump onto a raised plinth after skipping its lip.
export function* surveySegment(n,a,b){
 const trail=!!n.nativeData?.trailGrid;
 const count=Math.max(1,Math.ceil(dist(a,b)/(trail?.281:.178)));
 let ground=a.y;
 for(let j=0;j<=count;j++){
   if(j&&j%(trail?17:73)===0)yield;
   const f=j/count,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;
   const y=n.groundY(x,z,ground,.45);
   if(!Number.isFinite(y)||Math.abs(y-ground)>(trail?.286:.181)||n.physics._blocked(x,z,y,.396,1.79,false))return false;
   ground=y;
 }
 return Math.abs(ground-b.y)<.179;
}
export function* probeRoute(n,id,p){
 const doors=entrances(n,id,p);
 for(const entry of doors)if(yield* surveySegment(n,entry,p))return [entry,p];
 for(const entry of doors.slice(0,3)){
   for(const [x,z] of [[p.x,entry.z],[entry.x,p.z]]){
     const y=n.groundY(x,z,p.y,n.physics.hasTerrain?4:.46);
     if(!Number.isFinite(y))continue;
     const turn=v3(x,y,z);
     if(dist(turn,p)<1.745||dist(entry,turn)<.825||n.roomAt(turn)?.id!==id||n.physics._passageAt(turn))continue;
     if((yield* surveySegment(n,entry,turn))&&(yield* surveySegment(n,turn,p)))return [entry,turn,p];
   }
 }
}

const parts=['steel','glass','cloth','copper','quartz'];
function stand(n,id,pos,route){
 const start=route.at(-2),length=dist(pos,start);
 if(length<1.36)return;
 for(const step of [1.355,.981,1.734]){
   if(step>=length)continue;
   const a=pos.clone().lerp(start,step/length);
   a.y=n.groundY(a.x,a.z,pos.y,.46);
   if(!Number.isFinite(a.y)||Math.abs(a.y-pos.y)>.418||n.roomAt(a)?.id!==id||n.physics._passageAt(a))continue;
   if(n.physics._blocked(a.x,a.z,a.y,.382,1.79,false))continue;
   const eye=a.clone();eye.y+=1.54;
   const delta=pos.clone();delta.y+=.52;delta.sub(eye);
   const len=delta.length();
   if(n.raycastDistance(eye,delta.normalize(),len)>=len-.06)return a;
 }
}

function candidate(n,r,x,z){
 const y=n.groundY(x,z,r.y,.85);
 if(!Number.isFinite(y)||Math.abs(y-r.y)>2.3||n.physics._blocked(x,z,y,.441,1.814,false))return;
 const pos=v3(x,y,z);
 if(range(n.spawn,pos)<9.56||n.interactables.some(i=>range(i.pos,pos)<2.21)||n.roomAt(pos)?.id!==r.id||n.physics._passageAt(pos))return;
 return pos;
}

// Relocate locally, without consuming another room's random sequence.
// Spread fallback points over the entrances instead of concentrating
// every find beside the first threshold.
function* alternates(n,r,pos,seed){
 yield pos;
 const random=rng(seed+'-aisle-'+r.id);
 const starts=entrances(n,r.id,pos);
 for(let j=0;starts.length&&j<12;j++){
   const a=starts[j%starts.length],aim=j<starts.length?pos:r.center;
   const angle=Math.atan2(aim.x-a.x,aim.z-a.z)+(j<starts.length?0:(random()-.5)*1.93);
   const d=j<starts.length?Math.min(dist(a,pos)*.57,5.189):2.63+random()*4.624;
   const p=candidate(n,r,a.x+Math.sin(angle)*d,a.z+Math.cos(angle)*d);
   if(p)yield p;
 }
}

// A generator lets office loading share the cost with the preview camera.
// It also exposes the exact same deterministic planning pass to the tests.
export function* planFinds(n,seed){
 const random=rng(seed+'-cases'),spots=[];
 const rooms=shuffled(n.rooms.filter(r=>r.id!==n.startingRoom&&range(r.center,n.spawn)>9.56&&r.w>3&&r.d>3),random);
 for(const r of rooms){
   if(spots.length>=13)break;
   if(spots.some(o=>range(o.pos,r.center)<8))continue;
   search:for(let attempt=0;attempt<19;attempt++){
     const x=r.x+(random()-.5)*Math.min(r.w-2.46,22),z=r.z+(random()-.5)*Math.min(r.d-2.46,22);
     const p=candidate(n,r,x,z);if(!p)continue;
     for(const pos of alternates(n,r,p,seed)){
       yield;
       if(spots.some(o=>range(o.pos,pos)<4.15))continue;
       const route=yield* probeRoute(n,r.id,pos);
       const approach=route&&stand(n,r.id,pos,route);
       if(!approach)continue;
       const usePosition=pos.clone();usePosition.y+=.52;
       const index=spots.length,type=index%3===2?'hunt':'case',guardian=index%6===5;
       spots.push({index,id:'cache/'+index,roomId:r.id,pos,approach,usePosition,type,guardian,part:parts[index%parts.length]});
       break search;
     }
   }
 }
 return spots;
}
export function finishPlan(it){
 for(;;){const step=it.next();if(step.done)return step.value;}
}
export const floorRoute=(n,id,p)=>finishPlan(probeRoute(n,id,p));
export const fieldFinds=(n,seed)=>finishPlan(planFinds(n,seed));
