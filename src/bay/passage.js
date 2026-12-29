import {clamp,wrap} from './math.js';
import {inFrame,transformFrame} from './space.js';

// The exit faces INTO its destination. Carry the complete horizontal vector
// through that rotation. Walking sideways, backpedalling and being airborne
// should behave exactly as if there were another room behind the door.
export function crossPassage(d,old,p){
  if(!d.dest||!d.ready||!d.open||d.t<=.8)return;
  const a=inFrame(d,old),b=inFrame(d,p);
  if(a.z<0||b.z>=0)return;
  const f=a.z/(a.z-b.z),x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
  if(Math.abs(x)>=d.width*.5-.145||y<-.23||y>d.height-(p.duck?1.18:1.72))return;
  const out=transformFrame(d,d.exit,p);
  const turn=d.exit.dir-d.dir,c=Math.cos(turn),s=Math.sin(turn),vx=p.vx||0,vz=p.vz||0;
  return {...out,vx:vx*c-vz*s,vz:vz*c+vx*s,vy:p.vy||0,air:!!p.air,walk:p.walk||0,phase:p.phase||0,
    duck:p.duck||0,eye:p.eye};
}
export function passCamera(mode,orbit,d,source,dest){
  if(dest==='bell')return {cameraMode:1,third:true};
  if(!d||source==='bell'||dest==='survival')return {cameraMode:0,third:false};
  return {cameraMode:mode,third:mode!==0,orbit:wrap((orbit||0)+d.exit.dir-d.dir)};
}

// A camera can lead its feet by several centimetres. Stop the near plane
// crossing the live preview before the player, even at a shallow angle.
// A third-person boom may also be inside the old room during a reversal.
export function guardCamera(w,p,cam){
  if(w.cutaway)return false;
  let close=false;
  for(const d of w.portals){
    if(!d.preview||!d.ready)continue;
    const a=inFrame(d,p),b=inFrame(d,cam);
    if(a.z<-.001||b.z>=.061||a.z>6)continue;
    const f=clamp((a.z-.061)/Math.max(.0001,a.z-b.z));
    if(Math.abs(a.x+(b.x-a.x)*f)>d.width*.5+.194)continue;
    const dx=cam.x-p.x,dz=cam.z-p.z;
    if(dx*dx+dz*dz>.049){
      cam.x=p.x+dx*f;cam.z=p.z+dz*f;
      cam.y=p.y+p.eye+(cam.y-p.y-p.eye)*f;
      close=dx*dx*f*f+dz*dz*f*f<.198;
    }
    const depth=inFrame(d,cam).z,pad=Math.max(0,.061-depth);
    cam.x-=Math.sin(d.dir)*pad;cam.z+=Math.cos(d.dir)*pad;
  }
  return close;
}

// Hold both ends for a group. An arriving guest can be ahead of the last
// room sample. Ignore a stale closed frame briefly until the host sees the
// crossing, but never bypass a lock or a deliberate close.
export function holdPassage(g,w,d,predict=false){
  d.auto=5;d.autoTime=0;
  const back=d.dest?.portals.find(o=>o.portal===w.id);
  if(!back||back.locked?.())return;
  back.arriving=predict?g.elapsed+.84:0;
  back.auto=5;back.autoTime=0;
  back.open=back.preview=true;
  back.sign=1;back.t=1;back.moving=back.stalled=false;
  back.sync();
  if(!back.ready||back.dest!==w)g.prepareDoor(back);
  back.tick(0);
  return back;
}
export function hostArrival(g,old,next){
  if(old.space===next.space||old.away)return;
  const w=g.travel.spaces.get(old.space);
  if(!w)return;
  const d=w.portals.find(a=>a.portal===next.space);
  if(!d?.ready||!d.open||d.t<.51||d.locked?.(old))return;
  const from=inFrame(d,old),to=inFrame(d.exit,next);
  if(from.z<-.14||from.z>2.38||Math.abs(from.x)>d.width*.5+1||Math.abs(from.y)>1.25||
    Math.abs(to.x)>d.width*.5+.353||Math.abs(to.y)>1.18||to.z>.139||to.z< -1.717)return;
  return holdPassage(g,w,d);
}

// Only the room visible directly through this door is eligible. Never
// recurse through another preview or project people from a private room.
export function actorWindow(g,a){
  if(!a||a.away||!a.look||g.world.private||a.space===g.world.id)return;
  for(const d of g.world.portals){
    if(!d.preview||!d.ready||d.dest?.id!==a.space||d.dest.private||!d.root.visible)continue;
    const p=inFrame(d,g.p);
    if(p.z<-.01||p.z*p.z+p.x*p.x>289)continue;
    const q=inFrame(d.exit,a);
    if(q.z>.33||Math.abs(q.y)>7||q.z*q.z+q.x*q.x>400)continue;
    return d;
  }
}
