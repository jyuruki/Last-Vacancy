import {RAIL,along,across,carAt,carCenter,consistHalf,doorDistance,gangwayCenter,sampleTrain} from '../metro-rail.js';
import {clamp,range} from './math.js';

export function coachPoint(t,p,base=t.pose){
  const u=along(t.line,p)-along(t.line,base),v=across(t.line,p)-across(t.line,base);
  return {u,v,h:p.y-base.y};
}
export function worldPoint(t,s,out={},base=t.pose){
  const ns=t.line.axis==='z';
  out.x=base.x+(ns?-s.v:s.u);out.z=base.z+(ns?s.u:s.v);
  out.y=base.y+s.h;return out;
}
const pack=s=>[s.train.id,s.at,s.u,s.v,s.h];
const separation=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
function onBoard(s){
  if(s.h<-.07||s.h>1.16||Math.abs(s.u)>consistHalf-.23||Math.abs(s.v)>RAIL.halfWidth+.001)return false;
  const span=Math.abs(s.u-carCenter(carAt(s.u)));
  if(span>=RAIL.carHalf-.32)return Math.abs(s.v)<=RAIL.gangwayHalf-.21;
  if(doorDistance(s.u)>RAIL.doorHalf+.35)return Math.abs(s.v)<.82;
  return true;
}
function platformSide(p,s){
  return p.docked&&p.open>.05&&s.v*p.face>0&&doorDistance(s.u)<Math.max(.23,1.16*p.open)+.295;
}
function opensFor(t,s,clock){
  const way=Math.round(s.u/RAIL.pitch+(RAIL.cars-2)/2);
  if(way>=0&&way<t.holds.length&&Math.abs(s.u-gangwayCenter(way))<3.67)
    t.holds[way]=Math.max(t.holds[way],clock+1.14);
}

// Players send steps in the car's coordinate system. The service clock, bridge
// height and crossover track always come from the host's own timetable.
// Smooth remote footsteps in this same frame so the train can't outrun a rig.
export class CrewRail{
  constructor(run){
    this.run=run;this.service=run.local.metro;
    this.trains=new Map(this.service.trains.map(t=>[t.id,t]));
    this.riders=new Map();this.fixes=new Map();
  }
  local(){
    const svc=this.service,p=this.run.local.position;
    const t=svc.attached||svc.near.find(t=>t.pose.docked&&t.pose.open>.03&&onBoard(coachPoint(t,p)));
    if(!t)return;
    const v=coachPoint(t,p);
    if(onBoard(v))return {train:t,at:svc.clock,...v};
  }
  intent(){
    const s=this.local();
    if(s)return {rail:pack(s)};
  }
  unpack(data){
    if(!Array.isArray(data)||data.length!==5)return;
    const [id,at,u,v,h]=data,train=this.trains.get(id);
    if(train&&[at,u,v,h].every(Number.isFinite)&&onBoard({u,v,h}))return {train,at,u,v,h};
  }
  track(id,s){
    const before=this.riders.get(id);
    s.eye=before?.train===s.train?before.eye:{u:s.u,v:s.v,h:s.h};
    s.shown=worldPoint(s.train,s.eye,before?.shown);
    this.riders.set(id,s);opensFor(s.train,s,this.service.clock);
    const m=this.run.members.get(id);if(m)m.coach=s.train.id;
  }
  board(actor,next,s){
    const prior=this.riders.get(actor.id),t=s.train;
    if(Math.abs(this.service.clock-s.at)>2.65)return false;
    const then=sampleTrain(t.line,t.ordinal,s.at);
    if(range(next,worldPoint(t,s,{},then))>.12)return false;
    if(!prior){
      const from=coachPoint(t,actor,then);
      if(!platformSide(then,s)||from.v*then.face<1.11||Math.abs(from.h)>1.14||separation(s,from)>2.31)return false;
      s.allow=1.39;
    }else{
      if(prior.train!==t||prior.at-s.at>.32)return false;
      // Consume a bounded reserve for jitter. Repeated packets with a frozen
      // clock cannot be used to walk the full length of the train.
      const dt=clamp(s.at-prior.at,0,1.61);
      s.allow=Math.min(1.62,prior.allow+dt*15.15-separation(s,prior));
      if(s.allow<-.001)return false;
      if(Math.abs(s.v)>1.24&&!platformSide(then,s))return false;
    }
    this.track(actor.id,s);worldPoint(t,s,next);return true;
  }
  alight(id,next,prior){
    const t=prior.train;
    // Check both the sent and received phases so a player reaching the
    // closing door just before a packet delay still steps onto the platform.
    for(const at of [prior.at,this.service.clock]){
      const pose=sampleTrain(t.line,t.ordinal,at);
      const to=coachPoint(t,next,pose);
      if(!platformSide(pose,prior)||to.v*pose.face<RAIL.halfWidth-.035||Math.abs(to.h)>1.18||separation(prior,to)>2.53)continue;
      this.leave(id);return true;
    }
    return false;
  }
  anchor(actor,next,input){
    const id=actor.id,prior=this.riders.get(id),raw=input?.rail;
    if(raw===undefined&&!prior)return false;
    const s=this.unpack(raw);
    if(s&&this.board(actor,next,s))return true;
    if(prior&&!s&&this.alight(id,next,prior))return true;
    // Ignore an unverified jump into another carriage. Correct relative to
    // the current train, including while a late join is loading its first pose.
    const at=this.service.clock;
    if(prior)worldPoint(prior.train,prior,next);
    else Object.assign(next,{x:actor.x,y:actor.y,z:actor.z});
    next.vx=next.vz=next.walk=0;
    if(at>=(this.fixes.get(id)??-1)){
      this.fixes.set(id,at+.21);
      this.run.signal({kind:'arrive',p:{x:next.x,y:next.y,z:next.z,rail:prior&&pack({...prior,at})}},id);
    }
    return true;
  }
  step(dt){
    for(const [id,s] of this.riders){
      const t=s.train;
      opensFor(t,s,this.service.clock);
      const actor=this.run.g.net.actors.get(id);
      if(actor)worldPoint(t,s,actor);
      const f=1-Math.exp(-dt*22);
      for(const key of ['u','v','h'])s.eye[key]+=(s[key]-s.eye[key])*f;
      worldPoint(t,s.eye,s.shown);
    }
  }
  position(id){return this.riders.get(id)?.shown;}
  snapshot(){
    const all=[],l=this.local();
    if(l)all.push([this.run.myId,pack(l)]);
    for(const [id,s] of this.riders)all.push([id,pack(s)]);
    return all;
  }
  read(frame){
    const here=new Set();
    for(const [id,raw] of frame||[]){
      if(id===this.run.myId)continue;
      const s=this.unpack(raw);if(!s)continue;
      here.add(id);this.track(id,s);
    }
    for(const id of this.riders.keys())if(!here.has(id))this.leave(id);
  }
  // Join beside a friend in their carriage, never on a rail in the tunnel.
  arrive(ally,id){
    const aboard=ally.id===this.run.myId?this.local():this.riders.get(ally.id);
    if(!aboard)return;
    const train=aboard.train,c=carCenter(carAt(aboard.u)),at=this.service.clock;
    const present=[...this.riders.values(),this.local()].filter(s=>s?.train===train);
    let best=-1,spot;
    for(const off of [-1.45,1.45,0,-3.51,3.51]){
      const s={train,at,u:c+off,v:0,h:0,allow:1.45};
      const distance=Math.min(...present.map(a=>separation(a,s)),2.33);
      const score=distance-.09*Math.abs(s.u-aboard.u);
      if(score>best){best=score;spot=s;}
    }
    this.track(id,spot);
    return {...worldPoint(train,spot),rail:pack(spot)};
  }
  relocate(pos){
    const s=this.unpack(pos.rail),svc=this.service;
    svc.attached=null;svc.rider=null;
    if(!s)return pos;
    if(Math.abs(s.at-svc.clock)>.26){
      this.run.local.time=this.run.time=s.at;
      svc.update(s.at);
    }
    svc.attached=s.train;svc.rider=s.train.id;
    return worldPoint(s.train,s);
  }
  leave(id){
    this.riders.delete(id);this.fixes.delete(id);
    const m=this.run.members.get(id);if(m)m.coach=null;
  }
  dispose(){for(const id of this.riders.keys())this.leave(id);this.fixes.clear();}
}
