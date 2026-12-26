import {NativeExpeditions} from '../expeditions.js';
import {NativeQuest} from '../quests.js';
import {FieldTravel} from './field-travel.js';
import {PanoramaLift} from '../panorama-lift.js';
import {MetroService} from '../metro-service.js';
import {CommuterFleet} from './metro-cars.js';
import {FieldSurvey} from './field-survey.js';
import {v3,group,bake,dispose,box,cyl,glow,ring,lit} from './kit.js';
import {clamp,dist,range,shuffled,rng,money} from './math.js';
import {line} from './interface.js';
import {addSalvage,freeClips} from './survival-data.js';
import {setPower,loan,life,liveRay} from './trip-fight.js';
import {success,fail} from './net.js';

export const perks={Jug:'Health · 200',Speed:'Speed · Faster reload',Revive:'Revive · Second chance',DoubleTap:'Firepower · Double Tap'};
const caches=['steel','glass','cloth','copper','quartz'];
const powers={MaxAmmo:'Two free magazines',Nuke:'Nuke · +$12',InstaKill:'Instant kills',DoublePoints:'+$2 per kill',InfiniteAmmo:'Unlimited ammo'};
const dropColor={MaxAmmo:'#8de2b6',Nuke:'#ff9260',InstaKill:'#ffcc59',DoublePoints:'#ffdc82',InfiniteAmmo:'#61deff'};
const small=(p,y=0)=>v3(p.x,p.y+y,p.z);
const sees=(world,a,b,pad=.074)=>{
  const delta=b.clone().sub(a),len=delta.length();
  return len<.125||world.raycastDistance(a,delta.normalize(),len)>=len-pad;
};
function mountCase(root,spot){
  const a=group(root,spot.pos.x,spot.pos.y,spot.pos.z);
  if(spot.type==='case'){
    box(a,0,.21,0,.778,.409,.497,'#875b37');box(a,0,.46,0,.815,.087,.521,'#d4923c');
    for(const x of [-.25,.25]){
      box(a,x,.252,0,.064,.507,.537,'#444755');
      for(const z of [-.278,.278])box(a,x,.352,z,.087,.084,.033,lit('#ffbb38'));
    }
    box(a,0,.476,0,.209,.086,.302,lit('#fbad46'));
    glow(a,0,.59,0,.733,'#ff9c3d');
    ring(a,0,.053,0,.568,.018,lit('#ef9c45'));
  }else{
    cyl(a,0,.179,0,.284,.35,'#332c3a',9,.73);
    cyl(a,0,.45,0,.19,.264,lit('#ff4d3d'),8,.73);
    cyl(a,0,.611,0,.167,.077,'#472d35',8,.744);
    ring(a,0,.048,0,.618,.017,lit('#fa6644'));
    for(let j=0;j<3;j++)ring(a,0,.997+.207*j,0,.127+.057*j,.023,lit('#ff3c22'));
    glow(a,0,.61,0,1.419,'#ff3323');
  }
  return bake(a);
}
function makeSpots(run){
  const world=run.world,rng0=rng(run.plan.seed+'-cases');
  const spots=[];
  // The native generator's room data includes inaccessible corners, lift
  // shafts and roof decks. Verify actual walkable space before placing rewards.
  const rooms=shuffled(world.rooms.filter(r=>r.id!==world.startingRoom&&range(r.center,world.spawn)>9.56&&r.w>3&&r.d>3),rng0);
  for(const room of rooms){
    if(spots.length>=13)break;
    if(spots.some(o=>range(o.pos,room.center)<8))continue;
    for(let attempt=0;attempt<19;attempt++){
      const x=room.x+(rng0()-.5)*Math.min(room.w-2.46,22),z=room.z+(rng0()-.5)*Math.min(room.d-2.46,22);
      const y=world.groundY(x,z,room.y,.85);
      if(!Number.isFinite(y)||Math.abs(y-room.y)>2.3||world.physics._blocked(x,z,y,.441,1.814))continue;
      const pos=v3(x,y,z);
      if(world.interactables.some(i=>range(i.pos,pos)<2.21)||world.roomAt(pos)?.id!==room.id||world.physics._passageAt(pos))continue;
      if(![[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>!world.physics._blocked(x+dx,z+dz,y,.365,1.76)&&Math.abs(world.groundY(x+dx,z+dz,y)-y)<.45))continue;
      const index=spots.length,type=index%3===2?'hunt':'case',guardian=index%6===5;
      const spot={index,id:'cache/'+index,roomId:room.id,pos,usePosition:small(pos,.52),type,guardian,part:caches[index%caches.length]};
      spot.model=mountCase(run.site.root,spot);spots.push(spot);break;
    }
  }
  return spots;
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
    this.relay=n.interactables.find(a=>a.type==='quest'&&a.questIndex===2);
    this.fitDevices();
    this.spots=makeSpots(run);
    this.things=[...n.interactables.filter(i=>!i.retired),...this.spots.filter(a=>a.type==='case')];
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
    if(i.type==='case')return 'Open salvage case · $14';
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
    if(i.type==='curse'&&!m.t.curse){
      const p=g.open('Make a pact',{pause:true,label:'This trip only'});
      ['Glass Heart','Heavy Hand','Second Life'].forEach((name,j)=>p.body.append(line(name,['+60% damage · Lose 35% max health','+40% damage · 65% longer reloads','Once, survive a fatal blow · Lose half the cash in your bag'][j],()=>{
        g.close();run.command('use',{id:i.id,curse:name});
      },'Accept')));
      return;
    }
    run.command('use',{id:i.id});
  }
  teamFind(m,cash,parts,label){
    if(!m)return;
    for(const a of this.run.members.values())if(a.id===m.id||a.health>0&&range(a.position,m.position)<=18.5){
      a.t.cash+=cash;a.t.xp+=Math.ceil(cash/2);addSalvage(a.t,parts);this.run.message(label+' · +'+money(cash),a.id);
    }
  }
  activate(m,data){
    const run=this.run,n=this.n,i=this.byId.get(data.id);
    if(!i||m.health<=0||!this.canFocus(i,m,liveRay(m),true))return fail('Move closer with a clear view');
    if(this.travel?.handles(i))return this.travel.board(i,m,data);
    let message='';
    if(i.type==='case'){
      i.done=true;i.model.visible=false;
      this.teamFind(m,14,{[i.part]:2,tissue:1},'Salvage');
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
      run.signal({kind:'sfx',s:'Drink'},m.id);message=perks[i.perkId];
    }else if(i.type==='quest'){
      const q=this.quest.interact(i.questIndex,{power:m.power,claimReward:key=>loan(m,key)});
      if(q.queueBoss)run.director.queueAtlasDuel();
      if(q.reward)this.teamFind(m,48,{core:1},'Transmission sent');
      if(q.sound)run.signal({kind:'sfx',s:q.sound});
      message=q.message;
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
  hunt(spot,m){
    const run=this.run,d=run.director;
    const e=d.spawn(spot.guardian?'carrier':'normal',spot.pos,{practice:true,wave:Math.max(2,d.wave),mutations:spot.guardian?['Armored']:[]});
    if(!e)return;
    e.hunt=spot.index+1;e.health=e.maxHealth=(spot.guardian?859:258)*(1+.25*(run.members.size-1));e.wakeUntil=run.time+.74;
    e.speed*=spot.guardian?1.52:1.2;e.name=spot.guardian?'Guardian':'Sentry';
    spot.mark=e;spot.active=true;spot.model.visible=false;
    run.message(e.name+' awake · Red beacon');
  }
  killed(e,m){
    const r=this.relay;
    if(r&&!e.hunt)this.quest.recordKill({distance:dist(e.position,r.pos),sameRoom:this.n.roomAt(e.position)?.id===r.roomId});
    if(!e.hunt)return;
    const spot=this.spots[e.hunt-1];if(!spot||spot.done)return;
    spot.done=true;spot.model.visible=false;spot.mark=null;
    m.t.hunts=(m.t.hunts||0)+1;
    this.teamFind(m,spot.guardian?205:32,spot.guardian?{core:1,steel:3}:{tissue:3},e.name);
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
      if(n.metroPlan)for(const [i,s] of this.equip.states){
        if(s.art?.root)s.art.root.visible=range(i.pos,m.position)<72&&Math.abs(i.pos.y-m.position.y)<12;
      }
      for(const spot of this.spots){
        const visible=!spot.done&&n.rooms[spot.roomId].opened&&range(m.position,spot.pos)<69;
        spot.model.visible=visible&&!spot.active;
        if(!run.host||!run.started||spot.done||spot.type!=='hunt'||!n.rooms[spot.roomId].opened)continue;
        let found=false;
        for(const a of run.members.values()){
          if(a.health>0&&range(a.position,spot.pos)<(spot.active?15.6:10.039)&&sees(n,small(a.position,1.442),small(spot.pos,1.257))){
            if(!spot.active)this.hunt(spot,a);
            found=true;break;
          }
        }
        if(spot.mark?.alive){
          const e=spot.mark;e.stationary=!found;
          if(!found&&range(e.position,spot.pos)>18){e.position.copy(spot.pos);e.nextPlan=0;}
          if(!found)spot.model.visible=visible;
        }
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
    return {power:this.run.power,open:this.run.opened,quest:[q.flags,q.charge,q.setting],
      caches:this.spots.map(s=>s.done?2:s.active?1:0),drops:this.drops.map(d=>[d.key,d.type,d.pos.toArray()]),
      devices:[...this.equip.states].filter(([i,s])=>s.active||s.started> -1).map(([i,s])=>[i.id,s.active,s.started,s.setting]),
      anchor:!!this.n.anchored,shift:this.n.shiftPhase||0,motion:this.travel?.snapshot()};
  }
  read(data){
    if(!data)return;
    const run=this.run,n=this.n;
    if(data.power&&!run.power){run.power=true;n.setPower(true);setPower(run.local,true);}
    n.anchored=data.anchor;
    for(const key of data.open)if(!run.opened.includes(key)){n.unlock(key);run.opened.push(key);}
    if(n.venue==='Inbetween'&&Number.isInteger(data.shift)&&data.shift!==n.shiftPhase){
      n.shiftPhase=data.shift;n._refreshTransit();
    }
    this.travel?.read(data.motion);
    [this.quest.flags,this.quest.charge,this.quest.setting]=data.quest;
    this.spots.forEach((o,i)=>{o.active=data.caches[i]===1;o.done=data.caches[i]===2;});
    for(const o of this.drops)if(!data.drops.some(([id])=>o.key===id))o.until=-1;
    for(const [id,type,pos] of data.drops)if(!this.drops.some(o=>o.key===id))this.drop(type,v3(...pos),id);
    for(const [id,active,started,setting] of data.devices){
      const o=this.byId.get(id);if(!o)continue;
      Object.assign(this.equip.state(o),{active,started,setting});
    }
  }
  dispose(){
    const m=this.run.local;this.travel?.dispose();m.transit?.dispose();m.metro?.dispose();m.lift?.dispose();this.equip.dispose();dispose(this.root);
  }
}
