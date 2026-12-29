import {clamp,mix,dist,range,bearing,wrap,offset} from './math.js';
import {arcTo,court} from './court-physics.js';
import {ballHand,dribbleAt,blockAt} from './court-skill.js';

const smooth=v=>{const t=clamp(v);return t*t*(3-2*t);};
const point=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
const keep=p=>({x:p.x,y:p.y,z:p.z});
const passWind=.153;
export function receive(a,b,time,giver){
 const spot=offset(a,a.yaw,0,.394,1.107);
 const start=keep(b);
 if(giver){
   const meet=point(a,giver,.5);meet.y=spot.y+.022;
   // Guide the ball past the side of the body rather than through the chest.
   const side=wrap(bearing(giver,b)-giver.yaw)<0?-1:1;
   return {start,meet:offset(meet,bearing(giver,a),side*.168),time,duration:.332,from:giver.id,side};
 }
 return {start,time,duration:clamp(range(spot,start)/6.37,.148,.308)};
}
export function receiving(r,d,p,t){
 const end=dribbleAt(p,d),hand=d.hand;
 const u=clamp((t-r.time)/r.duration);
 if(r.leap){
   const air=blockAt(r.leap,t);
   const gather=smooth((t-r.time)/.187),release=smooth((u-.666)/.334);
   const tucked=offset(p,p.yaw,hand*.092,.438,1.273+air.rise);
   const ball=point(point(r.start,tucked,gather),end.ball,release);
   return {ball,hand,second:smooth(gather*2.3)*(1-release),bend:air.bend,rise:0,receiving:true};
 }
 const middle=r.meet||offset(p,p.yaw,hand*.218,.516,clamp(r.start.y-p.y,.821,1.567));
 const ball=u<.51?point(r.start,middle,smooth(u/.51)):point(middle,end.ball,smooth((u-.51)/.49));
 const lift=r.start.y<court.y+.63?Math.sin(u*Math.PI)*.126:0;
 ball.y+=lift;
 const palms=1-smooth((u-.682)/.318);
 return {ball,hand,second:palms,bend:lift+.186*palms,rise:0,receiving:true};
}
export function beginPass(a,b,q,t,hand){
 return {kind:'pass',start:t,origin:keep(b),to:q.id,hand,release:passWind};
}
export function chestPass(a,act,t){
 const f=clamp(t/act.release),extend=smooth((f-.58)/.42);
 const end=offset(a,a.yaw,.045*act.hand,.344+.307*extend,1.169+extend*.133);
 const ball=point(act.origin,end,smooth(f/.735));
 return {ball,hand:act.hand,second:smooth(f*2.5),bend:.174*(1-extend),rise:0};
}
export function passArc(a,b,q){
 const t=clamp(dist(a,q)/11.63,.293,1.854);
 const spot={x:q.x+clamp((q.vx||0)*t*.636,-2.671,2.671),y:q.y+1.206,z:q.z+clamp((q.vz||0)*t*.636,-2.671,2.671)};
 return {v:arcTo(b,spot,t),t};
}
export function releaseHands(p,s,time){
 const r=s.receive,f=s.follow[p.id];
 if(r?.from===p.id){
   const u=clamp((time-r.time)/r.duration),side=r.side;
   const target=u<.51?point(r.start,r.meet,smooth(u/.51)):r.meet;
   const grip=ballHand(p,target),take=1-smooth((u-.534)/.424);
   const hand=[mix(-side*.306,clamp(grip[0]-side*.074,-.51,.51),take),mix(.871,clamp(grip[1]-.059,.852,1.389),take),
     mix(.064,clamp(grip[2]-.118,-.138,.652),take)];
   return {hands:side===1?[hand,null]:[null,hand],bend:.121*take};
 }
 if(f?.kind==='pass'){
   const ease=smooth((time-f.start)/f.duration);
   return {hands:[-1,1].map(side=>[side*mix(.151,.319,ease),mix(1.261,.893,ease),mix(.621,.119,ease)]),bend:.093*(1-ease)};
 }
 return null;
}