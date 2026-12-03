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
  if (this.resetTouch) return;
  const zone = document.querySelector('#look-zone');
  const stick = document.querySelector('#stick');
  const knob = document.querySelector('#stick-knob');
  const controls = [stick, zone, ...document.querySelectorAll('[data-control]')];
  const nativeTouch = 'ontouchstart' in window || 'TouchEvent' in window;
  const contacts = new Map();

  const end = key => {
   const contact = contacts.get(key);
   if (!contact) return;
   contacts.delete(key);
   const {target, pointerId} = contact;
   if (target === stick) {
    this.move.x = this.move.y = 0;
    knob.style.transform = '';
   } else if (target.dataset.control === 'fire') this.fire = false;
   if (pointerId !== undefined && target.hasPointerCapture?.(pointerId)) {
    try { target.releasePointerCapture(pointerId); } catch { /* Browser already retired the pointer. */ }
   }
  };
  const update = (contact, point) => {
   const dx = point.clientX - contact.x, dy = point.clientY - contact.y;
   if (contact.target === zone && Math.hypot(point.clientX-contact.startX,point.clientY-contact.startY)>10) contact.dragged=true;
   if (contact.target === stick) {
    const limit = 42, distance = Math.max(limit, Math.hypot(dx, dy));
    this.move.x = dx / distance;
    this.move.y = -dy / distance;
    knob.style.transform = `translate(${this.move.x * limit}px,${-this.move.y * limit}px)`;
   } else if (contact.target === zone || contact.target.dataset.control === 'fire') {
    this.look.x += dx * 1.35;
    this.look.y += dy * 1.35;
    contact.x = point.clientX;
    contact.y = point.clientY;
   }
  };
  const begin = (key, target, point, pointerId) => {
   if (!this.active || this.immersive || !target) return false;
   for (const contact of contacts.values()) if (contact.target === target) return false;
   const contact = {target, pointerId, pointerType:point.pointerType, x:point.clientX, y:point.clientY};
   if (target === zone) Object.assign(contact,{startX:point.clientX,startY:point.clientY,started:performance.now(),dragged:false});
   contacts.set(key, contact);
   if (pointerId !== undefined) {
    // Window-level move and release also work when the browser rejects capture.
    try { target.setPointerCapture?.(pointerId); } catch { /* Continue the gesture without capture. */ }
   }
   if (target === stick) {
    const box = stick.getBoundingClientRect();
    contact.x = box.left + box.width / 2;
    contact.y = box.top + box.height / 2;
    update(contact, point);
   } else if (target !== zone) {
    const name = target.dataset.control;
    if (name === 'fire') { this.fire = true; this.actions.trigger?.(); }
    else if (name === 'aim' || name === 'sprint') {
     this[name] = !this[name];
     target.classList.toggle('engaged', this[name]);
    } else if (name === 'interact') this.actions.touchInteract?.();
    else this.actions[name]?.();
   }
   return true;
  };
  const release = (key,point) => {
   const contact = contacts.get(key);
   const tap = this.active && !this.immersive && contact?.target===zone && !contact.dragged &&
    performance.now()-contact.started<=300 && Math.hypot(point.clientX-contact.startX,point.clientY-contact.startY)<=10;
   end(key);
   if(tap) this.actions.tapFire?.();
  };
  const controlFor = node => controls.find(target => target === node || target.contains?.(node));
  this.resetTouch = () => { for (const key of contacts.keys()) end(key); };

  if (nativeTouch) {
   // Each TouchEvent carries the full set of fingers still on the screen.
   // Reconcile on every event, including touches that start outside the controls.
   const handleTouch = event => {
    if (event.type === 'touchend') for (const touch of event.changedTouches) release(touch.identifier,touch);
    const live = new Set(Array.from(event.touches, touch => touch.identifier));
    for (const [key, contact] of contacts) {
     if (contact.pointerId === undefined && !live.has(key)) end(key);
    }
    let consumed = false;
    for (const touch of event.changedTouches) {
     const id = touch.identifier;
     if (event.type === 'touchstart') {
      end(id); // Safari can reuse an identifier whose previous release was missed.
      if (begin(id, controlFor(touch.target), touch)) consumed = true;
     } else if (event.type === 'touchmove') {
      const contact = contacts.get(id);
      if (contact) { update(contact, touch); consumed = true; }
     } else end(id);
    }
    if (consumed && event.cancelable) event.preventDefault();
   };
   for (const type of ['touchstart','touchmove','touchend','touchcancel']) {
    addEventListener(type, handleTouch, {capture:true, passive:false});
   }
  }

  // Mouse, pen, and browsers exposing only Pointer Events share the same controls.
  const pointerKey = event => 'p' + event.pointerId;
  for (const target of controls) {
   target.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && nativeTouch) return;
    const key = pointerKey(event);
    if (event.pointerType === 'touch' && event.isPrimary) {
     for (const [otherKey, contact] of contacts) if (contact.pointerType === 'touch') end(otherKey);
    }
    end(key);
    if (begin(key, target, event, event.pointerId)) event.preventDefault();
   });
  }
  addEventListener('pointermove', event => {
   const key = pointerKey(event), contact = contacts.get(key);
   if (!contact) return;
   if (event.buttons === 0) { end(key); return; }
   update(contact, event);
   if (event.cancelable) event.preventDefault();
  }, {capture:true, passive:false});
  addEventListener('pointerup', event => release(pointerKey(event),event), true);
  addEventListener('pointercancel', event => end(pointerKey(event)), true);
  addEventListener('lostpointercapture', event => {
   const key = pointerKey(event), contact = contacts.get(key);
   if (!contact) return;
   // Implicit capture can transfer from a child to its control. Only the
   // current owner's loss ends the gesture, never a bubbled child's event.
   if (!contact.target.isConnected || event.target === contact.target && !contact.target.hasPointerCapture?.(event.pointerId)) end(key);
  }, true);
  addEventListener('pagehide', () => this.reset());
  addEventListener('orientationchange', this.resetTouch);

  // A disappearing control may never receive its terminal event. Observe only
  // the controls and their direct ancestry, outside the frequently updated HUD.
  if (typeof MutationObserver !== 'undefined') {
   const observer = new MutationObserver(() => {
    for (const [key, {target}] of contacts) {
     if (!target.isConnected || !target.getClientRects().length || getComputedStyle(target).visibility !== 'visible') end(key);
    }
   });
   const ancestors = new Set();
   for (const control of controls) {
    for (let node = control; node && !ancestors.has(node); node = node.parentElement) {
     ancestors.add(node);
     observer.observe(node, {attributes:true, attributeFilter:['class','style','hidden'], childList:true});
    }
   }
  }
 }
 poll(dt){let x=this.move.x+(this.keys.has('KeyD')?1:0)-(this.keys.has('KeyA')?1:0),y=this.move.y+(this.keys.has('KeyW')?1:0)-(this.keys.has('KeyS')?1:0);let sprint=this.sprint||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||(this.touch&&this.move.y>.92);let aim=this.aim;let fire=this.fire;
  const pad=navigator.getGamepads?.()?.find?.(p=>p?.connected);if(pad&&this.active){const dz=v=>Math.abs(v)>.15?v:0;x+=dz(pad.axes[0]);y-=dz(pad.axes[1]);this.look.x+=dz(pad.axes[2])*dt*900;this.look.y+=dz(pad.axes[3])*dt*650;fire ||= !!pad.buttons[7]?.pressed;aim ||= !!pad.buttons[6]?.pressed;sprint ||= !!pad.buttons[10]?.pressed;const mappings={0:'jump',2:'reload',3:'interact',4:'switch',5:'knife',9:'pause'};for(const [i,n] of Object.entries(mappings)){if(pad.buttons[i]?.pressed&&!this.padButtons[i])this.actions[n]?.();}if(pad.buttons[7]?.pressed&&!this.padButtons[7])this.actions.trigger?.();this.padButtons=pad.buttons.map(b=>b.pressed);}
  const m=Math.max(1,Math.hypot(x,y));const result={x:x/m,y:y/m,dx:this.look.x,dy:this.look.y,fire,aim,sprint,crouch:this.keys.has('ControlLeft')};this.look.x=this.look.y=0;return result;
 }
 setImmersive(on){this.immersive=on;this.reset();this.padButtons=[];}
 setActive(on){this.active=on;if(!on){this.reset();if(document.pointerLockElement)document.exitPointerLock?.();}}
 reset(){this.resetTouch?.();this.keys.clear();this.fire=false;this.aim=false;this.sprint=false;this.move.x=this.move.y=0;this.look.x=this.look.y=0;document.querySelectorAll('[data-control].engaged').forEach(b=>b.classList.remove('engaged'));}
}
