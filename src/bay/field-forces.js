import {Vector3} from 'three';

export const chest=e=>new Vector3(e.position.x,e.position.y+(e.crawl?.45:1.021),e.position.z);
export function sightline(run,a,b){
  const dir=new Vector3().subVectors(b,a),n=dir.length();
  return n<.024||run.world.raycastDistance(a,dir.multiplyScalar(1/n),n)>=n-.048;
}

// The same visibility test gates damage and motion. Even if the ray is
// clear above a low barrier, the resident must still fit on the next step.
function drawIn(d,e,z,dt,distance){
  const x=z.p.x-e.position.x,dz=z.p.z-e.position.z;
  const n=Math.hypot(x,dz);
  if(n<.27)return;
  const speed=3.31+4.08*(1-distance/z.r);
  const radial=Math.min(n-.26,speed*dt,.14),side=Math.min(n*.69,1.65)*dt;
  const {x:ox,z:oz}=e.position;
  d._move(e,(x*radial-dz*side)/n,(dz*radial+x*side)/n,dt);
  if(e.position.x!==ox||e.position.z!==oz)d.stun(e,.12);
}

function kick(d,e,z,distance){
  const dir=new Vector3().subVectors(e.position,z.p);dir.y=0;
  if(dir.lengthSq()<.04){
    dir.subVectors(e.position,z.m.position);dir.y=0;
  }
  const power=1-distance/z.r;
  dir.normalize().multiplyScalar(1.06+1.91*power);
  dir.y=4.64+1.62*power;
  d.launch(e,dir);
}

export function tickField(run,z,dt){
  const d=run.director,pulse=run.time>=z.next,pull=z.kind==='gravity';
  if(!pulse&&!pull)return false;
  if(pulse)z.next=run.time+.335;
  for(const e of d.enemies){
    if(!e.alive||e.convertedUntil>run.time||e.wakeUntil>run.time)continue;
    const mobile=e.type!=='boss'&&!e.zipRide&&!e.launchVelocity;
    if(!pulse&&!mobile)continue;
    const dx=e.position.x-z.p.x,dz=e.position.z-z.p.z;
    if(dx*dx+dz*dz>=z.r*z.r)continue;
    const point=chest(e),dist=point.distanceTo(z.p);
    if(dist>=z.r||!sightline(run,z.p,point))continue;
    if(mobile&&pull)drawIn(d,e,z,dt,dist);
    if(!pulse)continue;
    if(mobile){
      if(z.kind==='lift'&&z.initial)kick(d,e,z,dist);
      else if(z.kind==='rewind'&&z.initial)d.rewind(e,2.15);
      else if(z.kind==='barrier')d.stun(e,.517);
      else if(z.kind==='spore')e.chillUntil=run.time+.746;
    }
    d.damage(e,z.amount,{weaponId:z.key,attacker:z.m.id,chainDepth:1,point});
  }
  if(pulse)z.initial=false;
  return pulse;
}
