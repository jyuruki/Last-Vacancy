import {Pull,smooth} from './bench-motion.js';
import {clamp,mix} from './math.js';

// The brass clamps sit behind the lenses. Lift over the tray lip and
// approach the top of the Beacon from the side, leaving the other half free.
export function quartzAt(side,u){
 return {x:side*mix(.485,.061,u),y:mix(1.093,1.43,u)+.092*Math.sin(Math.PI*u),
   z:mix(.253,.162,u)+.058*Math.sin(Math.PI*u)};
}
export function lensPose(left,right,t){
 const open=smooth((t-.025)/.394),ease=smooth((t-.536)/.943);
 const hands=[1,-1].map(side=>{
   const q=quartzAt(side,side>0?right:left);
   return [-q.x-side*(.096+open*.136),
     q.y-.036-open*.075-ease*.376,1.081-q.z-.076-open*.136-ease*.345];
 });
 return {hands,bendForward:.167+.259*Math.max(left,right)*(1-ease),pitch:-.26,
   handTilt:[-1.232,-1.232],wave:0};
}
export function followLens(track,x,y){
 const end=track.at(-1),start=track[0];
 const span=Math.max(60,Math.hypot(start.x-end.x,start.y-end.y));
 const capture=clamp(span*.281,41,81);
 if(Math.hypot(end.x-x,end.y-y)<=capture)return 1;
 let nearest=Infinity,amount=0;
 for(let i=1;i<track.length;i++){
   const a=track[i-1],b=track[i],dx=b.x-a.x,dy=b.y-a.y;
   const f=clamp(((x-a.x)*dx+(y-a.y)*dy)/Math.max(.001,dx*dx+dy*dy));
   const d=(x-a.x-f*dx)**2+(y-a.y-f*dy)**2;
   if(d<nearest){nearest=d;amount=(i-1+f)/(track.length-1);}
 }
 return Math.min(.86,amount);
}
// Each touch keeps its own half even if the thumbs cross on the way in.
export class LensPair{
 constructor(){
   this.slots=[new Pull(),new Pull()];this.complete=false;this.seated=0;
 }
 act(phase,held){
   if(phase==='down'){
     if(!this.slots.some(p=>p.held==='key'))this.slots.find(p=>p.stage==='idle')?.start('key');
   }else for(const p of this.slots)p.release('key',phase==='cancel',held);
 }
 pointer(phase,p,screen,radius){
   if(phase==='down'){
     let at=-1,d=radius;
     for(let i=0;i<2;i++){
       const slot=this.slots[i];
       if(slot.stage!=='idle')continue;
       const q=screen(quartzAt(i?1:-1,slot.u));
       const gap=Math.hypot(q.x-p.x,q.y-p.y);
       if(gap<d){at=i;d=gap;}
     }
     if(at<0||!this.slots[at].start(p))return;
     p.socket=at;p.finalPoint=true;
     p.lensTrack=Array.from({length:17},(_,i)=>screen(quartzAt(at?1:-1,i/16)));
     const start=screen(quartzAt(at?1:-1,this.slots[at].u));
     p.dxLens=p.x-start.x;p.dyLens=p.y-start.y;
   }else if(p.lensTrack){
     const slot=this.slots[p.socket];
     if(phase==='move')slot.move(p,followLens(p.lensTrack,p.x-p.dxLens,p.y-p.dyLens));
     else slot.release(p,phase==='cancel');
   }
 }
 tick(dt){
   if(this.complete)return false;
   for(const p of this.slots)if(p.tick(dt))this.seated++;
   this.complete=this.seated===2;
   return this.complete;
 }
}
