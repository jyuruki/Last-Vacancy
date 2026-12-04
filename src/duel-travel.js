import * as THREE from 'three';

const up=new THREE.Vector3(0,1,0), down=new THREE.Vector3(0,-1,0);
const height=.88, belly=.67;
const clamp=THREE.MathUtils.clamp;
const ease=(t,a,b)=>THREE.MathUtils.smoothstep(t,a,b);
const offset=(p,axis,d)=>p.clone().addScaledVector(axis,d);
const xzLength=p=>Math.hypot(p.x,p.z);
function trace(world,from,direction,limit) {
  const normal=new THREE.Vector3();
  const distance=world.raycastDistance?.(from,direction,limit,null,normal)??limit;
  return distance<limit && distance>.005 ? {at:offset(from,direction,distance),normal,distance} : null;
}
function clear(world,from,to,radius) {
  const distance=from.distanceTo(to), steps=Math.max(1,Math.ceil(distance/.32));
  const p=new THREE.Vector3();
  for(let i=0;i<=steps;i++){
    p.lerpVectors(from,to,i/steps);
    if(!world.canMove(p.x,p.z,p.y-height,radius,2*height-.015))return false;
  }
  return true;
}
function supported(world,from,to,normal,gap) {
  const steps=Math.max(1,Math.ceil(from.distanceTo(to)/.65)), direction=normal.clone().negate();
  for(let i=0;i<=steps;i++){
    const hit=trace(world,from.clone().lerp(to,i/steps),direction,gap+.25);
    if(!hit || hit.normal.dot(normal)<.94 || Math.abs(hit.distance-gap)>.24)return false;
  }
  return true;
}
export function widowCenter(route,t) {
  if(t<.77)return route.start.clone().lerp(route.base,ease(t,0,.77));
  if(t<1.9)return route.base.clone().lerp(route.top,ease(t,.77,1.9));
  if(t<3.5)return route.top.clone().lerp(route.perch,ease(t,1.9,3.2));
  const u=clamp((t-3.5)/.6,0,1),fall=route.mode>=2?u*(.25+.75*u):u;
  const p=route.perch.clone().lerp(route.landing,u);
  p.y=THREE.MathUtils.lerp(route.perch.y,route.landing.y,fall)+4*u*(1-u)*route.lift;
  return p;
}
function canDive(world,route,radius) {
  let prev=route.perch;
  for(let i=1;i<=12;i++){
    const p=widowCenter(route,3.5+.6*i/12);
    if(!clear(world,prev,p,radius))return false;
    prev=p;
  }
  return true;
}
export function widowRoute(world,enemy,action) {
  const {from,to,forward}=action, start=offset(from,up,height), radius=.28;
  const ground={start,base:start,top:start,perch:start,landing:start,mode:1,lift:0,size:enemy.scale,startSize:enemy.scale};
  const reach=clamp(Math.hypot(to.x-from.x,to.z-from.z)-(enemy.practice?1.55:1.1),0,9.2), landings=[];
  for(const fraction of [1,.8,.56,.27]) {
    const p=offset(from,forward,reach*fraction),guess=THREE.MathUtils.lerp(from.y,to.y,fraction);
    const floor=world.groundY(p.x,p.z,guess,1.25);
    if(!Number.isFinite(floor)||floor<guess-1.35||floor>guess+1.25)continue;
    p.y=floor+height+.04;
    if(clear(world,p,p,radius))landings.push(p);
  }
  landings.push(start);
  let best=null,bestScore=-Infinity;
  for(let i=0;i<16;i++) {
    const ray=forward.clone().negate().applyAxisAngle(up,i*Math.PI/8);
    const wall=trace(world,start,ray,enemy.practice?16.5:9);
    if(!wall||Math.abs(wall.normal.y)>.1||wall.normal.dot(ray)>-.55)continue;
    const n=wall.normal.setY(0).normalize(), probe=offset(wall.at,n,1.12);
    const roof=trace(world,probe,up,7.8), wraps=roof && roof.normal.y<-.96;
    const roomHeight=wraps?roof.at.y-start.y+height:5.8, gap=clamp(.235*roomHeight,height+.07,1.23);
    const base=offset(wall.at,n,gap);base.y+=gap+.14-height;
    if(!clear(world,start,base,radius))continue;
    for(const maxRise of [Infinity,3.3,2.05,1.15]){
      const wrap=maxRise===Infinity;
      if(wrap&&!wraps)continue;
      const rise=Math.min(roomHeight-2*gap-(wrap?.14:.18),maxRise);
      if(rise<.68)continue;
      const top=offset(base,up,rise);
      if(!clear(world,base,top,radius)||!supported(world,base,top,n,gap))continue;
      let found=false;
      for(const landing of landings){
        let along=landing.clone().sub(top).setY(0);
        if(wrap)along.addScaledVector(n,Math.max(0,1.75-along.dot(n)));
        else{
          const tangent=up.clone().cross(n),side=along.dot(tangent);
          along=tangent.multiplyScalar((side<0?-1:1)*Math.max(1,Math.abs(side)));
        }
        along.clampLength(0,6.9);
        for(const f of [1,.67,.38,0]){
          if(wrap&&along.dot(n)*f<.8)continue;
          const perch=offset(top,along,f);
          const score=(wrap?6:0)+rise*.32+along.length()*f*.23-base.distanceTo(start)*.45-landing.distanceTo(to)*2-xzLength(perch.clone().sub(landing))*.34;
          if(score<=bestScore||!clear(world,top,perch,radius)||!supported(world,top,perch,wrap?down:n,gap))continue;
          const route={...ground,mode:wrap?3:2,lift:wrap?0:.26,normal:n,base,top,perch,landing,size:gap/belly};
          if(!canDive(world,route,radius))continue;
          bestScore=score;best=route;found=true;break;
        }
        if(found)break;
      }
      if(found)break;
    }
  }
  if(best)return best;
  for(const landing of landings)for(const lift of [1.7,.92,.38,0]){
    const route={...ground,landing,lift};
    if(canDive(world,route,radius))return route;
  }
  return ground;
}

export function fallenDive(world,enemy,action) {
  const {from,to,forward}=action, side=new THREE.Vector3(-forward.z,0,forward.x);
  const start=offset(from,up,height);
  for(const [axis,d] of [[forward,-1.15],[side,1.2],[side,-1.2],[forward,1.15],[forward,0]]){
    const seat=offset(to,axis,d), floor=world.groundY(seat.x,seat.z,to.y,1.1);
    if(!Number.isFinite(floor)||Math.abs(floor-to.y)>1.6)continue;
    seat.y=floor+height+.03;
    if(!clear(world,seat,seat,.28))continue;
    for(const lift of [3.6,2.1,1.15,.48]){
      let prev=start,valid=true;
      for(let i=1;i<=16;i++){
        const t=i/16,p=start.clone().lerp(seat,t).addScaledVector(up,4*t*(1-t)*lift);
        if(!clear(world,prev,p,.28)){valid=false;break;}prev=p;
      }
      if(valid){action.to.copy(seat).y-=height;return lift;}
    }
  }
  action.to.copy(from).addScaledVector(forward,.02);return 0;
}

// Orient the animated body around the spider's abdomen. The movement capsule
// stays upright on both the wall and the ceiling, like the original character.
function facing(forward,normal){
  const side=new THREE.Vector3().crossVectors(normal,forward).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side,new THREE.Vector3().crossVectors(forward,side),forward));
}
export function orientWidow(enemy,t){
  const a=enemy.bossAction,r=a?.widow;if(!r||!enemy.duelRig?.posed)return;
  const local=enemy.rig.hips, ground=facing(a.forward,up),pose=ground.clone();
  const attach=ease(t,.49,1.09),drop=ease(t,3.535,4.06),grip=attach*(1-drop);
  let scale=THREE.MathUtils.lerp(r.startSize,r.size,grip);
  if(r.mode>=2){
    const n=r.normal;
    pose.slerp(facing(n.clone().negate(),up),ease(t,0,.45)).slerp(facing(up,n),attach);
    let along=r.perch.clone().sub(r.top);
    if(along.lengthSq()<1e-6)along=r.mode===3?n:up;else along.normalize();
    if(r.mode===3)pose.slerp(facing(n,down),ease(t,1.65,2.13)).slerp(facing(along,down),ease(t,2.13,2.4));
    else pose.slerp(facing(along,n),ease(t,1.78,2.15));
    pose.slerp(ground,drop);scale*=1-.16*Math.sin(drop*Math.PI);
  }else pose.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.297*Math.sin(2*Math.PI*clamp((t-3.5)/.6,0,1))));
  const offsetWorld=up.clone().multiplyScalar(height+(belly*scale-height)*(1-grip)).addScaledVector(up.clone().applyQuaternion(pose),-belly*scale);
  const inv=enemy.group.quaternion.clone().invert(),rot=inv.clone().multiply(pose),ratio=scale/enemy.scale;
  local.position.multiplyScalar(ratio).applyQuaternion(rot).add(offsetWorld.applyQuaternion(inv).divideScalar(enemy.scale));
  local.quaternion.premultiply(rot);local.scale.multiplyScalar(ratio);
}
