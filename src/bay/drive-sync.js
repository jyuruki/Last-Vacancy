import {clamp,dist,mix,wrap} from './math.js';
import {cleanInput,stepCar,stopInput,surface} from './driving.js';

// Drivers simulate at 60 Hz. Ship the last six samples in the ordinary
// 15 Hz pose so a short brake tap between pose packets still reaches the host.
const burst=6,retain=48;
const scale=1024;
const pack=u=>[Math.round(u.steer*scale),Math.round(u.gas*scale),Math.round(u.brake*scale),Number(u.reverse)+2*Number(u.slide)];
const unpack=([s,g,b,f])=>cleanInput({steer:s/scale,gas:g/scale,brake:b/scale,reverse:!!(f&1),slide:!!(f&2)});
export class DriverLog{
  constructor(){this.reset();}
  reset(c){
    this.id=c?.id;this.serial=c?.serial;this.seq=0;this.items=[];this.last=-1;
  }
  add(c,input,held=false){
    if(c.id!==this.id||c.serial!==this.serial)this.reset(c);
    const values=pack(cleanInput(input)),u=unpack(values);
    if(this.items.length>=retain)this.items.shift();
    this.items.push({seq:++this.seq,u,values,held});
    return u;
  }
  packet(){
    if(!this.seq)return;
    return {car:this.id,serial:this.serial,seq:this.seq,tail:this.items.slice(-burst).map(i=>i.values)};
  }
  // Only reconstruct the steps missing from this snapshot. The host remains
  // the sole authority for contacts, recoveries, gates and rewards.
  align(c,q,env){
    if(!this.seq||q.id!==this.id||q.serial!==this.serial||c.serial!==this.serial||
      !Number.isInteger(q.ack)||q.ack<1||q.ack<this.last||q.ack>this.seq)return false;
    this.last=q.ack;
    const seen=q.ack+clamp(q.repeat||0,0,24),p={...c,...q};
    surface(p);
    for(const item of this.items)if(item.seq>seen&&!item.held)stepCar(p,item.u,1/60,env);
    const error=dist(c,p),snap=error>3.47||Math.abs(c.y-p.y)>1.56||this.seq-seen>retain;
    const k=snap?1:p.bump>1.35?.698:error>.79?.451:.257;
    for(const key of ['x','z','v','slip','turn','steer','lean','lift','delta','rev'])c[key]=mix(c[key],p[key],k);
    c.yaw=wrap(c.yaw+wrap(p.yaw-c.yaw)*k);
    if(snap||p.bump>1.35||c.gear!==p.gear){
      for(const key of ['gear','shift','slide','braking','bump'])c[key]=p[key];
    }
    if(snap){c.y=p.y;c.section=p.section;c.spin=p.spin;}
    surface(c);
    return snap;
  }
}

export function receiveDrive(c,old,data,time){
  if(!c.driver||data?.car!==c.id||data.serial!==c.serial||!Number.isSafeInteger(data.seq)||
    data.seq<1||data.seq>=2147483647||old?.serial===c.serial&&old.driver===c.driver&&data.seq<=old.seq)return;
  const a=data.tail;
  if(!Array.isArray(a)||!a.length||a.length>burst||a.length>data.seq||
    !a.every(t=>Array.isArray(t)&&t.length===4&&t.every(Number.isSafeInteger)&&Math.abs(t[0])<=scale&&
      t[1]>=0&&t[1]<=scale&&t[2]>=0&&t[2]<=scale&&t[3]>=0&&t[3]<=3))return;
  return {seq:data.seq,serial:c.serial,driver:c.driver,time,first:data.seq-a.length+1,items:a.map(unpack)};
}

// Consume at most one input per host step, even when many poses arrive
// together. Old owners, re-summons, recoveries and stale packets cannot steer.
export function hostPedals(c,frame,time){
  if(!frame||!c.driver||frame.driver!==c.driver||frame.serial!==c.serial)return stopInput;
  if(c.ack<frame.seq){
    c.ack=Math.max(c.ack+1,frame.first);c.repeat=0;
  }else c.repeat=Math.min(24,c.repeat+1);
  return time-frame.time>.366?stopInput:frame.items[c.ack-frame.first]||stopInput;
}
