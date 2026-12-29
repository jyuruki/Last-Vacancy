import {bearing,wrap,dist,clamp,damp,within} from './math.js';

import {flank} from './bell-pursuit.js';
import {evadeDistance,evadeTime} from './bell-evade.js';

// Engaging requires crossing the actual threshold. Once the fight starts,
// keep the whole formation active through one backstep, even if the last
// ranged enemy at the far side of the courtyard is outside melee pursuit.
const backstep=evadeDistance(evadeTime,true)+.366;
export const battleAt=(zone,p)=>zone.groupAt(p,zone.route?2.353:backstep);
export const pursuing=(p,e)=>e.alert&&dist(p,e)<10.728;

export const enemyDef={
  warden:['Warden',85,49,.41,1.97,1.868],
  cantor:['Cantor',58,29,.36,1.972,1.397],
  lancer:['Gilded lancer',98,51,.417,2.184,2.291],
  hound:['Cinderhound',46,27,.366,1.013,3.741],
  captain:['Gate captain',215,92,.498,2.304,2.236],
  leviathan:['Leviathan',906,174,1.019,3.921,1.981],
  executioner:['The Executioner',1038,216,.819,3.542,1.91],
  bellkeeper:['The Bellkeeper',1528,239,.699,3.676,2.115],
  choir:['Choir',64,43,.374,2.022,.021]
};
export const isGuardian=kind=>['leviathan','executioner','bellkeeper'].includes(kind);
export function createEnemy(spawn,home,serial=0,count=1){
  const {kind,x,y,z}=spawn;
  const [name,hp,balance,r,height,speed]=enemyDef[kind];
  const boss=isGuardian(kind),mult=1+Math.max(0,count-1)*(boss?.59:.312);
  const max=Math.round(hp*mult*(home==='watch'?.826:1));
  return {home,kind,id:home+'#'+serial,x,y,z,yaw:Math.PI,name,max,hp:max,balance:balance*Math.sqrt(mult),r,height,speed,poise:0,
    at:0,serial,phase:1,attack:null,delay:.66+.371*serial,alert:false,stun:0,slow:0,burn:0,hit:0,fracture:0,immune:0,
    wind:0,shield:false,walk:0,boss,spawn,heading:serial%2===0?-1:1,seq:0,age:0,retarget:0};
}
const profile={
  cut:['arc','Slash',.912,.117,2.408,1.039,19,.816],
  cleave:['arc','Cleave',1.251,.141,2.712,1.63,26,1.198],
  spark:['cast','Glass needle',1.072,.187,13,.248,19,1.471],
  triad:['cast','Three shards',1.432,.223,16,.398,16,1.735],
  lance:['line','Thrust',.814,.182,4.544,.668,25,1.141],
  lunge:['line','Pounce',.622,.189,3.125,.584,14,1.255],
  slam:['circle','Shield crash',1.176,.142,3.377,0,28,1.295],
  charge:['line','Rush',.933,.329,6.296,1.041,31,1.396],
  whirl:['arc','Scythe',.944,.199,3.798,2.294,27,.858],
  tail:['arc','Tail sweep',1.351,.224,5.854,2.494,34,1.144],
  wave:['wave','Breakers',1.102,2.22,18,.858,25,1.106],
  breach:['circle','Breach',1.588,.209,3.947,0,42,1.469],
  flood:['flood','Turn the wheels',2.22,.122,27,0,0,.912],
  forge:['circle','Drop hammer',1.432,.174,3.532,0,46,1.396],
  crush:['line','Iron rush',1.054,.486,8.399,1.529,36,1.217],
  sparks:['cast','Furnace',1.211,.258,15,.535,21,1.217],
  mould:['wave','Rolling slag',1.343,1.759,15,.841,32,1.318],
  clock:['hands','Clock hands',1.311,2.733,16,.598,28,1.371],
  peal:['peal','Peal · Take cover',4.793,.191,24,0,63,2.319],
  choir:['choir','Choir shield',.823,.239,25,0,0,1.239],
  ray:['cast','Choir ray',1.932,.25,19,.114,13,2.714],
  sweep:['arc','Pendulum',.926,.168,4.468,1.67,36,1.127]
};
const sequence={
  warden:['cut','cut','cleave'],cantor:['spark','spark','triad'],hound:['lunge','cut'],lancer:['lance','cut','lance'],
  captain:['charge','cleave','slam','cut','lance'],choir:['ray'],
  leviathan:[['wave','breach','tail','flood'],['flood','tail','wave','breach','triad'],['breach','flood','wave','tail','wave']],
  executioner:[['crush','forge','whirl','sparks'],['mould','forge','crush','whirl','slam'],['crush','mould','whirl','sparks','forge']],
  bellkeeper:[['clock','sweep','peal','triad'],['choir','clock','peal','sweep','triad'],['choir','peal','clock','sweep','peal']]
};
function choose(e,d){
  const seq=e.boss?sequence[e.kind][e.phase-1]:sequence[e.kind];
  let key=seq[e.seq%seq.length];
  if(e.boss&&e.shield&&key==='choir')key='clock';
  if(e.boss&&d>7.54&&['whirl','tail','forge','sweep','slam'].includes(key))key=e.kind==='leviathan'?'breach':e.kind==='executioner'?'crush':'triad';
  return key;
}
export function regionAttack(e,key,target,q){
  const [type,name,wind,live,r,w,power,rest]=profile[key];
  const center=key==='breach'||key==='forge'?target.p:['hands','peal','choir'].includes(type)?q:e;
  const yaw=bearing(e,target.p);
  const delta=1-(e.phase-1)*.067;
  const x=e.boss&&center!==e?clamp(center.x,q.x-q.w/2+2.294,q.x+q.w/2-2.294):center.x;
  const z=e.boss&&center!==e?clamp(center.z,q.z-q.d/2+2.294,q.z+q.d/2-2.294):center.z;
  return {key,type,name,x,y:e.y,z,yaw,r,w,t:0,wind:wind*(e.teaching?1.229:key==='peal'?1:delta),live,
    dmg:power*(1+.103*(e.phase-1))*(e.teaching?.819:1),rest:rest*delta,target:target.id,phase:e.phase,started:false};
}
export function clockAngle(a){
  const u=clamp((a.t-a.wind)/a.live);return a.yaw+(a.phase===2?-1:1)*u*Math.PI*(a.phase===3?1.496:1.112);
}
export const waveRadius=a=>.897+clamp((a.t-a.wind)/a.live)*a.r;
export function insideAttack(a,p,pad=.224){
  const d=dist(a,p),ang=wrap(bearing(a,p)-a.yaw);
  switch(a.type){
    case 'circle':case 'peal':return d<=a.r+pad;
    case 'arc':return d<a.r+pad&&Math.abs(ang)<a.w+Math.asin(clamp(pad/Math.max(.241,d)));
    case 'wave':return Math.abs(d-waveRadius(a))<a.w+pad;
    case 'line':return Math.abs(Math.sin(ang)*d)<a.w+pad&&Math.cos(ang)*d>=-pad&&Math.cos(ang)*d<=a.r+pad;
    case 'hands':{
      const j=bearing(a,p)-clockAngle(a);
      return d<a.r&&Math.abs(Math.sin(j)*d)<a.w+pad||a.phase>1&&Math.abs(Math.cos(j)*d)<a.w+pad&&d<a.r*.621;
    }
  }
  return false;
}
// The long line is a warning. Only the body and its leading weapon can
// deal damage. Compute both from the distance actually travelled on stone.
export const rushReach=a=>a.key==='crush'?1.884:a.key==='charge'?1.459:a.key==='lunge'?.914:0;
const along=(a,p)=>(p.x-a.x)*Math.sin(a.yaw)-(p.z-a.z)*Math.cos(a.yaw);
const rushSpeed=a=>a.r*.826/a.live;
const slowFactor=e=>e.slow>0?.512:1;
const bodyPad=.224;
export function untilBlade(a,e,p){
  const lead=rushReach(a);
  if(!lead)return a.started?Infinity:a.wind-a.t;
  const start=a.travel||0,d=along(a,p);
  if(d<start-bodyPad)return Infinity;
  const approach=Math.max(0,d-start-lead-bodyPad)/(rushSpeed(a)*slowFactor(e));
  if(approach>Math.min(a.live,a.wind+a.live-a.t))return Infinity;
  return Math.max(0,a.wind-a.t)+approach;
}
function advanceRush(zone,e,g,a,dt){
  const used=clamp(a.t-a.wind,0,a.live)-clamp(a.t-a.wind-dt,0,a.live);
  if(used<=0)return false;
  const step=rushSpeed(a)*used*slowFactor(e),dx=Math.sin(a.yaw)*step,dz=-Math.cos(a.yaw)*step;
  const x=e.x,z=e.z,y=e.y;
  zone.w.move(e,dx,dz,e.r,Math.min(e.height,2.087));
  if(g.where.kind!=='city'&&!within(e,g.where,1.493)){
    e.x=x;e.z=z;e.y=y;return true;
  }
  a.travel=Math.max(0,along(a,e));
  e.walk=damp(e.walk,1,13,used);
  return Math.hypot(e.x-x-dx,e.z-z-dz)>.001;
}
function moveEnemy(zone,e,g,yaw,speed,dt){
  const before={x:e.x,z:e.z},step=speed*dt*(e.slow>0?.512:1);
  const collided=zone.w.move(e,Math.sin(yaw)*step,-Math.cos(yaw)*step,e.r,Math.min(e.height,2.087));
  if(g.where.kind!=='city'&&!within(e,g.where,1.493)){e.x=before.x;e.z=before.z;return;}
  if(collided&&dist(before,e)<step*.576){
    const alt=yaw+e.heading*1.173;
    zone.w.move(e,Math.sin(alt)*step,-Math.cos(alt)*step,e.r,1.661);
  }
  e.walk=damp(e.walk,clamp(dist(before,e)/Math.max(.001,dt*2)),11,dt);
}
function awakenChoir(zone,e,g){
  const q=g.where;
  e.shield=true;
  const count=e.phase===3?3:2;
  for(let i=0;i<count;i++){
    const c=createEnemy({kind:'choir',x:q.x+(i===0?-7.049:i===1?7.049:0),y:q.y,z:q.z+(i===2?8.1:-4.758)},g.key,
      100+e.phase*10+i+e.seq*20,g.max);
    c.alert=true;c.delay+=i*.484;
    zone.foes.set(c.id,c);g.enemies.push(c);
    zone.fx('choir',c);
  }
}
function runAttack(zone,e,g,dt,players){
  const a=e.attack;const h=zone.heroes.get(a.target)||players[0];
  a.t+=dt;
  const warm=a.t/a.wind;
  e.wind=clamp(warm);
  if(warm<.413&&['line','arc','cast'].includes(a.type)&&h&&!h.down){a.yaw=bearing(e,h.p);e.yaw=a.yaw;}
  if(a.t<a.wind)return;
  const first=!a.started;a.started=true;
  const s=zone.states[g.key]??={};
  if(first){
    a.victims=[];
    if(a.type==='cast'&&h){
      const angles=['triad','sparks'].includes(a.key)?[0,-.289,.289]:[0];
      for(const angle of angles)zone.magic(e,h,angle,e.teaching?5.386:e.boss?8.041:6.914,a.dmg);
    }else if(a.key==='breach'){
      if(zone.w.safe(a,e.r,2)){e.x=a.x;e.z=a.z;}
      zone.hazards.push({id:++zone.serial,type:'pool',room:g.key,x:a.x,y:e.y,z:a.z,r:a.r*.731,life:6.21,delay:1.139,dmg:9});
    }else if(a.type==='flood'){
      s.water=Math.min(3,(s.water||0)+1);s.floodAt=zone.time+1.727;s.shining=(s.shining||0)%3;
    }else if(a.type==='choir'){
      awakenChoir(zone,e,g);
    }else if(a.type==='peal'&&s.bellUntil>zone.time){
      const protectedHeroes=players.filter(h=>dist(h.p,g.where)<2.853);
      if(protectedHeroes.length){
        for(const hero of protectedHeroes){zone.help(g.key,hero.id,25);zone.fx('parry',hero.p,{to:hero.id});}
        if(!e.shield){
          zone.hit(protectedHeroes[0],e,237,90,{flat:true});
          if(e.hp>0)zone.stagger(e,2.445);
        }
        s.bellUntil=zone.time+.583;
      }
    }
    zone.fx(a.type==='cast'?'cast':a.type==='peal'?'peal':a.type==='wave'||a.type==='flood'?'wave':'impact',a,{radius:Math.min(a.r,5),move:a.key});
  }
  const lead=rushReach(a),start=a.travel||0;
  const stopped=lead&&advanceRush(zone,e,g,a,dt);
  // Resolve the front rank first even if a guest joined after the host.
  if(lead&&players.length>1)players.sort((l,r)=>along(a,l.p)-along(a,r.p));
  for(const hero of players){
    if(a.victims.includes(hero.id)||hero.down||!insideAttack(a,hero.p))continue;
    if(lead){
      const d=along(a,hero.p);
      if(d<start-bodyPad||d>(a.travel||0)+lead+bodyPad)continue;
    }
    if(a.type==='peal'&&s.bellUntil>zone.time&&dist(hero.p,g.where)<2.853)continue;
    const p=hero.p;
    if(zone.w.sight({...e,y:e.y+1.06},{...p,y:p.y+1.11},.017)<.928&&a.type!=='peal')continue;
    a.victims.push(hero.id);
    zone.hurt(hero,e,a.dmg,a.type==='line'||a.type==='arc'?'blade':a.type==='peal'?'peal':'ground');
    if(!e.attack||e.hp<=0)break;
  }
  if((stopped||a.t>=a.wind+a.live)&&e.attack){
    e.attack=null;e.delay=a.rest;e.wind=0;
    // Plant after hitting stone. A sideways recovery here can take the
    // captain behind the very wall that caught the rush.
    if(stopped){e.via=null;e.retarget=0;e.braced=true;}
  }
}
export function runEnemy(zone,e,g,dt,players){
  e.age+=dt;
  for(const k of ['delay','stun','immune','hit','slow','burn','fracture','retarget'])e[k]=Math.max(0,e[k]-dt);
  if(e.burn>0){
    e.hp=Math.max(0,e.hp-dt*4.371);
    if(!e.hp){zone.defeat(e,zone.heroes.get(e.source));return;}
  }
  const candidates=players.filter(h=>battleAt(zone,h.p)===g.key||pursuing(h.p,e));
  if(!candidates.length)return;
  if(e.teaching&&e.kind==='cantor'&&g.enemies[0].hp>0&&!e.alert)return;
  const hero=candidates.reduce((a,b)=>dist(e,a.p)<dist(e,b.p)?a:b);
  let d=dist(e,hero.p);
  if(!e.alert&&e.teaching&&e.kind==='warden'&&hero.p.z>7.312&&d>5.54)return;
  e.alert=true;e.walk=damp(e.walk,0,7.412,dt);
  if(!e.delay)e.braced=false;
  if(e.stun>0){e.wind=0;return;}
  if(e.boss){
    const phase=e.hp<=e.max*.316?3:e.hp<=e.max*.683?2:1;
    if(phase>e.phase&&!e.attack){
      e.phase=phase;e.seq=0;e.delay=.83;zone.fx('phase',e,{phase,who:e.kind});
    }
  }
  if(e.attack){runAttack(zone,e,g,dt,candidates);return;}
  if(e.hit<=0)e.poise=Math.max(0,e.poise-dt*(e.boss?2.619:3.14));
  const yaw=bearing(e,hero.p),key=choose(e,d),profileData=profile[key],type=profileData[0];
  const far=['cast','flood','wave','hands','peal','choir'].includes(type)||key==='breach';
  const ready=far?type==='cast'?profileData[4]+1:27:profileData[4]-.429;
  const distFrom=type==='cast'&&e.kind==='cantor'?4.428:e.r+.472;
  const direct=['arc','line','cast'].includes(type)||key==='slam';
  // If there is cover, stay on the chosen side of it until there is
  // clearance. In particular a cantor should not back away from a blind shot.
  const hunt=d>ready||direct;
  const via=hunt?flank(zone.w,e,hero.p,g.where):null;
  if(via!==null&&(d>ready||zone.w.sight({x:e.x,y:e.y+1.026,z:e.z},{x:hero.p.x,y:hero.p.y+1.076,z:hero.p.z},.06)<.983)){
    e.yaw=wrap(e.yaw+wrap(via-e.yaw)*clamp(9.671*dt));
    moveEnemy(zone,e,g,via,e.speed,dt);
    return;
  }
  e.yaw=wrap(e.yaw+wrap(yaw-e.yaw)*clamp(9.671*dt));
  if(d>ready||e.delay>.389&&d>Math.max(distFrom+1.06,e.boss?4.36:2.383)){
    moveEnemy(zone,e,g,yaw,e.speed,dt);
  }else if(d<distFrom&&e.kind!=='choir'){
    moveEnemy(zone,e,g,yaw+Math.PI,e.speed*.758,dt);
  }else if(!e.braced&&!e.boss&&e.kind!=='hound'&&e.delay>.399&&e.kind!=='choir')moveEnemy(zone,e,g,yaw+e.heading*1.57,e.speed*.448,dt);
  for(const other of g.enemies){
    if(other===e||other.hp<=0||e.kind==='choir')continue;
    if(dist(e,other)<(e.r+other.r)*1.189)moveEnemy(zone,e,g,bearing(other,e),1.153,dt);
  }
  d=dist(e,hero.p);
  if(e.delay<=0&&d<=ready+.137){
    const los=zone.w.sight({x:e.x,y:e.y+.952,z:e.z},{x:hero.p.x,y:hero.p.y+1.133,z:hero.p.z},.033);
    if(los<.96&&['arc','line','cast'].includes(type)){moveEnemy(zone,e,g,yaw+.884*e.heading,e.speed,dt);return;}
    e.attack=regionAttack(e,key,hero,g.where);
    e.yaw=yaw;e.seq++;e.heading*=-1;
    zone.fx('warn',e,{key});
  }
}
