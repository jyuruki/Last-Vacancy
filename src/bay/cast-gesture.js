import {clamp,mix} from './math.js';

// Read the casting thumb in screen units, independently of the camera's
// sensitivity and invert settings. Evaluate the same 140 ms of travel for
// a coalesced event, a 120 Hz display and a slow frame.
export class CastGesture{
  constructor(){this.clear();}
  clear(){this.points=[];this.value=0;this.last=-1;}
  record(startY,start,y,time,size){
    const points=this.points;
    if(![startY,start,y,time,size].every(Number.isFinite)||size<=0||time<start)return;
    if(!points.length)points.push({y:startY,time:start});
    const end=points.at(-1);
    if(time<end.time)return;
    if(time===end.time&&points.length>1)points.pop();
    points.push({y,time});
    const cutoff=time-140;
    while(points.length>2&&points[1].time<=cutoff)points.shift();
    const a=points[0],b=points[1];
    if(a.time<cutoff&&b.time>a.time){
      a.y=mix(a.y,b.y,(cutoff-a.time)/(b.time-a.time));a.time=cutoff;
    }
    let back=a;
    for(const p of points)if(p.y>back.y)back=p;
    const stroke=(back.y-y)/clamp(size*.233,62,102);
    const rate=stroke/Math.max(.047,(time-back.time)*.001);
    this.value=clamp((stroke-.098)/.88)**.823*clamp((rate-1.864)/4.219);
    this.last=time;
  }
  power(time){
    return this.last<0?0:this.value*clamp(1-(time-this.last-48)/108);
  }
}
