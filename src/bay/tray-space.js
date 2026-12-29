import {clamp,hitCircleBox,within} from './math.js';
import {heldPoint,holding} from './pizza-plan.js';

// A box presents a wider edge to a wall as it turns through 45 degrees.
export const trayRadius=(yaw,boxed)=>boxed?.493*(Math.abs(Math.sin(yaw))+Math.abs(Math.cos(yaw))):.432;
export function traySpace(world,a,boxed){
 const goal=heldPoint(a,boxed),r=trayRadius(a.yaw,boxed);
 const out={...goal,r,top:0,dx:0,dz:0};
 if(!world?.nearby)return out;
 const blocks=world.nearby(a.x,a.z,1.526);
 const lo=goal.y-.219,hi=a.y+1.424;
 let count=0;
 for(const b of blocks){
   if(b.pass||b.disabled||b.removed||b.y+b.h/2<=lo||b.y-b.h/2>=hi)continue;
   if(b.y+b.h/2<=a.y+1.183){
     // Rise in advance of a low edge and follow the counter while sliding
     // sideways. A hand never needs to press the player back from a table.
     if(within(goal,b,r+.168)){
       const margin=Math.max(Math.abs(goal.x-b.x)-b.w/2,Math.abs(goal.z-b.z)-b.d/2)-r;
       const top=b.y+b.h/2+(boxed?.072:.095);
       const blend=clamp(1-margin/.168);
       out.top=Math.max(out.top,(a.y+.827)*(1-blend)+top*blend);
     }
     continue;
   }
   blocks[count++]=b;
 }
 if(!count)return out;
 // Sweep outwards from the chest. A point at full extension alone can
 // end up through a thin divider when turning in place.
 const q={x:a.x,z:a.z},dx=(goal.x-a.x)/6,dz=(goal.z-a.z)/6;
 let hit=false;
 for(let j=0;j<6;j++){
   q.x+=dx;q.z+=dz;
   for(let i=0;i<count;i++)if(hitCircleBox(q,r,blocks[i]))hit=true;
 }
 if(hit){
   const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
   const x=q.x-goal.x,z=q.z-goal.z;
   const side=x*c+z*s,pull=z*c-x*s;
   // Retract along the contact normal. Independent clamps on each local
   // axis can turn part of a sideways step into motion into the wall.
   const move=Math.min(1,.092/(Math.abs(side)||.001),.166/Math.max(.001,pull));
   out.x+=x*move;out.z+=z*move;
   out.dx=q.x-out.x;out.dz=q.z-out.z;
 }
 return out;
}
export function carryTray(w,p,boxed,oldX,oldZ,dt){
 const {dx,dz}=traySpace(w,p,boxed),length=Math.hypot(dx,dz);
 if(length<.00001)return;
 const step=Math.max(0,((oldX-p.x)*dx+(oldZ-p.z)*dz)/length);
 const amount=Math.min(1,(step+dt*2.36)/length);
 w.move(p,dx*amount,dz*amount,.306,p.duck?1.193:1.747);
}
export function carriedTray(p,g){
 const s=g?.pizza?.state;
 if(!s?.orders?.length||p.away||!Number.isFinite(p.yaw))return;
 const order=holding(s,p===g.p?g.s.id:p.id);
 if(!order)return;
 const boxed=order.form==='boxed';
 return {...heldPoint(p,boxed),r:trayRadius(p.yaw,boxed)};
}
