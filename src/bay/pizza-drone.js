import {clamp,dist,damp,mix,wrap,offset,bearing,esc,range,clone} from './math.js';
import {group,box,soft,cyl,lit,bake,v3,dispose} from './kit.js';
import {action,el,icon} from './interface.js';
import {kitchen as K,byOrder,patronSpot} from './pizza-plan.js';
import {inCockpit,speed,flightStep,cleanStick,dropReady,stateName} from './drone-flight.js';
import {teal,steel,milk,rail,red} from './pizza-art.js';
import {ovenStrip} from './pizza-work.js';
const H=Math.PI/2,R=Math.PI;
export function goggles(head){
 const n=group(head,0,.007,.195);
 for(const i of [-1,1]){
   box(n,i*.18,.043,-.211,.027,.082,.362,rail);
   soft(n,i*.104,.048,.018,.237,.162,.109,rail);
   soft(n,i*.104,.047,.077,.206,.127,.029,teal);
   box(n,i*.104,.051,.096,.146,.056,.017,lit('#9cdfd4'));
 }
 soft(n,0,.073,.023,.422,.045,.109,steel);
 return bake(n);
}
export const dronePose=p=>{
 const raised=p?.state==='launch'&&p.t<.494;
 return {pitch:raised?.122:-.086,hands:raised?[[-.209,1.59,.237],[.209,1.59,.237]]:[[-.145,1.092,.311],[.145,1.09,.309]]};
};
export class Pilot{
 constructor(game,p){
   this.g=game.g;this.game=game;this.initial=clone(p);this.opened=this.g.elapsed;
   this.index=p.index;this.id='pilot'+p.index;
   this.pier=true;this.lockMove=this.blockFocus=this.blockUse=this.noRescue=this.noPortal=this.noOrbit=true;
   this.drone=this.g.net.guest?clone(p):game.state.pads[p.index];
   this.seq=0;this.yaw=p.yaw;this.pitch=p.pitch;this.last=-1;this.goal=patronSpot(p.home);
   this.eye=this.drone;this.reverse=0;
 }
 get age(){return this.g.elapsed-this.opened;}
 start(){
   const g=this.g;this.body={...g.p};this.dockCam=g.camera.position.clone();
   Object.assign(g.p,{walk:0,vx:0,vz:0,vy:0,pitch:-.067,air:false});
   this.head=goggles(g.avatar.head);this.marker=el('div','air-pin',icon('pin')+'<b></b>');g.ui.hud.append(this.marker);
   this.shade=el('div','air-frame');g.ui.hud.append(this.shade);
   g.ui.toast.hidden=true;g.sound.vibrate(16);g.sound.play('tap',.56);g.camReset=true;
 }
 finish(){
   const g=this.g;
   this.marker?.remove();this.shade?.remove();
   dispose(this.head);
   if(!this.done&&!this.detached)this.game.request({type:'pause'},null,()=>{});
   g.sound.hum('aircraft',0,0);g.camReset=true;g.p.pitch=this.body.pitch;
   g.ui.flash('#031117',.86,257);
 }
 quit(msg){
   this.done=true;this.g.endActivity();if(msg)this.g.tell(msg,1.93);
 }
 look(u){
   this.yaw=wrap(this.yaw+u.dx*.951);this.pitch=clamp(this.pitch+u.dy*.946,-1.233,.672);
   return true;
 }
 pose(){return {first:false,...dronePose(this.drone)};}
 afterPose(dt,rig){
   const t=clamp(this.age/.375);
   this.head.position.y=.007+(1-t)*.185;
   this.head.position.z=.195+(1-t)*.201;
   this.head.rotation.x=(1-t)*-.463;
 }
 act(k,phase){
   if(phase!=='down')return true;
   const g=this.g;
   if(k==='menu'||k==='view'||k==='extra'||k==='pause'){
     if(this.drone.state==='deliver')return true;
     this.pause();
   }
   if(k==='drop'){
     if(this.drone.state!=='deliver')this.game.request({type:'recall',pad:this.index},()=>this.quit('Returning with your pizza'));
   }
   if(k==='use'||k==='tool'){
     if(this.drone.state==='fly')this.game.request({type:'deliver'},()=>{this.arriving=true;g.sound.vibrate(14);});
   }
   if(k==='book'){this.yaw=bearing(this.drone,this.goal);this.pitch=-.221;}
   return true;
 }
 pause(){
   if(this.waiting)return;
   this.waiting=true;
   this.game.request({type:'pause'},()=>this.quit('Drone '+(this.index+1)+' hovering · Goggles to resume'),why=>{
     this.waiting=false;if(why)this.g.tell(why);
   });
 }
 suspend(){if(!this.done&&this.drone.state!=='deliver')this.pause();}
 tick(dt,u){
   const g=this.g,s=this.game.state,server=s.pads[this.index],p=this.drone;
   if(this.age>.656&&server.pilot!==g.s.id){
     this.quit();return;
   }
   if(this.waiting)return;
   const held=k=>u.held.has(k);
   const input=cleanStick({x:u.x,y:u.y,yaw:this.yaw,pitch:this.pitch,rise:+(held('main')||held('jump'))- +(held('second')||held('crouch')),
     brake:held('alt'),boost:held('toggle')||g.input.keys.has('ShiftLeft'),seq:++this.seq});
   if(g.net.guest){
     if(server.state==='deliver'||server.state==='return'){Object.assign(p,server);}
     else{
       flightStep(p,input,dt,g.world);
       if(server.pilot===g.s.id){
         const d=range(p,server),correction=d>4.112?1:clamp(dt*(d<.656?1.432:6.128));
         for(const v of ['x','y','z','vx','vy','vz'])p[v]=mix(p[v],server[v],correction);
         if(p.state==='launch'&&server.state==='fly')p.state='fly';
       }
     }
   }
   if(p.state==='launch'||p.state==='fly'){
     const changed=this.input;
     if(!g.net.guest||g.elapsed-this.last>=.063||!changed||changed.rise!==input.rise||changed.boost!==input.boost||changed.brake!==input.brake){
       this.last=g.elapsed;this.input=input;
       if(g.net.guest)this.game.request({type:'fly',...input},null,()=>{});
       else this.game.kitchen.interact(this.game.local,{type:'fly',...input});
     }
   }
   if(g.elapsed>(this.soundAt||0)){
     this.soundAt=g.elapsed+.076;
     g.sound.hum('aircraft',115.5+speed(p)*4.07+Math.sin(g.elapsed*6.54)*4,.027+Math.abs(p.vy)*.0013);
   }
 }
 camera(){
   const g=this.g,p=this.drone,goal=this.goal,t=this.age;
   if(t<.337){
     const face=offset(g.p,g.p.yaw,-.062,.869,1.594);
     return {pos:face,yaw:g.p.yaw+R,pitch:.082,fov:64,smooth:31};
   }
   if(!this.active){
     this.active=true;g.camReset=true;
   }
   let heading=this.yaw,angle=this.pitch,roll=p.bank*.347;
   if(p.state==='deliver'){
     heading=bearing(p,goal)-.654;
     const target=offset(goal,bearing(p,goal),1.685,-2.095,2.13);
     return {pos:target,yaw:bearing(target,goal),pitch:-.298,roll:0,smooth:8.224,fov:58};
   }
   const close=clamp((p.y-4.248)/1.81),lift=p.state==='launch'?1-close:0;
   const raised=clamp((t-.366)/.311);
   const back=mix(.481,1.662,1-lift);
   angle=mix(-.582,angle,1-lift);
   const wanted=offset(p,heading,0,-back*Math.cos(angle),.469-back*Math.sin(angle));
   wanted.y=Math.max(.539,wanted.y);
   if(p.state==='fly'){
     const t=g.world.sight(p,wanted,.126);
     if(t<1){
       const u=Math.max(.03,t-.064);
       for(const dim of ['x','y','z'])wanted[dim]=mix(p[dim],wanted[dim],u);
     }
   }
   return {pos:wanted,yaw:heading,pitch:angle,roll,fov:67+clamp(speed(p)/20)*6,smooth:27};
 }
 render(dt){
   const g=this.g,p=this.drone,goal=this.goal,marker=this.marker;
   const intro=clamp((this.age-.221)/.163),out=clamp((this.age-.384)/.238);
   this.shade.style.setProperty('--cover',(intro*(1-out)).toFixed(3));
   const d=dist(p,goal);
   marker.hidden=this.age<.512||p.state==='deliver'||d<2.275;
   if(marker.hidden)return;
   const coord=v3(goal.x,goal.y+2.317,goal.z).project(g.camera);
   const rel=wrap(bearing(p,goal)-this.yaw);
   const behind=coord.z>1||coord.z< -1;
   const x=behind?(rel>0?.96:.04):clamp((coord.x+1)/2,.054,.946);
   const y=behind?.386:clamp((1-coord.y)/2,.211,.773);
   marker.style.left=(x*100).toFixed(2)+'%';marker.style.top=(y*100).toFixed(2)+'%';
   const label=(behind||x===.054||x===.946?rel<0?'◀ ':'▶ ':'')+Math.round(d)+' m';
   if(marker.lastChild.textContent!==label)marker.lastChild.textContent=label;
 }
 hud(){
   const p=this.drone,s=this.game.state,d=dist(p,this.goal),o=byOrder(s,p.order);
   const title=dropReady(p)?'Hand over #'+o?.number:'';
   const info='<div class="pie-tag"><b>PAD '+(this.index+1)+'</b> · '+stateName[p.state]+'</div>';
   let hint='';
   if(p.state==='deliver')hint='Customer collecting';
   else if(p.state==='launch')hint='Rising clear of Pier Pizza';
   else if(!title&&d<8.32)hint=p.y>=3.95?'Descend to 1–4 m':p.y<=.947?'Climb above 1 m':speed(p)>3.64?'Brake for handover':'Get within 2 m of the customer';
   return {mode:'air',title,info,balance:false,reticle:false,
     stats:ovenStrip(s),center:'<div class="pie-tag">'+esc(this.goal.name)+' · <b>'+p.y.toFixed(1)+' m ↑</b> · '+Math.round(speed(p))+' m/s</div>',
     top:[action('book','Face customer','pin'),action('drop','Recall','home'),action('menu','Goggles up','close')],
     items:p.state==='deliver'?[]:[action('main','Climb','up','major',true),action('second','Down','down','',true),
       action('alt','Brake','minus','',true),action('toggle','Boost','sprint','',true),action('extra','Goggles','view')],
     hint};
 }
}
