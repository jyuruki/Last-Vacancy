import {clamp,dist,mix,wrap} from './math.js';
import {fitsBoat,stepBoat} from './boating.js';

const level=512,burst=7,retain=51;
const neutral=Object.freeze({x:0,y:0});
const quant=value=>Number.isFinite(value)?Math.round(clamp(value,-1,1)*level):0;

// Dropping the anchor, moving away from the helm or returning home ends a
// control stream. In-flight thumb packets must not start the next voyage.
export function changeHelm(b,pilot,anchor){
  b.pilot=pilot;b.anchor=anchor;b.epoch++;b.ack=b.repeat=0;
}
export function readHelm(b,last,packet,time){
  if(!b.pilot||!packet||packet.epoch!==b.epoch||!Number.isSafeInteger(packet.seq)||packet.seq<1||packet.seq>2**31-1)return;
  if(last?.epoch===b.epoch&&packet.seq<=last.seq)return;
  const values=packet.helm;
  if(!Array.isArray(values)||!values.length||values.length%2||values.length>2*burst||values.length>packet.seq*2||
     !values.every(x=>Number.isInteger(x)&&Math.abs(x)<=level))return;
  const items=[];
  for(let i=0;i<values.length;i+=2)items.push({x:values[i]/level,y:values[i+1]/level});
  return {seq:packet.seq,epoch:b.epoch,pilot:b.pilot,first:packet.seq-items.length+1,time,items};
}
export function atHelm(b,frame,time){
  if(!frame||frame.epoch!==b.epoch||frame.pilot!==b.pilot||time-frame.time>.353)return neutral;
  if(b.ack<frame.seq){b.ack=Math.max(b.ack+1,frame.first);b.repeat=0;}
  else b.repeat=Math.min(22,b.repeat+1);
  return frame.items[b.ack-frame.first]||neutral;
}

// A straight chord between two safe positions can cross a rock on the
// inside of a corner. Prefer the verified hull position in that case.
export function blendBoat(b,target,k,speed=k){
  const x=mix(b.x,target.x,k),z=mix(b.z,target.z,k),yaw=wrap(b.yaw+wrap(target.yaw-b.yaw)*k);
  if(fitsBoat({x,z,yaw})){b.x=x;b.z=z;b.yaw=yaw;}
  else if(fitsBoat(target)){b.x=target.x;b.z=target.z;b.yaw=target.yaw;}
  for(const key of ['v','turn','steer','pitch','roll'])b[key]=mix(b[key],target[key],speed);
}
export class HelmLog{
  constructor(){this.reset();}
  reset(b){this.epoch=b?.epoch;this.seq=0;this.last=0;this.items=[];}
  add(b,input){
    if(b.epoch!==this.epoch)this.reset(b);
    const x=quant(input.x),y=quant(input.y),u={x:x/level,y:y/level};
    this.items.push({seq:++this.seq,x,y,u});
    if(this.items.length>retain)this.items.shift();
    return u;
  }
  packet(){
    if(!this.seq)return;
    return {epoch:this.epoch,seq:this.seq,helm:this.items.slice(-burst).flatMap(v=>[v.x,v.y])};
  }
  correct(b,frame){
    if(!this.seq||b.epoch!==frame.epoch||this.epoch!==frame.epoch||frame.ack<1||
       !Number.isInteger(frame.ack)||frame.ack<this.last||frame.ack>this.seq)return false;
    this.last=frame.ack;
    b.ack=frame.ack;b.repeat=frame.repeat;
    const copy={...frame},covered=frame.ack+clamp(frame.repeat||0,0,22);
    for(const item of this.items)if(item.seq>covered)stepBoat(copy,item.u,1/60);
    const error=dist(copy,b),snap=error>3.13||this.seq-covered>retain;
    blendBoat(b,copy,snap?1:copy.bump>.17?.832:error>.87?.523:.265);
    if(copy.bump>b.bump)b.bump=copy.bump;
    return snap;
  }
}
