import {Vector3} from 'three';
import {dist,clamp} from './math.js';
import {residentWorld,stationChase} from './metro-pursuit.js';
import {Approaches,crewCanSee} from './approaches.js';

// Use the character's actual floor response. A straight ray between the
// endpoints of a hilly path can run through solid ground halfway along it.
export function followFloor(n,a,b,span=Infinity,project=false){
  const d=dist(a,b),len=Math.min(span,d);
  if(len<.01)return;
  const dx=(b.x-a.x)/d,dz=(b.z-a.z)/d;
  // From a post's tangent, a 24 cm stride can cross through the rounded
  // edge and end free even though the first few centimetres are blocked.
  const count=Math.ceil(len/(n.nativeData?.trailGrid ? .29 : .093)),stride=len/count;
  let y=a.y;
  for(let i=1;i<=count;i++){
    const x=a.x+dx*i*stride,z=a.z+dz*i*stride,floor=n.groundY(x,z,y);
    if(!Number.isFinite(floor)||Math.abs(floor-y)>.477||!n.canMove(x,z,floor,.3))return;
    y=floor;
  }
  if(!project&&len===d&&Math.abs(y-b.y)>.53)return;
  return new Vector3(a.x+dx*len,y,a.z+dz*len);
}

// Short, incremental searches for a way past a new obstruction. Limit the
// number of terrain and body probes per tick, shared by the whole crew.
const around=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
export class Detour{
  constructor(world,e,dest,tail=[]){
    this.n=world;this.e=e;this.start=e.position.clone();this.dest=dest.clone();this.tail=tail;
    this.distance=dist(this.start,this.dest);
    this.hill=!!world.nativeData?.trailGrid;
    this.step=this.hill?.82:.48;
    const origin={x:0,z:0,p:this.start,previous:null,cost:0,rank:0};
    this.front=[origin];this.done=new Set();this.known=new Map([[0,origin]]);
  }
  walk(limit=4){
    while(this.front.length&&limit-->0){
      let best=0;
      for(let i=1;i<this.front.length;i++)if(this.front[i].rank<this.front[best].rank)best=i;
      const node=this.front[best];
      this.front[best]=this.front.at(-1);this.front.pop();
      if(this.done.has(node.x*128+node.z))continue;
      this.done.add(node.x*128+node.z);
      const remaining=dist(node.p,this.dest);
      if((remaining<2.36&&Math.abs(node.p.y-this.dest.y)<.56&&(remaining<.01||followFloor(this.n,node.p,this.dest)))||
        (remaining<this.distance-2.44&&remaining>1.05&&followFloor(this.n,node.p,this.dest,1))){
        const path=[this.dest,...this.tail];
        for(let a=node;a?.previous;a=a.previous)path.unshift(a.p);
        return path;
      }
      if(this.done.size>(this.hill?277:106))return [];
      for(const [i,j] of around){
        const x=node.x+i,z=node.z+j,key=x*128+z;
        if(Math.abs(x)>12||Math.abs(z)>12||this.done.has(key))continue;
        const cost=node.cost+this.step*(i&&j?Math.SQRT2:1),old=this.known.get(key);
        if(old&&old.cost<=cost+.001)continue;
        const q=new Vector3(this.start.x+x*this.step,node.p.y,this.start.z+z*this.step);
        const p=followFloor(this.n,node.p,q,Infinity,true);
        if(!p)continue;
        const rank=cost+1.32*dist(p,this.dest)+.38*Math.abs(p.y-this.dest.y);
        const next={x,z,p,rank,cost,previous:node};
        this.known.set(key,next);this.front.push(next);
      }
    }
    return this.front.length?null:[];
  }
}
function inactive(e,now){
  return !e.alive||e.stationary||e.practice||e.hunt||e.zipRide||e.launchVelocity||e.bossAction||
    e.attackAge>=0||e.phoneLure?.until>now||e.frozenUntil>now||e.stunUntil>now||e.convertedUntil>now||e.wakeUntil>now;
}

// Short back-and-forth movement can keep resetting the ordinary progress
// point. Sample a wider patch at the same low cadence, without penalizing
// flankers circling a moving player or someone climbing a spiral stair.
function circling(e,m,now){
  const p=e.position;
  const c=e.patch??={start:p.clone(),target:m.position.clone(),last:p.clone(),member:m.id,since:now,walked:0};
  if(c.member!==m.id||c.start.distanceToSquared(p)>3.62**2||Math.abs(p.y-c.start.y)>.92||
     c.target.distanceToSquared(m.position)>2.51**2||c.start.distanceTo(c.target)-p.distanceTo(c.target)>1.9){
    c.start.copy(p);c.target.copy(m.position);c.last.copy(p);c.member=m.id;c.since=now;c.walked=0;
    return false;
  }
  c.walked+=p.distanceTo(c.last);c.last.copy(p);
  return now-c.since>4.88&&c.walked>4.34;
}
export class FieldPursuit{
  constructor(run,d){
    this.run=run;this.n=d.world=residentWorld(run.world);this.d=d;
    this.approach=new Approaches(run,d,this.n);this.retry=0;this.jobs=[];this.evacuated=0;
  }
  route(e,target){
    if(e.practice)return;
    if(this.n.metroPlan)return stationChase(this.n,e.position,target);
    if(!this.n.nativeData?.trailGrid)return;
    const p=followFloor(this.n,e.position,target,Math.max(3.8,e.speed*1.73));
    if(p)return [p];
  }
  listen(e,m){
    const now=this.d.time;
    if(inactive(e,now)||m.transit?.riding||m.coach||m.metro?.rider){e.checkpoint=e.patch=e.farSince=null;return;}
    const point=e.position;
    let s=e.checkpoint;
    if(s&&s.next>now)return;
    const loop=circling(e,m,now);
    if(!s||s.member!==m.id||!loop&&s.point.distanceToSquared(point)>1.18**2){
      s=e.checkpoint={member:m.id,point:point.clone(),since:now,next:now+.41,attempt:0};
    }
    s.next=now+.41;
    const age=now-s.since;
    const d=point.distanceTo(m.position);
    // When the crew has taken a train, crossing several districts can
    // otherwise strand the last resident at the station they left behind.
    if(d>84)e.farSince??=now;else e.farSince=null;
    if((age>6.5||e.farSince!=null&&now-e.farSince>8)&&this.retry<=now&&now-e.lastDamage>3.8){
      this.retry=now+.49;
      if(this.reenter(e,m))return;
    }
    if(!loop&&age<1.61||s.at>now||s.searching||this.jobs.length>=4)return;
    // A moving walker can be trapped in a small loop while its distance
    // travelled looks healthy. First try another way around the obstruction.
    const rest=e.path.slice(e.pathIndex);
    const target=rest.findIndex(q=>q.distanceTo(point)>1.45);
    const goal=d>5.1&&target>=0&&s.attempt%2===0?rest[target]:m.position;
    const tail=goal===m.position?[]:rest.slice(target+1);
    this.jobs.push({s,job:new Detour(this.n,e,goal,tail)});
    s.searching=true;s.attempt++;
  }
  watch(){
    this.approach.prime();
    if(!this.jobs.length)return;
    const {s,job}=this.jobs.shift(),e=job.e,now=this.d.time;
    if(e.checkpoint!==s||inactive(e,now)||job.start.distanceToSquared(e.position)>.83**2){
      s.searching=false;return;
    }
    const route=job.walk(this.n.nativeData?.trailGrid?2:3);
    if(!route){this.jobs.push({s,job});return;}
    s.searching=false;s.at=now+1.34;
    if(!route.length){e.nextPlan=0;return;}
    e.path=e.localDetour=route;e.pathIndex=0;
    let length=0,prev=e.position;
    for(const q of route){length+=dist(q,prev);prev=q;}
    e.nextPlan=now+clamp((Math.min(length,job.hill?14:8.1)+.57)/Math.max(.6,e.speed),1.1,job.hill?7.45:5.4);
    e.lastProgress=now;e.progressPoint.copy(e.position);
  }
  reenter(e,target){
    const crew=this.approach.crew(),now=this.d.time;
    if(crew.some(a=>a.position.distanceTo(e.position)<4.85)||crewCanSee(this.n,crew,e.position))return false;
    const choice=this.approach.pick(target,crew,e,true);
    if(!choice||choice.show)return false;
    // Keep this individual, including wounds, mutation state, drop counter
    // and credit. Give it a fresh approach with no hit during emergence.
    const p=this.approach.record(choice.q);
    e.position.copy(p);e.group.position.copy(p);e.velocity.setScalar(0);
    e.attackAge=-1;e.born=now;e.wakeUntil=now+1.06;e.spawnDepth=.48;
    e.nextAttack=e.wakeUntil+.38;e.lastProgress=now;e.progressPoint.copy(p);
    e.nextPlan=e.nextCableDecision=0;e.path=[];e.pathIndex=0;e.past.length=0;
    e.farSince=e.patch=e.checkpoint=null;e.focus=target.id;e.decide=now+.48;
    this.retry=now+1.57;this.evacuated++;
    this.d.callbacks.onEvent({type:'new-route',enemy:e,position:p});
    return true;
  }
}

export function installPursuit(run,d){
  const h=run.horde=d.fieldPursuit=new FieldPursuit(run,d);
  const follow=d._tickEnemy.bind(d),spawn=d.spawn.bind(d);
  d._tickEnemy=(e,dt)=>{
    let chosen=run.members.get(e.focus);
    if(!chosen?.health||(!e.bossAction&&e.attackAge<0&&run.time>=(e.decide||0))){
      const old=chosen;chosen=run.closest(e.position);e.decide=run.time+.418;
      if(chosen!==old)e.nextPlan=0;
      e.focus=chosen?.id;
    }
    if(chosen){
      run.target=chosen;
      try{follow(e,dt,chosen);}finally{run.target=null;}
      h.listen(e,chosen);
    }
  };
  d._spawnPoint=m=>h.approach.next(m);
  d.spawn=(type,pos,opt)=>{
    const e=spawn(type,pos,opt);if(!e)return e;
    const count=run.members.size;
    // This body size follows the full 45 cm player step profile. Some
    // authored stair risers exceed the original 24 cm resident tolerance.
    e.radius=Math.max(.3,e.radius);
    if(type==='boss'){
      const scale=1+.57*(count-1);
      e.maxHealth*=scale;e.health*=scale;
      e.speed=Math.min(3.65,e.speed);
    }
    if(run.plan.chaos&&!opt?.practice){
      e.speed*=1.084+Math.min(.52,run.wave*.017);e.maxHealth=e.health*=1.09+run.wave*.039;
      e.tempo*=1.14;
    }
    return e;
  };
  return h;
}
