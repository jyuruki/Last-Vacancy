import {Vector3,Mesh,BufferGeometry,Float32BufferAttribute,MeshBasicMaterial,DoubleSide} from 'three';
import {behindWall} from './field-walls.js';
import {metroFooting,residentWorld,stationEntries} from './metro-pursuit.js';
import {nativeCitySpawnCandidates,waveCap} from '../enemies.js';

const nextTo=(a,b,r)=>a.distanceToSquared(b)<r*r;
const riding=a=>a.transit?.riding||a.coach||a.metro?.rider;
const sortByScore=(a,b)=>a.score-b.score;

export function inArrivalLane(n,p){
  if(!n.spawn)return false;
  const x=p.x-n.spawn.x,z=p.z-n.spawn.z;
  if(x*x+z*z<2.85**2)return true;
  if(Math.abs(n.spawn.y-p.y)>2.25)return false;
  const yaw=n.spawnYaw||0,s=-Math.sin(yaw),c=-Math.cos(yaw);
  const ahead=x*s+z*c;
  return ahead>=0&&ahead<3.9&&Math.abs(z*s-x*c)<1.44;
}

// Ground routing and optical cover are separate questions. A waist-high
// counter can block pursuit without hiding a face. Count both the centre
// and the head when checking all members' views, even the remote views.
export function exposure(n,m,p){
  const q=m.position,dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz);
  const dot=m.forward?(dx*m.forward.x+dz*m.forward.z)/(d||1):1;
  if(dot<.145&&d>1)return 0;
  if(!n.raycastDistance)return 1+dot;
  const eye=q.clone();eye.y+=m.crouching?1.02:1.57;
  const ray=new Vector3();
  for(const h of [1.623,.858]){
    ray.set(dx,p.y+h-eye.y,dz);
    const distance=ray.length();
    if(n.raycastDistance(eye,ray.normalize(),distance)>=distance-.15)return 1+dot;
  }
  return 0;
}
function visible(n,crew,p){
  let hit=0;
  for(const m of crew)hit=Math.max(hit,exposure(n,m,p));
  return hit;
}
export const crewCanSee=(n,crew,p)=>!!visible(n,crew,p);
const closeView=(n,crew,p)=>crew.some(m=>nextTo(m.position,p,8)&&exposure(n,m,p)>=1.7);

// The ankle-height ring alone can be subpixel at the opposite end of a
// courtyard. Lift embers in broken arcs before the resident materialises.
function mark(d,position){
  const marker=d._groundMarker(position,.86,0xffac4a);
  const geometry=new BufferGeometry(),points=[],colors=[];
  const spark=(a,r,w,z,h)=>{
    const x=r*Math.cos(a),y=r*Math.sin(a),dx=-Math.sin(a)*w,dy=Math.cos(a)*w;
    points.push(x-dx,y-dy,z,x+dx,y+dy,z,x*.78+dx*.5,y*.78+dy*.5,z+h);
    colors.push(1,.16,.016,1,.21,.028,1,.84,.28);
  };
  for(let i=0;i<17;i++){
    const a=2*Math.PI*i/17;
    spark(a,.76,.144,0,.22+(i%3)*.12);
    spark(a+.068,.52,.049,.31+i%4*.17,.149);
  }
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  const material=new MeshBasicMaterial({vertexColors:true,side:DoubleSide,transparent:true,depthWrite:false,toneMapped:false});
  material.forceSinglePass=true;
  marker.add(new Mesh(geometry,material));
  return marker;
}
export function glowWarning(d){
  const w=d.spawnWarning;if(!w)return;
  const k=1-Math.min(1,Math.max(0,w.readyAt-d.time)/1.32);
  const c=w.marker.children[0];
  w.marker.material.opacity=.66+.16*Math.sin(k*16);
  c.rotation.z=k*1.42;c.scale.set(1-k*.39,1-k*.39,.81+k*.78);
  c.material.opacity=.72+k*.26;
}

export class Approaches{
  constructor(run,d,world=residentWorld(run.world)){
    this.run=run;this.n=world;this.d=d;
    this.recent=[];this.turn=0;
  }
  crew(){return Array.from(this.run.members.values()).filter(a=>a.health>0);}
  free(p,crew,ignore=null){
    if(!p||!Number.isFinite(p.y)||inArrivalLane(this.n,p))return false;
    for(const a of crew)if(nextTo(p,a.position,4.85))return false;
    for(const e of this.d.enemies)if(e!==ignore&&e.alive&&nextTo(e.position,p,1.08))return false;
    return true;
  }
  // A stamp is checked again just before emergence. A moving shutter or
  // a player crossing the ring can invalidate even an approved entrance.
  viable(p,target){
    const n=this.n;
    // Reject e.g. a street directly over an underground platform before
    // asking for its full, potentially district-sized, stairway route.
    const limit=Math.min(63,Math.max(42,p.distanceTo(target.position)*2.5));
    if(n.physics?.pursuitDistance?.(p,target.position)>limit)return false;
    const room=n.roomAt?.(p);
    if(room?.opened===false||n.canMove?.(p.x,p.z,p.y,.303)===false)return false;
    if(n.metroPlan&&!metroFooting(n,room,p))return false;
    const floor=n.groundY?.(p.x,p.z,p.y);
    if(n.groundY&&(!Number.isFinite(floor)||Math.abs(floor-p.y)>.32))return false;
    if(!n.path)return true;
    const path=n.path(p,target.position);
    if(!path.length||behindWall(n.nativeData,room?.id,p,path))return false;
    let prev=p,distance=0;
    for(const q of path){distance+=q.distanceTo(prev);prev=q;}
    return distance<limit+7;
  }
  list(target,crew,ignore=null){
    const n=this.n,candidates=[],p=target.position;
    const add=(q,alt=false)=>{
      const radius=q.distanceTo(p);
      if(radius>44||!this.free(q,crew,ignore)||ignore&&nextTo(q,ignore.position,4.6))return;
      if(candidates.some(a=>nextTo(a.q,q,1.28)))return;
      const used=this.recent.findIndex(r=>nextTo(q,r,2.22));
      const history=used===0?46:used===1?26:used===2?3.1:0;
      const score=history+Math.abs(radius-11)*.57+Math.abs(q.y-p.y)*1.45+(alt?5:0)+this.d.random()*1.76;
      candidates.push({q,radius,alt,score,used});
    };
    for(const slot of n.spawnPoints||[])add(slot.pos||slot.position||slot);
    for(const q of nativeCitySpawnCandidates(n,target,this.turn))add(q);
    // Authored entrances first. Nearby open passage mouths are useful when
    // the layout has few exits, e.g. a long terrace or a service floor.
    if(candidates.filter(a=>a.radius<25).length<3){
      const phys=n.physics;
      for(const passage of phys?.passages||[]){
        if(passage.path.length<2||!n.rooms[passage.a]?.opened||!n.rooms[passage.b]?.opened||
          (n.doors?.[passage.id]&&!n.doors[passage.id].opened))continue;
        for(const side of [0,1]){
          const i=side?passage.path.length-1:0,a=passage.path[i];
          if(!nextTo(a,p,23)||Math.abs(a.y-p.y)>5.1)continue;
          const q=a.clone().addScaledVector(a.clone().sub(passage.path[i+(side?-1:1)]).setY(0).normalize(),1.32);
          q.y=n.groundY(q.x,q.z,a.y);if(Math.abs(q.y-a.y)<.56)add(q,true);
        }
      }
    }
    if(n.metroPlan)stationEntries(n,p,add);
    candidates.sort(sortByScore);
    return candidates;
  }
  shelter(target,crew,ignore){
    const n=this.n,points=[],p=target.position;
    if(!n.groundY||!n.canMove)return points;
    const room=n.roomAt?.(p);
    // A wall socket can be blocked by the whole party, even in a room
    // with four live entrances. Look for cover on the target's own deck.
    const phase=this.turn*2.399963;
    for(const length of [10.8,7.4,5.6,14.7]){
      for(let j=0;j<12;j++){
        const a=phase+j*(Math.PI/6),x=p.x+length*Math.cos(a),z=p.z+length*Math.sin(a);
        const y=n.groundY(x,z,p.y);
        if(!Number.isFinite(y)||Math.abs(y-p.y)>.5)continue;
        const q=new Vector3(x,y,z);
        if(!this.free(q,crew,ignore)||ignore&&nextTo(q,ignore.position,4.6))continue;
        if(n.roomAt?.(q)?.id!==room?.id||!n.canMove(x,z,y,.36))continue;
        if(n.metroPlan&&!metroFooting(n,room,q))continue;
        const dot=visible(n,crew,q);
        if(dot>1.68&&(length<9.5||closeView(n,crew,q)))continue;
        points.push({q,dot,score:dot*15+Math.abs(length-10)+(this.recent.some(r=>nextTo(r,q,2.4))?21:0),alt:true});
        if(points.length>=12)break;
      }
      if(points.length>=8)break;
    }
    return points.sort(sortByScore);
  }
  pick(target,crew,ignore=null,backup=false){
    const n=this.n,list=this.list(target,crew,ignore);
    const warned=[];
    let repeat=null,tried=0;
    for(const candidate of list){
      const {q,score,used}=candidate;
      const seen=visible(n,crew,q);
      if(seen){
        if(!ignore&&(seen<1.7||!closeView(n,crew,q)))warned.push({...candidate,score:score+seen*8});
        continue;
      }
      if(used>=0&&used<2&&!ignore){repeat??=candidate;continue;}
      if(this.viable(q,target))return candidate;
      if(++tried===7)break;
    }
    // Vary the approach when the only blind spot was just used. A side
    // entrance must give a warning before a resident can step through.
    if(repeat){
      for(const a of warned.sort(sortByScore)){
        if(a.used>=0&&a.used<2||a.radius<6.75||visible(n,crew,a.q)>1.87)continue;
        if(this.viable(a.q,target))return {...a,show:true};
      }
    }
    // A pair of usable sockets may alternate forever. Try interior cover
    // and then nearby walkable ground before repeating either one. A new
    // emergence point always announces itself to the entire crew.
    const limited=repeat||backup&&warned.length&&warned.every(a=>a.used>=0&&a.used<2);
    let recess;
    if(limited&&!ignore&&(repeat?.used===0||this.recent.length>=2)){
      if(n.physics?.interiors){
        const room=n.roomAt(target.position);
        const interior=n.physics.interiors.get(room?.id);
        const pads=(interior?.nodes||[]).filter(p=>nextTo(p,target.position,17)&&!nextTo(p,target.position,6.2));
        const offset=this.turn*7;
        for(let j=0;j<Math.min(12,pads.length);j++){
          const q=pads[(j+offset)%pads.length];
          if(!this.free(q,crew)||this.recent.some(r=>nextTo(r,q,2.22))||visible(n,crew,q))continue;
          if(this.viable(q,target))return {q,alt:true,show:true};
        }
      }
      if(this.recent.length>=2){
        recess=this.shelter(target,crew,ignore);
        for(const a of recess){
          if(a.dot>1.79||this.recent.slice(0,2).some(r=>nextTo(r,a.q,2.22)))continue;
          if(this.viable(a.q,target))return {...a,show:true};
        }
      }
    }
    if(repeat&&this.viable(repeat.q,target))return repeat;
    if(!backup)return;
    for(const a of warned.sort(sortByScore).slice(0,5))if(this.viable(a.q,target))return {...a,show:true};
    for(const a of recess||this.shelter(target,crew,ignore)){
      if(ignore&&a.dot)continue;
      if(this.viable(a.q,target))return {...a,show:!ignore};
    }
  }
  record(p){
    this.recent.unshift(p.clone());this.recent.length=Math.min(3,this.recent.length);
    this.turn++;return p.clone();
  }
  alert(choice,target){
    const d=this.d,position=choice.q.clone(),marker=mark(d,position);
    d.spawnWarning={position,marker,readyAt:d.time+1.32,member:target.id};
    d.nextSpawn=Math.max(d.nextSpawn,d.spawnWarning.readyAt);
    d.callbacks.onEvent({type:'spawn-warning',position});
  }
  prime(){
    // Let an entrance warn the crew during the existing interval. Appending
    // the whole warning to every spawn made late waves in open rooms sparse.
    const d=this.d;
    if(!d.started||d.waveComplete||!d.pending||d.spawnWarning||d.activeCount>=waveCap(d.wave)||
       d.nextSpawn===this.planned||d.time>=d.nextSpawn||d.nextSpawn-d.time>1.33||d.spawnStarvedAt!=null)return;
    this.planned=d.nextSpawn;
    const crew=this.crew(),living=crew.filter(m=>!riding(m));
    if(!living.length)return;
    const target=living.includes(d.player)?d.player:living[0];
    const choice=this.pick(target,crew,null,true);
    if(choice?.show)this.alert(choice,target);
    else if(choice)this.pending={choice,target,expected:d.nextSpawn};
  }
  next(primary){
    const d=this.d,crew=this.crew(),living=crew.filter(m=>!riding(m));
    if(!living.length){d._clearSpawnWarning();return null;}
    const target=living.includes(primary)?primary:living[this.turn%living.length];
    const pending=d.spawnWarning;
    const draft=this.pending;this.pending=null;
    if(pending){
      if(!this.free(pending.position,crew)){d._clearSpawnWarning();return null;}
      if(d.time<pending.readyAt)return null;
      const p=pending.position;
      d._clearSpawnWarning();
      // The director rotates its lead while this warning is visible. In
      // a split party that lead may now be on a different floor or line.
      const intended=living.find(m=>m.id===pending.member)||target;
      if(closeView(this.n,crew,p)||!this.viable(p,intended))return null;
      d.visibleSpawn=true;d.spawnStarvedAt=null;
      d._burst(p.clone().add(new Vector3(0,.25,0)),0xffba6a,.8);
      return this.record(p);
    }
    if(draft&&draft.expected===d.nextSpawn&&living.includes(draft.target)){
      const p=draft.choice.q;
      if(this.free(p,crew)&&!visible(this.n,crew,p)&&this.viable(p,draft.target)){
        d.visibleSpawn=false;d.spawnStarvedAt=null;
        return this.record(p);
      }
    }
    d.spawnStarvedAt??=d.time;
    const backup=d.time-d.spawnStarvedAt>=.71;
    const choice=this.pick(target,crew,null,backup);
    if(!choice)return null;
    if(choice.show){
      this.alert(choice,target);
      return null;
    }
    d.visibleSpawn=false;d.spawnStarvedAt=null;
    return this.record(choice.q);
  }
}

export function takeWarning(d,data){
  if(!data){d._clearSpawnWarning();return;}
  const [x,y,z,readyAt]=data;
  if(readyAt===d.spawnWarning?.readyAt)return;
  d._clearSpawnWarning();
  const position=new Vector3(x,y,z);
  d.spawnWarning={position,readyAt,marker:mark(d,position)};
}
