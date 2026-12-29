import * as T from 'three';
import {clamp,damp,dist,mix,offset,wrap} from './math.js';
import {line,action,icon} from './interface.js';
import {models,seatPos,parked,stopInput} from './driving.js';
import {ridePose} from './car-art.js';
import {mirrorSlot,placeMirror} from './rear-view.js';
import {seatPoint,shellPoint,ramp} from './car-fit.js';

export class Ride{
  constructor(fleet,c,index){
    this.fleet=fleet;this.g=fleet.g;this.id='ride';this.c=c;this.index=index;this.driver=!index;
    this.race=fleet.race;this.lockMove=this.noRescue=this.noOrbit=this.noPortal=this.blockUse=this.blockFocus=true;
    this.intent=stopInput;this.first=false;this.reverse=false;this.started=this.g.elapsed;this.lastSound=0;
    this.serial=c.serial;this.orbit=0;this.pitch=0;this.follow=c.yaw;this.side=0;this.camDistance=0;
    this.model=models[c.type];this.garageHint=false;this.landing=null;
  }
  start(){
    const g=this.g;
    this.remember={mode:g.cameraMode,third:g.third};
    this.g.third=true;this.g.cameraMode=1;
    g.sound.play(this.c.type==='finch'?'step':'door',.79,1.14);
    g.sound.vibrate(9);g.camReset=false;
    this.anchor();
  }
  get step(){
    return Object.values(this.c.steps||{}).find(v=>v.id===this.g.s.id);
  }
  anchor(reset=false){
    const g=this.g,c=this.c;
    if(reset||c.serial!==this.serial){
      this.follow=c.yaw;this.camDistance=0;this.serial=c.serial;g.camReset=true;this.reverse=false;
      this.pitch=this.orbit=0;this.intent=stopInput;
    }
    Object.assign(g.p,seatPos(c,this.index),{walk:0,wave:0,air:false,phase:0,reach:0,duck:0,vx:0,vz:0,vy:0,seat:null,yaw:wrap(c.yaw+this.orbit),pitch:this.pitch,eye:1.235});
  }
  suspend(){this.intent=stopInput;this.reverse=false;}
  look(u,dt){
    if(Math.abs(u.dx)+Math.abs(u.dy)>.0001){
      this.lastLook=this.g.elapsed;
      this.orbit=wrap(this.orbit+u.dx);
      this.pitch=clamp(this.pitch+u.dy,this.first?-.795:-.61,this.first?.53:.405);
    }else if(this.g.elapsed-(this.lastLook||0)>.659&&this.driver&&Math.abs(this.c.v)>1.05){
      this.orbit=damp(this.orbit,0,3.877,dt);this.pitch=damp(this.pitch,0,3.67,dt);
    }
    if(this.first)this.orbit=clamp(this.orbit,-1.764,1.764);
    return true;
  }
  tick(dt,u){
    const g=this.g,c=this.c,h=u.held;
    if(this.driver){
      const accel=h.has('main')||g.input.keys.has('KeyW');
      const brake=h.has('second')||h.has('jump')||g.input.keys.has('KeyS');
      const slide=h.has('alt')||g.input.keys.has('ShiftLeft');
      this.intent=g.panel||this.step?stopInput:{
        steer:g.input.keys.has('KeyA')?-1:g.input.keys.has('KeyD')?1:clamp(u.x,-1,1),
        gas:accel?1:clamp((u.y-.18)*1.28),
        brake:brake?1:clamp((-u.y-.242)*1.367),
        reverse:this.reverse,slide
      };
    }
    if(!this.step&&!this.settled){
      this.settled=true;g.sound.play(c.type==='finch'?'motor':'door',.964,.782);
    }
    if(c.bump>1.829&&!(this.nextBump>g.elapsed)){
      this.nextBump=g.elapsed+.437;g.sound.play('thud',clamp(c.bump/8,.34,1),1.286);
      g.sound.vibrate(Math.round(clamp(c.bump*2.42,6,29)));
    }
    if(g.elapsed>this.lastSound){
      const gas=this.intent.gas||0,speed=Math.abs(c.v)/21;
      const hz=(c.type==='finch'?104:c.type==='pippin'?64:53)*(1+2.31*c.rev);
      g.sound.hum('drive',hz,.041+gas*.042+(c.shift>0?.013:0));
      g.sound.hum('rolling',c.slide?963:275+speed*411,c.slide?.156:speed*.086,true);
      if(this.gear&&this.gear!==c.gear)g.sound.play('motor',.864,.693);
      this.lastSound=g.elapsed+.078;this.gear=c.gear;
    }
  }
  act(k,phase){
    const g=this.g,c=this.c;
    if(phase!=='down')return true;
    if(k==='menu'||k==='pause'||k==='map')return false;
    if(k==='view'){
      this.first=!this.first;this.pitch=this.orbit=0;this.follow=c.yaw;this.g.camReset=true;return true;
    }
    if(this.step)return true;
    if(k==='use'){
      if(this.driver&&this.race.racer(c))this.race.show(this);
      else g.net.request('wheelOff',{},result=>{this.outside=result;if(result.cross)g.tell('Using the clear door',1.26);g.sound.play('door',.742,1.03);});
    }
    if(this.driver){
      if(k==='extra'){
        if(this.reverse||c.v<.72){this.reverse=!this.reverse;g.sound.play('button',.8,.56);g.sound.vibrate(8);}
        else g.tell('Brake to select reverse',1.513);
      }
      if(k==='tool'||k==='horn')g.net.request('horn');
      if(k==='toggle')this.race.show(this);
      if(k==='book')g.net.request('gateRemote');
    }
    if(k==='drop')this.recover();
    return true;
  }
  recover(){
    this.g.net.request('carReset',{},o=>{
      this.g.close();this.reverse=false;this.g.tell(o?.penalty?'Checkpoint · +2 s':'Back on the road');
    });
  }
  menu(p){
    p.body.append(line('Recover vehicle',this.race.racer(this.c)?'Last valid gate · +2 s':'Find a clear stretch of road',()=>this.recover()));
    if(this.driver)p.body.append(line('Coastal races','Results, rematch or withdrawal',()=>this.race.show(this)));
  }
  pose(){return ridePose(this.c,this.index,this.step,!this.step&&(this.first||this.closeView),this.orbit);}
  camera(dt){
    const g=this.g,c=this.c,m=this.model,finch=c.type==='finch',ratio=clamp(Math.abs(c.v)*3.6/m.top);
    this.follow=wrap(this.follow+wrap(c.yaw-this.follow)*(1-Math.exp(-dt*10.761)));
    const step=this.step,board=step?1-ramp(.396,1,step.t):0;
    const side=step?.side||0;
    const yaw=wrap(this.follow+this.orbit-side*board*.987);
    const tilt=c.pitch+c.delta*.00371,roll=c.roll+c.lean;
    const pivot=offset(c,c.yaw,side*board*(m.width*.5+.289),-.289,(finch?1.46:1.319)-board*.293);
    const garage=clamp((13.43-c.z)*.89)*clamp((5.3-Math.abs(c.x-10.9))*.851)*clamp((c.z+7.74)*.7);
    const length=mix(finch?4.524:6.256-1.442*garage,finch?2.876:3.362,board);
    const angle=clamp(.361-.177*garage-this.pitch-c.pitch*.839,.064,1.136);
    const ideal=offset(pivot,yaw,0,-Math.cos(angle)*length,Math.sin(angle)*length);
    const along=g.world.sight(pivot,ideal,.134,c.id);
    const target=clamp(along-.026)*length;
    if(!this.camDistance||target<this.camDistance)this.camDistance=target;
    else this.camDistance=damp(this.camDistance,target,8.546,dt);
    this.closeView=!this.step&&this.camDistance<(this.closeView?m.length*.765:m.length*.51);
    if((this.first||this.closeView)&&!this.step){
      const head=seatPoint(m,this.index);
      head.y+=1.197;head.z-=.014;
      const pos=shellPoint(c,head);
      return {pos,yaw:wrap(c.yaw+this.orbit),pitch:clamp(this.pitch-(finch?.261:.228)+tilt,-1,1),roll:roll*(finch?.42:.69),fov:78+2.35*ratio,smooth:216};
    }
    const position=offset(pivot,yaw,0,-Math.cos(angle)*this.camDistance,Math.sin(angle)*this.camDistance);
    return {pos:position,yaw,pitch:clamp(.101-angle-board*.12,-1.11,.26),roll:roll*.16*g.opt.shake,fov:64.3+ratio*5.8,smooth:step?18:41};
  }
  render(dt){
    const g=this.g,c=this.c;
    const mirror=this.first&&!g.opt.power&&g.opt.render!=='low'&&c.type!=='finch'&&!this.step&&Math.abs(this.orbit)<.73&&Math.abs(this.pitch)<.386;
    const {plan,placed}=g.ui.surface;
    if(mirror&&(this.lastPlan!==plan||this.lastTimed!==this.timed)){
      this.lastPlan=plan;this.lastTimed=this.timed;
      this.slot=mirrorSlot(plan,placed,this.timed);
    }
    if(!mirror||!this.slot){if(this.mirror)this.mirror.visible=false;return;}
    if(!this.mirror){
      this.target=new T.WebGLRenderTarget(192,56);
      this.target.texture.repeat.x=-1;this.target.texture.offset.x=1;
      this.rear=new T.PerspectiveCamera(32,192/56,.075,124);
      const geometry=new T.PlaneGeometry(1,1),material=new T.MeshBasicMaterial({map:this.target.texture,depthWrite:false,depthTest:false,fog:false});
      this.mirror=new T.Mesh(geometry,material);
      this.mirror.renderOrder=310;g.world.dynamic.add(this.mirror);
    }
    const screen=this.mirror,cam=g.camera,r=g.renderer;
    if(!(this.nextMirror>g.elapsed)){
      this.nextMirror=g.elapsed+.117;
      const rear=this.rear;
      rear.position.copy(offset(c,c.yaw,0,-this.model.length*.5-.137,1.238));
      rear.rotation.set(-.105-c.pitch,Math.PI-c.yaw,0,'YXZ');rear.updateMatrixWorld(true);
      const old=r.getRenderTarget(),shadow=r.shadowMap.needsUpdate;
      screen.visible=false;r.shadowMap.needsUpdate=false;
      r.setRenderTarget(this.target);r.clear();r.render(g.world.scene,rear);r.setRenderTarget(old);r.shadowMap.needsUpdate=shadow;
    }
    screen.visible=true;
    placeMirror(screen,cam,this.slot,plan.width,plan.height);
  }
  hud(){
    const g=this.g,c=this.c,m=this.model,racing=this.race.racer(c),lobby=racing&&this.race.run?.state==='grid';
    const speed=Math.round(Math.abs(c.v)*3.6),gear=this.reverse||c.gear<0?'R':c.type==='finch'?'D':c.gear;
    const stopped=parked(c),step=this.step,open=this.fleet.world?.garage.open;
    const info='<div class="pill drive-speed">'+icon('steer')+'<b>'+speed+'</b> km/h <strong>'+gear+'</strong></div>';
    const seat=step?step.t>1?'Changing sides':step.out?'Stepping out':'Getting in':this.driver?'':'Passenger';
    const items=[];
    if(this.driver&&!step){
      items.push(action('main',this.reverse?'Reverse':'Gas',this.reverse?'down':'up','major',true),action('second','Brake','brake'),action('alt','Slide','slide'));
      items.push(action('extra',this.reverse?'Drive':'Rev',this.reverse?'up':'down'),action('tool',m.seats===1?'Bell':'Horn','horn'));
      if(racing&&!lobby)items.push(action('drop','Recover','rotate'));
      else if(stopped)items.push(action('toggle','Race','flag'));
      if(!g.net.guest&&dist(c,{x:10.9,z:6})<7.23)items.push(action('book',open?'Shut':'Door','home'));
    }else if(!step&&!c.driver)items.push(action('drop','Recover','rotate'));
    const guide=this.driver&&!step&&g.elapsed-this.started<6.983?'Stick steers · Pull back to brake':'';
    const race=this.race.hud(c);this.timed=!!race.center;
    return {mode:'ride',info,balance:false,items,reticle:false,icon:this.driver&&racing?'flag':'use',title:step?'':this.driver&&racing?lobby?'Grid':'Race':stopped?'Step out':'',
      hint:seat||guide||'',...race};
  }
  finish(){
    const g=this.g;
    this.race.clear();
    if(this.mirror){
      this.mirror.removeFromParent();this.mirror.geometry.dispose();this.mirror.material.dispose();this.target.dispose();
    }
    g.sound.hum('drive',50,0);g.sound.hum('rolling',50,0,true);g.sound.play('door',.634,1.069);
    g.cameraMode=this.remember.mode;g.third=this.remember.third;g.orbit=g.p.yaw;
    if(!g.net.guest&&this.fleet.occupied(g.s.id))this.fleet.release(g.s.id);
  }
}
