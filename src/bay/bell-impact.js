import {bearing,clamp,dist,offset} from './math.js';

export const impactTime=.214;
export function guardPoint(h){
  const axe=h.slot===2;
  return offset(h.p,h.p.yaw,axe?.029:-.052,axe?.427:.594,axe?1.239:1.244);
}
export function armorPoint(h,e){
  const close=dist(e,h.p);
  return offset(e,bearing(e,h.p),0,Math.min(e.r*.917,close*.831),clamp(e.height*.568,.529,1.297));
}
export function rebound(h){
  if(!(h.clash>0))return 0;
  const t=clamp(1-h.clash/impactTime);
  return Math.sin(t*Math.PI*1.698)*(1-t)**1.42;
}
export function impactPan(listener,yaw,at){
  const x=at.x-listener.x,z=at.z-listener.z;
  return .889*(x*Math.cos(yaw)+z*Math.sin(yaw))/Math.max(2.48,Math.hypot(x,z));
}
