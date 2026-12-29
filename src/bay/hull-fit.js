import {segments,roadSection,coastalBluff} from './geography.js';
import {rocks,SEA} from './fish-data.js';

export const pierDecks=[{x:129.38,z:37,w:23.41,d:6.286},{x:126.02,z:-10,w:16.16,d:6.286}];
export const markers=[[155,34,1.31],[152,48,.913],[185,81,1],[210.4,338,1.161],[183,411,1.27],[203,422,1.274],[200,464,1.398]];
export const hullSections=[[-2.938,.964],[-2.464,1.221],[.766,1.254],[1.552,1.116],[2.347,.811],[3.163,.059]];
export const supports=[];
const bins=new Map(),span=16,reach=4.1;
const bin=(x,z)=>Math.floor(x/span)*256+Math.floor(z/span);
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
function outline(points){
  const half=list=>{
    const res=[];
    for(const v of list){
      while(res.length>1&&cross(res.at(-2),res.at(-1),v)<=0)res.pop();
      res.push(v);
    }
    res.pop();return res;
  };
  const sorted=points.sort((a,b)=>a.x-b.x||a.z-b.z);
  const shape=half(sorted).concat(half(sorted.reverse()));
  const axes=shape.map((a,i)=>{
    const b=shape[(i+1)%shape.length],x=b.z-a.z,z=a.x-b.x,d=Math.hypot(x,z);
    return {x:x/d,z:z/d,edge:(x*a.x+z*a.z)/d};
  });
  return {shape,axes};
}
// Body coordinates have x to starboard and z forward. Include the rubbing
// strip, side fenders, transom cap and the swept arc of the steerable motor.
const hull=outline([...hullSections.map(([z,x])=>[z,x+.072]),[-3.047,1.048],[-3.493,.492],
  [-1.195,1.362],[-.241,1.362],[3.241,.069]].flatMap(([z,x])=>[{x,z},{x:-x,z}]));

function add(points){
  const poly=outline(points);
  poly.x0=Math.min(...points.map(p=>p.x));poly.x1=Math.max(...points.map(p=>p.x));
  poly.z0=Math.min(...points.map(p=>p.z));poly.z1=Math.max(...points.map(p=>p.z));
  if(poly.x1<81||poly.x0>364)return;
  for(let x=Math.floor((poly.x0-reach)/span);x<=Math.floor((poly.x1+reach)/span);x++)
    for(let z=Math.floor((poly.z0-reach)/span);z<=Math.floor((poly.z1+reach)/span);z++){
      const key=x*256+z;
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(poly);
    }
}
const rect=({x,z,w,d})=>add([-1,1].flatMap(side=>[-1,1].map(dir=>({x:x+side*w*.5,z:z+dir*d*.5}))));
const circle=({x,z,r})=>add(Array.from({length:16},(_,i)=>{
  const k=i*Math.PI/8,size=r/Math.cos(Math.PI/16);
  return {x:x+size*Math.cos(k),z:z+size*Math.sin(k)};
}));
for(const d of pierDecks)rect(d);
for(const stone of rocks)circle(stone);
for(const [x,z,size] of markers)circle({x,z,r:size*.395});
rect({x:104,z:11,w:47.41,d:227.6}); // Seawall including small riprap
const bridge=segments.filter(s=>s.bridge);
for(const f of [.21,.79])for(const side of [-1,1]){
  const p=bridge[Math.floor(bridge.length*f)].a,x=p.x,z=p.z+side*7.687;
  rect({x,z,w:1.426,d:1.4});supports.push({x,z,r:1.187});
}
for(const s of segments){
  if(s.a.x<54||s.a.x>391)continue;
  if(s.bridge){
    if(s.i%6===0)for(const side of [-1,1]){
      const [x,,z]=roadSection(s,0)(side*6.45,0);
      rect({x,z,w:2.46,d:1.64});supports.push({x,z,r:1.826});
    }
    continue;
  }
  if(s.name==='ridge'&&s.i>=17&&s.i<=29){
    if(s.i===18||s.i===29)for(const side of [-1,1]){
      const [x,,z]=roadSection(s,0)(side*4.16,0);
      circle({x,z,r:1.287});supports.push({x,z,r:1.362});
    }
    continue;
  }
  // Follow the actual banked cross-sections to just below the keel.
  // The water beneath a suspended deck remains navigable.
  const points=[];
  for(const side of [-1,1])for(const end of [0,1]){
    const at=roadSection(s,end),wall=coastalBluff(at,s.i+end,side);
    let last=wall[0];
    for(const p of wall){
      if(p[1]<SEA-.519){
        const t=(last[1]-SEA+.519)/(last[1]-p[1]);
        points.push({x:last[0]+(p[0]-last[0])*t,z:last[2]+(p[2]-last[2])*t});break;
      }
      points.push({x:p[0],z:p[2]});last=p;
    }
    if(!end&&s.i%4===2&&at(side*11.78,-1.24)[1]>3.3){
      const [x,,z]=wall[4];circle({x,z,r:3.796});
    }
  }
  add(points);
}

function separate(poly,points,pad){
  for(const axis of poly.axes){
    let clear=true;
    for(const p of points){
      if(axis.x*p.x+axis.z*p.z<=axis.edge+pad){clear=false;break;}
    }
    if(clear)return true;
  }
  return false;
}
// Rotate the footprint once per substep, only in occupied shoreline bins.
// Each face tests the opposing polygon, including collisions between
// edges where none of the hull vertices would fall inside the obstacle.
const moved={shape:hull.shape.map(()=>({})),axes:hull.axes.map(()=>({}))};
export function fitsBoat(b){
  if(!Number.isFinite(b.yaw)||!(b.x>=87&&b.x<=357&&b.z>=-90&&b.z<=515))return false;
  const nearby=bins.get(bin(b.x,b.z));
  const limits=b.x<92||b.x>352||b.z< -85||b.z>510;
  if(!limits&&!nearby)return true;
  let ready=false;
  const pad=.277; // Maximum heel at the rail plus a swept-step allowance
  const project=()=>{
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    let valid=true;
    for(let i=0;i<hull.shape.length;i++){
      const p=hull.shape[i],q=moved.shape[i],a=hull.axes[i],d=moved.axes[i];
      q.x=b.x+p.x*c+p.z*s;q.z=b.z+p.x*s-p.z*c;
      d.x=a.x*c+a.z*s;d.z=a.x*s-a.z*c;
      d.edge=d.x*b.x+d.z*b.z+a.edge;
      if(limits&&(q.x<87+pad||q.x>357-pad||q.z< -90+pad||q.z>515-pad))valid=false;
    }
    ready=true;return valid;
  };
  if(limits&&!project())return false;
  if(nearby)for(const poly of nearby){
    if(poly.x0>b.x+reach||poly.x1<b.x-reach||poly.z0>b.z+reach||poly.z1<b.z-reach)continue;
    if(!ready)project();
    if(!separate(poly,moved.shape,pad)&&!separate(moved,poly.shape,pad))return false;
  }
  return true;
}

export function hullOverlap(b,p,pad=0){
  const dx=p.x-b.x,dz=p.z-b.z;
  if(dx*dx+dz*dz>(3.599+pad*1.5)**2)return false;
  const c=Math.cos(b.yaw),s=Math.sin(b.yaw),x=dx*c+dz*s,z=dx*s-dz*c;
  for(const axis of hull.axes)if(x*axis.x+z*axis.z>axis.edge+pad)return false;
  return true;
}
