import {dist,offset} from './math.js';
import {checkpoint} from './bell-routes.js';
import {insideAttack} from './bell-foes.js';

// Check the full walk from a companion. A clear head-height ray alone
// would allow a spawn over a railing, through an open slit or off the stair.
function floorAt(w,start,candidate){
  const ground=w.ground(candidate.x,candidate.z,start.y);
  if(!Number.isFinite(ground)||Math.abs(ground-start.y)>.443)return;
  candidate.y=ground;
  if(!w.safe(candidate,.337,1.827))return;
  if(dist(candidate,start)>.001){
    for(const h of [.483,1.487]){
      if(w.sight({...start,y:start.y+h},{...candidate,y:ground+h},.221)<.999)return;
    }
    const step={x:start.x,y:start.y,z:start.z};
    w.move(step,candidate.x-start.x,candidate.z-start.z);
    if(dist(step,candidate)>.081||Math.abs(step.y-ground)>.082)return;
  }
  return candidate;
}
function exposed(p,zone){
  if(!zone)return false;
  for(const e of zone.foes.values()){
    if(e.hp<=0||e.dormant||Math.abs(e.y-p.y)>2.14)continue;
    if(dist(e,p)<e.r+.931||e.attack&&insideAttack(e.attack,p,.433))return true;
  }
  return zone.hazards.some(a=>a.life>0&&Math.abs(a.y-p.y)<1.92&&dist(a,p)<a.r+.49);
}

export function findLanding(w,r,party,occupied=[],zone=null){
  const busy=[...party,...occupied];
  const nearby=party.filter(p=>!p.away&&!p.down&&!zone?.heroes.get(p.id)?.down);
  const home=checkpoint(r);
  const open=p=>!busy.some(q=>Math.abs(p.y-q.y)<1.9&&dist(q,p)<.823)&&!exposed(p,zone);
  for(const start of [...nearby,home]){
    const atHome=start===home;
    if(atHome){
      const p=floorAt(w,home,{...home});
      if(p&&open(p))return p;
    }
    const yaw=start.yaw||0;
    for(const reach of [.976,1.638,2.368]){
      for(const k of [3,-3,5,-5,7,-7,1,-1,4,-4,8,0]){
        const foot=offset(start,yaw+k*Math.PI/8,0,reach);
        const target=floorAt(w,start,foot);
        if(target&&open(target))return {...target,yaw,pitch:-.096};
      }
    }
  }
  return null;
}
