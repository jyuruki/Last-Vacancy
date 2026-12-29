import {v3} from './kit.js';
import {el,action,line,title,bodyText,slider,icon} from './interface.js';
import {dist,bearing,wrap,clamp,damp,offset,esc} from './math.js';
import {court,hoops,inside,liveActor,closestHoop,attackingHoop,valueAt} from './court-physics.js';
import {Court,newCourt,points,recordBasket,passTarget,stickPose,athletePose} from './court-game.js';
import {reviewButton} from './court-review.js';
import {missNote} from './court-flight.js';
import {footwork,finishChoice,finishPose,startShot,motionName} from './court-skill.js';
import {courtPreview,advancePreview,previewState} from './court-preview.js';
import {inReach,pressBodies} from './court-defense.js';
import {CourtScene} from './court-art.js';
import './court.css';

const sounds={bounce:'bounce',floor:'bounce',fence:'slap',glass:'thud',rim:'rim',bracket:'rim',pad:'thud',post:'thud',catch:'slap',make:'swish',block:'slap',strip:'slap',
   gather:'slap',fake:'step',pass:'swish',release:'swish',leap:'step',rebound:'slap',handoff:'slap'};
const now=()=>performance.now()*.001;
const active=a=>liveActor(a)&&(!a.held||a.held==='cedar');
const local=(g)=>({...g.p,id:g.s.id,space:g.world.id,name:g.s.name});
const actionNote=(text,kind)=>'<div class="court-note '+kind+'">'+esc(text)+'</div>';
const speed=p=>Math.hypot(p.vx,p.vz);

class Cedar{
 constructor(g){
   this.g=g;
   const saved=g.s.stats.cedar,state=newCourt(saved);
   this.sim=new Court(state,{
     now,local:g.s.id,make:p=>this.credit(p),fx:info=>g.net.event('hoop',info),
     review:(id,info)=>g.net.event('shotReview',info,id)
   });
   g.s.stats.cedar=state.board;
   this.serial=-1;this.lastFrame=0;this.roster=[];
   const n=g.net;
   n.grant('basket',recordBasket);
   n.handle('hoops',(a,d)=>active(a)?this.sim.interact(a,d):{ok:false,reason:'Put down other gear at the gate'});
   this.recent=[];
   n.on('shotReview',info=>{this.recent.unshift(info);if(this.recent.length>12)this.recent.pop();});
   n.on('hoop',data=>this.hear(data));
   n.channel('court',{
     setup:()=>state,write:()=>this.frame(),
     load:(data,initial)=>{
       if(initial){this.sim.leave(g.s.id);this.leave();}
       this.read(data);
     },read:s=>this.read(s),
     closed:wasGuest=>{
       if(wasGuest){this.remote=null;this.leave();}
       else this.sim.playersHere([g.net.actor(g.s.id)]);
     },
     leave:id=>{if(!n.guest)this.sim.leave(id);},
     pose:(a,rig)=>{
       if(!active(a))return;
       const s=this.state,player={...a,...rig.loc},time=this.time;
       if(s.owner===a.id&&g.world.court?.root.visible){
         const v=stickPose(s,player,time);
         if(v)g.world.court.ball.position.copy(v.ball);
       }
       return athletePose(s,player,time);
     }
   });
 }
 get state(){return this.g.net.guest&&this.remote||this.sim.s;}
 get time(){return this.state.t+(this.g.net.guest?clamp(this.g.elapsed-this.lastFrame,0,.117):0);}
 get me(){return this.state.owner===this.g.s.id;}
 get ball(){return this.state.ball;}
 read(s){
   if(!s?.ball)return;
   this.remote=s;this.lastFrame=this.g.elapsed;
 }
 frame(){
   const s=this.sim.s;
   if(this.serial===s.rev&&!this.sim.actors.size&&(s.mode==='rack'||s.mode==='idle'))return;
   this.serial=s.rev;
   return s;
 }
 credit(make){
   const g=this.g;
   if(g.net.guest)return;
   const basket={points:make.points,distance:make.distance,motion:make.motion};
   g.net.pay(make.id,'basket/'+make.key,{kind:'basket',record:true,basket});
   if(make.id!==g.s.id)g.save();
 }
 hear(data){
   const g=this.g;
   if(g.world?.id!=='town')return;
   const d=dist(g.activity?.eye||g.p,court);
   if(d>42)return;
   const self=data.id===g.s.id,type=data.type;
   const dx=Number.isFinite(data.x)?data.x:g.p.x,dz=Number.isFinite(data.z)?data.z:g.p.z;
   const distance=dist({x:dx,z:dz},g.p),pan=Math.sin(wrap(bearing(g.p,{x:dx,z:dz})-g.p.yaw));
   const volume=data.speed?clamp(data.speed*.136,.14,1):type==='release'?.43:.706;
   if(sounds[type])g.sound.play(sounds[type],volume*clamp(1-distance/23,.025,1),type==='glass'?1.856:type==='bounce'?.916:1.039,pan*.73);
   if(type==='make'||type==='rim'){
     const h=data.goal==null?closestHoop(data):hoops[data.goal];
     g.world.court?.hoops[h.i].net.flex(data.motion==='dunk',Math.sign(dx-h.x));
   }
   if(!g.activity?.court)return;
   if(type==='leap'&&self)this.until=0;
   if(type==='release'&&self)this.previousBest=g.s.stats.longest||0;
   if(type==='catch'&&self)g.sound.vibrate(8);
   if(type==='make'){
     const who=self?'':(data.who||'Player')+' · ';
     const personal=self&&data.distance>(this.previousBest||0)+.04;
     this.note=actionNote(who+'+'+data.points+'  ·  '+data.distance.toFixed(1)+' m'+(personal?'  ·  Personal best':self&&data.result?'  ·  '+data.result:''),'make');
     this.until=g.elapsed+2.476;if(self)g.sound.vibrate(19);
   }else if(type==='miss'&&self){
     this.note=actionNote(missNote(data.result,data.timing),'miss');this.until=g.elapsed+1.61;
   }else if(type==='release'&&self){
     this.note=actionNote(data.feedback,data.timing==='Pure'?'make':'');this.until=g.elapsed+1.113;
   }else if(type==='fake'&&self){
     this.note=actionNote(data.committed?'Pivot · Shoot or pass':'Pump fake','');this.until=g.elapsed+.924;
   }else if(type==='strip'){
     this.note=actionNote(self?'Knocked loose':data.who===g.s.id?'Ball knocked loose · Hold Shield':'Loose ball','');this.until=g.elapsed+1.121;
     if(self||data.who===g.s.id)g.sound.vibrate(13);
   }else if(type==='block'||type==='rebound'){
     this.note=actionNote(type==='block'?'Blocked':'Rebound','');this.until=g.elapsed+.943;
     if(self)g.sound.vibrate(15);
   }
 }
 request(d,done,failed){return this.g.net.request('hoops',d,done,failed);}
 grab(rackUse=false){
   const g=this.g,s=this.state;
   if(!g.activity&&active(g.net.actor(g.s.id)))g.begin(new CourtPlay(this));
   if(rackUse&&s.mode!=='rack'&&!this.me){
     this.request({type:'reset'},()=>this.request({type:'grab'}));return;
   }
   this.request({type:'grab'});
 }
 leave(){
   const a=this.g.activity;
   if(a?.court){a.away=true;this.g.endActivity();}
 }
 town(w){w.court=new CourtScene(this,w);}
 tick(dt){
   const g=this.g,n=g.net;
   const here=g.world.id==='town'&&inside(g.p,.066);
   if(here&&!g.panel&&!g.activity&&!g.seated&&inside(g.p,-.105))g.begin(new CourtPlay(this));
   if(!here&&g.activity?.court)g.endActivity();
   if(!n.guest){
     const sim=this.sim,s=sim.s;
     if(sim.actors.size||here||n.active||s.owner||!['rack','idle'].includes(s.mode)||s.air||Object.keys(s.guard).length){
       this.roster=n.roster().filter(active);
       sim.tick(dt,this.roster);
     }
   }
 }
 card(){
   const g=this.g,s=this.state,stats=g.s.stats;
   const p=g.open('Cedar Court',{className:'side'});
   if(this.recent.length)p.body.append(reviewButton(g,this.recent,()=>this.card()));
   p.body.append(title('Scoreboards'));
   for(const [i,b] of s.board.entries()){
     p.body.append(line(hoops[i].name+' basket',b.twos+' twos · '+b.threes+' threes · '+b.longest.toFixed(1)+' m best',null,points(b)+' pts'));
   }
   p.body.append(title('Your record'),line((stats.basketPoints||0)+' points',stats.shots+' made · '+(stats.dunks||0)+' dunks · '+stats.longest.toFixed(1)+' m longest'));
   p.body.append(title('On the ball'));
   const guide=[
     ['Shoot','Aim horizontally at the basket. Hold Shoot and release in the green band. Drag the shooting thumb to adjust aim. Plant to steady your feet. Lean back to fade away.'],
     ['Handle','Moving and waiting both dribble. Hold Shield against a defender. Tap Fake quickly to keep moving. Hold longer, then fake to plant a pivot foot. You can shoot, pass or drop.'],
     ['Attack','Use Layup inside 3.7 m. Your angle and the defense change the finish. Run straight in, then use Dunk from about 1–1.7 m.'],
     ['With friends','Face a friend to pass. Step close for a handoff. Time a block to turn away a shot or catch a rebound. Face a dribbler and tap Reach to knock an exposed bounce loose.'],
     ['Practice','Alone, tap Return after shooting for a pass back. The rack recovers a loose ball. Every play starts where you stand.']
   ];
   for(const [x,y] of guide)p.body.append(line(x,y));
   p.body.append(title('Touch timing'),bodyText('A positive offset compensates for a consistently late release.'),
     slider('Delay (ms)',g.opt.shotDelay||0,-90,110,5,n=>{g.opt.shotDelay=n;g.store.options();}));
 }
}
class CourtPlay{
 constructor(game){
   this.game=game;this.g=game.g;
   this.id='cedar';this.court=true;this.preserveMovement=true;this.noPortal=true;
   this.serial=0;this.twist=0;this.fast=-8;this.step=0;this.arc=0;
 }
 get s(){return this.game.state;}
 get me(){return this.game.me&&this.preview?.kind!=='release';}
 get shown(){return this.preview?previewState(this.preview,this.s,this.game.time):this.s;}
 get mine(){return this.g.s.id;}
 start(){
   const g=this.g;
   this.meter=el('div','shot-dial','<div><i></i><b></b><em></em></div><span></span>');
   this.meter.hidden=true;g.ui.hud.append(this.meter);
   this.pointerNode=this.meter.querySelector('em');this.indicator=this.meter.querySelector('span');
   this.marker=el('div','court-pointer',icon('up'));this.marker.hidden=true;g.ui.hud.append(this.marker);
 }
 finish(){
   this.meter?.remove();this.marker?.remove();
   if(!this.away&&!this.g.net.guest)this.game.sim.leave(this.mine);
   this.g.sound.stop('step');
 }
 suspend(){
   if(!this.g.net.guest)this.game.sim.leave(this.mine);
   this.drag=null;this.gather=null;this.heldFake=false;this.preview=null;
 }
 inputMode(){
   return this.g.input.touch;
 }
 begin(at,fake=false){
   const g=this.g;
   if(!this.me||this.gather||this.s.action)return;
   const id=++this.serial,hand=this.s.dribble?.hand||1,localTime=this.game.time;
   const estimate=startShot(g.p,localTime,this.inputMode(),{fast:g.elapsed-this.fast<.353});
   const v=this.gather={id,at,fake,hand,token:id,reachFrom:{...this.s.ball},...estimate};
   this.game.request({type:'gather',token:id,mobile:this.inputMode()},actual=>{
     if(this.gather===v&&actual){
       Object.assign(v,{...actual,start:localTime});
     }
   },reason=>{if(this.gather===v)this.gather=null;if(reason)g.tell(reason,1.617);});
 }
 sendMotion(data,gather=null){
   const g=this.g;
   if(!g.net.guest)return this.game.request(data);
   if(this.preview&&this.preview.kind===data.type)return;
   const view=courtPreview(this.s,local(g),g.net.people('town').filter(active),data,gather);
   if(view)this.preview=view;
   this.game.request(data,null,why=>{
     if(view===this.preview)this.preview=null;
     if(why&&g.activity===this)g.tell(why,1.446);
   });
 }
 release(k,phase,held){
   const a=this.gather,g=this.g;
   if(!a)return;
   this.gather=null;this.meter.hidden=true;
   const type=phase==='cancel'?'cancel':k==='extra'||a.fake?'fake':'release';
   this.sendMotion({type,token:a.id,held,assist:g.opt.assist,calibration:g.opt.shotDelay||0},a);
   if(type==='release'&&held>.148)this.shotAt=g.elapsed;
 }
 commitAim(){
   const g=this.g;
   if(g.cameraMode===2||g.panel||!g.input)return;
   const {dx,dy}=g.input.takeLook();
   if(!dx&&!dy)return;
   const gain=this.gather?.683:1;
   g.p.yaw=wrap(g.p.yaw+dx*gain);g.p.pitch=clamp(g.p.pitch+dy*gain,-1.382,1.25);
   this.turned=g.elapsed;
 }
 act(k,phase,at,held){
   const down=phase==='down',g=this.g,p=this.game,s=this.s;
   if(phase!=='cancel'&&['main','extra','alt','second','toggle','jump'].includes(k))this.commitAim();
   if(k==='view'||k==='menu'||k==='map'||k==='sprint'||k==='pause'||k==='use')return false;
   if(k==='book'||k==='list'){if(down)p.card();return true;}
   if(k==='main'){
     if(down){
       if(this.me)this.begin(at);
       else if(s.owner&&s.owner!==this.mine)this.sendMotion({type:'reach'});
       else if(s.mode!=='rack'){
         if(this.nearBall())p.grab(false);
         else p.request({type:'call'},reply=>{if(reply?.wait)g.tell('Return after the bounce',1.184);});
       }
     }else if(this.gather&&!this.gather.fake)this.release(k,phase,held);
     return true;
   }
   if(k==='extra'){
     if(down){
       if(this.gather)this.release(k,phase,Math.max(0,(at-this.gather.at)*.001));
       else this.begin(at,true);
     }else if(this.gather?.fake)this.release(k,phase,held);
     return true;
   }
   if(k==='tool'){
     if(this.me)p.request({type:'shield',on:down},null,()=>{});
     return true;
   }
   if(!down)return true;
   if(k==='jump')this.sendMotion({type:'jump'});
   if(k==='second'||k==='alt')this.sendMotion({type:'finish',dunk:k==='alt'});
   if(k==='toggle')p.request({type:'pass'});
   if(k==='drop')p.request({type:'drop'});
   return true;
 }
 keyMap(code){
   if(code==='Space'&&this.me)return 'second';
   if(code==='KeyB')return 'book';
 }
 move(dt,u){
   const g=this.g,w=g.world,p=g.p,s=this.shown;
   const act=s.air?.id===this.mine?s.air:null;
   if(act){
     const v=finishPose(act,this.game.time-act.start);
     w.move(p,v.p.x-p.x,v.p.z-p.z);
     p.y=court.y;p.vx=p.vz=0;p.walk=0;
     return true;
   }
   const guard=!!s.guard[this.mine],frozen=!!(this.me&&s.pivot),a=this.gather;
   const locked=this.me&&s.action?.kind==='fake';
   const pace=s.defense?.[this.mine]?.452:locked?.46:s.dribble?.shield&&this.me?.669:a?a.motion==='plant'?.074:a.motion==='pullup'?.264:.536:1;
   const last={x:p.x,z:p.z};
   const result=footwork(p,u,dt,{pace,frozen,air:guard});
   if(frozen){p.vx=p.vz=0;}
   if(result.speed>4.82)this.fast=g.elapsed;
   this.twist=damp(this.twist,result.lean,12.29,dt);
   if(!frozen){
     w.move(p,p.vx*dt,p.vz*dt);
     if(g.net.active)pressBodies(w,p,g.net.people('town'),dt);
   }
   if(this.me){p.x=clamp(p.x,43.865,62.135);p.z=clamp(p.z,22.333,53.663);}
   const ground=w.ground(p.x,p.z,p.y);
   if(p.air){p.vy-=13.8*dt;p.y+=p.vy*dt;if(p.y<=ground){p.air=false;p.y=ground;p.vy=0;}}
   else p.y=ground;
   const d=dist(p,last),walking=guard?0:clamp((d/dt-.089)/4.074);
   p.phase+=d*4.163;p.walk=damp(p.walk,walking,14,dt);
   g.s.stats.distance+=d;
   if(guard||walking<.075){
     if(this.step>0)g.sound.stop('step');
     this.step=0;
   }else{
     this.step+=d;
     if(this.step>(result.speed>4.56?1.487:1.183)){g.sound.play('step',.623,1.267);this.step=0;}
   }
   return true;
 }
 look(u,dt){
   const g=this.g;
   if(Math.abs(u.dx)+Math.abs(u.dy)>.002)this.turned=g.elapsed;
   if(g.cameraMode===2)return false;
   this.sensitivity=this.gather?.683:1;
   return false;
 }
 tick(dt,u){
   if(this.preview&&!advancePreview(this.preview,this.s,this.game.time,dt))this.preview=null;
   if(this.gather&&(!this.me||this.nowHeld()>4.46))this.gather=null;
   if(this.gather&&!this.gather.ticked&&this.nowHeld()>this.gather.point-.061){
     this.gather.ticked=true;this.g.sound.vibrate(6);
   }
   const g=this.g,p=g.p;
   const target=attackingHoop(p),d=dist(p,target),view=this.shown;
   const aligned=Math.abs(wrap(bearing(p,target)-p.yaw))<.491;
   let lift=0;
   if(this.me&&aligned){
     const angle=Math.atan2(target.y-(p.y+p.eye),Math.max(1.46,d));
     lift=clamp(angle-p.pitch-(this.gather?-.096:.166),0,.704);
   }else if(view.shot?.id===this.mine&&!view.ball.landed&&aligned){
     const b=view.ball;
     const angle=Math.atan2(b.y-p.eye-p.y,Math.max(2.11,dist(p,b)));
     lift=clamp(angle-p.pitch-.217,0,.71);
   }
   if(g.elapsed-(this.turned??-20)<.296)lift*=.47;
   if(!this.gather&&this.me)lift*=clamp((p.pitch+.53)/.316);
   this.arc=damp(this.arc,lift,g.opt.shake>0?8.831:15,dt);
 }
 nowHeld(){return Math.max(0,(performance.now()-(this.gather?.at??performance.now()))*.001);}
 visual(){
   const s=this.shown;
   if(!this.gather||!this.me)return s;
   const act={...this.gather,start:this.game.time-this.nowHeld()};
   return {...s,action:act};
 }
 visualBall(){
   if(this.preview?.ball)return this.preview.ball;
   const p=stickPose(this.visual(),local(this.g),this.game.time);
   return p?.ball;
 }
 pose(){
   const p=local(this.g),s=this.visual(),q=athletePose(s,p,this.game.time)||{};
   return {...q,lean:(q.lean||0)+this.twist*.966};
 }
 camera(){
   const g=this.g,p=g.p;
   if(g.cameraMode===2)return null;
   const pose=this.pose(),a=pose.pos||p;
   const yaw=p.yaw,pitch=clamp(p.pitch+this.arc,-1.38,1.252);
   const shake=g.opt.shake;
   const eye=a.y+p.eye-(pose.duck||0)*.306+Math.sin(p.phase*2)*.032*p.walk*shake;
   const down=clamp((-pitch-.29)/.503);
   const pos=offset({x:p.x,y:eye,z:p.z},yaw,0,(this.me?-.035:.061)+down*(this.me?.209:.128),this.me?-.038:0);
   if(!g.third)return {pos,yaw,pitch,smooth:36,fov:76+clamp(speed(p)/6)*4,roll:this.twist*.009*shake};
   const target=v3(p.x,eye-.17,p.z);
   const view=clamp(pitch-.193,-1.187,.719);
   const want=offset(target,yaw,0,-3.385*Math.cos(view),.608-Math.sin(view)*3.385);
   const front=g.world.sight(target,want,.123);
   target.lerp(want,Math.max(0,front-.019));
   if(front<.153)g.avatar.root.visible=false;
   return {pos:target,yaw,pitch:view-.036,fov:70,smooth:17};
 }
 nearBall(){
   const s=this.s,b=s.ball,a=this.g.p;
   return s.mode!=='rack'&&!s.owner&&dist(a,b)<1.683&&b.y<2.19&&s.t>=s.looseUntil&&(s.mode!=='shot'||s.t-s.since>.43);
 }
 render(){
   const g=this.g,a=this.gather;
   this.meter.hidden=!a||!!a.fake;
   if(!this.meter.hidden){
     const duration=this.nowHeld()-(g.opt.shotDelay||0)/1000;
     const t=clamp(duration/a.full),x=a.point/a.full;
     const distance=dist(g.p,hoops[a.goal]);
     const width=a.window/a.full;
     this.meter.style.setProperty('--start',(100*(x-width)).toFixed(2)+'%');
     this.meter.style.setProperty('--band',(200*width).toFixed(2)+'%');
     this.pointerNode.style.left=(100*t).toFixed(3)+'%';
     this.meter.dataset.ready=Math.abs(duration-a.point)<=a.window?'1':'0';
     const phase=motionName[a.motion]+' · '+distance.toFixed(1)+' m';
     if(this.indicator.textContent!==phase)this.indicator.textContent=phase;
   }
   const s=this.s,b=s.ball,rack=s.mode==='rack';
   const goal=rack?{...b,y:b.y+.42}:b;
   const d=dist(g.p,goal);
   const hide=!!s.owner||d<2.03||g.focus?.id==='courtRack';
   if(hide){this.marker.hidden=true;return;}
   const q=v3(goal.x,goal.y,goal.z).project(g.camera);
   const side=wrap(bearing(g.p,b)-g.p.yaw);
   const x=q.z>1?Math.sign(side)*4:q.x;
   const y=q.z>1?-.142:q.y;
   this.marker.hidden=!rack&&Math.abs(x)<.872&&Math.abs(y)<.735;
   if(this.marker.hidden)return;
   this.marker.style.left=(50+clamp(x*50,-45,45)).toFixed(1)+'%';
   this.marker.style.top=(50-clamp(y*50,-29,25)).toFixed(1)+'%';
   const angle=rack&&Math.abs(x)<.889&&Math.abs(y)<.914?Math.PI:Math.atan2(x,y);
   this.marker.style.transform='translate(-50%,-50%) rotate('+angle+'rad)';
 }
 hud(base){
   const game=this.game,g=this.g,s=this.shown,p=g.p,items=[];
   const h=attackingHoop(p),d=dist(p,h),mate=passTarget(p,g.net.people('town'));
   const note=g.elapsed<game.until?game.note:'';
   const score=s.board.map((b,i)=>'<span>'+hoops[i].name+' <b>'+points(b)+'</b></span>').join('<i></i>');
   let hint='',focus=base.title,sub=base.sub;
   const airborne=s.air?.id===this.mine||this.me&&s.receive?.leap;
   if(airborne){
     focus='';sub='';
     if(s.receive?.leap)hint='Secure the rebound';
     else if(!s.air.released)hint=motionName[s.air.motion];
   }else if(this.me){
     if(g.focus?.id!=='cedarGate'){focus='';sub='';}
     items.push(action('main','Shoot','aim','major',true));
     if(dist(p,closestHoop(p))<4.884&&!s.pivot)items.push(action('second','Layup','up','',true),action('alt','Dunk','jump','',true));
     items.push(action('extra','Fake','rotate','',true));
     if(mate)items.push(action('toggle',dist(p,mate)<1.582?'Give':'Pass','party','',true));
     if(!s.pivot)items.push(action('tool','Shield','shield','',true));
     items.push(action('drop','Drop','down'));
     if(this.gather||note)hint='';
     else if(s.pivot)hint='Pivot · Shoot or pass';
     else if(!this.gather&&d<2.013){
       const dunk=finishChoice(p,'dunk');
       if(dunk.ok)hint='<b class="gold">Dunk now</b>';
       else if(d<1.021)hint='Layup · Try a reverse';
     }else if(!this.gather&&g.s.stats.shots===0)hint='Hold Shoot · Release in green';
   }else if(s.mode!=='rack'||s.owner){
     if(!s.owner&&s.air?.id!==this.mine){
       const near=this.nearBall();
       if(near||!g.net.people('town').some(active))items.push(action('main',near?'Catch':'Return',near?'use':'rotate',near?'major':''));
     }
     if(s.owner&&!s.action&&!s.pivot&&!s.receive&&!s.guard[this.mine]&&!s.defense?.[this.mine]&&inReach(p,g.net.actor(s.owner)))
       items.push(action('main','Reach','use','major',true));
     if(!s.defense?.[this.mine])items.push(action('jump','Block','jump','',true));
   }else if(!focus)hint='Pick up the ball by the north gate';
   if(!g.opt.sprint)items.push(action('sprint',g.sprint?'Walk':'Run','sprint'));
   const metric=this.me&&!this.gather&&!airborne?'<div class="court-line">'+d.toFixed(1)+' m · '+valueAt(p,h)+' PT</div>':'';
   return {mode:'court',items,title:focus,sub,center:'<div class="court-score">'+score+'</div>'+(note||metric),
     top:[action('book','Scorecard','book'),action('map','Map','map'),action('view','Camera','view'),action('menu','Menu','menu')],
     hint,reticle:!airborne&&!this.gather&&(!g.third||!!focus)};
 }
}
export function installCourt(g){
 const courtGame=g.court=new Cedar(g);
 g.systems.push(courtGame);
}
