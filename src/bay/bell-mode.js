import {clamp,dist,offset,wrap,bearing,esc,damp,mix} from './math.js';
import {v3} from './kit.js';
import {action,icon,line,el} from './interface.js';
import {knightPose} from './bell-arms.js';

import {enemyDef,isGuardian} from './bell-foes.js';
import {keyFor,roomAt,routes,rituals,sideName} from './bell-routes.js';
import {heatOK} from './bell-rituals.js';

import {BellView} from './bell-visual.js';
import {BowSight,acrossView} from './bell-sight.js';
import {evadeStep,evadeStyle,evadeTime,evadeRest,GuestEvade} from './bell-evade.js';
import {strikeBody} from './bell-reach.js';
import {helper,rescueChoice,aidProgress,knightStatus,liftAt} from './bell-aid.js';
import {sipAt,drinkingTilt} from './bell-flask.js';
import {guardCue} from './bell-guard.js';
import {ladle} from './bell.js';
import {contact,stepToGrip} from './bell-contact.js';
import {nextFocus,targetPriority,hallLimit,guardianHint,actorLimit} from './bell-signals.js';

const icons=['sword','wave','axe','aim'],labels=['Sword','Staff','Axe','Bow'];
const primaries=['Strike','Bolt','Chop','Draw'],secondary=['Guard','Catch','Brace','Nock'];
const meter=(v,clr)=>'<i><b style="width:'+Math.round(clamp(v)*100)+'%;background:'+clr+'"></b></i>';
const atRisk=h=>h&&(!h.safe||h.down||!!h.action||h.carry);
const commonTop=[action('book','Book','book'),action('view','Camera','view'),action('menu','Menu','menu')];
export class Knight{
  constructor(b,w){
    const g=this.g=b.g;
    this.id='knight';this.b=b;this.w=w;this.area=w.id;this.key=keyFor(w.id);
    this.noRescue=true;this.preserveMovement=true;
    this.view=new BellView(this);this.sight=new BowSight(this);this.torso=v3();this.sightGoal=v3();this.focus='';this.shake=0;this.flashTime=0;
    this.message='';this.messageUntil=0;
    this.hitTint=el('div','bell-shade');g.ui.hud.prepend(this.hitTint);
    this.speed=1;this.lastArea='';this.notice=0;this.cam=.128;this.missing=0;
    this.orbitAge=0;this.swapOpen=false;this.focusOrder=[];this.breakDrag=0;this.covered=0;
  }
  get directAim(){return true;}
  get state(){return this.b.live(this.area);}
  get hero(){const h=this.b.me();return this.evade?.display(h)??h;}
  get down(){return this.hero?.down;}
  get route(){return this.b.route(this.key);}
  get room(){return this.route&&roomAt(this.route,this.g.p);}
  get noPortal(){return !!(this.hero?.down||this.hero?.carry||this.hero?.action);}
  get blockFocus(){return !!(this.down||this.swapOpen);}
  get pace(){
    const h=this.hero;if(!h)return 1;
    if(h.action==='attack'||h.action==='counter'||h.action==='riposte')return h.slot===2?.245:.387;
    if(h.carry)return .586;
    if(h.guard)return .517;
    if(h.drawing)return .573;
    if(h.action==='flask')return .333;
    if(h.action==='nock')return .624;
    return .966;
  }
  netPose(){return 'knight';}
  district(){
    if(this.key)return this.room?.name||routes[this.key].dungeon;
    return Math.abs(this.g.p.x)>12?routes[sideName(this.g.p.x)].place:'Cathedral Square';
  }
  notify(text,duration=3){this.tutorial=false;this.message=text;this.messageUntil=this.g.elapsed+duration;}
  mouseButton(button){
    if(button===2)return 'second';
    if(!button&&document.pointerLockElement)return 'main';
  }
  scroll(d){if(!this.g.panel)this.swap((this.slot+(d>0?1:3))%4);}
  get slot(){return this.hero?.slot??this.b.bookHero.weapon;}
  swap(index){
    if(index<0||index>3)return;
    this.swapOpen=false;
    // A guest can tap Draw and lift again between requesting the bow
    // and seeing the host's new loadout. Don't leave the bow held.
    this.bowSwapUntil=index===3?this.g.elapsed+.825:0;
    this.b.order('swap',{slot:index});
  }
  visibleFoes(){
    const p=this.g.p;
    return this.state.foes.filter(e=>e.hp>0&&dist(e,p)<21.694&&
      this.w.sight({x:p.x,y:p.y+1.37,z:p.z},{x:e.x,y:e.y+1.024,z:e.z},.09)>.977)
      .sort((a,b)=>targetPriority(p,a)-targetPriority(p,b));
  }
  nextTarget(){
    this.focus=nextFocus(this.focusOrder,this.focus,this.visibleFoes());
    this.breakDrag=0;this.covered=0;
    if(!this.focus)this.notify('Free look',.921);
  }
  look(u,dt){
    const g=this.g,p=g.p,h=this.hero;
    if(g.cameraMode===2){g.orbit=wrap(g.orbit+u.dx);p.pitch=clamp(p.pitch+u.dy,-.768,.887);return true;}
    const scale=h?.drawing?.538:1;
    if(this.orbitAge>.142)this.breakDrag=0;
    if(this.focus&&(this.breakDrag+=Math.hypot(u.dx,u.dy))>.142){this.focus='';this.orbitAge=0;}
    p.yaw=wrap(p.yaw+u.dx*scale);p.pitch=clamp(p.pitch+u.dy*scale,-1.081,.968);
    if(u.dx||u.dy)this.orbitAge=0;else this.orbitAge+=dt;
    let e=this.state.foes.find(e=>e.id===this.focus&&e.hp>0&&dist(p,e)<23.118);
    if(e&&this.w.sight({x:p.x,y:p.y+1.37,z:p.z},{x:e.x,y:e.y+1.024,z:e.z},.09)<.977){
      if((this.covered+=dt)>.474)e=null;
    }else this.covered=0;
    if(!e)this.focus='';
    if(!e&&g.opt.assist&&(h?.drawing||h?.guard||h?.action==='attack')&&this.orbitAge>.078){
      const target=this.visibleFoes()[0];
      if(target&&Math.abs(wrap(bearing(p,target)-p.yaw))<(h?.drawing?.139:.543))e=target;
    }
    if(e){
      const pitch=Math.atan2(e.y+(isGuardian(e.kind)?1.731:e.kind==='hound'?.651:1.204)-p.y-1.336,Math.max(.984,dist(p,e)));
      const rate=(this.focus?14.173:5.991)*dt;
      p.yaw=wrap(p.yaw+clamp(wrap(bearing(p,e)-p.yaw)*rate,-.126,.126));
      if(this.focus||h?.drawing&&Math.abs(pitch-p.pitch)<.139)p.pitch=mix(p.pitch,pitch,clamp(rate));
    }
    return true;
  }
  requestEvade(yaw){
    const {g,b}=this;
    if(!g.net?.guest||!g.net.shared||g.net.sleeping||g.net.waiting)return b.order('evade',{yaw});
    if(this.evade?.pin)return;
    const step=new GuestEvade(g.p,this.hero,yaw);
    // Announce the starting position before the first predicted step.
    b.order('evade',{yaw},result=>{
      if(this.evade===step)step.accept(result);
    },reason=>{
      if(this.evade!==step||g.activity!==this)return;
      step.cancel(g.p);this.evade=null;
      if(reason)g.tell(reason,1.64,'warn');
    });
    this.evade=step;
  }
  move(dt){
    const p=this.g.p,h=this.hero;if(!h)return false;
    const stop=()=>{p.vx=p.vz=0;p.walk=damp(p.walk,0,22,dt);return true;};
    if(h.down||h.stun>0){this.evade=null;return stop();}
    if(this.evade){
      if(!this.g.net.guest)this.evade=null;
      else if(this.evade.step(this.w,p,dt))return true;
      else if(!this.evade.waiting&&this.evade.time>=evadeRest&&this.b.me()?.action!=='evade')this.evade=null;
    }
    if(['take','turn','strike','aid'].includes(h.action)){
      stepToGrip(this.w,p,h,contact(this.g,h),dt);
      return true;
    }
    if(h.action==='evade'){
      if(this.g.net?.guest)return stop();
      evadeStep(this.w,p,h.dodgeYaw||0,h.flight,h.progress*evadeTime,dt);
      return true;
    }
    return false;
  }
  tick(dt){
    const g=this.g,p=g.p,v=this.state,h=this.hero;
    this.shake=damp(this.shake,0,12,dt);this.flashTime=Math.max(this.flashTime-dt,0);
    if(!h){
      if((this.missing+=dt)>1.721){this.missing=0;this.b.arrive();}
      return;
    }
    this.missing=0;
    if(h.down){this.swapOpen=false;this.focus='';}
    if(h.slot!==this.b.bookHero.weapon){this.b.bookHero.weapon=h.slot;this.b.local.slot=h.slot;g.save();}
    if(g.panel&&(h.down||!h.safe)&&g.panel.bellBook){g.close();g.tell('Your knight is in danger');}
    // Gentle separation keeps a foe's feet outside the player's hit capsule.
    if(!h.down&&h.action!=='evade'){
      for(const e of v.foes){
        if(e.hp<=0)continue;
        const min=enemyDef[e.kind][3]+.288,d=dist(e,p);
        if(d>min||Math.abs(e.y-p.y)>1.25)continue;
        const yaw=bearing(e,p),step=Math.min(min-d,5.449*dt);
        this.w.move(p,Math.sin(yaw)*step,-Math.cos(yaw)*step);
      }
    }
    const area=this.district();
    if(area!==this.lastArea){
      this.lastArea=area;this.notice=g.elapsed+3.318;
      if(this.tutorial){this.message='';this.messageUntil=0;this.tutorial=false;}
      if(this.room&&rituals[this.room.kind]&&!this.route.solved[this.room.kind]?.complete){
        this.notify(rituals[this.room.kind][1],5.491);this.tutorial=true;
      }
    }
  }
  revive(){
    return rescueChoice(this.g,this.hero,this.state.heroes);
  }
  act(key,phase,at,held){
    const g=this.g,b=this.b,h=this.hero,down=phase==='down';
    if(key==='menu'||key==='pause'){
      if(this.swapOpen){this.swapOpen=false;return true;}
      if(down)b.order('break');return false;
    }
    if(key==='view')return false;
    if(!down){
      if(key==='main'){
        const release=this.drawHeld||this.slot===3||h?.drawing;
        this.drawHeld=false;
        if(release){
          if(phase==='up'){
            const final=g.input.takeLook();
            if(final.dx||final.dy)this.look(final,0);
          }
          b.order('loose',{cancel:phase==='cancel'});
        }
      }
      if(key==='second')b.order('guardEnd',{tap:phase==='up'&&held<=.174});
      return true;
    }
    if(!h)return true;
    if(h.down){
      if(key==='main'&&h.wait<=0)b.order('rise',{},entry=>{Object.assign(g.p,entry,{vx:0,vz:0,air:false});g.camReset=true;});
      return true;
    }
    if(key==='book'||key==='map'||key==='list'||key==='bag'){
      this.swapOpen=false;b.order('break');b.book(key==='map'?'Journey':'Equipment');return true;
    }
    if(key==='use'){
      if(h.action||h.stun)return true;
      const target=this.revive();
      if(target){b.order('aid',{target:target.id});return true;}
      return this.swapOpen;
    }
    if(key.startsWith('slot')){this.swap(Number(key.slice(-1))-1);return true;}
    if(key==='alt'){
      if(h.carry){b.order('drop');return true;}
      this.swapOpen=!this.swapOpen;return true;
    }
    if(key==='lock'){this.nextTarget();return true;}
    if(key==='toggle'){this.focus='';return true;}
    if(key==='main'){
      if(g.cameraMode===2){g.cameraMode=1;g.camReset=true;}
      this.drawHeld=h.slot===3||this.bowSwapUntil>g.elapsed;
      if(g.opt.assist&&!this.drawHeld&&!this.focus){
        const e=this.visibleFoes()[0];
        if(e&&dist(g.p,e)<4.836&&Math.abs(wrap(bearing(g.p,e)-g.p.yaw))<.566)g.p.yaw=bearing(g.p,e);
      }
      b.order('press');return true;
    }
    if(key==='second'){b.order('guard');return true;}
    if(key==='jump'||key==='extra'){
      const {x,y}=g.input.movement();
      const yaw=g.p.yaw+(Math.hypot(x,y)>.138?Math.atan2(x,y):Math.PI);
      this.swapOpen=false;this.requestEvade(yaw);return true;
    }
    if(key==='tool'){b.order('flask');return true;}
    return true;
  }
  camera(dt){
    const g=this.g,p=g.p,h=this.hero;
    // Ease across the shoulder to keep both kneeling bodies readable.
    // Player yaw and manual orbit remain independent of the framing.
    const aiding=h?.action==='aid'&&g.cameraMode===1;
    const rescue=this.rescueView=damp(this.rescueView||0,aiding?1:0,aiding?6.21:9.258,dt);
    if(!g.third){
      this.w.cutaway?.(false);
      if(h?.down||h?.rising||h?.action==='aid'){
        const a=g.avatar,head=a.head.position,yaw=Math.PI-a.root.rotation.y;
        const bend=clamp((p.eye-head.y)/.461),forward=head.z*.557+.078;
        const pos=v3(p.x+Math.sin(yaw)*forward,p.y+head.y+.089*bend,p.z-Math.cos(yaw)*forward);
        const base=v3(p.x,pos.y,p.z);
        pos.lerp(base,1-this.w.sight(base,pos,.066));
        return {pos,yaw,pitch:p.pitch-(h.action==='aid'?.43*bend:0),smooth:31};
      }
      if(h?.action==='flask'){
        const lift=drinkingTilt(h.progress);
        return {pos:v3(p.x+Math.sin(p.yaw)*.093,p.y+p.eye+lift*.13,p.z-Math.cos(p.yaw)*.093),yaw:p.yaw,pitch:p.pitch,smooth:31};
      }
      if(!h?.plant)return null;
      const body=strikeBody(p,h);
      return {pos:v3(body.x+Math.sin(p.yaw)*.093,body.y+p.eye-.093,body.z-Math.cos(p.yaw)*.093),yaw:p.yaw,pitch:p.pitch,smooth:47};
    }
    const focus=this.state.foes.find(e=>e.id===this.focus&&e.hp>0);
    const aim=h?.drawing;
    const yaw=g.cameraMode===2?g.orbit:p.yaw;
    const fov=aim?53:67,back=aim?2.136:mix(4.162,2.516,rescue);
    const pitch=clamp(aim?p.pitch-.112:p.pitch-.245-(focus?clamp(1-dist(p,focus)*.2)*.213:0),-1.164,.685);
    const body=strikeBody(p,h,.489);
    const center=v3(body.x,body.y+(h?.down?.827:aim?1.531:1.254-.302*rescue),body.z);
    const sign=g.opt.southpaw?-1:1;
    const shoulder=sign*(aim?.985:mix(focus?1.241:1.032,2.034,rescue)),z=-Math.cos(pitch)*back;
    const endpoint=offset(center,yaw,shoulder,z,-Math.sin(pitch)*back);
    const desired=v3(endpoint.x,endpoint.y,endpoint.z);
    const atDoor=!this.key&&desired.z>9.35&&desired.z>p.z;
    const a=this.w.sight(center,desired,.131,atDoor?'toFoyer':null);
    const room=this.room;
    const limit=room?.kind==='guardian'?hallLimit(this.route,room,center,desired):1;
    const amount=clamp(Math.min(a-.023,limit,actorLimit(this.state.foes,center,desired)));
    this.cam=g.camReset?amount:Math.min(amount,damp(this.cam,amount,9,dt));
    center.lerp(desired,this.cam);
    this.w.cutaway?.(center.z>9.351||!g.camReset&&g.camera.position.z>9.389);
    if(this.cam<.431)g.avatar.root.visible=false;
    const shake=this.shake*g.opt.shake;
    let convergence=aim||focus?Math.atan2(shoulder*this.cam,Math.max(1,focus?dist(focus,p):13)-z*this.cam):0;
    if(!aim&&rescue>.001)convergence=mix(convergence,Math.atan2(shoulder*this.cam,.635-z*this.cam),rescue);
    const ideal=aim?Math.atan2(-.132+Math.sin(pitch)*back*this.cam+Math.tan(p.pitch)*(focus?dist(focus,p):13),Math.max(1,focus?dist(focus,p):13)-z*this.cam):pitch;
    return {pos:center,yaw:yaw-convergence,pitch:ideal+Math.sin(g.elapsed*65.14)*.016*shake,roll:Math.cos(g.elapsed*38.1)*.017*shake,fov,smooth:24};
  }
  pose(){
    const g=this.g,h=this.hero;if(!h)return {};
    const o=contact(g,h);
    const pose=knightPose(g.avatar,h,g.elapsed,g.p,this.b.local,o);
    g.avatar.armsKit?.pane?.inside(!g.third);
    ladle(g.avatar,h,o);
    return pose;
  }
  obscures(loc,pose){
    const eye=this.g.camera.position,low=pose.duck>.86;
    return this.g.third&&acrossView(eye,this.torso,loc,low,true)||
      !!this.aimAt&&acrossView(eye,this.aimAt,loc,low);
  }
  render(dt){
    const h=this.hero,foes=this.state.foes;
    this.sight.draw(h,foes);
    this.torso.copy(this.g.avatar.root.position).y+=h?.down?.807:1.262;
    const mark=this.focus&&foes.find(e=>e.id===this.focus&&e.hp>0);
    this.aimAt=!this.sight.node.hidden?this.sight.world:mark?
      this.sightGoal.set(mark.x,mark.y+enemyDef[mark.kind][4]*.57,mark.z):null;
    this.view.draw(dt,this.state);const n=this.hitTint;
    n.style.opacity=String(this.flashTime*3.24);n.dataset.tone=this.flash||'';
  }
  suspend(){this.evade=null;this.b.order('break');this.swapOpen=this.drawHeld=false;this.bowSwapUntil=0;}
  finish(){this.w.cutaway?.(false);this.hitTint.remove();this.sight.free();this.view.free();}
  menu(panel){
    const b=this.b;
    if(!atRisk(this.hero))panel.body.append(line('Knight’s book','Equipment, skills and current journey',()=>b.book()));
    if(this.key)panel.body.append(line('Return to the city','Keep your checkpoint and completed objectives',()=>b.returnCity(this.key)));
    panel.body.append(line('Back to the Foyer','Leave Bellgrave with your gear and progress',()=>b.toFoyer()));
  }
  hint(h,enemy){
    if(this.swapOpen)return 'Choose a weapon';
    if(h.down){
      const who=helper(this.state.heroes,h.id,this.g.net);
      if(who)return esc(this.g.net.actor(who.id)?.name||'Knight')+' is helping  ·  '+aidProgress(who)+'%';
      return h.wait>0?'Await aid  ·  Return in '+Math.ceil(h.wait):'Await aid or return to checkpoint';
    }
    if(h.action==='aid')return h.progress<liftAt?'Reviving  ·  Evade to stop':'';
    if(h.action==='evade')return '';
    if(h.action==='turn'||h.action==='take'||h.action==='strike')return '';
    if(h.carry)return 'Cross after the flame  ·  Find the mould';
    if(h.opportunity)return h.slot===2?'Counter now  ·  No stamina cost':'Riposte now  ·  No stamina cost';
    const defense=guardianHint(this,this.room);
    if(defense)return defense;
    if(h.drawing){
      if(this.sight.blocked)return 'Blocked  ·  Step '+(this.sight.side||'clear');
      if(this.sight.shield)return 'Shielded  ·  Break the choir';
      return h.draw<.968?'Draw  '+Math.round(h.draw*100)+'%':'Full draw  ·  Release';
    }
    if(h.guard&&h.slot===1&&h.panes)return (h.full?'Glass full':'Spell stored')+'  ·  Tap Chain';
    const room=this.room;
    if(room?.kind==='hammer'&&this.state.states[room.id]?.dropped)
      return dist(room,this.g.p)>4.316?'Stand clear until impact':'Move past the red ring';
    if(this.messageUntil>this.g.elapsed)return esc(this.message);
    if(!this.key&&!this.b.city.watch){
      if(enemy?.kind==='warden'&&enemy.alert&&!enemy.attack?.started&&!h.action&&!h.guard&&!enemy.stun){
        return h.slot===0?'Tap Parry as Guard lights up':h.slot===2?'Tap Brace when it lights up':'Evade the swing';
      }
      if(enemy?.kind==='cantor')return 'Staff  ·  Hold Catch as the spell arrives';
      if(this.g.p.z>7.32)return 'Approach the watch  ·  Guard at impact';
    }
    if(room&&rituals[room.kind]){
      const p=this.route.solved[room.kind]||{};
      if(!p.complete){
        if(room.kind==='anvil'){
          const active=this.w.devices?.get(this.g.focus?.id)?.type==='anvil';
          return (active?'Links forged':heatOK(this.state.time)?'Strike now':'Heat the link')+'  ·  '+(p.links||0)+' / 3';
        }
        if(room.kind==='chimes')return 'Ring '+('Ⅰ'.repeat((p.bars||0)+1))+' next';
      }
    }
    return '';
  }
  partyHUD(){return knightStatus(this.g,this.state.heroes);}
  hud(base){
    const g=this.g,h=this.hero;
    if(!h)return {mode:'bell',balance:false,items:[],top:[action('menu','Menu','menu')]};
    const slot=h.slot;
    const target=this.revive(),foes=this.state.foes.filter(e=>e.hp>0);
    const enemy=foes.find(e=>e.id===this.focus)||foes.find(e=>isGuardian(e.kind))||foes.sort((a,b)=>dist(a,g.p)-dist(b,g.p))[0];
    const named=enemy&&(this.focus||enemy.alert||dist(enemy,g.p)<9.61),a=named&&enemy.attack;
    const key=enemy&&isGuardian(enemy.kind);
    const place=this.district();
    let center='';
    if(named){
      const accent=a&&!a.started?'#ffd28a':'#e58672';
      center='<div class="bell-foe pill"><span>'+enemyDef[enemy.kind][0]+(key?'  ·  '+['','I','II','III'][enemy.phase]:'')+
        (a&&!a.started?' <em>'+esc(a.name)+'</em>':enemy.stun>0?' <em>Staggered</em>':'')+'</span>'+
        meter(enemy.hp/enemy.max,'#e66460')+meter(a&&!a.started?a.t/a.wind:enemy.poise/enemy.balance,accent)+'</div>';
    }else if(this.notice>g.elapsed)center='<span class="pill bell-place">'+esc(place)+'</span>';
    const cue=guardCue(this.w,g.p,h,foes);
    const info='<div class="bell-bars pill"><span>'+icon('shield')+h.hp+' <small>/ '+h.max+'</small><b>'+(slot===1?h.panes+' / '+h.capacity:labels[slot])+(h.nock?'  ·  Nocked':'')+'</b></span>'+
      meter(h.hp/h.max,'#f07e79')+meter(h.stamina/h.cap,h.stamina<h.roll?'#fbad5e':'#73d7c2')+(h.opportunity?meter(h.opening,'#ffe18c'):'')+'</div>';
    const attack=h.opportunity?(slot===2?'Counter':'Riposte'):slot===1&&h.panes?'Chain':primaries[slot];
    const draw={...action('main',attack,icons[slot],h.opportunity?'major counter':'major',true)};
    if(h.preparing&&(h.action==='nock'||h.action==='shot')){
      draw.style+=' preparing';
      draw.ready=h.progress;
    }else if(h.drawing){
      draw.style+=h.draw>=.968?' charged':' drawing';
      draw.ready=h.draw;
    }
    const drink=h.action==='flask';
    const flask={...action('tool','Flask '+h.flasks,'flask',drink?'drinking':''),
      ready:drink?clamp(h.progress/sipAt):undefined};
    const items=h.down?(h.wait>0?[]:[action('main','Return','home','major')]):this.swapOpen?
      labels.map((label,i)=>action('slot'+(i+1),label,icons[i],slot===i?'major':'')).concat(action('alt','Close','close')):
      h.carry?[action('alt','Return','rotate')]:[
        draw,action('second',cue&&slot===0?'Parry':secondary[slot],slot===1?'wave':slot===3?'aim':'shield',cue?'guardcue':h.parry?'guarding':'',true),
        {...action('jump','Evade','sprint',evadeStyle(h)),ready:h.cooldown?1-clamp(h.cooldown/evadeRest):undefined},action('alt','Swap','rotate'),flask,
        action('lock',this.focus?this.focusOrder.slice(this.focusOrder.indexOf(this.focus)+1).some(id=>foes.some(e=>e.id===id))?'Next':'Unlock':'Focus','aim',this.focus?'litkey':'')];
    const hint=this.hint(h,enemy);
    return {mode:'bell',pad:this.swapOpen?'swap':'bell',title:h.down||this.swapOpen||h.action||h.stun?'':target?'Revive '+(g.net.actor(target.id)?.name||'knight'):base.title,
      sub:target?'Stay close':base.sub,items,balance:false,info,top:commonTop,center,hint,reticle:!h.down&&!this.swapOpen&&!drink&&h.action!=='aid'};
  }
}
