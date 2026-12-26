import {clamp,wrap,offset,dist,bearing,damp,esc,mix} from './math.js';
import {action,line,title,button,bodyText,grid,icon} from './interface.js';
import {rods,SEA,waters,habitat} from './fish-data.js';
import {atPier,aboard,wharf} from './boating.js';
import {aimLine,powerAt,targetWater,rodState} from './angling.js';
const firing=s=>s.phase==='draw'||s.phase==='ready';
const playing=s=>s.phase==='fight'||s.phase==='reach';
const afloat=s=>['soak','nibble','bite'].includes(s.phase);

export class Angler{
  constructor(system){
    this.g=system.g;this.system=system;this.id='angler';
    this.lockMove=this.noOrbit=this.noPortal=this.blockUse=this.blockFocus=this.noRescue=true;
    this.input={};this.aimYaw=0;this.pitch=0;this.yaw=0;this.lastHum=0;this.lastBump=0;this.lastMeter=0;
    this.onBoat=system.localSeat>=0;this.actualSeat=system.localSeat;
    this.unwind=0;this.lastLook=0;this.lastPhase='';this.lastSignal='';this.setAt=this.g.elapsed;
  }
  get s(){return this.system.localLine;}
  get boat(){return this.system.boat;}
  get pilot(){return this.boat.pilot===this.g.s.id;}
  start(){
    const g=this.g;
    this.before={mode:g.cameraMode,third:g.third};
    this.first=!this.onBoat;g.cameraMode=this.first?0:1;g.third=!this.first;
    this.prepare();this.sync();g.sound.play(this.onBoat?'water':'reel',.817,1.119);
  }
  prepare(){
    const s=this.s,b=this.boat;
    this.yaw=s?.yaw??b.yaw;this.aimYaw=this.yaw;this.pitch=0;this.orbit=0;this.target=null;
    this.follow=this.yaw;this.flick=0;this.lastLook=0;this.drawing=false;this.lastPhase='';this.lastSignal='';
    this.input={x:0,y:0,yaw:this.yaw,reel:false};this.setAt=this.g.elapsed;
    this.actualSeat=this.system.localSeat;this.g.input.reset();
    if(s){this.first=true;this.g.third=false;this.g.cameraMode=0;}
  }
  sync(){
    const p=this.g.p,s=this.s,b=this.boat,spot=this.system.location(this.g.s.id);
    if(!spot)return;
    Object.assign(p,{x:spot.x,y:spot.y,z:spot.z,yaw:wrap(s?s.yaw:b.yaw+this.orbit),pitch:s?-.233:0,walk:0,vx:0,vz:0,vy:0,wave:0,
      reach:0,duck:0,seat:null,air:false,eye:this.onBoat?1.228:1.592});
    if(s&&!firing(s))this.yaw=s.yaw;
  }
  pose(){return this.system.pose(this.g.s.id,this.first,this.g.p.yaw);}
  look(u,dt){
    const s=this.s,g=this.g;
    if(s){
      if(firing(s)){
        const limit=this.onBoat?.835:1.148,at=s.spot.yaw;
        this.yaw=wrap(at+clamp(wrap(this.yaw+u.dx+u.x*dt*1.285-at),-limit,limit));
        this.pitch=clamp(this.pitch+u.dy*.543,-.32,.29);
        aimLine(s,this.yaw);
        if(this.drawing)this.flick=Math.max(this.flick*.884,clamp(Math.abs(u.dy)*6.539));
      }else{
        this.orbit=clamp(this.orbit+u.dx,-.867,.867);
        this.pitch=clamp(this.pitch+u.dy,-.42,.435);
        if(Math.abs(u.dy)+Math.abs(u.dx)<.0001){this.orbit=damp(this.orbit,0,2.64,dt);this.pitch=damp(this.pitch,0,2.84,dt);}
      }
    }else{
      this.orbit=wrap(this.orbit+u.dx);this.pitch=clamp(this.pitch+u.dy,-.59,.379);
      if(u.dx||u.dy)this.lastLook=g.elapsed;
      if(this.pilot&&Math.abs(this.boat.v)>1&&g.elapsed-this.lastLook>1.174){
        this.orbit=damp(this.orbit,0,3.04,dt);this.pitch=damp(this.pitch,0,2.614,dt);
      }
    }
    return true;
  }
  command(act,more={},fn){
    const s=this.s;if(!s)return;
    this.g.net.request('cast',{act,id:s.id,yaw:this.yaw,...more},fn);
  }
  gear(){
    const g=this.g;
    const p=g.open('Rod bag',{live:true,label:'Tackle'});
    for(const k of g.s.fish.gear){
      const o=rods[k];if(!o)continue;
      p.body.append(line(o.name,o.note,()=>{
        this.command('gear',{rod:k},()=>{g.s.fish.rod=k;g.save();g.close();});
      },this.s.rod===k?'In hand':o.range+' m'));
    }
    p.body.append(bodyText('Browse other rods at Saltglass Fish Hall.'));
    p.footer.append(button('Journal',()=>g.fishJournal(),'','book'));
  }
  launchMenu(){
    const g=this.g,b=this.boat,n=this.system.localSeat;
    const p=g.open('Puffin',{live:true,label:b.anchor?'Anchored':'Under way'});
    const labels=['Helm','Bow','Port aft','Starboard aft'];
    for(const [i,who] of b.seats.entries()){
      const name=who?(g.net.actor(who)?.name||'Passenger')+(b.pilot===who?' · piloting':''):'Available';
      const act=who||!b.anchor?null:()=>this.system.launchAction('move',i);
      p.body.append(line(labels[i],name,act,n===i?'You':act?'Move':''));
    }
    p.body.append(line(this.pilot?'Step away from the wheel':'Take the helm','Drop anchor to fish from any seat',()=>this.system.launchAction('helm')));
    if(this.pilot&&!atPier(b))p.footer.append(button('Return to wharf',()=>this.home(),'primary','home'));
    p.footer.append(button('Back',()=>g.close()));
  }
  home(){
    const g=this.g;
    g.confirm('Return to Saltglass?','Bring everyone aboard to the wharf. Stow all rods first.',()=>this.system.launchAction('home'),'Return',()=>{});
  }
  menu(p){
    if(this.onBoat&&!this.s)p.body.append(line('Puffin','Seats, helm and return to wharf',()=>this.launchMenu()));
    if(this.s)p.body.append(line('Fish journal','Habitat and presentation',()=>this.g.fishJournal()));
  }
  stow(){
    const g=this.g;
    const end=()=>this.command('put',{},()=>{
      this.system.lines.delete(g.s.id);
      if(this.onBoat){
        this.first=false;g.third=true;g.cameraMode=1;this.prepare();
      }else this.system.localExit();
      g.sound.play('drawer',.421,1.386);
    });
    if(this.s?.hooked)g.confirm('Let this one go?','The hook will come free.',end,'Stow rod');
    else end();
  }
  act(k,phase,at,held){
    const g=this.g,s=this.s,b=this.boat,down=phase==='down';
    if(!down){
      if(k==='main'&&this.drawing){
        this.drawing=false;
        if(phase==='up'){
          this.command('cast',{seconds:held,flick:this.flick});this.pitch=0;this.orbit=0;
        }else this.command('cancel');
      }
      if(k==='main')this.input.reel=false;
      return true;
    }
    if(k==='view'){
      this.first=!this.first;g.third=!this.first;g.cameraMode=this.first?0:1;this.pitch=this.orbit=0;return true;
    }
    if(k==='menu'||k==='pause'||k==='map')return false;
    if(s){
      if(s.phase==='land'){
        if(s.t>.92){
          if(g.s.fish.landing)g.catchView();
          else if(k==='use'||k==='main')this.command('next');
        }
        return true;
      }
      if(k==='use'){this.stow();return true;}
      if(k==='main'){
        if(s.phase==='ready'){
          this.drawing=true;this.flick=0;this.command('draw');
        }else if(s.phase==='bite')this.command('lift');
        else if(s.phase==='reach')this.system.scoop(s);
      }
      if((k==='net'||k==='jump')&&s.phase==='reach')this.system.scoop(s);
      if(k==='alt'&&afloat(s))this.command('lift');
      if(k==='second'&&afloat(s))this.command('twitch');
      if(k==='tool'&&afloat(s))this.command('wind');
      else if(k==='tool'&&s.phase==='ready')this.gear();
      if(k==='book'&&s.phase==='ready')g.fishJournal();
      return true;
    }
    if(k==='use'&&atPier(b))this.system.launchAction('off');
    if(k==='tool')this.launchMenu();
    if(k==='main'&&!this.pilot&&b.anchor)this.system.startRod('boat');
    if(k==='alt'){
      if(this.pilot)this.system.launchAction('anchor');
      else if(!b.pilot)this.system.launchAction('helm');
    }
    if(k==='net')this.system.scoop(this.system.assistable());
    if(k==='toggle'&&this.pilot)this.home();
    if(k==='extra'&&b.anchor)this.system.startRod('boat');
    return true;
  }
  suspend(){
    this.drawing=false;this.input={x:0,y:0,reel:false,yaw:this.yaw};
    if(this.s?.phase==='draw'&&!this.g.net.guest)this.command('cancel');
    if(this.pilot&&!this.g.net.guest){this.boat.anchor=true;this.boat.v=0;}
  }
  tick(dt,u){
    const g=this.g,b=this.boat,s=this.s,h=u.held;
    this.input={x:u.x,y:u.y,yaw:this.yaw,reel:false};
    if(s){
      this.input.reel=h.has('main')&&(s.phase==='fight'||s.phase==='soak'||s.phase==='nibble');
      this.target=firing(s)?targetWater(s,s.phase==='draw'?Math.max(powerAt(s.t),this.flick):.538,b):null;
      if(s.phase==='ready'&&this.lastPhase&&this.lastPhase!=='ready'){
        this.yaw=s.yaw;this.pitch=0;this.orbit=0;
      }
      if(s.phase!==this.lastPhase){this.lastPhase=s.phase;g.refresh=0;}
      if(this.lastSignal!==s.id+s.serial){
        this.lastSignal=s.id+s.serial;this.sound(s);
      }
    }else if(this.pilot){
      this.input.y=h.has('main')?1:h.has('second')?-1:u.y;
      if(b.bump>.658&&g.elapsed>this.lastBump){g.sound.play('thud',.43,1.19);g.sound.vibrate(12);this.lastBump=g.elapsed+.56;}
    }
    if(g.elapsed>this.lastHum){
      this.lastHum=g.elapsed+.081;
      g.sound.hum('hull',77+Math.abs(b.v)*11,this.onBoat&&!b.anchor?.051+Math.abs(b.v)*.0036:0);
      g.sound.hum('swell',316+Math.abs(b.v)*24,this.onBoat?.029+Math.abs(b.v)*.008:.025,true);
      g.sound.hum('drag',140+(s?.tension||0)*262,s?.hooked?.019+clamp(s.slip)*.069:0);
    }
    if(s&&g.elapsed>this.lastMeter&&(this.input.reel||s.slip>.24&&s.hooked)){
      this.lastMeter=g.elapsed+clamp(.167-(s.slip||0)*.031,.047,.218);
      g.sound.play('reel',.438,.879+s.tension*.482);
    }
  }
  sound(s){
    const g=this.g;
    const cues={
      draw:['reel',.712,.69],cast:['swish',1.175,.631],wind:['reel',.712,.934],splash:['water',.762,1.292,7],nibble:['nibble',.621,1.25,6],
      bite:['bite',1.26,1.376,[19,40,33]],hook:['slap',.825,1.376,10],twitch:['reel',1.05,1.478],run:['reel',.748,1.935,10],
      jump:['water',1.187,1.563,13],near:['coin',.643,1.097,11],scoop:['water',1.087,.857,17],snap:['glass',.774,.79,24],loose:['water',.972,1.034]
    };
    const cue=cues[s.cue];if(cue){g.sound.play(...cue.slice(0,3));if(cue[3])g.sound.vibrate(cue[3]);}
  }
  camera(dt){
    const g=this.g,b=this.boat,s=this.s,p=g.p;
    if(!s){
      const n=this.system.localSeat,angle=this.pilot?b.yaw:aboard(b,Math.max(0,n)).yaw;
      if(this.first){
        const yaw=wrap(angle+this.orbit);
        return {pos:offset(p,yaw,0,.157,1.318+.024*Math.sin(g.elapsed*1.849)),yaw,pitch:this.pitch-.311,roll:b.roll*.4,fov:77,smooth:31};
      }
      this.follow=wrap(this.follow+wrap(b.yaw-this.follow)*(1-Math.exp(-dt*6.28)));
      const yaw=wrap(this.follow+this.orbit),tilt=clamp(.401-this.pitch,.159,1.181);
      const focus=offset(b,b.yaw,0,.316,1.442),to=offset(focus,yaw,0,-Math.cos(tilt)*8.073,Math.sin(tilt)*8.073);
      const w=g.world.sight(focus,to,.148);
      return {pos:{x:mix(focus.x,to.x,w),y:mix(focus.y,to.y,w),z:mix(focus.z,to.z,w)},yaw,pitch:-tilt+.053,fov:66.3,smooth:18};
    }
    const flight=s.phase==='air',work=playing(s),close=s.phase==='land';
    const anchor=s.spot,distTo=dist(anchor,s.lure),loose=afloat(s);
    const look=flight?s.destination:loose||work||close?s.lure:this.target;
    const desired=look?bearing(anchor,look):this.yaw;
    this.follow=wrap(this.follow+wrap(desired-this.follow)*(1-Math.exp(-dt*(work?5.887:15.415))));
    const yaw=wrap(this.follow+this.orbit);
    const here=offset(anchor,yaw,0,.107,this.onBoat?1.217:1.594);
    const toward=look?Math.atan2((close?look.y:SEA)-here.y,Math.max(work||close?.772:2.456,dist(look,here))):-.247;
    const targetPitch=clamp(toward+.059+(flight?.222:0),-1.142,.194);
    this.downPitch=damp(this.downPitch??targetPitch,targetPitch,close?15.71:flight?9.7:5.87,dt);
    const pitch=clamp(this.downPitch+this.pitch,-1.126,.528);
    if(this.first)return {pos:here,yaw,pitch,fov:loose?clamp(65-distTo*1.635,32,55):close?58-24*clamp(s.t/.843):work?58:68,smooth:38};
    const pos=offset(here,yaw,.517,-3.09,1.106);
    const f=g.world.sight(here,pos,.09);
    return {pos:{x:mix(here.x,pos.x,f),y:mix(here.y,pos.y,f),z:mix(here.z,pos.z,f)},yaw,pitch:clamp(pitch*.618-.177,-.739,.281),fov:loose?51:63,smooth:14};
  }
  hud(){
    const s=this.s,b=this.boat,g=this.g;
    const model={mode:'fish',items:[],balance:false,reticle:false};
    const items=model.items;
    if(!s){
      model.info='<div class="pill drive-speed">'+icon('wave')+'<b>'+(Math.abs(b.v)*1.944).toFixed(1)+'</b> kn <strong>'+(b.anchor?'⚓':'')+'</strong></div>';
      if(this.pilot){
        items.push(action('main','Ahead','up','major',true),action('second','Back','down'),action('alt',b.anchor?'Weigh':'Anchor','anchor',b.anchor?'major':''));
        if(b.anchor)items.push(action('extra','Fish','fish'));
        if(!atPier(b))items.push(action('toggle','Return','home'));
      }else{
        if(b.anchor)items.push(action('main','Fish','fish','major'));
        if(!b.pilot)items.push(action('alt','Helm','steer'));
        if(this.system.assistable())items.push(action('net','Net fish','fish','major'));
      }
      items.push(action('tool','Seats','party'));
      model.title=atPier(b)?'Step ashore':'';
      model.hint=this.pilot&&b.anchor?'Weigh anchor to move':this.pilot&&g.elapsed-this.setAt<6?'Steer with the stick · Anchor to fish':!this.pilot&&!b.anchor?'Passenger · Puffin':'';
      return model;
    }
    const area=this.target?habitat(this.target):s.zone??habitat(s.spot);
    const aim=firing(s),wet=afloat(s),fight=playing(s),ready=s.phase==='reach';
    let info='<div class="pill water-label">'+icon('fish')+'<b>'+waters[area].name+'</b></div>';
    let hint='';
    if(aim){
      items.push(action('main',s.phase==='draw'?'Release':'Cast','fishing','major',true),action('tool','Tackle','bag'),action('book','Journal','book'));
      const d=this.target?dist(s.spot,this.target):0;
      info+='<div class="time"><b>'+rods[s.rod].name+'</b><span>'+Math.round(d)+' m</span></div>';
      if(s.phase==='draw')model.center='<div class="cast-gauge"><i style="width:'+Math.max(powerAt(s.t),this.flick)*100+'%"></i></div>';
      hint=!d?'Aim over clear water':s.phase==='draw'?'Lift thumb to cast':'Aim · Hold Cast to draw back';
    }else if(s.phase==='air'){hint='';}
    else if(wet){
      const bite=s.phase==='bite';
      items.push(action('main',bite?'Lift':'Reel',bite?'up':'rotate','major',true));
      if(!bite)items.push(action('second','Twitch','wave'),action('alt','Lift','up'),action('tool','Wind in','back'));
      if(bite)model.center='<span class="pill bite-signal">Lift now</span>';
      else if(s.phase==='nibble')model.center='<span class="pill">Nibble</span>';
      else hint=s.twitches?'Pause and watch the float':'Twitch, reel slowly or wait';
      info+='<div class="time">'+Math.round(dist(s.spot,s.lure))+' m</div>';
    }else if(fight){
      items.push(action('main',ready?'Net':'Reel',ready?'fish':'rotate','major'));
      if(ready)items.push(action('net','Scoop','net'));
      const t=clamp(s.tension/1.12),m=s.mode;
      const warning=s.slack>.089?'Reel in slack':s.strain>.07||s.tension>.937?'Ease off':m==='jump'?'Lower tip':m==='dive'?'Lift the rod':m==='run'?'Let it run':m==='rush'?'Reel now':Math.abs(s.turn)>.41?s.turn>0?'← Pull left':'Pull right →':'Wind in';
      model.center=ready?'<span class="pill bite-signal">Within reach · Net</span>':'<div class="tackle-state '+(s.strain>.07||s.tension>.937?'taut':s.slack>.079?'loose':'')+'"><strong>'+warning+'</strong><div><i style="width:'+(100*t)+'%"></i></div></div>';
      info+='<div class="time"><b>'+dist(s.spot,s.lure).toFixed(1)+' m</b><span>'+(s.energy>.59?'Strong':s.energy>.24?'Fading':'Tired')+'</span></div>';
    }else if(s.phase==='miss')hint=esc(s.reason);
    else if(s.phase==='land'){
      hint=s.helper===g.s.id?'Landed':'Landed together';
      if(s.t>3&&!g.s.fish.landing)items.push(action('main','Continue','check','major'));
    }
    return {...model,info,hint,title:s.phase==='land'||s.phase==='air'||s.phase==='draw'?'':'Stow rod'};
  }
  finish(){
    const g=this.g;
    for(const key of ['hull','swell','drag'])g.sound.hum(key,126,0);
    if(!g.net.guest&&this.system.busy(g.s.id))this.system.leave(g.s.id);
    g.cameraMode=this.before.mode;g.third=this.before.third;g.orbit=g.p.yaw;
    g.p.pitch=-.152;
  }
}
