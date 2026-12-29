import {WEAPON_BY_ID} from '../data.js';
import {SURVIVOR as S} from '../player-native.js';
import {v3,box,lit,ring,blob,group,dispose} from './kit.js';
import {clamp,dist,range,offset,damp} from './math.js';
import {shootRound,reloadGun,spendSupply,emergency} from './survival-data.js';
import {rayFor} from './arsenal.js';
import {success,fail} from './net.js';
import {evolved,fused,paceScale} from './chaos.js';

import {triggerTime,burstGap} from './weapon-notes.js';
import {useField} from './field-power.js';
import {splitGlass} from './mirror-shot.js';
import {launchFrag,advanceFrag,fuse} from './frag-flight.js';
import {FieldEffects,rgb,trace,advanceTrace,markFlight,contactFX} from './field-effects.js';
import {tickField,chest,sightline} from './field-forces.js';
const xyz=a=>v3(a.x,a.y,a.z);
export const equipped=m=>m.t.guns[m.t.slot];
export const armed=m=>m.knife||m.swing>m.time?'Knife':equipped(m)?.id||'Pistol';
export const liveRay=m=>rayFor({...m.position,eye:m.crouching?S.crouchEye:S.eye,yaw:-m.yaw,pitch:m.pitch});
function sightTarget(run,m){
  const ray=liveRay(m);
  return run.director.raycast(ray.origin,ray.direction,37,false,.049)[0]?.enemy;
}
export function sampleAim(run){
  if(run.time<run.nextAuto)return;
  run.nextAuto=run.time+.068;
  const {local:m,g,time,director}=run;
  const check=g.opt.assist||g.opt.autoFire||director.enemies.some(e=>e.alive&&e.convertedUntil>time);
  const target=check&&!run.priming&&!m.transit?.riding?sightTarget(run,m):null;
  run.aimAlly=target?.convertedUntil>time?target:null;
  run.nearAim=!!target&&!run.aimAlly;
  if(g.opt.autoFire&&run.nearAim&&!m.knife&&m.inspect<=time)run.fire(true);
}
// A guest can be a snapshot behind the host. Guard both a fresh assisted
// press and one that reaches the end of the previous round's cooldown.
function staleAuto(run,m){
  return m.knife||m.inspect>m.time||sightTarget(run,m)?.convertedUntil>m.time;
}
export const life=m=>Math.max(25,((m.perks.has('Jug')?200:100)+16*(m.t.cards.heart||0)-12*(m.t.cards.glass||0))*(m.t.curse==='Glass Heart'?.65:1));
export const setPower=(m,flag)=>{m.power=m.t.powerOn=!!flag;};
export function setupMember(key,t,actor,director,chase){
  return {id:key,t,health:100,maxHealth:100,position:xyz(actor),velocity:v3(),forward:v3(0,0,-1),yaw:-actor.yaw,pitch:actor.pitch,
    time:0,vertical:0,grounded:true,invulnUntil:0,infiniteUntil:0,instaUntil:0,doubleUntil:0,slowUntil:0,
    lastHurt:-20,perks:new Set(t.perks),power:false,points:1e5,buffs:{},director,chaseScale:chase/1.3,
    nextShot:0,reloadUntil:0,reloadStart:0,swing:0,contact:0,autoReloadAt:0,inspect:0,knife:false,burst:0,sequence:0,
    armor:t.stock.vest?65:0,revive:0,grenading:0,aidUntil:0,fieldAt:0,familiar:0,cardDue:-1,
    shotAt:-10,respawn:0,meter:0,guarded:false,aim:false,shield:0,extraArmor:0};
}
export function loan(m,key){
  const spec=WEAPON_BY_ID[key];if(!spec)return false;
  const t=m.t;
  let index=t.guns.findIndex(a=>a.id===key);
  if(index===-1){
    index=t.guns.findIndex(w=>w.loan);
    if(index===-1)index=t.guns.length;
    t.guns[index]={id:key,capacity:spec.magazine,mag:spec.magazine,free:spec.magazine*4,paid:0,loan:true,tune:0,sight:'Iron'};
  }else t.guns[index].free+=spec.magazine*4;
  t.slot=index;m.knife=false;m.reloadUntil=m.burst=m.inspect=m.autoReloadAt=0;
  if(!t.guns[index].mag)reloadGun(t.guns[index]);
  if(!t.found.includes(key))t.found.push(key);return true;
}
function load(m){
  const gun=equipped(m),wep=WEAPON_BY_ID[gun.id];
  if(m.knife||m.time<m.swing||m.grenading>m.time||m.aidUntil>m.time||m.reloadUntil>m.time||gun.mag>=Math.min(gun.capacity,gun.free+gun.paid)||m.infiniteUntil>m.time)return false;
  m.reloadStart=m.time;
  m.reloadUntil=m.time+wep.reload*(m.t.curse==='Heavy Hand'?1.65:1)*(m.perks.has('Speed')?.57:1)/(1+gun.tune*.078+(m.t.cards.reload||0)*.107);
  if(fused(m.t.cards,'swift')&&m.velocity.lengthSq()>1)m.reloadUntil=m.time+(m.reloadUntil-m.time)*.75;
  m.seated=false;m.burst=m.inspect=m.autoReloadAt=0;return true;
}
export function arc(run,m,power,from,skip,count,span,freeze=false){
  const d=run.director,used=new Set([skip]);let src=from;
  while(count-->0){
    let next=null,best=span,to=null;
    for(const e of d.enemies){
      if(!e.alive||used.has(e)||e.convertedUntil>m.time)continue;
      const q=chest(e),n=range(src,q);
      if(n<best&&sightline(run,src,q)){next=e;best=n;to=q;}
    }
    if(!next)break;
    used.add(next);run.fx.beam(src,to,freeze?0xc3faff:0x66ddff,.19,.036);
    if(run.g.net.host)run.signal({kind:'arc',from:src,to,frost:freeze},null);
    d.damage(next,power,{attacker:m.id,weaponId:equipped(m).id,chainDepth:1,point:to});
    if(next.type!=='boss'){
      if(freeze)next.frozenUntil=m.time+2.3;
      d.stun(next,freeze?2.3:.315);
    }
    src=to;
  }
  return used.size-1;
}
// Check the actual segment from the point of impact to each body. A walkable
// capsule between feet is not a visibility test for a hit above a railing.
export function spill(run,p,r,amount,ctx,exclude){
  const d=run.director;
  let hits=0;
  for(const e of d.enemies){
    if(!e.alive||e===exclude||e.convertedUntil>run.time)continue;
    const point=chest(e);
    if(range(point,p)>r||!sightline(run,p,point))continue;
    if(d.damage(e,amount,{...ctx,chainDepth:1,point,headshot:false}).hit)hits++;
  }
  return hits;
}
function wonder(run,m,gun,point,e,damage,ctx,dir){
  const d=run.director,id=gun.id,t=gun.tune,f=run.fx;
  let hits=0;
  const blast=(r,amt)=>{hits+=spill(run,point,r,amt,ctx,e);};
  contactFX(f,id,point,gun.charge===0);
  if(id==='Blade'){
    if(e&&e.type!=='boss')d.stun(e,.77);
  }
  if(id==='Plasma'||id==='Horizon'){
    const big=id==='Horizon';blast((big?2.27:1.45)+.13*t,damage*.56);
  }
  if(id==='Relay'||id==='Railstorm')hits+=arc(run,m,damage*.57,point,e,2+t+(id==='Railstorm'?2:0),id==='Relay'?3.45:4.71);
  if(id==='Singularity')f.zone(m,'gravity',point,3.453+t*.32,2.46+t*.4,damage*.17,id);
  if(id==='Architect')f.zone(m,'barrier',point,1.889+t*.24,4+t,damage*.14,id);
  if(id==='Rewind'&&e?.type!=='boss'&&e)d.rewind(e,2.445+t*.296);
  if(id==='Hijacker'&&e?.type!=='boss'&&e)d.convert(e,5+t,ctx);
  if(id==='Harvester'&&gun.charge===0){
    blast(4,damage*1.4);
    run.signal({kind:'sound3',s:'pulse',volume:.74,pitch:1.3,p:point});
  }
  if(id==='Fracture'||id==='RealityFracture'){
    hits+=splitGlass(run,point,dir,e,damage,ctx,t);
    f.zone(m,id==='Fracture'?'fracture':'rewind',point,2.42+t*.25,2.73+t*.3,damage*.28,id);
  }
  if(id==='GravityBreaker')f.zone(m,'lift',point,2.564+t*.4,1.6,damage*.606,id);
  if(id==='PatientZero'){
    f.zone(m,'spore',point,2.412+t*.33,4+t*.4,damage*.161,id);
    if(e?.alive){e.burnUntil=m.time+4;e.nextBurn=m.time+.6;e.burnDamage=damage*.233;e.burnContext=ctx;}
  }
  return hits;
}
function impact(run,m,gun,wep,ray){
  const t=m.t,a=t.cards;
  const d=run.director;
  const amount=wep.damage*(1+.214*gun.tune+.12*(a.impact||0)+.35*(a.glass||0))*(m.perks.has('DoubleTap')?1.75:1)*(t.curse==='Glass Heart'?1.6:t.curse==='Heavy Hand'?1.4:1);
  const current=m.sequence,instant=m.instaUntil>m.time;
  const perks=gun.tune===3;
  const steady=m.aim&&evolved(a,'stance')?.5:1;
  const density=(wep.spread||0)*Math.PI/180*(m.aim?.614:1)*(1-gun.tune*.063)*steady;
  const spread=m.aim?.001*steady:.003+.011*clamp(m.velocity.length()/5);
  const kinetic=perks&&gun.branch==='Kinetic';
  const pierce=evolved(a,'impact')||kinetic;
  const pellets=wep.pellets;
  if(gun.id==='Harvester'){
    gun.charge=((gun.charge||0)+1)%3;
    if(gun.charge===0)m.health=Math.min(m.maxHealth,m.health+10);
  }
  let hits=0,critical=false,injury;
  for(let j=0;j<pellets;j++){
    const dir=ray.direction.clone();
    const theta=run.random()*Math.PI*2,delta=Math.sqrt(run.random())*(density+spread);
    dir.x+=Math.cos(theta)*delta;dir.y+=Math.sin(theta)*delta;dir.z+=Math.sin(theta*3)*delta;dir.normalize();
    const wall=Math.min(119,run.world.raycastDistance(ray.origin,dir,119));
    const all=d.raycast(ray.origin,dir,wall,true,gun.id==='Blade'?.127:0).slice(0,(wep.maxBodies||1)+Number(pierce));
    const end=all[0]?.point||ray.origin.clone().addScaledVector(dir,Math.max(0,wall-.026));
    const landed=wall<119||all.length>0;
    let damage=amount;
    const ctx={attacker:m.id,weaponId:gun.id,tier:gun.tune,element:perks?(gun.branch||'Electrical'):'Stock',shotId:current,
      pellets,automatic:wep.automatic,kinetic};
    for(const hit of all){
      const e=hit.enemy;
      const shatter=e.frozenUntil>m.time&&fused(a,'shards')?1.6:1;
      const splinter=hit.headshot&&evolved(a,'glass')&&m.health<m.maxHealth*.5?1.45:1;
      const dealt=d.damage(e,damage*shatter*splinter,{...ctx,region:hit.region,point:hit.point,headshot:hit.headshot,instaKill:instant&&e.type!=='boss'&&!e.hunt});
      if(dealt.hit){
        hits++;critical||=hit.headshot;
        if(dealt.injury&&injury!=='fall')injury=dealt.injury;
        if(a.frost&&e.type!=='boss'){e.chillUntil=m.time+1+a.frost*.468;if(evolved(a,'frost')&&current%4===0)e.frozenUntil=m.time+1.22;}
        if(j===0&&a.wire&&current%(evolved(a,'wire')?2:3)===0)arc(run,m,damage*.47,hit.point,e,Math.min(5,a.wire+1),3.55);
        if(a.echo&&current%(evolved(a,'echo')?3:5)===0&&e.alive)d.damage(e,damage*(.8+Math.min(1.2,a.echo*.16)),{...ctx,chainDepth:1,point:hit.point,echo:true});
        damage*=Math.max(wep.retainedDamage||.46,kinetic?.87:pierce?.68:0);
      }
    }
    if(landed&&wep.kind!=='bullet'&&j===0)hits+=wonder(run,m,gun,end,all[0]?.enemy,amount,ctx,dir);
    if(j<2){
      const from=ray.origin.clone().addScaledVector(dir,Math.min(.61,wall*.68)).add(v3(-dir.z,.0,dir.x).multiplyScalar(m.aim?.0:.121));
      from.y-=m.aim?.061:.111;
      trace(run.fx,gun.id,from,end,run.g.opt?.power);
      if(j===0&&run.g.net.host)run.signal({kind:'trail',from,to:end,key:gun.id,by:m.id,
        miss:landed?undefined:true,pulse:gun.id==='Harvester'&&gun.charge===0||undefined});
    }
  }
  if(hits)run.signal({kind:'hit',crit:critical,injury},m.id);
}
export const shotInterval=(m,wep)=>triggerTime(wep,m.perks.has('DoubleTap'));
const bufferWindow=.083;
function trigger(run,m,auto){
  if(auto&&run.local!==m&&staleAuto(run,m))return;
  if(m.knife)return knife(run,m);
  if(m.queuedShot)return;
  const gun=equipped(m),early=m.nextShot-m.time;
  // A remote press can beat its legal time by one network sample. Admit
  // only the very next round, never an entire catch-up string. Costs and
  // impacts occur on the host when that round actually leaves the barrel.
  if(run.local!==m&&early>0&&early<=bufferWindow&&m.shotAt>=0&&m.burst<=0&&
      m.swing<=m.time&&m.reloadUntil<=m.time&&(gun.mag>0||m.infiniteUntil>m.time)){
    m.queuedShot={gun,due:m.nextShot,auto,yaw:m.yaw,pitch:m.pitch,aim:m.aim};
    return;
  }
  return shoot(run,m);
}
function deliverShot(run,m,q){
  if(m.knife||m.transit?.riding||equipped(m)!==q.gun||m.nextShot!==q.due||m.reloadUntil>m.time||
    m.swing>m.time||m.aidUntil>m.time||m.grenading>m.time||m.time>q.due+bufferWindow){
    m.queuedShot=null;return;
  }
  if(m.time<q.due)return;
  m.queuedShot=null;
  const {yaw,pitch,aim}=m;
  try{
    m.yaw=q.yaw;m.pitch=q.pitch;m.aim=q.aim;
    if(!q.auto||!staleAuto(run,m))shoot(run,m,false,q.due);
  }finally{m.yaw=yaw;m.pitch=pitch;m.aim=aim;}
}
function shoot(run,m,burst=false,due=m.time){
  const time=m.time,t=m.t,gun=equipped(m),wep=WEAPON_BY_ID[gun.id];
  if((!burst&&(time+.006<m.nextShot||m.burst>0))||m.swing>time||m.reloadUntil>time||m.knife||m.health<=0||m.aidUntil>time||m.grenading>time)return false;
  if(!shootRound(t,gun,m.infiniteUntil>time)){
    if(!load(m)&&emergency(t)){m.nextShot=time+.22;run.message('Desk Clerk · Emergency rounds',m.id);}
    return false;
  }
  m.sequence++;m.inspect=0;m.shotAt=time;
  if(!burst){
    m.burst=(wep.burst||1)-1;
    m.nextShot=due+shotInterval(m,wep);
  }
  m.nextBurst=time+burstGap;
  impact(run,m,gun,wep,liveRay(m));
  run.signal({kind:'shoot',key:gun.id,supplement:burst},m.id);
  if(!gun.mag&&m.infiniteUntil<=time){m.burst=0;m.autoReloadAt=time+S.autoReloadDelay;}
  return true;
}
function knife(run,m){
  if(m.swing+.114>m.time||m.grenading>m.time||m.aidUntil>m.time)return false;
  m.swing=m.time+S.knifeDuration;m.contact=m.time+S.knifeContact;m.autoReloadAt=m.reloadUntil=m.burst=m.inspect=0;
  run.signal({kind:'slice'},m.id);return true;
}
function strike(run,m){
  m.contact=0;
  const level=m.t.cards.blade||0,ray=liveRay(m),d=run.director;
  const hit=d.meleeRaycast(ray.origin,ray.direction,1.48+Math.min(.68,level*.083),.155);
  if(!hit)return;
  const e=hit.enemy,ctx={headshot:hit.headshot,region:hit.region,point:hit.point,attacker:m.id,weaponId:'Knife',kind:'melee',instaKill:m.instaUntil>m.time&&e.type!=='boss'};
  const contact=d.damage(e,(114+32*level)*(hit.headshot?1.43:1),ctx);
  if(fused(m.t.cards,'steel'))m.health=Math.min(m.maxHealth,m.health+7);
  if(evolved(m.t.cards,'blade')){
    // Require a precise primary hit before following the arc of the blade.
    let left=2;
    for(const other of d.enemies){
      if(!left||!other.alive||other===e)continue;
      const p=chest(other),delta=p.clone().sub(ray.origin);
      if(delta.lengthSq()>2.23**2||delta.normalize().dot(ray.direction)<.59||!sightline(run,ray.origin,p))continue;
      d.damage(other,(114+32*level)*.62,{attacker:m.id,weaponId:'Knife',kind:'melee',point:p,chainDepth:1});left--;
    }
  }
  run.signal({kind:'hit',crit:hit.headshot,injury:contact?.injury},m.id);
}

export function combatCommand(run,m,k,data){
  const t=m.t,now=m.time;
  if(m.health<=0||m.cardDue>=0||run.done||!run.started)return fail('Not ready');
  if((m.grenading>now||m.aidUntil>now)&&k!=='aim')return fail('Hands full');
  if(m.swing>now&&['aid','grenade','inspect'].includes(k))return fail('Finish the slash');
  if(m.sipUntil>now)m.sipUntil=0;
  switch(k){
    case 'fire':{
      if(!data.tap){m.aim=!!data.ads;trigger(run,m,data.auto===true);break;}
      // A touch buffered on the local device records only the look angles.
      // Use the current host position, ammo, target state and trigger rate.
      if(!Array.isArray(data.tap)||data.tap.length!==3||data.auto||m.knife||data.tap[0]!==equipped(m)?.id)return fail('Stale shot');
      const [,y,p]=data.tap;
      if(!Number.isFinite(y)||!Number.isFinite(p)||Math.abs(y)>Math.PI+.001||Math.abs(p)>1.36)return fail('Invalid direction');
      const {yaw,pitch,aim}=m;
      try{m.yaw=-y;m.pitch=p;m.aim=!!data.ads;trigger(run,m,false);}
      finally{m.yaw=yaw;m.pitch=pitch;m.aim=aim;}
      break;
    }
    case 'knife':knife(run,m);break;
    case 'draw':case 'swap':
      if(m.swing>now)return success();
      m.burst=m.reloadUntil=m.inspect=m.autoReloadAt=0;m.nextShot=now+(evolved(t.cards,'pace')?.0985:.197);
      if(k==='draw')m.knife=!m.knife;
      else{if(!m.knife)t.slot=(t.slot+1)%t.guns.length;m.knife=false;}
      break;
    case 'inspect':
      if(m.reloadUntil>now||m.burst>0)return fail('Finish handling the weapon');
      m.inspect=now+1.627;break;
    case 'reload':if(load(m))run.signal({kind:'reload'},m.id);break;
    case 'aim':m.aim=!!data.ads;break;
    case 'aid':
      if(m.health>=m.maxHealth)return fail('Already at full health');
      if(spendSupply(t,'aid')){m.aidUntil=now+.524;m.autoReloadAt=m.inspect=m.reloadUntil=m.burst=0;run.signal({kind:'aid'},m.id);}
      else return fail('No first aid left');break;
    case 'grenade':
      if(m.grenading>now||!spendSupply(t,'grenade'))return fail('No grenades left');
      m.readyFrag=false;m.grenading=now+.5;m.throwAt=now+.217;m.throwDirection=liveRay(m).direction;m.autoReloadAt=m.inspect=m.reloadUntil=m.burst=0;break;
    case 'power':return useField(run,m);
    default:return fail('Unknown gear');
  }
  return success();
}
export function combatTick(run,m){
  if(m.health<=0)return;
  const time=m.time,gun=equipped(m),cards=m.t.cards;
  if(m.reloadUntil){
    if(!m.seated&&time>=m.reloadStart+(m.reloadUntil-m.reloadStart)*S.magazineInsert){
      if(m.bonusReload){gun.free+=gun.capacity;m.bonusReload=false;run.message('Quick hands · Free magazine',m.id);}
      reloadGun(gun);m.seated=true;
    }
    if(time>=m.reloadUntil)m.reloadUntil=0;
  }
  if(m.autoReloadAt&&time>=m.autoReloadAt){
    m.autoReloadAt=0;
    if(!gun.mag&&m.infiniteUntil<=time){
      if(load(m))run.signal({kind:'reload'},m.id);
      else if(emergency(m.t))run.message('Desk Clerk · Emergency rounds',m.id);
    }
  }
  if(m.queuedShot)deliverShot(run,m,m.queuedShot);
  if(m.burst>0&&time>=m.nextBurst){m.burst--;shoot(run,m,true);}
  if(m.contact&&time>=m.contact)strike(run,m);
  if(m.throwAt&&time>=m.throwAt){
    m.throwAt=0;
    const ray=liveRay(m);
    if(m.throwDirection)ray.direction.copy(m.throwDirection);
    m.throwDirection=null;
    const launch=launchFrag(run.world,ray);
    run.fx.grenade(m,launch.p,launch.v);
  }
  if(m.aidUntil&&time>=m.aidUntil){m.aidUntil=0;m.health=Math.min(m.maxHealth,m.health+60);}
  if(cards.familiar&&time>=m.familiar){
    m.familiar=time+Math.max(.67,1.96-cards.familiar*.115);
    const p=offset(m.position,-m.yaw,.421,.294,1.611),origin=xyz(p);
    const pool=run.director.enemies.filter(e=>e.alive&&e.convertedUntil<=time&&range(e.position,origin)<11&&sightline(run,origin,chest(e))).sort((a,b)=>range(a.position,origin)-range(b.position,origin));
    const winter=fused(cards,'winter');
    for(const [i,target] of pool.filter(t=>t.alive).slice(0,evolved(cards,'familiar')?2:1).entries()){
      if(!target.alive)continue;
      const src=i?xyz(offset(m.position,-m.yaw,-.421,.294,1.611)):origin,to=chest(target);
      run.fx.beam(src,to,winter?0xc3faff:0xffd675,.135,.043);
      if(run.g.net.host)run.signal({kind:'arc',from:src,to,frost:winter,star:true});
      run.director.damage(target,32+16*cards.familiar,{weaponId:'Familiar',attacker:m.id,point:to});
      if(winter&&target.type!=='boss')target.frozenUntil=m.time+2.3;
      if(fused(cards,'stars'))arc(run,m,52+cards.wire*8,to,target,1+Math.min(cards.wire,4),4.73,winter);
    }
  }
}

export class CombatFX{
  constructor(run){
    this.run=run;this.root=group(run.w.dynamic);this.active=[];this.zones=[];this.thrown=[];this.pool=[];
    this.shared=new FieldEffects(this.root);
  }
  borrow(shape,c,ttl,w){
    const o=this.pool.pop()||{root:group(this.root)};
    if(!o.beam){
      o.beam=box(o.root,0,0,0,1,1,1,lit(c));
      o.ball=blob(o.root,0,0,0,1,1,1,lit(c),true);
      o.ring=ring(o.root,0,0,0,1,.0145,lit(c));
    }
    for(const key of ['beam','ball','ring'])o[key].visible=key===shape;
    o[shape].material=lit(c);o.shape=shape;o.ttl=ttl;o.life=ttl;o.w=w;o.travel=null;
    o.root.visible=true;o.root.rotation.set(0,0,0);o.root.scale.setScalar(1);
    this.active.push(o);return o;
  }
  beam(a,b,c=0xffb36a,ttl=.117,w=.022){
    if(this.active.length>45)return;
    const n=range(a,b);if(n<=.01)return;
    const {root}=this.borrow('beam',c,ttl,w);
    root.position.lerpVectors(a,b,.5);root.lookAt(b.x,b.y,b.z);root.scale.set(w,w,n);
  }
  burst(p,c=0xffc467,size=1){
    for(let i=0;i<6;i++){
      if(this.active.length>48)break;
      const o=this.borrow('ball',c,.133+Math.random()*.183,size*(.067+.083*Math.random()));
      o.root.position.copy(p);o.dir=v3(Math.random()-.5,Math.random()*.857,Math.random()-.5).multiplyScalar(size*6);
    }
  }
  ring(p,c,size,ttl){
    if(this.active.length>53)return;
    const o=this.borrow('ring',c,ttl,size);o.root.position.copy(p);
  }
  zone(m,kind,p,r,seconds,amount,key){
    this.zones.push({...this.shared.area(kind,p,r,key),m,ttl:seconds,next:0,amount,initial:true});
  }
  grenade(m,src,velocity){
    const shot=this.shared.grenade(src);
    this.thrown.push({...shot,p:shot.a.position,v:velocity,ttl:fuse,m});
  }
  tick(dt){
    const run=this.run,d=run.director;
    this.shared.tick(dt,this);
    for(let i=this.active.length-1;i>=0;i--){
      const o=this.active[i];o.life-=dt;
      if(o.life<=0){o.root.visible=false;this.active.splice(i,1);this.pool.push(o);continue;}
      const k=o.life/o.ttl;
      if(o.travel)advanceTrace(o,k);
      else if(o.shape==='ball'){o.dir.y-=10*dt;o.root.position.addScaledVector(o.dir,dt);o.root.scale.setScalar(k*o.w);}
      else if(o.shape==='ring')o.root.scale.setScalar((1-k)*o.w+.024);
      else o.root.scale.x=o.root.scale.y=k*o.w;
    }
    for(let i=this.zones.length-1;i>=0;i--){
      const z=this.zones[i];z.ttl-=dt;
      if(z.ttl<=0){this.zones.splice(i,1);dispose(z.obj);continue;}
      z.obj.rotation.y+=dt*.915;
      if(tickField(run,z,dt))this.ring(z.p,rgb(z.key),z.r,.375);
    }
    for(let i=this.thrown.length-1;i>=0;i--){
      const o=this.thrown[i],p=o.a.position,v=o.v;
      o.a.rotation.x+=v.length()*.64*dt;
      advanceFrag(run.world,o,dt,(p,speed)=>run.signal({kind:'sound3',s:'clank',volume:Math.min(.55,speed*.07),pitch:1.28,p:p.clone()}));
      if(o.ttl>0)markFlight(o,p,dt,this);
      else{
        let hit=false;
        for(const e of d.enemies)if(e.alive&&range(e.position,p)<5.367&&sightline(run,p,chest(e))){
          const impact=d.damage(e,475-61*range(e.position,p),{attacker:o.m.id,weaponId:'Concussion grenade',point:chest(e)});
          if(impact.hit)hit=true;
          if(e.type!=='boss')d.stun(e,2.43);
        }
        if(hit)run.signal({kind:'hit',crit:false},o.m.id);
        run.signal({kind:'boom',p:p.clone()});
        this.thrown.splice(i,1);dispose(o.a);
      }
    }
  }
  dispose(){dispose(this.root);}
}

export function moveSurvivor(run,dt,u){
  const g=run.g,p=g.p,m=run.local,world=run.world;
  const frozen=m.health<=0||m.cardDue>=0||run.done||run.pendingArrival;
  const riding=m.transit?.riding;
  m.yaw=-p.yaw;m.pitch=p.pitch;
  m.forward.set(Math.sin(p.yaw),0,-Math.cos(p.yaw));
  if(!p.duck&&m.crouching&&!world.canMove(p.x,p.z,p.y,S.radius,S.height))p.duck=1;
  m.crouching=!!p.duck;
  const reloading=m.reloadUntil>m.time,aiming=run.ads&&!m.knife&&!reloading&&m.grenading<=m.time&&m.aidUntil<=m.time;
  const sprinting=u.sprint&&!p.duck&&!aiming&&(!run.triggered||reloading);
  const pace=paceScale(m.t.cards);
  const speed=(m.crouching?(evolved(m.t.cards,'pace')?S.walk:S.crouch):sprinting?S.sprint:aiming?S.aim:S.walk)*m.chaseScale*(m.slowUntil>m.time?.65:1)*pace;
  const still=frozen||m.transit?.locksMovement;
  const inputX=still?0:u.x,inputY=still?0:u.y;
  const vx=(inputX*Math.cos(p.yaw)+inputY*Math.sin(p.yaw))*speed,vz=(inputX*Math.sin(p.yaw)-inputY*Math.cos(p.yaw))*speed;
  const dvx=vx-m.velocity.x,dvz=vz-m.velocity.z;
  const accel=(inputX||inputY?S.acceleration:S.braking)*m.chaseScale*pace;
  const rate=clamp(accel*dt/(Math.hypot(dvx,dvz)||.0001));
  m.velocity.x+=dvx*rate;m.velocity.z+=dvz*rate;
  const pos=m.position,old=pos.clone();
  const height=m.crouching?S.crouchHeight:S.height;
  if(riding){
    if(!m.transit.locksMovement)pos.addScaledVector(m.velocity,dt);
  }else{
    const count=Math.max(1,Math.ceil(m.velocity.length()*dt/.148));
    const shift=(x,z)=>{
      const floor=world.groundY(x,z,pos.y);
      const supported=m.grounded&&Number.isFinite(floor)&&Math.abs(floor-pos.y)<=.45;
      const y=supported?floor:pos.y;
      if(world.canMove(x,z,y,S.radius,height)){
        pos.set(x,y,z);
        if(m.grounded&&!supported){m.grounded=false;m.vertical=0;}
      }
    };
    for(let i=0;i<count;i++){
      if(m.velocity.x||!m.velocity.z)shift(pos.x+m.velocity.x*dt/count,pos.z);
      if(m.velocity.z)shift(pos.x,pos.z+m.velocity.z*dt/count);
    }
    if(!m.grounded){
      m.vertical-=S.gravity*m.chaseScale**2*dt;
      const y=pos.y+m.vertical*dt,ground=world.groundY(pos.x,pos.z,pos.y);
      if(m.vertical<=0&&Number.isFinite(ground)&&y<=ground){pos.y=ground;m.vertical=0;m.grounded=true;g.sound.play('step',.74);}
      else if(world.canMove(pos.x,pos.z,y,S.radius,height))pos.y=y;
      else m.vertical=Math.min(m.vertical,0);
      if(pos.y<world.bounds.min.y-11){pos.copy(world.spawn);m.grounded=true;m.vertical=0;g.camReset=true;}
    }
  }
  if(m.lift&&!m.lift.shared)m.lift.update(m.time);
  if(world.folds&&m.health>0&&!m.transit){
    const step=pos.clone();
    if(world.folds.move(m,m,run.director.enemies,m.time)){
      run.site.travel.folded(old,step);
      g.ui.flash('#89cbde',.284,210);g.sound.play('ServiceRing',.42,.79);g.camReset=true;
    }
  }
  if(m.transit&&!run.site.travel.rides.has(m.id)){
    const ride=m.transit;
    if(ride.update(dt,m.time,m)){
      if(ride.delivered){g.tell(ride.label);g.sound.play(ride.arrivalSound,.63);}
      ride.dispose();m.transit=null;g.camReset=true;
    }
  }
  if(!m.transit?.locksMovement){
    for(const e of run.director.enemies){
      if(!e.alive||Math.abs(e.position.y-pos.y)>1.115||e.wakeUntil>run.time)continue;
      const n=dist(e.position,pos),min=e.type==='boss'?clamp(e.scale*.699,.68,1.42):.493;
      if(n>=min||n<.012)continue;
      const t=Math.min(.084,min-n)/n,x=pos.x+(pos.x-e.position.x)*t,z=pos.z+(pos.z-e.position.z)*t;
      if(world.canMove(x,z,pos.y,.312,height))pos.set(x,pos.y,z);
    }
  }
  const step=dist(old,pos);
  if(step<.85&&!riding){
    p.phase+=step*3;run.steps+=step;
    if(run.w&&!run.w.private)g.s.stats.distance+=step;
    if(step>.004&&run.steps>(sprinting?1.794:1.386)&&m.grounded){
      run.steps=0;g.sound.play('Step_'+(1+Math.floor(Math.random()*3)),sprinting?.187:.12,.9+.19*Math.random());
    }
  }
  p.walk=damp(p.walk,riding?0:clamp(step/(dt*4.13)),14,dt);
  Object.assign(p,{x:pos.x,y:pos.y,z:pos.z,yaw:-m.yaw,pitch:m.pitch,vx:m.velocity.x,vz:m.velocity.z,air:!m.grounded});
  p.eye=damp(p.eye,m.health<=0?S.downEye:m.crouching?S.crouchEye:S.eye,16,dt);
  return true;
}
