import {NativeExpeditions} from '../expeditions.js';
import {dispatchCall,tuningHint} from './dispatch.js';
import {caseName,fieldCase,openCase,revealCase} from './field-case.js';
import {planFinds,fieldFinds} from './field-access.js';
import {fieldKits,planKits,connectLocker,lockerPrompt,readLockers,writeLockers} from './field-lockers.js';
import {mountKits,animateKits} from './field-kits.js';
import {openCircuit} from './patch-panel.js';
import {takeTonic} from './tonic.js';
import {scanBeacons,watchBeacon} from './beacons.js';
import {NativeQuest} from '../quests.js';
import {FieldTravel} from './field-travel.js';
import {PanoramaLift} from '../panorama-lift.js';
import {MetroService} from '../metro-service.js';
import {CommuterFleet} from './metro-cars.js';
import {FieldSurvey} from './field-survey.js';
import {SignalRoute} from './signal-route.js';
import {v3,group,bake,dispose,box,cyl,glow,ring,lit} from './kit.js';
import {clamp,dist,range,money} from './math.js';
import {line} from './interface.js';
import {addSalvage,freeClips} from './survival-data.js';
import {planNames} from './economy.js';
import {setPower,loan,life,liveRay} from './trip-fight.js';
import {success,fail} from './net.js';

export const perks={Jug:'Health · 200',Speed:'Speed · Faster reload',Revive:'Revive · Second chance',DoubleTap:'Firepower · Double Tap'};
const powers={MaxAmmo:'Two free magazines',Nuke:'Nuke · +$12',InstaKill:'Instant kills',DoublePoints:'+$2 per kill',InfiniteAmmo:'Unlimited ammo'};
const dropColor={MaxAmmo:'#8de2b6',Nuke:'#ff9260',InstaKill:'#ffcc59',DoublePoints:'#ffdc82',InfiniteAmmo:'#61deff'};
const small=(p,y=0)=>v3(p.x,p.y+y,p.z);
const sees=(world,a,b,pad=.074)=>{
  const delta=b.clone().sub(a),len=delta.length();
  return len<.125||world.raycastDistance(a,delta.normalize(),len)>=len-pad;
};
function mountCase(root,spot){
  if(spot.type==='case')return fieldCase(root,spot);
  const a=group(root,spot.pos.x,spot.pos.y,spot.pos.z);
  cyl(a,0,.179,0,.284,.35,'#332c3a',9,.73);
  cyl(a,0,.45,0,.19,.264,lit('#ff4d3d'),8,.73);
  cyl(a,0,.611,0,.167,.077,'#472d35',8,.744);
  ring(a,0,.048,0,.618,.017,lit('#fa6644'));
  for(let j=0;j<3;j++)ring(a,0,.997+.207*j,0,.127+.057*j,.023,lit('#ff3c22'));
  glow(a,0,.61,0,1.419,'#ff3323');
  return bake(a);
}
export function makeSpots(run,spots=fieldFinds(run.world,run.plan.seed)){
  for(const spot of spots){
    const {type,guardian}=spot;
    spot.model=mountCase(run.site.root,spot);
    if(type==='hunt'){
      const root=group(run.site.root);
      const paint=lit(guardian?'#ff4235':'#ff7856');
      ring(root,0,0,0,.404,.021,paint);
      if(guardian)ring(root,0,.013,0,.486,.014,paint);
      for(const side of [-1,1])box(root,.426*side,0,0,.152,.05,.057,paint);
      spot.halo=bake(root);spot.halo.visible=false;
    }
  }
  return spots;
}
export async function prepareFinds(w,seed,signal){
  const n=w.native;
  let deadline=performance.now()+4;
  const finish=async plan=>{
    for(;;){
      if(signal.aborted)throw signal.reason;
      if(performance.now()>deadline){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(signal.aborted)throw signal.reason;
        deadline=performance.now()+4;
      }
      const step=plan.next();
      if(step.done)return step.value;
    }
  };
  const spots=await finish(planFinds(n,seed));
  const kits=await finish(planKits(n,seed,spots));
  w.finds={spots,kits};
}
// Mount the venue machinery before the back door opens. No trip or stock
// need exist yet. The active Site claims the same devices and colliders.
export function installDevices(w){
  w.devices=new NativeExpeditions(w.native,{scene:w.scene});
  w.cleanup.unshift(()=>w.devices?.dispose());
}
export class Site{
  constructor(run){
    this.run=run;run.site=this;this.g=run.g;this.n=run.world;this.root=group(run.w.dynamic);
    this.drops=[];this.serial=0;this.lastProbe=0;
    const n=this.n,m=run.local,g=this.g;
    m.survey=new FieldSurvey(n);
    m.survey.observe(m.position,n.roomAt(m.position));
    if(n.venue==='Vertigo'&&!n.gallery)m.lift=new PanoramaLift(run.w.scene,n);
    if(n.metroPlan)m.metro=new MetroService(n,run.w.scene,m,(key,v)=>g.sound.play(key,v),CommuterFleet);
    this.quest=new NativeQuest(n.nativeSeed,n.venue);
    this.fitDevices();
    this.spots=makeSpots(run,run.w.finds?.spots);
    this.kits=run.w.finds?.kits||fieldKits(n,run.plan.seed,this.spots);
    run.w.finds=null;
    mountKits(this);
    this.things=[...n.interactables.filter(i=>!i.retired),...this.kits,...this.spots.filter(a=>a.type==='case')];
    this.breaker=this.things.find(i=>i.type==='power');
    this.machines=this.things.filter(i=>i.type==='perk');
    this.route=new SignalRoute(this);
    this.lockers=this.things.filter(i=>i.type==='locker');
    this.channels=[0,1,2].map(k=>this.things.find(a=>a.type==='quest'&&a.questIndex===k));
    this.relay=this.channels[2];
    this.byId=new Map(this.things.map(i=>[i.id,i]));
    this.travel=new FieldTravel(this);
  }
  fitDevices(){
    const {run,n,g}=this;
    this.equip=run.w.devices??new NativeExpeditions(n,{scene:run.w.scene});
    run.w.devices=null;
    this.equip.hooks={
      scene:run.w.scene,sound:key=>{
        if(this.using&&this.using!==run.local)run.signal({kind:'sfx',s:key},this.using.id);
        g.sound.play(key,.56);
      },
      claimWeapon:(key,m)=>loan(m,key),refillAmmo:m=>freeClips(m.t,2),
      onEvent:k=>{if(k==='QuestComplete')this.teamFind(this.using,24,{quartz:2},'Transmission');}
    };
    const occupied=this.equip._occupied.bind(this.equip);
    this.equip._occupied=(item,player)=>run.host&&(occupied(item,player)||[...run.members.values()].some(m=>m!==player&&occupied(item,m)));
    // The phone's original interaction point sits inside the newly fitted
    // cabinet. Aim for the receiver face so the casing stays solid to bullets.
    for(const [item,state] of this.equip.states){
      if(item.nativeItem==='ServicePhone')
        item.usePosition=small(item.stationPosition,1.371).addScaledVector(item.forward,.227);
      if(state.gate)item.focusThrough=new Set([...item.colliders,state.gate.collider]);
    }
  }
  prompt(i,m){
    if(!i)return '';
    const n=this.n;
    if(i.type==='locker')return lockerPrompt(i,m);
    if(i.type==='case')return caseName(i)+' ×2 · +$14';
    if(i.type==='door'){
      const a=n.roomAt(m.position),dest=n.rooms[i.a===a?.id?i.b:i.a];
      return 'Open '+(dest?.name||'passage');
    }
    if(i.type==='power')return 'Restore power';
    if(i.type==='quest')return this.quest.prompt(i.questIndex,{power:m.power});
    if(i.type==='perk')return m.power?perks[i.perkId]:'Restore power first';
    if(this.travel?.handles(i))return this.travel.prompt(i,m);
    if(i.type==='transit'&&m.lift?.stops.has(i))return m.lift.prompt(i,m.power);
    if(i.type==='curse')return m.t.curse?'Pact active':'Choose a pact';
    if(i.type==='vault')return 'Recover sealed supplies';
    if(i.type==='lab')return m.power?'Borrow Marsh Orchid':'Restore power first';
    if(i.type==='anchor')return n.anchored?'Anchor holding':'Hold the next mirror shift';
    if(this.equip.handles(i))return this.equip.prompt(i,m,m.time)?.replace(/ · [0-9]+ pts/g,'')||i.label;
    return i.label||'Use';
  }
  canFocus(i,m,ray,remote=false){
    const n=this.n;
    if(i.done||i.retired||i.type==='hunt')return false;
    if(i.type==='power'&&m.power||i.type==='perk'&&m.perks.has(i.perkId))return false;
    if(i.type==='locker'&&m.t.borrowed?.includes(i.id)||i.type==='curse'&&m.t.curse)return false;
    if(i.type==='door'){
      if(i.opened||!n.rooms[i.a].opened&&!n.rooms[i.b].opened)return false;
    }else if(!n.rooms[i.roomId]?.opened)return false;
    const to=(i.usePosition||small(i.pos,1.12)).clone().sub(ray.origin);
    if(i.type==='door'&&i.door.width>3){
      const across=v3(1,0,0).applyQuaternion(i.door.quaternion);
      to.addScaledVector(across,clamp(-to.dot(across),-i.door.width/2+.13,i.door.width/2-.13));
    }
    const d=to.length();
    if(d>(remote?3.053:2.658)||d<.01)return false;
    to.divideScalar(d);
    const dot=to.dot(ray.direction);
    if(dot<(i.type==='zipline'?(d<.58?-.5:.316):d<1.24?.39:.613)&&!remote)return false;
    if(i.type!=='zipline'&&n.raycastDistance(ray.origin,to,d,i.focusThrough??=new Set(i.colliders||[]))<d-(i.type==='door'?.185:.091))return false;
    return 2+dot-d*.154+(this.facing===i?.057:0);
  }
  find(){
    const m=this.run.local,ray=liveRay(m);
    let best=0,which=null;
    if(m.health>0&&!m.transit?.riding){
      for(const i of this.things){
        if(Math.abs(i.pos.x-m.position.x)>8||Math.abs(i.pos.z-m.position.z)>8)continue;
        const score=this.canFocus(i,m,ray);
        if(score>best){best=score;which=i;}
      }
    }
    this.facing=which;
    return which;
  }
  use(){
    const i=this.find(),run=this.run,g=run.g,m=run.local;
    if(!i)return;
    g.p.reach=.291;
    if(i.type==='transit'&&m.lift){
      if(m.lift.shared)return m.lift.use(i,m);
      if(i.requiresPower&&!m.power)return g.tell('Restore power first');
      if(m.lift?.stops.has(i)){
        const result=m.lift.use(i,m,m.time);if(result?.ride)m.transit=result.ride;
        if(result)g.sound.play('Door',.643);
        g.tell(result?.called?'Lift called':result?.ride?'Riding to '+result.ride.label:m.lift.prompt(i,m.power));return;
      }
    }
    if(i.type==='locker'){
      if(i.wires===7)return run.command('use',{id:i.id,borrow:true});
      return openCircuit(this,i);
    }
    if(i.type==='curse'&&!m.t.curse){
      const p=g.open('Make a pact',{pause:true,label:'This trip only'});
      ['Glass Heart','Heavy Hand','Second Life'].forEach((name,j)=>p.body.append(line(name,['+60% damage · Lose 35% max health','+40% damage · 65% longer reloads','Once, survive a fatal blow · Lose half the cash in your bag'][j],()=>{
        g.close();run.command('use',{id:i.id,curse:name});
      },'Accept')));
      return;
    }
    run.command('use',{id:i.id});
  }
  teamFind(m,cash,parts,label,source){
    if(!m)return;
    for(const a of this.run.members.values())if(a.id===m.id||a.health>0&&range(a.position,m.position)<=18.5){
      const t=a.t;
      let title=label;
      if(source==='hunt')t.hunts=(t.hunts||0)+1;
      if(source==='signal')t.signals=(t.signals||0)+1;
      if(source==='case'){
        t.cases=(t.cases||0)+1;
        if(!t.plans.includes(t.plan.venue)){
          t.plans.push(t.plan.venue);
          title=planNames[t.plan.venue]+' plan';
        }
      }
      t.cash+=cash;t.xp+=Math.ceil(cash/2);addSalvage(t,parts);this.run.message(title+' · +'+money(cash),a.id);
    }
  }
  activate(m,data){
    const run=this.run,n=this.n,i=this.byId.get(data.id);
    // Two living players can touch the same case during one network
    // update. The first touch already paid everyone eligible.
    if(i?.type==='case'&&i.done&&m.health>0&&range(m.position,i.pos)<3.12)return success();
    if(!i||m.health<=0||!this.canFocus(i,m,liveRay(m),true))return fail('Move closer with a clear view');
    if(this.travel?.handles(i))return this.travel.board(i,m,data);
    if(i.type==='locker')return connectLocker(this,i,m,data);
    let message='';
    if(i.type==='case'){
      i.done=true;openCase(i,range(i.pos,run.local.position)<18.5);
      this.teamFind(m,14,{[i.part]:2,tissue:1},caseName(i)+' ×2','case');
      run.fx.burst(i.usePosition,0xffac48,.842);run.signal({kind:'sfx',s:'drawer'});return success();
    }
    if(i.type==='door'){
      if(!n.unlock(i.doorId))return fail('Passage unavailable');
      m.t.cash+=2;m.t.xp+=4;run.signal({kind:'sfx',s:'Door'});
      run.opened.push(i.doorId);
    }else if(i.type==='power'){
      run.power=true;n.setPower(true);i.active=i.complete=true;i.started=m.time;
      for(const a of run.members.values())setPower(a,true);
      run.signal({kind:'sfx',s:'Power'});run.message('Power restored · Perks online');
    }else if(i.type==='perk'){
      if(!m.power)return fail('Restore power first');
      if(m.perks.has(i.perkId))return fail('Already active');
      m.perks.add(i.perkId);m.t.perks=[...m.perks];i.started=m.time;
      m.maxHealth=life(m);if(i.perkId==='Jug')m.health=m.maxHealth;
      takeTonic(m,i.perkId);
      run.signal({kind:'vend',id:i.id,at:i.started});
      run.signal({kind:'sfx',s:'Drink'},m.id);message=perks[i.perkId];
    }else if(i.type==='quest'){
      const q=this.quest.interact(i.questIndex,{power:m.power,claimReward:key=>loan(m,key)});
      if(q.queueBoss)run.director.queueAtlasDuel();
      if(q.reward)this.teamFind(m,48,{core:1},'Transmission sent','signal');
      if(q.sound)run.signal({kind:'sfx',s:q.sound});
      if(q.reward){
        message=dispatchCall(this);
      }else if(this.quest.started){
        message=i.questIndex===0?dispatchCall(this):tuningHint(this);
      }else message=q.message;
    }else if(i.type==='curse'){
      if(m.t.curse||!['Glass Heart','Heavy Hand','Second Life'].includes(data.curse))return fail('Only one pact per trip');
      m.t.curse=data.curse;m.maxHealth=life(m);m.health=Math.min(m.maxHealth,m.health);message=m.t.curse;
    }else if(this.equip.handles(i)){
      this.using=m;m.points=1e5;
      const result=this.equip.interact(i,m,m.time);
      if(i.type==='vault'&&result.changed){
        this.teamFind(m,16,{copper:2},'Strongbox');message='';
      }else message=result.message?.replace(/ · [0-9]+ pts/g,'');
      if(result.changed&&i.type==='lab')message='Marsh Orchid · Temporary prototype';
      this.using=null;
    }else if(i.type==='trap'){
      if(!m.power)return fail('Restore power first');
      const trap=n.triggerTrap(i.id);if(!trap)return fail('Trap is recharging');
      run.fx.zone(m,'trap',trap.pos,trap.radius,8,230,'Trap');
      message='Trap active · Stay clear';
    }else return fail('Use the active station');
    if(message)run.message(message,m.id);
    return success();
  }
  killed(e,m){
    const r=this.relay;
    if(r&&!e.hunt&&this.quest.recordKill({distance:dist(e.position,r.pos),sameRoom:this.n.roomAt(e.position)?.id===r.roomId}))
      this.run.message(tuningHint(this),m.id);
    if(!e.hunt)return;
    const spot=this.spots[e.hunt-1];if(!spot||spot.done)return;
    spot.done=true;spot.active=false;spot.model.visible=false;spot.mark=null;spot.ratio=0;
    this.teamFind(m,spot.guardian?205:32,spot.guardian?{core:1,steel:3}:{tissue:3},e.name,'hunt');
  }
  drop(type,position,key=++this.serial){
    const run=this.run,pos=position.clone();
    const h=this.n.groundY(pos.x,pos.z,pos.y,.822);if(!Number.isFinite(h))return false;
    pos.y=h+.652;
    const obj=group(this.root,pos.x,pos.y,pos.z),c=dropColor[type]||'#ffc28c';
    box(obj,0,0,0,.349,.306,.256,'#28444a');
    box(obj,0,0,0,.144,.319,.274,lit(c));box(obj,0,0,0,.353,.069,.277,lit(c));
    ring(obj,0,0,0,.283,.02,lit(c),0);glow(obj,0,0,0,.892,c);
    bake(obj);this.drops.push({key,type,pos,obj,until:run.time+29,born:run.time});return true;
  }
  collect(obj){
    const run=this.run,t=run.time;
    for(const a of run.members.values()){
      if(obj.type==='MaxAmmo')freeClips(a.t,2);
      if(obj.type==='Nuke')a.t.cash+=12;
      if(obj.type==='InstaKill')a.instaUntil=t+30;
      if(obj.type==='DoublePoints')a.doubleUntil=t+30;
      if(obj.type==='InfiniteAmmo'){a.infiniteUntil=t+30;a.reloadUntil=0;}
    }
    if(obj.type==='Nuke'){
      for(const e of [...run.director.alive]){
        if(e.hunt)continue;
        run.director.damage(e,e.type==='boss'?Math.min(300,e.health-1):1e6,{weaponId:'Nuke',credited:false,chainDepth:1});
      }
      run.signal({kind:'boom',p:obj.pos});
    }
    run.message(powers[obj.type]||'Team pickup');run.signal({kind:'sfx',s:'Buff'});
  }
  tick(dt){
    const run=this.run,n=this.n,m=run.local,time=run.time;
    const here=n.roomAt(m.position);
    this.room=here||this.room;
    if(m.grounded||!m.survey.deck)m.survey.observe(m.position,here,!!m.metro?.rider||m.transit?.riding);
    if(n.renderFilter){
      n.renderFilter.coach=!!m.metro?.rider;
      const adapt=this.g.opt.render==='adaptive'&&this.g.autoScale;
      n.renderFilter.throttle=!!adapt&&adapt<(n.renderFilter.throttle?.89:.71);
    }
    n.update(dt,time,m.position);
    // Observer art follows the host clock, but only the host can close a
    // shutter on a body or resolve traps against an enemy.
    this.equip.update(dt,time,run.host?m:{position:m.position});
    if(time>=this.lastProbe){
      this.lastProbe=time+.155;
      if(run.tracked||this.route.item)this.route.update(run.tracked,m,this.room);
      if(n.metroPlan)for(const [i,s] of this.equip.states){
        if(s.art?.root)s.art.root.visible=range(i.pos,m.position)<72&&Math.abs(i.pos.y-m.position.y)<12;
      }
      for(const spot of this.spots){
        const spent=spot.done&&spot.type==='case';
        const visible=(!spot.done||spent)&&n.rooms[spot.roomId].opened&&range(m.position,spot.pos)<(spent?21:69);
        if(run.host&&run.started&&!spot.done&&spot.type==='hunt'&&n.rooms[spot.roomId].opened)watchBeacon(this,spot);
        spot.model.visible=visible&&!spot.active;
      }
      this.huntFocus=run.started?scanBeacons(this):null;
    }
    for(const o of this.spots)if(o.reveal)revealCase(o,dt,this.g.opt?.shake);
    animateKits(this,dt,time,m.position);
    for(const o of this.spots)if(o.halo){
      const e=o.mark;
      o.halo.visible=!!(e?.alive&&o.active&&!o.done&&range(m.position,e.position)<42);
      if(o.halo.visible){
        o.halo.position.copy(e.position);o.halo.position.y+=.064;
        o.halo.rotation.y=time*1.6;
      }
    }
    for(let i=this.drops.length-1;i>=0;i--){
      const o=this.drops[i];
      o.obj.rotation.y+=dt*2.335;o.obj.position.y=o.pos.y+Math.sin(time*3.6)*.132;
      const take=run.host&&time>o.born+.24&&[...run.members.values()].some(a=>a.health>0&&range(small(a.position,.84),o.pos)<1.057&&sees(n,small(a.position,.894),o.pos));
      if(take||o.until<time){
        if(take)this.collect(o);dispose(o.obj);this.drops.splice(i,1);
      }
    }
    this.find();
  }
  snapshot(){
    const q=this.quest;
    return {power:this.run.power,lever:this.breaker?.started,open:this.run.opened,quest:[q.flags,q.charge,q.setting],
      wires:writeLockers(this),caches:this.spots.map(s=>s.done?2:s.active?1:s.rest?-Math.ceil(s.ratio*1000):0),drops:this.drops.map(d=>[d.key,d.type,d.pos.toArray()]),
      devices:[...this.equip.states].filter(([i,s])=>s.active||s.started> -1).map(([i,s])=>[i.id,s.active,s.started,s.setting]),
      anchor:!!this.n.anchored,shift:this.n.shiftPhase||0,motion:this.travel?.snapshot()};
  }
  read(data){
    if(!data)return;
    const run=this.run,n=this.n;
    if(data.power&&!run.power){
      run.power=true;n.setPower(true);setPower(run.local,true);
      if(this.breaker)Object.assign(this.breaker,{active:true,complete:true,started:data.lever??-100});
    }
    n.anchored=data.anchor;
    for(const key of data.open)if(!run.opened.includes(key)){n.unlock(key);run.opened.push(key);}
    if(n.venue==='Inbetween'&&Number.isInteger(data.shift)&&data.shift!==n.shiftPhase){
      n.shiftPhase=data.shift;n._refreshTransit();
    }
    this.travel?.read(data.motion);
    readLockers(this,data.wires);
    [this.quest.flags,this.quest.charge,this.quest.setting]=data.quest;
    this.spots.forEach((o,i)=>{
      const c=data.caches[i];
      if(c===2&&!o.done&&o.type==='case')openCase(o,this.syncedFinds&&range(o.pos,run.local.position)<18.5);
      o.active=c===1;o.done=c===2;
      if(!o.active){o.mark=null;o.ratio=c<0?-c/1000:c===2?0:1;}
    });
    this.syncedFinds=true;
    for(const o of this.drops)if(!data.drops.some(([id])=>o.key===id))o.until=-1;
    for(const [id,type,pos] of data.drops)if(!this.drops.some(o=>o.key===id))this.drop(type,v3(...pos),id);
    for(const [id,active,started,setting] of data.devices){
      const o=this.byId.get(id);if(!o)continue;
      Object.assign(this.equip.state(o),{active,started,setting});
    }
  }
  dispose(){
    for(const i of this.kits||[])for(const c of i.colliders)c.enabled=false;
    const m=this.run.local;this.travel?.dispose();m.transit?.dispose();m.metro?.dispose();m.lift?.dispose();this.equip.dispose();dispose(this.root);
  }
}
