import {clamp,dist,mix,wrap} from './math.js';
import {outputRack} from './pizza-plan.js';

const ease=x=>{const t=clamp(x);return t*t*(3-2*t);};
const placements=new Set(['oven','take','meal','cargo']);
const lifts=new Set(['board','fold','rack','set','throw','held']);
export function newTransfer(from,to,t,staffOpen=false){
 if(!from||t-from.seen>.21||from.stage===to.stage&&from.owner===to.owner)return;
 const lift=to.stage==='held'&&lifts.has(from.stage),place=from.stage==='held'&&placements.has(to.stage);
 if(!(lift||place))return;
 const rack=from.stage==='rack',deep=rack&&from.rack%2===1;
 const loading=.358+.149*clamp(((to.start??0)-(to.since??0))/16);
 const duration=deep?.609:rack?.366:to.stage==='oven'?loading:to.stage==='take'?.377:from.stage==='throw'?.176:.282;
 const lane=outputRack.z+(staffOpen?1.042:-1.042);
 return {from,lift,deep,rack,lane,duration,t,stage:to.stage,actor:lift?to.owner:from.owner,pass:from.stage==='held'&&lift?from.owner:''};
}

// This path only connects two confirmed states. It never reserves the next
// station, blocks a gesture or changes the authoritative conveyor clock.
export function transferAt(motion,t,to){
 const {from,duration,lift,rack,deep,lane,stage}=motion;
 const u=clamp((t-motion.t)/duration);
 if(u>=1||dist(from,to)>3.99)return;
 let q=ease(u),x=mix(from.x,to.x,q),z=mix(from.z,to.z,q),y=mix(from.y,to.y,q);
 let gain=.147;
 if(rack){
   // A rear pan first pulls clear of its neighbour in the same row.
   // Keep it level until it has passed the shelf above and below.
   const out=outputRack.x+1.594;
   const a=deep?.275:0,b=deep?.69:.436;
   const clear=ease((u-a)/(b-a)),hands=ease((u-b)/(1-b));
   const edge=Math.max(out,Math.min(to.x,out+.194));
   const track=deep?mix(from.z,lane,ease(u/a)):from.z;
   x=mix(mix(from.x,edge,clear),to.x,hands);z=mix(track,to.z,hands);
   y=mix(from.y,to.y,hands)+.04*Math.sin(Math.PI*clear)+.089*Math.sin(Math.PI*hands);
   q=hands;gain=0;
 }else if(stage==='oven'){
   // Straighten the leading edge before the pan reaches the side rails.
   z=mix(from.z,to.z,ease(u*2.222));
   x=mix(from.x,to.x,ease((u-.093)/.907));
   y=mix(from.y,Math.max(to.y+.078,from.y+.083),ease(u*2.5));
   y=mix(y,to.y,ease((u-.553)/.447));
   gain=.039;
 }else if(stage==='cargo'){
   // Arrive flat under the skids instead of sweeping up through the hull.
   q=ease(u/.63);z=mix(from.z,to.z,q);y=mix(from.y,to.y,q);gain=.027;
 }else if(!lift)gain=.181;
 y+=gain*Math.sin(Math.PI*u);
 const wasWorking=from.stage==='board'||from.stage==='fold'||from.stage==='throw';
 const actor=lift?(wasWorking?1:ease((u-.07)/.63)):1-ease((u-.378)/.622);
 return {x,y,z,yaw:from.yaw+wrap(to.yaw-from.yaw)*q,scale:mix(from.scale,to.scale,q),u,actor};
}

// Wrists follow the near corners in the cook's coordinate system. Limit
// extension at the shoulders while the pan slides the rest of the way.
export function trayPose(p,tip,weight=1){
 const dx=tip.x-p.x,dz=tip.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 const x=clamp(-dx*c-dz*s,-.156,.156),z=clamp(dx*s-dz*c-.093,.329,.714);
 const height=clamp(tip.y-p.y+.008,.945,1.47);
 const hands=[-1,1].map(side=>{
   const shoulder=side*.233,ix=side*clamp(.425*tip.scale,.298,.409)+x;
   const across=ix-shoulder,dy=height-1.349;
   const stretch=Math.min(1,.676/Math.hypot(across,dy,z));
   return [mix(side*.304,shoulder+across*stretch,weight),mix(.854,1.349+dy*stretch,weight),mix(.071,z*stretch,weight)];
 });
 return {hands,lean:.106*weight,handTilt:[-1.432,-1.432]};
}
