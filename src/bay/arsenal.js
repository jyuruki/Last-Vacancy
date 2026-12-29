import * as T from 'three';
import {WEAPON_BY_ID} from '../data.js';
import {DUELISTS,DUEL_CUES} from '../boss-duels.js';
import {trialMenu} from './weapon-trials.js';
import {triggerTime,burstGap} from './weapon-notes.js';
import {arms} from './economy.js';
import {day} from './save.js';
import {v3,group,box} from './kit.js';
import {plateRack,plateContact,tipPlate,resetRack,firingLine} from './plate-rack.js';
import {plateBoard} from './plate-board.js';
import {brass,wood} from './props.js';
import {action,bodyText,line,button,tabs} from './interface.js';
import {clamp,wrap} from './math.js';
import {saveSweep,sprintResult,sprintOrder,sprintTime} from './plate-best.js';
import {installPlates} from './plate-party.js';
import {westBack} from './plate-round.js';
import {EYE} from './space.js';
import {blocksAim} from './net.js';
import {SURVIVOR} from '../player-native.js';

import {gunArt} from './weapon-shapes.js';
import {FirstPersonKit} from './weapon-view.js';
export {gunArt,knifeArt} from './weapon-shapes.js';
export {FirstPersonKit} from './weapon-view.js';

export function rayFor(p){
  const cp=Math.cos(p.pitch);
  return new T.Ray(v3(p.x,p.y+(p.eye??1.59),p.z),v3(Math.sin(p.yaw)*cp,Math.sin(p.pitch),-Math.cos(p.yaw)*cp));
}
export function installArsenal(g){
  installPlates(g);
  g.gunArt=gunArt;
  g.rangeRoom=(w,p,l)=>{
    const set=group(p,0,0,westBack);rangeArt(w,set,l.x,l.z+westBack,0,'west');
    w.focus('plater',l.x,1.155,l.z-2.693,'Plate Sprint',()=>g.pickRange(),{r:2.608,size:1.162,sub:()=>g.plateNotice('town')});
    plateBoard(w,set);
  };
  g.pickTrials=(key,back=()=>g.pickRange())=>trialMenu(g,{key,back,start:async(p,plan)=>{
    const lib=await import('./proving.js');
    if(g.panel===p)await lib.prove(g,p,plan);
  }});
  g.plateNotice=space=>{
    const c=g.plates.watch(space);
    if(c)return c.name+' · '+c.hits+' of 12';
    if(space==='town')return g.s.receipts['plate/'+day({time:g.clock()})]?'Prize collected · Free practice':'First win today · $25';
    return 'Free practice';
  };
  g.pickRange=()=>{
    const p=g.open('Plate Sprint',{label:g.plateNotice(g.world.id)});
    const note=p.header.querySelector('.badge');
    p.tick=()=>{const s=g.plateNotice(g.world.id);if(note&&note.textContent!==s)note.textContent=s;};
    p.body.append(line('Weapon trials','Try any gun and optic against five live targets',()=>g.pickTrials(),'Free'));
    p.body.append(line('Proving Hall','Rehearse any of the eight bosses with free supplies',()=>g.pickDuel(),'Boss drills'));
    if(g.world.id==='motel')p.body.append(line('Quarantine','Behind the planning board · Moving targets for the crew',()=>g.galleryRange.welcome(),g.galleryRange.style().open?'Open':'Level 3'),
      line('Motel trim','Preview finishes for this office',()=>g.galleryRange.decor()));
    p.body.append(bodyText('Hit 12 different plates in 30 seconds. The first hit starts the clock.'+(g.world.id==='town'?' The first win each town day pays $25.':' Free practice. Visit West End for the daily prize.')));
    p.body.append(...arms.map(({sku,name,weapon:w})=>{
      const best=g.s.stats.sprints?.[sku];
      return line(name,w.magazine+' rounds'+(best?' · Best '+sprintTime(best):''),()=>g.startRange(sku),'Try');
    }));
  };
  g.pickDuel=(index=-1,move=0,hard=0,repeat=0)=>{
    if(index<0){
      const p=g.open('Proving Hall',{label:'Private practice',back:()=>g.pickRange()});
      p.body.append(bodyText('Take your current loadout. Ammo and supplies are free. Trophies and earnings come from real trips.'));
      for(const [i,[name,...moves]] of DUELISTS.entries()){
        p.body.append(line(name,moves.join(' · '),()=>g.pickDuel(i),g.s.lv.trophies.includes(name)?'Won':'Train'));
      }
      return;
    }
    const [name,...moves]=DUELISTS[index],cue=DUEL_CUES[index+1+8*move];
    const p=g.open(name,{label:'Boss drill',back:()=>g.pickDuel()});
    p.body.append(tabs(moves,move,i=>g.pickDuel(index,i,hard,repeat)),
      line(moves[move],cue.hint),
      tabs(['Full health','Enraged'],hard,i=>g.pickDuel(index,move,i,repeat)),
      tabs(['Cycle all three','Repeat one move'],repeat,i=>g.pickDuel(index,move,hard,i)),
      bodyText('When the yellow brackets appear, hit the weak point to interrupt. Avoid the whole attack or interrupt it to turn the brackets green for double damage.'));
    const start=async(e,b)=>{
      if(b.disabled)return;
      b.disabled=true;b.textContent='Preparing…';
      try{
        const lib=await import('./proving.js');
        await lib.prove(g,p,{index,move,hard,repeat});
      }catch(error){
        console.error('Could not open the Proving Hall',error);
        if(g.panel===p){b.disabled=false;b.textContent='Retry';g.tell('The hall is unavailable · Check the offline pack');}
      }
    };
    p.footer.append(button('Boss list',()=>g.pickDuel()),button('Start drill',start,'primary','aim'));
  };
  g.startRange=key=>{
    const w=g.world,r=w.range;if(!r)return;
    g.plates.take(key,session=>{
      const old={x:g.p.x,y:g.p.y,z:g.p.z,yaw:g.p.yaw,pitch:g.p.pitch};
      g.begin(new Range(g,r,key,old,session));
    });
  };
}
export function rangeArt(w,a,x,z,yaw,id){
  box(a,0,1.589,-3.183,12.441,3.188,.241,'#2b363f');
  for(const s of [-1,1])box(a,s*6.179,1.473,0,.147,2.963,6.382,'#475558');
  box(a,0,.968,2.063,12.167,.234,.657,wood);
  box(a,0,.459,2.066,11.999,.92,.31,'#546568');
  box(a,0,.014,3.084,11.828,.038,.128,brass);
  const rack=plateRack(w,a,x,z,yaw);
  const s=Math.cos(yaw);
  const side=Math.sin(yaw);
  w.solid(x+side*.427,1.386,z-s*.427,Math.abs(s)>.5?12.393:5.591,2.788,Math.abs(s)>.5?5.591:12.393,{owner:id==='west'?'plater':'practiceWall'});
  w.range={...firingLine(x,z,yaw),centers:rack.centers,rack,id};
}
export class Range{
  directAim=true;
  noStick=true;
  constructor(g,r,key,old,session=null){
    this.session=session;
    this.id='range';this.g=g;this.r=r;this.key=key;this.old=old;this.lockMove=this.noPortal=this.blockFocus=this.blockUse=true;this.noOrbit=true;
    this.weapon=WEAPON_BY_ID[key];
  }
  start(){
    const {g,r}=this;
    this.view={third:g.third,cameraMode:g.cameraMode,orbit:g.orbit};
    g.third=false;g.cameraMode=0;g.camReset=true;
    Object.assign(g.p,{x:r.x,y:r.y??.055,z:r.z,yaw:r.yaw,pitch:0,eye:EYE,vx:0,vz:0,walk:0,duck:0});
    r.viewer=null;
    this.reset();this.kit=new FirstPersonKit(g,this.key);
    g.tell('Hit all twelve · First hit starts the clock',2.7);
  }
  netPose(){return this.session?.tool||'range';}
  obscures(p){return blocksAim(this.g.p,p);}
  inputReset(){this.suspend();}
  suspend(){
    this.pressed=false;this.burst=0;this.queued=null;
  }
  reset(){
    this.suspend();
    this.time=this.next=this.reload=this.automaticReload=this.hits=this.shots=this.inner=0;
    this.ads=this.done=this.checked=this.newBest=false;this.mag=this.weapon.magazine;this.remaining=30;this.startAt=null;
    this.g.p.pitch=0;this.g.p.yaw=this.r.yaw;
    resetRack(this.r);
  }
  target(){return plateContact(this.r,rayFor(this.g.p));}
  shoot(follow=false,aim=null){
    const {g,weapon:w,time}=this;
    if(this.done||this.reload>0||g.panel||g.input.configuring)return;
    if(!follow){
      if(time+.006<this.next||this.burst>0)return;
      if(!this.mag)return this.fill();
      this.burst=(w.burst||1)-1;
      this.next=time+triggerTime(w);
    }
    this.nextBurst=time+burstGap;
    this.mag--;
    if(!this.mag){this.burst=0;this.automaticReload=time+SURVIVOR.autoReloadDelay;}
    this.kit.fire(w.recoil*.575);g.sound.play(w.shot,.28);
    this.shots++;
    const ray=aim||rayFor(g.p),hit=plateContact(this.r,ray);
    // An in-room owner settles the reward synchronously. Capture eligibility
    // before the host replay so a second message cannot cover the payout.
    const key=hit&&this.hits===11&&this.r.id==='west'?'plate/'+day({time:g.clock()}):null;
    const earns=key&&!g.s.receipts[key];
    const result=hit&&this.hits===11?sprintResult(this.key,g.world?.id,time-this.startAt,this.shots,this.inner+(hit.inner?1:0)):null;
    if(result){
      const best=g.s.stats?.sprints?.[this.key];
      this.newBest=!best||sprintOrder(result,best)<0;
    }
    if(this.session){
      g.plates.send(this,'fire',{dir:ray.direction.toArray(),follow});
      if(g.activity!==this)return;
    }
    g.p.pitch=clamp(g.p.pitch+.007*w.recoil,-1.3,1.3);
    if(!hit){
      if(this.r.rack?.miss(ray))g.sound.play('tap',.31,.74);
      return;
    }
    this.startAt??=time;this.hits++;if(hit.inner)this.inner++;
    hit.plate.hit=true;hit.plate.speed=hit.inner?8.6:6.4;
    g.sound.play('rim',.82,hit.inner?1.3:1);g.sound.vibrate(13);
    g.ui.flash(hit.inner?'#7ffacb':'#ffde9e',.12,128);
    if(this.hits===12){
      this.suspend();this.done=true;
      this.remaining=Math.max(0,30-(time-this.startAt));
      if(!this.session){
        this.checked=true;
        if(saveSweep(g.s.stats,result)&&!earns)g.save();
      }
      if(earns&&!this.session)g.reward(key,25,'Plate Sprint',24);
      else if(!earns||g.net?.guest)g.tell('Clean sweep',1.12);
    }
  }
  fill(){
    if(this.done||this.reload>0||this.mag===this.weapon.magazine)return;
    this.queued=null;this.automaticReload=this.burst=0;this.reload=this.weapon.reload;
    if(this.session)this.g.plates.send(this,'reload');
    this.g.sound.play('drawer');
  }
  tick(dt){
    const g=this.g;
    const blocked=g.panel||g.input.configuring;
    if(blocked){this.suspend();if(!this.session)return;}
    this.time+=dt;
    if(this.startAt!==null&&!this.done){
      this.remaining=Math.max(0,30-(this.time-this.startAt));
      if(this.remaining<=0){this.suspend();this.done=true;g.tell(this.hits+' of 12. Try again.');}
    }
    if(!this.done&&this.automaticReload>0&&this.time>=this.automaticReload)this.fill();
    if(this.reload>0){
      this.reload=Math.max(0,this.reload-dt);
      if(this.reload<=this.weapon.reload*(1-SURVIVOR.magazineInsert))this.mag=this.weapon.magazine;
    }
    if(this.queued&&this.time>=this.next){this.shoot(false,this.queued);this.queued=null;}
    if(this.burst>0&&this.time>=this.nextBurst){this.burst--;this.shoot(true);}
    if(!blocked&&!this.done&&(this.pressed&&this.weapon.automatic||g.opt.autoFire&&this.target()))this.shoot();
    for(const plate of this.r.centers)if(plate.hit&&tipPlate(plate,dt))this.r.rack?.write(plate);
  }
  render(dt){
    const ads=this.ads&&this.reload<=0;
    this.fov=ads?(this.kit.sight==='Magnified'?26:47):70;
    this.hands=this.kit.render(dt,{ads,reload:this.reload>0?1-this.reload/this.weapon.reload:0});
  }
  look(u){
    const p=this.g.p,f=this.ads&&this.reload<=0?(this.kit.sight==='Magnified'?.356:.58):1;
    p.yaw=wrap(p.yaw+u.dx*f);p.pitch=clamp(p.pitch+u.dy*f,-1.351,1.313);
    return true;
  }
  mouseButton(n){return n===0?'main':n===2?'second':null;}
  act(k,phase){
    if(phase==='down'&&['menu','pause','map','bag','list'].includes(k))this.suspend();
    if(k==='view')return true;
    if(k==='main'){
      if(phase==='cancel')this.suspend();
      else if((this.pressed=phase==='down'&&!this.done)){
        // A tap between two slow frames can arrive just before the next
        // legal shot. Keep one trigger and its ray without speeding up fire.
        const wait=this.next-this.time;
        if(!this.burst&&this.mag&&this.reload<=0&&wait>.006&&wait<=.084){
          this.queued??=rayFor(this.g.p);
        }else if(!this.queued)this.shoot();
      }
      return true;
    }
    if(phase!=='down')return;
    if(k==='second'){this.ads=!this.ads;return true;}
    if(k==='extra'){this.fill();return true;}
    if(k==='alt'){this.g.endActivity();return true;}
    if(k==='use'&&this.done){
      if(this.session){this.g.plates.send(this,'again');this.session.turn++;}
      if(this.g.activity===this||!this.session)this.reset();
      return true;
    }
  }
  hud(){
    const time=this.hits===12?(30-this.remaining).toFixed(2):this.remaining.toFixed(1);
    const h={mode:'plates',top:[action('menu','Menu','menu')],title:this.done?'Again':null,center:'<div class="pill">'+this.hits+' / 12   ·   '+time+' s</div>',
      stats:this.kit.counter({id:this.key,mag:this.mag,free:this.mag,paid:0},true),
      items:[action('main','Fire','aim','major',true),action('second',this.ads?'Hip':'Aim','view','',true),action('extra','Reload','rotate'),action('alt','Leave','close')]};
    if(this.done){
      h.hint=(this.checked&&this.newBest?'New best · ':'')+this.shots+(this.shots===1?' shot':' shots')+' · '+this.inner+' in the center';
      h.items=h.items.slice(-1);
    }
    return h;
  }
  finish(){
    this.reset();this.kit.free();Object.assign(this.g,this.view);Object.assign(this.g.p,this.old);this.g.camReset=true;
    if(this.session)this.g.plates.release(this.session.ticket);
  }
}
