import {bearing,clamp,dist,wrap} from './math.js';

const thrust={range:3.36,reach:2.182,arc:.95};
const chop={range:2.624,reach:2.118,arc:1.454};
const slice={range:2.04,reach:2.04,arc:1.132};
export const bladeRange=h=>h.action==='riposte'?thrust:h.slot===2?chop:slice;
const smooth=t=>clamp(t)**2*(3-2*clamp(t));

export function planStrike(h,foes){
  const spec=bladeRange(h);
  if(spec===slice||!foes.length)return;
  const target=foes.find(e=>e.id===h.answer)||foes[0],p=h.p;
  const yaw=bearing(p,target),gap=dist(p,target)-target.r;
  if(gap<=spec.reach-.056||Math.abs(wrap(yaw-p.yaw))>spec.arc)return;
  // Commit to the opening once. A late sidestep must not home the attack.
  const length=Math.min(spec.range-spec.reach+.143,gap-spec.reach+.143);
  return {length,x:Math.sin(yaw),z:-Math.cos(yaw),target:target.id};
}

// Resolve a temporary combat stance from the player's normal walking
// position. Enemies, missiles, hazards and the weapon all use this body.
// A shortened or blocked step cannot be spent again during recovery.
export function plantStrike(w,h,actor,foes,dt){
  h.plant=undefined;
  const d=h.advance;
  if(!d||!['riposte','attack','counter'].includes(h.action))return actor;
  const t=(h.t+dt)/h.duration,at=h.contact;
  if(t>=1)return actor;
  const push=smooth(t/at)*(1-smooth((t-at-.078)/(1-at-.078)));
  const target=foes.get(d.target);
  if(target?.hp>0)d.length=Math.min(d.length,Math.max(0,dist(actor,target)-target.r-.422));
  const amount=Math.min(d.limit??Infinity,push*d.length);
  if(amount<.001)return actor;
  const p={...actor};
  const blocked=w.move(p,d.x*amount,d.z*amount);
  const x=p.x-actor.x,z=p.z-actor.z,y=p.y-actor.y;
  const travelled=x*d.x+z*d.z;
  if(blocked||travelled<amount-.001)d.limit=Math.max(0,Math.min(d.limit??Infinity,travelled));
  if(travelled<.001||travelled>amount+.013||Math.abs(y)>.272||Math.abs(x*d.z-z*d.x)>.032){
    d.length=0;return actor;
  }
  h.plant={x,y,z};return p;
}
export function strikeBody(p,h,weight=1){
  const o=h?.plant;
  return o?{x:p.x+o.x*weight,y:p.y+o.y*weight,z:p.z+o.z*weight}:p;
}
