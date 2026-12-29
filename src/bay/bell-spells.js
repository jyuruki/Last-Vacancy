import {contactTime} from './bell-volume.js';
import {clamp} from './math.js';

export const glassRadius=.854;
export const glassAngle=wide=>wide?1.966:1.411;
export const holdingPane=h=>h.guard&&!h.action&&!h.stun&&h.slot===1&&h.panes<h.stats.panes;
const along=(m,dx,dy,dz,t)=>({x:m.x+dx*t,y:m.y+dy*t,z:m.z+dz*t});

// A pane intercepts a spell on the exposed side. The volume of a knight
// never grows behind them, even while holding an empty or full staff.
function paneTime(m,dx,dy,dz,h){
  if(!holdingPane(h))return Infinity;
  const p=h.p,t=contactTime(m,dx,dy,dz,p,glassRadius,.487,1.937);
  if(t>1)return Infinity;
  const x=m.x+dx*t-p.x,z=m.z+dz*t-p.z;
  if(x*dx+z*dz>=0)return Infinity;
  const forward=x*Math.sin(p.yaw)-z*Math.cos(p.yaw);
  return forward>Math.hypot(x,z)*Math.cos(glassAngle(h.stats.has('brine')))?t:Infinity;
}
export function spellContact(w,m,heroes,step){
  const dx=m.vx*step,dy=m.vy*step,dz=m.vz*step;
  const end=along(m,dx,dy,dz,1);
  const floor=w.ground(end.x,end.z,end.y);
  let at=w.sight(m,end,.031),hero=null,pane=false;
  if(at>=.999)at=Infinity;
  if(end.y<floor)at=Math.min(at,dy<0?clamp((floor-m.y)/dy):1);
  for(const h of heroes){
    const shield=paneTime(m,dx,dy,dz,h);
    const body=contactTime(m,dx,dy,dz,h.p,.491,.087,1.953);
    const t=Math.min(shield,body);
    if(t>=at)continue;
    const point=along(m,dx,dy,dz,t);
    if(w.sight(point,{x:h.p.x,y:point.y,z:h.p.z},.012)<.999)continue;
    at=t;hero=h;pane=shield<=body;
  }
  if(at>1){Object.assign(m,end);return null;}
  Object.assign(m,along(m,dx,dy,dz,at));
  return {hero,pane};
}
