import {inFrame,localToWorld} from './space.js';
import {clamp,damp,wrap,esc} from './math.js';
import {action} from './interface.js';
import {box,lit} from './kit.js';

// Give the incoming player a full stride to change their mind. The same
// transform drives the preview, the player and the walk back to the office.
export const clearDepth=1.24;
function point(world,start,yaw,x,z,y){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const u=start.x+x*c+z*s,v=start.z+x*s-z*c;
  const floor=world.groundY(u,v,y);
  if(!Number.isFinite(floor)||Math.abs(floor-y)>.32||Math.abs(floor-start.y)>.58)return;
  if(world.canMove(u,v,floor,.32,1.76))return {x:u,y:floor,z:v};
}
function lane(n,origin,yaw){
  let y=origin.y;
  for(let i=0;i<=14;i++){
    const p=point(n,origin,yaw,0,i*.1,y);
    if(!p)return false;
    y=p.y;
  }
  return true;
}
export function entryPose(n){
  const yaw=wrap(-n.spawnYaw),p=n.spawn;
  const find=origin=>{
    for(let i=0;i<48;i++){
      const angle=wrap(yaw+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/24);
      if(lane(n,origin,angle))return {x:origin.x,y:origin.y,z:origin.z,yaw:angle,pitch:-.029};
    }
  };
  const direct=find(p);if(direct)return direct;
  // Some native layouts put a furnishing very close to the generator's
  // point. Keep this fallback inside the protected inlet, in sight.
  for(const r of [.36,.68,1.03])for(let i=0;i<16;i++){
    const q=point(n,p,yaw+i*Math.PI/8,0,r,p.y);
    if(!q)continue;
    if(n.raycastDistance){
      const a=n.spawn.clone();a.y+=1.1;
      const delta=a.clone().set(q.x,q.y+1.1,q.z).sub(a);
      if(n.raycastDistance(a,delta.normalize(),r)<r-.01)continue;
    }
    const pose=find(q);if(pose)return pose;
  }
}

// Bound sideways motion to the frame. If an edge is obstructed, slide
// towards the centre along the same small step, never through the scenery.
export function entryMove(n,door,p,dx,dz){
  const old=inFrame(door,p),next=inFrame(door,{x:p.x+dx,y:p.y,z:p.z+dz});
  const x=clamp(next.x,-door.width*.5+.312,door.width*.5-.312);
  function fit(lateral,z){
    const q=localToWorld(door,lateral,0,z);
    if(z<0){q.y=door.y;return q;}
    q.y=n.groundY(q.x,q.z,p.y);
    if(Number.isFinite(q.y)&&Math.abs(q.y-p.y)<=.32&&Math.abs(q.y-door.y)<=.58&&n.canMove(q.x,q.z,q.y,.32,1.76))return q;
  }
  return fit(x,next.z)||fit(old.x,next.z)||fit(x,old.z)||p;
}

// This doorway exists only for the local crossing. The shared, lockable
// hinge remains on the office side. Reuse its partner on subsequent peeks.
function openBack(w,office){
  const gate=office.gate,p=w.spawn;
  let d=w.entry;
  if(!d){
    d=w.entry=w.door('reconsider',p.x,p.y,p.z,wrap(p.yaw+Math.PI),{
      width:gate.width,height:gate.height,color:gate.color,trim:gate.trim,badge:'Office',
      portal:'motel',exit:{x:gate.x,y:gate.y,z:gate.z,dir:wrap(gate.dir+Math.PI)},startOpen:true
    });
    w.doors.splice(w.doors.indexOf(d),1);
    w.remove(d.id);
    for(const s of [-1,1]){
      box(d.root,s*(gate.width*.5+.049),1.273,.126,.023,2.501,.034,lit('#f9895e'));
      box(d.root,s*.121,.032,clearDepth,.29,.021,.051,lit('#ffcb87'),s*.47);
    }
  }else w.portals.push(d);
  d.dest=office;d.open=d.preview=d.ready=d.root.visible=true;
  d.moving=false;d.t=1;d.wall.disabled=true;d.auto=0;d.sync();
  return d;
}
export class EntryStep{
  constructor(g,desk,w,office){
    this.g=g;this.desk=desk;this.w=w;this.office=office;this.id='entry';
    this.preserveMovement=this.noRescue=this.noOrbit=this.blockFocus=this.blockUse=true;
  }
  start(){
    const p=this.g.p,d=this.door=openBack(this.w,this.office);
    const local=inFrame(d,p);
    // Be forgiving of someone brushing the jamb or jumping through it.
    let lateral=clamp(local.x,-.748,.748);
    const depth=clamp(local.z,.001,.21);
    let q;
    for(let i=0;i<10;i++){
      q=localToWorld(d,lateral,0,depth);
      q.y=this.w.ground(q.x,q.z,d.y);
      if(Number.isFinite(q.y)&&Math.abs(q.y-d.y)<.32&&this.w.safe(q))break;
      lateral=i===8?0:lateral*.8;
    }
    if(!Number.isFinite(q.y)||!this.w.safe(q))q={x:d.x,y:d.y,z:d.z};
    Object.assign(p,q,{vy:0,air:false});
  }
  move(dt,u){
    const {g,door:d}=this,p=g.p;
    const c=Math.cos(p.yaw),s=Math.sin(p.yaw),speed=(u.sprint?6.35:3.76)*(p.duck?.57:1);
    p.vx=damp(p.vx,(u.x*c+u.y*s)*speed,20,dt);
    p.vz=damp(p.vz,(u.x*s-u.y*c)*speed,20,dt);
    const next=entryMove(this.w.native,d,p,p.vx*dt,p.vz*dt);
    const step=Math.hypot(next.x-p.x,next.z-p.z);
    p.phase+=step*3.6;p.walk=damp(p.walk,clamp(step/dt/3.67),14,dt);
    g.s.stats.distance+=step;Object.assign(p,next);
    return true;
  }
  tick(){
    if(!this.g.panel&&inFrame(this.door,this.g.p).z>=clearDepth)this.desk.commit(this.w);
  }
  back(){
    const g=this.g,gate=this.office.gate;
    g.sound.play('portal');
    g.change(this.office,{...localToWorld(gate,0,0,1.083),yaw:wrap(gate.dir+Math.PI),pitch:-.038},this.door);
  }
  act(k,phase){
    if(k==='menu'||k==='sprint'||k==='wave')return false;
    if(phase==='down'&&k==='use')this.back();
    return true;
  }
  hud(){
    return {title:'Back to office',hint:'Walk in to begin · Step back to reconsider',
      center:'<div class="pill">'+esc(this.desk.room)+'</div>',top:[action('menu','Menu','menu')],items:[]};
  }
  finish(){
    const d=this.door;
    this.g.sound.hum('through/'+d.id,120,0,true);
    this.g.travel.release(d);
    d.root.visible=d.preview=d.ready=d.open=false;
    const at=this.w.portals.indexOf(d);
    if(at>=0)this.w.portals.splice(at,1);
  }
}
