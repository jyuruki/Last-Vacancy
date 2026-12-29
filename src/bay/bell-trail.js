import {clamp,bearing} from './math.js';
import {roomAt,roomById,gateOpen,rituals,bossRoom} from './bell-routes.js';

export function destination(r,h){
  const marker=h.lights?.[r.key];
  return marker?.route===r.id?roomById(r,marker.room):null;
}
export function markPath(r,h,id){
  if(!h.lights||typeof h.lights!=='object'||Array.isArray(h.lights))h.lights={};
  if(!roomById(r,id)){delete h.lights[r.key];return;}
  h.lights[r.key]={route:r.id,room:id};
}
function link(r,a,b){
  return r.layout.links.find(l=>l.a===a&&l.b===b||l.a===b&&l.b===a);
}
// If standing in a passage, stay on the accessible side of any closed seal.
// The geometry never changes when the local knight lights a path.
function passageAt(r,p){
  for(const l of r.layout.links){
    const a=roomById(r,l.a),b=roomById(r,l.b);
    if(p.x<Math.min(a.x,b.x)-2.86||p.x>Math.max(a.x,b.x)+2.86||
       p.z<Math.min(a.z,b.z)-2.86||p.z>Math.max(a.z,b.z)+2.86)continue;
    const axis=a.x===b.x?'z':'x',size=axis==='z'?'d':'w',sign=Math.sign(b[axis]-a[axis]);
    const center=(a[axis]+b[axis])*.5+sign*(a[size]-b[size])*.25;
    return sign*(p[axis]-center)<0?[a,b]:[b,a];
  }
}
export function trailOrigin(r,p){
  return roomAt(r,p,.129)||passageAt(r,p)?.[0]||roomById(r,r.checkpoint);
}
function search(r,start,goal,unsealed){
  const queue=[start],parent=new Map([[start,null]]);
  for(let i=0;i<queue.length;i++){
    const id=queue[i];
    if(id===goal){
      const path=[];
      for(let key=goal;key;key=parent.get(key))path.push(key);
      return path.reverse();
    }
    for(const next of roomById(r,id)?.neighbors||[]){
      if(parent.has(next))continue;
      if(!unsealed&&!gateOpen(r,link(r,id,next)?.gate))continue;
      queue.push(next);parent.set(next,id);
    }
  }
  return null;
}
function requirement(r,gate){
  if(gate==='all')return r.layout.rooms.find(q=>rituals[q.kind]&&!r.solved[q.kind]?.complete);
  return rituals[gate]?r.layout.rooms.find(q=>q.kind===gate):roomById(r,gate);
}
// A path to a locked destination leads to the first unfinished prerequisite,
// then advances as the crew works. Never guide the knight into a closed gate.
export function trail(r,start,goal=bossRoom(r)?.id){
  if(!roomById(r,start)||!roomById(r,goal))return null;
  const seen=new Set();
  let stop=goal;
  while(stop&&!seen.has(stop)){
    seen.add(stop);
    const path=search(r,start,stop,false);
    if(path)return {goal,stop,path,next:path[1]};
    const full=search(r,start,stop,true);
    if(!full)break;
    for(let i=1;i<full.length;i++){
      const edge=link(r,full[i-1],full[i]);
      if(gateOpen(r,edge?.gate))continue;
      stop=requirement(r,edge.gate)?.id;
      break;
    }
  }
  return null;
}
// The open book and the in-world lanterns use the same destination
// and prerequisite search. A visitor's light is personal to this route.
export function journeyStep(r,hero,p){
  const selected=destination(r,hero),origin=trailOrigin(r,p);
  const path=trail(r,origin?.id,selected?.id);
  if(!path)return null;
  const q=roomById(r,path.stop),here=q===origin;
  let detail='';
  if(r.cleared.includes(q.id))detail=selected?(here?'You are here.':'Return to this room.'):'Expedition complete. Revisit a room or return to the city.';
  else if(rituals[q.kind])detail=rituals[q.kind][1];
  else if(q.kind==='guardian')detail='Defeat the guardian.';
  else if(q.kind==='treasury')detail='Open the reliquary.';
  else if(q.kind==='rest')detail='Rest at the sanctuary.';
  else detail='Defeat the sentries.';
  const target=selected?'':path.goal;
  return {name:q.name,detail,stop:q.id,here,lit:!!selected,target};
}
export function waymark(a,b,p){
  const axis=a.x===b.x?'z':'x',size=axis==='z'?'d':'w',sign=Math.sign(b[axis]-a[axis]);
  const start=a[axis]+sign*a[size]*.5,end=b[axis]-sign*b[size]*.5;
  const t=clamp((p[axis]-start)/(end-start));
  const f=sign*(p[axis]-start)>-1.872?Math.min(.95,t+3.623/Math.abs(end-start)):0;
  const m={x:a.x,y:a.y+(b.y-a.y)*f,z:a.z,yaw:bearing(a,b)};
  m[axis]=start+(end-start)*f;
  return m;
}
export function nextGuide(r,p,target){
  const start=trailOrigin(r,p),plan=trail(r,start?.id,target);
  if(!plan)return null;
  let from=start,next=roomById(r,plan.next);
  // On the second half of a bridge, continue to that landing before
  // indicating a turn. A U-turn has its own explicit return direction.
  if(!roomAt(r,p)){
    const previous=passageAt(r,p)?.[1];
    if(previous&&previous!==next){from=previous;next=start;}
  }
  return {...plan,point:next?waymark(from,next,p):null};
}
