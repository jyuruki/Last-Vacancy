import {clamp,mix} from './math.js';

// Measurements are in the plane of Ada's open control deck. The face
// of each plug is the same distance from the camera as the socket marks.
const surface=.216,columns=[-.391,0,.391];
export const jack=i=>({x:columns[i],y:1.074,z:surface});
export const socket=i=>({x:columns[(i+1)%3],y:1.561,z:surface});
export const clip=i=>({x:i?.689:-.689,y:1.272,z:surface});
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const smooth=u=>{const x=clamp(u);return x*x*(3-2*x);};
const guideTime=.652;
const pad=(i,p)=>({i,x:p.x,y:p.y,vx:0,vy:0,held:null,latched:false});
// Send only the three loose ends and five catches. The hanging cords
// are solved independently on each client.
export function readPanel(data){
 if(!Array.isArray(data)||data.length!==7)return null;
 for(let i=0;i<7;i++)if(!Number.isSafeInteger(data[i]))return null;
 const mask=data[0];
 if(mask<0||mask>31||(mask>7&&(mask&7)!==7))return null;
 for(let i=0;i<3;i++){
   const x=data[1+i*2],y=data[2+i*2];
   if(Math.abs(x)>645||y<941||y>1690)return null;
   if((mask>>i)&1){
     const p=socket(i);
     if(x!==Math.round(p.x*1000)||y!==Math.round(p.y*1000))return null;
   }
 }
 return data;
}
export const pinAt=(arr,i)=>arr?{x:arr[i*2+1]/1000,y:arr[i*2+2]/1000,z:surface}:jack(i);
export class CabinetLeads{
 constructor(){
   this.pins=columns.map((_,i)=>pad(i,jack(i)));
   this.clips=[null,null];this.mask=0;this.bad=0;this.guiding=null;
   this.state=[];this.sync();
 }
 sync(){
   let changed=this.state[0]!==this.mask;
   for(let i=0;i<3&&!changed;i++){
     const {x,y}=this.pins[i];
     changed=Math.round(x*1000)!==this.state[1+i*2]||Math.round(y*1000)!==this.state[2+i*2];
   }
   if(changed)this.state=[this.mask,...this.pins.flatMap(p=>[Math.round(p.x*1000),Math.round(p.y*1000)])];
 }
 get wired(){return (this.mask&7)===7;}
 get ready(){return this.mask===31;}
 get count(){return (this.mask&1)+(this.mask>>1&1)+(this.mask>>2&1);}
 seat(a){
   Object.assign(a,socket(a.i),{latched:true,held:null,vx:0,vy:0});
   this.mask|=1<<a.i;
   this.sync();
 }
 catch(i){this.mask|=8<<i;this.sync();}
 act(phase,held=0){
   if(this.ready)return;
   if(phase==='down'){
     if(this.guiding)return;
     if(this.wired){
       const i=this.clips.findIndex((h,j)=>!h&&!(this.mask&(8<<j)));
       if(i>=0){this.clips[i]='key';this.guiding={clip:i};}
     }else{
       const a=this.pins.find(p=>!p.latched&&!p.held);
       if(!a)return;
       this.guiding={a,from:{x:a.x,y:a.y},time:0};
       a.held='key';a.vx=a.vy=0;
     }
   }else if(this.guiding){
     const {clip:i,time,a}=this.guiding;
     if(i!=null){
       this.clips[i]=null;if(phase==='up')this.catch(i);
     }else{
       a.held=null;
       if(phase==='up'&&Math.max(time,held)>=guideTime*.963)this.seat(a);
     }
     this.guiding=null;
   }
 }
 pointer(phase,p,screen,radius){
   if(this.ready)return;
   if(phase==='down'){
     let best=radius,idx=-1;
     for(let i=0;i<(this.wired?2:3);i++){
       const a=this.pins[i];
       if(this.wired?!!this.clips[i]||this.mask&(8<<i):a.latched||a.held)continue;
       const d=near(p,screen(this.wired?clip(i):{x:a.x,y:a.y,z:surface}));
       if(d<best){best=d;idx=i;}
     }
     if(idx<0)return;
     p.finalPoint=true;
     if(this.wired){this.clips[idx]=p;return;}
     const a=this.pins[idx],start=screen({x:a.x,y:a.y,z:surface});
     a.held=p;a.vx=a.vy=0;
     p.ox=p.x-start.x;p.oy=p.y-start.y;
     // Project two edges of the deck once. The camera faces straight
     // into the bench but looks down, so the horizontal scale varies.
     p.rows=Array.from({length:9},(_,k)=>{
       const point={x:0,y:.941+.749*k/8,z:surface},c=screen(point);
       return {...c,scale:screen({...point,x:1}).x-c.x,level:point.y};
     });
     return;
   }
   const i=this.clips.indexOf(p);
   if(i>=0){
     if(phase!=='move'){
       this.clips[i]=null;
       if(phase==='up'&&near(p,screen(clip(i)))<radius*1.13)this.catch(i);
     }
     return;
   }
   const a=this.pins.find(o=>o.held===p);
   if(!a)return;
   if(phase==='move'||phase==='up'){
     const {rows}=p,y=p.y-p.oy;
     let j=1;while(j<8&&rows[j].y>y)j++;
     const lo=rows[j-1],hi=rows[j],t=clamp((lo.y-y)/(lo.y-hi.y));
     a.x=clamp((p.x-p.ox-mix(lo.x,hi.x,t))/mix(lo.scale,hi.scale,t),-.645,.645);
     a.y=mix(lo.level,hi.level,t);
   }
   if(phase!=='move'){
     a.held=null;
     if(phase==='up'&&near(a,socket(a.i))<=.172)this.seat(a);
     else if(phase==='up'&&a.y>1.341){a.vy=-.97;this.bad++;}
   }
   this.sync();
 }
 tick(dt){
   const key=this.guiding;
   if(key?.a){
     key.time+=dt;
     const {a,from}=key,target=socket(a.i),s=smooth(key.time/guideTime);
     a.x=mix(from.x,target.x,s);a.y=mix(from.y,target.y,s);
   }
   // Closed-form, critically damped return avoids a jump on a long frame.
   const w=13.8,f=Math.exp(-dt*w);
   for(const a of this.pins){
     if(a.latched||a.held)continue;
     const start=jack(a.i);
     for(const k of ['x','y']){
       const v='v'+k,d=a[k]-start[k],b=dt*(a[v]+w*d);
       a[k]=start[k]+(d+b)*f;a[v]=(a[v]-w*b)*f;
     }
   }
   this.sync();
 }
}

export const anchor=i=>({x:columns[i]+(i===0?-.112:.112),y:.961,z:.135+.019*i});
// A short tail pays out from each reel. Keep both ends pinned and let
// slack sag, swing on the pull, then settle against the worktop.
export class Lead{
 constructor(i){
   const from=anchor(i),to=jack(i);
   this.points=Array.from({length:9},(_,k)=>{
     const u=k/8,x=mix(from.x,to.x,u),y=mix(from.y,to.y,u)-.086*Math.sin(u*Math.PI);
     return {x,y,z:from.z,ox:x,oy:y};
   });
   this.debt=0;
   for(let n=0;n<35;n++)this.step(to);
 }
 tick(to,dt){
   this.debt=Math.min(this.debt+dt,.087);
   while(this.debt>=1/60){this.step(to);this.debt-=1/60;}
 }
 step(to){
   const p=this.points,q=p[8];
   q.x=to.x;q.y=to.y;
   const length=(near(p[0],q)+.106)/8;
   for(let k=1;k<8;k++){
     const a=p[k],dx=(a.x-a.ox)*.911,dy=(a.y-a.oy)*.911-.00302;
     a.ox=a.x;a.oy=a.y;a.x+=dx;a.y+=dy;
   }
   for(let pass=0;pass<7;pass++)for(let n=0;n<8;n++){
     const k=pass%2?7-n:n,a=p[k],b=p[k+1];
     const t=1-length/Math.max(.000001,near(a,b));
     const dx=(b.x-a.x)*t,dy=(b.y-a.y)*t;
     if(k>0){const s=k===7?1:.5;a.x+=dx*s;a.y=Math.max(.896,a.y+dy*s);}
     if(k<7){const s=k===0?1:.5;b.x-=dx*s;b.y=Math.max(.896,b.y-dy*s);}
   }
 }
}

export function deckPose(panel,t){
 const slots=[null,null],mask=panel?.[0]||0;
 if((mask&7)===7){
   slots[0]=mask&16?null:clip(1);slots[1]=mask&8?null:clip(0);
 }else if(panel){
   for(let i=0;i<3;i++){
     const p=pinAt(panel,i);
     if((mask>>i)&1||near(p,jack(i))<.005)continue;
     const n=p.x>=0?0:1;
     slots[slots[n]?1-n:n]=p;
   }
 }
 const done=smooth(t/.572);
 const hands=slots.map((p,i)=>{
   const sign=i?-1:1;
   if(!p)return [-sign*.568,.951-done*.128,.581-done*.286];
   return [-clamp(p.x+sign*.107,-.679,.679),p.y-.042,1.081-p.z-.094];
 });
 return {hands,bendForward:.221+.183*Number(slots.some(Boolean)),pitch:-.213,handTilt:[-1.207,-1.207],wave:0};
}
