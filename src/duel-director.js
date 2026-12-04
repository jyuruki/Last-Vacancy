import * as THREE from 'three';
import { DUELISTS, DUEL_ATTACKS, duelZones, activeFootprint, insideFootprint, paintDuel } from './boss-duels.js';

const up=new THREE.Vector3(0,1,0);
const progress=(n,min,max)=>THREE.MathUtils.clamp((n-min)/(max-min),0,1);
function floorPoint(world,position){
  const p=position.clone(),floor=world.groundY?.(p.x,p.z,p.y);
  if(Number.isFinite(floor))p.y=floor;
  return p;
}
function startCast(d,e,player){
  const from=floorPoint(d.world,e.position),to=floorPoint(d.world,player.position);
  const forward=to.clone().sub(from).setY(0);
  if(forward.lengthSq()<.0001)forward.set(Math.sin(e.group.rotation.y),0,Math.cos(e.group.rotation.y));
  forward.normalize();
  const kind=e.species+8*(e.castCount++%2),marks=[];
  if(kind===1&&to.distanceTo(from)>8.2)to.copy(from).addScaledVector(forward,8.2);
  if(kind===4)marks.push(to.clone());
  if(kind===6){
    const side=new THREE.Vector3(-forward.z,0,forward.x);
    for(const distance of [2.75,-2.75,1.5,-1.5]){
      const seat=floorPoint(d.world,to.clone().addScaledVector(side,distance).addScaledVector(forward,.62));
      if(d._valid(seat,e.radius)&&d._lineClear(seat,player.position)&&d._lineClear(e.position,seat)){marks.push(seat);break;}
    }
  }
  const marker=new THREE.Group();d.scene.add(marker);
  const a={kind,phase:'windup',started:d.time,from,to,forward,marks,marker,fierce:e.health<=e.maxHealth*.5,previous:0,hits:new Set(),lastHit:-10,pressure:0};
  if(kind===5||kind===7){
    const room=d.world.roomAt?.(from),max=kind===5?4.4:2.7;
    const clearance=d.world.raycastDistance?.(from.clone().addScaledVector(up,.05),up,8)??8;
    a.height=Math.max(0,Math.min(max,clearance-e.scale*(e.hitFit?.crown||1.55)));
    if(kind===5&&e.practice&&room){
      const walls=[new THREE.Vector3(-room.w/2+.95,from.y,from.z),new THREE.Vector3(room.w/2-.95,from.y,from.z),
        new THREE.Vector3(from.x,from.y,-room.d/2+.95),new THREE.Vector3(from.x,from.y,room.d/2-.95)];
      a.perch=walls.sort((x,y)=>x.distanceToSquared(from)-y.distanceToSquared(from))[0];
    }
  }
  e.bossAction=a;e.attackAge=-1;e.group.rotation.y=Math.atan2(forward.x,forward.z);
  const name=DUELISTS[e.species-1][kind<=8?1:2];
  d.callbacks.onEvent({type:'boss-warning',text:e.name.toUpperCase()+' · '+name.toUpperCase(),enemy:e,position:to.clone()});
  return a;
}
function moveCaster(d,e,a,t,dt,player){
  if(a.kind===1){
    const ease=x=>1-(1-progress(x,1.25,1.95))**1.55;
    const step=a.from.distanceTo(a.to)*(ease(t)-ease(a.previous));
    if(step)d._move(e,a.forward.x*step,a.forward.z*step,dt);
  }
  if(a.kind===4){while(a.marks.length<3&&t>=.6*a.marks.length)a.marks.push(floorPoint(d.world,player.position));}
  if(a.kind===6&&a.previous<1.45&&t>=1.45&&a.marks.length)e.position.copy(a.marks[0]);
  if(a.kind===5||a.kind===7){
    const p=a.from.clone();
    if(a.kind===5){
      const perch=a.perch||a.from,high=perch.clone().addScaledVector(up,a.height),above=a.to.clone().addScaledVector(up,a.height);
      if(t<.7)p.lerp(perch,progress(t,0,.7));
      else if(t<1.9)p.copy(perch).lerp(high,progress(t,.7,1.9));
      else if(t<3.6)p.copy(high).lerp(above,progress(t,1.9,3.6));
      else p.copy(above).lerp(a.to,progress(t,3.6,4.1));
    }else{
      const u=progress(t,.8,2.05);p.lerp(a.to,u).addScaledVector(up,4*u*(1-u)*a.height);
    }
    if(d._valid(p,e.radius)&&d._lineClear(e.position,p,.05))e.position.copy(p);
  }
}
export function tickDuel(d,e,dt,player){
  let a=e.bossAction;
  if(!a){
    if(d.time<e.nextBossAction||e.attackAge>=0||e.position.distanceTo(player.position)>7.7||!d._lineClear(e.position,player.position,.15))return false;
    a=startCast(d,e,player);
  }
  const move=DUEL_ATTACKS[a.kind],time=Math.min(move.windup+move.release,d.time-a.started);
  moveCaster(d,e,a,time,dt,player);
  const zones=duelZones(a,time);paintDuel(a.marker,zones,time,a.fierce);
  if(time>=move.windup){
    a.phase='active';
    // Swept checks keep fast train fronts, rotating arms and jumpable rings consistent across frame rates.
    const start=Math.max(a.previous,move.windup),steps=Math.max(1,Math.ceil((time-start)*75));
    for(let i=0;i<=steps;i++){
      const t=start+(time-start)*i/steps;
      if(t-a.lastHit<.46)continue;
      const sample=i===steps?zones:duelZones(a,t);
      for(let j=0;j<sample.length;j++){
        const z=sample[j];
        if(t<z.start||t>z.end||a.hits.has(j)||!insideFootprint(activeFootprint(z,t),player.position)||!d._lineClear(e.position,player.position))continue;
        a.hits.add(j);a.lastHit=t;
        if(z.slow)player.slowUntil=Math.max(player.slowUntil||0,d.time+1.85);
        if(z.pull){
          const v=e.position.clone().sub(player.position).setY(0),distance=v.length();
          player.velocity?.copy(v.normalize().multiplyScalar(Math.min(12.6,distance*2.6)));
          player.vertical=1.85;player.grounded=false;
        }
        if(z.power)d.callbacks.onPlayerHit(move.damage*z.power,{type:e.name,enemy:e,position:e.position.clone()});
        break;
      }
    }
  }
  a.previous=time;
  if(time>=move.windup+move.release)d._finishBoss(e);
  return true;
}
