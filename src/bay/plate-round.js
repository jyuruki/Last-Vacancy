import {Ray,Vector3} from 'three';
import {WEAPON_BY_ID} from '../data.js';
import {EYE} from './space.js';
import {place} from './geography.js';
import {within,dist} from './math.js';
import {burstGap,triggerTime} from './weapon-notes.js';
import {plateContact,plateCenters,firingLine} from './plate-rack.js';

export const westBack=-5.36;
export const officeBack=9.051;
const lanes={
  town:{x:place.west.x,z:place.west.z+westBack,yaw:0},
  motel:{x:officeBack,z:0,yaw:Math.PI/2}
};
export function atRange(a){
  if(!a||a.away||a.seat||a.held||!Number.isFinite(a.y)||Math.abs(a.y)>.62)return false;
  if(a.space==='town')return within(a,place.west);
  return a.space==='motel'&&Math.abs(a.x)<7.4&&Math.abs(a.z)<6.67;
}
export function makeRound(a,key,ticket,now){
  if(!atRange(a)||typeof key!=='string'||!Object.hasOwn(WEAPON_BY_ID,key))return null;
  const {x,z,yaw}=lanes[a.space],line=firingLine(x,z,yaw);
  const c={who:a.id,name:a.name,space:a.space,key,ticket,line,yaw,
    previous:{x:a.x,y:a.y,z:a.z},centers:plateCenters(x,z,yaw),turn:0,
    ray:new Ray(new Vector3(line.x,line.y+EYE,line.z)),aim:false};
  return resetRound(c,now);
}
function resetRound(c,now){
  for(const p of c.centers)p.hit=false;
  return Object.assign(c,{turn:c.turn+1,opened:now,changed:now,first:null,wallStart:null,clear:false,
    mask:0,inner:0,hits:0,shots:0,mag:WEAPON_BY_ID[c.key].magazine,t:0,ready:0,burst:0,
    follow:0,refill:0,tracer:null,miss:0});
}
export function plateExpired(c,now){
  // A player reading a menu cannot block the shared counter indefinitely.
  if(c.clear)return now-c.changed>22;
  return c.first===null?now-c.changed>82:now-c.wallStart>55;
}
export function plateSeconds(c,now){
  if(c.first===null)return null;
  if(c.clear)return c.t-c.first;
  return Math.max(c.t-c.first,now-c.wallStart);
}
const validRay=d=>Array.isArray(d)&&d.length===3&&d.every(Number.isFinite)&&Math.abs(Math.hypot(...d)-1)<.0001;

// Reconstruct the shot from the fixed firing line. The remote never submits a
// target index, result, reward, or ammunition count. Time comes from the fixed
// step simulation with a bounded allowance for network transit and sampling.
export function plateInput(c,a,data,now){
  if(!c||!a||a.id!==c.who||a.away||a.space!==c.space||a.seat||dist(a,c.line)>.184||
    Math.abs(a.y-c.line.y)>.18||!data||data.ticket!==c.ticket||data.turn!==c.turn)return false;
  const {act,t,dir}=data,w=WEAPON_BY_ID[c.key];
  if(!Number.isFinite(t)||t<c.t||t>now-c.opened+1.1)return false;
  if(act==='again'){
    if(!c.clear&&(c.first===null||t-c.first<29.99||now-c.wallStart<28.9))return false;
    resetRound(c,now);return true;
  }
  if(c.clear||c.first!==null&&(t-c.first>=30||now-c.wallStart>31.1))return false;
  if(c.refill&&t+.0001<c.refill)return false;
  const rounds=c.refill?w.magazine:c.mag;
  if(act==='reload'){
    if(rounds===w.magazine)return false;
    c.refill=t+w.reload;c.burst=0;c.t=t;c.changed=now;return true;
  }
  if(act!=='fire'||!validRay(dir)||rounds<=0)return false;
  if(data.follow){
    if(!c.burst||t+.0001<c.follow)return false;
    c.burst--;
  }else{
    if(t+.00601<c.ready)return false;
    c.ready=t+triggerTime(w);c.burst=(w.burst||1)-1;
  }
  c.t=t;c.follow=t+burstGap;c.refill=0;c.mag=rounds-1;c.shots++;c.changed=now;
  c.ray.direction.fromArray(dir);
  const hit=plateContact(c,c.ray);
  if(!hit){c.tracer=dir.slice();c.miss=c.shots;return true;}
  c.first??=t;c.wallStart??=now;
  const bit=1<<hit.plate.index;
  hit.plate.hit=true;c.mask|=bit;c.hits++;
  if(hit.inner)c.inner|=bit;
  c.clear=c.hits===12;return true;
}
export function plateState(c,now){
  return {space:c.space,who:c.who,name:c.name,key:c.key,turn:c.turn,ticket:c.ticket,shots:c.shots,
    mask:c.mask,inner:c.inner,hits:c.hits,aim:c.aim,elapsed:plateSeconds(c,now),miss:c.miss,dir:c.tracer,
    refill:c.refill?Math.max(0,c.refill-c.t-(now-c.changed)):0};
}
