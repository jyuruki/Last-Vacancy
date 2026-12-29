import {mix,offset,dist} from './math.js';
import {doorShape,doorAngle,shellPoint} from './car-fit.js';
import {roadAt} from './geography.js';

const slices=5;
function edge(c,d,side,theta){
  const a=shellPoint(c,{x:d.x*side,y:.602,z:d.z});
  const b=shellPoint(c,{x:(d.x+d.length*Math.sin(theta))*side,y:.602,z:d.z+d.length*Math.cos(theta)});
  return {a,b};
}
function between(a,b,k){
  return {x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),z:mix(a.z,b.z,k)};
}
function clear(w,c,p,r,h,others){
  if(!w.safe(p,r,h,c.id))return false;
  if((p.x>124||p.z>123)&&(roadAt(p)?.d??Infinity)>6.673-r)return false;
  return !others.some(q=>Math.abs(q.y-p.y)<1.68&&dist(p,q)<r+.305);
}
// Check the entire swept arc before reserving a seat. The final landing
// alone can look clear from inside a car parked next to a post.
export function boardingRoom(w,c,m,side,others){
  const small=m.seats===1;
  for(const f of small?[.136]:[.221,.595,.895]){
    const p=offset(c,c.yaw,side*(m.width/2+(small?.343:.481)),m.ahead-f);
    if(!clear(w,c,p,.276,1.691,others))return false;
  }
  if(small)return true;
  const d=doorShape(m),end=doorAngle(.5),height=m.height>1.6?1.281:.67;
  for(let i=1;i<=6;i++){
    const {a,b}=edge(c,d,side,end*i/6);
    for(let k=1;k<=slices;k++){
      const p=between(a,b,k/slices);
      p.y-=.381;
      if(!clear(w,c,p,.198,height,others))return false;
    }
  }
  return true;
}

// Register only the open leaves. A bystander walking up after the latch
// releases still meets the moving panel, as does a passing car.
export function doorBodies(w,c,m,bodies){
  let used=0;
  if(!c.storage&&m.seats===2&&c.steps)for(const step of Object.values(c.steps)){
    const angle=doorAngle(step.t);
    if(angle<.043)continue;
    const {a,b}=edge(c,doorShape(m),step.side,angle);
    const width=.136+Math.abs(b.x-a.x)/slices,depth=.136+Math.abs(b.z-a.z)/slices;
    for(let i=0;i<slices;i++){
      const panel=bodies[used]??=w.solid(0,0,0,1,1,1,{owner:c.id,dynamic:true,carDoor:true});
      const p=between(a,b,(i+.5)/slices);
      const frame=m.height>1.6&&i===slices-1;
      Object.assign(panel,p,{y:p.y+(frame?.327:0),h:frame?1.343:.682,w:width,d:depth});
      used++;
    }
  }
  if(bodies.length>used){
    for(const b of bodies.splice(used))b.removed=true;
    w.moving=w.moving.filter(b=>!b.removed);
  }
}
