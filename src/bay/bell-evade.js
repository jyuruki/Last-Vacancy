import {clamp} from './math.js';

export const evadeTime=.495,evadeRest=.678;
export const evadeCover=veil=>veil?.469:.354;
const frequency=Math.PI*1.412;
export function leadFoot(yaw,facing){
  const side=-Math.sin(yaw-facing);
  return Math.abs(side)>.214?Math.sign(side):Math.cos(yaw-facing)>0?-1:1;
}

// Integrate the speed curve between two instants, including a possible
// fraction of the last tick. Both ends of a room use the same curve.
export function evadeDistance(time,flight=false){
  const t=clamp(time/evadeTime);
  return (flight?10.393:8.214)*evadeTime*(.63*t+.524*(1-Math.cos(t*frequency))/frequency);
}
export function evadeStep(w,p,yaw,flight,from,dt){
  const step=evadeDistance(from+dt,flight)-evadeDistance(from,flight);
  if(step<=0)return;
  w.move(p,Math.sin(yaw)*step,-Math.cos(yaw)*step);
  p.vx=p.vz=0;p.walk=.512;
  p.phase=(p.phase||0)+Math.min(dt,evadeTime-from)*16.74;
}
export function evadeStyle(h){
  if(h.cooldown>0)return h.slip?'evading':'recovering';
  if(h.stun>0||h.stamina<h.roll||h.action&&h.action!=='aid'&&h.progress<.72)return 'spent';
  return '';
}

// The guest advances once on its own clock instead of integrating an
// arbitrary number of copies of a 15 Hz pose. The host runs the same path
// from the pose sent with the request and owns hits, costs and interrupts.
export class GuestEvade{
  constructor(p,h,yaw){
    this.start={x:p.x,y:p.y,z:p.z,phase:p.phase};
    this.lead=leadFoot(yaw,p.yaw||0);this.yaw=yaw;this.flight=h.flight;this.cover=evadeCover(h.veil);
    this.after=h.stamina-h.roll;this.time=0;this.waiting=true;
    this.active=!evadeStyle(h);this.view={};
  }
  accept(result){
    this.waiting=false;this.active=true;
    this.lead=result.lead;this.yaw=result.yaw;this.flight=result.flight;this.cover=result.cover;
    this.after=result.after;
  }
  cancel(p){
    if(this.waiting&&this.time>0)Object.assign(p,this.start,{vx:0,vz:0,walk:0});
    this.active=this.waiting=false;
  }
  get moving(){return this.active&&this.time<evadeTime;}
  get pin(){return this.waiting||this.moving;}
  display(h){
    if(!this.active||!h||h.down||h.stun>0)return h;
    if(!this.moving&&h.action!=='evade'&&(h.action||h.cooldown||this.time>=evadeRest))return h;
    return Object.assign(this.view,h,{action:this.moving?'evade':'',progress:clamp(this.time/evadeTime),dodgeYaw:this.yaw,lead:this.lead,
      cooldown:Math.max(0,evadeRest-this.time),guard:false,drawing:false,parry:false,slip:this.time<this.cover,stamina:this.after});
  }
  step(w,p,dt){
    if(!this.active)return false;
    if(this.moving)evadeStep(w,p,this.yaw,this.flight,this.time,dt);
    else if(!this.waiting){this.time+=dt;return false;}
    else{p.walk=p.vx=p.vz=0;}
    this.time+=dt;return true;
  }
}

export function keepEvade(h,a,next,rolling){
  if(!h||a.away||a.space!==next.space||h.action!=='evade'&&rolling!==1)return false;
  // Turning during an evade is allowed. The guest cannot add a second
  // displacement to the one already taken on the host.
  Object.assign(next,{x:a.x,y:a.y,z:a.z,vx:0,vz:0,phase:a.phase,walk:a.walk});
  return true;
}
