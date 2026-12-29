import {range,rng,shuffled,hash} from './math.js';
import {probeRoute,surveySegment,finishPlan} from './field-access.js';
import {v3} from './kit.js';
import {success,fail} from './net.js';
import {loan} from './trip-fight.js';
import {WEAPON_BY_ID} from '../data.js';

// Some seeds have a native experimental cabinet, some have a pact seal,
// some have neither. The mobile alternatives are low field kits, clear of
// route entrances and facing an open, player-sized patch of floor.
const stationLabels=['Dispatch receiver','Auxiliary circuit','Service relay'];
const loans=['Rewind','Hijacker','PatientZero','Blade','Plasma','GravityBreaker','Railstorm','RealityFracture'];
const orders=[[2,0,1],[1,2,0],[0,2,1],[1,0,2],[2,1,0]];
export const sockets=i=>orders[i.code%orders.length];
export const loanKey=i=>i.panelKind===10?i.stock%2?'Hijacker':'Rewind':loans[(i.code>>>6)%loans.length];
export const loanName=i=>WEAPON_BY_ID[loanKey(i)].name;
export function markLockers(world,seed){
  for(const i of world.interactables){
    if(i.panelKind!==10)continue;
    i.type='locker';i.label='Test circuit';
    i.code=hash(seed+'/'+i.id);i.wires=0;i.cost=0;
  }
}

function* place(world,room,occupied,random,attempts){
  const floor=world.physics;
  for(let j=0;j<attempts;j++){
    yield;
    const x=room.x+(random()-.5)*Math.min(room.w-2.6,19);
    const z=room.z+(random()-.5)*Math.min(room.d-2.6,19);
    const y=world.groundY(x,z,room.y,world.venue==='Nature'?4:1);
    if(!Number.isFinite(y)||Math.abs(y-room.y)>4||floor._blocked(x,z,y,.73,1.87,false))continue;
    const p=v3(x,y,z);
    if(world.roomAt(p)?.id!==room.id||floor._passageAt(p)||range(world.spawn,p)<10)continue;
    if(world.interactables.some(i=>range(i.pos,p)<2.85)||occupied.some(i=>range(i.pos,p)<4.6))continue;
    const approach=random()*Math.PI*2;
    for(let k=0;k<8;k++){
      const angle=approach+k*Math.PI/4,forward=v3(Math.sin(angle),0,Math.cos(angle));
      const q=p.clone().addScaledVector(forward,1.32);
      q.y=world.groundY(q.x,q.z,y,.45);
      if(!Number.isFinite(q.y)||Math.abs(q.y-y)>.36||floor._blocked(q.x,q.z,q.y,.38,1.82,false))continue;
      if(world.roomAt(q)?.id!==room.id||floor._passageAt(q))continue;
      let flat=true;
      for(const [dx,dz] of [[.52,0],[-.52,0],[0,.52],[0,-.52]]){
        if(!(Math.abs(world.groundY(x+dx,z+dz,y)-y)<.127)){flat=false;break;}
      }
      if(!flat)break;
      // Some snowy rocks rise only the height of a boot. Check the sides
      // of the shallow case too, below the walker's step clearance.
      const o=v3(x,y+.15,z);
      const across=v3(forward.z,0,-forward.x);
      if(world.raycastDistance(o,across,.68)<.68||world.raycastDistance(o,across.negate(),.68)<.68)continue;
      const target=v3(x,y+.43,z),eye=q.clone();eye.y+=1.54;
      const delta=target.clone().sub(eye),d=delta.length();
      if(world.raycastDistance(eye,delta.normalize(),d)<d-.045)continue;
      if(!(yield* surveySegment(world,p,q)))continue;
      if(!(yield* probeRoute(world,room.id,p)))break;
      return {pos:p,stationPosition:p,forward,usePosition:target,approach:q,roomId:room.id};
    }
  }
}

export function fieldKits(world,seed,spots){
  return finishPlan(planKits(world,seed,spots));
}
export function* planKits(world,seed,spots){
  const all=world.interactables;
  const wants=[];
  if(!all.some(i=>i.type==='locker'))wants.push({type:'locker',label:'Test circuit',wires:0});
  if(!all.some(i=>i.type==='curse'))wants.push({type:'curse',label:'Pact seal'});
  for(let k=0;k<3;k++)if(!all.some(i=>i.type==='quest'&&i.questIndex===k))
    wants.push({type:'quest',label:stationLabels[k],questIndex:k});
  if(!wants.length)return [];
  const random=rng(seed+'/emergency kits'),occupied=[...spots],result=[];
  const rooms=shuffled(world.rooms.filter(r=>r.id!==world.startingRoom&&r.w>3.1&&r.d>3.1&&
    (!world.metroPlan||r.metroKind==='hall')),random);
  // Keep the first discovery on a walkable route out of the initial area.
  // Break ties with the seeded order, never the device's random generator.
  rooms.sort((a,b)=>Math.floor(range(world.spawn,a.center)/38)-Math.floor(range(world.spawn,b.center)/38));
  for(const info of wants){
    for(const room of rooms){
      if(result.some(i=>i.roomId===room.id))continue;
      yield;
      const point=yield* place(world,room,occupied,random,33);
      if(!point)continue;
      const id='kit/'+info.type+(info.questIndex??'');
      const item={...info,...point,id,code:hash(world.venue+'/'+seed+'/'+id),portable:true};
      occupied.push(item);result.push(item);break;
    }
  }
  return result;
}

export function lockerPrompt(i,m){
  if(m.t.borrowed?.includes(i.id))return 'Prototype collected';
  if(i.wires===7)return 'Borrow '+loanName(i);
  return 'Repair test circuit';
}

// Check the two endpoints on the host. Multiple people may fit separate
// leads at once, but the final connection never grants a gun by itself.
export function connectLocker(site,i,m,data){
  const r=site.run,t=m.t;
  if(data.borrow===true){
    if(i.wires!==7)return fail('Connect all three leads');
    if(t.borrowed?.includes(i.id))return fail('Already collected');
    if(m.swing>m.time||m.aidUntil>m.time||m.grenading>m.time)return fail('Finish with your hands first');
    if(!loan(m,loanKey(i)))return fail('Prototype unavailable');
    (t.borrowed??=[]).push(i.id);
    r.signal({kind:'sfx',s:'Upgrade'},m.id);
    r.message(loanName(i)+' · On loan this trip',m.id);
    return success();
  }
  const {lead,socket}=data;
  if(!Number.isInteger(lead)||lead<0||lead>2||!Number.isInteger(socket)||socket<0||socket>2||sockets(i)[socket]!==lead)return fail('Match the symbols');
  const mask=1<<lead;
  if(i.wires&mask)return success();
  i.wires|=mask;
  if(i.panelKind===10){
    const s=site.equip.state(i);
    s.setting=Number(!!(i.wires&1))+Number(!!(i.wires&2))+Number(!!(i.wires&4));
    s.active=i.wires===7;s.started=r.time;
  }
  r.signal({kind:'sound3',s:i.wires===7?'drawer':'clank',p:i.pos,pitch:1.36});
  return success();
}
export function writeLockers(site){
  return site.lockers?.map(i=>i.wires);
}
export function readLockers(site,state){
  if(!state||!site.lockers)return;
  for(const [k,i] of site.lockers.entries())i.wires=state[k]||0;
}
