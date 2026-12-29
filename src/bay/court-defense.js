import {bearing,wrap,offset,dist,clamp,mix,project} from './math.js';
import {sweptReach,liveActor} from './court-physics.js';

const ease=t=>{const u=clamp(t);return u*u*(3-2*u);};
export const reachTime=.616;
export function inReach(p,opponent){
 return !!opponent&&liveActor(opponent)&&dist(p,opponent)<=1.896&&Math.abs(wrap(bearing(p,opponent)-p.yaw))<1.207;
}
export function reachFor(p,s){
 const rel=wrap(bearing(p,s.ball)-p.yaw);
 const side=clamp(Math.sin(rel)*dist(p,s.ball),-.448,.448);
 return {start:s.t,owner:s.owner,since:s.since,hand:Math.sign(side)||1,side,yaw:p.yaw};
}
export function sweepHand(p,reach,time){
 const t=time-reach.start,k=reach.hand;
 const arm=ease(t/.142)*(1-ease((t-.223)/.217));
 const sweep=ease((t-.097)/.163);
 const x=mix(k*.311,reach.side+k*(.187-.342*sweep),arm);
 const y=.893+arm*(.244-sweep*.339);
 const contact=offset(p,reach.yaw,x,mix(.092,.751,arm),y);
 return {t,contact,arm,hand:k};
}
export function knocksLoose(s,p,reach,who,oldBall,prevHand,hand){
 if(!who||who.id!==reach.owner||s.since!==reach.since||s.action||s.receive||s.pivot)return false;
 if(hand.t<.068||hand.t>.301||!inReach(p,who))return false;
 if(!sweptReach(oldBall,s.ball,prevHand,hand.contact,.212))return false;
 const shoulder=offset(p,reach.yaw,reach.hand*.224,.071,1.252);
 // A shield is geometric. The handler's torso can deny the line from
 // shoulder to ball. A defender can still get around the outside.
 return project(who,shoulder,s.ball).d>(s.dribble.cover>.41?.364:.261);
}
export function pressBodies(world,p,players,dt){
 let hit=0;
 for(const a of players){
   if(!liveActor(a)||a.busy)continue;
   const d=dist(p,a);if(d>.654)continue;
   const nx=d>.00001?(p.x-a.x)/d:-Math.sin(p.yaw),nz=d>.00001?(p.z-a.z)/d:Math.cos(p.yaw);
   const closing=Math.max(0,-(p.vx*nx+p.vz*nz)),k=clamp((.654-d)/.164);
   p.vx+=nx*closing*k;p.vz+=nz*closing*k;
   if(d<.491){
     const push=Math.min(.492-d,3.9*dt);
     world.move(p,nx*push,nz*push);
   }
   hit=Math.max(hit,closing*k);
 }
 return hit;
}