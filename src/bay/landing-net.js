import {netPitch,releaseBasket} from './swim-away.js';
import {bearing,clamp,mix,offset,range} from './math.js';

// Physical points shared by the animated fish, basket, handle and palms.
// The landing can be decided in a panel long after a helper has moved on.
export const liftTime=1.29;
export const lifting=s=>s.phase==='land'&&s.t<liftTime;
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
export function liftCatch(s){
  const p=s.netter,start=s.netStart;
  const lift=smooth((s.t-.128)/.73),pull=smooth((s.t-.322)/.697);
  const end=offset(p,p.yaw,-.071,p.boat?1.254:1.142,p.boat?.647:.846);
  s.lure.x=mix(start.x,end.x,pull);s.lure.z=mix(start.z,end.z,pull);
  s.lure.y=mix(start.y,end.y,lift)+Math.sin(Math.PI*pull)*.174;
}
export function netRig(s){
  const land=s.phase==='land',held=land?s.netter:s.spot,assist=land&&s.helper!==s.angler;
  const reach=land?smooth(s.t/.202):0,lift=land?smooth((s.t-.129)/.685):0;
  const yaw=land?held.yaw:s.yaw;
  const base=offset(held,yaw,assist?.069:-.211,assist?.293:.462,(held.boat?.771:1.003)+lift*.134);
  const length=(s.fish?.length||20)*.01;
  const size=clamp((length+.203)/.655,.847,1.751);
  const swim=s.phase==='swim',pitch=swim?netPitch(s.t):0;
  const bowl=clamp(.345-length*.245,.204,.319);
  const center=swim?offset(releaseBasket(s),yaw,0,0,bowl+pitch*.115):
    offset(s.lure,bearing(held,s.lure),-(1-reach)*.62*size,0,land?mix(.038,bowl,reach):.18);
  // Sweep the lip from underneath. A telescoping pole keeps both hands
  // close to the body, even when a fish is out past the rail.
  const heading=bearing(base,center),clip=offset(center,heading,0,-.426*Math.cos(pitch),-.426*Math.sin(pitch));
  const d=Math.max(.001,range(base,clip));
  const along=m=>({x:mix(base.x,clip.x,m/d),y:mix(base.y,clip.y,m/d),z:mix(base.z,clip.z,m/d)});
  const under=along(-.126),front=along(Math.min(.214,d*.68));
  return {base,front,under,heading,clip,center,size,assist,yaw,pitch};
}
