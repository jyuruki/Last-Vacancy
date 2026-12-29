import {clamp} from './math.js';

const keys={KeyE:'use',KeyF:'main',KeyR:'second',KeyQ:'alt',KeyC:'view',KeyM:'map',Tab:'list',
  KeyV:'extra',KeyX:'tool',KeyT:'toggle',KeyG:'drop',KeyH:'horn',KeyB:'book',KeyN:'net',
  Space:'jump',KeyZ:'crouch',KeyI:'inspect',KeyL:'lock',Escape:'menu',KeyP:'pause',KeyY:'wave'};
export const keyLabel={use:'E',main:'F',second:'R',alt:'Q',view:'C',map:'M',list:'Tab',extra:'V',tool:'X',toggle:'T',drop:'G',horn:'H',book:'B',net:'N',jump:'␣',crouch:'Z',inspect:'I',lock:'L',menu:'Esc',wave:'Y'};
function palm(e){
  if(e.pointerType!=='touch')return false;
  const long=Math.max(e.width,e.height),short=Math.min(e.width,e.height);
  return short>86||long>112&&short>36;
}
const now=e=>Number.isFinite(e.timeStamp)&&Math.abs(e.timeStamp-performance.now())<1e6?e.timeStamp:performance.now();
export function thumb(dx,dy,radius){
  const len=Math.hypot(dx,dy),mag=clamp((len/radius-.09)/.91),scale=mag/(len||1);
  return {x:dx*scale,y:-dy*scale,extended:len>radius*1.16};
}
export class Input{
  constructor(game,layer){
    this.g=game;this.layer=layer;
    this.pointers=new Map();this.keys=new Set();this.held=new Map();this.turnX=0;this.turnY=0;
    this.touch=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
    this.stick={x:0,y:0,extended:false};this.pad=layer.querySelector('#stick');this.knob=this.pad.firstElementChild;
    this.configuring=false;this.lastTap=null;
    const bind=(target,ev,fn)=>target.addEventListener(ev,fn,{passive:false});
    bind(layer,'pointerdown',e=>this.down(e));bind(layer,'pointermove',e=>this.move(e));
    bind(layer,'pointerup',e=>this.up(e,false));
    for(const name of ['pointercancel','lostpointercapture'])bind(layer,name,e=>this.up(e,true));
    // WebKit handles sustained presses separately from Pointer Events.
    // Consume only the native gesture on the game surface. Buttons and
    // movement still use pointer capture. Sheets scroll and accept paste.
    const cancelNative=e=>{if(e.cancelable)e.preventDefault();};
    for(const name of ['touchstart','touchmove','gesturestart','gesturechange']){
      layer.addEventListener(name,cancelNative,{capture:true,passive:false});
    }
    for(const name of ['contextmenu','dragstart','selectstart'])document.addEventListener(name,e=>{
      if(!e.target.closest?.('input:not([type=range]):not([type=color]),textarea,select,[contenteditable=true]'))cancelNative(e);
    },{capture:true,passive:false});
    bind(window,'keydown',e=>this.key(e,true));bind(window,'keyup',e=>this.key(e,false));
    bind(window,'blur',()=>this.reset());
    bind(window,'orientationchange',()=>this.reset());
    bind(window,'resize',()=>this.reset());
    bind(document,'mousemove',e=>{if(document.pointerLockElement===this.layer&&!game.panel)this.look(e.movementX,e.movementY);});
    bind(document,'pointerlockchange',()=>this.reset());
    // A press can open a sheet beneath the finger. Suppress that pointer's
    // synthetic click even when the HUD became hidden before pointerup.
    const origins=new Map();let lastHUD=false;
    document.addEventListener('pointerdown',e=>{
      lastHUD=this.g.suspended||layer.contains(e.target);
      origins.set(e.pointerId,lastHUD);
      if(origins.size>32)origins.delete(origins.keys().next().value);
    },true);
    document.addEventListener('click',e=>{
      const hud=origins.get(e.pointerId)??lastHUD;
      origins.delete(e.pointerId);
      if(this.g.suspended||hud&&e.detail>0){e.preventDefault();e.stopImmediatePropagation();}
    },true);
    bind(document,'pointerdown',e=>{
      if(this.g.suspended)return;
      this.g.sound.unlock();
      if(e.pointerType==='touch'&&!this.touch){this.touch=true;this.g.ui.touchMode(true);}
    });
    bind(layer,'wheel',e=>{
      if(this.g.suspended||this.g.panel)return;
      e.preventDefault();this.g.scroll?.(Math.sign(e.deltaY));
    });
  }
  key(e,down){
    const k=e.code;
    if(!down){
      this.keys.delete(k);
      // Possession, stance and modifiers can all change a binding between
      // keydown and keyup. Lift whichever action actually owns this key.
      for(const [action,h] of this.held)if(h.source==='k'+k){
        e.preventDefault();this.release(action,h.source,now(e),false);return;
      }
    }
    if(this.g.suspended)return;
    if(e.target?.closest?.('input,textarea,select,[contenteditable]')||e.metaKey||e.ctrlKey||e.altKey)return;
    if(this.g.panel&&k!=='Escape'&&!this.g.panel.key)return;
    if(down&&e.repeat)return;
    if(this.g.panel?.key?.(e,down)){e.preventDefault();return;}
    if(down){this.keys.add(k);this.g.sound.unlock();}
    let action=keys[k]||(/^Digit[1-9]$/.test(k)?'slot'+k.slice(-1):null);
    action=this.g.keyMap?.(k)||action;
    if(down&&k==='KeyO'&&!this.g.panel){
      try{this.layer.requestPointerLock?.()?.catch?.(()=>{});}catch{}
    }
    if(action){
      e.preventDefault();
      if(down)this.press(action,'k'+k,now(e));
    }
    if(k.startsWith('Arrow'))e.preventDefault();
  }
  press(action,source,at){
    if(this.g.suspended||!action||this.held.has(action))return false;
    // Pointer events can arrive between simulation steps. Fire and ADS
    // must see the last drag with the sensitivity of the previous stance.
    const activity=this.g.activity;
    if(activity?.directAim&&(this.turnX||this.turnY))activity.look(this.takeLook(),0);
    this.held.set(action,{source,at});
    this.g.action(action,'down',at,0);
    return true;
  }
  release(action,source,at,cancel){
    const h=this.held.get(action);
    if(!h||h.source!==source)return;
    this.held.delete(action);
    this.g.action(action,cancel?'cancel':'up',at,Math.max(0,(at-h.at)*.001));
  }
  down(e){
    if(this.g.suspended||this.g.panel||this.pointers.has(e.pointerId)||palm(e))return;
    e.preventDefault();
    const id=e.pointerId,button=e.target.closest('[data-action]'),mouse=e.pointerType==='mouse';
    const p={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,at:now(e),max:0,button,mouse};
    const left=p.x<innerWidth*(this.g.opt.southpaw?.55:.45);
    if(button){
      p.type=this.configuring?'adjust':'button';p.action=button.dataset.action;
      if(this.configuring&&(this.pointers.size||!this.g.ui.surface.begin(button)))return;
    }else if(this.configuring)return;
    else if(this.g.activity?.surface&&this.g.pointer?.('down',p,e))p.type='work';
    else if(!mouse&&!this.g.activity?.noStick&&left!==!!this.g.opt.southpaw){
      if(this.stickID!=null)return;
      p.type='stick';this.stickID=id;
      this.pad.classList.add('active');this.pad.style.left=p.x+'px';this.pad.style.top=p.y+'px';
    }else if(mouse&&this.g.mouseButton?.(e.button)){
      p.type='button';p.action=this.g.mouseButton(e.button);p.aim=true;
    }else if(this.lookID==null){
      this.lookID=id;p.type='look';
      if(this.g.pointer?.('down',p,e))p.type='work';
    }else return;
    // A second contact must not rotate the camera or clear the first finger’s feedback.
    if(p.type==='button'&&this.held.has(p.action))return;
    this.pointers.set(id,p);
    if(!document.pointerLockElement)try{this.layer.setPointerCapture(id);}catch{}
    if(p.type==='button'){
      p.aim=p.aim||button?.dataset.aim==='1';
      button?.classList.add('pressed');this.press(p.action,id,p.at);
    }
  }
  move(e){
    const p=this.pointers.get(e.pointerId);
    if(!p)return;
    if(palm(e)){this.up(e,true);return;}
    e.preventDefault();
    const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;p.x=x;p.y=y;
    p.max=Math.max(p.max,Math.hypot(x-p.x0,y-p.y0));
    if(p.type==='stick'){
      const r=Math.min(53,innerHeight*.125),len=Math.hypot(x-p.x0,y-p.y0);
      const n=Math.min(1,r/(len||1));
      this.stick=thumb(x-p.x0,y-p.y0,r);this.knob.style.translate=((x-p.x0)*n)+'px '+((y-p.y0)*n)+'px';
      if(len>r*1.75){
        p.x0=x-(x-p.x0)*r*1.75/len;p.y0=y-(y-p.y0)*r*1.75/len;
        this.pad.style.left=p.x0+'px';this.pad.style.top=p.y0+'px';
      }
    }else if(p.type==='adjust'){
      this.g.ui.surface.move(x-p.x0,y-p.y0);
    }else if(p.type==='work')this.g.pointer?.('move',p,e);
    else if((p.type==='look'||p.aim)&&!document.pointerLockElement&&p.max>2){
      if(p.aim)this.g.activity?.aimMove?.(p,now(e));
      this.look(dx,dy);
    }
  }
  look(dx,dy){
    if(this.g.suspended||this.g.panel||this.configuring)return;
    const s=this.g.opt.sense*2.35/Math.max(290,Math.min(620,innerHeight));
    this.turnX+=dx*s;this.turnY+=dy*s*(this.g.opt.invert?1:-1);
  }
  up(e,cancel){
    cancel=cancel||palm(e);
    const id=e.pointerId,p=this.pointers.get(id);
    if(!p)return;
    // On a busy frame the aiming thumb may have one last position only
    // on pointerup. Deliver it before the shot or cast, exactly once.
    const activity=this.g.activity;
    const finalAim=p.aim&&(activity?.court||activity?.aimMove)||activity?.directAim&&(p.aim||p.type==='look');
    const buttonAim=p.type==='button'&&activity?.buttonLift&&this.held.get(p.action)?.source===id;
    if(!cancel&&(finalAim||buttonAim||p.finalPoint)&&!document.pointerLockElement&&
      Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&(e.clientX!==p.x||e.clientY!==p.y))this.move(e);
    if(!cancel&&buttonAim)activity.buttonLift(p);
    this.pointers.delete(id);
    if(id===this.stickID)this.resetStick();
    if(id===this.lookID)this.lookID=null;
    if(p.type==='adjust'){this.g.ui.surface.finish(cancel);return;}
    if(p.type==='button'){
      p.button?.classList.remove('pressed');this.release(p.action,id,now(e),cancel);
    }else if(p.type==='work')this.g.pointer?.(cancel?'cancel':'up',p,e);
    else if(p.type==='look'&&!cancel&&p.max<10&&now(e)-p.at<270){
      const last=this.lastTap;
      const dbl=last&&now(e)-last.at<320&&Math.hypot(last.x-p.x,last.y-p.y)<42;
      this.lastTap=dbl?null:p;this.g.tap?.(p.x,p.y,!!dbl);
    }
  }
  resetStick(){
    this.stickID=null;this.stick={x:0,y:0,extended:false};
    this.knob.style.translate='';this.pad.style.left='';this.pad.style.top='';this.pad.classList.remove('active');
  }
  reset(travel=false){
    this.g.activity?.inputReset?.();
    const previous=[...this.held.entries()];this.held.clear();
    if(travel){
      for(const k of this.keys)if(!/^(Key[WASD]|Arrow(Up|Down|Left|Right)|ShiftLeft|ShiftRight)$/.test(k))this.keys.delete(k);
    }else this.keys.clear();
    for(const [id,p] of this.pointers){
      if(travel&&(p.type==='stick'||p.type==='look')){
        // A touch which crossed a world boundary cannot also be a tap.
        p.max=Math.max(11,p.max);continue;
      }
      this.pointers.delete(id);
      p.button?.classList.remove('pressed');
      if(p.type==='adjust')this.g.ui.surface.finish(true);
      if(p.type==='work')this.g.pointer?.('cancel',p,null);
    }
    if(!travel||!this.pointers.has(this.stickID))this.resetStick();
    if(!travel||!this.pointers.has(this.lookID))this.lookID=null;
    this.lastTap=null;this.turnX=0;this.turnY=0;
    const time=performance.now();
    for(const [name,h] of previous)this.g.action(name,'cancel',time,Math.max(0,(time-h.at)*.001));
  }
  takeLook(){
    const dx=this.turnX,dy=this.turnY;
    this.turnX=0;this.turnY=0;
    return {dx,dy};
  }
  movement(){
    const down=k=>+this.keys.has(k);
    const x=this.stick.x+down('KeyD')-down('KeyA'),y=this.stick.y+down('KeyW')-down('KeyS');
    const mag=Math.max(1,Math.hypot(x,y));
    return {x:x/mag,y:y/mag};
  }
  sample(dt){
    const down=k=>+this.keys.has(k);
    const {x,y}=this.movement();
    const dx=this.turnX+(down('ArrowRight')-down('ArrowLeft'))*dt*2.35;
    const dy=this.turnY+(down('ArrowUp')-down('ArrowDown'))*dt*1.7;
    this.turnX=0;this.turnY=0;
    return {x,y,dx,dy,sprint:!!(down('ShiftLeft')||down('ShiftRight')||this.stick.extended&&this.g.opt.sprint||this.g.sprint),held:this.held};
  }
}
