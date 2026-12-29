import {hoops,court} from './court-physics.js';
import {mix} from './math.js';

// A flight lives only on the referee. Nothing here predicts, steers or alters a ball.
// Samples use centimetres relative to the rim as seen from the takeoff point.
const cm=n=>Math.round(n*100);
const at=(p,h,dx,dz)=>[(p.x-h.x)*dx+(p.z-h.z)*dz,p.y-court.y,(p.z-h.z)*dx-(p.x-h.x)*dz];
const rimName=([depth,,side])=>Math.abs(side)>Math.abs(depth)?(side>0?'Right rim':'Left rim'):(depth>0?'Back rim':'Front rim');
function missName(f){
 if(f.block)return 'Blocked';
 if(f.info.contact?.kind==='glass')return 'Off glass';
 if(f.rim)return rimName(f.rim);
 if(f.glass)return 'Off glass';
 if(f.stop)return f.stop;
 if(f.crossing){
   const [depth,,side]=f.crossing;
   if(Math.abs(side)>Math.abs(depth))return side>0?'Wide right':'Wide left';
   return depth>0?'Long':'Short';
 }
 return f.caught?'Caught':'Short';
}
function makeName(f){
 if(f.block)return 'Tipped in';
 if(f.motion==='dunk')return 'Dunk';
 if(f.glass)return 'Banked in';
 if(f.rim)return 'Rim and in';
 if(f.stop)return 'Bounced in';
 return 'Swish';
}
const stops={fence:'Off fence',post:'Off post',bracket:'Off bracket',rack:'Off rack',pad:'Off pad'};
export class ShotFlight{
 constructor(shot,v,now){
   this.h=hoops[shot.goal];
   const x=this.h.x-shot.from.x,z=this.h.z-shot.from.z,d=Math.hypot(x,z);
   this.dx=d?x/d:0;this.dz=d?z/d:-this.h.dir;
   this.motion=shot.motion;
   this.info={key:shot.key,goal:shot.goal,motion:shot.motion,distance:shot.distance,points:shot.points,
     from:[cm(shot.from.x-court.x),cm(shot.from.z-court.z)],timing:shot.timing,
     delay:v.delay,band:v.band,angle:Number.isFinite(v.err)?Math.round(v.err*1800/Math.PI):undefined,
     pressure:Math.round((v.pressure||0)*100),trail:[]};
   this.start=now;this.next=0;this.top=0;
   this.see(v.start,now,'start');
 }
 sample(p,elapsed){
   const trail=this.info.trail;
   // Reserve the final point even if the ball balances on the ring.
   if(trail.length>=4*52)trail.length=4*51;
   const ms=Math.round(elapsed*1000);
   if(trail.length&&trail.at(-4)===ms&&trail.at(-3)===cm(p[0])&&trail.at(-2)===cm(p[1])&&trail.at(-1)===cm(p[2]))return;
   trail.push(ms,cm(p[0]),cm(p[1]),cm(p[2]));
   this.next=elapsed+.079;
 }
 see(b,now,kind=''){
   const p=at(b,this.h,this.dx,this.dz),prev=this.prev,elapsed=now-this.start;
   if(prev&&prev[1]===this.top&&p[1]<prev[1])this.sample(prev,this.when);
   if(prev&&!this.crossing&&prev[1]>court.basket&&p[1]<=court.basket){
     const f=(prev[1]-court.basket)/(prev[1]-p[1]);
     this.crossing=[mix(prev[0],p[0],f),court.basket,mix(prev[2],p[2],f)];
     this.sample(this.crossing,mix(this.when,elapsed,f));
   }
   if(kind==='rim'&&!this.rim)this.rim=p;
   if(kind==='glass')this.glass=true;
   if(kind==='block')this.block=true;
   if(kind==='caught')this.caught=true;
   if(stops[kind]&&!this.stop&&!this.crossing)this.stop=stops[kind];
   if(kind&&kind!=='start'&&kind!=='floor'&&kind!=='goal'&&!this.info.contact){
     this.info.contact={kind,point:p.map(cm),ms:Math.round(elapsed*1000)};
   }
   this.top=Math.max(p[1],this.top);
   if(kind||elapsed>=this.next)this.sample(p,elapsed);
   this.prev=p;this.when=elapsed;
 }
 finish(made){
   const result=made?makeName(this):missName(this);
   return {...this.info,result,made,high:cm(this.top),crossing:this.crossing?.map(cm)};
 }
}

export function missNote(result,timing){
 if(!result)return timing||'Missed';
 return timing==='Early'||timing==='Late'?result+' · '+timing:result;
}
