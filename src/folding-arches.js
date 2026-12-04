import * as THREE from 'three';

const up = new THREE.Vector3(0, 1, 0);
const directionAngle = v => Math.atan2(v.x, v.z);
const planarDistance = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);

// MotelInbetween::FoldPair. The older browser room footprints can already
// contain furniture at a source position; search the same room for a clear walk.
function placePlane(world, room, target, normal, right) {
  const candidates=[];
  for(const back of [0,-1.1,1.1,-2.4,2.4,-4,4])
    for(const side of [0,1.3,-1.3,2.65,-2.65,4,-4])
      candidates.push(target.clone().addScaledVector(normal,back).addScaledVector(right,side));
  candidates.sort((a,b)=>a.distanceToSquared(target)-b.distanceToSquared(target));
  for(const center of candidates){
    center.y=world.groundY(center.x,center.z,room.center.y);
    if(!Number.isFinite(center.y)||Math.abs(center.y-room.center.y)>.32)continue;
    const clear=[-1,0,1].every(step=>[-.52,0,.52].every(across=>{
      const at=center.clone().addScaledVector(normal,step).addScaledVector(right,across);
      return world.roomAt(at)?.id===room.id&&world.canMove(at.x,at.z,at.y,.31,1.76);
    }));
    if(clear)return {center,normal,right};
  }
  return null;
}

export function foldPair(world,room) {
  const seed=room.districtSeed>>>0;
  if(room.id!==world.startingRoom&&(seed%5!==0||[7,13].includes(room.district)))return null;
  const along=room.w>=room.d?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1);
  if(seed&1)along.negate();
  const across=new THREE.Vector3(-along.z,0,along.x), hand=seed&2?1:-1;
  const length=Math.max(room.w,room.d)*.5, width=Math.min(room.w,room.d)*.5;
  const at=(x,z)=>room.center.clone().addScaledVector(along,x*length).addScaledVector(across,z*width);
  const a=placePlane(world,room,at(-.20,.69*hand),along,across);
  const b=placePlane(world,room,at(.64,-.23*hand),across.clone().multiplyScalar(hand),along.clone().multiplyScalar(-hand));
  return a&&b&&planarDistance(a.center,b.center)>3?[a,b]:null;
}

export class FoldingArches {
  constructor(world){
    this.world=world;this.pairs=new Map();this.previous=new WeakMap();this.lastUse=new WeakMap();
    this.groups=[];this.geometry=new THREE.BoxGeometry();
    this.material=new THREE.MeshStandardMaterial({roughness:.57,metalness:.26});
    for(const room of world.rooms){
      const pair=foldPair(world,room);
      if(!pair)continue;
      this.pairs.set(room.id,pair);
      const parts=[];
      for(const {center,normal,right} of pair){
        const point=(side,depth,height)=>center.clone().sub(room.center).addScaledVector(right,side).addScaledVector(normal,depth).addScaledVector(up,height);
        const beam=(a,b,width,color)=>{
          const delta=b.clone().sub(a),rotation=new THREE.Quaternion().setFromUnitVectors(up,delta.clone().normalize());
          parts.push({matrix:new THREE.Matrix4().compose(a.clone().lerp(b,.5),rotation,new THREE.Vector3(width,delta.length(),width)),color});
        };
        for(let band=0;band<3;band++){
          const depth=(band-1)*.10,w=1.14+band*.07,top=2.75+band*.04,color=band===1?0xceaa60:0x775544;
          for(const side of [-1,1]){
            const joint=point(side*w,depth,2.44),cap=point(side*(w-.28),depth,top);
            beam(point(side*w,depth,0),joint,.09,color);beam(joint,cap,.09,color);
          }
          beam(point(-w+.28,depth,top),point(w-.28,depth,top),.09,band===1?0xcbdbc6:color);
        }
        for(let i=-2;i<=2;i++)beam(point(-.97,i*.12,.018),point(.97,i*.12,.018),.018,0xc19b56);
      }
      const mesh=new THREE.InstancedMesh(this.geometry,this.material,parts.length);
      mesh.name='Folding arches';parts.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new THREE.Color(color));});
      room.group.add(mesh);this.groups.push(mesh);
    }
  }
  move(actor,player,enemies,time){
    const here=actor.position,stored=this.previous.get(actor);
    if(!stored){this.previous.set(actor,here.clone());return false;}
    const last=stored.clone();stored.copy(here);
    const distance=planarDistance(last,here);
    if(distance<.00032||distance>2.45||time-(this.lastUse.get(actor)??-Infinity)<1)return false;
    const room=this.world.roomAt(here),pair=this.pairs.get(room?.id);
    if(!pair)return false;
    for(let i=0;i<2;i++){
      const source=pair[i],dest=pair[1-i],feet=here.y-source.center.y;
      if(feet<-.32||feet>.68)continue;
      const before=last.clone().sub(source.center).dot(source.normal),after=here.clone().sub(source.center).dot(source.normal);
      if((before<0)===(after<0))continue;
      const offset=last.clone().lerp(here,before/(before-after)).sub(source.center).dot(source.right);
      if(Math.abs(offset)>.74)continue;
      for(const depth of [.98,1.43,1.92]){
        const land=dest.center.clone().addScaledVector(dest.right,offset).addScaledVector(dest.normal,(after<0?-1:1)*depth);
        land.y+=Math.max(.03,feet);
        if(this.world.roomAt(land)?.id!==room.id||!this.world.canMove(land.x,land.z,land.y,actor.radius||.32,actor.crawling?.8:1.76))continue;
        const crowded=actor===player?enemies.some(e=>e.alive&&e.position.distanceTo(land)<2.05):player.position.distanceTo(land)<2.45;
        if(crowded)continue;
        const twist=directionAngle(dest.normal)-directionAngle(source.normal);
        here.copy(land);actor.velocity?.applyAxisAngle(up,twist);
        if(actor===player){actor.yaw+=twist;this.recent={room:room.id,source,dest,time};}
        else{actor.group.rotation.y+=twist;actor.path=[];actor.nextPlan=0;actor.attackAge=-1;}
        stored.copy(land);this.lastUse.set(actor,time);return true;
      }
      break;
    }
    return false;
  }
  chase(enemy,goal,time){
    const r=this.recent;
    if(!r||time-r.time>4||enemy.type==='boss'||this.world.roomAt(enemy.position)?.id!==r.room||
        planarDistance(enemy.position,r.source.center)>5.35||planarDistance(goal,r.dest.center)>6.05)return goal;
    const side=enemy.position.clone().sub(r.source.center).dot(r.source.normal);
    return r.source.center.clone().addScaledVector(r.source.normal,side<0?1:-1).setY(enemy.position.y);
  }
  dispose(){for(const mesh of this.groups){mesh.removeFromParent();mesh.dispose();}this.geometry.dispose();this.material.dispose();}
}
