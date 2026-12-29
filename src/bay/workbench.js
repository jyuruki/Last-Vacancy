import {clamp,dist,mix,wrap,money} from './math.js';
import {v3} from './kit.js';
import {action} from './interface.js';
import {craft,craftReason} from './economy.js';
import {benches,workshops,cabinetOffer} from './bench-plan.js';
import {day} from './save.js';
import {CabinetLeads,deckPose} from './cabinet-leads.js';
import {FieldLesson,tablePose} from './field-lesson.js';
import {LensPair,lensPose} from './lens-pair.js';
import {BenchClaims,Pull,gripAt,alongTrack,pressPose,reachBench,returnStroke} from './bench-motion.js';

const townDay=g=>day({time:g.clock()});
const poseFor=(id,u,t,v,panel)=>id==='pool'?tablePose(panel):id==='deck'?deckPose(panel,t):id==='jig'?lensPose(u,v,t):pressPose(u,t);
function inFront(g,b){
 return !g.activity&&!g.seated&&!g.panel&&reachBench({...g.p,space:g.world.id},b);
}
function release(g,id,token){
 if(!g.net.sleeping)g.net.request('bench',{op:'leave',id,token},null,()=>{});
}
export function installBenches(g){
 const net=g.net,claims=new BenchClaims();
 let remote=[],pending=null,next=0;
 const local=()=>g.activity?.id==='workbench'?g.activity:null;
 const current=id=>net.guest?remote.find(n=>n.id===id):claims.owners.get(id);
 const frame=input=>claims.update(g.s.id,input,g.elapsed);
 const snapshot=()=>claims.snapshot();
 const read=entries=>{remote=Array.isArray(entries)?entries:[];};
 const reset=()=>{
   pending=null;remote=[];claims.owners.clear();
   const a=local();
   if(a){a.detached=true;g.endActivity();}
 };
 net.handle('bench',(actor,request)=>claims.command(actor,request,g.elapsed));
 net.channel('bench',{
   setup:snapshot,write:snapshot,read,
   load(data,initial){if(initial)reset();read(data);},
   intent:()=>local()?.frame(),
   anchor(actor,next,input){
     if(input&&next.space==='town')claims.update(actor.id,input,g.elapsed);
     return false;
   },
   allows:(actor,op)=>!claims.owners.size||op==='bench'||op==='release'||!claims.byPlayer(actor.id),
   leave:id=>claims.free(id),closed:reset,
   sleep(){pending=null;claims.free(g.s.id);},
   pose(actor){
     if(actor.space!=='town'||actor.held!=='workbench')return;
     const active=net.guest?remote.find(c=>c.owner===actor.id):claims.byPlayer(actor.id);
     if(active&&dist(actor,benches[active.id].stand)<.274)return poseFor(active.id,active.u,active.finish,active.v,active.panel);
   }
 });
 g.benchStatus=b=>{
   const c=current(b.id);
   if(c)return 'Bench in use';
   if(b.id==='pool')return 'Try the three powers · Free';
   if(b.id==='deck'){
     const {why,recipe}=cabinetOffer(g.s,townDay(g));
     if(why)return 'Practice · '+why;
     if(!inFront(g,b))return 'Stand at the front';
     return money(recipe.cost)+' · 3 copper scrap + 2 steel';
   }
   const reason=craftReason(g.s,b.recipe);
   if(reason)return reason;
   if(!inFront(g,b))return 'Stand at the front';
   return b.id==='press'?'4 copper scrap → 2 bars':'2 copper bars · 2 quartz';
 };
 g.beginBench=b=>{
   if(pending)return;
   if(b.id!=='deck'&&b.id!=='pool'&&craftReason(g.s,b.recipe))return g.recipe(b.recipe);
   if(!inFront(g,b))return g.tell('Stand in front of the bench');
   if(g.store.stale||g.store.blocked)return g.tell('Reopen your household before crafting');
   const attempt=pending={};
   net.request('bench',{op:'take',id:b.id},token=>{
     if(pending!==attempt||!inFront(g,b)||g.suspended){
       if(pending===attempt)pending=null;
       release(g,b.id,token);return;
     }
     pending=null;
     g.begin(new Work(g,b,token,frame));
   },why=>{if(pending===attempt){pending=null;g.tell(why);}});
 };
 g.systems.push({
   tick(){
     if(!net.guest&&claims.owners.size&&g.elapsed>=next){
       next=g.elapsed+.247;
       claims.expire(g.elapsed,id=>net.actor(id));
     }
     const a=local();
     if(!a)return;
     const c=current(a.b.id);
     const owns=c?.owner===g.s.id&&c.token===a.token;
     if(owns)a.confirmed=true;
     if(!owns&&(a.confirmed||a.age>1.72)){
       a.detached=true;g.endActivity();
       if(!a.made)g.tell('Bench released');
     }
   },
   draw(dt){
     const rigs=g.world?.benchRigs;
     if(!rigs)return;
     for(const id of workshops){
       const rig=rigs[id],c=current(id),a=local();
       if(!rig)continue;
       const state=a?.b.id===id?a:c?.owner!==g.s.id?c:null;
       const u=state?.u||0,v=state?.v||0;
       const t=state===a&&a?a.finishTime:state?.finish??-1;
       const panel=state?.lesson?.state||state?.leads?.state||state?.panel;
       const changed=rig.panel!==panel&&(!panel||!rig.panel||panel.some((v,i)=>rig.panel[i]!==v));
       if(rig.u!==u||rig.t!==t||rig.v!==v||changed){
         rig.set(u,t,v,panel);rig.u=u;rig.t=t;rig.v=v;rig.panel=panel;
       }
       rig.tick?.(dt);
     }
   }
 });
}

class Work{
 constructor(g,b,token,update){
   this.update=update;
   this.g=g;this.b=b;this.token=token;this.id='workbench';
   this.blockFocus=this.blockUse=this.lockMove=this.noRescue=this.noOrbit=this.noPortal=this.surface=true;
   this.age=0;this.finishTime=-1;this.u=this.v=0;
   if(b.id==='pool')this.lesson=new FieldLesson(g,b);
   else if(b.id==='deck'){
     this.leads=new CabinetLeads();this.offer=cabinetOffer(g.s,townDay(g));
     this.lastMask=this.lastBad=0;
   }else if(b.id==='jig')this.jig=new LensPair();
   else this.pull=new Pull();
 }
 start(){
   const p=this.g.p;
   Object.assign(p,{walk:0,duck:false,air:false,vx:0,vy:0,vz:0,wave:0,reach:0});
   this.g.sound.play('tap',.57);this.g.net.announce();
 }
 frame(){
   const panel=this.lesson?.state||this.leads?.state;
   return {id:this.b.id,token:this.token,u:this.u,v:this.v,finish:this.finishTime,...(panel?{panel}:{})};
 }
 finish(){if(!this.detached)release(this.g,this.b.id,this.token);}
 suspend(){this.g.endActivity();}
 look(){return true;}
 get made(){return this.finishTime>=0;}
 get canTouch(){
   if(!this.ready||this.made||this.pending)return false;
   if(this.jig)return !this.jig.complete;
   return this.pull?.stage!=='contact';
 }
 act(k,phase,at,held){
   if(phase==='down'&&['menu','pause','drop','view'].includes(k)){
     this.g.endActivity();return true;
   }
   if(this.lesson){if(this.ready)this.lesson.act(k,phase);return true;}
   if(k==='second'&&this.leads?.ready&&this.armed&&this.canTouch&&phase==='down')this.contact();
   if(k==='main'&&this.canTouch){
     if(this.leads)this.leads.act(phase,held);
     else if(this.jig)this.jig.act(phase,held);
     else if(phase==='down')this.pull.start('key');
     else this.pull.release('key',phase==='cancel',held);
   }
   return true;
 }
 grip(u){return this.screen(gripAt(u));}
 screen(h){
   const c=this.b.local(h.x,h.y,h.z);
   const p=v3(c.x,c.y,c.z).project(this.g.camera);
   return {x:(1+p.x)*innerWidth*.5,y:(1-p.y)*innerHeight*.5};
 }
 pointer(phase,p){
   if(!this.canTouch)return true;
   if(this.lesson){this.lesson.pointer(phase,p,h=>this.screen(h));return true;}
   if(this.leads){
     this.leads.pointer(phase,p,h=>this.screen(h),clamp(innerHeight*.135,46,94));return true;
   }
   if(this.jig){
     this.jig.pointer(phase,p,h=>this.screen(h),clamp(innerHeight*.176,58,98));
     return true;
   }
   if(phase==='down'){
     const a=this.grip(this.u);
     if(Math.hypot(a.x-p.x,a.y-p.y)>clamp(innerHeight*.167,56,94)||!this.pull.start(p))return true;
     p.finalPoint=true;
     p.track=Array.from({length:21},(_,i)=>this.grip(i/20).y);
     p.shift=p.y-a.y;
   }else if(phase==='move'&&p.track)this.pull.move(p,alongTrack(p.track,p.y-p.shift));
   else this.pull.release(p,phase==='cancel');
   return true;
 }
 contact(){
   const {g,b,token}=this;
   if(this.pending||this.made)return;
   this.pending=true;
   if(!g.net.guest)this.update(this.frame());
   g.net.request('bench',{op:'contact',token,id:b.id},()=>{
     if(g.activity!==this||g.suspended||this.made)return;
     const recipe=this.offer?.recipe||b.recipe;
     if(this.offer?.practice){
       this.finishTime=0;g.sound.play('clank',.67);g.sound.vibrate(17);return;
     }
     const why=g.store.stale||g.store.blocked||!g.store.checkCurrent()?
       'Reopen your household before crafting':craft(g.s,recipe,townDay(g));
     if(why){g.endActivity();g.tell(why,2,'warn');return;}
     this.finishTime=0;g.sound.play(this.jig?'tap':'clank',.84);g.sound.vibrate(26);
     g.save();if(recipe.home)g.homeChanged();g.net.announce();
   },why=>{if(g.activity===this){g.endActivity();g.tell(why);}});
 }
 tick(dt){
   const {g,b,pull}=this,p=g.p;
   this.age+=dt;
   if(!this.ready){
     const d=dist(b.stand,p),t=clamp(3.975*dt/Math.max(d,.001));
     g.world.move(p,(b.stand.x-p.x)*t,(b.stand.z-p.z)*t);
     p.yaw=wrap(p.yaw+wrap(b.yaw-p.yaw)*clamp(17*dt));p.pitch=mix(p.pitch,-.354,clamp(dt*17));
     if(d<.009&&this.age>.236){
       this.ready=true;Object.assign(p,b.stand);
     }else if(this.age>1.42){
       g.endActivity();g.tell('Move closer to the bench');return;
     }
   }else if(this.lesson)this.lesson.tick(dt);
   else if(this.made){
     const old=this.finishTime;
     this.finishTime+=dt;
     if(this.leads){
       if(this.finishTime>1.32){
         g.endActivity();
         g.tell(this.offer.practice?'Practice complete · No parts spent':'Reclaimed arcade · Garage shelf',2,'reward');
       }
       return;
     }
     if(!this.jig)this.u=returnStroke(this.finishTime);
     if(this.jig&&old<.319&&this.finishTime>=.319)g.sound.play('clank',.55);
     if(!this.jig&&old<.437&&this.finishTime>=.437)g.sound.play('drawer',.47);
     if(this.finishTime>1.563){
       g.endActivity();g.tell(this.jig?'Beacon lamp · Garage shelf':'2 copper bars',2,'reward');return;
     }
   }else if(this.leads){
     const deck=this.leads;deck.tick(dt);
     if(this.lastMask!==deck.mask){
       this.lastMask=deck.mask;
       g.sound.vibrate(deck.ready?21:11);g.sound.play(deck.wired?'clank':'tap',.57);
       if(deck.ready)this.litAt=this.age;
     }
     if(deck.ready&&this.age-this.litAt>.382)this.armed=true;
     if(this.lastBad!==deck.bad){
       this.lastBad=deck.bad;g.sound.play('thud',.45);g.sound.vibrate(8);
       this.reject=this.age+1.279;
     }
   }else if(this.jig){
     const start=this.jig.seated;
     const hit=this.jig.tick(dt);
     this.u=this.jig.slots[0].u;this.v=this.jig.slots[1].u;
     if(this.jig.seated>start){g.sound.vibrate(10);g.sound.play('tap',.58);}
     if(hit)this.contact();
   }else{
     const hit=pull.tick(dt);
     this.u=pull.u;
     if(this.u>=.93&&!this.atStop){g.sound.vibrate(11);g.sound.play('tap',.57);}
     this.atStop=this.u>=.93;
     if(hit)this.contact();
   }
   if(!g.net.guest)this.update(this.frame());
 }
 camera(){
   if(this.lesson&&this.ready)return this.lesson.camera();
   const {p}=this.g;
   return {pos:v3(p.x,p.y+1.648,p.z),yaw:p.yaw,pitch:this.ready?(this.leads?-.256:this.jig?-.317:-.49):p.pitch,fov:67,smooth:28};
 }
 pose(){return this.ready?{...poseFor(this.b.id,this.u,this.finishTime,this.v,this.lesson?.state||this.leads?.state),first:true}:{first:true};}
 hud(){
   if(this.lesson)return this.lesson.hud();
   const ready=this.canTouch;
   if(this.leads){
     const d=this.leads,practice=this.offer.practice,cost=practice?'':money(this.offer.recipe.cost);
     const control=d.ready?this.armed?action('second',practice?'Done':'Box '+cost,'check','major'):null:
       d.wired?action('main','Clip','down','major'):action('main','Fit','up','major');
     const info=this.made?practice?'Test passed':'Garage shelf':practice?'Practice · '+this.offer.why:
       'Repair · '+cost+' + 3 copper + 2 steel';
     const hint=d.ready?practice?'Power on · Practice only':'Power on · Box to send home':
       d.wired?'Tap both side clips':this.age<this.reject?'Match the symbols on each plug':
       'Drag plugs to matching symbols or hold Fit · '+d.count+'/3';
     return {mode:'bench',balance:false,reticle:false,top:[action('menu','Leave','close')],
       items:ready&&control?[control]:[],hint:ready?hint:'',info:'<div class="pill">'+info+'</div>'};
   }
   if(this.jig){
     const hint=!ready?'':this.jig.seated?'Fit the second lens to finish':'Drag both lenses to the lamp or hold Fit twice';
     return {mode:'bench',balance:false,reticle:false,top:[action('menu','Leave','close')],
       items:ready?[action('main','Fit','up','major')]:[],hint,
       info:'<div class="pill">'+(this.made?'Beacon lamp':'Beacon · 2 bars + 2 quartz')+'</div>'};
   }
   const hint=!ready?'':this.pull.stage==='pull'?'':this.pull.want>=.93?'Release to form the bars':'Drag the handle down or hold Pull';
   return {mode:'bench',balance:false,reticle:false,top:[action('menu','Leave','close')],
     items:ready?[action('main','Pull','down','major')]:[],hint,
     info:'<div class="pill">Copper press</div>',
     center:this.made?'':'<div class="pill">4 copper scrap → 2 bars</div>'};
 }
}
