import * as THREE from 'three';
import { paintDuel } from './duel-art.js';
import { fallenDive, widowCenter, widowRoute } from './duel-travel.js';
import { DUELISTS, DUEL_ATTACKS, DUEL_CUES, duelZones, activeFootprint, insideFootprint } from './boss-duels.js';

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
  if(kind===5){
    a.widow=widowRoute(d.world,e,a);
    a.to.copy(a.widow.landing).y-=.88;
  }else if(kind===7) a.height=fallenDive(d.world,e,a);
  e.bossAction=a;e.attackAge=-1;e.group.rotation.y=Math.atan2(forward.x,forward.z);
  const name=DUELISTS[e.species-1][kind<=8?1:2];
  d.callbacks.onEvent({type:'boss-warning',volume:.51,sound:DUEL_CUES[kind].opening,pitch:DUEL_CUES[kind].pitch,text:e.name.toUpperCase()+' · '+name.toUpperCase(),enemy:e,position:to.clone()});
  return a;
}
function moveCaster(d,e,a,t,dt,player){
  if(a.kind===1){
    const ease=x=>1-(1-progress(x,1.25,1.95))**1.55;
    const step=a.from.distanceTo(a.to)*(ease(t)-ease(a.previous));
    const previous=e.position.clone(),steps=Math.max(1,Math.ceil(Math.abs(step)/.12));
    // Sweep the real charge in short straight steps. A blocked nose must not
    // slide outside its warning lane or hit from the planned end of the lane.
    for(let i=0;i<steps&&step;i++){
      const x=e.position.x+a.forward.x*step/steps,z=e.position.z+a.forward.z*step/steps;
      const floor=d.world.groundY?.(x,z,e.position.y)??e.position.y;
      if(!Number.isFinite(floor)||Math.abs(floor-e.position.y)>.6||!d.world.canMove(x,z,floor,e.radius))break;
      e.position.set(x,floor,z);
    }
    e.velocity.copy(e.position).sub(previous).divideScalar(Math.max(dt,.001));
    e.walked+=e.position.distanceTo(previous);
  }
  if(a.kind===4){while(a.marks.length<3&&t>=.6*a.marks.length)a.marks.push(floorPoint(d.world,player.position));}
  if(a.kind===6&&a.previous<1.45&&t>=1.45&&a.marks.length&&d._valid(a.marks[0],e.radius)){
    e.position.copy(a.marks[0]);
    e.group.rotation.y=Math.atan2(a.to.x-e.position.x,a.to.z-e.position.z);
  }
  if(a.kind===5 || a.kind===7 && a.height){
    const end=Math.min(t,a.kind===5?4.1:2.05);
    for(let cursor=a.previous;cursor<end;){
      cursor=Math.min(end,cursor+.035);
      let next;
      if(a.kind===5){next=widowCenter(a.widow,cursor);next.y-=.88;}
      else {
        const u=progress(cursor,.8,2.05);
        next=a.from.clone().lerp(a.to,u).addScaledVector(up,4*u*(1-u)*a.height);
      }
      if(!d.world.canMove(next.x,next.z,next.y,.28,1.745)){
        d._interruptBoss(e); return;
      }
      e.position.copy(next);
    }
  }
}
function touchesZone(d,z,time,player,previous,enemy){
  if(z.charge){
    const nearest=new THREE.Line3(previous,enemy.position).closestPointToPoint(player.position,true,new THREE.Vector3());
    return nearest.distanceToSquared(player.position)<=z.radius*z.radius;
  }
  const foot=player.position.clone();
  // The visible low rings follow nearby stair treads. Measure the jump from
  // that same floor, while keeping a different storey outside the footprint.
  if(z.low&&Math.abs(foot.y-z.a.y)<1.75){
    const floor=d.world.groundY?.(foot.x,foot.z,foot.y);
    if(Number.isFinite(floor)&&Math.abs(floor-z.a.y)<.9)foot.y=z.a.y+foot.y-floor;
  }
  return insideFootprint(activeFootprint(z,time),foot);
}
export function tickDuel(d,e,dt,player){
  let a=e.bossAction;
  if(!a){
    if(d.time<e.nextBossAction||e.attackAge>=0||e.position.distanceTo(player.position)>7.7||!d._lineClear(e.position,player.position,.15))return false;
    a=startCast(d,e,player);
  }
  const move=DUEL_ATTACKS[a.kind],time=Math.min(move.windup+move.release,d.time-a.started);
  const previous=e.position.clone();
  moveCaster(d,e,a,time,dt,player);
  if(!e.bossAction)return true;
  const zones=duelZones(a,time);paintDuel(a,zones,time,d.world,e.position);
  const beat=zones.findIndex(zone=>a.previous<zone.start&&time>=zone.start&&time-zone.start<.23);
  if(beat>=0){
    const cue=DUEL_CUES[a.kind],volume=a.kind===5||a.kind===7?.46:a.kind===16?.42:.68;
    d.callbacks.onEvent({type:'boss-beat',sound:cue.beat,volume,pitch:cue.pitch*(1+.035*(beat%4))});
    if(a.kind===8||a.kind===3||a.kind===11)d.callbacks.onEvent({type:'boss-beat',sound:'ImpactHard',volume:.57,pitch:.72});
  }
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
        if(t<z.start||t>z.end||a.hits.has(j)||!touchesZone(d,z,t,player,previous,e)||!d._lineClear(e.position,player.position))continue;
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
