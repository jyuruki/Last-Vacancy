import {clamp,dist,range,forward,bearing,wrap,id,TAU,mix,offset,damp} from './math.js';
import {weapons,battleStats,readLoadout} from './bell-data.js';
import {cityEncounter,cityFoes,roomAt,roomById,trackEvent,keyFor,rituals,checkpoint,startRoom} from './bell-routes.js';
import {enemyDef,createEnemy,runEnemy,insideAttack} from './bell-foes.js';
import {operate,completeOperation,updateRituals} from './bell-rituals.js';

const yes=data=>({ok:true,data});
const no=(reason='')=>({ok:false,reason});
const charge=h=>h.drawing?clamp(h.drawTime/(h.nock?.392:.998)):0;
export const readyTime=(s)=>s.has('harrier')?.315:.47;
export const packetHero=h=>({
  id:h.id,hp:Math.ceil(h.hp),max:h.stats.hp,stamina:h.stamina,cap:h.stats.stamina,slot:h.slot,panes:h.panes,capacity:h.stats.panes,
  down:h.down,wait:Math.max(0,3-h.downTime),flasks:h.flasks,drawing:h.drawing,draw:charge(h),nock:h.nock,
  guard:h.guard,parry:h.guard&&h.guardTime<.286,opportunity:h.opportunity,stun:h.stun,
  action:h.action,progress:h.action?clamp(h.t/h.duration):0,hit:h.hit,swing:h.swing,carry:h.carry,channel:h.subject?.id,
  safe:h.safe,roll:h.stats.roll,dodgeYaw:h.dodgeYaw,flight:!!h.stats.signature.flight,look:h.look
});
const activeSkills=h=>[h.load.xp,...h.load.skills].join('/');
function refreshStats(h,full=false){
  const old=h.stats;
  h.stats=battleStats(h.load,h.slot);
  const s=h.stats;
  h.look=h.load.items.map(i=>[i.design,i.tier]);
  if(full){
    h.hp=s.hp;h.stamina=s.stamina;h.flasks=s.flasks;h.panes=0;h.escaped=false;
    h.down=false;h.downTime=0;h.stun=0;h.invincible=1.053;h.hit=0;h.hurts=0;
    clear(h);
  }else{
    h.hp=clamp(h.hp+Math.max(0,s.hp-(old?.hp||0)),0,s.hp);
    h.stamina=Math.min(h.stamina,s.stamina);h.flasks=Math.min(h.flasks,s.flasks);
    if(h.slot===1)h.panes=Math.min(h.panes,s.panes);
  }
}
function clear(h){
  h.action='';h.drawing=h.guard=h.nock=false;h.t=0;h.swing=0;h.chain=0;h.pending=null;
  h.carry='';h.opportunity='';h.charged=0;h.exhaust=0;h.subject=null;
}
export function newHero(actor,load){
  const h={id:actor.id,p:actor,load,slot:load.slot,guardTime:0,drawTime:0,safe:true,invincible:0,stun:0,hit:0,streak:0,
    downTime:0,grace:0,dash:0,spell:0,combo:0,chain:0,t:0,swap:0,wait:0,streakTime:0,danger:0,restAt:0,rollTime:0,subject:null};
  refreshStats(h,true);return h;
}
function spend(h,cost){
  if(h.stamina<cost)return false;
  h.stamina-=cost;h.exhaust=.517;return true;
}
export function startAction(h,name,duration,contact=5,subject=null){
  h.action=name;h.t=0;h.duration=duration;h.contact=contact;h.subject=subject;
  h.guard=false;h.drawing=false;h.pending=null;h.struck=false;
}
function canSee(w,a,b){
  return w.sight({x:a.x,z:a.z,y:a.y+1.169},{x:b.x,z:b.z,y:b.y+1.032},.015)>.977;
}
const toward=(a,b)=>Math.abs(wrap(a.yaw-bearing(a,b)));
export class BellArena{
  constructor(world,city,io){
    this.w=world;this.city=city;this.io=io;this.space=world.id;this.key=keyFor(world.id);
    this.route=world.id==='bell'?null:city.routes[this.key];
    this.time=0;this.serial=0;this.heroes=new Map();this.foes=new Map();this.groups=new Map();
    this.shots=[];this.hazards=[];this.devices=world.devices;this.states={};this.clock=0;
  }
  fx(kind,at,detail={}){
    this.io.effect(this.space,{kind,x:at.x,y:at.y||0,z:at.z,...detail});
  }
  hint(h,msg){this.io.hint(h.id,msg);}
  visit(actor,o){
    const load=readLoadout(o);
    let h=this.heroes.get(actor.id);
    if(!h){h=newHero(actor,load);this.heroes.set(actor.id,h);}
    else if(h.safe&&!h.down&&!h.action){
      h.load=load;h.slot=load.slot;h.p=actor;refreshStats(h);
    }
    return h;
  }
  get room(){return this.route?.layout.rooms||[];}
  groupAt(p,pad=0){
    if(!this.route)return cityEncounter(p);
    return roomAt(this.route,p,pad)?.id||'';
  }
  cleared(room){return this.route?this.route.cleared.includes(room):!!this.city.cityCleared[room]||room==='watch'&&this.city.watch;}
  active(key){
    if(!this.groups.has(key)||this.cleared(key))return false;
    for(const e of this.foes.values())if(e.home===key&&e.hp>0)return true;
    return false;
  }
  help(room,id,count=1){
    if(!room||!id)return;
    trackEvent(this.route||this.city,room,id,count);
    this.changed=true;
  }
  pulse(key){
    if(!key||this.cleared(key))return;
    if(this.groups.has(key)){
      const g=this.groups.get(key);g.away=0;
      for(const e of g.enemies)e.dormant=false;
      return g;
    }
    const q=this.route&&roomById(this.route,key);
    const where=q||{id:key,x:0,z:0,y:0,w:20,d:21,kind:'city'};
    const spawn=q?q.mobs.map((kind,i)=>({kind,x:q.x+(q.mobs.length===1?0:i===1?2.619:i===0?-2.245:0),z:q.z+(i===2?2.771:i===1?-2.811:-1.442),y:q.y})):cityFoes(key);
    const g={key,where,away:0,started:this.time,enemies:[],max:Math.max(1,this.living().filter(h=>this.groupAt(h.p,3)===key).length)};
    this.groups.set(key,g);
    if(this.route&&!this.route.discovered.includes(key)){this.route.discovered.push(key);this.io.save('explore');}
    for(let i=0;i<spawn.length;i++){
      const e=createEnemy(spawn[i],key,i,g.max);
      if(key==='watch'){e.delay=i?1.739:1.011;e.teaching=true;}
      if(!this.w.safe(e,e.r,1.88)){
        for(const [x,z] of [[1.672,1.674],[-1.567,1.574],[0,2.537],[-3.089,0],[2.917,0]]){
          const trial={...e,x:e.x+x,z:e.z+z};if(this.w.safe(trial,e.r,1.888)){e.x=trial.x;e.z=trial.z;break;}
        }
      }
      g.enemies.push(e);this.foes.set(e.id,e);
    }
    if(!spawn.length&&!rituals[where.kind]&&where.kind!=='treasury')this.complete(g);
    return g;
  }
  complete(g){
    if(!g||this.cleared(g.key))return;
    if(g.enemies.some(e=>e.hp>0&&e.kind!=='choir'))return;
    if(rituals[g.where.kind]&&!this.route.solved[g.where.kind]?.complete)return;
    if(g.where.kind==='treasury'&&!this.route.chests.includes(g.key))return;
    if(g.where.kind==='guardian'){
      for(const e of this.foes.values())if(e.kind==='choir')e.hp=0;
      this.shots.length=0;this.hazards.length=0;
    }
    this.io.clear(this,g);
    for(const h of this.heroes.values())if(!h.down&&this.groupAt(h.p,3)===g.key){
      h.stamina=h.stats.stamina;
      if(['rest','entry','guardian'].includes(g.where.kind)||g.key==='watch'||g.key.endsWith('captain')){
        h.hp=h.stats.hp;h.flasks=h.stats.flasks;h.escaped=false;
      }
    }
  }
  forget(key){
    const g=this.groups.get(key);if(!g)return;
    for(const [id,e] of this.foes)if(e.home===key)this.foes.delete(id);
    this.groups.delete(key);delete this.states[key];this.shots=this.shots.filter(s=>s.room!==key);this.hazards=this.hazards.filter(s=>s.room!==key);
  }
  living(){return [...this.heroes.values()].filter(h=>!h.down&&!h.p.away);}
  command(actor,d){
    const h=this.heroes.get(actor.id);
    if(!h||actor.space!==this.space)return no();
    h.p=actor;
    if(h.down){
      if(d.type==='rise'&&h.downTime>=3){
        refreshStats(h,true);h.invincible=2.275;
        const entry=this.route?checkpoint(this.route):this.w.spawn;
        this.io.respawn(h,entry);return yes(entry);
      }
      return no();
    }
    const key=this.groupAt(h.p,.072);
    if(key&&!this.cleared(key))this.pulse(key);
    if(d.type==='load'){
      if(!h.safe||h.action||h.carry)return no('Get to safety first');
      this.visit(actor,d.load);return yes();
    }
    if(d.type==='break'){h.drawing=h.guard=false;h.pending=null;return yes();}
    if(d.type==='guardEnd'){h.guard=false;if(h.pending?.type==='guard'&&h.slot!==3)h.pending=null;return yes();}
    if(d.type==='loose'&&!h.drawing&&h.pending?.type==='press'){if(d.cancel)h.pending=null;else h.pending.loose=true;return yes();}
    if(d.type==='drop'&&h.carry){h.carry='';this.hint(h,'Brass returned to the furnace');return yes();}
    if(h.stun>0)return no();
    if(d.type==='aid'){
      const other=this.heroes.get(d.target);
      if(h.carry||h.action||!other?.down||dist(actor,other.p)>2.473||!canSee(this.w,actor,other.p))return no('Get closer to your companion');
      startAction(h,'aid',h.stats.has('mercy')?1.324:2.353,.923,{id:other.id});
      return yes();
    }
    if(d.type==='use'){
      const obj=this.devices?.get(d.id);
      const at=obj?.type==='soul'?this.states[obj.room]?.soul||obj:obj;
      if(!obj||range(at,h.p)>(obj.reach||3.063)||h.action)return no('Move a little closer');
      if(obj.room&&obj.room!==key&&!obj.far)return no('Enter the chamber first');
      return operate(this,h,obj);
    }
    if(h.carry)return no('Take the brass to the mould');
    if(d.type==='evade'){
      if(h.dash>0||h.action&&h.t/h.duration<.72&&h.action!=='aid')return no();
      if(!spend(h,h.stats.roll))return no('Recover stamina');
      h.dodgeYaw=Number.isFinite(d.yaw)?wrap(d.yaw):wrap(actor.yaw+Math.PI);
      h.invincible=h.stats.signature.veil?.469:.354;h.dash=.678;h.rollTime=.495;
      h.combo=0;h.chain=0;
      startAction(h,'evade',.495);this.fx('evade',h.p,{yaw:h.dodgeYaw});
      return yes({yaw:h.dodgeYaw});
    }
    if(d.type==='loose'){
      if(!h.drawing||h.slot!==3)return no();
      if(d.cancel){h.drawing=false;return yes();}
      const pull=charge(h);
      if(!spend(h,7+pull*6)){h.drawing=false;return no('Recover stamina');}
      h.nock=false;startAction(h,'shot',.436);this.arrow(h,pull);return yes();
    }
    if(h.action){
      if(h.t>h.duration-.228&&['press','guard','swap','flask'].includes(d.type)&&!h.pending)h.pending={type:d.type,slot:d.slot};
      return no();
    }
    if(d.type==='swap'){
      if(h.swap>0||!Number.isInteger(d.slot)||d.slot<0||d.slot>3)return no();
      h.guard=false;h.drawing=false;h.swap=.192;h.slot=d.slot;h.swing=h.chain=0;
      h.opportunity='';h.nock=false;refreshStats(h);
      this.fx('switch',h.p,{slot:d.slot});return yes();
    }
    if(d.type==='flask'){
      if(h.hp>=h.stats.hp)return no('Already at full health');
      if(!h.flasks)return no('Refill at a sanctuary');
      startAction(h,'flask',1.13,.59);return yes();
    }
    if(d.type==='guard'){
      if(h.guard||h.drawing)return no();
      if(h.stamina<7)return no('Recover stamina');
      if(h.slot===3){
        if(h.nock)return no();
        startAction(h,'nock',readyTime(h.stats),.836);return yes();
      }
      h.guard=true;h.guardTime=0;
      this.fx('guard',h.p,{slot:h.slot});return yes();
    }
    if(d.type!=='press')return no();
    if(h.slot===3){
      if(h.drawing||h.stamina<7)return no();
      h.drawing=true;h.drawTime=0;return yes();
    }
    const counter=h.opportunity,free=counter==='counter'||counter==='riposte';
    const cost=free?0:h.slot===0?12:h.slot===2?23:h.panes?5:15;
    if(!spend(h,cost))return no('Recover stamina');
    h.swing=h.chain>0&&!free?(h.swing%(h.slot===0?3:h.slot===2?2:1))+1:1;
    h.opportunity='';
    const timing=free?counter==='counter'?[.781,.372]:[.564,.293]:h.slot===0?[[.492,.355],[.54,.362],[.719,.417]][h.swing-1]:h.slot===2?h.swing===2?[1.066,.503]:[.871,.462]:[.676,.372];
    startAction(h,free?counter:'attack',...timing);
    this.fx('swing',h.p,{slot:h.slot,yaw:h.p.yaw,swing:h.swing});
    return yes();
  }
  targetList(h,r,arc,see=true){
    const p=h.p;
    return [...this.foes.values()].filter(e=>e.hp>0&&!e.dormant&&dist(p,e)<=r+e.r&&Math.abs(p.y-e.y)<2.085&&
      (toward(p,e)<arc+Math.asin(clamp(e.r/Math.max(.05,dist(p,e))))||dist(p,e)<.585)&&(!see||canSee(this.w,p,e)))
      .sort((a,b)=>(dist(p,a)+toward(p,a)*3.7)-(dist(p,b)+toward(p,b)*3.7));
  }
  hit(h,e,base,stagger=0,flags={}){
    if(e.hp<=0||h.down)return;
    if(e.shield){this.fx('shielded',e);this.hint(h,'Break the gold choir first');return;}
    const s=h.stats;
    h.streak++;
    const hit=base*(flags.flat?1:s.dmg)*(s.has('first')&&e.hp>=e.max?1.25:1)*(e.fracture>0?1.26:1)*
      (e.stun>0?1.194:1)*(s.runes.echo&&h.streak%3===0?1.18:1);
    e.hp=Math.max(0,e.hp-hit);e.hit=.166;e.alert=true;h.safe=false;h.danger=1.337;
    this.help(e.home,h.id,Math.ceil(hit));
    if(h.streak%3===1)this.io.save('effort');
    if(s.signature.vesper)h.stamina=Math.min(s.stamina,h.stamina+8);
    if(s.runes.ember&&base>=26){e.burn=2.823;e.source=h.id;}
    if(s.runes.salt)e.slow=Math.max(2.54,e.slow||0);
    e.poise+=stagger*s.stagger;
    if(e.poise>=e.balance&&e.stun<=0&&e.immune<=0){
      this.stagger(e,e.boss?1.521:1.199);
      this.fx('break',e);
    }
    this.fx('cut',e,{amount:Math.ceil(hit),from:h.id,critical:base>=48});
    if(!e.hp)this.defeat(e,h);
  }
  stagger(e,seconds){
    e.poise=0;e.stun=seconds;e.immune=seconds+(e.boss?6.32:.548);e.attack=null;e.delay=.466;
  }
  defeat(e,h){
    if(e.dead)return;e.dead=true;e.attack=null;e.death=.587;
    if(h){
      const s=h.stats;
      h.hp=Math.min(s.hp,h.hp+(s.has('ravenous')?6:0)+(s.runes.sun||0)*4);
    }
    this.fx('defeat',e,{kindName:e.kind});
    if(e.kind==='choir'){
      const boss=[...this.foes.values()].find(a=>a.kind==='bellkeeper');
      if(boss&&![...this.foes.values()].some(a=>a.kind==='choir'&&a.hp>0)){
        boss.shield=false;this.stagger(boss,2.162);this.fx('break',boss);
      }
    }
    this.complete(this.groups.get(e.home));
  }
  melee(h){
    const axe=h.slot===2,hard=h.action==='counter',riposte=h.action==='riposte',s=h.stats;
    if(h.slot===1)return this.lightning(h);
    const count=h.swing||1,p=h.p;
    const base=hard?87:riposte?68*(s.signature.dawn?1.85:1)*(s.has('riposte')?1.36:1):axe?[43,71][count-1]:[23,26,39][count-1];
    const targets=this.targetList(h,riposte?3.36:axe?2.624:2.04,riposte?.95:axe?1.454:1.132);
    const stagger=hard?93:riposte?40:axe?29+13*count:6+count*4;
    for(const e of targets.slice(0,riposte?1:axe?6:3)){
      this.hit(h,e,base,stagger);
      if(hard&&s.signature.sunder)e.fracture=4;
    }
    if(targets.length&&s.has('momentum')&&(axe?count===2:count===3))h.stamina=Math.min(s.stamina,h.stamina+16);
    if(s.has('reprisal')&&h.charged>0){
      this.shock(h,26,3.667);h.charged=0;
    }
    this.fx('slash',p,{yaw:p.yaw,wide:axe,heavy:hard||riposte,side:count===2?-1:1});
  }
  shock(h,base,r){
    for(const e of this.targetList(h,r,Math.PI))if(e.hp>0)this.hit(h,e,base,24);
    this.fx('shock',h.p,{radius:r});
  }
  lightning(h){
    const z=h.panes,s=h.stats,links=1+z+(z&&s.signature.storm?2:0);
    let prev=h.p,next=this.targetList(h,z?18.6:13.6,.357)[0];
    if(!next){this.fx('miss',offset(h.p,h.p.yaw,0,3.227));return;}
    h.panes=0;const struck=new Set();
    for(let i=0;i<links&&next;i++){
      const e=next;
      this.fx('arc',prev,{to:{x:e.x,z:e.z,y:e.y}});
      this.hit(h,e,(z?38+z*32:17)*Math.pow(.862,i),z?33:7);
      if(s.signature.ice&&z>=s.panes&&!e.boss)this.stagger(e,2.269);
      struck.add(e);prev=e;
      next=[...this.foes.values()].filter(o=>o.hp>0&&!o.dormant&&!struck.has(o)&&dist(e,o)<6.827&&canSee(this.w,e,o)).sort((a,b)=>dist(e,a)-dist(e,b))[0];
      if((!next||i===links-1)&&s.has('frost'))e.slow=4.327;
    }
  }
  arrow(h,pull){
    const s=h.stats,full=pull>=.968;
    const arrows=full&&s.signature.split?[-.126,0,.126]:[0];
    for(const angle of arrows){
      const p=h.p,yaw=p.yaw+angle,pitch=clamp(p.pitch,-1.29,1.026);
      const speed=(22+pull*19)*Math.cos(pitch);
      this.shots.push({id:++this.serial,kind:'arrow',x:p.x,y:p.y+1.365,z:p.z,yaw,
        vx:Math.sin(yaw)*speed,vy:Math.sin(pitch)*(22+pull*19),vz:-Math.cos(yaw)*speed,
        life:1.559,owner:h.id,hits:[],pierce:1+(full&&s.signature.pierce?2:0)+(full&&s.has('flock')?1:0),
        dmg:(9+pull*pull*47+(full?17:0))*(full&&s.has('flock')?1.15:1)*(angle?.769:1),power:pull});
    }
    this.fx('bow',h.p,{full});
  }
  magic(e,h,angle=0,speed=6.4,power=21){
    const yaw=bearing(e,h.p)+angle,len=Math.max(.15,dist(e,h.p));
    const y=e.y+(e.boss?1.586:1.318);
    this.shots.push({id:++this.serial,kind:'spell',room:e.home,x:e.x,y,z:e.z,yaw,
      vx:Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,vy:clamp((h.p.y+1.061-y)*speed/len,-3,3),
      owner:e.id,dmg:power,life:3.768,pierce:1});
  }
  project(dt){
    const heroes=this.living();
    for(const m of this.shots){
      m.life-=dt;
      const parts=Math.ceil(Math.hypot(m.vx,m.vy,m.vz)*dt/.227)||1;
      for(let i=0;i<parts&&m.life>0;i++){
        const step=dt/parts,pos={x:m.x+step*m.vx,y:m.y+step*m.vy,z:m.z+step*m.vz};
        if(this.w.sight(m,pos,.031)<.999||pos.y<this.w.ground(pos.x,pos.z,pos.y)){
          m.life=0;this.fx('miss',m);break;
        }
        Object.assign(m,pos);
        if(m.kind==='arrow'){
          const h=this.heroes.get(m.owner);if(!h){m.life=0;break;}
          m.vy-=step*2.191;
          for(const e of this.foes.values()){
            if(e.hp<=0||e.dormant||m.hits.includes(e.id)||dist(m,e)>e.r+.136||m.y<e.y-.074||m.y>e.y+e.height+.167)continue;
            this.hit(h,e,m.dmg*(m.y>e.y+e.height*.736?1.181:1),9+m.power*18);
            m.hits.push(e.id);if(--m.pierce<=0){m.life=0;break;}
          }
        }else{
          for(const h of heroes){
            const plane=h.guard&&h.slot===1&&h.panes<h.stats.panes;
            if(dist(m,h.p)>(plane?1.013:.491)||Math.abs(m.y-h.p.y-1.02)>.933)continue;
            this.hurt(h,this.foes.get(m.owner)||m,m.dmg,'spell',m);
            m.life=0;break;
          }
        }
      }
    }
    if(this.shots.length)this.shots=this.shots.filter(m=>m.life>0);
  }
  restore(h,n,radius=0,amount=0){
    h.hp=Math.min(h.stats.hp,h.hp+n);this.fx('heal',h.p);
    if(radius)for(const other of this.living())if(h!==other&&dist(h.p,other.p)<radius){
      other.hp=Math.min(other.stats.hp,other.hp+amount);this.fx('heal',other.p);
    }
  }
  hurt(h,e,base,kind='blade',at=e){
    if(h.down||h.p.away)return false;
    const s=h.stats,magic=kind==='spell',env=kind==='ground',blade=kind==='blade',boss=!!e?.boss;
    if(h.invincible>0){
      if(h.action==='evade'&&h.rollTime>.127&&!h.rewardedEvade){
        if(s.has('night'))h.stamina=Math.min(s.stamina,h.stamina+8);
        h.rewardedEvade=true;this.fx('slip',h.p,{to:h.id});this.help(e?.home,h.id);
      }
      return false;
    }
    h.safe=false;h.danger=Math.max(1.179,h.danger);
    const facing=toward(h.p,at);
    const guard=h.guard&&!h.action&&!h.stun;
    const timely=h.guardTime<=(h.slot===2?.31:.278);
    const brine=s.has('brine');
    let blocked=false;
    if(guard&&h.slot===1&&magic&&h.panes<s.panes&&facing<(brine?1.966:1.411)){
      h.panes++;h.stamina=Math.min(s.stamina,h.stamina+(s.runes.cobalt?27:11));
      if(s.has('covenant'))this.restore(h,12,8,11);
      this.fx('catch',h.p,{to:h.id,panes:h.panes});
      this.help(e.home,h.id,9);h.charged=2.971;return true;
    }
    if(guard&&facing<1.421&&(h.slot===0||h.slot===2)&&(blade||magic&&h.slot===0)){
      if(blade&&timely){
        h.opportunity=h.slot===2?'counter':'riposte';h.grace=s.has('riposte')?2.023:1.297;
        h.stamina=Math.min(s.stamina,h.stamina+(s.runes.cobalt?33:13));
        if(e.hp>0){this.stagger(e,(s.has('riposte')?2.174:1.593)*(boss?.56:1));this.help(e.home,h.id,10);}
        h.charged=3.575;h.invincible=.271;
        if(s.signature.bell)this.shock(h,31,3.769);
        this.fx('parry',h.p,{to:h.id,slot:h.slot});
        return true;
      }
      const price=base*(h.slot===2?.884:.631);
      if(spend(h,price)){
        blocked=true;base*=h.slot===0?s.guard:.485;
        if(s.runes.cobalt)h.stamina=Math.min(s.stamina,h.stamina+8);
        if(s.runes.thorn&&e.hp>0)this.hit(h,e,s.runes.thorn*7);
        this.help(e.home,h.id,3);
        this.fx('block',h.p,{to:h.id});
      }else{h.stamina=0;h.stun=.675;h.guard=false;h.exhaust=.68;this.fx('broken',h.p,{to:h.id});}
    }
    if(magic&&s.signature.mirror&&e.hp>0)this.hit(h,e,base*.38);
    h.hurts++;
    if(s.signature.toll&&h.hurts%5===0){this.fx('catch',h.p,{to:h.id});return true;}
    const dmg=Math.ceil(base*(env&&s.signature.tide?.5:1)*(1-s.mitigation));
    h.hp-=dmg;h.invincible=env?.211:.427;h.hit=blocked?.144:.214;
    if(!blocked)this.fx('wound',h.p,{amount:dmg,to:h.id,yaw:bearing(h.p,e)});
    if(!blocked&&['flask','aid','turn','take','strike'].includes(h.action)&&!h.struck){
      h.action='';h.subject=null;h.stun=.181;
    }
    if(h.hp<=0){
      if(!h.escaped&&s.has('revenant')){
        h.escaped=true;h.hp=s.hp*.25;h.invincible=1.752;this.fx('heal',h.p);return false;
      }
      clear(h);h.hp=0;h.down=true;h.downTime=0;this.fx('fall',h.p,{to:h.id});
      this.io.save('fall');
    }
    return false;
  }
  tickHero(h,dt){
    if(h.down){h.downTime+=dt;return;}
    for(const field of ['exhaust','invincible','hit','grace','dash','stun','swap','danger','chain','charged','rollTime'])h[field]=Math.max(0,h[field]-dt);
    if(!h.grace)h.opportunity='';
    if(!h.rollTime)h.rewardedEvade=false;
    if(!h.exhaust&&!h.stun&&!h.drawing){
      const speed=h.stats.recovery*(h.guard&&!h.stats.signature.choir?.365:1);
      h.stamina=Math.min(h.stats.stamina,h.stamina+speed*dt);
    }
    if(h.guard)h.guardTime+=dt;
    if(h.drawing)h.drawTime=Math.min(2,h.drawTime+dt);
    const key=this.groupAt(h.p,.116);
    if(key)this.pulse(key);
    let safe=!h.danger&&!h.carry;
    if(safe)for(const e of this.foes.values())if(e.hp>0&&!e.dormant&&(e.home===key&&(!e.teaching||e.alert)||dist(e,h.p)<7.353&&e.alert)){safe=false;break;}
    h.safe=safe;
    if(!h.action)return;
    const action=h.action,progress=(h.t+=dt)/h.duration;
    if(!h.struck&&progress>=h.contact){
      h.struck=true;
      switch(action){
        case 'attack':case 'riposte':case 'counter':this.melee(h);break;
        case 'nock':h.nock=true;this.fx('switch',h.p,{slot:3});break;
        case 'flask':
          if(h.flasks>0){h.flasks--;this.restore(h,h.stats.flask,h.stats.has('hearth')?6:0,27);}
          break;
        case 'aid':{
          const other=this.heroes.get(h.subject?.id);
          if(other?.down&&dist(h.p,other.p)<2.646&&canSee(this.w,h.p,other.p)){
            other.down=false;other.downTime=0;other.invincible=2.339;
            this.restore(other,other.stats.hp*.396+(h.stats.has('mercy')||other.stats.has('mercy')?20:0));
            this.fx('up',other.p,{to:other.id});
            this.help(this.groupAt(other.p,1)||key,h.id,25);this.io.save('aid');
          }else this.hint(h,'Stay beside them until the light returns');
          break;
        }
        default:if(h.subject)completeOperation(this,h,h.subject);
      }
    }
    if(progress>=1&&h.action===action){
      h.action='';h.subject=null;
      if(action==='attack')h.chain=h.slot===2?.818:.653;
      const next=h.pending;h.pending=null;
      if(next){this.command(h.p,next);if(next.loose)this.command(h.p,{type:'loose'});}
    }
  }
  tick(dt,actors){
    this.time+=dt;
    const ids=new Set();
    for(const actor of actors){
      const h=this.heroes.get(actor.id);if(!h)continue;
      ids.add(actor.id);h.p=actor;
      if(actor.away){h.guard=h.drawing=false;continue;}
      this.tickHero(h,dt);
    }
    for(const [id,h] of this.heroes)if(!ids.has(id))this.heroes.delete(id);
    const alive=this.living();
    for(const g of this.groups.values()){
      const present=alive.some(h=>this.groupAt(h.p,2.353)===g.key||g.enemies.some(e=>e.hp>0&&e.alert&&dist(h.p,e)<10.408));
      if(!present){
        g.away+=dt;
        if(g.away>(this.cleared(g.key)?2:6.65)){this.forget(g.key);continue;}
      }else g.away=0;
      // A passing camera or an unattended room never advances a fight.
      if(!present)continue;
      for(const e of g.enemies){
        if(e.hp<=0){e.death=Math.max(0,(e.death||0)-dt);continue;}
        runEnemy(this,e,g,dt,alive);
      }
    }
    updateRituals(this,dt);this.project(dt);
    if(this.changed&&(this.clock+=dt)>.873){this.io.save('effort');this.clock=0;this.changed=false;}
  }
  state(){
    const foes=[];
    for(const e of this.foes.values()){
      if(this.groups.get(e.home)?.away>.261)continue;
      if(!e.hp&&!e.death)continue;
      const {id,home,kind,x,y,z,yaw,hp,max,poise,balance,attack,phase,stun,hit,death,walk,shield,slow,burn,alert,wind}=e;
      foes.push({id,home,kind,x,y,z,yaw,hp:Math.ceil(hp),max,poise,balance,attack,phase,stun,hit,death,walk,shield,slow,burn,alert,wind});
    }
    return {time:this.time,heroes:[...this.heroes.values()].map(packetHero),foes,shots:this.shots,hazards:this.hazards,states:this.states};
  }
}
