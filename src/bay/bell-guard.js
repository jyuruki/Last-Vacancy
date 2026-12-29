import {bearing,wrap} from './math.js';
import {insideAttack,untilBlade} from './bell-foes.js';

export const guardSpan=slot=>slot===0?.278:slot===2?.31:0;
export const perfectGuard=h=>!!(h.guard&&h.timed&&h.guardTime<=guardSpan(h.slot));
export const counterSpan=s=>s.has('riposte')?2.023:1.297;

export function raiseGuard(h){
  const span=guardSpan(h.slot);
  h.guard=true;h.guardTime=0;h.lifted=false;
  h.timed=span>0&&!h.rearm;
  if(h.timed)h.rearm=span+.149;
}
export function releaseGuard(h,tap){
  // Short taps complete a single parry motion. A cancelled touch or
  // releasing a long hold drops the guard immediately.
  if(tap&&perfectGuard(h)&&!h.opportunity)h.lifted=true;
  else h.guard=h.lifted=false;
  if(h.pending?.type==='guard'&&h.slot!==3)h.pending=null;
}
export function advanceGuard(h,dt){
  h.rearm=Math.max(0,(h.rearm||0)-dt);
  if(h.guard){
    h.guardTime+=dt;
    if(h.lifted&&!perfectGuard(h))h.guard=h.lifted=false;
  }
}

// Only prompt for a blade that can reach this player. A cast, an attack
// behind stone, a floor hazard or a strike behind the knight is not eligible.
export function guardCue(w,p,h,foes){
  const span=guardSpan(h.slot);
  if(!span||h.down||h.carry||h.action||h.stun||h.rearm||h.guard||h.opportunity||h.stamina<7)return false;
  for(const e of foes){
    const a=e.attack;if(!a||a.victims?.includes(h.id)||a.type!=='line'&&a.type!=='arc'||untilBlade(a,e,p)>span-.017)continue;
    if(Math.abs(wrap(p.yaw-bearing(p,e)))>=1.421||!insideAttack(a,p))continue;
    if(w.sight({x:e.x,z:e.z,y:e.y+1.06},{x:p.x,z:p.z,y:p.y+1.11},.017)>=.928)return true;
  }
  return false;
}
