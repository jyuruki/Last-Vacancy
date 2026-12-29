import {WEAPON_BY_ID} from '../data.js';
import {clamp,rng,id} from './math.js';
import {level} from './save.js';

export const colours=[
  {name:'Sundown',wall:'#672e35',trim:'#875741',stripe:'#dfa952',glow:'#ffa570'},
  {name:'Lagoon',wall:'#184750',trim:'#2b716d',stripe:'#e0bf85',glow:'#80fbea'},
  {name:'Night shift',wall:'#363655',trim:'#59547e',stripe:'#d7bfd4',glow:'#ee99ab'},
  {name:'Quarantine',wall:'#283442',trim:'#535f65',stripe:'#efaa3c',glow:'#fabe44'}
];
export function lodge(s){
  const trim=s.lv.trim;
  const open=level(s)>=3;
  return {trim:Number.isInteger(trim)&&colours[trim]&&(trim!==3||open)?trim:0,open};
}
export const lanes=Array.from({length:4},(_,i)=>({x:-8.35+i*2.2,y:0,z:-10.91,seat:i}));
export const length=36,rails=6;
export const railX=i=>-5.05+(i-2.5)*1.51;
export const railZ=i=>-16.21-(i%3)*1.88;
export function newDrill(seed=id()){
  return {seed,t:-3,count:0,score:0,picks:[],players:[],next:0};
}
export function joinDrill(d,who,lane,key){
  if(d.t>=length||!Number.isInteger(lane)||!lanes[lane]||!Object.hasOwn(WEAPON_BY_ID,key))return;
  const old=d.players.find(p=>p.id===who);
  if(old?.active||d.players.some(q=>q.lane===lane&&q.active))return;
  const a=old||{id:who,score:0,hits:0,bad:0,crit:0,shots:0,chain:0,peak:0};
  const ammo=WEAPON_BY_ID[key];
  if(old&&a.key!==key)return;
  Object.assign(a,{active:true,lane,key});
  if(!old){
    Object.assign(a,{mag:ammo.magazine,shotAt:-8,reloadUntil:0,reloadStart:0,nextShot:0});
    d.players.push(a);
  }
  return a;
}
function pop(d){
  const n=d.count++,random=rng(d.seed+'-'+n),pressure=clamp(d.t/length);
  const people=d.players.filter(a=>a.active).length;
  const free=[];
  for(let i=0;i<rails;i++)if(!d.picks.some(o=>o.slot===i))free.push(i);
  if(!free.length){d.next=d.t+.109;return;}
  const slot=free[Math.floor(random()*free.length)];
  const born=d.t,stay=3.08-.96*pressure+random()*.49;
  const shield=n>1&&n%5===Math.floor(random()*2)+2&&d.picks.some(o=>!o.shield&&o.hit==null);
  d.picks.push({n,slot,shield,born,end:born+stay,direction:random()>.5?1:-1,speed:1.09+pressure*2+random()*.66});
  d.next=d.t+Math.max(.29,(1.24-.5*pressure)*(.89+.18*random())/Math.max(1,people*.819));
}
export function stepDrill(d,dt){
  if(d.t>=length)return false;
  d.t=Math.min(length,d.t+dt);
  for(const a of d.players)if(a.reloadUntil>0&&d.t>=a.reloadUntil){
    a.reloadUntil=0;a.mag=WEAPON_BY_ID[a.key].magazine;
  }
  d.picks=d.picks.filter(o=>d.t<Math.min(o.end,(o.hit??Infinity)+.35));
  if(d.t>=length)return true;
  if(d.t>=d.next)pop(d);
  return false;
}
export function targetPose(o,t){
  const age=t-o.born;
  const appear=clamp(age/.178),rise=1-(1-appear)**3;
  const fall=o.hit==null?clamp(1-(o.end-t)/.25):clamp((t-o.hit)/.274);
  return {x:railX(o.slot)+o.direction*Math.sin(age*o.speed)*.401,z:railZ(o.slot),
    y:.08+.153*Math.cos(age*o.speed*1.57),tilt:-(1-rise+rise*fall*fall)*1.56,
    ready:age>=.142&&t<o.end-.14&&o.hit==null};
}
// Evaluate the exact visible target time for a short round trip to the host.
// Intersections use the card's local plane, including its moving pivot.
export function sightTarget(d,station,yaw,pitch,at=d.t,pad=0){
  if(at<0||at>=length||!Number.isFinite(yaw)||!Number.isFinite(pitch)||Math.cos(yaw)<.1)return null;
  const eye=1.59,dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=-Math.cos(yaw)*Math.cos(pitch);
  let closest=null,distance=Infinity;
  for(const o of d.picks){
    const pos=targetPose(o,at);
    if(!pos.ready)continue;
    const c=Math.cos(pos.tilt),s=Math.sin(pos.tilt),dot=dz*c-dy*s;
    if(dot>-.02)continue;
    const travel=((pos.z-station.z)*c-(pos.y-eye)*s)/dot;
    if(travel<=0||travel>distance)continue;
    const x=station.x+dx*travel-pos.x,y=(eye+dy*travel-pos.y)*c+(station.z+dz*travel-pos.z)*s;
    const head=Math.hypot(x,y-1.886)<.247+pad;
    if(!head&&(y<.704-pad||y>1.663+pad||Math.abs(x)>.416+pad))continue;
    const gold=head||Math.hypot(x,y-1.207)<.175;
    closest={o,x,y,gold};distance=travel;
  }
  return closest;
}
export function reloadDrill(d,a){
  const model=WEAPON_BY_ID[a.key];
  if(!a.active||d.t<0||d.t>=length||a.reloadUntil||a.mag>=model.magazine)return false;
  a.reloadStart=d.t;a.reloadUntil=d.t+model.reload;return true;
}
export function fireDrill(d,a,yaw,pitch,time=d.t){
  if(!a.active||d.t<0||d.t>=length||a.reloadUntil||a.nextShot>d.t+.007||!a.mag)return;
  if(![yaw,pitch,time].every(Number.isFinite)||Math.abs(pitch)>1.5)return;
  const at=clamp(time,Math.max(0,d.t-.212),d.t);
  const model=WEAPON_BY_ID[a.key];
  const hit=sightTarget(d,lanes[a.lane],yaw,pitch,at);
  a.shots++;a.mag--;a.shotAt=d.t;a.nextShot=d.t+model.interval;
  if(!hit){a.chain=0;return {miss:true};}
  const {o,gold,x,y}=hit;
  o.hit=d.t;o.mark=[x,y];o.who=a.lane;
  const before=a.score;
  if(o.shield){
    a.bad++;a.chain=0;a.score=Math.max(0,before-80);
  }else{
    a.hits++;a.chain++;a.peak=Math.max(a.peak,a.chain);
    if(gold)a.crit++;
    a.score+=(gold?100:60)*(1+Math.min(3,Math.floor(a.chain/5)));
  }
  d.score+=a.score-before;
  return {slot:o.slot,shield:o.shield,gold,score:a.score-before,chain:a.chain};
}
export function recordDrill(s,r){
  if(!Object.hasOwn(WEAPON_BY_ID,r.key)||![r.hits,r.crit,r.bad,r.peak,r.shots,r.score,r.team].every(n=>Number.isInteger(n)&&n>=0&&n<1e6)||
    !r.shots||r.crit>r.hits||r.hits+r.bad>r.shots||r.peak>r.hits||r.score>r.team)return false;
  const stats=s.lv.range??={rounds:0,best:0,team:0,chain:0,weapons:{}};
  stats.rounds++;stats.best=Math.max(stats.best,r.score);stats.team=Math.max(stats.team,r.team);
  stats.chain=Math.max(stats.chain,r.peak);stats.weapons[r.key]=Math.max(stats.weapons[r.key]||0,r.score);
  stats.last={key:r.key,hits:r.hits,crit:r.crit,bad:r.bad,peak:r.peak,shots:r.shots,score:r.score,team:r.team};
  return true;
}
