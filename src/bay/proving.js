import {trialMenu,trialTargets,trialNames,trialManifest} from './weapon-trials.js';
import {WEAPON_BY_ID} from '../data.js';
import {handling} from './weapon-notes.js';
import {Trip} from './trip.js';
import {ProvingHall} from '../proving-hall.js';
import {reserveCast} from './field-ready.js';
import {DUELISTS,DUEL_CUES,duelName} from '../boss-duels.js';
import {Space} from './space.js';
import {box,label,lit,ring,cyl} from './kit.js';
import {action,bar,bodyText,line,button} from './interface.js';

const noop=()=>{};
const count=(n,label)=>n+' '+label+(n===1?'':'s');
const record=(r,crit)=>[count(r.local.sequence,'shot'),count(r.hits,'hit'),count(r.crit,crit)].join(' · ');
function chamber(g,settings,back){
  const w=new Space(g,'practice');
  w.private=true;
  w.scene.remove(w.lights.sun,w.lights.sun.target,w.lights.hemi);
  const hall=w.native=new ProvingHall(w.scene,{venue:'Motel',seed:414});
  hall.nativeSeed=414;
  w.cleanup.push(()=>hall.dispose());
  w.safe=({x,y,z})=>hall.canMove(x,z,y,.31,1.76);
  w.ground=()=>0;
  w.spawn={x:hall.spawn.x,y:0,z:hall.spawn.z,yaw:0,pitch:.01};
  const Session=settings.trial?WeaponTrial:Drill;
  w.startDrill=()=>g.begin(new Session(g,w,settings,back));
  for(const dir of [1,-1]){
    const z=dir*11.266,rot=dir>0?Math.PI:0;
    box(w.fixed,0,4.894,z,7.7,1.446,.114,'#162630');
    for(const dy of [-.72,.72])box(w.fixed,0,4.893+dy,z-dir*.057,7.72,.043,.103,lit('#dfb774'));
    label(w.fixed,'PROVING HALL',0,5.061,z-dir*.063,6.52,.697,'#ffdb92',null,rot,'Headland');
    label(w.fixed,'L A S T    V A C A N C Y',0,4.508,z-dir*.067,3.363,.343,'#a1dbcd',null,rot);
    for(let j=-3;j<=3;j++){
      const x=j*3.17;
      for(const s of [-1,1]){
        box(w.fixed,x+s*1.15,1.673,z,.094,3.36,.181,'#715a40');
        box(w.fixed,x+s*.946,1.673,z-dir*.038,.073,3.36,.115,'#102934');
      }
      box(w.fixed,x,.797,z,1.85,1.567,.173,'#1c363e');
      box(w.fixed,x,1.61,z-dir*.095,1.88,.043,.059,lit('#81bbad'));
      box(w.fixed,x,.177,z-dir*.094,1.84,.088,.109,'#735639');
      if(Math.abs(j)>1){
        ring(w.fixed,x,4.689,z,.618,.049,lit('#eab96c'),0);
        cyl(w.fixed,x,4.689,z,.562,.085,'#152334',24,1,Math.PI/2);
        label(w.fixed,String(Math.abs(j*2)-(j<0?1:0)),x,4.664,z-dir*.057,.5,.527,'#ffd789',null,rot,'Headland');
      }
      for(const side of [-1,1]){
        box(w.fixed,side*11.762,2.97,x+.978,.338,5.94,.285,'#22343d');
        box(w.fixed,side*11.541,3.81,x+.973,.133,2.12,.069,lit('#74babe'));
      }
      box(w.fixed,x,5.978,dir*5.67,.236,.18,11.25,'#273844');
      box(w.fixed,x,5.874,dir*6.04,.064,.061,9.98,lit('#edd59e'));
    }
    for(let i=1;i<6;i++)for(const sign of [-1,1]){
      const x=sign*(1.66+i*1.725);
      box(w.fixed,x,.008,dir*9.421,.022,.009,3.363,lit('#b88757'));
      box(w.fixed,dir*9.896,.008,x,3.191,.009,.022,lit('#b88757'));
      for(let j=0;j<3;j++)box(w.fixed,x+j*.27,2.613,z,.126,.665,.052,j===0?'#c38342':'#846343',0,-.32);
    }
  }
  return w.finish();
}

export async function prove(g,menu,settings){
  const old=g.world;
  const cast=reserveCast('Practice');
  try{await cast.ready;}catch(error){cast.release();throw error;}
  if(g.panel!==menu||g.world!==old){cast.release();return;}
  const {x,y,z,yaw,pitch}=g.p;
  const back={space:old.id,pos:{x,y,z,yaw,pitch},view:g.cameraMode,orbit:g.orbit};
  let w;
  try{w=chamber(g,settings,back);}catch(error){cast.release();throw error;}
  w.cleanup.push(cast.release);
  g.travel.spaces.set('practice',w);
  g.change(w,w.spawn);
}

// A drill owns its director, avatar and borrowed equipment. No desk trip,
// room channel, supply reservation, checkpoint or permanent reward exists.
export class Drill extends Trip{
  constructor(g,w,settings,back){
    super(g,w,{plan:{seed:'Practice',venue:'Motel',chaos:false},checkpoint:noop,session:'practice'});
    this.host=true;this.settings=settings;this.back=back;this.id='drill';
    this.crit=this.hits=this.broken=this.incoming=0;
    this.idx=settings.index;
  }
  createSite(){
    return {tick:noop,dispose:noop,prompt:()=>'',quest:{},use:noop};
  }
  start(){
    super.start();
    this.started=true;
    const t=this.mine,m=this.local;
    for(const k of t.guns){k.free=k.capacity*99;k.paid=0;k.mag=k.capacity;}
    t.stock={aid:2,grenade:3,vest:1,[t.power]:2};m.armor=65;
    this.setChallenge();this.g.input.reset();
  }
  setChallenge(){
    const {index,hard,move,repeat}=this.settings,d=this.director;
    const e=this.enemy=d.spawn('boss',this.world.bossSpawn,{wave:18,practice:true,species:index+1,enraged:!!hard});
    this.initial=e.health;
    e.castCount=move;
    // Selecting an alternate must not release the caster during the
    // opening countdown. The first warning needs a full line of sight.
    e.wakeUntil=e.nextBossAction-.002;e.spawnDepth=0;
    if(repeat)d.crewDuel.repeat=move;
    this.wave=18;
  }
  signal(event){this.event(event);}
  netPose(){return 'practice';}
  enemyEvent(e){
    if(e.type==='enemy-hit'){
      this.hits++;if(e.headshot)this.crit++;
    }
    if(e.type==='boss-interrupted')this.broken++;
    super.enemyEvent(e);
  }
  command(k,data={}){
    if(this.done||this.result)return;
    const reply=this.request({...this.g.p,id:this.myId},{k,...data});
    if(reply?.reason)this.g.tell(reply.reason);
  }
  end(won){
    if(this.result)return;
    this.result={won,time:this.time};
    this.g.sound.play(won?'coin':'thud');
  }
  defeat(){this.end(false);}
  kill(){this.end(true);}
  hurt(m,amount,ctx){
    const before=m.health+m.armor;
    super.hurt(m,amount,ctx);
    this.incoming+=before-m.health-m.armor;
    if(m.health<=0)this.end(false);
  }
  move(dt,u){
    return this.g.panel||this.result?true:super.move(dt,u);
  }
  tick(dt,u){
    if(this.g.panel||this.done)return;
    if(this.result){
      this.time+=dt;
      if(this.time-this.result.time>.62)this.summary();
      return;
    }
    super.tick(dt,u);
  }
  replay(){
    if(this.g.world===this.w)this.g.change(this.w,this.w.spawn);
  }
  async exit(options=false){
    const g=this.g;
    if(g.world!==this.w||this.leaving)return;
    this.leaving=true;
    await g.go(this.back.space,this.back.pos);
    g.cameraMode=this.back.view;g.third=this.back.view!==0;g.orbit=this.back.orbit;g.camReset=true;
    if(options)g.pickDuel();
  }
  summary(){
    const g=this.g,won=this.result.won;
    const p=g.open(won?'Drill complete':'Knocked down',{pause:true,label:'Proving Hall',back:()=>this.exit()});
    const health=Math.max(0,this.enemy.health);
    p.body.append(line(this.enemy.name,(this.settings.hard?'Enraged · ':'')+this.result.time.toFixed(1)+' seconds',null,won?'Defeated':Math.ceil(health)+' HP left'),
      line('Combat',record(this,'weak point'),null,this.broken+' interrupt'+(this.broken===1?'':'s')),
      line('Damage',Math.round(this.incoming)+' taken',null,Math.round(this.initial-health)+' dealt'),
      bodyText('Practice only. No stock used or trophies awarded.'));
    p.footer.append(button('Leave',()=>this.exit()),button('Change boss',()=>this.exit(true)),button('Retry',()=>this.replay(),'primary'));
  }
  pause(){
    if(this.result)return this.summary();
    const g=this.g,chosen=this.enemy.bossAction?.kind||this.idx+1+8*(this.settings.repeat?this.settings.move:this.enemy.castCount%3);
    const p=g.open(this.enemy.name,{label:'Practice paused',pause:true});
    for(const i of [0,1,2]){
      const id=this.idx+1+8*i;
      p.body.append(line(duelName(id),DUEL_CUES[id].hint,null,id===chosen?'Now':''));
    }
    p.body.append(bodyText('Fire into the yellow brackets to interrupt. A green frame means weak-point hits deal twice the damage.'),
      line('Change boss',DUELISTS.length+' drills',()=>this.exit(true)));
    p.footer.append(button('Leave',()=>this.exit()),button('Retry',()=>this.replay()),button('Resume',()=>g.close(),'primary'));
  }
  act(k,phase,at,held){
    if(['menu','pause','map','book','list','use','bag'].includes(k)){
      if(phase==='down')this.pause();
      return true;
    }
    if(this.result)return true;
    return super.act(k,phase,at,held);
  }
  heading(){return 'Drill · '+this.time.toFixed(1)+' s';}
  hud(){
    const h=super.hud();
    h.top=[action('menu','Drill','menu')];
    h.title='';if(!this.priming&&!this.extra)h.hint='Practice · '+this.broken+' interrupt'+(this.broken===1?'':'s');
    h.items=h.items.filter(k=>k.key!=='list');
    const m=this.local,gun=this.mine.guns[this.mine.slot];
    h.info='<div class="vitals">'+bar(Math.ceil(m.health)+' HP',m.health/m.maxHealth,'health')+
      '<span>Vest '+Math.ceil(m.armor)+' · '+this.crit+' weak hits</span></div>';
    if(!this.priming&&!m.knife)h.stats=this.kit.counter(gun,true);
    h.center=h.center.replace(/Wave [^<]+/,this.heading());
    return h;
  }
}

export class WeaponTrial extends Drill{
  manifest(){return trialManifest(this.g.s,this.settings);}
  setChallenge(){
    this.clearedTargets=this.dealt=0;
    this.targets=trialTargets(this.settings.mode).map(({type,x,z,options},i)=>{
      const e=this.director.spawn(type,this.world.spawn.clone().set(x,0,z),options);
      e.spawnDepth=0;e.wakeUntil=this.settings.mode===0?0:1.46+.24*i;
      return e;
    });
    this.mine.guns[0].loan=true;
    this.g.tell(trialNames[this.settings.mode]+' · Five targets',1.32);
  }
  tickServer(dt){
    if(this.settings.mode===0)for(const e of this.targets)e.stationary=e.convertedUntil<=this.time;
    super.tickServer(dt);
  }
  enemyEvent(e){
    if(e.type==='enemy-hit')this.dealt+=e.damage;
    super.enemyEvent(e);
  }
  kill(){if(++this.clearedTargets===this.targets.length)this.end(true);}
  heading(){return this.clearedTargets+' / '+this.targets.length+' · '+this.time.toFixed(1)+'s';}
  weapons(){
    const g=this.g;
    trialMenu(g,{settings:this.settings,back:()=>this.pause(),start:(p,choice)=>{
      if(g.panel!==p||g.activity!==this)return;
      Object.assign(this.settings,choice);this.replay();
    }});
  }
  act(k,phase,at,held){
    if(k==='list'||k==='book'||k==='bag'){
      if(phase==='down')this.weapons();
      return true;
    }
    return super.act(k,phase,at,held);
  }
  report(){
    const g=this.g,result=this.result,plan=this.settings,gun=WEAPON_BY_ID[plan.trial];
    const title=result?result.won?'Targets cleared':'Knocked down':'Trial paused';
    const p=g.open(title,{label:trialNames[plan.mode],pause:true,back:result?()=>this.exit():undefined});
    p.body.append(
      line(gun.name,handling[gun.id],null,plan.sight),
      line('Targets',this.clearedTargets+' of '+this.targets.length+' cleared',null,(result?.time??this.time).toFixed(1)+'s'),
      line('Combat',record(this,'headshot'),null,Math.round(this.dealt)+' dealt'),
      line('Damage',plan.power+' · '+(plan.tune?'Tune '+plan.tune:'Stock'),null,Math.round(this.incoming)+' taken'),
      line('Change weapon','Switch gear or target group and restart',()=>this.weapons(),'Choose'),
      bodyText('Practice only. No supplies used or progress awarded.')
    );
    p.footer.append(button('Leave',()=>this.exit()));
    if(result)p.footer.append(button('Weapons',()=>this.weapons()),button('Retry',()=>this.replay(),'primary'));
    else p.footer.append(button('Reset',()=>this.replay()),button('Resume',()=>g.close(),'primary'));
  }
  summary(){this.report();}
  pause(){this.report();}
  hud(){
    const h=super.hud();
    h.top=[action('list','Weapons','bag'),action('menu','Trial','menu')];
    if(!this.extra&&!this.priming)h.hint=Math.round(this.dealt)+' dealt · '+this.hits+' hit'+(this.hits===1?'':'s');
    return h;
  }
}
