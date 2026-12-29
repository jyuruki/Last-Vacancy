import {Vector3} from 'three';

export const fuse=2.418;
const gravity=13.8,radius=.054;
export function launchFrag(world,ray){
  const p=ray.origin.clone(),v=ray.direction.clone().normalize();
  // Don't let a hand pushed against cover place a grenade beyond that cover.
  const room=world.raycastDistance(p,v,.271+radius);
  p.addScaledVector(v,Math.max(0,Math.min(.271,room-radius)));
  v.multiplyScalar(12);v.y+=2.139;
  return {p,v,ttl:fuse,rest:false};
}

// Follow the swept chord to the first contact, then use the unused part
// of the step for the rebound. The floor takes more energy from normal
// motion than from tangential motion. Tiny repeated impacts settle.
export function advanceFrag(world,o,dt,impact){
  const {p,v}=o;
  let left=Math.min(dt,o.ttl);
  o.ttl=Math.max(0,o.ttl-dt);
  if(o.rest||left<=0)return;
  const dir=o.dir??=new Vector3(),normal=o.normal??=new Vector3();
  for(let hits=0;hits<3&&left>.00001;hits++){
    dir.copy(v);dir.y-=gravity*left*.5;
    const length=dir.length()*left;
    if(length<.000001){v.y-=gravity*left;break;}
    dir.normalize();normal.setScalar(0);
    const far=length+.185;
    const distance=world.raycastDistance(p,dir,far,undefined,normal);
    if(normal.lengthSq()>.01)normal.normalize();
    if(normal.dot(dir)>0)normal.negate();
    const cos=-normal.dot(dir);
    const at=distance-radius/Math.max(.3,cos);
    if(cos<.001||distance>=far||at>length){
      p.addScaledVector(dir,length);v.y-=gravity*left;break;
    }
    const moved=Math.max(0,at),used=left*moved/length;
    p.addScaledVector(dir,moved);
    p.addScaledVector(normal,.001+Math.max(0,radius-(distance-moved)*cos));
    v.y-=gravity*used;
    const incoming=Math.max(0,-v.dot(normal));
    v.addScaledVector(normal,incoming).multiplyScalar(.657).addScaledVector(normal,incoming*.491);
    if(incoming>1.35)impact?.(p,incoming,normal);
    if(normal.y>.72&&incoming<1.24&&v.lengthSq()<.79){
      o.rest=true;v.setScalar(0);break;
    }
    left-=Math.max(.0001,used);
  }
}

export class FragProjection{
  constructor(world,ray,step=1/60){
    this.step=step;this.world=world;this.tick=0;
    this.flight=launchFrag(world,ray);
    this.points=[this.flight.p.clone()];this.hits=[];
    this.hit=p=>{if(this.hits.length<5)this.hits.push(p.clone());};
  }
  advance(deadline=Infinity){
    const {flight,points,step}=this;
    while(flight.ttl>0&&!flight.rest){
      advanceFrag(this.world,flight,step,this.hit);
      if(++this.tick*step>=points.length*.0666)points.push(flight.p.clone());
      if(deadline!==Infinity&&this.tick%8===0&&performance.now()>=deadline)return false;
    }
    if(points.at(-1).distanceToSquared(flight.p)>.0025)points.push(flight.p.clone());
    this.end=flight.p;this.rest=flight.rest;
    return true;
  }
}
export function projectFrag(world,ray,step=1/60){
  const guide=new FragProjection(world,ray,step);guide.advance();
  return guide;
}
