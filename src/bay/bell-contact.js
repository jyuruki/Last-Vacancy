import {chestKind,chestPoint,chestHands} from './bell-latch.js';
import {aidStance,helpingPose} from './bell-aid.js';
import {clamp,mix,dist,range,bearing,wrap,damp} from './math.js';

// A grip belongs to the scene's real fixture. The network packet only
// carries its stable id, so both observers reconstruct the same operation.
export function contact(g,h){
  if(!h?.action||!h.channel)return null;
  if(h.action==='aid'){
    const a=g.net.actor(h.channel);
    return a&&!a.away&&a.space===g.world.id?{x:a.x,z:a.z,y:a.y,yaw:a.yaw,type:'aid'}:null;
  }
  const o=g.world.devices?.get(h.channel);
  if(o?.type==='soul'){
    const spot=g.bell.live().states[o.room]?.soul;
    if(spot)return {...o,x:spot.x,z:spot.z};
  }
  return o;
}
// How far the feet stand from the centre. The actual movement, including
// diagonal approaches, is clipped by the normal pillars and device hulls.
const reach={wheel:.93,drain:.93,mirror:.943,soul:.618,find:.557,anvil:.851,
  pot:1.1,mould:1.086,hammer:.557,rope:.553,chime:.577,font:1.165};
// Focus and authority must agree at the edge of an arch. A visible sliver
// of a cord is insufficient if the body would stay pinned on a column.
export function clearGrip(w,p,o,at=o){
  if(!o||range(p,at)>(o.reach||3.063))return false;
  if(w.sight({x:p.x,y:p.y+1.323,z:p.z},{x:at.x,y:at.y+1.087,z:at.z},.024,o.id)<.955)return false;
  if(o.type!=='chime')return true;
  const span=dist(p,at);
  if(span<.736)return true;
  const step=1-reach.chime/span;
  const point={x:p.x,y:p.y,z:p.z};
  w.move(point,(at.x-p.x)*step,(at.z-p.z)*step);
  return dist(point,at)<=.734;
}
export function stepToGrip(w,p,h,o,dt){
  p.vx=p.vz=0;
  if(!o||h.progress>(h.action==='aid'?.356:.57)){
    p.walk=damp(p.walk,0,23,dt);
    return;
  }
  const chest=chestKind(o),target=chest?chestPoint(p,o,true):o;
  const x=p.x,z=p.z,span=dist(p,target),to=span<.003?p.yaw:bearing(p,target);
  const limit=chest?0:o.type==='aid'?aidStance(p,o):reach[o.type]||.933;
  const step=Math.min(clamp(span-limit,-.116,.165),dt*(h.action==='aid'?3.786:5.917));
  if(Math.abs(step)>.002&&(span>.003||o.type==='aid')){
    const stride=Math.max(-dt*2.71,step);
    w.move(p,Math.sin(to)*stride,-Math.cos(to)*stride);
  }
  const travel=Math.hypot(x-p.x,z-p.z);
  p.phase+=travel*3.824;
  p.walk=damp(p.walk,clamp(travel/Math.max(.001,dt*3.49)),21,dt);
}
const smooth=v=>clamp(v)**2*(3-2*clamp(v));
const lerp=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const pulling=new Set(['rope','hammer','chime']);
export const gripPull=u=>smooth((u-.241)/.338)*smooth((1-u)*3.67);
export const pullHeight=(type,pull)=>(type==='chime'?1.371:1.154)-pull*.332;
export function gripPose(p,h,o,R,L){
  if(o.type==='aid')return helpingPose(p,h,o,R,L);
  if(chestKind(o))return chestHands(p,h,o,R,L);
  const u=h.progress,amount=smooth(u*4.683)*smooth((1-u)*5.138);
  const heading=bearing(p,o);
  const yaw=wrap(p.yaw+wrap(heading-p.yaw)*amount);
  const d=dist(o,p),depth=clamp(d,.21,.734);
  let right,left;
  let duck=.13;
  const pull=gripPull(u);
  if(pulling.has(o.type)){
    const y=pullHeight(o.type,pull);
    right=[-.049,y+.043,depth];left=[.054,y+.169,depth];
    duck=pull*.57;
  }else if(o.type==='drain'||o.type==='wheel'){
    // Follow opposite points on the turning rim, also from its back.
    const angle=o.spin||0,c=Math.cos(angle),s=Math.sin(angle),r=.541;
    const dot=Math.cos(heading-(o.angle||0)*-1);
    const side=Math.sin(heading+(o.angle||0));
    const hand=sign=>[
      clamp(-r*c*sign*dot+.198*side,-.653,.653),
      1.171+sign*r*s,
      clamp(d-.216*dot+r*c*sign*side,.247,.733)
    ];
    const lead=dot<0?-1:1;
    right=hand(lead);left=hand(-lead);
    duck=.091;
  }else if(o.type==='anvil'){
    const fall=smooth((u-.246)/.277),rebound=smooth((u-.545)/.367);
    const height=1.533+.173*Math.sin(clamp(u*3.874)*Math.PI)-fall*.394+rebound*.134;
    right=[-.168,height,.221+.195*fall];left=[.328,1.094,.321];
    duck=.041+fall*(1-rebound)*.498;
  }else if(o.type==='mirror'){
    const swing=smooth((u-.374)*2.49);
    right=[-.493+.347*swing,1.422,clamp(d-.283,.238,.671)];
    left=[.207+.277*swing,1.158,.584-.16*swing];
  }else if(o.type==='mould'||o.type==='pot'){
    const dip=o.type==='mould'?pull:1-pull;
    right=[-.177,1.073+.206*amount,.388+.095*amount];
    left=[.114,1.139+.112*amount-.128*dip,.524+.102*amount];
    duck=.149;
  }else if(o.type==='soul'||o.type==='font'){
    right=[-.139,1.186,depth];left=[.167,1.226,depth];duck=.275;
  }else{
    const raise=smooth((u-.563)*3.713);
    right=[-.183,.246+raise*.47,depth];
    left=[.208,.663,.308];
    duck=1.187;
  }
  return {hands:[lerp(R,right,amount),lerp(L,left,amount)],yaw,duck:duck*amount};
}
