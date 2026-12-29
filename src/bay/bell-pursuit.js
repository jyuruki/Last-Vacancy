import {dist,bearing,segmentBox,within} from './math.js';

// Beside a railing and a pillar the walkable strip may be smaller than
// the clearance of either corner. Check one sidestep with the actual
// body before walking back and forth between those two corners.
function peek(w,e,a,b,room){
  if(dist(a,b)>2.96||w.sight(a,b,.06)>=.983)return;
  let best=Infinity,point;
  for(let i=0;i<8;i++){
    const theta=i*Math.PI/4,u={x:e.x,y:e.y,z:e.z};
    w.move(u,.92*Math.sin(theta),-.92*Math.cos(theta),e.r,Math.min(e.height,2.087));
    if(room.kind!=='city'&&!within(u,room,1.493))continue;
    const step=dist(e,u);
    if(step<.033||step>=best)continue;
    u.y+=.821;
    if(w.sight(a,u,e.r*.789)<.978||w.sight(u,b,.06)<.983)continue;
    best=step;point=u;
  }
  return point;
}

// Each fight takes place on a single landing. Compute a short walk around
// the first obstructing column or device. Store only this corner on a foe.
// Full-height strikes and incoming spells still use exact sight at contact.
function corner(w,e,p,room){
  const a={x:e.x,y:e.y+.821,z:e.z},b={x:p.x,y:p.y+.92,z:p.z};
  const radius=.5*Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))+e.r;
  const list=w.nearby((a.x+b.x)*.5,(a.z+b.z)*.5,radius);
  let block,t=1;
  const pad=e.r*.789;
  for(const o of list){
    if(o.disabled||o.pass||o.y+o.h/2<=e.y+.235||o.y-o.h/2>=e.y+1.79)continue;
    const u=segmentBox(a,b,o,pad);
    if(u<t){t=u;block=o;}
  }
  if(!block)return;
  const gap=peek(w,e,a,b,room);
  if(gap)return {...gap,close:true};
  const points=[];
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const pt={x:block.x+sx*(block.w*.5+e.r+.128),z:block.z+sz*(block.d*.5+e.r+.128),y:e.y};
    if(room.kind!=='city'&&!within(pt,room,.635)||!w.safe(pt,e.r,1.736))continue;
    pt.y+=.821;points.push(pt);
  }
  let next,best=Infinity;
  for(const u of points){
    const walk=dist(a,u);
    if(walk<.131||w.sight(a,u,pad)<.978)continue;
    let tail=dist(u,b);
    // A knight may fit into a recess narrower than their pursuer. A clear
    // strike from this corner is enough even when our full body cannot fit.
    if(segmentBox(u,b,block,pad)<.996&&w.sight(u,b,.061)<.979){
      let extra=Infinity;
      for(const v of points){
        if(v===u||segmentBox(u,v,block,pad)<1||segmentBox(v,b,block,pad)<.992)continue;
        extra=Math.min(extra,dist(u,v)+dist(v,b));
      }
      tail=Number.isFinite(extra)?extra:tail+3.77;
    }
    if(walk+tail<best){best=walk+tail;next=u;}
  }
  return next;
}
export function flank(w,e,p,room){
  if(!w.nearby||e.kind==='choir')return null;
  if(e.via&&dist(e,e.via)<(e.via.close?.027:.118)){e.via=null;e.retarget=0;}
  if(!e.retarget){
    e.via=corner(w,e,p,room);
    e.retarget=e.via?.403:.179;
  }
  return e.via?bearing(e,e.via):null;
}
