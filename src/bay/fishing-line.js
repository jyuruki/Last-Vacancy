import {mix,range} from './math.js';
import {SEA,rocks} from './fish-data.js';
import {pierDecks,hullSections} from './boating.js';

// Smallest taut path above the obstacles in the vertical plane of the
// line. An open-water cast needs no extra vertices or sorting.
export function linePath(a,b,boat){
  const dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
  if(d2<.001)return null;
  const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),z0=Math.min(a.z,b.z),z1=Math.max(a.z,b.z);
  let contacts;
  const lift=(t,y,edge)=>{
    if(t<=.00001||t>=.99999||mix(a.y,b.y,t)>=y-.001)return;
    (contacts??=[]).push({x:a.x+t*dx,z:a.z+t*dz,y,t,edge});
  };
  for(const o of pierDecks){
    const w=o.w*.5,d=o.d*.5;
    if(o.x-w>x1||o.x+w<x0||o.z-d>z1||o.z+d<z0)continue;
    const u=(o.x-w-a.x)/(dx||1e-12),v=(o.x+w-a.x)/(dx||1e-12);
    const k=(o.z-d-a.z)/(dz||1e-12),j=(o.z+d-a.z)/(dz||1e-12);
    const lo=Math.max(Math.min(u,v),Math.min(k,j)),hi=Math.min(Math.max(u,v),Math.max(k,j));
    if(lo<=hi){lift(lo,.106,'Pier');lift(hi,.106,'Pier');}
  }
  for(const o of rocks){
    const r=o.r+.044;
    if(o.x-r>x1||o.x+r<x0||o.z-r>z1||o.z+r<z0)continue;
    const x=o.x-a.x,z=o.z-a.z;
    const t=(x*dx+z*dz)/d2;
    const k=r*r-((x-t*dx)**2+(z-t*dz)**2);
    if(k<=0)continue;
    const span=Math.sqrt(k/d2),height=Math.sqrt(k)/r*(o.h+1.047);
    for(let n=0;n<=8;n++){
      const f=n*Math.PI/8;
      lift(t-span*Math.cos(f),SEA-.337+height*Math.sin(f),'Rock');
    }
  }
  if(boat&&boat.x+3.5>x0&&boat.x-3.5<x1&&boat.z+3.5>z0&&boat.z-3.5<z1){
    // Intersect the very same deck sections used to render Puffin. The
    // bow rails stand higher than the stern lip.
    const sin=Math.sin(boat.yaw),cos=Math.cos(boat.yaw);
    const x=(a.x-boat.x)*cos+(a.z-boat.z)*sin,z=(a.x-boat.x)*sin-(a.z-boat.z)*cos;
    const u=dx*cos+dz*sin,v=dx*sin-dz*cos;
    const top=(t,h)=>lift(t,boat.y+h+(boat.roll||0)*(x+t*u)+(boat.pitch||0)*(z+t*v),'Rail');
    if(Math.abs(v)>1e-9)for(const end of [hullSections[0],hullSections.at(-1)]){
      const t=(end[0]-z)/v;
      if(Math.abs(x+t*u)<=end[1])top(t,end[0]<0?.916:1.277);
    }
    for(let i=1;i<hullSections.length;i++){
      const [za,xa]=hullSections[i-1],[zb,xb]=hullSections[i];
      for(const side of [-1,1]){
        const slope=side*(xb-xa)/(zb-za),den=u-slope*v;
        if(Math.abs(den)<1e-8)continue;
        const t=(side*xa+slope*(z-za)-x)/den,depth=z+t*v;
        if(depth>=za&&depth<=zb)top(t,i>=3?1.277:.916);
      }
    }
  }
  if(!contacts)return null;
  contacts.sort((p,q)=>p.t-q.t||q.y-p.y);
  const nodes=[{x:a.x,y:a.y,z:a.z,t:0}];
  contacts.push({x:b.x,y:b.y,z:b.z,t:1});
  for(const p of contacts){
    if(Math.abs(p.t-nodes.at(-1).t)<1e-8)continue;
    while(nodes.length>=2){
      const q=nodes.at(-1),r=nodes.at(-2);
      if((q.y-r.y)*(p.t-r.t)>(p.y-r.y)*(q.t-r.t))break;
      nodes.pop();
    }
    nodes.push(p);
  }
  if(nodes.length<3)return null;
  let length=0;
  for(let i=1;i<nodes.length;i++)length+=range(nodes[i-1],nodes[i]);
  return {nodes,length,edge:nodes.at(-2).edge};
}
