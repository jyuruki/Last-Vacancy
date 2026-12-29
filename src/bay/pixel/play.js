import {esc} from '../math.js';
import {el,button,bodyText,line} from '../interface.js';
import {thumb} from '../input.js';
import {enqueue,sampleFrame} from './points.js';
import {advance,decode,KEY,TOUCH,pushTape,W,H} from './core.js';
import {byKey,high,resultState} from './lineup.js';
import {paintScreen} from './art.js';
import {mountScreen,padButtons} from './controller.js';
import {fitPad} from './layout.js';
import {Audience} from './audience.js';

export class CabinetPlayer{
  constructor(hall,o,watch=false){
    this.hall=hall;this.g=hall.g;this.session=o;this.watch=watch;
    this.spec=byKey[o.r.game];this.id='pixel';
    if(watch)this.audience=new Audience(this.spec,o.r);
    this.lockMove=this.surface=this.noRescue=this.blockUse=this.blockFocus=this.noPortal=this.noOrbit=true;
    this.inputs={held:0,hit:0,up:0,cancel:0,points:[]};this.fingers=new Set();
    this.packet={key:o.key,token:o.token,from:o.r.t,runs:[]};
    this.previous=high(this.g.s,this.spec,o.r.opt);
    this.axis={x:0,y:0};this.done=0;this.nextRender=0;
  }
  start(){
    mountScreen(this);
    this.audio=this.watch?null:this.spec.audio?.(this);
    this.refresh();if(this.watch)this.resize();this.drawScene(0);this.g.sound.play('drawer',.46,1.4);
    if(document.pointerLockElement)document.exitPointerLock?.();
  }
  netPose(){return this.watch?'watching':'pixel';}
  get r(){return this.audience?.display||this.session.r;}
  hud(){return {mode:'pixel',balance:false,items:[],top:[],reticle:false,title:''};}
  look(){return true;}
  keyMap(code){
    return this.spec.keyMap?.(code)||({KeyE:'main',Space:'main',Enter:'main',ArrowDown:'pDown',ArrowUp:'pUp',ArrowLeft:'pLeft',ArrowRight:'pRight'})[code];
  }
  act(key,phase,at){
    const down=phase==='down';
    if(['pixelBack','menu','pause','map'].includes(key)){
      if(down)this.pause();
      return true;
    }
    if(this.watch||this.r.end||this.waiting&&phase!=='cancel')return true;
    const k=this.spec.remap?.(key,this.r)??key;
    if(this.spec.keyboard?.(this,k,phase,at))return true;
    const bit=KEY[k];
    if(!bit)return true;
    if(down){this.inputs.held|=bit;this.inputs.hit|=bit;}
    else{
      this.inputs.held&=~bit;
      if(phase==='cancel')this.inputs.cancel|=bit;
      else this.inputs.up|=bit;
    }
    return true;
  }
  point(p){
    const b=this.stage.getBoundingClientRect();
    const v=(p.y-b.top)/b.height;
    return {x:(p.x-b.left)*W/b.width,y:this.projection?.pointY(v)??v*H};
  }
  pointer(phase,p,event){
    if(this.watch||this.r.end||this.waiting&&phase!=='cancel')return true;
    const control=this.spec.control;
    if(phase==='down'){
      const near=this.g.opt.southpaw?p.x>innerWidth*.622:p.x<innerWidth*.378;
      if(control.startsWith('stick')&&!p.mouse&&near&&!this.grip&&!this.spec.direct?.(this.r)&&!this.spec.directPoint?.(this.point(p))){
        this.grip=p;this.stick.classList.add('engaged');
        this.stick.style.left=p.x+'px';this.stick.style.top=p.y+'px';
        this.stick.style.right='auto';this.stick.style.bottom='auto';return true;
      }
      if(control==='tap'||control==='stick'&&this.spec.tapAction){
        p.pulse=this.spec.tapAction||'main';this.g.input.press(p.pulse,p,p.at);return true;
      }
      p.finalPoint=true;
      const slots=this.spec.touchSlots??(this.spec.aimFrom||this.spec.dragAim?9:10);
      for(let i=0;i<slots;i++)if(!this.fingers.has(i)){this.fingers.add(i);p.padId=i;break;}
    }
    if(this.grip===p){
      if(phase==='move'){
        const rad=Math.min(50,innerHeight*.133),v=thumb(p.x-p.x0,p.y-p.y0,rad);
        this.axis={x:v.x,y:-v.y};this.stick.firstChild.style.translate=(v.x*rad*.57)+'px '+(-v.y*rad*.57)+'px';
      }else if(phase!=='down')this.centre();
      return true;
    }
    if(p.pulse){
      if(phase==='up'||phase==='cancel')this.g.input.release(p.pulse,p,event?.timeStamp??performance.now(),phase==='cancel');
      return true;
    }
    if(p.padId===undefined)return true;
    const {x,y}=this.point(p);
    this.queuePoint(phase,p.padId,x,y,event?.timeStamp??performance.now());
    if(phase==='up'||phase==='cancel')this.fingers.delete(p.padId);
    return true;
  }
  queuePoint(phase,slot,x,y,stamp){
    const ms=this.audio?.offset?.(stamp)??0;
    enqueue(this.inputs.points,phase,slot,x,y,ms);
  }
  centre(){
    this.grip=null;this.axis={x:0,y:0};
    this.stick.classList.remove('engaged');this.stick.removeAttribute('style');this.stick.firstChild.style.translate='';
  }
  buttonLift(p){
    if(p.action==='main'&&(this.spec.dragAim||this.spec.aimFrom))this.lift=p;
  }
  sample(u){
    const keys=this.g.input.keys,s=this.inputs;
    s.x=u.x+this.axis.x+Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    s.y=-u.y+this.axis.y+Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
    const origin=this.spec.aimFrom?.(this.r);
    const input=this.g.input,release=this.lift;
    this.lift=null;
    const action=release||input.pointers.get(input.held.get('main')?.source);
    const p=action?.type==='button'?action:null;
    if(origin||this.vector){
      // Keep the action button captured while treating its drag as a
      // second stick. A stationary thumb retains the game's soft aim.
      const dx=p?p.x-p.x0:0,dy=p?p.y-p.y0:0,d=Math.hypot(dx,dy);
      if(origin&&d>10){
        const range=Math.min(100,origin.x,W-origin.x,origin.y,H-origin.y);
        s.points.push([this.vector?2:1,9,origin.x+dx/d*range,origin.y+dy/d*range,0]);
        this.vector=true;
      }
      if(this.vector&&(!origin||d<=10||release)){
        s.points.push([s.cancel&KEY.main?4:3,9,0,0,0]);this.vector=false;
      }
    }
    if(this.spec.dragAim){
      if(p&&p.max>4){
        if(this.drag?.finger!==p)this.drag={...this.spec.dragAim(this.r),finger:p};
        const rect=this.stage.getBoundingClientRect();
        s.points.push([2,9,this.drag.x+(p.x-p.x0)*W/rect.width*2.26,this.drag.y+(p.y-p.y0)*H/rect.height*2.26,0]);
      }
      if(!p||release)this.drag=null;
    }
    return sampleFrame(s,!!this.audio);
  }
  tick(dt,u){
    const {g,r,session:o}=this;
    if(this.watch){
      if(this.hall.sessions.get(o.key)?.token!==o.token){g.endActivity();g.tell('Player left the cabinet');}
      else this.audience.tick(o.r,g.sound);
      return;
    }
    if(r.end){
      if(this.award&&!this.displayed&&(this.done+=dt)>.707)this.results();
      else if(!this.award&&(this.delayed=(this.delayed||0)+dt)>6.5&&!g.panel)this.pause();
      return;
    }
    if(g.net.guest&&g.net.waiting){
      if(!this.waiting){
        this.waiting=el('span','pixel-wait','Host paused');
        this.overlay.append(this.waiting);
        this.audio?.pause?.();g.input.reset();
        const keys=this.inputs;
        keys.cancel|=keys.held;keys.held=keys.hit=keys.up=0;
        keys.points=keys.points.filter(p=>p[0]===TOUCH.cancel);
      }
      return;
    }
    if(this.waiting){
      this.waiting.remove();this.waiting=null;
      g.input.reset();this.audio?.resume?.();
    }
    if(g.panel&&!g.net.active)return;
    let ticks=this.audio?.due?.(r)??1;
    while(ticks-->0&&!r.end){
      const a=this.sample(u);
      advance(this.spec,r,decode(a));pushTape(this.packet.runs,a);
      for(const [name,vol,pitch,vibrate] of r.sounds){
        g.sound.play(name,vol,pitch);if(vibrate)g.sound.vibrate(vibrate);
      }
      this.audio?.step?.(r);
      if(r.end||r.t-this.packet.from>=6){
        const batch=this.packet;
        this.packet={key:o.key,token:o.token,from:r.t,runs:[]};
        this.hall.transmit(o,batch);
        if(g.activity!==this)return;
      }
    }
    this.refresh();
  }
  resize(){if(this.bounds)fitPad(this);}
  refresh(){
    if(this.watch)return;
    const keys=this.r.end?[]:this.spec.keys(this.r),desc=JSON.stringify(keys);
    if(this.lastPad===desc)return;
    this.lastPad=desc;
    padButtons(this,keys);
    this.stick.hidden=!this.spec.control.startsWith('stick')||!!this.spec.direct?.(this.r)||!!this.r.end;
    this.resize();
  }
  drawScene(){
    const r=this.r;
    if(this.lastDraw===r.t&&!this.audio?.animated)return;
    this.lastDraw=r.t;
    paintScreen(this.ctx,this.spec,r,{watch:this.watch,player:true,audio:this.audio,projection:this.projection});
  }
  banked(outcome){
    if(this.award)return;
    this.award=outcome;
    if(!this.r.end)this.r.end={...outcome,at:this.r.t};
    this.refresh();
  }
  results(){
    const {g,spec,award:q,r}=this;
    if(!q||this.displayed||g.activity!==this)return;
    this.displayed=true;
    const p=g.open(q.title,{className:'pixel-result',label:q.practice?'Home practice':'Pixel Tide',
      back:()=>g.endActivity()});
    const best=q.score>this.previous;
    const score=el('div','pixel-score');
    score.style.setProperty('--arc',spec.colors[0]);
    score.append(el('strong','',String(q.score)),el('span','',best?'Personal best':'Points'));
    p.body.append(score);
    if(q.note)p.body.append(bodyText(q.note));
    if(q.practice||!q.tickets){
      p.body.append(line(spec.name,q.practice?'Free practice · no tickets':'Completed at the Regent',null,
        q.practice?'PB '+Math.max(q.score,this.previous):'0 tickets','selected'));
    }else{
      const stub=el('div','pixel-ticket'),details=el('span',''),status=el('small','');
      details.append(el('strong','',esc(spec.name)),status);
      stub.setAttribute('role','status');
      stub.append(details,el('b','','+'+q.tickets+' '+(q.tickets===1?'ticket':'tickets')),el('i',''));
      p.body.append(stub);
      let last;
      const show=()=>{
        const state=resultState(g.store,this.session.token);
        if(state===last)return;
        last=state;stub.classList.toggle('printed',state==='saved');
        status.textContent=state==='pending'?'Tickets pending':state==='saving'?'Saving tickets…':
          state==='blocked'?'Waiting for storage':'Balance '+g.s.tickets;
        if(state==='saved'){
          p.tick=null;g.sound.play('coin',.73,1.17);g.sound.vibrate([12,37,11]);
        }
      };
      p.tick=show;show();
    }
    const exit=()=>{g.close();g.endActivity();};
    p.footer.append(button('Leave',exit),button('Options',()=>{exit();this.hall.select(spec,this.session.key,r.opt);}),
      button('Replay',()=>{exit();this.hall.play(spec,this.session.key,r.opt);},'primary','rotate'));
  }
  pause(){
    const {g,spec}=this;
    if(this.watch)return g.endActivity();
    if(this.award)return this.results();
    if(g.panel)return;
    const live=g.net.active;
    if(!live)this.audio?.pause?.();
    const p=g.open(live?'Step away?':'Round paused',{pause:true,label:spec.name});
    p.cleanup=()=>{if(g.activity===this)this.audio?.resume?.();};
    p.body.append(bodyText(live?'The cabinet keeps playing in a party. Finish the round to bank tickets.':this.r.practice?'This practice run is on hold.':'Only a completed round banks tickets.'));
    if(!live)p.body.append(...spec.tips.map(bodyText));
    const leave=()=>{g.close();g.endActivity();};
    p.footer.append(button('Leave',leave,'danger'),button('Resume',()=>g.close(),'primary','check'));
  }
  suspend(){
    if(this.g.net.guest)return;
    if(this.g.net.active){this.audio?.pause?.();return;}
    if(!this.watch&&!this.r.end)this.pause();
  }
  finish(){
    this.ending=true;
    this.audio?.dispose?.();this.surfaceNode?.remove();this.overlay?.remove();
    if(!this.watch)this.hall.release(this.session);
    this.g.camReset=true;this.g.refresh=0;
  }
}
