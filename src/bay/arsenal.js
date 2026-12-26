import * as T from 'three';
import {WEAPON_BY_ID} from '../data.js';
import {DUELISTS,DUEL_CUES} from '../boss-duels.js';
import {arms} from './economy.js';
import {day} from './save.js';
import {v3,group,box,cyl,label,bake} from './kit.js';
import {cream,ink,brass,wine,wood} from './props.js';
import {action,bodyText,line,button,tabs} from './interface.js';
import {clamp,damp,wrap} from './math.js';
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
  g.gunArt=gunArt;
  g.rangeRoom=(w,p,l)=>{
    const set=group(p,0,0,-5.36);rangeArt(w,set,l.x,l.z-5.36,0,'west');
    w.focus('plater',l.x,1.155,l.z-2.693,'Plate Sprint',()=>g.pickRange(),{r:2.608,size:1.162});
    label(set,'PLATE SPRINT',0,2.931,-2.994,4.483,.536,cream,ink);
  };
  g.pickRange=()=>{
    const p=g.open('Plate Sprint',{label:'Free practice'});
    p.body.append(line('Proving Hall','Rehearse any of the eight bosses with free supplies',()=>g.pickDuel(),'Boss drills'));
    p.body.append(bodyText('Hit 12 different plates in 30 seconds. The first hit starts the clock. The first win each town day pays $25.'));
    p.body.append(...arms.map(({sku,name,weapon:w})=>line(name,w.magazine+' rounds',()=>g.startRange(sku),'Try')));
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
    g.close();
    const old={x:g.p.x,y:g.p.y,z:g.p.z,yaw:g.p.yaw,pitch:g.p.pitch};
    g.begin(new Range(g,r,key,old));
  };
}
export function rangeArt(w,a,x,z,yaw,id){
  const centers=[];
  box(a,0,1.589,-3.183,12.441,3.188,.241,'#2b363f');
  for(const s of [-1,1])box(a,s*6.179,1.473,0,.147,2.963,6.382,'#475558');
  box(a,0,.968,2.063,12.167,.234,.657,wood);
  box(a,0,.459,2.066,11.999,.92,.31,'#546568');
  box(a,0,.014,3.084,11.828,.038,.128,brass);
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    const lx=(i-1.5)*1.793+(j%2?.511:-.23),ly=.694+.869*j,lz=-2.863;
    const p=group(w.dynamic,x+Math.cos(yaw)*lx-Math.sin(yaw)*lz,.054+ly,z+Math.sin(yaw)*lx+Math.cos(yaw)*lz,-yaw);
    cyl(p,0,0,0,.371,.068,cream,20,1,H);cyl(p,0,0,.041,.273,.014,wine,20,1,H);
    cyl(p,0,0,.064,.158,.021,cream,20,1,H);cyl(p,0,0,.079,.077,.026,wine,16,1,H);
    bake(p);centers.push({node:p,center:p.position.clone(),hit:false});
  }
  const s=Math.cos(yaw);
  const side=Math.sin(yaw);
  w.solid(x+side*.427,1.386,z-s*.427,Math.abs(s)>.5?12.393:5.591,2.788,Math.abs(s)>.5?5.591:12.393,{owner:id==='west'?'plater':'practiceWall'});
  w.range={x:x-side*3.412,z:z+s*3.412,centers,yaw,id};
}
const H=Math.PI/2;
class Range{
  constructor(g,r,key,old){
    this.id='range';this.g=g;this.r=r;this.key=key;this.old=old;this.lockMove=this.noPortal=this.blockFocus=this.blockUse=true;this.noOrbit=true;
    this.round=0;this.next=0;this.reload=0;this.last=0;this.weapon=WEAPON_BY_ID[key];this.mag=this.weapon.magazine;
  }
  start(){
    const {g,r}=this;this.third=g.third;g.third=false;g.cameraMode=0;g.camReset=true;
    Object.assign(g.p,{x:r.x,y:.055,z:r.z,yaw:r.yaw,pitch:0,vx:0,vz:0});
    this.reset();this.kit=new FirstPersonKit(g,this.key);
    g.tell('Hit all twelve · First hit starts the clock',2.7);
  }
  reset(){this.startAt=null;this.hits=0;this.done=false;this.remaining=30;for(const c of this.r.centers){c.hit=false;c.node.visible=true;c.node.rotation.x=0;}}
  target(){
    const ray=rayFor(this.g.p);
    let closest=null,min=Infinity;
    for(const plate of this.r.centers)if(!plate.hit){
      const d=ray.distanceToPoint(plate.center);if(d<min&&d<.392){closest=plate;min=d;}
    }
    return closest;
  }
  shoot(){
    const {g,weapon:w}=this;if(this.done||g.elapsed<this.next||this.reload>0)return;
    if(!this.mag)return this.fill();
    this.mag--;this.next=g.elapsed+w.interval;this.kit.fire(w.recoil*.575);g.sound.play(w.shot,.28);
    const hit=this.target();g.p.pitch=clamp(g.p.pitch+.007*w.recoil,-1.3,1.3);
    if(!hit)return;
    this.startAt??=g.elapsed;hit.hit=true;this.hits++;g.sound.play('rim',.82);g.sound.vibrate(13);g.ui.flash('#ffde9e',.12,128);
    if(this.hits===12){
      this.done=true;
      const key='plate/'+day(g.s);
      if(this.r.id==='west'&&!g.s.receipts[key])g.reward(key,25,'Plate Sprint',24);
      else g.tell('Clean sweep · '+(g.elapsed-this.startAt).toFixed(2)+' s');
    }
  }
  fill(){if(this.reload<=0&&this.mag<this.weapon.magazine){this.reload=this.weapon.reload;this.g.sound.play('drawer');}}
  tick(dt){
    const g=this.g;
    if(this.startAt!==null&&!this.done){
      this.remaining=Math.max(0,30-(g.elapsed-this.startAt));
      if(this.remaining<=0){this.done=true;g.tell(this.hits+' of 12. Try again.');}
    }
    if(this.reload>0){
      this.reload-=dt;
      if(this.reload<=this.weapon.reload*(1-SURVIVOR.magazineInsert))this.mag=this.weapon.magazine;
    }
    if(this.pressed&&this.weapon.automatic||g.opt.autoFire&&this.target())this.shoot();
    for(const plate of this.r.centers)if(plate.hit)plate.node.rotation.x=damp(plate.node.rotation.x,-H,12,dt);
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
    if(k==='main'){this.pressed=phase==='down';if(this.pressed)this.shoot();return true;}
    if(phase!=='down')return;
    if(k==='second'){this.ads=!this.ads;return true;}
    if(k==='extra'){this.fill();return true;}
    if(k==='alt'){this.g.endActivity();return true;}
    if(k==='use'&&this.done){this.reset();return true;}
  }
  hud(){
    return {title:this.done?'Again':null,center:'<div class="pill">'+this.hits+' / 12   ·   '+this.remaining.toFixed(1)+' s</div>',
      stats:this.kit.counter({id:this.key,mag:this.mag,free:this.mag,paid:0},true),
      items:[action('main','Fire','aim','major',true),action('second',this.ads?'Hip':'Aim','view','',true),action('extra','Reload','rotate'),action('alt','Leave','close')]};
  }
  finish(){
    this.reset();this.kit.free();this.g.third=this.third;this.g.cameraMode=+this.third;Object.assign(this.g.p,this.old);this.g.camReset=true;
  }
}
