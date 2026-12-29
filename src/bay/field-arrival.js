import {findTransitLanding} from '../transit.js';
import {dist,range,offset,bearing,wrap} from './math.js';
import {v3} from './kit.js';

const eye=p=>v3(p.x,p.y+1.12,p.z);
const person=(a,b)=>Math.abs(a.y-b.y)<1.71&&dist(a,b)<.84;

// The rider's reported position can be above a ravine, inside the shaft or
// tucked behind a mirror. Wait at the far end on solid ground. A mirror may
// refuse its landing, in which case the rider will return to the origin.
export function meetingPoint(travel,ally){
  const entry=travel.rides?.get(ally.id);
  if(!entry)return ally.transit?.riding?null:ally.position;
  const {ticket,ride}=entry;
  if(ticket.kind==='zipline')return ride.route.at(-1);
  if(ticket.kind==='lift')return travel.lift.target(ticket,ally);
  if(ticket.kind==='mirror'){
    return findTransitLanding(travel.n,ride.destination,ally)||v3(...ticket.at);
  }
  return null;
}
function walkable(w,a,q){
  const steps=Math.max(1,Math.ceil(dist(q,a)/.182));
  let y=a.y;
  for(let i=1;i<=steps;i++){
    const t=i/steps,x=a.x+(q.x-a.x)*t,z=a.z+(q.z-a.z)*t;
    const floor=w.ground(x,z,y);
    if(!Number.isFinite(floor)||Math.abs(floor-y)>.43)return false;
    if(!w.safe({x,y:floor,z}))return false;
    y=floor;
  }
  return Math.abs(y-q.y)<.16;
}
function safety(point,threats,pools,warning){
  let clearance=5.4,risk=0;
  for(const e of threats){
    const r=range(point,e.position)-(e.type==='boss'?.94:0);
    clearance=Math.min(clearance,r);
  }
  if(clearance<1.38)risk+=28+(1.38-clearance)*3;
  if(warning&&Math.abs(point.y-warning.y)<1.87&&dist(warning,point)<2.5)risk+=12;
  for(const f of pools){
    if(Math.abs(f.position.y-point.y)>1.32)continue;
    const gap=dist(point,f.position)-f.radius;
    if(gap<.44)risk+=24-gap*2;
    else if(gap<1.25)risk+=1.25-gap;
  }
  return {risk,clearance};
}
function face(w,p,anchor,ally){
  // Follow the crew's gaze if there is room. When it would face a blank
  // wall, turn towards the teammate instead.
  const yaw=-ally.yaw;
  if(!ally.transit?.riding&&Number.isFinite(yaw)&&w.sight(eye(p),eye(offset(p,yaw,0,1.65)))>=.97)return wrap(yaw);
  return bearing(p,anchor);
}
export function meetCrew(run,allies,id){
  const {w,director:d,site:{travel}}=run;
  const threats=d.alive.filter(e=>!(e.convertedUntil>run.time));
  const pools=d.fields.filter(f=>f.kind!=='discharge'&&f.kind!=='cryo');
  const warning=d.spawnWarning?.position;
  const rail=[],targets=[];
  for(const ally of allies){
    if(ally.coach||ally.metro?.rider){rail.push(ally);continue;}
    const at=meetingPoint(travel,ally);
    if(!at)continue;
    const y=w.ground(at.x,at.z,at.y);
    if(!Number.isFinite(y)||Math.abs(y-at.y)>1.62)continue;
    targets.push({ally,p:v3(at.x,y,at.z)});
  }
  let best=null;
  const queue=[];
  const consider=(a,q,price)=>{
    const {risk,clearance}=safety(q,threats,pools,warning);
    const score=clearance-risk-price;
    if(best&&score<=best.score)return;
    queue.push({point:q,a,score,risk});
  };
  // A clear eye ray alone permits arrivals across a low railing or a
  // gap. Only trace a ground path for the best spots on each ring.
  const resolve=()=>{
    queue.sort((a,b)=>b.score-a.score);
    for(const option of queue){
      const {a,point:q}=option;
      if(best&&option.score<=best.score)break;
      if(w.sight(eye(a.p),eye(q))<.99||!walkable(w,a.p,q))continue;
      best=option;break;
    }
    queue.length=0;
  };
  for(const [r,count,cost] of [[1.36,12,0],[2.31,12,.38],[.92,8,.48],[3.48,16,1.16]]){
    if(best&&best.risk===0&&(best.score>=5.4-cost||r===.92&&best.score>=2.48))break;
    for(const a of targets)for(let j=0;j<count;j++){
      if(best&&best.score>=5.4-cost)break;
      const angle=(j+count/4)*Math.PI*2/count;
      const q=offset(a.p,angle,0,r);
      q.y=w.ground(q.x,q.z,q.y);
      if(!Number.isFinite(q.y)||Math.abs(q.y-a.p.y)>1.24)continue;
      if(allies.some(o=>person(q,o.position))||targets.some(o=>person(q,o.p)))continue;
      const forward=a.ally.forward;
      const crossing=forward&&(q.x-a.p.x)*forward.x+(q.z-a.p.z)*forward.z>r*.78;
      consider(a,q,cost+(crossing?.72:0));
      if(queue.at(-1)?.score>=5.4-cost)resolve();
    }
    resolve();
  }
  if(!best||best.risk>0)for(const ally of rail){
    const aboard=travel.rail?.arrive(ally,id);
    if(aboard)return aboard;
  }
  // Narrow landings can leave less than one body width beside the crew.
  // Co-location for the first step is safer than an isolated map spawn.
  if(!best||best.risk>0){
    for(const a of targets)consider(a,a.p,2.22);
    resolve();
  }
  if(!best)return run.world.spawn.clone();
  const {point,a}=best;
  const yaw=point===a.p?wrap(-a.ally.yaw||0):face(w,point,a.p,a.ally);
  return {...point,yaw};
}
