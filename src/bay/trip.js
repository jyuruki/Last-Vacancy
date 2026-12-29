import {FragGuide,canThrow,holdFrag,releaseFrag,hoverCancel,throwHint} from './frag-guide.js';
import {meetCrew} from './field-arrival.js';
import {entryPose} from './field-entry.js';
export {EntryStep} from './field-entry.js';
import {chartView} from './field-map.js';
import {DistrictView} from './district-view.js';
import {FieldView,prepareStations} from './field-view.js';
import {cableTowers,numberedMirrors,faceTrailBoards} from './field-art.js';
import {joinShopFloors,joinUpperLandings} from './station-floors.js';
import {extendAtrium} from './atrium-plan.js';
import {decorateAtrium} from './atrium-art.js';
import {drawHand,drawRecipes} from './chaos-ui.js';
import {installCrewDuels,writeCast,readCast,paintCrewCast,bossPlate} from './crew-duels.js';
import {SURVIVOR} from '../player-native.js';
import {Site,perks,installDevices,prepareFinds} from './trip-site.js';
import {equipped,armed,liveRay,life,setPower,setupMember,combatCommand,combatTick,shotInterval,sampleAim,CombatFX,moveSurvivor,arc} from './trip-fight.js';
import {draftKey,evolved,fused,blocks,waveTrick,magazineBonus,compactDraft,expandDraft,pickDraft,borrow} from './chaos.js';
import {NativeWorld} from '../native-world.js';
import {generateNativeWorldAsync} from '../native-runtime.js';
import {loadNativeAssetsForVenue} from '../native-assets.js';
import {reserveCast,prepareEntry} from './field-ready.js';
import {EnemyDirector} from '../enemies.js';
import {dispatchCall,openSignals,trackedHint,perkRow} from './dispatch.js';
import {markLockers} from './field-lockers.js';
import {huntLabel,huntReward} from './beacons.js';
import {limbHits,readInjury,injuryText} from './limbs.js';
import {installPursuit} from './field-pursuit.js';
import {sipPhase} from './tonic.js';
import {takeWarning,glowWarning} from './approaches.js';
import {FoldingArches} from '../folding-arches.js';
import {SurvivalRelics,RELICS} from '../relics.js';
import {createRelicArt} from '../relic-art.js';
import {WEAPON_BY_ID} from '../data.js';
import {Space} from './space.js';
import {v3,group,bake,dispose,box,cyl,blob,lit} from './kit.js';
import {clamp,offset,dist,range,hash,rng,wrap,bearing,damp,esc,money} from './math.js';
import {FirstPersonKit} from './arsenal.js';
import {equipmentPhase,handsBusy} from './weapon-hands.js';
import {heldWeapon,publicHands} from './crew-weapons.js';
import {finishFor} from './career.js';
import {fieldButton,showField} from './field-power.js';
import {scatterArt} from './mirror-shot.js';
import {trace,contactFX} from './field-effects.js';
import {showParts,planNames} from './economy.js';
import {action,button,line,bar,el} from './interface.js';
import {success,fail} from './net.js';
import {fieldManifest,limitManifest,issuedStock,supplyReport} from './packing.js';
import {supplyLines} from './supply-report.js';
import {verifiesTrip} from './settlement.js';
import {destinations,venueInfo,startTrip,freeClips,spendSupply,addSalvage,draft} from './survival-data.js';

const frame=()=>new Promise(done=>requestAnimationFrame(done));
const vector=(p,y=0)=>v3(p.x,p.y+y,p.z);
const forbidden=new Set(['weapon','box','pack','market','sale']);
// A failed generator request has already terminated its worker. Allow one
// clean instance to retry a runtime fault, preserving both the layout and
// the locations of the facilities for all members of this crew.
export async function loadLayout(plan,signal,progress,generate=generateNativeWorldAsync){
  const {venue,seed}=plan;
  const options={...plan,bayCity:venue==='TerminalZero',bayTrails:venue==='Nature',facilitySeed:hash('facilities/'+venue+'/'+seed)};
  try{return await generate(options,{signal});}
  catch(error){
    if(signal.aborted||error?.name!=='RuntimeError')throw error;
    progress('Rebuilding the same route…');
    return generate(options,{signal});
  }
}
export async function buildSite(g,plan,signal,progress){
  const venue=plan.venue;
  const nativeData=await loadLayout(plan,signal,progress);
  if(signal.aborted)return;
  progress('Loading '+nativeData.rooms[nativeData.startingRoom].name+'…');
  const cast=reserveCast(venue);
  try{
    await Promise.all([loadNativeAssetsForVenue(venue,nativeData),cast.ready]);
    await frame();
  }catch(error){cast.release();throw error;}
  if(signal.aborted){cast.release();return;}
  const w=new Space(g,'survival');
  w.cleanup.push(cast.release);
  try{return await furnishSite(g,w,plan,nativeData,signal,progress);}
  catch(error){w.free();throw error;}
}
async function furnishSite(g,w,plan,nativeData,signal,progress){
  const {venue,seed}=plan;
  // Omit legacy wall sales, paid tuning machines and the random weapon box
  // before geometry and physics are built. Their models can be large.
  nativeData.stations=prepareStations(nativeData.stations);
  if(venue==='Nature')faceTrailBoards(nativeData);
  if(venue==='TerminalZero'){joinShopFloors(nativeData);joinUpperLandings(nativeData);}
  const gallery=venue==='Vertigo'?extendAtrium(nativeData):null;
  w.scene.remove(w.lights.sun,w.lights.sun.target);w.lights.hemi.intensity=.649;w.lights.hemi.color.setHex(0xe6edf7);
  const world=w.native=new NativeWorld(w.scene,{venue,seed,size:plan.size,nativeData,mobileView:new FieldView(g.opt)});
  w.cleanup.unshift(()=>{world.folds?.dispose();world.dispose();});
  if(world.metroPlan&&nativeData.city)world.renderFilter=new DistrictView(world,g.opt);
  w.roomName=world.rooms[world.startingRoom].name;
  const inlet=entryPose(world);
  w.hasEntry=!!inlet;
  w.spawn=inlet||{x:world.spawn.x,y:world.spawn.y,z:world.spawn.z,yaw:wrap(-world.spawnYaw),pitch:-.029};
  w.safe=(p,r=.32,h=1.76)=>world.canMove(p.x,p.z,p.y,r,h)&&Number.isFinite(world.groundY(p.x,p.z,p.y));
  w.ground=(x,z,y=world.spawn.y,step=.45)=>world.groundY(x,z,y,step);
  w.sight=(a,b,pad=0,ignore)=>{
    const dir=vector(b).sub(a),len=dir.length();if(len<.001)return 1;
    return clamp((world.raycastDistance(vector(a),dir.normalize(),len+pad,ignore?.has?ignore:undefined)-pad)/len);
  };
  markLockers(world,seed);
  for(const it of world.interactables){
    if(forbidden.has(it.type)){
      it.retired=true;
      if(it.model)it.model.visible=false;
    }
    it.cost=0;
  }
  if(venue==='Inbetween'){
    world.folds=new FoldingArches(world);
    numberedMirrors(w,world);
  }
  if(venue==='Nature')cableTowers(w,nativeData);
  if(gallery){
    world.gallery=gallery;
    decorateAtrium(w,world,gallery);
  }
  installDevices(w);
  world.mobileView.fit(w.devices);
  await prepareFinds(w,seed,signal);
  w.finish();
  progress('Lighting '+w.roomName+'…');
  await prepareEntry(g,w,signal);
  return w;
}

const memberSync=['health','maxHealth','armor','extraArmor','infiniteUntil','instaUntil','doubleUntil','invulnUntil','slowUntil','lastHurt','shotAt','reloadStart','reloadUntil','swing','knife','inspect','grenading','aidUntil','cardDue','revive','respawn','fieldAt','shield','chaseScale','nextShot'];
const fromKeys=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]));
const round=n=>Math.round(n*1000)/1000;
function placeResident(e,time){
  e.group.position.copy(e.position);
  if(e.wakeUntil>time)e.group.position.y-=clamp((e.wakeUntil-time)/Math.max(.001,e.wakeUntil-e.born))*e.spawnDepth;
}
function giftArt(run,m){
  const deck=new SurvivalRelics(run.world,{
    makeArt:(gift,p)=>createRelicArt(run.w.scene,gift,p),
    onCollect:gift=>{
      run.message(gift.label+' · '+gift.effect,m.id);
      if(!m.t.relics.includes(gift.id))m.t.relics.push(gift.id);
      run.signal({kind:'sfx',s:'Buff'},m.id);
    },
    burst:(...args)=>run.fx.burst(...args),beam:(...args)=>run.fx.beam(...args)
  });
  const pulse=deck.pulse.bind(deck);
  deck.pulse=(i,me)=>{
    const k=i.gift.id;
    if(k==='OrchidChoir'){
      for(const a of run.members.values())if(a.health>0&&a.position.distanceToSquared(me.position)<15*15)a.health=Math.min(a.maxHealth,a.health+16);
      return;
    }
    if(k==='JadeOrrery'){
      const n=dist(me.position,i.previous);i.previous.copy(me.position);
      if(n<4.41&&!me.transit?.riding&&!me.metro?.rider&&!me.coach&&me.velocity.length()>.205)i.walked+=n;
      if(i.walked>=20){me.t.cash+=Math.floor(i.walked/20);i.walked%=20;}
      return;
    }
    if(k==='SignalBloom'){
      let amount=0;const from=vector(me.position,.901);
      for(const e of run.director.enemies)if(e.alive&&e.convertedUntil<=me.time&&e.wakeUntil<me.time&&range(e.position,me.position)<6.2){
        const delta=vector(e.position,.9).sub(from),len=delta.length();
        if(run.world.raycastDistance(from,delta.normalize(),len)>=len-.046&&++amount===3)break;
      }
      me.t.cash+=amount;return;
    }
    pulse(i,me);
  };
  return deck;
}
function syncPlayer(m,actor,dt=1/60){
  if(!actor)return;
  const pos=m.position;
  if(dt>0&&(Math.abs(pos.x-actor.x)>.001||Math.abs(pos.z-actor.z)>.001)){
    const t=clamp((m.time-(m.posAt??m.time))||.066,.016,.47);
    m.velocity.set((actor.x-pos.x)/t,0,(actor.z-pos.z)/t).clampLength(0,12);
    m.posAt=m.time;
  }else if(m.time-m.posAt>.1)m.velocity.setScalar(0);
  m.position.set(actor.x,actor.y,actor.z);m.yaw=-actor.yaw;m.pitch=actor.pitch;
  m.forward.set(Math.sin(actor.yaw),0,-Math.cos(actor.yaw));m.crouching=!!actor.duck;
}
export class Trip{
  directAim=true;
  constructor(g,w,desk){
    this.g=g;this.w=w;this.world=w.native;this.plan=desk.plan;this.desk=desk;this.id='survival';
    this.preserveMovement=true;this.noRescue=this.noOrbit=this.noPortal=this.blockUse=this.blockFocus=true;
    this.host=!g.net.guest;this.started=false;this.time=0;this.members=new Map();this.left=new Map();this.opened=[];
    this.wave=0;this.cleared=0;this.wait=0;this.power=false;this.waiting='';this.teammates=[];
    this.myId=g.s.id;this.random=rng(this.plan.seed+':battle');
    this.steps=this.nextGrowl=this.hitUntil=this.nextFire=this.nextAuto=0;
    this.ads=false;this.extra=false;this.shake=0;this.hurtUntil=0;this.down=false;this.done=false;this.draftWait=false;
    this.startedAt=0;this.lastKill=0;this.knownRelics=new Map();this.guestHazards=new Map();
    this.allyMarks=[];this.lastMarker=group(w.dynamic);this.lastMarker.visible=false;
    cyl(this.lastMarker,0,0,0,.015,.237,lit('#ffb14d'),5,8.5);
    ringMark(this.lastMarker);this.wake=0;
  }
  get mine(){return this.local.t;}
  createSite(){return new Site(this);}
  manifest(){return fieldManifest(this.g.s);}
  start(){
    const g=this.g,world=this.world;
    const d=this.director=new EnemyDirector(this.w.scene,world,{
      mutationSeed:hash(this.plan.seed+':strains'),
      onPlayerHit:(n,ctx)=>this.hurt(ctx?.member||this.target||this.primary,n,ctx),
      onKill:(e,c)=>this.kill(e,c),
      onWaveStart:n=>this.onWave(n),
      onWaveEnd:n=>this.clearWave(n),
      onEvent:e=>this.enemyEvent(e),
      onDrop:o=>this.site.drop(o.type,o.position)
    });
    d.limbs=limbHits;
    this.fx=new CombatFX(this);
    const manifest=this.manifest();
    this.local=this.add(this.myId,manifest,g.p);
    const pending=g.s.lv.pending,run=this.mine.run;
    const issued=pending?.run===run&&pending.issued||issuedStock(manifest);
    this.ticket={run,plan:{...this.plan},issued};
    this.kit=new FirstPersonKit(g,armed(this.local),equipped(this.local));
    this.site=this.createSite();this.local.venue=this.plan.venue;
    this.g.third=false;this.g.cameraMode=0;
    this.local.position.set(g.p.x,g.p.y,g.p.z);
    this.local.velocity.set(g.p.vx||0,0,g.p.vz||0);
    if(!this.w.safe(this.local.position)){
      this.local.position.copy(world.spawn);Object.assign(g.p,{x:world.spawn.x,y:world.spawn.y,z:world.spawn.z});
    }
    // Keep native pathing, collision, species, rigs, boss telegraphs and weapon
    // hit regions. Each walker can pursue a different member of the same crew.
    if(this.host){
      installCrewDuels(this,d);
      installPursuit(this,d);
    }else{
      this.pendingArrival=true;
      g.net.request('lvJoin',{session:this.desk.session,kit:manifest},data=>{
        if(this.done||g.activity!==this)return;
        if(data?.position)this.land(data.position);
        if(data?.waiting&&!this.started){this.pendingArrival=false;this.waiting='Waiting for the host to cross';}
      },reason=>{
        if(this.done||g.activity!==this||this.started)return;
        this.desk.withdraw(reason||'Try the back door again');
      });
    }
    this.g.camReset=true;
  }
  land(pos){
    const q=this.local;
    this.site?.travel?.cancel(q.id);
    pos=this.site?.travel?.rail?.relocate(pos)??pos;
    q.position.copy(pos);q.velocity.setScalar(0);q.grounded=true;q.vertical=0;
    if(Number.isFinite(pos.yaw)){
      this.g.p.yaw=pos.yaw;this.g.p.pitch=-.054;q.yaw=-pos.yaw;q.pitch=-.054;
    }
    Object.assign(this.g.p,{x:pos.x,y:pos.y,z:pos.z,vx:0,vz:0,air:false});this.g.camReset=true;
    this.g.net.announce();
  }
  correct(pos){
    if(!this.local.transit?.riding)this.land(pos);
    return true;
  }
  closest(pos){
    let best=null,n=Infinity;
    for(const a of this.members.values())if(a.health>0){
      const r=range(pos,a.position)+Math.abs(pos.y-a.position.y)*3;
      if(r<n){best=a;n=r;}
    }
    return best;
  }
  add(key,data,actor){
    const t=startTrip(limitManifest(data),this.plan,this.desk.session+'-'+key),m=setupMember(key,t,actor,this.director,this.g.opt.chase);
    m.venue=this.plan.venue;setPower(m,this.power);
    m.relics=giftArt(this,m);this.members.set(key,m);
    return m;
  }
  join(key,data){
    const actor=this.g.net.actor(key);
    if(!this.host||!actor||this.done||this.dying)return fail('Trip has ended');
    if(this.members.has(key))return success();
    const old=this.left.get(key);
    if(old?.settled)return fail('Wait for the next trip');
    const m=old||this.add(key,data.kit,actor);
    if(old){this.left.delete(key);this.members.set(key,m);}
    let position=null;
    if(this.started){
      position=this.arrival(m);
      if(!old&&this.plan.chaos)this.offer(m,0);
      this.signal({kind:'checkpoint',t:m.t},key);
    }
    return success({position});
  }
  arrival(m){
    const allies=[...this.members.values()].filter(a=>a!==m&&a.health>0);
    const place=meetCrew(this,allies,m.id);
    if(!place.rail)this.site.travel.released.set(m.id,{until:this.time+1.28,exit:v3(place.x,place.y,place.z)});
    if(!m.health&&m.leftAtClear<this.cleared)this.revive(m);
    m.position.copy(place);m.velocity.setScalar(0);m.revive=0;m.vertical=0;m.grounded=true;
    m.invulnUntil=this.time+4.56;
    const actor=this.g.net.actor(m.id);
    if(actor)Object.assign(actor,{x:place.x,y:place.y,z:place.z,vx:0,vz:0});
    return place;
  }
  depart(key,how){
    const m=this.members.get(key);if(!m||key===this.myId||!this.started&&how==='away')return;
    m.queuedShot=null;
    this.site.travel.leave(key);
    this.members.delete(key);
    if(!this.started){m.relics.dispose();return;}
    m.readyFrag=false;m.leftAtClear=this.cleared;m.away=how==='away';this.left.set(key,m);
    for(const item of m.relics.items)if(item.art)item.art.dispose();
    m.relics.items=m.relics.items.filter(item=>item.claimed);
  }
  restoreMember(actor){
    if(this.done||this.dying)return;
    const m=this.left.get(actor.id);
    if(!m?.away||m.settled)return;
    this.left.delete(actor.id);this.members.set(actor.id,m);
    const p=this.arrival(m);
    this.signal({kind:'arrive',p},actor.id);
  }
  signal(event,to){
    if(this.host)this.g.net.event('lvEvent',{...event,session:this.desk.session},to);
  }
  message(text,to){this.signal({kind:'message',text},to);}
  event(e){
    if(this.done)return;
    const m=this.local,g=this.g;
    if(e.kind==='message')g.tell(e.text,2.4);
    else if(e.kind==='board'||e.kind==='alight'||e.kind==='unboard')this.site.travel.event(e);
    else if(e.kind==='vend'){
      const i=this.site.byId.get(e.id);
      if(i?.type==='perk'){
        i.started=e.at;
        const gap=range(i.pos,m.position);
        if(gap<8)g.sound.play('latch',.52*(1-gap/8),1.16,Math.sin(bearing(g.p,i.pos)-g.p.yaw));
      }
    }
    else if(e.kind==='sfx')g.sound.play(e.s,e.volume??.57,e.pitch??1);
    else if(e.kind==='pull'&&!this.host){
      m.velocity.set(e.vx,0,e.vz);m.vertical=e.vertical;m.grounded=false;
    }
    else if(e.kind==='shatter'&&!this.host)scatterArt(this,e);
    else if(e.kind==='arc'&&!this.host)this.fx.beam(e.from,e.to,e.frost?0xc3faff:e.star?0xffd675:0x66ddff,.19,.036);
    else if(e.kind==='shoot'){
      if(this.host||e.supplement)this.recoil(e.key);
    }else if(e.kind==='hit'){
      this.hitUntil=this.time+.179;this.critical=e.crit;
      if(e.injury&&injuryText[e.injury]){this.limbUntil=this.time+.53;this.limbLabel=injuryText[e.injury];}
      g.sound.play('slap',.35,e.crit?1.42:e.injury?.67:.87);g.sound.vibrate(e.crit?17:e.injury?14:8);
    }
    else if(e.kind==='trail'){
      if(!this.host){
        trace(this.fx,e.key,e.from,e.to,g.opt.power);
        if(!e.miss)contactFX(this.fx,e.key,e.to,e.pulse);
      }
      if(e.by!==this.myId){
        const distance=dist(g.p,e.from),pan=Math.sin(bearing(g.p,e.from)-g.p.yaw);
        if(distance<56)g.sound.play(WEAPON_BY_ID[e.key]?.shot||'shot',.31*Math.min(1,5/Math.max(1,distance)),.972,pan);
      }
    }else if(e.kind==='boom'){
      const distance=range(g.p,e.p);
      if(distance<64){
        this.fx.burst(e.p,0xff9853,2.724);this.fx.ring(e.p,0xffcc96,5.367,.284);
        g.sound.play('NukeBoom',.72*clamp(9.5/Math.max(distance,1)),1,Math.sin(bearing(g.p,e.p)-g.p.yaw));
        this.shake=Math.max(this.shake,.052*clamp(1-distance/9.5));
      }
    }else if(e.kind==='hurt'){
      g.ui.flash('#ec3831',.295,349);g.sound.play('hit',.75,.77,e.pan);g.sound.vibrate(42);
      this.shake=.083;this.hurtUntil=this.time+.685;this.hitDir=e.dir;
    }else if(e.kind==='reload')g.sound.play('Reload',.625);
    else if(e.kind==='slice')g.sound.play('slice');
    else if(e.kind==='field')showField(this,e);
    else if(e.kind==='aid'){this.extra=false;g.sound.play('drawer');g.ui.flash('#8ee4a4',.24,571);}
    else if(e.kind==='arrive'&&!this.host)this.land(e.p);
    else if(e.kind==='withdraw'&&!this.host)this.desk.withdraw('Back at the office');
    else if(e.kind==='checkpoint'&&!this.host)this.desk.checkpoint(e.t);
    else if(e.kind==='sound3'){
      const side=Math.sin(bearing(g.p,e.p)-g.p.yaw),n=dist(g.p,e.p);
      g.sound.play(e.s,(e.volume??1)*Math.min(1,3.45/Math.max(1,n)),e.pitch||1,side);
    }
  }
  recoil(key){
    const w=WEAPON_BY_ID[key];if(!w)return;
    const steady=this.ads&&evolved(this.mine.cards,'stance');
    const g=this.g,gun=equipped(this.local),strength=clamp((w.recoil||1)*.886,.23,2.5)*(this.ads?.747:1)*(1-.1*gun.tune)*(steady?.5:1);
    this.kit.fire(strength);g.sound.play(w.shot,.584,.947+Math.random()*.08);
    g.p.pitch=clamp(g.p.pitch+.0147*strength,-1.335,1.24);
    g.p.yaw=wrap(g.p.yaw+(Math.random()-.5)*.0124*strength);
    this.shake=Math.min(.071,this.shake+.028*strength);g.sound.vibrate(10);
  }
  enemyEvent(e){
    if(!this.host)return;
    if((e.type==='spawn-warning'||e.type==='new-route')&&e.position)this.signal({kind:'sound3',s:'growl',p:e.position,pitch:.7,volume:1.65});
    else if(e.type==='enemy-attack'&&e.position)this.signal({kind:'sound3',s:'growl',p:e.position,pitch:.96});
    else if(e.type==='ally-hit'&&e.target)this.signal({kind:'arc',from:vector(e.position,1.15),to:vector(e.target.position,1.15)});
    else if(e.type==='boss-interrupted'&&e.enemy)e.enemy.exposedUntil=this.time+2.5;
    if(e.text&&!['spawn-warning','boss','boss-warning','boss-interrupted'].includes(e.type))this.message(e.text);
    if(e.type==='boss-interrupted')this.signal({kind:'sfx',s:'parry',volume:.84,pitch:.83});
    if(e.sound)this.signal({kind:e.position?'sound3':'sfx',s:e.sound,p:e.position,pitch:e.pitch,volume:e.volume});
  }
  hurt(m,amount,ctx={}){
    if(!m||m.health<=0||this.done||m.invulnUntil>this.time||this.draftWait)return;
    const a=m.t.cards;
    if(m.shield){
      m.shield--;
      if(fused(a,'static'))arc(this,m,19,vector(m.position,.79),null,4,4.25);
      this.message('Return Arc blocked a hit',m.id);return;
    }
    let damage=m.relics.guard(amount,m)*(1+.1*(a.wager||0));
    if(m.aim&&!m.knife&&!handsBusy(m)&&a.stance)damage*=Math.max(.42,1-a.stance*.147);
    if(damage>0)m.hitThisWave=true;
    if(m.extraArmor&&damage>0){
      const absorbed=Math.min(damage,m.extraArmor);m.extraArmor-=absorbed;damage-=absorbed;
    }
    if(m.armor&&damage>0){
      if(m.armor===65)spendSupply(m.t,'vest');
      const taken=Math.min(damage,m.armor);m.armor-=taken;damage-=taken;this.signal({kind:'sfx',s:'clank'},m.id);
    }
    if(damage<=0)return;
    m.t.timesHit=(m.t.timesHit||0)+1;m.health=Math.max(0,m.health-damage);m.lastHurt=this.time;
    const dir=ctx.position?wrap(bearing(m.position,ctx.position)+m.yaw):0;
    this.signal({kind:'hurt',dir,pan:Math.sin(dir)},m.id);
    if(m.health>0)return;
    if(m.t.curse==='Second Life'&&!m.t.pactSpent){
      m.t.pactSpent=true;m.health=m.maxHealth*.5;m.t.cash=Math.floor(m.t.cash*.5);m.invulnUntil=this.time+2.31;
      this.message('Second Life · Half your cash remains',m.id);return;
    }
    m.queuedShot=null;m.knife=m.aim=false;m.sipUntil=0;
    m.readyFrag=false;
    m.swing=m.inspect=m.contact=m.burst=m.throwAt=m.grenading=m.aidUntil=m.reloadUntil=m.autoReloadAt=0;
    if(m.perks.has('Revive')){
      m.perks.delete('Revive');m.t.perks=[...m.perks];m.respawn=this.time+2.238;
      this.message('Quick Revive',m.id);
    }else this.message('Down · Stay close for a rescue',m.id);
  }
  revive(m){
    m.revive=0;m.respawn=0;m.health=m.maxHealth*.8;m.invulnUntil=this.time+3.58;
    this.message('Back on your feet',m.id);this.signal({kind:'sfx',s:'Drink'},m.id);
  }
  kill(e,c){
    if(!this.host||c.credited===false)return;
    const m=this.members.get(c.attacker)||this.closest(e.position)||this.local;
    if(!m)return;
    this.site.killed(e,m);if(e.hunt)return;
    const t=m.t,a=t.cards,weapon=c.weaponId||equipped(m).id;
    const bonus=(m.doubleUntil>this.time?2:0)+(a.wager||0)+(c.echo&&fused(a,'bounty')?3:0);
    t.kills++;t.cash+=(c.headshot?3:2)+bonus;t.xp+=c.headshot?4:3;
    t.mastery[weapon]=(t.mastery[weapon]||0)+1;
    if(c.headshot)t.headshots=(t.headshots||0)+1;
    if(a.bite&&m.health>0){
      const healed=m.health+3*a.bite;
      if(evolved(a,'bite'))m.extraArmor=Math.min(24,m.extraArmor+Math.max(0,healed-m.maxHealth));
      m.health=Math.min(m.maxHealth,healed);
    }
    if(evolved(a,'spark')&&t.kills%10===0)m.shield=Math.min(blocks(a),m.shield+1);
    if(a.blast&&!c.chainDepth&&e.type!=='boss'){
      this.fx.burst(vector(e.position,.77),0xff8f62,1.14);
      this.director.damageRadius(e.position,evolved(a,'blast')?3.4:2.255,39*a.blast+(fused(a,'comet')?51:0),{weaponId:weapon,attacker:m.id,chainDepth:1});
    }
    if(t.kills%7===0)addSalvage(t,{tissue:1});
    if(e.type==='boss'){
      for(const a of this.members.values()){
        a.t.cash+=110;a.t.xp+=75;addSalvage(a.t,{core:1});
        if(!a.t.trophies.includes(e.name))a.t.trophies.push(e.name);
      }
    }
    m.relics.creditedKill(m,e);this.lastKill=this.time;
  }

  onWave(n){
    this.wave=n;this.wait=0;
    const held=this.world.anchored&&n%3===0;
    const moved=this.world.shiftMirrors?.(n);
    if(this.plan.venue==='Inbetween'&&(held||moved)){
      this.signal({kind:'sfx',s:'ServiceRing',pitch:held?.74:1.22});
      this.message(held?'Anchor held · Mirrors steady':'The bell turned the mirrors');
    }
    for(const m of this.members.values()){
      m.shield=blocks(m.t.cards);m.bonusReload=evolved(m.t.cards,'reload');m.hitThisWave=false;
    }
    if(!this.director.scheduledBoss)this.director.pending+=Math.max(0,this.members.size-1)*(3+Math.floor(n*.6))+(this.plan.chaos?n+1:0);
    this.signal({kind:'sfx',s:'Wave'});
  }
  clearWave(n){
    if(this.cleared>=n||this.done)return;
    this.cleared=n;this.wait=this.plan.chaos?3.3:7.132;
    const cash=8+Math.min(62,n*3);
    for(const m of this.members.values()){
      const t=m.t;
      t.cleared++;t.cash+=cash;t.xp+=16+n;
      addSalvage(t,{steel:1,copper:2});
      if(m.health<=0)this.revive(m);
      if(t.cards.lucky)freeClips(t,magazineBonus(t.cards));
      if(waveTrick(t.cards,n))borrow(t,'grenade',1);
      if(evolved(t.cards,'wager')&&!m.hitThisWave)t.cash+=8;
      if(this.plan.chaos)this.offer(m,n);
      if(m.id===this.myId)this.desk.checkpoint(t);
      else this.signal({kind:'checkpoint',t},m.id);
      const info=venueInfo[this.plan.venue];
      const unlock=info.waves===t.cleared&&!this.plan.chaos?(destinations[info.index+1]?.name||'Chaos'):'';
      this.message('Wave '+n+' clear · +'+money(cash)+(unlock?' · '+unlock+' unlocked':''),m.id);
    }
    this.signal({kind:'sfx',s:'coin'});
  }
  offer(m,n){
    this.draftWait=true;m.cardDue=n;m.draft=draft(this.plan.seed,n,m.id,m.t.cards);
  }
  choose(m,data){
    if(m.cardDue<0||!m.draft)return fail('Already chosen');
    if(data.deal!==draftKey(m.cardDue,m.draft))return fail('Hand changed · Choose again');
    if(data.redraw&&m.draft.canRedraw){
      m.draft=draft(this.plan.seed,m.cardDue,m.id,m.t.cards,m.draft.choices.map(c=>c.id));
      return success({deck:compactDraft(m.draft)});
    }
    const selected=pickDraft(m,data.key);
    if(!selected)return fail('Choose a card on the table');
    const hp=m.maxHealth;m.maxHealth=life(m);m.health=clamp(m.health+Math.max(0,m.maxHealth-hp),1,m.maxHealth);
    const perks=selected.active.map(k=>k.name);
    if(selected.evolves)perks.unshift(selected.evolution);
    this.message(perks.length?perks.join(' + ')+' active':selected.name+' selected',m.id);
    this.draftWait=[...this.members.values()].some(a=>a.cardDue>=0);
    return success({picked:true});
  }
  request(a,data){
    const m=this.members.get(a.id);
    if(!m||!data)return fail('The trip has ended');
    if(a.id!==this.myId)syncPlayer(m,a);else{m.yaw=-a.yaw;m.pitch=a.pitch;}
    const k=data.k;
    if(k==='choose')return this.choose(m,data);
    if(k==='quit'){
      if(m.id===this.myId)this.returnAll('Retreated');
      else{
        if(this.started)this.desk.sendResult(m,'Retreated');
        else this.signal({kind:'withdraw'},m.id);
        this.depart(m.id);
      }
      return success();
    }
    if(!this.started||this.draftWait||this.done)return fail('Waiting for the group');
    if(m.transit?.riding)return fail('Wait for the landing');
    if(k==='use')return this.site.activate(m,data);
    if(k==='skip'&&this.wait>0){
      if(m.id!==this.myId)return fail('Only the host can start early');
      this.wait=.024;return success();
    }
    return combatCommand(this,m,k,data);
  }
  command(k,data={}){
    this.g.net.request('lv',{k,...data},res=>{if(k==='choose'&&this.g.panel?.isDraft)this.g.close();},why=>{
      if(k!=='fire'&&k!=='aim')this.g.tell(why||'Could not use that');
    });
  }
  everyone(){
    const net=this.g.net,keys=net.active?[...net.members.keys()]:[this.myId];
    const left=keys.filter(k=>!this.members.has(k)||net.actor(k)?.space!=='survival'||net.actor(k).away);
    this.waiting=left.length?'Waiting for '+left.length+' to cross':'';
    if(left.length)return false;
    const edge=this.w?.spawn||this.world.spawn;
    const pending=[...this.members.values()].filter(m=>dist(m.position,edge)<1.15);
    if(pending.length){
      this.waiting=pending.length+' at the threshold · Step clear';return false;
    }
    return true;
  }
  tickServer(dt){
    const g=this.g,d=this.director;
    for(const m of this.members.values()){
      m.time=this.time;m.chaseScale=g.opt.chase/1.3;
      if(m.id!==this.myId)syncPlayer(m,g.net.actor(m.id));
    }
    if(!this.started){
      if(!this.everyone())return;
      this.started=true;this.startedAt=this.time;this.wait=1.44;
      for(const m of this.members.values()){
        if(this.plan.chaos)this.offer(m,0);
        if(m!==this.local)this.signal({kind:'checkpoint',t:m.t},m.id);
        else this.desk.checkpoint(m.t);
      }
    }
    this.draftWait=[...this.members.values()].some(a=>a.cardDue>=0);
    if(this.draftWait||this.done)return;
    const living=[...this.members.values()].filter(a=>a.health>0);
    if(!living.length&&![...this.members.values()].some(a=>a.respawn>0)){this.defeat();return;}
    for(const m of this.members.values()){
      if(m.health<=0){
        const friend=living.find(a=>{
          if(range(m.position,a.position)>2)return false;
          const origin=vector(a.position,1.163),dest=vector(m.position,.694),delta=dest.sub(origin),r=delta.length();
          return this.world.raycastDistance(origin,delta.normalize(),r)>=r-.045;
        });
        m.revive=friend?m.revive+dt:0;
        if(friend&&m.revive>=2.5){
          friend.t.revives=(friend.t.revives||0)+1;
          this.revive(m);
        }else if(m.respawn&&this.time>=m.respawn)this.revive(m);
        continue;
      }
      combatTick(this,m);
      if(this.time-m.lastHurt>(evolved(m.t.cards,'heart')?3:5)&&m.health<m.maxHealth)m.health=Math.min(m.maxHealth,m.health+14*dt);
      m.relics.update(m,vector(m.position,m.crouching?.93:1.54));
    }
    if(this.wait>0){this.wait-=dt;if(this.wait<=0)d.startWave(this.cleared+1);}
    this.primary=living[Math.floor(this.time/2.232)%living.length]||this.local;
    d.update(dt,this.time,this.primary);
    this.horde?.watch();
    if(this.world.folds)for(const e of d.enemies)if(e.alive&&!e.hunt&&e.type!=='boss'&&!e.entering)this.world.folds.move(e,this.primary,d.enemies,this.time);
    if(this.time>this.nextGrowl){
      const e=d.enemies.find(e=>e.alive&&e.convertedUntil<=this.time&&range(e.position,this.local.position)<12);
      this.nextGrowl=this.time+1.16+this.random()*1.222;
      if(e)this.signal({kind:'sound3',s:'growl',p:e.position,pitch:.76+this.random()*.435});
    }
  }
  defeat(){
    if(this.dying||this.done)return;
    this.dying=true;
    this.signal({kind:'message',text:'Crew down · Returning home'});
    this.goAt=this.time+2.453;this.g.ui.flash('#641f2b',.564,1294);
  }
  returnAll(reason){
    if(this.done||!this.host)return;
    this.done=true;
    if(!this.started){
      this.signal({kind:'withdraw'});
      this.desk.withdraw('Back at the office');return;
    }
    for(const a of [...this.members.values(),...this.left.values()])if(a!==this.local&&!a.settled)this.desk.sendResult(a,reason);
    this.desk.home(this.mine,reason);
  }
  move(dt,u){
    if(this.done||this.dying||this.draftWait||this.g.net.waiting)return true;
    this.local.metro?.update(this.time);
    // Private Proving Hall drills have no map or transit service.
    this.site.travel?.step(dt);
    return moveSurvivor(this,dt,u);
  }
  look(u,dt){
    const g=this.g,p=g.p;
    const mild=!this.priming&&g.opt.assist&&this.nearAim?.725:1;
    const mult=this.ads&&!handsBusy(this.local)&&!this.local.knife?(this.kit.sight==='Magnified'?.356:.58):1;
    p.yaw=wrap(p.yaw+u.dx*mult*mild);
    p.pitch=clamp(p.pitch+u.dy*mult*mild,-1.351,1.313);
    return true;
  }
  inputReset(){this.pendingTap=null;this.triggered=false;}
  fireClock(){return this.host?this.time:this.g.elapsed??this.time;}
  tapFire(){
    if(this.pendingTap)return;
    const m=this.local,t=this.time,key=armed(m),wait=this.nextFire-this.fireClock();
    if(key==='Knife'||wait<=.004||wait>.084)return this.fire();
    if(!this.started||this.draftWait||m.health<=0||m.transit?.riding||m.reloadUntil>t||
       m.grenading>t||m.aidUntil>t||m.inspect>t||(!equipped(m).mag&&m.infiniteUntil<=t))return;
    const {yaw,pitch}=this.g.p;
    this.pendingTap={due:this.nextFire,key,slot:m.t.slot,yaw,pitch,ads:this.ads};
  }
  finishTap(){
    const q=this.pendingTap;
    if(!q)return;
    const m=this.local,clock=this.fireClock();
    if(this.g.panel||!this.started||this.draftWait||this.priming||m.health<=0||
       this.nextFire!==q.due||m.t.slot!==q.slot||armed(m)!==q.key||m.transit?.riding||
       m.reloadUntil>this.time||m.grenading>this.time||m.aidUntil>this.time||clock>q.due+.093){
      this.pendingTap=null;return;
    }
    if(clock<q.due)return;
    this.pendingTap=null;
    this.fire(false,q);
  }
  fire(auto=false,tap=null){
    if(this.pendingTap)return;
    const m=this.local,t=this.time;
    const clock=this.fireClock();
    if(this.priming||!this.started||this.draftWait||m.transit?.riding||m.health<=0||clock+.004<this.nextFire||m.swing>t||m.reloadUntil>t||m.grenading>t||m.aidUntil>t)return;
    const key=armed(m),wep=WEAPON_BY_ID[key];
    this.nextFire=clock+(key==='Knife'?SURVIVOR.knifeLock:shotInterval(m,wep));
    // The request sends the guest's current pose immediately. Apply local
    // feedback only after the host has been sent the pre-kick firing ray.
    const data=tap?{ads:tap.ads,tap:[tap.key,tap.yaw,tap.pitch]}:{ads:this.ads};
    if(auto)data.auto=true;
    this.command('fire',data);
    if(!this.host&&key!=='Knife'&&(equipped(m).mag||m.infiniteUntil>t))this.recoil(key);
  }
  tick(dt,u){
    if(this.done||this.g.net.waiting)return;
    const m=this.local,g=this.g;
    if(!this.draftWait)this.time+=dt;
    m.time=this.time;
    if(this.dying){if(this.time>=this.goAt)this.returnAll('Crew down');return;}
    if(this.host)this.tickServer(dt);else this.tickGuest(dt);
    glowWarning(this.director);
    if(this.done)return;
    this.down=m.health<=0;
    if(m.cardDue>=0&&m.draft){this.draftUI();return;}
    if(g.panel?.isDraft)g.close();
    if(this.draftWait)return;
    this.site.tick(dt);this.fx.tick(dt);
    this.finishTap();
    this.triggered=!!u.held.has('main');
    if(this.started&&!this.down&&!g.panel){
      if(this.triggered&&(m.knife||WEAPON_BY_ID[equipped(m).id].automatic))this.fire();
      sampleAim(this);
    }
    const key=armed(m),gun=equipped(m);
    if(key!==this.kit.id||key!=='Knife'&&gun.sight&&gun.sight!==this.kit.sight||this.kit.finish!==finishFor(g.s,key))this.kit.change(key,gun.sight,gun.tune);
    this.lastEnemy=this.director.remaining===1?this.director.enemies.find(e=>e.alive&&!e.hunt):null;
    this.showAllies();
    this.lastMarker.visible=!!this.lastEnemy&&this.lastEnemy.type!=='boss'&&!(this.lastEnemy.convertedUntil>this.time);
    if(this.lastEnemy){
      const e=this.lastEnemy;this.lastMarker.position.copy(e.position);this.lastMarker.position.y+=(e.crawl?.927:1.888*e.scale)+Math.sin(this.time*4)*.051;
    }
    if(m.t.cards.familiar){
      const twins=evolved(m.t.cards,'familiar'),chain=m.t.cards.wire,ice=chain&&m.t.cards.frost;
      const tone=ice?'#97fcff':chain?'#92bcff':'#ffdb8a';
      if(!this.star||this.star.userData.tone!==tone||twins!==this.star.userData.twins){
        dispose(this.star);this.star=group(this.w.dynamic);
        Object.assign(this.star.userData,{tone,twins});
        for(let k=0;k<(twins?2:1);k++){
          const q=group(this.star);
          blob(q,0,0,0,.044,.044,.044,lit(tone),true);
          for(let i=0;i<3;i++)box(q,0,0,0,.171,.018,.026,lit(i===1?'#ffffed':tone),0,Math.PI*i/3);
          bake(q);
        }
      }
      this.star.children.forEach((q,k)=>{
        const sign=k?-1:1;
        const pos=offset(g.p,g.p.yaw,.522*sign,1.023,g.p.eye+.218+Math.sin(this.time*3.49+k*3.1416)*.066);
        q.position.copy(pos);q.rotation.set(0,-g.p.yaw,this.time*1.97*sign);
        q.visible=!this.ads&&!this.down&&!m.transit?.riding;
      });
    }
    this.checkReload=equipped(m).mag===0;
    this.g.refresh=Math.min(this.g.refresh,this.g.elapsed+.05);
  }
  render(dt){
    const m=this.local,t=this.time;
    const boss=this.director.boss;
    if(boss)this.weakSpot(boss);
    else if(this.targetMark)this.targetMark.visible=false;
    const hidden=this.down||m.transit?.riding;
    if(this.priming&&!canThrow(this))releaseFrag(this,false);
    const ads=this.ads&&!hidden&&!handsBusy(m,t)&&!m.knife;
    this.fov=ads?(equipped(m).sight==='Magnified'?26:47):70;
    const phase=equipmentPhase(m,t);
    if(!this.priming&&!this.ads&&m.sipUntil>t){
      phase.sip=sipPhase(m,t);phase.tonic=m.tonic;
    }
    if(this.priming){
      this.guide??=new FragGuide(this);
      if(this.priming.over)this.guide.hide();
      else this.guide.update(liveRay(m));
      phase.grenade=.224;phase.reload=phase.inspect=0;
    }
    this.hands=this.kit.render(dt,{ads,hidden,...phase});
  }
  showAllies(){
    let used=0;
    for(const e of this.director.enemies){
      if(!e.alive||!(e.convertedUntil>this.time))continue;
      let mark=this.allyMarks[used++];
      if(!mark){
        mark=group(this.w.dynamic);
        const dark=lit('#084442');
        box(mark,0,0,0,.218,.218,.026,dark,0,Math.PI*.25);
        box(mark,0,0,.017,.179,.179,.012,lit('#7effe3'),0,Math.PI*.25);
        box(mark,0,0,.028,.083,.083,.012,dark,0,Math.PI*.25);
        this.allyMarks.push(bake(mark));
      }
      mark.visible=true;mark.position.copy(e.position);
      mark.position.y+=(e.crawl?.96:1.951*e.scale)+Math.sin(this.time*4)*.051;
      mark.quaternion.copy(this.g.camera.quaternion);
      mark.scale.setScalar(e.convertedUntil-this.time<1.32?.88+.17*Math.cos(this.time*14):1);
    }
    for(;used<this.allyMarks.length;used++)this.allyMarks[used].visible=false;
  }
  weakSpot(e){
    const open=this.time<e.exposedUntil;
    if(!open&&e.bossAction?.phase!=='windup'){
      if(this.targetMark)this.targetMark.visible=false;
      return;
    }
    if(!this.targetMark){
      this.targetMark=group(this.w.dynamic);
      for(const shade of ['#ffe77f','#69ffe7']){
        const part=group(this.targetMark);
        for(let k=0;k<4;k++){
          const p=group(part);p.rotation.z=k*Math.PI/2;
          box(p,.875,.61,0,.092,.62,.035,lit(shade));
          box(p,.61,.875,0,.62,.092,.035,lit(shade));
        }
        bake(part);
        part.traverse(o=>{
          if(!o.isMesh)return;
          o.material=o.material.clone();o.material.userData.shared=false;
          o.material.depthTest=o.material.depthWrite=false;o.material.transparent=true;o.renderOrder=6;
        });
      }
      this.toEye=v3();
    }
    const obj=this.targetMark,cam=this.g.camera;
    const head=e.hitFit?.regions.find(q=>q.region==='head');
    if(head)e.rig.mesh.skeleton.bones[head.i].localToWorld(obj.position.copy(head.offset));
    else obj.position.copy(e.position).y+=1.61*e.scale;
    const d=this.toEye.copy(cam.position).sub(obj.position),distance=d.length();
    const radius=(head?.radius||.14)*e.scale;
    obj.visible=distance>radius*1.6&&this.world.raycastDistance(cam.position,d.normalize().negate(),distance)>=distance-.055;
    if(!obj.visible)return;
    obj.position.addScaledVector(d,-radius*1.35);
    obj.quaternion.copy(cam.quaternion);
    obj.scale.setScalar((radius+distance*.006)*(open?1.08:1.18));
    obj.children[0].visible=!open;obj.children[1].visible=open;
  }
  camera(dt){
    const p=this.g.p,b=this.g.opt.shake;
    this.shake=damp(this.shake,0,12,dt);
    const ride=this.local.transit;
    if(ride?.kind==='zipline'){
      const pos=offset(p,ride.angle,0,-.243,p.eye+.024);
      return {pos,yaw:p.yaw,pitch:p.pitch,roll:Math.sin(this.time*4)*.013*b,smooth:700};
    }
    return {pos:v3(p.x+Math.sin(p.yaw)*.139,p.y+p.eye+Math.sin(p.phase*2)*b*.031*p.walk,p.z-Math.cos(p.yaw)*.139),yaw:p.yaw,pitch:p.pitch+this.shake*b,roll:Math.sin(this.time*26)*this.shake*.19*b,smooth:this.local.metro?.rider?1100:78};
  }
  pose(){
    const riding=this.site.travel?.pose(this.myId);
    if(riding)return riding;
    // Keep the camera on the firing line. As the player looks at the floor
    // the hips sit back and the knees open beyond the weapon and sleeves.
    const p=this.g.p,low=clamp((SURVIVOR.eye-p.eye)/(SURVIVOR.eye-SURVIVOR.crouchEye));
    const dip=clamp((-p.pitch-.56)/.774);
    return {pos:offset(p,p.yaw,0,-.022-dip*.098-low*(.085+dip*.088)),duck:low,squat:low};
  }
  netPose(){return heldWeapon(this.local,this.g.s);}
  mouseButton(n){return n===0?'main':n===2?'alt':null;}
  keyMap(code){return ({KeyJ:'knife',KeyK:'draw',KeyU:'aid',KeyB:'power',KeyG:'grenade',KeyP:'menu'})[code];}
  aimMove(p){hoverCancel(this,p);}
  buttonLift(p){hoverCancel(this,p);}
  act(k,phase,at,held){
    const g=this.g,m=this.local;
    if(this.pendingTap&&(k==='main'&&phase==='cancel'||phase==='down'&&
       ['draw','extra','knife','aid','grenade','second','inspect','use','map','menu','book','bag','list','view'].includes(k)))this.pendingTap=null;
    if(k==='grenade'){
      if(phase==='down')holdFrag(this);
      else releaseFrag(this,phase==='up');
      return true;
    }
    if(this.priming&&phase==='down'){
      if(['map','menu','list','book','bag','view','tool','toggle'].includes(k))releaseFrag(this,false);
      if(!['map','menu','list','book','bag','view','sprint'].includes(k))return true;
    }
    if(phase!=='down')return true;
    if(k==='menu'){g.menu();return true;}
    if(this.done)return true;
    if(k==='map'){this.chart();return true;}
    if(k==='list'||k==='book'||k==='bag'){this.pack();return true;}
    if(k==='view'){this.pack();return true;}
    if(k==='use'){
      if(this.dying)this.returnAll('Crew down');
      else if(this.started&&m.health>0)this.site.use();
      else if(!this.started)this.abandon();
      return true;
    }
    if(m.health<=0||this.dying||m.transit?.riding)return true;
    if(k==='jump'&&m.grounded&&!m.transit?.riding){m.vertical=SURVIVOR.jump*m.chaseScale;m.grounded=false;g.p.duck=0;g.sound.play('step');}
    else if(k==='crouch')g.p.duck=+!g.p.duck;
    else if(k==='sprint')g.sprint=!g.sprint;
    else if(k==='tool'||k==='toggle')this.extra=!this.extra;
    else if(k==='alt'){if(!m.knife){this.ads=!this.ads;if(this.started)this.command('aim',{ads:this.ads});}}
    else if(k==='main')this.tapFire();
    else if(k==='second')this.command('reload');
    else if(k==='extra')this.command('swap');
    else if(['power','knife','aid','inspect','draw','skip'].includes(k)){
      if(k==='draw'&&this.ads){this.ads=false;this.command('aim',{ads:false});}
      this.command(k);if(!['inspect','power','aid'].includes(k))this.extra=false;
    }
    return true;
  }
  stageCheckpoint(){
    if(this.started&&!this.done&&this.local&&this.desk.trip===this)this.desk.stage(this.mine);
  }
  suspend(){releaseFrag(this,false);this.inputReset();this.stageCheckpoint();}
  finish(){
    this.guide?.dispose();this.kit?.free();this.site?.dispose();this.fx?.dispose();this.director?.dispose();
    for(const m of [...this.members.values(),...this.left.values()])m.relics?.dispose();
    for(const art of this.knownRelics.values())art.dispose();
    for(const spot of this.guestHazards.values())dispose(spot);
    for(const mark of this.allyMarks)dispose(mark);
    this.g.ui.feedback.replaceChildren();dispose(this.star);dispose(this.lastMarker);dispose(this.targetMark);this.g.p.duck=0;
  }

  snapshot(){
    if(!this.host||!this.local)return null;
    const d=this.director;
    const roster=[...this.members.values()].map(m=>({id:m.id,t:m.t,status:fromKeys(m,memberSync),gesture:publicHands(m,this.time),draft:compactDraft(m.draft),
      relics:m.relics.items.map(a=>[a.gift.id,a.position.toArray(),a.born,a.until,a.claimed])}));
    const enemies=d.enemies.filter(e=>e.alive||this.time-e.died<1.75).map(e=>{
      const row=[
        e.id,e.type,round(e.position.x),round(e.position.y),round(e.position.z),round(e.group.rotation.y),Math.ceil(e.health),Math.ceil(e.maxHealth),
        e.species,e.mutations,e.ordinal,e.hunt,round(e.attackAge),e.attackPattern,e.wakeUntil,round(e.stridePhase),e.hitAt,e.exposedUntil,
        +e.alive,e.frozenUntil,e.convertedUntil,e.type==='boss'?writeCast(e):null,e.residentId,round(e.born),e.spawnDepth,e.attackCount,e.injury||0,e.fallAt==null?null:round(e.fallAt)
      ];
      if(e.launchVelocity)row.push(round(e.launchVelocity.y));
      return row;
    });
    const hazards=d.fields.map(f=>[f.kind,f.position.toArray(),f.radius,f.born]);
    return {session:this.desk.session,started:this.started,waiting:this.waiting,time:round(this.time),wave:this.wave,cleared:this.cleared,
      wait:round(this.wait),pending:d.pending,roster,enemies,site:this.site.snapshot(),hazards,fx:this.fx?.shared?.write(this.fx),hold:this.draftWait,dying:!!this.dying,
      warning:d.spawnWarning?[...d.spawnWarning.position.toArray(),d.spawnWarning.readyAt]:null};
  }
  receive(s){
    if(!s||s.session!==this.desk.session||this.host||this.done)return;
    const mine=s.roster?.find(a=>a.id===this.myId);
    if(!mine||!verifiesTrip(mine.t,this.ticket||this.mine,this.myId))return;
    if(s.started&&!this.started){
      this.desk.resume=null;
      if(this.g.s.lv.pending?.run!==mine.t.run)this.desk.checkpoint(mine.t);
    }
    this.pendingArrival=false;this.started=s.started;this.waiting=s.waiting;
    this.time=s.time;this.wave=s.wave;this.cleared=s.cleared;this.wait=s.wait;this.draftWait=s.hold;
    this.remoteDefeat=s.dying;
    this.teammates=s.roster.filter(a=>a.id!==this.myId).map(a=>({id:a.id,health:a.status.health,maxHealth:a.status.maxHealth,
      respawn:a.status.respawn,revive:a.status.revive,cardDue:a.status.cardDue,gesture:a.gesture}));
    const m=this.local,d=this.director;
    m.t=mine.t;m.draft=expandDraft(mine.draft);m.perks=new Set(m.t.perks);Object.assign(m,mine.status);
    m.sipUntil=mine.gesture?.[2]===7?mine.gesture[3]:0;
    if(m.sipUntil)m.tonic=mine.gesture[4];
    d.time=this.time;d.pending=s.pending;d.wave=this.wave;
    takeWarning(d,s.warning);
    this.site.read(s.site);
    this.fx.shared.read(s.fx);
    const keep=new Set();
    for(const [key,type,x,y,z,yaw,hp,max,species,traits,ordinal,hunt,age,pattern,wake,stride,hit,exposed,alive,frozen,converted,cast,residentId,born,depth,attacks,injury,fallAt,rise] of s.enemies){
      let e=d.enemies.find(e=>e.remoteKey===key);keep.add(key);
      const fresh=!e;
      if(!e){
        if(!alive)continue;
        e=d.spawn(type,v3(x,y,z),{practice:true,species,mutations:traits,ordinal,residentId});e.remoteKey=key;
        e.practice=!!hunt;e.hunt=hunt;
      }
      e.aimPos=v3(x,y,z);e.toYaw=yaw;e.health=hp;e.maxHealth=max;e.attackAge=age;e.attackPattern=pattern;e.wakeUntil=wake;e.stridePhase=stride;
      e.born=born??e.born;e.spawnDepth=depth??e.spawnDepth;e.attackCount=attacks??e.attackCount;
      if(fresh||e.aimPos.distanceToSquared(e.position)>16){
        e.position.copy(e.aimPos);e.group.rotation.y=yaw;placeResident(e,this.time);
      }
      e.hitAt=hit;e.exposedUntil=exposed;e.frozenUntil=frozen;e.convertedUntil=converted;e.velocity.copy(e.aimPos).sub(e.position).multiplyScalar(11);
      if(hunt&&this.site.spots[hunt-1]){
        const spot=this.site.spots[hunt-1];
        e.name=huntLabel(spot);
        if(alive){spot.mark=e;spot.ratio=hp/max;}
      }
      e.remoteRise=rise;
      if(injury)readInjury(d,e,injury,fallAt);
      if(type==='boss')readCast(d,e,cast);
      if(!alive&&e.alive){e.alive=false;e.died=this.time;}
    }
    for(let i=d.enemies.length-1;i>=0;i--)if(!keep.has(d.enemies[i].remoteKey))d._removeEnemy(i);
    const current=new Set();
    for(const [kind,point,r,born] of s.hazards){
      const key=point[0]+'/'+born;current.add(key);
      if(!this.guestHazards.has(key)){
        const o=group(this.w.dynamic,...point);cyl(o,0,.018,0,r,.022,lit(kind==='infection'?'#85b947':'#cc6341'),16);this.guestHazards.set(key,o);
      }
    }
    for(const [k,o] of this.guestHazards)if(!current.has(k)){dispose(o);this.guestHazards.delete(k);}
    const keys=new Set();this.remoteGifts=[];
    for(const [key,pos,born,until,claimed] of mine.relics){
      const definition=RELICS.find(gift=>gift.id===key);
      if(claimed)this.remoteGifts.push({gift:definition,until,claimed});
      else{
        keys.add(born);
        if(!this.knownRelics.has(born))this.knownRelics.set(born,createRelicArt(this.w.scene,definition,v3(...pos)));
      }
    }
    for(const [k,art] of this.knownRelics)if(!keys.has(k)){art.dispose();this.knownRelics.delete(k);}
  }
  tickGuest(dt){
    const d=this.director;d.time=this.time;
    for(const e of d.enemies){
      if(e.aimPos){
        e.position.lerp(e.aimPos,dist(e.position,e.aimPos)>4?1:clamp(dt*22));
        placeResident(e,this.time);
        e.group.rotation.y+=wrap(e.toYaw-e.group.rotation.y)*clamp(dt*24);
      }
      if(!e.alive){d._animateCorpse(e);continue;}
      d.paintStatus(e);
      if(e.bossAction)paintCrewCast(d,e);
      d._animate(e,dt);
    }
    for(const [k,art] of this.knownRelics)art.update(this.time-k,this.g.camera.position,this.world);
  }
  draftUI(){drawHand(this);}
  recipes(drafting=false){drawRecipes(this,drafting);}
  pack(){
    const g=this.g,m=this.local,live=this.desk.trip===this;
    const p=g.open('Field kit',{className:'trip-bag',label:'Seed '+this.plan.seed,pause:true});
    const info=el('div','kit-lines'),receipt=el('div','kit-lines');
    let clock=0,last;
    const refresh=dt=>{
      clock-=dt;if(clock>0)return;clock=.246;
      const t=m.t,hp=Math.ceil(m.health),armor=Math.ceil(m.armor+(m.extraArmor||0));
      const signals=this.site.lockers&&(this.site.channels.every(Boolean)?dispatchCall(this.site):'Prototype and pact locations');
      const key=JSON.stringify([signals,t.guns,hp,m.maxHealth,armor,t.stock,t.spent,t.parts,t.xp,t.cash,t.plans,t.curse,t.perks,m.power]);
      if(key===last)return;last=key;
      const rows=[];
      for(const w of t.guns)rows.push(line(WEAPON_BY_ID[w.id].name,w.sight+' · '+(w.loan?'On loan':'Tune '+w.tune),null,w.mag+' / '+(w.free+w.paid-w.mag)));
      const active=t.perks.map(k=>(perks[k]||k).split(' · ')[0]).join(' · ');
      rows.push(perkRow(this,active));
      if(signals)rows.push(line('Field signals',signals,()=>openSignals(this),'Clues'));
      rows.push(line('Health',hp+' / '+Math.ceil(m.maxHealth)+' · Armor '+armor,null,t.stock.aid+(t.stock.aid===1?' kit':' kits')),
        line(t.power,t.stock.grenade+(t.stock.grenade===1?' grenade':' grenades'),null,t.stock[t.power]+' ready'));
      if(live)rows.push(line('Taken home',showParts(t.parts)||'No salvage yet',null,money(t.cash)+' · '+t.xp+' XP'));
      if(t.plans.length)rows.push(line(planNames[t.plan.venue],'Restoration plan · Second Tide'));
      if(t.curse)rows.push(line('Pact',t.curse));
      info.replaceChildren(...rows);
      if(live)receipt.replaceChildren(...supplyLines(supplyReport(this.ticket?.issued,t.spent,g.s.supply),true));
    };
    p.body.append(info);refresh(0);if(g.net.active)p.tick=refresh;
    if(this.plan.chaos)p.body.append(line('Chaos cards','Ranks and fusion recipes',()=>this.recipes()));
    p.body.append(receipt);
    p.footer.append(button('Inspect',()=>{g.close();this.command('inspect');}),button(m.knife?'Draw gun':'Draw knife',()=>{g.close();this.command('draw');}),button('Done',()=>g.close(),'primary'));
  }
  menu(p){
    const g=this.g;
    p.body.prepend(line('Field kit',this.plan.seed+' · '+this.mine.cleared+' waves cleared',()=>this.pack(),'View'),
      this.started?line('Return home',this.host?'End this trip for the crew and keep your rewards':'Leave this trip with your own rewards',()=>this.abandon(),'Leave'):
        line('Back to office',this.host?'Bring everyone back before departure':'Choose your gear again',()=>this.abandon(),'Return'));
    if(this.wait>.31&&this.host&&this.started&&!this.draftWait)p.footer.append(button('Start next wave',()=>{g.close();this.command('skip');}));
  }
  abandon(){
    const g=this.g;
    if(!this.started){
      const message=this.host?'Bring the whole crew back. No supplies will be spent.':'Leave the starting room to change your gear. The others will wait for you.';
      return g.confirm('Back to the office?',message,()=>{
        if(this.done||g.activity!==this)return;
        if(this.started)return g.tell('The trip has begun · Leave from the field menu');
        if(this.host)return this.returnAll('Retreated');
        g.net.request('lvWait',{session:this.desk.session},result=>{
          if(result?.office&&!this.done&&g.activity===this&&!this.started)this.desk.withdraw('Back at the office');
        });
      },'Back to office');
    }
    g.confirm('Return home?',this.host?'End this trip for the crew. Cash and supplies will be settled separately.':'Return with what you have earned so far.',()=>this.command('quit'),'Return');
  }
  allies(){
    if(!this.host)return this.teammates;
    return [...this.members.values()].filter(a=>a.id!==this.myId);
  }
  partyHUD(){
    const g=this.g;
    return this.allies().map(a=>{
      const q=g.net.actor(a.id);
      if(!q||q.space!=='survival')return '';
      const down=a.health<=0,help=down&&a.revive>0;
      const d=range(g.p,q),h=q.y-g.p.y;
      const status=q.away?'Away':a.cardDue>=0?'Choosing':down?a.respawn?'Reviving':help?Math.floor(clamp(a.revive/2.5)*100)+'%':'Down':Math.ceil(a.health)+' HP';
      const label=esc(q.name||'Ally');
      return '<div class="crew-vital '+(down?'fallen':'')+'"><i style="transform:rotate('+wrap(bearing(g.p,q)-g.p.yaw).toFixed(1)+'rad)">↑</i>'+
        '<b>'+label+'</b><span>'+(Math.abs(h)>2?h>0?'▲ ':'▼ ':'')+Math.round(d)+'m</span><em>'+status+'</em></div>';
    }).join('');
  }
  rescueHint(){
    if(this.down)return '';
    for(const a of this.allies()){
      if(a.health>0||a.respawn)continue;
      const q=this.g.net.actor(a.id);
      if(!q||q.away)continue;
      const d=range(this.g.p,q);
      if(d>4.9)continue;
      const who=esc(q.name||'ally');
      if(d>2)return 'Move within 2 m of '+who;
      return a.revive>0?bar('Helping '+who,clamp(a.revive/2.5)):'Clear the way to '+who;
    }
    return '';
  }
  hud(){
    const m=this.local,g=this.g,t=m.t,now=this.time,gun=equipped(m),d=this.director;
    const boss=d.boss,ready=this.started&&!this.dying&&!this.remoteDefeat&&!this.draftWait;
    const field=this.extra?fieldButton(m,now):null;
    const items=!ready||m.health<=0||m.transit?.riding?[]:this.extra?[
      this.priming?action('tool','Cancel','close',this.priming.over?'major stow over':'major stow'):action('tool','Back','back','major'),action('draw',m.knife?'Gun':'Draw','sword'),action('inspect','Inspect','view'),
      action('aid','Aid '+t.stock.aid,'plus'),action('grenade',this.priming?'Throw':'Frag '+t.stock.grenade,'sun','',true),action('power',field.label,'wave',field.style),
      action('sprint',g.sprint?'Walk':'Sprint','sprint'),action('list','Gear','bag')
    ]:[
      action('main',m.knife?'Slash':'Fire',m.knife?'sword':'aim','major',true),
      ...(m.knife?[action('draw','Gun','right'),action('inspect','Inspect','view')]:
        [action('alt',this.ads?'Hip':'Aim','view','',true),action('second','Reload','rotate'),action('knife','Knife','sword'),action('extra','Switch','right')]),
      action('tool','More','more'),
      action('jump','Jump','jump'),action('crouch',g.p.duck?'Stand':'Duck','down')
    ];
    const timer=this.wait>0?'Ready in '+Math.ceil(this.wait):'Wave '+this.wave+' · '+d.remaining;
    const detail=g.net.waiting?'Host paused':this.dying||this.remoteDefeat?'Crew down':!this.started?(this.pendingArrival?'Joining the crew':this.waiting||'Step clear to begin'):this.draftWait?'Waiting for the draft':m.health<=0?m.respawn?'Reviving…':m.revive?'Revive '+Math.ceil(m.revive*40)+'%':'Down · Awaiting help':timer;
    const top=[action('map','Chart','map'),action('list','Gear','bag'),action('menu','Menu','menu')];
    let title=this.dying?'Return home':!this.started?'Back to office':this.down?null:this.site.prompt(this.site.facing,m);
    const boosts=[['Ammo',m.infiniteUntil],['Instant',m.instaUntil],['Bonus',m.doubleUntil],...(this.host?m.relics.items:this.remoteGifts||[]).filter(x=>x.claimed).map(x=>[x.gift.label,x.until])].filter(a=>a[1]>now);
    const hp=bar(Math.ceil(m.health)+' HP',m.health/m.maxHealth,'health');
    const status=boosts.length?'<span class="powerdate">'+boosts.map(([s,t])=>esc(s)+' '+Math.ceil(t-now)).join(' · ')+'</span>':'';
    const stats=this.priming?'<div class="pill">Frag ×'+t.stock.grenade+' · 2.4 s fuse</div>':m.knife?'<div class="pill">Service knife</div>':this.kit.counter(gun,m.infiniteUntil>now);
    const extra=[m.shield?'Block ×'+m.shield:'',m.extraArmor?'Guard +'+Math.ceil(m.extraArmor):''].filter(Boolean);
    const info='<div class="vitals">'+hp+'<span>'+money(t.cash)+' · '+t.cleared+' clear'+(t.cleared===1?'':'s')+(m.armor?' · Vest '+Math.ceil(m.armor):'')+'</span>'+
      (extra.length?'<span class="powerdate">'+extra.join(' · ')+'</span>':'')+status+'</div>';
    const hunt=this.site.huntFocus;
    const alert=hunt&&!hunt.done&&!this.down&&ready?'<div class="bossplate hunt">'+
      bar(huntLabel(hunt)+(hunt.active?'':' · Sleeping'),hunt.mark?hunt.mark.health/hunt.mark.maxHealth:hunt.ratio??1,'health')+
      '<small>'+huntReward(hunt)+'</small></div>':'';
    const bossHud=boss?bossPlate(boss,now,m):alert;
    const hint=this.priming?throwHint(this):field&&ready&&!this.down?esc(field.hint):m.transit?.riding?esc(m.transit.label):this.rescueHint()||(this.site.room?.name&&this.started&&!this.down?esc(trackedHint(this)||this.site.travel?.guide?.hint()||this.site.room.address||this.site.room.name):'');
    const hit=now<this.hitUntil?'<span class="hitmark '+(this.critical?'head':'')+'">×</span>':'';
    const hurt=now<this.hurtUntil?'<div class="hurtway" style="transform:translate(-50%,-50%) rotate('+this.hitDir+'rad)"></div>':'';
    const center='<div class="pill">'+esc(detail)+'</div>'+bossHud+(m.reloadUntil>now?'<div class="pill">'+bar('Reload',(now-m.reloadStart)/(m.reloadUntil-m.reloadStart))+'</div>':'');
    const impact=now<this.limbUntil?'<span class="impactcue">'+esc(this.limbLabel)+'</span>':'';
    const ally=this.aimAlly;
    const tag=ally?.alive&&ally.convertedUntil>now&&ready&&!this.priming&&!this.down?'<span class="impactcue ally">Ally · '+Math.ceil(ally.convertedUntil-now)+'s</span>':'';
    const effects=hit+hurt+(tag||impact);if(g.ui.feedback.innerHTML!==effects)g.ui.feedback.innerHTML=effects;
    return {title,balance:false,stats:m.transit?.riding?'':stats,items,top,info,center,hint,mode:'lv',pad:this.extra?'gear':'lv',reticle:!this.down&&!m.transit?.riding};
  }
  chart(pin){chartView(this,pin);}
}
function ringMark(parent){
  box(parent,0,.109,0,.214,.049,.051,lit('#ffca69'));
}
