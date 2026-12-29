import {WEAPON_BY_ID} from '../data.js';
import {bodyText,line,button,title,action,el} from './interface.js';
import {inRange,success,fail} from './net.js';
import {heldWeapon,poseGear} from './crew-weapons.js';
import {FirstPersonKit} from './weapon-view.js';
import {preview} from './studio.js';
import {group,box,bake,label} from './kit.js';
import {clamp,wrap,esc,dist} from './math.js';
import {arms} from './economy.js';
import {officePanel} from './quarantine-room.js';
import {lodge,colours,lanes,newDrill,joinDrill,stepDrill,fireDrill,reloadDrill,sightTarget,length,recordDrill} from './quarantine-data.js';

const active=(d,id)=>d?.players.find(p=>p.id===id&&p.active);
const booth=(d,i)=>d?.players.find(p=>p.lane===i&&p.active);
const ready=d=>!!d&&d.t<length;
const panelPos=lane=>({...lanes[lane],y:1.15,z:-11.328});
const hint='Hit red boards. Gold centres and heads score more. Leave the green crosses alone.';
const listRank=a=>a.slice().sort((a,b)=>b.score-a.score||b.crit-a.crit);

class GalleryRange{
  constructor(g){
    this.g=g;this.remote=null;this.round=null;this.stamp=0;
  }
  style(){return this.g.net.guest&&this.remote||lodge(this.g.s);}
  now(){
    const g=this.g,d=this.round;
    return (d?.t||0)+(g.net.guest&&ready(d)&&!g.net.waiting?clamp(g.elapsed-this.stamp,0,.086):0);
  }
  receive(d){
    this.round=d||null;this.stamp=this.g.elapsed;
  }
  boothName(i){
    const p=booth(this.round,i);
    return p?this.g.net.actor(p.id)?.name||'In use':ready(this.round)?'Join the round':'Free practice';
  }
  leave(id){
    const d=this.round,p=active(d,id);if(p)p.active=false;
    if(!d?.players.some(p=>p.active))this.round=null;
  }
  take(a,{lane,key}){
    if(!this.style().open)return fail('Reach level 3 to open Quarantine');
    if(!Number.isInteger(lane)||!lanes[lane]||!inRange(a,'motel',panelPos(lane),2.81))return fail('Stand at the booth');
    if(!Object.hasOwn(WEAPON_BY_ID,key))return fail('Select a range weapon');
    if(this.round&&!ready(this.round))return fail('Wait for the other players to leave');
    if(this.round?.players.some(o=>o.id===a.id&&o.key!==key))return fail('Finish this round with your first weapon');
    const d=this.round||newDrill();
    if(!joinDrill(d,a.id,lane,key))return fail('Choose an open booth');
    this.round=d;
    return success({round:d});
  }
  request(a,data){
    const d=this.round;
    if(data.op==='join')return this.take(a,data);
    const p=active(d,a.id);
    if(!p||data.seed!==d.seed)return fail('This round is over');
    if(data.op==='leave'){this.leave(a.id);return success();}
    if(!inRange(a,'motel',lanes[p.lane],.581))return fail('Stay at the booth');
    if(data.op==='reload')return success({reload:reloadDrill(d,p)});
    if(data.op==='fire'){
      const event=fireDrill(d,p,a.yaw,a.pitch,data.at);
      if(event&&this.g.net.host)this.g.net.event('galleryShot',{by:a.id,key:p.key});
      return success(event);
    }
    if(data.op==='aim'){p.aim=!!data.ads;return success();}
    return fail('Unknown command');
  }
  step(dt){
    const g=this.g,d=this.round;
    if(!d||g.net.guest)return;
    for(const player of d.players)if(player.active){
      const a=g.net.actor(player.id);
      if(!a||a.away||a.space!=='motel'||dist(a,lanes[player.lane])>3)this.leave(player.id);
    }
    if(this.round!==d||!stepDrill(d,dt))return;
    for(const a of d.players)if(a.active&&a.shots){
      const {key,hits,crit,bad,peak,shots,score}=a;
      g.net.pay(a.id,'gallery/'+d.seed,{kind:'gallery',record:true,key,hits,crit,bad,peak,shots,score,team:d.score});
    }
  }
  decor(){
    const g=this.g,style=this.style();
    const v=preview(g,'Motel trim',{range:5.8,focus:1.543,plain:true,yaw:-.13,pitch:.061});
    let index=style.trim;
    const p=v.panel;
    const draw=()=>{
      const a=group(null),theme=colours[index];
      box(a,0,1.749,-.21,4.882,3.511,.248,'#3b5151');
      officePanel(a,0,-.21,4.884,-1,theme);
      box(a,0,1.309,.092,1.923,2.618,.109,theme.trim);
      box(a,0,1.305,.152,1.667,2.588,.066,theme.wall);
      box(a,.562,1.096,.223,.237,.061,.063,theme.stripe);
      label(a,'SUNDOWN',0,2.962,-.06,2.177,.341,theme.glow,null,0,'Headland');
      label(a,'17',0,1.703,.191,.491,.351,theme.glow);
      v.set(bake(a));v.tag(theme.name);
    };
    const apply=button('Apply trim',()=>{
      if(g.panel!==p||g.net.guest||g.world.id!=='motel'||index===3&&!this.style().open)return;
      g.s.lv.trim=index;g.save();g.net.setup();g.sound.play('clank');g.close();g.tell(colours[index].name+' · Motel trim');
    },'primary');
    const buttons=colours.map((q,i)=>{
      const b=line(q.name,i===3&&!style.open?'Opens with the level 3 range':'',()=>{
        index=i;draw();buttons.forEach((a,j)=>a.classList.toggle('selected',i===j));apply.disabled=i===style.trim||i===3&&!style.open;
      },i===style.trim?'Fitted':i===3&&!style.open?'Locked':'Preview',index===i?'selected':'');
      const chip=el('i','fabric');chip.style.background=q.wall;b.prepend(chip);return b;
    });
    p.body.append(...buttons);
    if(g.net.guest)p.body.append(bodyText('The room host chooses the trim.'));
    apply.disabled=true;
    p.footer.append(button('Cancel',()=>g.close()));if(!g.net.guest)p.footer.append(apply);
    draw();
  }
  welcome(){
    const g=this.g,p=g.open('Quarantine',{label:'Level 3'});
    p.body.append(bodyText(this.style().open?'Open the striped door behind the planning board. Take any of the four firing stations.':
      g.net.guest?'The room host needs level 3 to open this wing.':'Reach level 3 in Briar Bay to open this door. The plate range and boss drills are free right now.'),
      line('Moving targets',hint,null,'36 s'),line('Practice records','Best score · '+(g.s.lv.range?.best||0),null,'Team '+(g.s.lv.range?.team||0)));
    p.footer.append(button('Done',()=>g.close(),'primary'));
  }
  menu(i){
    if(!this.style().open)return this.welcome();
    const g=this.g,s=g.s,d=this.round,busy=booth(d,i);
    const p=g.open('Booth 0'+(i+1),{label:busy?this.boothName(i):ready(d)?'Round live':'36 seconds'});
    if(busy||d&&!ready(d)){
      p.body.append(bodyText(busy?'Use an empty booth to join in.':'Wait for the last player to step away.'));
      if(d)for(const a of listRank(d.players))p.body.append(line(g.net.actor(a.id)?.name||'Away',a.hits+' hits',null,String(a.score)));
      return;
    }
    p.body.append(bodyText(hint),line('Personal best','Five clean hits raise your multiplier.',null,(s.lv.range?.best||0)+' pts'),title('Free ammunition'));
    const initial=s.loadout[0],old=d?.players.find(o=>o.id===s.id);
    const choices=arms.slice().sort((a,b)=>Number(b.sku===initial)-Number(a.sku===initial));
    for(const a of choices){
      if(old&&a.sku!==old.key)continue;
      const key=a.sku;
      p.body.append(line(a.name,a.weapon.magazine+' rounds · Best '+(s.lv.range?.weapons?.[key]||0),()=>{
        if(p.pending)return;
        p.pending=true;
        g.net.request('gallery',{op:'join',lane:i,key},({round})=>{
          if(g.panel!==p||g.world.id!=='motel'){
            g.net.request('gallery',{op:'leave',seed:round.seed});return;
          }
          this.receive(round);
          g.begin(new Course(g,this,i,key));
        },reason=>{p.pending=false;g.tell(reason);});
      },ready(d)?'Join':'Start'));
    }
  }
}

class Course{
  constructor(g,sim,lane,key){
    this.id='quarantine';this.g=g;this.sim=sim;this.key=key;this.lane=lane;this.weapon=WEAPON_BY_ID[key];
    this.lockMove=this.blockFocus=this.blockUse=this.noRescue=this.noPortal=this.noOrbit=true;
    this.seed=sim.round.seed;this.next=0;this.ads=false;this.burst=0;
    this.seat=lanes[lane];this.player=active(sim.round,g.s.id);
  }
  start(){
    const g=this.g,p=g.p;
    this.third=g.third;
    this.old=dist(p,this.seat)>1.47?{x:this.seat.x,y:0,z:this.seat.z+.98,yaw:0,pitch:-.21}:
      {x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch};
    g.third=false;g.cameraMode=0;g.camReset=true;
    Object.assign(p,{x:this.seat.x,y:0,z:this.seat.z,eye:1.59,yaw:Math.atan2(-5.05-this.seat.x,7.2),pitch:-.051,vx:0,vy:0,vz:0,walk:0,air:false,duck:0});
    this.kit=new FirstPersonKit(g,this.key);
    g.net.announce();g.sound.play('drawer');
  }
  send(op,body,ok){this.g.net.request('gallery',{seed:this.seed,op,...body},ok);}
  shoot(){
    const g=this.g,t=this.sim.now(),p=this.player,w=this.weapon;
    if(this.done||t<0||t>=length||t+.003<this.next||p.reloadUntil>0||g.net.waiting)return;
    if(!p.mag){this.reload();return;}
    this.next=t+w.interval;
    if(!this.burst&&w.burst>1)this.burst=w.burst;
    if(this.burst>0){
      this.burst--;if(!this.burst)this.next+=.178;
    }
    this.kit.fire(w.recoil*.633);g.sound.play(w.shot,.42);
    this.send('fire',{at:t},result=>{
      if(!result||result.miss||g.activity!==this)return;
      const wrong=result.shield;
      g.sound.play(wrong?'thud':'rim',.61,wrong?.72:result.gold?1.4:1.12);
      g.sound.vibrate(wrong?33:12);g.ui.flash(wrong?'#fb7561':result.gold?'#ffdf67':'#72fbc1',.14,112);
      this.showUntil=g.elapsed+.56;this.feedback=wrong?'Medic · −'+Math.abs(result.score):'+'+result.score+(result.gold?'  ✦':'');
    });
    g.p.pitch=clamp(g.p.pitch+.006*w.recoil,-.88,.49);
  }
  reload(){
    if(this.player.reloadUntil||this.player.mag>=this.weapon.magazine||this.reloading)return;
    this.burst=0;this.reloading=true;
    this.send('reload',{},r=>{this.reloading=false;if(r.reload)this.g.sound.play('drawer');});
  }
  tick(dt,u){
    const g=this.g,d=this.sim.round;
    if(!d||d.seed!==this.seed||!active(d,g.s.id)){g.endActivity();return;}
    this.player=active(d,g.s.id);
    if(this.done)return;
    if(!ready(d)){
      this.done=true;this.ads=false;this.burst=0;
      // Release the booth before opening the scores so others can play again.
      g.sound.play('coin');g.endActivity();this.results(d);return;
    }
    const t=this.sim.now(),count=Math.ceil(-t);
    if(count>=0&&count!==this.count){this.count=count;g.sound.play('button',.55,count?1.1:1.56);}
    if(!g.panel&&(this.burst||u.held.has('main')&&this.weapon.automatic||g.opt.autoFire&&this.canShoot()))this.shoot();
  }
  canShoot(pad=0){
    const p=this.g.p,d=this.sim.round;
    if(!d)return false;
    const hit=sightTarget(d,this.seat,p.yaw,p.pitch,this.sim.now(),pad);
    return hit&&!hit.o.shield;
  }
  results(d){
    const g=this.g,a=this.player;
    const p=g.open('Quarantine',{label:'Team '+d.score});
    p.body.append(line('Your score',a.hits+' hits · '+a.crit+' precise · '+a.bad+' medics',null,String(a.score)),
      line('Best streak',a.peak+' consecutive hits',null,Math.round(100*a.hits/Math.max(1,a.shots))+'%'));
    if(d.players.length>1){
      p.body.append(title('Crew'));
      for(const o of listRank(d.players))p.body.append(line(g.net.actor(o.id)?.name||'Away',o.hits+' hits · '+WEAPON_BY_ID[o.key].name,null,String(o.score)));
    }
    p.footer.append(button('Another round',()=>this.sim.menu(this.lane)),button('Step away',()=>g.close(),'primary'));
  }
  netPose(){return heldWeapon({t:{guns:[{id:this.key,sight:this.kit.sight}],slot:0}},this.g.s);}
  render(dt){
    const a=this.player,t=this.sim.now(),reload=a.reloadUntil>t&&t>=0?clamp((t-a.reloadStart)/this.weapon.reload):0,ads=this.ads&&!reload;
    this.fov=ads?(this.kit.sight==='Magnified'?26:46):70;
    this.hands=this.kit.render(dt,{ads,reload});
  }
  look(u){
    const g=this.g,p=g.p,assist=g.opt.assist&&this.canShoot(.109)?.748:1;
    const scale=(this.ads?(this.kit.sight==='Magnified'?.356:.58):1)*assist;
    p.yaw=clamp(wrap(p.yaw+u.dx*scale),-1.27,1.27);p.pitch=clamp(p.pitch+u.dy*scale,-.88,.49);
    return true;
  }
  mouseButton(n){return n===0?'main':n===2?'second':null;}
  act(k,phase){
    if(k==='view'||k==='map'||k==='bag')return true;
    if(phase!=='down')return;
    if(k==='alt'){this.g.endActivity();return true;}
    if(k==='main'){this.shoot();return true;}
    if(k==='second'){this.ads=!this.ads;this.send('aim',{ads:this.ads});return true;}
    if(k==='extra'){this.reload();return true;}
  }
  hud(){
    const t=this.sim.now(),a=this.player,score=a.score+' pts · '+Math.ceil(length-clamp(t,0,length))+' s';
    const hint=this.g.net.waiting?'Host paused':t<0?'Red targets · Spare green crosses':this.showUntil>this.g.elapsed?this.feedback:'';
    return {title:null,balance:false,hint:esc(hint),
      center:'<div class="pill">'+(t<0?'Ready in '+Math.ceil(-t):score+' · ×'+(1+Math.min(3,Math.floor(a.chain/5))))+'</div>',
      stats:this.kit.counter({id:this.key,mag:a.mag,free:a.mag,paid:0},true),
      items:[action('main','Fire','aim','major',true),action('second',this.ads?'Hip':'Aim','view','',true),action('extra','Reload','rotate'),action('alt','Leave','close')]};
  }
  finish(){
    const g=this.g;
    if(this.sim.round?.seed===this.seed&&active(this.sim.round,g.s.id))this.send('leave');
    this.kit.free();g.third=this.third;g.cameraMode=+this.third;Object.assign(g.p,this.old);g.camReset=true;g.net.announce();
  }
}
export function installGalleryRange(g){
  const sim=g.galleryRange=new GalleryRange(g),net=g.net;
  net.handle('gallery',(a,data)=>sim.request(a,data));
  net.grant('gallery',recordDrill);
  net.channel('gallery',{
    setup:()=>lodge(g.s),
    load:q=>{sim.remote=q?.open!=null&&colours[q.trim]?q:null;},
    write:()=>sim.round,
    forPeer:(d,k)=>net.actor(k)?.space==='motel'?d:undefined,
    read:d=>sim.receive(d),
    anchor:(a,next)=>{
      const joined=active(sim.round,a.id);
      if(!joined||next.space!=='motel'||!next.held?.startsWith('lv/'))return;
      const place=lanes[joined.lane];
      if(dist(next,place)>.25)return;
      next.x=place.x;next.y=0;next.z=place.z;next.vx=next.vz=0;
      return true;
    },
    leave:id=>{if(!net.guest)sim.leave(id);},
    closed:wasGuest=>{sim.remote=null;if(wasGuest)sim.round=null;},
    pose:(a,rig)=>{
      if(a.space!=='motel'||!a.held?.startsWith('lv/'))return;
      const d=sim.round,player=active(d,a.id);if(!player)return;
      return poseGear(rig,a,{time:sim.now(),host:true,members:{get:()=>player}});
    }
  });
  net.on('galleryShot',e=>{
    if(g.world.id==='motel'&&g.p.z<-6.81&&e.by!==g.s.id&&Object.hasOwn(WEAPON_BY_ID,e.key))g.sound.play(WEAPON_BY_ID[e.key].shot,.146);
  });
  g.systems.push({tick:dt=>sim.step(dt)});
}
