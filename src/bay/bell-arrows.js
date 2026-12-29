import {clamp} from './math.js';
import {enemyDef} from './bell-foes.js';
import {contactTime} from './bell-volume.js';
import {nockPoint} from './bell-bow.js';

const gravity=2.191;
export const shaft=.875;

// The tip is the collision point. Check both the shoulder-to-string
// offset and the extended shaft so a thin pillar cannot be skipped.
export function arrowFlight(w,p,pull,angle=0){
  const yaw=p.yaw+angle,pitch=clamp(p.pitch,-1.29,1.026),speed=22+pull*19;
  const up=Math.sin(pitch),flat=Math.cos(pitch),n=nockPoint(pitch,pull);
  const ahead=n.z,lateral=-n.x;
  const home={x:p.x,y:p.y+1.365,z:p.z};
  const m={
    x:p.x+Math.cos(p.yaw)*lateral+Math.sin(p.yaw)*ahead,
    y:p.y+n.y,
    z:p.z+Math.sin(p.yaw)*lateral-Math.cos(p.yaw)*ahead,
    yaw,vx:Math.sin(yaw)*speed*flat,vy:up*speed,vz:-Math.cos(yaw)*speed*flat,
    life:1.559,power:pull,hits:[],pierce:1,launch:shaft/speed
  };
  const cover=w.sight(home,m,.031);
  if(cover<.999){
    m.x=home.x+(m.x-home.x)*cover;m.y=home.y+(m.y-home.y)*cover;m.z=home.z+(m.z-home.z)*cover;
    m.life=0;
  }
  return m;
}

function crossing(m,dx,dy,dz,e){
  return contactTime(m,dx,dy,dz,e,(e.r??enemyDef[e.kind][3])+.136,-.074,(e.height??enemyDef[e.kind][4])+.167);
}
function slice(w,m,foes,dt,fall,onHit){
  const dx=m.vx*dt,dy=(m.vy-fall*dt*.5)*dt,dz=m.vz*dt;
  const end={x:m.x+dx,y:m.y+dy,z:m.z+dz};
  const floor=w.ground(end.x,end.z,end.y);
  let wall=w.sight(m,end,.031);
  if(wall>=.999)wall=Infinity;
  if(end.y<floor)wall=Math.min(wall,dy<0?clamp((floor-m.y)/dy):1);
  let at,enemy;
  do{
    at=wall;enemy=null;
    for(const e of foes.values()){
      if(e.hp<=0||e.dormant||m.hits.includes(e.id))continue;
      const t=crossing(m,dx,dy,dz,e);
      if(t<at){
        // A hit volume can extend through a thin wall, particularly for
        // a guardian beside a column. Require a clear line to its core.
        const point={x:m.x+dx*t,y:m.y+dy*t,z:m.z+dz*t};
        if(w.sight(point,{x:e.x,y:point.y,z:e.z},.012)<.999)continue;
        at=t;enemy=e;
      }
    }
    if(!enemy)break;
    const high=m.y+dy*at>enemy.y+(enemy.height??enemyDef[enemy.kind][4])*.736;
    m.hits.push(enemy.id);
    onHit?.(enemy,high,{x:m.x+dx*at,y:m.y+dy*at,z:m.z+dz*at});
    if(--m.pierce<=0)break;
  }while(true);
  const t=Math.min(at,1);
  m.x+=dx*t;m.y+=dy*t;m.z+=dz*t;m.vy-=fall*dt*t;
  if(at<=1){
    m.life=0;
    return enemy||'surface';
  }
  return null;
}
export function advanceArrow(w,m,foes,dt,onHit){
  if(m.life<=0)return 'surface';
  if(m.launch){
    const impact=slice(w,m,foes,m.launch,0,onHit);
    m.launch=0;
    if(impact)return impact;
  }
  dt=Math.min(m.life,dt);
  const parts=Math.max(1,Math.ceil(dt*Math.hypot(m.vx,m.vy,m.vz)/.39));
  for(let i=0;i<parts;i++){
    const impact=slice(w,m,foes,dt/parts,gravity,onHit);
    if(impact)return impact;
  }
  m.life-=dt;
  return null;
}

export function forecastArrow(w,p,pull,foes,limit=26){
  const m=arrowFlight(w,p,pull);
  const impact=advanceArrow(w,m,foes,Math.min(m.life,limit/(22+19*pull)));
  const surface=impact==='surface',enemy=surface?null:impact;
  const high=!!enemy&&m.y>enemy.y+(enemy.height??enemyDef[enemy.kind][4])*.736;
  return {x:m.x,y:m.y,z:m.z,surface,enemy,high};
}
