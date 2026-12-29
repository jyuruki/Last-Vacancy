import {range} from './math.js';
import {readInjury} from './limbs.js';
import {liveRay} from './trip-fight.js';

const up=(p,dy)=>{const q=p.clone();q.y+=dy;return q;};
function sees(world,a,b){
  const v=b.clone().sub(a),len=v.length();
  return len<.12||world.raycastDistance(a,v.normalize(),len)>=len-.074;
}
const body=e=>up(e.position,e.crawl?.42:1.1);
const eye=m=>up(m.position,m.crouching?.97:1.44);
export const huntLabel=spot=>spot.guardian?'Guardian':'Sentry';
export const huntReward=spot=>spot.guardian?'$205 + core':'$32 + tissue';

// A returning hunter is taken out of the director entirely while asleep.
// Preserve the original spawn's strength and body across waves and joins.
function sleep(site,spot,e){
  spot.rest={};
  for(const key of ['residentId','wave','ordinal','health','maxHealth','speed','attackDamage','tempo','injury','wounds','attackCount']){
    if(e[key]!=null)spot.rest[key]=e[key];
  }
  spot.ratio=e.health/e.maxHealth;
  site.run.director.remove(e);
  spot.mark=null;spot.active=false;
}
export function wakeBeacon(site,spot,m){
  const run=site.run,d=run.director,save=spot.rest;
  const e=d.spawn(spot.guardian?'carrier':'normal',spot.pos,{practice:true,
    wave:save?.wave??Math.max(2,d.wave),mutations:spot.guardian?['Armored']:[],
    residentId:save?.residentId,ordinal:save?.ordinal});
  if(!e)return;
  e.hunt=spot.index+1;e.name=huntLabel(spot);
  e.group.rotation.y=Math.atan2(m.position.x-e.position.x,m.position.z-e.position.z);
  if(save){
    const {injury,...stats}=save;
    Object.assign(e,stats);readInjury(d,e,injury,d.time-1);
  }else{
    e.health=e.maxHealth=(spot.guardian?859:258)*(1+.25*(run.members.size-1));
    e.speed=Math.min(e.speed*(spot.guardian?1.52:1.2),spot.guardian?3.96:3.53);
  }
  e.wakeUntil=run.time+.86;e.spawnDepth=.58;e.nextAttack=e.wakeUntil+.17;
  e.focus=m.id;e.decide=run.time+.55;
  spot.mark=e;spot.rest=null;spot.active=true;spot.ratio=e.health/e.maxHealth;
  spot.linger=run.time+3.2;
  run.signal({kind:'sound3',s:'growl',p:e.position.clone(),pitch:spot.guardian?.59:.8,volume:1.64});
  run.message(e.name+' awake · '+huntReward(spot),m.id);
  return e;
}

// A corner no longer freezes an incoming swing. Once awoken, a hunt
// follows the nearest exposed player within its territory and remembers
// them briefly. It breaks off if everyone leaves the area.
export function watchBeacon(site,spot){
  const {run,n}=site,e=spot.mark,now=run.time;
  if(!e){
    for(const a of run.members.values()){
      if(a.health>0&&range(a.position,spot.pos)<=10.04&&sees(n,eye(a),up(spot.pos,1.23))){
        wakeBeacon(site,spot,a);break;
      }
    }
    return;
  }
  if(!e.alive)return;
  spot.ratio=e.health/e.maxHealth;
  let visible=null,nearest=Infinity,inside=false,observed=false;
  for(const m of run.members.values()){
    if(m.health<=0)continue;
    const away=range(m.position,spot.pos),near=range(m.position,e.position);
    if(away<=18.5)inside=true;
    if(near>36&&away>18.5)continue;
    const sight=sees(n,eye(m),body(e));
    if(sight)observed=true;
    if(away>18.5||near>=nearest)continue;
    if(sight||away<10.04&&sees(n,eye(m),up(spot.pos,1.23))){
      visible=m;nearest=near;
    }
  }
  if(visible){
    spot.linger=now+3.2;
    if(e.huntHome||e.focus!==visible.id&&e.attackAge<0){
      e.huntHome=null;e.focus=visible.id;e.nextPlan=0;e.path=[];
    }
    e.decide=spot.linger;
  }
  if(visible||inside&&now<spot.linger||e.launchVelocity||e.convertedUntil>now)return;
  if(!e.huntHome){
    e.huntHome=spot.pos;e.attackAge=-1;e.nextPlan=0;e.path=[];spot.returnAt=now;
  }
  // An unseen hunter can settle even after a player locked its route.
  // Never remove an enemy during damage over time or a close firefight.
  if(now-e.lastDamage<2||e.burnUntil>now)return;
  const home=range(e.position,spot.pos)<.52;
  if(home||!observed&&now-spot.returnAt>5.5)sleep(site,spot,e);
}

// The player's own sight controls the small health readout. Avoid an extra
// physics query for every actor every frame, especially on the city map.
export function scanBeacons(site){
  const {run,n}=site,m=run.local;
  const ray=liveRay(m);let best=.92,focus=null;
  for(const spot of site.spots){
    if(spot.type!=='hunt'||spot.done||!n.rooms[spot.roomId]?.opened)continue;
    const e=spot.active?spot.mark:null;
    if(spot.active&&!e?.alive)continue;
    const p=e?body(e):up(spot.pos,.93),to=p.clone().sub(ray.origin);
    if(to.lengthSq()>(e?25:16)**2)continue;
    const dot=to.normalize().dot(ray.direction);
    if(dot<best||!sees(n,ray.origin,p))continue;
    best=dot;focus=spot;
  }
  return focus;
}
