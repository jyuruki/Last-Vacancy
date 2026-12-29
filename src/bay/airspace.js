import {clamp,within,segmentBox,TAU} from './math.js';
import {places,residences,parks} from './geography.js';

// Visible roofs and tree crowns need flight clearance without closing off
// the paths underneath them to pedestrians. Use local bins for piloting.
export const rotor=.651,belly=.302,crown=.256;
export const flightBounds={x:[-132.2,130.625],y:[.687,32],z:[-94.5,122.238]};
const bins=new Map(),homeRoofs=new WeakMap(),cell=(x,z)=>Math.floor(x/12)*1024+Math.floor(z/12);
function block(x,z,w,d,bottom,top){
 return {x,z,w,d,bottom,top,y:(bottom+top)/2,h:top-bottom};
}
function add(box){
 const {x,z,w,d}=box;
 for(let i=Math.floor((x-w/2-1)/12);i<=Math.floor((x+w/2+1)/12);i++)
 for(let j=Math.floor((z-d/2-1)/12);j<=Math.floor((z+d/2+1)/12);j++){
   const k=i*1024+j;if(!bins.has(k))bins.set(k,[]);
   bins.get(k).push(box);
 }
}
// Stagger the collision bands up a pitched roof so the ridge is higher
// than the eaves. The narrow second layer lies inside the facade.
function roof(push,x,z,w,d,base,pitch){
 for(let i=0;i<4;i++)push(block(x,z,w,d*(1-i/4),0,base+.09+(i+1)*Math.tan(pitch)*d/8));
}
for(const l of residences){
 roof(add,l.x,l.z,l.w+1.08,l.d+1.04,3.736,.28);
 add(block(l.x,l.z+l.front*(l.d/2+.379),2.413,1.331,2.681,2.819));
}
for(const {id,x,z,w,d,front} of places){
 if(!w||['home','band','bluff','commons','court','orchard','garden','parcel','gull','dock'].includes(id))continue;
 if(id==='pizza'){
   add(block(x,z,w+.524,d+.524,0,4.238));
   add(block(33.664,23.623,11.92,.437,3.02,4.09));
   continue;
 }
 if(['cafe','hearth','fish','lamp'].includes(id))roof(add,x,z,w+.98,d+.93,4.4,.156);
 else add(block(x,z,w+.78,d+.79,0,id==='arcade'?7.49:4.35));
 if(id!=='auto')add(block(x,z+front*(d/2+.754),w,1.529,2.373,3.074));
}
add(block(0,-53,5.692,5.692,0,13.832));
add(block(0,-53,.548,.548,13.6,16.086));
add(block(117,-47,4.844,4.844,0,14.62));
add(block(-11,-42,8.31,8.31,2.603,4.54));
for(const tree of parks){
 add(block(tree.x,tree.z,.435,.435,0,tree.r*1.667));
 add(block(tree.x,tree.z,tree.r*1.767,tree.r*1.767,tree.r*.941,tree.r*2.462));
 add(block(tree.x,tree.z,tree.r*1.237,tree.r*1.237,tree.r*2.393,tree.r*2.944));
}

const standard={rooms:[]};
function household(plan=standard){
 if(homeRoofs.has(plan))return homeRoofs.get(plan);
 const boxes=[],insert=b=>boxes.push(b);
 roof(insert,0,0,14.729,13.07,plan.upper?6.27:3.23,.233);
 roof(insert,11.1,0,8.18,12.92,3.24,.189);
 for(const r of plan.rooms)if(r.id&&!['garage','loft'].includes(r.id))
   roof(insert,r.x,r.z,r.w+.468,r.d+.49,3.235,.154);
 homeRoofs.set(plan,boxes);
 return boxes;
}
export function airNear(w,x,z,r=rotor){
 const near=w?.nearby?w.nearby(x,z,r).filter(b=>!b.disabled&&!b.pass&&!b.noDrone&&within({x,z},b,r)):[];
 if(r<=1){
   for(const b of bins.get(cell(x,z))||[])if(within({x,z},b,r))near.push(b);
 }else{
   const set=new Set();
   for(let i=Math.floor((x-r)/12);i<=Math.floor((x+r)/12);i++)
   for(let j=Math.floor((z-r)/12);j<=Math.floor((z+r)/12);j++){
     for(const b of bins.get(i*1024+j)||[])if(!set.has(b)&&within({x,z},b,r)){set.add(b);near.push(b);}
   }
 }
 if(Math.abs(x)<24+r&&Math.abs(z)<19+r)for(const b of household(w?.homePlan||standard))if(within({x,z},b,r))near.push(b);
 return near;
}
export const overlaps=(x,z,b,r=rotor)=>{
 const dx=Math.max(0,Math.abs(x-b.x)-b.w*.5),dz=Math.max(0,Math.abs(z-b.z)-b.d*.5);
 return dx*dx+dz*dz<r*r-1e-8;
};
export function flightSight(w,a,b){
 if(Math.min(a.y,b.y)>18)return 1;
 let t=1;
 const r=Math.max(Math.abs(b.x-a.x),Math.abs(b.z-a.z))*.5+.124;
 for(const box of airNear(w,(a.x+b.x)*.5,(a.z+b.z)*.5,r))t=Math.min(t,segmentBox(a,b,box,.12));
 return t;
}

// A recalled aircraft may be under an awning or in the bandstand. Look
// for the closest clear column horizontally before climbing to cruise.
// This search runs once on recall, never on regular flight frames.
export function escapeCover(p,w){
 if(p.y>=18)return null;
 const top=b=>b.top??b.y+b.h*.5;
 const above=b=>top(b)>p.y-belly+.0001;
 if(!airNear(w,p.x,p.z).some(b=>above(b)&&overlaps(p.x,p.z,b)))return null;
 const candidates=airNear(w,p.x,p.z,13).filter(above);
 const wall=candidates.filter(b=>(b.bottom??b.y-b.h*.5)<p.y+crown-.0001);
 const inside=(x,z)=>x>=flightBounds.x[0]&&x<=flightBounds.x[1]&&z>=flightBounds.z[0]&&z<=flightBounds.z[1];
 const stops=(x,z)=>!inside(x,z)||wall.some(b=>overlaps(x,z,b));
 const open=(x,z)=>!candidates.some(b=>overlaps(x,z,b,rotor+.053));
 let reach=12,route=null;
 for(let i=0;i<32;i++){
   const dx=Math.sin(i*TAU/32),dz=Math.cos(i*TAU/32);
   for(let d=.146;d<reach;d+=.146){
     const x=p.x+dx*d,z=p.z+dz*d;
     if(stops(x,z))break;
     if(open(x,z)){route=[{x,z}];reach=d;break;}
   }
 }
 if(route)return route;
 // A bench, pillar or trunk can block a straight line under a canopy.
 const queue=[{x:p.x,z:p.z,i:0,j:0}],seen=new Set([0]);
 for(let n=0;n<queue.length;n++){
   const cur=queue[n];
   for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const i=cur.i+di,j=cur.j+dj,key=i*128+j;
     if(seen.has(key)||Math.abs(i)>28||Math.abs(j)>28)continue;
     seen.add(key);
     const x=p.x+i*.389,z=p.z+j*.389;
     if(stops(x,z)||stops((cur.x+x)/2,(cur.z+z)/2))continue;
     let step={x,z,i,j,parent:cur};
     if(open(x,z)){
       const path=[];
       while(step.parent){path.unshift({x:step.x,z:step.z});step=step.parent;}
       return path;
     }
     queue.push(step);
   }
 }
 return null;
}
export function exitCover(p,dt){
 const target=p.exit?.[0];
 if(!target)return false;
 const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
 const t=clamp(dt*4.06/Math.max(.00001,d));
 p.x+=dx*t;p.z+=dz*t;
 if(t>=1){p.exit.shift();if(!p.exit.length)p.exit=null;}
 return true;
}