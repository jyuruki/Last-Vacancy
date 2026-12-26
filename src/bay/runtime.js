import * as T from 'three';
import './bay.css';
import {clamp,dist,damp,mix,wrap,offset,forward,clone,id,esc,money,clock,within} from './math.js';
import {Household,level,recordCash,addParts,DEFAULTS} from './save.js';
import {Interface,action,icon,button,row,grid,el,line,title,bodyText,tabs,slider} from './interface.js';
import {Input} from './input.js';
import {AudioBay} from './sound.js';
import {Person} from './people.js';
import {makeTown} from './town.js';
import {foyer,Travel} from './journey.js';
import {EYE,inFrame} from './space.js';
import {group,box,bake,dispose,v3} from './kit.js';
import {district,place} from './geography.js';
import {homeSpawn} from './plan.js';
import {manageItem} from './home.js';

const STEP=1/60,FOV=70;
export class Bay{
  constructor(store,lab=false){
    this.store=store;this.s=store.data;this.opt=store.settings;this.lab=lab;
    this.ui=new Interface(this);this.sound=new AudioBay(this);this.input=new Input(this,this.ui.hud);this.ui.touchMode(this.input.touch);
    this.renderer=new T.WebGLRenderer({canvas:this.ui.bay,alpha:false,antialias:!this.opt.power,powerPreference:'high-performance',preserveDrawingBuffer:false});
    this.fixedSurface=/AppleWebKit/i.test(navigator.userAgent)&&(!/(Chrome|Chromium|Edg)\//.test(navigator.userAgent)||/iP(hone|ad|od)/.test(navigator.userAgent));
    const r=this.renderer;r.outputColorSpace=T.SRGBColorSpace;r.setPixelRatio(1);r.shadowMap.type=T.PCFShadowMap;
    r.shadowMap.enabled=!this.opt.power&&this.opt.render!=='low';r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;
    this.camera=new T.PerspectiveCamera(FOV,1,.032,480);this.camera.rotation.order='YXZ';
    this.travel=new Travel(this);this.factories={town:makeTown,foyer};
    this.systems=[];this.p={...homeSpawn,vx:0,vz:0,vy:0,air:false,phase:0,walk:0,eye:EYE,wave:0,reach:0};
    this.elapsed=0;this.frame=0;this.focus=null;this.lastStamp=0;this.acc=0;this.autoScale=1;
    this.third=false;this.headYaw=0;this.camReset=true;this.cameraMode=0;this.foot=0;this.scoreTime=0;
    this.stats={fps:0,calls:0,triangles:0,frame:[],steps:0};this.performanceTime=0;this.refresh=0;
    this.nextSave=0;this.nextSound=0;this.lastDistrict='';this.lookDelay=0;this.nextShadow=0;
    this.pointer=(phase,p,e)=>this.activity?.pointer?.(phase,p,e);
    this.scroll=delta=>this.activity?.scroll?.(delta);
    this.mouseButton=n=>this.activity?.mouseButton?.(n);
    this.keyMap=k=>this.activity?.keyMap?.(k);
    this.tap=(x,y,dbl)=>this.activity?.tap?.(x,y,dbl);
    this.onFrame=t=>{this.raf=requestAnimationFrame(this.onFrame);this.frameAt(t);};
    this.bind();this.resize();
  }
  bind(){
    window.addEventListener('resize',()=>this.resize());
    window.visualViewport?.addEventListener('resize',()=>this.resize());
    const hide=()=>{
      this.lastStamp=0;this.acc=0;this.input.reset();this.sound.pause();this.net?.suspend();
      this.activity?.suspend?.();this.panel?.suspend?.();this.save();
    };
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)hide();
      else{this.lastStamp=0;this.camReset=true;this.resize();this.net?.resume();this.input.reset();this.sound.unlock();}
    });
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',()=>{this.resize();this.lastStamp=0;this.input.reset();});
    this.ui.bay.addEventListener('webglcontextlost',e=>{e.preventDefault();this.contextLost=true;hide();this.tell('Graphics paused. Restoring…',8);});
    this.ui.bay.addEventListener('webglcontextrestored',()=>{this.contextLost=false;this.lastStamp=0;this.camReset=true;this.renderer.shadowMap.needsUpdate=true;this.resize();if(!document.hidden)this.net?.resume();this.tell('Graphics restored');});
  }
  resize(){
    const width=Math.max(1,innerWidth),height=Math.max(1,innerHeight),c=this.camera;
    c.aspect=width/height;c.updateProjectionMatrix();
    const fixed={low:.72,high:1.5}[this.opt.render];
    const scale=this.opt.power?.76:fixed??this.autoScale*Math.min(1.65,devicePixelRatio);
    const pixels=this.opt.power?420000:this.opt.render==='high'?2140000:1280000;
    const ratio=Math.min(scale,Math.sqrt(pixels/(width*height)));
    const pxW=Math.floor(width*ratio),pxH=Math.floor(height*ratio);
    const canvas=this.ui.bay;
    if(this.fixedSurface){
      // Some WebKit compositors lose a live WebGL layer on a backing-store
      // resize even while readPixels keeps returning a correct image. Size
      // it once, then scale the bottom-left viewport inside the clipped app.
      if(!this.surfaceReady){
        const long=Math.max(width,height),short=Math.min(width,height);
        const dpr=Math.min(1.65,devicePixelRatio,Math.sqrt(1280000/(long*short)));
        this.renderer.setSize(Math.ceil(long*dpr),Math.ceil(short*dpr),false);
        this.surfaceReady=true;canvas.style.top='auto';canvas.style.right='auto';
      }
      this.viewWidth=Math.max(1,Math.min(pxW,canvas.width));
      this.viewHeight=Math.max(1,Math.min(pxH,canvas.height));
      this.renderer.setViewport(0,0,this.viewWidth,this.viewHeight);
      canvas.style.width=width*canvas.width/this.viewWidth+'px';
      canvas.style.height=height*canvas.height/this.viewHeight+'px';
    }else{
      if(canvas.width!==pxW||canvas.height!==pxH)this.renderer.setSize(pxW,pxH,false);
      this.viewWidth=pxW;this.viewHeight=pxH;
    }
    this.renderer.shadowMap.enabled=!this.opt.power&&this.opt.render!=='low'&&this.autoScale>.74;
    this.renderer.shadowMap.needsUpdate=true;this.ui.apply();this.panel?.resize?.();
  }
  async start(){
    await Promise.race([Promise.all([document.fonts.load('800 16px Bay'),document.fonts.load('640 18px Headland')]),new Promise(ok=>setTimeout(ok,850))]);
    if(this.lab)window.bay=this;
    if(this.store.blocked){this.recoverScreen();return;}
    for(const sys of this.systems)sys.start?.();
    const start=await this.travel.space('town');
    this.change(start,{...start.spawn});this.nextSave=14;
    document.querySelector('#startup-shell')?.remove();
    if(this.opt.intro){
      const hint=this.input.touch?'Walk with your left thumb. Drag right to look.':'WASD to walk · Drag to look · E to use';
      this.ui.intro.innerHTML='<span class="welcome">Briar Bay</span><span class="pill">'+hint+'<br>Front door to High Street · Back door to the unknown</span>';
      this.welcomeUntil=8.5;
    }
    if(this.store.recovered)this.tell('Recovered the previous save',4);
    this.onFrame(performance.now());
    for(const sys of this.systems)sys.loaded?.();
  }
  buildWorld(id){const build=this.factories[id];if(!build)throw Error('Unknown area '+id);return build(this,id);}
  extendTown(w){for(const s of this.systems)s.town?.(w);}
  shopInside(w,l,p){return this.systems.some(s=>s.interior?.(w,l,p));}
  prepareDoor(d){return this.travel.prepare(d);}
  homeData(){return this.net?.guest&&this.net.shared?.home||this.s.home;}
  people(space=this.world?.id){return [...(this.world?.id===space?[this.p]:[]),...(this.net?.people?.(space)||[])];}
  clock(){return this.net?.guest&&this.net.shared?this.net.shared.time:this.s.time;}
  districtOf(pos){return district(pos);}
  district(){return this.activity?.district?.()||district(this.p);}
  tell(text,time,type){this.ui.message(text,time,type);}
  save(){if(!this.store.blocked)return this.store.save();}
  spend(cost,why){
    if(cost<0||!recordCash(this.s,-cost,why)){this.tell('Need '+money(cost-this.s.cash)+' more',2,'warn');return false;}
    this.sound.play('coin',.8,.77);return true;
  }
  reward(key,amount,why,xp=0,parts=null,extra=null){
    const already=Object.hasOwn(this.s.receipts,key);
    const result=this.store.reward(key,p=>{
      if(extra&&extra(p)===false)return false;
      if(!recordCash(p,amount,why))return false;
      p.xp+=xp;if(parts)addParts(p,parts);
    });
    if(!already&&Object.hasOwn(this.s.receipts,key)){
      this.sound.play('coin');this.sound.vibrate(15);
      this.tell((amount?'+'+money(amount)+'   ':'')+why+(xp?'  ·  +'+xp+' XP':''),2.4,'reward');
    }
    return result;
  }
  open(name,o){this.ui.intro.replaceChildren();return this.ui.open(name,o);}
  close(reset=true){
    const p=this.panel;if(!p)return;
    this.panel=null;p.cleanup?.();this.ui.hide();this.refresh=0;
    if(reset)this.input.reset();
  }
  back(){if(!this.panel)return;const cb=this.panel.back;if(this.panel.lock&&!cb)return;this.close();cb?.();this.sound.play('button',.45,.72);}
  confirm(name,detail,accept,ok='Confirm',cancel=null,danger=false){
    const p=this.open(name,{back:cancel||(()=>{})});
    p.body.append(bodyText(detail));p.footer.append(button('Cancel',()=>this.back()),button(ok,()=>{this.close();accept();},danger?'danger':'primary'));
  }
  doorAction(d,open,sign){
    if(this.net?.active)return this.net.request('door',{id:d.id,open,sign});
    d.set(open,sign);
  }
  async go(area,opts={}){
    const w=await this.travel.space(area);if(w)this.change(w,{...w.spawn,...opts});
  }
  change(w,pos,door=null){
    const old=this.world;
    this.close();this.endActivity();this.stand(true);this.avatar?.free();
    this.world=w;
    const moving=door?Math.hypot(this.p.vx,this.p.vz):0;
    Object.assign(this.p,{vx:0,vz:0,vy:0,yaw:0,pitch:-.07,phase:0,walk:0,eye:EYE,air:false,seat:null,duck:0,reach:0,wave:0},pos);
    if(door){
      const f=forward(this.p.yaw);this.p.vx=f.x*moving;this.p.vz=f.z*moving;
      const back=w.portals.find(d=>d.portal===old.id);
      if(back){back.open=true;back.preview=true;back.sign=1;back.t=1;back.sync();back.sill.visible=true;this.prepareDoor(back);back.auto=5;back.autoTime=0;}
      door.auto=5;door.autoTime=0;
    }
    this.third=w.id==='bell'||w.id.startsWith('route:');this.cameraMode=this.third?1:0;this.focus=null;this.sprint=false;this.headYaw=0;
    this.makePlayer();this.camReset=true;this.refresh=0;this.renderer.shadowMap.needsUpdate=true;this.sound.muteLoops();
    for(const sys of this.systems)sys.enter?.(w,old,door);
    this.ui.intro.replaceChildren();this.ui.redraw(true);this.net?.announce?.();
  }
  makePlayer(){
    this.avatar?.free();
    const custom=this.world?.outfit?.()||{};
    this.avatar=new Person(this.world.dynamic,custom.body||this.s.body,custom.clothes||this.s.clothes,custom.kind||'town',custom.options);
    this.avatar.place(this.p);this.world.equip?.(this.avatar);this.renderer.shadowMap.needsUpdate=true;
  }
  begin(activity){
    this.endActivity();this.stand();this.close();if(!activity.preserveMovement)this.input.reset();this.activity=activity;
    this.focus=null;this.refresh=0;this.ui.intro.replaceChildren();activity.start?.();
  }
  endActivity(){
    const a=this.activity;if(!a)return;
    this.activity=null;this.input.reset();a.finish?.();this.p.eye=EYE;this.avatar&&(this.avatar.root.visible=true);this.refresh=0;
  }
  sit(key,x,y,z,yaw){
    if(this.seated)return;
    if(this.people().some(p=>p.seat===key))return this.tell('This seat is taken');
    if(this.net?.active&&!this.net.claimed?.('seat:'+key))return this.net.claim('seat:'+key,()=>this.sit(key,x,y,z,yaw));
    this.seated={key,home:{x:this.p.x,y:this.p.y,z:this.p.z},yaw,started:this.elapsed};
    Object.assign(this.p,{x,y,z,yaw,pitch:-.087,eye:1.244,vx:0,vz:0,seat:key});
    this.sound.play('slap',.36);this.focus=null;
  }
  stand(force=false){
    if(!this.seated)return;
    const key=this.seated.key,home=this.seated.home;
    const spots=[home,...Array.from({length:12},(_,i)=>offset(this.p,this.seated.yaw+i*Math.PI/6,0,1.11))];
    const spot=spots.find(p=>this.world.safe(p));
    if(!spot&&!force)return this.tell('Make room beside the seat');
    Object.assign(this.p,spot||home,{seat:null,eye:EYE});this.net?.release?.('seat:'+key);this.seated=null;this.focus=null;
  }
  trigger(key){const at=performance.now();this.action(key,'down',at,0);this.action(key,'up',at+10,.01);}
  action(key,phase,at,held){
    if(!this.world)return;
    if(this.panel){if(phase==='down'&&key==='menu')this.back();return;}
    if(this.input.configuring){if(phase==='down'&&key==='menu')this.adjustControls(false);return;}
    if(this.activity?.act?.(key,phase,at,held)===true){this.refresh=0;return;}
    if(phase!=='down')return;
    this.ui.intro.replaceChildren();
    this.refresh=0;
    if(key==='menu'||key==='pause')return this.menu();
    if(key==='map')return this.map?.();
    if(key==='view'){
      this.cameraMode=(this.cameraMode+1)%(this.activity?.noOrbit?2:3);
      this.third=this.cameraMode!==0;this.orbit=this.p.yaw;
      if(this.cameraMode===2)this.tell('Orbit · Drag to look around',1.4);
      return;
    }
    if(key==='wave'){this.p.wave=1.74;return;}
    if(key==='sprint'){this.sprint=!this.sprint;return;}
    if(key==='use'&&!this.activity?.blockUse){
      if(this.seated)return this.stand();
      const o=this.world.target(this.p,this.focus);
      if(o&&o===this.focus){this.p.reach=.36;this.sound.vibrate(8);o.use();}
      else if(o){this.focus=o;}
    }
    if(key==='tool'&&this.focus?.edit&&!this.activity)manageItem(this,this.focus.edit);
    if(key==='jump'&&!this.p.air&&!this.seated&&!this.activity?.lockMove){this.p.vy=4.26;this.p.air=true;}
    if(key==='bag'||key==='list')this.inventory?.();
    for(const sys of this.systems)sys.action?.(key);
  }
  hud(){
    const focus=this.seated?null:this.focus;
    const text=typeof focus?.title==='function'?focus.title():focus?.title;
    const base={title:this.seated?'Stand up':text,sub:typeof focus?.sub==='function'?focus.sub():focus?.sub,
      items:this.seated?[]:focus?.edit?[action('tool','Arrange','gear')]:[],balance:['town','motel'].includes(this.world.id)};
    const extra=this.activity?.hud?.(base)||this.world.hud?.(base);
    if(!this.activity){
      if(this.s.parcels.length||this.cart?.length)base.items.push(action('bag','Bag','bag'));
      if(!this.opt.sprint&&this.world.id==='town')base.items.push(action('sprint',this.sprint?'Walk':'Run','sprint'));
      if(this.net?.active)base.items.push(action('wave','Wave','use'));
      for(const sys of this.systems)sys.hud?.(base);
    }
    return {...base,...extra};
  }
  floorPoint(x,y,ground=0){
    const dir=v3(x/innerWidth*2-1,1-2*y/innerHeight,.5).unproject(this.camera).sub(this.camera.position).normalize();
    if(dir.y>=-.016)return null;
    return this.camera.position.clone().addScaledVector(dir,(ground-this.camera.position.y)/dir.y);
  }
  frameAt(stamp){
    if(this.contextLost||document.hidden||!this.world)return;
    const cap=this.opt.power?30:+this.opt.fps||60;
    if(this.lastStamp&&stamp-this.lastStamp<1000/cap-1.7)return;
    const ms=this.lastStamp?stamp-this.lastStamp:16.67;this.lastStamp=stamp;
    if(this.needResize){this.needResize=false;this.resize();}
    const dt=Math.min(.0833,ms*.001);this.frame++;
    const live=this.net?.active||!this.panel||this.panel.live||!this.panel.pause;
    if(live){
      this.acc=Math.min(.092,this.acc+dt);
      let count=0;
      while(this.acc>=STEP&&count++<5){this.step(STEP);this.acc-=STEP;}
    }
    this.panel?.tick?.(dt,stamp);
    this.draw(dt);
    if(!this.panel&&this.elapsed>=this.refresh){this.ui.redraw();this.refresh=this.elapsed+.0625;}
    if(this.elapsed>=this.welcomeUntil&&this.ui.intro.firstChild)this.ui.intro.replaceChildren();
    if(this.elapsed>this.nextSave){this.save();this.nextSave=this.elapsed+16;}
    if(ms<400&&ms>3){
      const stats=this.stats;stats.frame.push(ms);
      if(stats.frame.length>=40){
        const cost=stats.frame.reduce((a,b)=>a+b)/stats.frame.length;
        stats.fps=Math.round(1000/cost);stats.ms=cost;stats.frame.length=0;
        if(this.opt.render==='adaptive'&&!this.opt.power){
          const target=1000/cap,scale=clamp(this.autoScale+(cost>target*1.23?-.115:cost<target*1.06?.027:0),.59,1.12);
          if(Math.abs(scale-this.autoScale)>.012){this.autoScale=scale;this.needResize=true;}
        }
      }
    }
  }
  step(dt){
    this.stats.steps++;this.elapsed+=dt;
    const p=this.p,g=this,world=this.world,activity=this.activity;
    const u=this.panel||this.input.configuring?{x:0,y:0,dx:0,dy:0,sprint:false,held:new Map()}:this.input.sample(dt);
    const prev={x:p.x,y:p.y,z:p.z};
    if(!this.net?.guest&&!this.suspendTown?.()&&world.id==='town')this.s.time+=dt;
    if(!activity?.look?.(u,dt)){
      if(this.cameraMode===2){this.orbit=wrap(this.orbit+u.dx);}
      else p.yaw=wrap(p.yaw+u.dx*(activity?.sensitivity??1));
      p.pitch=clamp(p.pitch+u.dy*(activity?.sensitivity??1),-1.382,1.25);
    }
    if(this.seated){
      p.yaw=this.seated.yaw+clamp(wrap(p.yaw-this.seated.yaw),-1.24,1.24);
      if(this.elapsed-this.seated.started>.28&&Math.hypot(u.x,u.y)>.36)this.stand();
    }
    if(!this.seated&&!activity?.lockMove&&!activity?.move?.(dt,u))this.walk(dt,u);
    p.wave=Math.max(0,p.wave-dt);p.reach=Math.max(0,p.reach-dt);
    if(!this.panel||this.net?.active||this.panel.live)activity?.tick?.(dt,u);
    for(const sys of this.systems)sys.tick?.(dt,u);
    this.net?.tick?.(dt);
    this.world.tick(dt,this.activity?.eye||p);
    if(!this.panel&&!this.seated&&!this.activity?.blockFocus)this.focus=this.world.target(p,this.focus);
    else this.focus=null;
    if(world===this.world)this.travel.check(dt,prev);
    if(this.elapsed>=this.nextSound){
      this.nextSound=this.elapsed+.2;
      const outdoor=world.id==='town'&&Math.abs(p.z)>6;
      this.sound.hum('wind',outdoor?426:157,world.id==='foyer'?.029:outdoor?.064:.015,true);
    }
  }
  walk(dt,u){
    const p=this.p,yaw=p.yaw,side=Math.cos(yaw),f=Math.sin(yaw),a=this.activity;
    const speed=(u.sprint?6.35:3.76)*(a?.pace??1)*(p.duck?.57:1);
    const rate=p.air?5.13:20;
    p.vx=damp(p.vx,(u.x*side+u.y*f)*speed,rate,dt);
    p.vz=damp(p.vz,(u.x*f-u.y*side)*speed,rate,dt);
    const x=p.x,z=p.z;
    if(Math.hypot(p.vx,p.vz)>.004)this.world.move(p,p.vx*dt,p.vz*dt,.306,p.duck?1.193:1.747);
    const ground=this.world.ground(p.x,p.z,p.y);
    if(p.air||p.y-ground>.13){
      p.vy-=13.8*dt;p.y+=p.vy*dt;p.air=true;
      if(p.y<=ground){p.y=ground;p.air=false;p.vy=0;this.sound.play('step');}
    }else p.y=ground;
    if(p.y< -1.88)this.rescue();
    const moved=Math.hypot(p.x-x,p.z-z),rate2=moved/dt;
    p.phase+=moved*(speed>4.5?3.05:3.76);p.walk=damp(p.walk,clamp(rate2/3.67),14,dt);
    this.s.stats.distance+=moved;
    if(moved>.002&&!p.air){
      this.foot+=moved;
      if(this.foot>(speed>4.5?1.711:1.21)){this.sound.play('step',.47,1+Math.random()*.16);this.foot=0;}
    }else if(this.foot>0&&rate2<.18){this.sound.stop('step');this.foot=0;}
  }
  rescue(){
    this.stand(true);this.endActivity();Object.assign(this.p,this.world.spawn,{vx:0,vz:0,vy:0,air:false});this.camReset=true;this.close();this.tell('Back on safe ground');
  }
  draw(dt){
    const p=this.p,a=this.activity,w=this.world,cam=this.camera,rig=this.avatar;
    if(a?.drawScene&&!this.panel?.renderOnly){
      a.drawScene(dt);this.panel?.render?.(dt);return;
    }
    const custom=a?.pose?.()||{};
    const first=!this.third&&!this.panel?.showPlayer;
    const gait={t:this.elapsed,walk:p.walk,phase:p.phase,seat:!!this.seated,pitch:p.pitch,first,wave:p.wave,action:Math.sin(clamp(p.reach/.36)*Math.PI),hands:a?.hands,duck:p.duck,headYaw:this.seated?wrap(this.seated.yaw-p.yaw):0,...custom};
    rig.place(custom.pos||p,custom.yaw??this.seated?.yaw??p.yaw);rig.animate(gait);rig.root.visible=!custom.hide;
    a?.afterPose?.(dt,rig);
    const target=v3(p.x,p.y+p.eye,p.z);let yaw=this.cameraMode===2?this.orbit:p.yaw,pitch=p.pitch;
    const customView=a?.camera?.(dt);
    if(customView){
      target.copy(customView.pos);yaw=customView.yaw;pitch=customView.pitch;
    }else if(this.third){
      const d=this.cameraMode===2?3.16:3.55;
      target.y=p.y+(this.seated?1.171:1.396);
      const aimPitch=clamp(pitch-.237,-1.19,.64);
      const desired=v3(target.x-Math.sin(yaw)*Math.cos(aimPitch)*d,target.y-Math.sin(aimPitch)*d,target.z+Math.cos(yaw)*Math.cos(aimPitch)*d);
      const alpha=w.sight(target,desired,.117,this.seated?.key);
      target.lerp(desired,Math.max(0,alpha-.018));pitch=aimPitch;
      if(alpha<.124)rig.root.visible=false;
    }else{
      const b=clamp(p.walk)*this.opt.shake;
      target.x+=Math.sin(yaw)*.093;target.z-=Math.cos(yaw)*.093;
      target.y+=Math.sin(p.phase*2)*.038*b;
    }
    const fast=this.camReset?1:1-Math.exp(-dt*(customView?.smooth??(this.third?17:42)));
    cam.position.lerp(target,fast);
    cam.rotation.set(pitch,-yaw,customView?.roll||0,'YXZ');
    const fov=customView?.fov||a?.fov||FOV;
    const next=damp(cam.fov,fov,18,dt);
    if(Math.abs(next-cam.fov)>.006){cam.fov=next;cam.updateProjectionMatrix();}
    cam.updateMatrixWorld(true);this.camReset=false;
    a?.render?.(dt);
    for(const sys of this.systems)sys.draw?.(dt);
    w.lighting(cam.position,this.renderer.shadowMap.enabled);
    if(this.renderer.shadowMap.enabled&&this.elapsed>this.nextShadow){
      this.renderer.shadowMap.needsUpdate=true;this.nextShadow=this.elapsed+.149;
    }
    if(this.panel?.renderOnly)return this.panel.render?.(dt);
    this.travel.render();this.mirrorView(w,cam);
    this.renderer.render(w.scene,cam);
    const r=this.renderer.info;this.stats.calls=r.render.calls;this.stats.triangles=r.render.triangles;this.stats.geometries=r.memory.geometries;
    this.panel?.render?.(dt);
  }
  mirrorView(w,cam){
    const m=w.mirror;if(!m||cam.position.z>-.276||dist(cam.position,w.mirrorLocation)>4.69||this.frame%(this.opt.power?6:3)!==0)return;
    const a=w.mirrorLocation;
    if(Math.abs(a.x-cam.position.x)>2.855)return;
    if(!w.mirrorTarget){
      const rt=w.mirrorTarget=new T.WebGLRenderTarget(192,384);
      rt.texture.colorSpace=T.SRGBColorSpace;m.material.color.set(0xffffff);m.material.map=rt.texture;m.material.needsUpdate=true;
      w.cleanup.push(()=>rt.dispose());
    }
    const c=new T.PerspectiveCamera(55,.5,.1,13),r=this.renderer;
    c.position.set(a.x+(cam.position.x-a.x)*.37,1.282,a.z-.058);c.lookAt(this.p.x,.989,this.p.z);
    const visible=this.avatar.head.visible;this.avatar.head.visible=true;m.visible=false;
    r.setRenderTarget(w.mirrorTarget);r.render(w.scene,c);r.setRenderTarget(null);
    this.avatar.head.visible=visible;m.visible=true;
  }
}
