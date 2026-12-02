export class Input {
 constructor(canvas,actions){this.canvas=canvas;this.actions=actions;this.active=false;this.keys=new Set();this.move={x:0,y:0};this.look={x:0,y:0};this.fire=false;this.aim=false;this.sprint=false;this.crouch=false;this.touch=matchMedia('(pointer:coarse)').matches;this.padButtons=[];this.bind();}
 bind(){
  const canvas=this.canvas;
  addEventListener('keydown',e=>{if(!this.active||this.immersive)return;if(['Space','Tab','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();this.keys.add(e.code);if(e.repeat)return;const m={KeyE:'interact',KeyR:'reload',KeyQ:'switch',Digit1:'slot1',Digit2:'slot2',Digit3:'knife',KeyI:'inspect',Space:'jump',Escape:'pause',Tab:'map',KeyM:'map',KeyF:'fullscreen'};if(m[e.code])this.actions[m[e.code]]?.();});
  addEventListener('keyup',e=>this.keys.delete(e.code));
  addEventListener('blur',()=>{this.reset();if(this.active&&!this.immersive)this.actions.pause?.();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.reset();if(this.active&&!this.immersive)this.actions.pause?.();}});
  canvas.addEventListener('pointerdown',e=>{if(!this.active||this.immersive||e.pointerType==='touch')return;e.preventDefault();if(document.pointerLockElement!==canvas){canvas.requestPointerLock?.();return;}if(e.button===0){this.fire=true;this.actions.trigger?.();}if(e.button===2)this.aim=true;});
  addEventListener('pointerup',e=>{if(e.pointerType!=='touch'){if(e.button===0)this.fire=false;if(e.button===2)this.aim=false;}});
  addEventListener('mousemove',e=>{if(this.active&&!this.immersive&&document.pointerLockElement===canvas){this.look.x+=e.movementX;this.look.y+=e.movementY;}});
  canvas.addEventListener('wheel',e=>{if(this.active&&!this.immersive){e.preventDefault();this.actions.switch?.();}},{passive:false});
  document.addEventListener('pointerlockchange',()=>{if(this.active&&!this.immersive&&!this.touch&&!document.pointerLockElement)this.actions.pause?.();});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
 }
 attachTouch(){
  if(this.resetTouch)return;
  const zone=document.querySelector('#look-zone'),stick=document.querySelector('#stick'),knob=document.querySelector('#stick-knob');
  const resets=[];
  const release=(target,id)=>{if(id!==null&&target.hasPointerCapture?.(id))target.releasePointerCapture(id);};
  const endEvents=['pointerup','pointercancel','lostpointercapture'];
  let lp=null,lastX=0,lastY=0,sp=null,originX=0,originY=0;
  const resetLook=()=>{const id=lp;lp=null;release(zone,id);};
  resets.push(resetLook);
  zone.addEventListener('pointerdown',e=>{if(!this.active||lp!==null)return;e.preventDefault();lp=e.pointerId;lastX=e.clientX;lastY=e.clientY;zone.setPointerCapture(lp);});
  zone.addEventListener('pointermove',e=>{if(e.pointerId!==lp||!this.active)return;this.look.x+=(e.clientX-lastX)*1.35;this.look.y+=(e.clientY-lastY)*1.35;lastX=e.clientX;lastY=e.clientY;e.preventDefault();});
  for(const event of endEvents)zone.addEventListener(event,e=>{if(e.pointerId===lp)resetLook();});
  const resetStick=()=>{const id=sp;sp=null;this.move.x=this.move.y=0;knob.style.transform='';release(stick,id);};
  resets.push(resetStick);
  const update=e=>{const dx=e.clientX-originX,dy=e.clientY-originY,len=Math.hypot(dx,dy),limit=42;this.move.x=dx/Math.max(limit,len);this.move.y=-dy/Math.max(limit,len);knob.style.transform=`translate(${this.move.x*limit}px,${-this.move.y*limit}px)`;};
  stick.addEventListener('pointerdown',e=>{if(!this.active||sp!==null)return;e.preventDefault();sp=e.pointerId;const b=stick.getBoundingClientRect();originX=b.left+b.width/2;originY=b.top+b.height/2;stick.setPointerCapture(sp);update(e);});
  stick.addEventListener('pointermove',e=>{if(e.pointerId===sp&&this.active){update(e);e.preventDefault();}});
  for(const event of endEvents)stick.addEventListener(event,e=>{if(e.pointerId===sp)resetStick();});
  document.querySelectorAll('[data-control]').forEach(button=>{
   const name=button.dataset.control;let pointer=null,fx=0,fy=0;
   const resetButton=()=>{const id=pointer;pointer=null;if(name==='fire')this.fire=false;release(button,id);};
   resets.push(resetButton);
   button.addEventListener('pointerdown',e=>{
    if(!this.active||pointer!==null)return;
    e.preventDefault();e.stopPropagation();pointer=e.pointerId;button.setPointerCapture(pointer);
    if(name==='fire'){fx=e.clientX;fy=e.clientY;this.fire=true;this.actions.trigger?.();}
    else if(name==='aim'){this.aim=!this.aim;button.classList.toggle('engaged',this.aim);}
    else if(name==='sprint'){this.sprint=!this.sprint;button.classList.toggle('engaged',this.sprint);}
    else this.actions[name]?.();
   });
   button.addEventListener('pointermove',e=>{if(name==='fire'&&e.pointerId===pointer&&this.active){this.look.x+=(e.clientX-fx)*1.35;this.look.y+=(e.clientY-fy)*1.35;fx=e.clientX;fy=e.clientY;e.preventDefault();}});
   for(const event of endEvents)button.addEventListener(event,e=>{if(e.pointerId===pointer)resetButton();});
  });
  // Backgrounding Safari or pausing mid-gesture must release every finger.
  // A later touch must never inherit an old pointer ID or a held FIRE button.
  this.resetTouch=()=>resets.forEach(reset=>reset());
 }
 poll(dt){let x=this.move.x+(this.keys.has('KeyD')?1:0)-(this.keys.has('KeyA')?1:0),y=this.move.y+(this.keys.has('KeyW')?1:0)-(this.keys.has('KeyS')?1:0);let sprint=this.sprint||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||(this.touch&&this.move.y>.92);let aim=this.aim;let fire=this.fire;
  const pad=navigator.getGamepads?.()?.find?.(p=>p?.connected);if(pad&&this.active){const dz=v=>Math.abs(v)>.15?v:0;x+=dz(pad.axes[0]);y-=dz(pad.axes[1]);this.look.x+=dz(pad.axes[2])*dt*900;this.look.y+=dz(pad.axes[3])*dt*650;fire ||= !!pad.buttons[7]?.pressed;aim ||= !!pad.buttons[6]?.pressed;sprint ||= !!pad.buttons[10]?.pressed;const mappings={0:'jump',2:'reload',3:'interact',4:'switch',5:'knife',9:'pause'};for(const [i,n] of Object.entries(mappings)){if(pad.buttons[i]?.pressed&&!this.padButtons[i])this.actions[n]?.();}if(pad.buttons[7]?.pressed&&!this.padButtons[7])this.actions.trigger?.();this.padButtons=pad.buttons.map(b=>b.pressed);}
  const m=Math.max(1,Math.hypot(x,y));const result={x:x/m,y:y/m,dx:this.look.x,dy:this.look.y,fire,aim,sprint,crouch:this.keys.has('ControlLeft')};this.look.x=this.look.y=0;return result;
 }
 setImmersive(on){this.immersive=on;this.reset();this.padButtons=[];}
 setActive(on){this.active=on;if(!on){this.reset();if(document.pointerLockElement)document.exitPointerLock?.();}}
 reset(){this.resetTouch?.();this.keys.clear();this.fire=false;this.aim=false;this.sprint=false;this.move.x=this.move.y=0;this.look.x=this.look.y=0;document.querySelectorAll('[data-control].engaged').forEach(b=>b.classList.remove('engaged'));}
}
