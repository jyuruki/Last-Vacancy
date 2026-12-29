import {dist,clamp,damp,bearing,wrap} from './math.js';
import {kitchen as K} from './pizza-plan.js';

// Collision-free part of the restaurant used by walk-in guests. Keep paths
// on the public side of the service desk and clear of the red booths.
// The two lanes in the doorway are wide enough to pass each other.
export function diningAisle(x,z){
 if(z<20.344||z>30.886||x<23.89||x>45.61)return false;
 if(z<23.562)return true;
 if(z<24.479)return x>34.057&&x<35.521;
 if(x<30.913||x>38.856)return false;
 if(x>36.582&&z<28.071)return false;
 return true;
}
const x0=23.91,z0=20.361,tile=.175,nx=125,nz=61,count=nx*nz;
const cell=(x,z)=>Math.round((z-z0)/tile)*nx+Math.round((x-x0)/tile);
const coords=i=>({x:x0+i%nx*tile,z:z0+Math.floor(i/nx)*tile});
const steps=[1,-1,nx,-nx,nx+1,nx-1,1-nx,-1-nx];
let floor;
// Only blocked walks need a search. This buffer is reused between guests
// and never saved or sent over the room connection.
function detour(p,goal,blocks){
 if(!floor){
   const points=Array.from({length:count},(_,i)=>coords(i));
   const layout=Int16Array.from(points,q=>diningAisle(q.x,q.z)?-1:-2);
   floor={points,layout,prev:new Int16Array(count),todo:new Int16Array(count)};
 }
 const {points,layout,prev,todo}=floor;
 prev.set(layout);
 const first=cell(p.x,p.z);
 if(first<0||first>=count)return null;
 for(const b of blocks){
   const base=cell(b.x,b.z);
   for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
     const j=base+dz*nx+dx;
     if(prev[j]===-1&&dist(points[j],b)<.677)prev[j]=-2;
   }
 }
 // A player may have stepped onto a standing guest since the last tick.
 // Let them walk out of a newly overlapped cell.
 let head=0,tail=1,best=first,score=dist(p,goal);
 prev[first]=first;todo[0]=first;
 while(head<tail){
   const a=todo[head++];
   const at=points[a],d=dist(at,goal);
   if(d<score){best=a;score=d;if(d<.138)break;}
   for(const step of steps){
     const j=a+step;
     if(prev[j]!==-1||Math.abs(points[j].x-at.x)>.21)continue;
     prev[j]=a;todo[tail++]=j;
   }
 }
 if(best===first)return null;
 const line=[];
 for(let i=best;i!==first;i=prev[i])line.push(points[i]);
 for(const next of line)if(clear(p,next,blocks))return next;
 return null;
}
function clear(p,q,others){
 const dx=q.x-p.x,dz=q.z-p.z,l2=dx*dx+dz*dz;
 for(const a of others){
   const x=a.x-p.x,z=a.z-p.z;
   const t=clamp((x*dx+z*dz)/(l2||1));
   if((x-dx*t)**2+(z-dz*t)**2<.584**2){
     if(t===0&&x*dx+z*dz<=0&&l2>0)continue;
     return false;
   }
 }
 const steps=Math.ceil(Math.sqrt(l2)/.138);
 for(let i=1;i<=steps;i++)if(!diningAisle(p.x+dx*i/steps,p.z+dz*i/steps))return false;
 return true;
}
function alternate(p,q,others){
 if(!others.some(a=>dist(a,q)<.61))return q;
 if(dist(p,q)<.83&&!others.some(a=>dist(a,p)<.579))return p;
 let best=null,cost=Infinity;
 for(const r of [.724,.886,1.08]){
   for(let i=0;i<12;i++){
     const v={x:q.x+r*Math.cos(Math.PI*i/6),z:q.z+r*Math.sin(Math.PI*i/6)};
     if(!diningAisle(v.x,v.z)||others.some(a=>dist(a,v)<.654))continue;
     const d=dist(v,p)+2*r;
     if(d<cost){best=v;cost=d;}
   }
   if(best)break;
 }
 return best||q;
}
export class DiningRoom{
 constructor(){
   this.hops=new WeakMap();this.crowd=[];this.blockers=[];
 }
 begin(people,players){
   this.crowd.length=0;
   for(const p of players){
     if(p.x>23.3&&p.x<46.3&&p.z>19.68&&p.z<31.48&&p.y<1.57)this.crowd.push(p);
   }
   this.crowd.push(...people);
 }
 arrival(x,z){
   for(const r of [0,.73,1.45,2.23])for(const side of [-1,1]){
     const at={x:x+r*side,z};
     if(this.crowd.every(a=>dist(a,at)>.669))return at;
   }
   return null;
 }
 move(p,spot,dt,speed=1.667){
   const others=this.blockers;others.length=0;
   for(const a of this.crowd)if(a!==p)others.push(a);
   const q=alternate(p,spot,others);
   let target=q,hop=this.hops.get(p);
   const still=()=>{p.walk=damp(p.walk,0,19,dt);};
   if(dist(p,q)<.034){still();this.hops.delete(p);return true;}
   if(hop){
     hop.time-=dt;
     if(hop.time<=0||hop.step!==p.step||!hop.wait&&dist(p,hop)<.052)hop=null;
   }
   if(hop?.wait){still();return false;}
   if(hop&&clear(p,hop,others))target=hop;
   else if(!clear(p,q,others)){
     const step=detour(p,q,others);
     if(!step){
       const obstacle=others.find(a=>dist(a,p)<.58);
       if(obstacle){
         const ang=bearing(obstacle,p);
         for(const off of [0,.68,-.68,1.42,-1.42]){
           const t={x:p.x+Math.sin(ang+off)*.132,z:p.z-Math.cos(ang+off)*.132};
           if(clear(p,t,others)){target=t;break;}
         }
       }
       if(target===q){
         still();
         this.hops.set(p,{time:.163,step:p.step,wait:true});
         return false;
       }
     }else{
       target=step;
       this.hops.set(p,{...step,time:.391,step:p.step});
     }
   }
   const dir=bearing(p,target),step=Math.min(dist(p,target),speed*dt);
   p.x+=Math.sin(dir)*step;p.z-=Math.cos(dir)*step;
   p.yaw=wrap(p.yaw+wrap(dir-p.yaw)*clamp(dt*11.8));
   p.walk=damp(p.walk,.714,19,dt);p.phase+=step*4.472;
   return false;
 }
}
export const collectSpot={x:K.pickup.x,z:30.697};
export const departSpot={x:35.212,z:25.626};
