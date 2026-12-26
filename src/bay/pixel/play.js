import {clamp,esc} from '../math.js';
import {icon,el,button,bodyText,line} from '../interface.js';
import {thumb,keyLabel} from '../input.js';
import {advance,encode,decode,KEY,TOUCH,pushTape,W,H} from './core.js';
import {byKey,high} from './lineup.js';
import {paintScreen} from './art.js';

function commandButton(key,caption,sign,cls=''){
  const hot=keyLabel[key];
  return '<button type="button" class="pixel-key '+cls+'" data-action="'+key+'" aria-label="'+esc(caption)+'">'+
    (sign?icon(sign):'')+(caption?'<span>'+esc(caption)+'</span>':'')+(hot?'<kbd>'+hot+'</kbd>':'')+'</button>';
}
export class CabinetPlayer{
  constructor(hall,o,watch=false){
    this.hall=hall;this.g=hall.g;this.session=o;this.watch=watch;
    this.spec=byKey[o.r.game];this.id='pixel';
    this.lockMove=this.surface=this.noRescue=this.blockUse=this.blockFocus=this.noPortal=this.noOrbit=true;
    this.inputs={held:0,hit:0,up:0,cancel:0,points:[]};this.fingers=new Set();
    this.packet={key:o.key,token:o.token,from:o.r.t,runs:[]};
    this.previous=high(this.g.s,this.spec,o.r.opt);
    this.axis={x:0,y:0};this.done=0;this.nextRender=0;
  }
  start(){
    const g=this.g,colors=this.spec.colors;
    const surface=this.surfaceNode=el('div','pixel-surface');
    surface.style.setProperty('--arc',colors[0]);surface.style.setProperty('--cab',colors[2]);
    const stage=this.stage=el('canvas','pixel-view');
    const size=g.opt.power||g.opt.render==='low'?1:clamp(Math.round(Math.min(innerWidth/960,innerHeight/540)*devicePixelRatio*4)/4,1,1.5);
    stage.width=W*size;stage.height=H*size;
    this.ctx=stage.getContext('2d',{alpha:false});
    surface.append(stage);
    g.ui.hud.before(surface);
    const overlay=this.overlay=el('div','pixel-controls');
    overlay.style.setProperty('--arc',colors[0]);overlay.style.setProperty('--cab',colors[2]);
    const back=el('div','pixel-exit',commandButton('pixelBack','','back'));
    back.firstChild.setAttribute('aria-label',this.watch?'Stop watching':'Round options');
    this.pad=el('div','pixel-pad');
    this.stick=el('div','pixel-stick','<i></i>');
    this.stick.hidden=this.watch||!this.spec.control.startsWith('stick');
    overlay.append(back,this.stick,this.pad);g.ui.hud.append(overlay);
    if(this.watch)overlay.append(el('span','pixel-watch','Watching '+esc(this.session.whoName)));
    this.audio=this.watch?null:this.spec.audio?.(this);
    this.refresh();this.drawScene(0);this.g.sound.play('drawer',.46,1.4);
    if(document.pointerLockElement)document.exitPointerLock?.();
  }
  netPose(){return this.watch?'watching':'pixel';}
  get r(){return this.session.r;}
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
    if(this.watch||this.r.end)return true;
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
    return {x:(p.x-b.left)*W/b.width,y:(p.y-b.top)*H/b.height};
  }
  pointer(phase,p,event){
    if(this.watch||this.r.end)return true;
    const control=this.spec.control;
    if(phase==='down'){
      const near=this.g.opt.southpaw?p.x>innerWidth*.622:p.x<innerWidth*.378;
      if(control.startsWith('stick')&&!p.mouse&&near&&!this.grip&&!this.spec.direct?.(this.r)&&!this.spec.directPoint?.(this.point(p))){
        this.grip=p;this.stick.classList.add('engaged');
        this.stick.style.left=p.x+'px';this.stick.style.top=p.y+'px';
        this.stick.style.right='auto';this.stick.style.bottom='auto';return true;
      }
      if(control==='tap'||control==='stick'&&this.spec.tapAction){
        p.pulse=this.spec.tapAction||'main';this.act(p.pulse,'down',p.at);return true;
      }
      for(let i=0;i<(this.spec.aimFrom||this.spec.dragAim?9:10);i++)if(!this.fingers.has(i)){this.fingers.add(i);p.padId=i;break;}
    }
    if(this.grip===p){
      if(phase==='move'){
        const rad=Math.min(50,innerHeight*.133),v=thumb(p.x-p.x0,p.y-p.y0,rad);
        this.axis={x:v.x,y:-v.y};this.stick.firstChild.style.translate=(v.x*rad*.57)+'px '+(-v.y*rad*.57)+'px';
      }else if(phase!=='down')this.centre();
      return true;
    }
    if(p.pulse){
      if(phase==='up'||phase==='cancel')this.act(p.pulse,phase,event?.timeStamp);
      return true;
    }
    if(p.padId===undefined)return true;
    const {x,y}=this.point(p);
    this.queuePoint(phase,p.padId,x,y,event?.timeStamp??performance.now());
    if(phase==='up'||phase==='cancel')this.fingers.delete(p.padId);
    return true;
  }
  queuePoint(phase,slot,x,y,stamp){
    const q=this.inputs.points;
    if(phase==='move'){
      // Coalesce consecutive drag events from a 120 Hz screen in this game tick.
      for(let i=q.length-1;i>=0;i--){
        if(q[i][1]!==slot)continue;
        if(q[i][0]===TOUCH.move)q.splice(i,1);
        break;
      }
    }
    const ms=this.audio?.offset?.(stamp)??0;
    q.push([TOUCH[phase],slot,x,y,ms]);
  }
  centre(){
    this.grip=null;this.axis={x:0,y:0};
    this.stick.classList.remove('engaged');this.stick.removeAttribute('style');this.stick.firstChild.style.translate='';
  }
  sample(u){
    const keys=this.g.input.keys,s=this.inputs;
    s.x=u.x+this.axis.x+Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    s.y=-u.y+this.axis.y+Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
    const origin=this.spec.aimFrom?.(this.r);
    if(origin||this.vector){
      // Keep the action button captured while treating its drag as a
      // second stick. A stationary thumb retains the game's soft aim.
      const p=origin&&[...this.g.input.pointers.values()].find(q=>q.type==='button'&&q.action==='main');
      const dx=p?p.x-p.x0:0,dy=p?p.y-p.y0:0,d=Math.hypot(dx,dy);
      if(d>10){
        const range=Math.min(100,origin.x,W-origin.x,origin.y,H-origin.y);
        s.points.push([this.vector?2:1,9,origin.x+dx/d*range,origin.y+dy/d*range,0]);
        this.vector=true;
      }else if(this.vector){
        s.points.push([s.cancel&KEY.main?4:3,9,0,0,0]);this.vector=false;
      }
    }
    if(this.spec.dragAim){
      const p=[...this.g.input.pointers.values()].find(q=>q.type==='button'&&q.action==='main');
      if(p){
        if(!this.drag)this.drag={...this.spec.dragAim(this.r),x0:p.x0,y0:p.y0};
        const rect=this.stage.getBoundingClientRect();
        if(p.max>4)s.points.push([2,9,this.drag.x+(p.x-this.drag.x0)*W/rect.width*2.26,this.drag.y+(p.y-this.drag.y0)*H/rect.height*2.26,0]);
      }else this.drag=null;
    }
    const command=encode(s);
    s.hit=s.up=s.cancel=0;s.points=[];
    return command;
  }
  tick(dt,u){
    const {g,r,session:o}=this;
    if(this.watch){
      if(this.hall.sessions.get(o.key)?.token!==o.token){g.endActivity();g.tell('Player left the cabinet');}
      return;
    }
    if(r.end){
      if(this.award&&!this.displayed&&(this.done+=dt)>.707)this.results();
      else if(!this.award&&(this.delayed=(this.delayed||0)+dt)>6.5&&!g.panel)this.pause();
      return;
    }
    if(g.net.guest&&g.net.waiting){this.audio?.pause?.();return;}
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
  refresh(){
    if(this.watch)return;
    const keys=this.r.end?[]:this.spec.keys(this.r),desc=JSON.stringify(keys);
    if(this.lastPad===desc)return;
    this.lastPad=desc;
    this.pad.dataset.n=keys.length;
    this.pad.innerHTML=keys.map(([key,name,sign,style],i)=>commandButton(key,name,sign,(i===0?'primary ':'')+(style||''))).join('');
    this.stick.hidden=!this.spec.control.startsWith('stick')||!!this.spec.direct?.(this.r)||!!this.r.end;
  }
  drawScene(){
    const r=this.r;
    if(this.lastDraw===r.t&&!this.audio?.animated)return;
    this.lastDraw=r.t;
    paintScreen(this.ctx,this.spec,r,{watch:this.watch,player:true,audio:this.audio});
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
    p.body.append(line(spec.name,q.practice?'Free practice · no tickets':'Completed at the Regent',null,q.practice?'PB '+Math.max(q.score,this.previous):'+'+q.tickets+' tickets','selected'));
    if(q.tickets){g.sound.play('coin',.73,1.17);g.sound.vibrate([12,37,11]);}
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
