import {clamp,dist,wrap,damp,bearing,mix,range,hitCircleBox} from './math.js';
import {airNear,overlaps,flightBounds,rotor as radius,belly as below,crown as above,escapeCover,exitCover} from './airspace.js';
import {kitchen,patronSpot,nearPizza} from './pizza-plan.js';

const success=data=>({ok:true,data}),fail=reason=>({ok:false,reason});
export const maxAltitude=flightBounds.y[1],shaftTop=6.363;
export const flightStates=['launch','hover','fly'];
export const stateName={rest:'Available',armed:'Loaded',launch:'Launching',hover:'Hovering',fly:'Piloted',deliver:'Handover',return:'Returning',recall:'Recall'};
export const droneAt=(i)=>({
 index:i,x:kitchen.pads[i].x,y:kitchen.pads[i].y,z:kitchen.pads[i].z,vx:0,vy:0,vz:0,yaw:0,pitch:-.151,bank:0,lean:0,
 order:'',pilot:'',state:'rest',t:0,bumped:0,dist:0,cruise:0,stamp:0,home:-1,seq:-1,epoch:0,exit:null,edge:''
});
// A control belongs to one loading and one continuous session on one pad.
// A second pilot (or the same player returning) always gets a new token.
export const pilotToken=p=>p.order+'.'+(p.epoch||0);
export const flightCommand=(p,type,fields)=>({...fields,type,pad:p.index,token:pilotToken(p)});
export const inCockpit=(state,id)=>state.pads.find(p=>p.pilot===id);
export function startDelivery(p,order){
 Object.assign(p,droneAt(p.index),{order:order.id,home:order.home,state:'armed'});
 p.yaw=bearing(p,patronSpot(order.home));
}
function still(p){
 p.vx=0;p.vy=0;p.vz=0;p.bank=0;p.lean=0;
}
export function hover(p){
 if(!flightStates.includes(p.state))return;
 still(p);p.epoch=(p.epoch||0)+1;p.state='hover';p.pilot='';p.t=0;p.seq=-1;
}
export function takePilot(p,actor){
 if(!nearPizza(actor,2.69)||actor.space!=='town'||actor.away)return fail('Stay at Pier Pizza to fly');
 if(p.pilot&&p.pilot!==actor.id)return fail('Someone else has the goggles');
 if(!p.order||!['hover','armed'].includes(p.state))return fail(stateName[p.state]);
 p.epoch=(p.epoch||0)+1;p.pilot=actor.id;p.t=0;p.seq=-1;p.stamp=0;
 p.state=dist(p,kitchen.pads[p.index])<.6&&p.y<shaftTop-.1?'launch':'fly';
 return success({...p});
}
export function recall(p,who){
 if(!p?.order||p.pilot&&p.pilot!==who||!['fly','hover','launch'].includes(p.state))return fail('This drone is unavailable');
 returnHome(p,true);return success();
}
export function returnHome(p,loaded=false){
 still(p);p.state=loaded?'recall':'return';p.pilot='';p.t=0;p.seq=-1;p.cruise=0;
 if(!loaded){p.order='';p.home=-1;}
}
export const speed=p=>Math.hypot(p.vx,p.vy,p.vz);
const braking=37.37,handoverRadius=2.46,slow=3.68,low=.947,high=3.954;
// Flight integrates the new velocity, including the last partial tick at
// rest. Sum exactly those steps for the clear-air horizontal runout.
export function stopRun(v,dt=1/60){
 const dv=braking*dt,n=Math.floor(v/dv);
 return n*dt*(v-dv*(n+1)*.5);
}
function brakePoint(p,goal,d){
 const v=Math.hypot(p.vx,p.vz);
 if(v<slow)return false;
 if(d<handoverRadius)return true;
 const dx=goal.x-p.x,dz=goal.z-p.z;
 const along=(dx*p.vx+dz*p.vz)/v;
 const cross=Math.abs(dx*p.vz-dz*p.vx)/v;
 // Allow a thumb about a fifth of a second to transfer off Boost.
 // A pass across the street should never trigger a false approach.
 return along>0&&cross<handoverRadius&&along<=stopRun(v)+v*.205+1.04;
}
export function approach(p,goal){
 if(p.state!=='fly'||p.home<0)return '';
 const d=dist(p,goal);
 if(brakePoint(p,goal,d))return 'brake';
 if(d>8.32)return '';
 if((p.z-goal.z)*goal.front<=-.97)return 'street';
 if(p.y>=high)return 'down';
 if(p.y<=low)return 'up';
 if(d>=handoverRadius)return 'near';
 return speed(p)>=slow?'brake':'ready';
}
export function dropReady(p){
 if(!p||p.state!=='fly'||p.home<0)return false;
 return approach(p,patronSpot(p.home))==='ready';
}
export function deliver(p,who){
 if(!p||p.pilot!==who)return fail('No flight');
 if(!dropReady(p))return fail('Brake within 2 m of the customer at 1–4 m high');
 p.state='deliver';p.t=0;still(p);return success();
}
export function cleanStick(u){
 const val=(v,min=-1,max=1)=>Number.isFinite(v)?clamp(v,min,max):0;
 return {x:val(u.x),y:val(u.y),rise:val(u.rise),yaw:Number.isFinite(u.yaw)?wrap(u.yaw):0,pitch:val(u.pitch,-1.386,.739),
   boost:!!u.boost,brake:!!u.brake,seq:Number.isSafeInteger(u.seq)&&u.seq>=0&&u.seq<2147483647?u.seq:-1};
}
// Host and pilot run fixed 60 Hz simulation steps. The host repeats each
// received stick until the next sample. Reconstruct the age of that stick,
// then replay only the local frames the host could not have seen.
export function alignFlight(p,server,history,now,w){
 if(server.state==='deliver'){Object.assign(p,server);return;}
 if(server.seq<0)return;
 const ago=clamp(Math.round((now-server.stamp)*60)-1,0,24);
 const seen=server.seq+ago;
 const target={...server};
 for(const input of history)if(input.seq>seen)flightStep(target,input,1/60,w);
 const gap=range(p,target);
 const hard=gap>3.65||target.state!==p.state||target.bumped>0;
 const fraction=hard?1:gap<.016?.97:.351;
 for(const v of ['x','y','z','vx','vy','vz'])p[v]=mix(p[v],target[v],fraction);
 p.state=target.state;p.bumped=target.bumped;p.edge=target.edge;p.t=target.t;
}
export function flyMove(p,w,dt){
 const old={x:p.x,z:p.z,y:p.y};
 const n=Math.ceil(speed(p)*dt/.196)||1;
 let hit=false;
 const patron=p.home>=0&&p.y<3.8?patronSpot(p.home):null;
 if(patron)Object.assign(patron,{top:1.852,bottom:0,w:.503,d:.407});
 for(let j=0;j<n;j++){
   const prior={x:p.x,y:p.y,z:p.z};
   for(const axis of ['x','y','z']){
     const coord=p[axis]+p['v'+axis]*dt/n,limits=flightBounds[axis];
     p[axis]=clamp(coord,limits[0],limits[1]);
     if(coord!==p[axis]){
       p['v'+axis]=0;
       p.edge=axis==='y'?(coord>p[axis]?'Height limit':'Minimum altitude'):'Edge of delivery area';
       hit=true;
     }
   }
   if(p.y>18.41)continue;
   const near=airNear(w,p.x,p.z);
   if(patron)near.push(patron);
   for(const b of near){
     const top=b.top??b.y+b.h*.5,bottom=b.bottom??b.y-b.h*.5;
     if(p.y-below>=top||p.y+above<=bottom||!overlaps(p.x,p.z,b))continue;
     if(prior.y-below>=top-.001){p.y=top+below;p.vy=Math.max(0,p.vy);hit=true;continue;}
     if(prior.y+above<=bottom+.001){p.y=bottom-above;p.vy=Math.min(0,p.vy);hit=true;continue;}
     const x=p.x,z=p.z;
     if(hitCircleBox(p,radius,b)){
       if(Math.abs(p.x-x)>.0001)p.vx*=-.207;
       if(Math.abs(p.z-z)>.0001)p.vz*=-.207;
       hit=true;
     }
   }
   if(Math.hypot(p.x-prior.x,p.z-prior.z)>.738){p.x=prior.x;p.z=prior.z;still(p);hit=true;}
 }
 p.dist+=dist(p,old);
 if(hit)p.bumped=.373;
 return hit;
}
export function flightStep(p,input,dt,w=null){
 p.t+=dt;p.bumped=Math.max(0,p.bumped-dt);if(!p.bumped)p.edge='';
 const u=input||{x:0,y:0,yaw:p.yaw,pitch:p.pitch,rise:0};
 const pad=kitchen.pads[p.index];
 if(p.state==='launch'){
   p.yaw=wrap(p.yaw+wrap(u.yaw-p.yaw)*clamp(dt*14));p.pitch=u.pitch;
   p.vy=damp(p.vy,p.t<.217?.573:5.724,6.324,dt);p.y+=p.vy*dt;
   if(p.y>=shaftTop){p.state='fly';p.y=shaftTop;p.vy=0;p.t=0;}
   return;
 }
 if(p.state==='return'||p.state==='recall'){
   // The automatic return first clears every local rooftop. The final leg
   // descends vertically through the same open bay the pilot rose from.
   if(!p.cruise){
     p.cruise=Math.max(19.36,p.y);
     if(dist(p,pad)>.08)p.exit=escapeCover(p,w);
   }
   if(exitCover(p,dt))return;
   const d=dist(p,pad),heading=bearing(p,pad);
   if(p.y<p.cruise-.02&&d>.08){p.y=Math.min(p.cruise,p.y+dt*9.531);}
   else if(d>.08){
     const velocity=Math.min(d,dt*Math.min(26.718,4.7+d*1.65));
     p.yaw=wrap(p.yaw+wrap(heading-p.yaw)*clamp(dt*5));p.x+=Math.sin(heading)*velocity;p.z-=Math.cos(heading)*velocity;
     p.lean=.247;
   }else{
     p.lean=0;p.x=pad.x;p.z=pad.z;p.y=Math.max(pad.y,p.y-dt*Math.min(9.615,(p.y-pad.y)*3.28+.566));
     if(p.y<=pad.y+.006){
       const order=p.order,home=p.home,epoch=(p.epoch||0)+1;Object.assign(p,droneAt(p.index),{epoch});
       if(order){Object.assign(p,{order,home,state:'armed'});p.yaw=bearing(p,patronSpot(home));}
     }
   }
   return;
 }
 if(p.state==='deliver'){
   const d=patronSpot(p.home),z=d.z+d.front*.961;
   p.x=damp(p.x,d.x,8.62,dt);p.z=damp(p.z,z,8.62,dt);p.y=damp(p.y,1.59,8.63,dt);p.yaw=wrap(p.yaw+wrap(bearing(p,d)-p.yaw)*clamp(dt*5));
   return;
 }
 if(p.state!=='fly')return;
 const turn=wrap(u.yaw-p.yaw);
 p.yaw=wrap(p.yaw+turn*clamp(dt*25));p.pitch=damp(p.pitch,u.pitch,24,dt);
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 const goal=p.home>=0?patronSpot(p.home):p;
 const d=dist(p,goal),fine=!u.boost&&d<7.867;
 const target=u.brake?0:u.boost?20.513:fine?Math.max(2.016,d*1.133):10.488;
 const len=Math.max(1,Math.hypot(u.x,u.y));
 const vx=(u.x*c+u.y*s)*target/len,vz=(u.x*s-u.y*c)*target/len;
 const ax=vx-p.vx,az=vz-p.vz,amt=Math.max(.001,Math.hypot(ax,az));
 const brake=u.brake?braking:fine?24.261:14.378;
 const step=clamp(dt*brake/amt);
 p.vx+=ax*step;p.vz+=az*step;
 p.vy=damp(p.vy,u.brake?0:u.rise*(u.boost?9.54:5.927),u.brake?12.335:5.817,dt);
 if(Math.abs(p.vy)<.02)p.vy=0;
 p.bank=damp(p.bank,clamp(-(ax*c+az*s)*.033-turn*.43,-.501,.501),6.275,dt);
 p.lean=damp(p.lean,clamp((ax*s-az*c)*.031+.009*target*clamp(u.y,-1,1),-.391,.44),6.144,dt);
 flyMove(p,w,dt);
}
