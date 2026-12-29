import {v3} from './kit.js';
import {clamp,wrap,clone} from './math.js';
import {action} from './interface.js';
import {esc} from './math.js';
import {kitchen as K,ticketText,statusText,byOrder,holding,binAt,standAt,baseRadius,drawerSlot} from './pizza-plan.js';
import {food,menu,namedHalf,nextStep,evaluate,sideStats,radii} from './pizza-food.js';
import {prepStroke} from './pizza-kitchen.js';
import {tossPower} from './tray-flight.js';
import {TrayGuide} from './tray-guide.js';
import {carryTray} from './tray-space.js';
import {cookPose} from './pizza-scene.js';

export const ovenStrip=s=>{
 const belt=s.orders.filter(o=>o.stage==='oven').sort((a,b)=>a.start-b.start);
 const ready=s.orders.filter(o=>o.stage==='rack');
 if(!belt.length&&!ready.length)return '';
 const bulk=belt.length+ready.length>3||ready.length>2;
 const list=bulk?belt:[...belt,...ready];
 const summary=bulk&&ready.length?'<span class="done"><b>'+ready.length+'</b> Ready</span>':'';
 return '<div class="pie-belt">'+list.map(o=>'<span class="'+(o.stage==='oven'?'':'done')+'">#'+o.number+' <b>'+statusText(o,s.t)+'</b></span>').join('')+summary+'</div>';
};
const clampPoint=n=>Math.round(clamp(n,-2.953,2.953)*1000)/1000;
const tapThreshold=16;
function plate(o,status){
 const r=menu[o.recipe],rotated=status?.rotated;
 const details=r.split?[0,1].map(i=>namedHalf(r.halves[rotated?1-i:i])).map((s,i)=>'<span>'+esc(s)+'</span>').join('<i></i>'):r.chef?'Choose your toppings':esc(namedHalf(r.halves[0]));
 return '<div class="pie-ticket"><span><em>'+K.prep[o.board]?.letter+'</em> <b>'+ticketText(o)+'</b> &nbsp; '+esc(r.name)+'</span><small>'+details+'</small></div>';
}
class Surface{
 constructor(game,o,kind){
   this.game=game;this.g=game.g;this.id=o.id;this.data=o;
   this.kind=kind;this.pier=true;this.surface=true;this.lockMove=true;this.blockUse=this.blockFocus=this.noOrbit=this.noPortal=true;
   this.stand=standAt(kind,kind==='prep'?o.board:o.box);
   this.seen=o.v||0;this.actionSeq=0;
   this.opened=this.g.elapsed;this.angle=this.stand.yaw;this.pitch=-.368;
 }
 get order(){return this.data;}
 start(){
   const g=this.g;
   if(document.pointerLockElement)document.exitPointerLock?.();
   if(g.ui.toast.textContent.startsWith('#'+this.order.number+' '))g.ui.toast.hidden=true;
   Object.assign(g.p,this.stand,{pitch:-.811,vx:0,vy:0,vz:0,walk:0,air:false,duck:0});
   g.avatar.place(g.p);g.camReset=true;g.net.announce();
 }
 finish(){
   if(!this.done&&!this.detached)this.game.request({type:'leave',id:this.id},null,()=>{});
   const g=this.g;g.camReset=true;
   g.p.pitch=-.293;g.p.yaw=this.stand.yaw;
 }
 look(u,dt){
   if(this.peek){
     this.angle=wrap(this.angle+u.dx);this.pitch=clamp(this.pitch+u.dy,-1.38,1.17);
   }
   return true;
 }
 pose(){return {first:true,yaw:this.peek?this.angle:this.stand.yaw,pitch:this.peek?this.pitch:-.791,hide:!this.peek};}
 tick(dt){
   const live=byOrder(this.game.state,this.id);
   if(this.g.elapsed-this.opened>.738&&(live?.owner!==this.g.s.id||live.stage!==this.data.stage)){
     this.detached=true;this.g.endActivity();return;
   }
   // A targeted acknowledgement can arrive before the next room frame.
   // Do not put an older tool or dough silhouette back under a moving thumb.
   const revision=this.game.state.revision;
   if(!this.pending&&!this.touch&&revision>=this.seen&&live?.owner===this.g.s.id&&live.stage===this.data.stage){
     if(revision!==this.read){this.data=clone(live);this.read=revision;}
   }
 }
 view(){
   const g=this.g;
   if(!this.peek)return null;
   return {pos:v3(g.p.x,g.p.y+1.59,g.p.z),yaw:this.angle,pitch:this.pitch,smooth:20};
 }
 toggle(){
   if(this.touch)return;
   this.peek=!this.peek;this.g.refresh=0;
 }
 exit(){
   if(!this.done){
     this.g.endActivity();this.g.tell('Ticket stays here · Anyone can continue',1.7);
   }
 }
 common(k,phase){
   const down=phase==='down';
   if(k==='view'){if(down)this.toggle();return true;}
   if(k==='menu'||k==='drop'){
     if(down){if(this.peek)this.toggle();else this.exit();}
     return true;
   }
   if(k==='pause'||k==='book'||k==='list'){
     if(down)this.game.tickets();return true;
   }
   if(this.peek)return true;
   return false;
 }
 makeHeld(data){
   this.done=true;
   this.g.begin(new Carry(this.game,data));
 }
 emit(type,params={},cb){
   const seq=++this.actionSeq;
   this.pending=(this.pending||0)+1;
   this.game.request({id:this.id,type,...params},data=>{
     this.pending--;
     if(this.g.activity!==this)return;
     if(data?.v)this.seen=Math.max(this.seen,data.v);
     if(data?.pie&&seq===this.actionSeq&&type!=='select')this.data=data;
     this.g.refresh=0;cb?.(data);
   },why=>{
     this.pending--;
     this.read=null;
     if(why)this.g.tell(why,1.996,'warn');
   });
 }
 hudView(){
   return {mode:'prep',balance:false,title:'',reticle:true,center:ovenStrip(this.game.state),
     top:[action('menu','Leave','close')],items:[action('view','Return','down','major')],hint:'Drag to look · Return to work'};
 }
 short(){
   return [action('book','Tickets','book'),action('view','Look around','view'),action('menu','Leave station','close')];
 }
}
export class Prep extends Surface{
 constructor(game,o){
   super(game,o,'prep');this.board=K.prep[o.board];this.strokes=[];this.last=0;this.sent=0;this.erase=false;
 }
 start(){super.start();this.g.p.pitch=-.934;}
 finish(){this.flush(true);super.finish();}
 camera(){
   if(this.peek)return this.view();
   const t=this.board;
   const aspect=innerWidth/innerHeight,fit=Math.max(1.401,2.326/aspect);
   const height=2.568,angle=1.296;
   return {pos:v3(t.x,t.y+.105+height,t.z-(this.order.pie.placed?.913:1.125)),yaw:Math.PI,pitch:-angle,
     fov:2*Math.atan(fit/(height*1.043))*180/Math.PI,smooth:22};
 }
 sample(p){
   const pt=this.g.floorPoint(p.x,p.y,this.board.y+.138);
   if(!pt)return null;
   const x=this.board.x-pt.x,z=pt.z-this.board.z;
   return {x,z,n:[clampPoint(x/baseRadius),clampPoint(z/baseRadius)],bin:binAt(x,z)};
 }
 tick(dt){
   super.tick(dt);
   if(this.touch&&this.strokes.length>1&&this.g.elapsed>=this.last+.066)this.flush(false);
 }
 flush(end){
   const points=this.strokes;
   if(!points.length)return;
   const last=points.at(-1);
   this.strokes=end?[]:[last];
   if(!end&&points.length===1)return;
   const seq=++this.sent;this.last=this.g.elapsed;this.pending=(this.pending||0)+1;
   const tool=this.order.tool;
   this.game.request({type:'draw',id:this.id,tool,pts:points,erase:this.erase,end},r=>{
     this.pending--;
     if(r?.v)this.seen=Math.max(this.seen,r.v);
     if(end&&r?.pie&&this.sent===seq&&!this.touch&&this.g.activity===this)this.data.pie=r.pie;
   },why=>{this.pending--;if(why)this.g.tell(why,1.853,'warn');});
 }
 stroke(pt){
   const here=pt.n,prev=this.strokes.at(-1);
   if(prev&&prev[0]===here[0]&&prev[1]===here[1])return;
   this.strokes.push(here);
   const o=this.order;
   const applied=prepStroke(o,o.tool,prev?[prev,here]:[here],this.erase);
   if(this.strokes.length>36)this.flush(false);
   if(applied&&this.g.elapsed>(this.lastRub||0)+.082){
     this.lastRub=this.g.elapsed;
     this.g.sound.play(o.tool==='stretch'?'slap':o.tool==='sauce'?'water':'tap',o.tool==='stretch'?.241:.291,1.3+Math.random()*.289);
   }
 }
 pointer(phase,p){
   if(this.peek&&this.touch!==p)return false;
   const pt=this.sample(p),o=this.order;
   if(phase==='down'){
     if(this.touch)return true;
     this.touch=p;
     if(o.toss){this.emit('catch');p.mode='catch';return true;}
     if(!pt)return true;
     const {x,z,bin}=pt;
     if(!o.pie.placed){
       if(o.wanted&&Math.hypot(x,z)<.925)this.emit('place');
       else if(z<-.553&&Math.abs(x)<1.17){
         const origin=this.g.floorPoint(p.x,p.y,.769);
         this.dough(drawerSlot(origin?this.board.x-origin.x:x));
       }
       else this.g.tell(o.wanted?'Tap the center of the board':o.drawer?'Tap a dough ball':'Pull open the wooden drawer',1.615);
     }else if(bin){
       this.choose(bin.id);
       p.mode='pick';
     }else if(Math.hypot(x,z)<.95){
       if(!o.tool)return true;
       p.mode='draw';this.stroke(pt);
     }else{
       p.mode='pan';p.xx=p.x;p.yy=p.y;
     }
   }else if(this.touch===p){
     if(phase==='move'){
       if(pt&&p.mode==='draw')this.stroke(pt);
       if(p.mode==='pick'&&pt&&Math.hypot(pt.x,pt.z)<.731&&food[this.order.tool]){
         p.mode='draw';this.stroke(pt);
       }
       if(p.mode==='pan'){
         if(!this.peek&&p.max>16)this.peek=true;
         this.g.input.look(p.x-p.xx,p.y-p.yy);p.xx=p.x;p.yy=p.y;
       }
     }else{
       if(p.mode==='draw')this.flush(true);
       this.touch=null;
     }
   }
   return true;
 }
 dough(slot=1){
   const o=this.order;
   if(!o.pie.placed)this.emit(o.wanted?'place':o.drawer?'ball':'drawer',{slot});
 }
 choose(tool){
   this.flush(true);this.erase=false;
   const o=this.order;
   if(!o.pie.placed||o.toss)return;
   if(tool!=='stretch'&&!radii(o.pie).stretched)return this.g.tell('Stretch the dough out first');
   if(tool==='stretch'&&o.pie.layers.some(Boolean))return this.g.tell('Clear the toppings before stretching');
   o.tool=tool;o.cursor=null;o.erasing=false;this.read=null;
   this.emit('select',{tool},()=>this.g.sound.vibrate(6));
 }
 act(k,phase){
   if(this.common(k,phase))return true;
   if(phase!=='down'||this.touch)return true;
   const o=this.order;
   if(k==='main'||k==='use'){
     if(o.toss)this.emit('catch');
     else if(!o.pie.placed)this.dough();
     else if(evaluate(o.pie,o.recipe).correct)this.emit('lift',{},data=>this.makeHeld(data));
     else if(!o.pie.layers.some(Boolean))this.emit('toss');
     else this.g.tell(nextStep(o.pie,o.recipe));
   }else if(k==='second'&&food[o.tool]){
     this.flush(true);this.erase=!this.erase;
   }else if(k==='alt'&&food[o.tool]){
     this.flush(true);this.emit('clear');this.erase=false;
   }else if(k==='extra'&&!o.pie.layers.some(Boolean)&&o.pie.placed)this.choose('stretch');
   return true;
 }
 hud(){
   if(this.peek)return this.hudView();
   const o=this.order,s=this.game.state,a=evaluate(o.pie,o.recipe);
   const layer=food[o.tool],placed=o.pie.placed,items=[];
   let hint=nextStep(o.pie,o.recipe),main='';
   if(!placed){
     main=o.wanted?'Place':o.drawer?'Take':'Drawer';
     hint=o.wanted?'Tap the board to put down the dough':o.drawer?'Tap a dough ball':'Open the drawer below the board';
   }else if(o.toss){main='Catch';hint=o.caught?'Caught!':'Tap the dough as it comes down';}
   else if(a.correct){main='Lift';}
   else if(!o.pie.layers.some(Boolean)){main='Toss';if(a.stretch.stretched)hint='Tap the sauce pot and sweep both halves';}
   if(main)items.push(action('main',main,main==='Toss'?'up':main==='Lift'?'check':'use','major'));
   if(layer&&!o.toss)items.push(action('second',this.erase?'Spread':'Erase',this.erase?'plus':'minus',this.erase?'major':''),action('alt','Clear','rotate'));
   if(layer&&!o.pie.layers.some(Boolean))items.push(action('extra','Stretch','use'));
   if(this.erase&&layer)hint='Wipe off '+layer.name.toLowerCase()+' · Tap Spread to add';
   const n=layer&&sideStats(o.pie.layers[layer.n]);
   const selected=layer?'<div class="pie-tool"><b style="--dot:'+layer.color+'">'+(this.erase?'Erase · ':'')+esc(layer.tool)+'</b><small>Left '+n[0]+'/6 &nbsp; Right '+n[1]+'/6</small></div>':'';
   return {mode:'prep',title:'',info:selected,balance:false,reticle:false,top:this.short(),center:plate(o,a),
     hint:esc(hint),items,stats:ovenStrip(s)};
 }
}
export class Fold extends Surface{
 constructor(game,o){super(game,o,'box');this.center=K.boxes[o.box];this.fold=0;}
 camera(){
   if(this.peek)return this.view();
   const t=this.center,fit=Math.max(1.389,1.489*innerHeight/innerWidth);
   return {pos:v3(t.x,t.y+2.514,t.z+1.362),yaw:0,pitch:-.925,fov:Math.atan(fit/2.561)*360/Math.PI,smooth:20};
 }
 pointer(phase,p){
   if(this.peek&&this.touch!==p)return false;
   const pos=this.g.floorPoint(p.x,p.y,this.center.y+.146);
   const side=pos?pos.x-this.center.x:0;
   if(phase==='down'){
     if(this.touch)return true;
     this.touch=p;
     p.tab=this.data.flaps===3?3:side<0?1:2;
     p.startX=side;
     p.pull=Math.max(.169*innerHeight,.124*innerWidth);
     if(p.tab===3)p.pull=Math.min(p.pull,innerHeight*.332);
   }else if(this.touch===p){
     const drag=p.y-p.y0;
     if(p.tab===3)this.fold=clamp(drag/(p.pull||1));
     else p.preview=clamp((p.startX-side)*Math.sign(p.startX)/.365);
     if(phase==='move')return true;
     this.touch=null;
     if(phase==='cancel'){this.fold=0;return true;}
     if(p.tab===3){
       if(this.fold>.79)this.crease(3,this.fold);
       else{this.fold=0;this.g.tell('Drag the lid down over the pie');}
     }else if(Math.abs(p.startX)>.258&&Math.abs(p.startX)<1.195&&(p.max<tapThreshold||(p.startX-side)*Math.sign(p.startX)>.066))this.crease(p.tab);
     else this.g.tell('Tap each side tab, then pull down the lid');
   }
   return true;
 }
 crease(side,fold=0){
   this.emit('crease',{side,fold},o=>{
     if(o.stage==='held')this.makeHeld(o);
   });
 }
 act(k,phase){
   if(this.common(k,phase))return true;
   if(phase==='down'&&!this.touch){
     if(k==='alt')this.crease(1);
     if(k==='second')this.crease(2);
     if(k==='main'&&this.order.flaps===3)this.crease(3,.891);
   }
   return true;
 }
 hud(){
   if(this.peek)return this.hudView();
   const o=this.order;
   const items=[];
   if(!(o.flaps&2))items.push(action('second','Right','left'));
   if(!(o.flaps&1))items.push(action('alt','Left','right'));
   if(o.flaps===3)items.push(action('main','Fold','down','major'));
   const hint=o.flaps===3?'Pull the lid all the way down for a crisp finish':'Fold both side tabs toward the center';
   return {mode:'prep',balance:false,title:'',reticle:false,top:this.short(),
     center:'<div class="pie-ticket"><span><b>'+ticketText(o)+'</b> &nbsp; '+esc(menu[o.recipe].name)+'</span><small>'+esc(o.name)+'</small></div>',
     items,hint,stats:ovenStrip(this.game.state)};
 }
}
export class Carry{
 constructor(game,o){
   this.g=game.g;this.game=game;this.id=o.id;this.pier=true;this.data=o;this.pace=.929;this.noOrbit=true;this.noPortal=true;
   this.opened=this.g.elapsed;this.charged=null;this.preserveMovement=true;this.directAim=true;
 }
 get order(){return byOrder(this.game.state,this.id)||this.data;}
 afterWalk(x,z,dt){carryTray(this.g.world,this.g.p,this.order.form==='boxed',x,z,dt);}
 pose(){return this.g.world.pizza?.reach(this.g.p,this.g.s.id,this.id);}
 look({dx,dy}){
   const p=this.g.p;p.yaw=wrap(p.yaw+dx);p.pitch=clamp(p.pitch+dy,-1.382,1.25);return true;
 }
 power(){return this.charged==null?0:tossPower(Math.max(0,performance.now()-this.charged)*.001);}
 start(){this.hands=cookPose(this.data).hands;this.g.camReset=true;this.g.sound.vibrate(12);}
 tick(dt){
   const s=this.game.state,g=this.g,o=holding(s,g.s.id);
   if(g.elapsed-this.opened>.65&&(!o||o.id!==this.id)){
     this.done=true;g.endActivity();return;
   }
   if(this.charged!=null){
     this.guide??=new TrayGuide(g.world);
     this.guide.update(g,this.power(),o?.form==='boxed');
   }
 }
 finish(){
   this.guide?.dispose();this.guide=null;
   if(this.done||this.detached)return;
   const p=this.game;
   if(holding(p.state,this.g.s.id)?.id===this.id)p.request({type:'report',id:this.id},null,()=>{});
 }
 act(k,phase,at,held){
   const g=this.g,game=this.game,d={id:this.id},down=phase==='down';
   if(k==='main'){
     if(down)this.charged=at;
     else if(this.charged!=null){
       this.charged=null;this.guide?.hide();
       if(phase==='up'){
         this.look(g.input.takeLook());
         game.request({...d,type:'throw',power:tossPower(held)},()=>game.done());
       }
     }
     return true;
   }
   if(k==='drop'){
     if(!down)return true;
     if(this.charged!=null){this.charged=null;this.guide?.hide();g.sound.vibrate(9);}
     else game.request({...d,type:'set'},()=>game.done());
     return true;
   }
   if(k==='second'){if(down)game.handoff(this.id);return true;}
   if(k==='book'||k==='list'){if(down)game.tickets();return true;}
   if(k==='use'&&down){
     if(this.g.focus?.id.startsWith('pier-booth-'))return true;
     return false;
   }
   return false;
 }
 hud(){
   const g=this.g,o=this.order,w=this.game;
   const items=[action('main',this.charged!=null?'Throw':'Toss','up','',true),action('drop',this.charged!=null?'Cancel':'Set','down')];
   if(g.net.active)items.push(action('second','Pass','party'));
   items.push(action('book','Tickets','book'));
   const end=o.kind==='counter'?'Pickup · '+o.name:o.kind==='online'?'Pad '+(o.pad+1):'Choose an open table';
   const hint=o.form==='raw'?'Load · West wall by board C':o.form==='baked'&&o.kind!=='table'?'Box · Center island':end;
   const power=this.charged==null?'':'<div class="pie-power"><b style="width:'+this.power()*100+'%"></b></div>';
   return {mode:'pier',items,center:'<div class="pie-tag"><b>'+ticketText(o)+'</b> · '+esc(menu[o.recipe].name)+'</div>'+power,stats:ovenStrip(w.state),hint:esc(this.charged!=null?this.guide?.note||'Aim · Release to toss':hint)};
 }
}
