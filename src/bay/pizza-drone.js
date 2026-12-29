import {clamp,dist,mix,wrap,offset,bearing,esc,clone} from './math.js';
import {group,box,soft,lit,bake,v3,dispose} from './kit.js';
import {action,el,icon} from './interface.js';
import {byOrder,patronSpot} from './pizza-plan.js';
import {speed,flightStep,cleanStick,approach,stateName,flightCommand,pilotToken,alignFlight} from './drone-flight.js';
import {flightSight} from './airspace.js';
import {teal,steel,rail} from './pizza-art.js';
import {ovenStrip} from './pizza-work.js';
const R=Math.PI;
const approachText={down:'Descend to 1–4 m',up:'Climb above 1 m',near:'Move within 2 m of the customer',
 street:'Move to the street side'};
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
   this.eye=this.drone;this.history=[];this.token=pilotToken(p);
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
   g.ui.hud.classList.remove('air-braking');this.marker?.remove();this.shade?.remove();
   dispose(this.head);
   if(!this.done&&!this.detached&&!g.net.sleeping)this.game.request(flightCommand(this.initial,'pause'),null,()=>{});
   g.sound.hum('aircraft',0,0);g.camReset=true;g.p.pitch=this.body.pitch;
   g.ui.flash('#031117',.86,257);
 }
 quit(msg){
   this.done=true;
   if(this.g.activity!==this)return;
   this.g.endActivity();if(msg)this.g.tell(msg,1.93);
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
     if(this.drone.state!=='deliver'&&!this.returning){
       this.returning=true;
       this.game.request(flightCommand(this.initial,'recall'),()=>this.quit('Returning with your pizza'),
         why=>{this.returning=false;if(why&&g.activity===this)g.tell(why);});
     }
   }
   if(k==='use'||k==='tool'){
     if(this.drone.state==='fly'&&!this.arriving&&!this.returning){
       this.arriving=true;
       this.game.request(flightCommand(this.initial,'deliver'),()=>g.sound.vibrate(14),
         why=>{this.arriving=false;if(why&&g.activity===this)g.tell(why);});
     }
   }
   if(k==='book'){
     const p=this.drone,d=dist(p,this.goal);
     this.yaw=d>.274?bearing(p,this.goal):this.goal.front>0?0:R;
     this.pitch=clamp(Math.atan2(1.466-p.y,Math.max(d,.678))-.083,-1.17,-.186);
   }
   return true;
 }
 pause(){
   if(this.done)return;
   // Hiding Safari sends an away pose which already releases all claims.
   // Never keep the camera or touch pointers waiting on a round trip.
   this.flightInput=undefined;
   const net=this.g.net;
   if(!net.guest||!net.sleeping&&!net.waiting)this.game.request(flightCommand(this.initial,'pause'),null,()=>{});
   this.quit(this.arriving||this.returning?'Goggles up':'Drone '+(this.index+1)+' hovering · Goggles to resume');
 }
 suspend(){if(!this.done&&this.drone.state!=='deliver')this.pause();}
 tick(dt,u){
   const g=this.g,s=this.game.state,server=s.pads[this.index],p=this.drone;
   const owns=server.pilot===g.s.id&&pilotToken(server)===this.token;
   if(!owns&&(this.confirmed||this.age>1.381)){this.quit();return;}
   if(owns)this.confirmed=true;
   const held=k=>u.held.has(k);
   const input=cleanStick({x:u.x,y:u.y,yaw:this.yaw,pitch:this.pitch,rise:+(held('main')||held('jump'))- +(held('second')||held('crouch')),
     brake:this.arriving||this.returning||held('alt'),boost:held('toggle')||g.input.keys.has('ShiftLeft'),seq:++this.seq});
   if(g.net.guest){
     if(owns&&this.observed!==server){
       alignFlight(p,server,this.history,s.t,g.world);
       this.observed=server;
     }
     if(p.state==='launch'||p.state==='fly'){
       this.history.push(input);
       if(this.history.length>90)this.history.shift();
       flightStep(p,input,dt,g.world);
     }
   }
   if(p.state==='launch'||p.state==='fly'){
     const changed=this.input;
     this.input=input;
     const command=flightCommand(this.initial,'fly',input);
     if(g.net.guest){
       // Share controls on the normal pose channel. Button edges go now,
       // without waiting for the next pose or filling the RPC reply queue.
       this.flightInput=command;
       if(!changed||changed.rise!==input.rise||changed.boost!==input.boost||changed.brake!==input.brake||
         !!(changed.x||changed.y)!==!!(input.x||input.y))g.net.announce();
     }else this.game.kitchen.interact(this.game.local,command);
   }else this.flightInput=undefined;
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
     const target=offset(goal,goal.front>0?0:R,2.137,-2.244,2.062);
     const aim={...goal,z:goal.z+goal.front*.431};
     return {pos:target,yaw:bearing(target,aim),pitch:-.297,roll:0,smooth:10.6,fov:58};
   }
   const close=clamp((p.y-4.248)/1.81),lift=p.state==='launch'?1-close:0;
   const back=mix(.481,1.662,1-lift);
   angle=mix(-.582,angle,1-lift);
   // Swing out only on final approach so the parcel cannot hide the
   // customer. Keep the same bearing for stick input throughout the turn.
   const d=dist(p,goal),near=clamp((6.32-d)/4.4)*clamp((6.7-p.y)/3.31)*clamp(1-speed(p)/9.4);
   const side=near*1.529;
   const wanted=offset(p,heading,side,-back*Math.cos(angle),.469-back*Math.sin(angle));
   heading=wrap(heading-Math.atan2(side,back+.58));
   angle=mix(angle,-.31,near*.622);
   wanted.y=Math.max(.539,wanted.y);
   if(p.state==='fly'){
     const t=flightSight(g.world,p,wanted);
     if(t<1){
       const u=Math.max(.03,t-.064);
       for(const dim of ['x','y','z'])wanted[dim]=mix(p[dim],wanted[dim],u);
       if(t<.621&&flightSight(g.world,p,g.camera.position)<.997)g.camReset=true;
     }
   }
   return {pos:wanted,yaw:heading,pitch:angle,roll,fov:67+clamp(speed(p)/20)*6,smooth:27};
 }
 render(dt){
   const g=this.g,p=this.drone,goal=this.goal,marker=this.marker;
   const intro=clamp((this.age-.221)/.163),out=clamp((this.age-.384)/.238);
   this.shade.style.setProperty('--cover',(intro*(1-out)).toFixed(3));
   const d=dist(p,goal),cue=approach(p,goal),slow=cue==='brake';
   if(slow&&!this.braking&&!this.input?.brake&&g.elapsed>=(this.buzzAfter||0)){
     this.buzzAfter=g.elapsed+2.6;g.sound.vibrate(18);
   }
   if(this.braking!==slow){
     g.ui.hud.classList.toggle('air-braking',slow);
     marker.classList.toggle('slow',slow);this.braking=slow;
   }
   const under=d<2.46&&(cue==='down'||slow&&p.y>4);
   marker.hidden=this.age<.512||p.state==='deliver'||cue==='ready'||d<2.46&&cue==='up';
   if(marker.hidden)return;
   const coord=v3(goal.x,goal.y+2.317,goal.z).project(g.camera);
   const rel=wrap(bearing(p,goal)-this.yaw);
   const behind=coord.z>1||coord.z< -1;
   const x=under?.5:behind?(rel>0?.96:.04):clamp((coord.x+1)/2,.054,.946);
   const y=under?.755:behind?.386:clamp((1-coord.y)/2,.211,.773);
   marker.style.left=(x*100).toFixed(2)+'%';marker.style.top=(y*100).toFixed(2)+'%';
   const label=slow?'Brake':under?'↓ '+Math.round(p.y-2)+' m':(behind||x===.054||x===.946?rel<0?'◀ ':'▶ ':'')+Math.round(d)+' m';
   if(marker.lastChild.textContent!==label)marker.lastChild.textContent=label;
 }
 hud(){
   const p=this.drone,s=this.game.state,cue=approach(p,this.goal),o=byOrder(s,p.order);
   const title=cue==='ready'?'Hand over #'+o?.number:'';
   const info='<div class="pie-tag"><b>PAD '+(this.index+1)+'</b> · '+stateName[p.state]+'</div>';
   let hint='';
   if(p.state==='deliver')hint='Customer collecting';
   else if(p.state==='launch')hint='Rising clear of Pier Pizza';
   else if(!title&&p.edge)hint=p.edge;
   else hint=approachText[cue]||'';
   return {mode:'air',title,info,balance:false,reticle:false,
     stats:ovenStrip(s),center:'<div class="pie-tag">'+esc(this.goal.name)+' · <b>'+p.y.toFixed(1)+' m ↑</b> · '+Math.round(speed(p))+' m/s</div>',
     top:[action('book','Face customer','pin'),action('drop','Recall','home'),action('menu','Goggles up','close')],
     items:p.state==='deliver'?[]:[action('main','Climb','up','major',true),action('second','Down','down','',true),
       action('alt','Brake','minus','',true),action('toggle','Boost','sprint','',true),action('extra','Goggles','view')],
     hint};
 }
}
