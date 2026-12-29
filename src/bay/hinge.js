import {clamp,dist} from './math.js';
import {walkingEye} from './body-view.js';
import {carriedTray} from './tray-space.js';
import {carriedBy,carryRadius} from './carry-space.js';
import {packageShape} from './stock-motion.js';

export const swingAngle=(d,t=d.t)=>d.sign*1.61*t*t*t*(10+t*(6*t-15));

// The same line segment drives the mesh, solid panels, lever and clearance.
// All points along the leaf are measured from a single fixed hinge.
export function leafAt(d,t=d.t){
  const a=d.dir-swingAngle(d,t),h=d.width*.5;
  return {x:d.x-h*Math.cos(d.dir),y:d.y,z:d.z-h*Math.sin(d.dir),c:Math.cos(a),s:Math.sin(a)};
}
export function leafPoint(l,u,y,v){
  return {x:l.x+u*l.c-v*l.s,y:l.y+y,z:l.z+u*l.s+v*l.c};
}
function distanceSquared(l,w,p){
  const x=p.x-l.x,z=p.z-l.z;
  const u=clamp(x*l.c+z*l.s,0,w);
  return (x-l.c*u)**2+(z-l.s*u)**2;
}
// A walking disc may already overlap a corner of one of the broad
// collision boxes. Compare its actual gap to the rotating panel when
// stepping out, so an angled door cannot trap it against that corner.
export function clearsPanel(d,p,next,r){
  const line=leafAt(d),after=distanceSquared(line,d.width,next);
  return after>=(r+.078)**2||after>distanceSquared(line,d.width,p)+1e-8;
}
function circle(current,next,d,p,r,below,above){
  if(Math.abs(d.x-p.x)>d.width*1.6+r||Math.abs(d.z-p.z)>d.width*1.6+r||
    p.y+above<=d.y+.003||p.y-below>=d.y+d.height||p.away)return false;
  if(!d.open){
    const x=p.x-d.x,z=p.z-d.z,s=Math.sin(d.dir),c=Math.cos(d.dir);
    if(Math.abs(x*c+z*s)<d.width*.5+r&&Math.abs(z*c-x*s)<r+.229)return true;
  }
  if(d.portal)return false;
  const gap=distanceSquared(next,d.width,p);
  // Permit a door to move away from someone already touching its face.
  return gap<(r+.078)**2&&gap<distanceSquared(current,d.width,p)-1e-10;
}
function clearance(l,d,p){
  const w=p.w*.5,h=p.d*.5,a=Math.abs(l.c),b=Math.abs(l.s);
  const x=p.x-l.x-d.width*.5*l.c,z=p.z-l.z-d.width*.5*l.s;
  return Math.max(Math.abs(x*l.c+z*l.s)-d.width*.5-w*a-h*b,Math.abs(z*l.c-x*l.s)-w*b-h*a-.065,
    Math.abs(x)-w-a*d.width*.5-b*.065,Math.abs(z)-h-b*d.width*.5-a*.065);
}
export function obstructed(w,d,t,people){
  const current=leafAt(d),next=leafAt(d,t);
  for(const p of people){
    if(circle(current,next,d,p,.305,0,p.duck?1.28:1.745))return true;
    const box=carriedBy(p,w.g);
    if(box&&circle(current,next,d,box,carryRadius,.163,.169))return true;
    const tray=carriedTray(p,w.g);
    if(tray&&circle(current,next,d,tray,tray.r,.058,.167))return true;
  }
  if(d.portal||w.id!=='town')return false;
  if(w.walkers)for(const p of w.walkers)if(p.active&&circle(current,next,d,p,.273,0,1.74))return true;
  // Diners already wait for the glass to clear before entering the lane.
  if(d===w.pierEntry&&!d.open&&w.g.pizza?.state.people.some(p=>dist(d,p)<2.375))return true;
  if(w.stock?.active)for(const b of w.stock.boxes)if(b.loose&&circle(current,next,d,b,.304,packageShape.h*.5,packageShape.h*.5))return true;
  for(const b of w.moving){
    if(!(b.vehicle||b.carDoor)||b.removed||b.disabled||b.y+b.h*.5<=d.y||b.y-b.h*.5>=d.y+d.height||
      Math.abs(b.x-d.x)>d.width*1.65+b.w*.5||Math.abs(b.z-d.z)>d.width*1.65+b.d*.5)continue;
    const gap=clearance(next,d,b);
    if(gap<.023&&gap<clearance(current,d,b))return true;
  }
  return false;
}

export function openSide(d,p){
  return d.portal||(p.z-d.z)*Math.cos(d.dir)-(p.x-d.x)*Math.sin(d.dir)>=0?1:-1;
}
// A player at the open end may be looking sideways at the handle with
// the doorway itself completely out of view. Aim at the actual panel.
export function hitPanel(w,o,eye,ax,ay,az){
  const l=o.panel;
  const normal=az*l.c-ax*l.s;
  if(Math.abs(normal)<.013)return;
  const t=((l.z-eye.z)*l.c-(l.x-eye.x)*l.s)/normal;
  if(t<0||t>o.r)return;
  const hit={x:eye.x+t*ax,y:eye.y+t*ay,z:eye.z+t*az};
  const u=(hit.x-l.x)*l.c+(hit.z-l.z)*l.s;
  if(u<-.045||u>l.width+.058||hit.y<l.y||hit.y>l.y+l.height)return;
  if(w.sight(eye,hit,0,o.id)>.99)return t;
}
export function canOperate(w,d,p){
  if(!d||p.space!==w.id||p.away||dist(p,d)>(d.focus.search||d.focus.r)+.16)return false;
  const eye={x:p.x,y:p.y+(p.duck?1.17:1.59),z:p.z};
  if(Math.abs(eye.y-d.focus.y)>2.24)return false;
  if(d.focus.panel&&Number.isFinite(p.yaw)){
    const cp=Math.cos(p.pitch||0),ax=Math.sin(p.yaw)*cp,ay=Math.sin(p.pitch||0),az=-Math.cos(p.yaw)*cp;
    if(hitPanel(w,d.focus,eye,ax,ay,az)!=null)return true;
    const lead=walkingEye({...p,eye:eye.y-p.y});
    if(!p.held&&w.sight(eye,lead,0,d.id)>=1&&hitPanel(w,d.focus,lead,ax,ay,az)!=null)return true;
  }
  return dist(eye,d.focus)<=d.focus.r+.16&&w.sight(eye,d.focus,0,d.id)>=1-.31/Math.max(.4,dist(eye,d.focus));
}

// Omit stationary hinges from the motion table. A missing table indicates
// a previous room version which only shared the desired direction.
export function hinges(spaces){
  const doors={},swing={};
  for(const [id,w] of spaces)for(const d of w.doors){
    if(!d.open&&!d.moving)continue;
    const key=id+':'+d.id;
    if(d.open)doors[key]=d.sign;
    if(d.moving){
      const sample=swing[key]=[Math.round(d.t*1000),d.sign,d.stalled?1:0];
      if(d.latchTime>0)sample.push(Math.ceil(d.latchTime*1000));
    }
  }
  return {doors,swing};
}
export function receiveHinges(g,frame,initial=false){
  if(!frame?.doors)return;
  for(const [id,w] of g.travel.spaces)for(const d of w.doors){
    const key=id+':'+d.id,locked=d.locked?.(),sign=locked?0:frame.doors[key],open=!!sign;
    if(d.arriving){
      if(!open&&!locked&&d.arriving>g.elapsed&&!initial)continue;
      d.arriving=0;
    }
    const motion=locked?null:frame.swing?.[key];
    if(d.open!==open)d.set(open,sign||d.sign,initial||w!==g.world||dist(d,g.p)>12);
    d.latchTime=motion?.[3]?clamp(motion[3]*.001,0,.094):0;
    if(!frame.swing){d.budget=null;d.stalled=false;continue;}
    const dir=motion?.[1]||sign||d.sign;
    const t=motion?clamp(motion[0]*.001):+open;
    d.stalled=!!motion?.[2];d.budget=d.stalled?0:.136;d.correction=0;
    if(initial||!motion||d.stalled||Math.abs(t-d.t)>.167||dir!==d.sign||w!==g.world){
      if(t!==d.t||dir!==d.sign){d.t=t;d.sign=dir;d.sync();}
    }else d.correction=t-d.t;
    d.moving=!!motion;
    if(!motion&&!open&&d.preview)d.hide();
  }
}
