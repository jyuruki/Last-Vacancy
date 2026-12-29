import {bearing,clamp,dist,mix,wrap} from './math.js';

// The four ends of a single sliding lock. Angles are fixture rotations
// about +Y. The knight looks along -Z, opposite the normal of the grip.
export const chestKind=o=>o?.type==='market'||o?.type==='cache';
export const releaseAt=type=>type==='market'?.588:.552;
export const railHeight=.634,barTravel=.171,barSpan=.147;
export const barOffset=i=>i%2?.773:.536;
const smooth=t=>clamp(t)**2*(3-2*clamp(t));
export function depression(type,u){
  const end=releaseAt(type);
  return smooth((u-end+.182)/.182)*smooth((.945-u)/.263);
}
export function chestSide(p,o){
  const angle=-(bearing(p,o)+(o.angle||0));
  return (Math.round(angle/(Math.PI*.5)+1e-8)+4)%4;
}
export function chestPoint(p,o,stand=false){
  const i=chestSide(p,o),a=(o.angle||0)+i*Math.PI*.5;
  const d=barOffset(i)+(stand?.495:0);
  return {x:o.x+Math.sin(a)*d,y:o.y,z:o.z+Math.cos(a)*d,angle:a};
}
export function chestHands(p,h,o,R,L){
  const u=h.progress,grip=chestPoint(p,o),drop=depression(o.type,u);
  const reach=smooth((u-.043)/.319)*smooth((.972-u)/.284);
  const heading=bearing(p,grip),yaw=wrap(p.yaw+wrap(heading-p.yaw)*reach);
  const d=Math.min(.681,dist(p,grip));
  const turn=heading+grip.angle,cos=Math.cos(turn),sin=Math.sin(turn);
  const hand=(start,side)=>{
    const point=[side*barSpan*cos,grip.y-p.y+railHeight-barTravel*drop,d-side*barSpan*sin];
    return point.map((v,k)=>mix(start[k],v,reach));
  };
  return {hands:[hand(R,-1),hand(L,1)],yaw,duck:(1.022+.121*drop)*reach,
    bendForward:(.322+.104*drop)*reach,handTilt:[-1.896,-1.896]};
}
