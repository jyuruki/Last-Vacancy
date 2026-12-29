import {clamp,range,mix} from './math.js';
import {hoops,newBall,fireBall,ballStep,closestHoop} from './court-physics.js';
import {shoot,finishChoice,beginFinish,context} from './court-skill.js';
import {reachFor,inReach,reachTime} from './court-defense.js';

// Short-lived rendering only. Never writes the host state, scores a goal,
// changes possession or resolves contact with another player.
export function courtPreview(s,player,others,request,gather){
 const who=player.id,mine=s.owner===who;
 const kind=request.type;
 const view={who,kind,age:0,elapsed:0,confirmed:false,serial:s.serial,source:s.since};
 if(kind==='release'&&mine&&gather&&request.held>=.148){
   const {pressure}=context(player,hoops[gather.goal],others,s.guard,s.t);
   const shot=shoot(player,gather,request.held,{hand:gather.hand,pressure,assist:request.assist!==false,
     seed:s.round+s.serial,calibration:request.calibration||0});
   view.ball=fireBall(newBall(),shot.start,shot.velocity,shot.spin);
   view.follow={hand:shot.hand,height:shot.height,duration:.376};
   return view;
 }
 if(kind==='finish'&&mine&&!s.action&&!s.pivot&&!s.receive?.leap){
   const danger=context(player,closestHoop(player),others,s.guard,s.t);
   const choice=finishChoice(player,request.dunk?'dunk':'layup',danger,s.dribble.hand);
   if(!choice.ok)return null;
   view.move={...beginFinish(player,choice,0,danger),id:who,reachFrom:{x:s.ball.x,y:s.ball.y,z:s.ball.z}};
   return view;
 }
 if(!mine&&!s.guard[who]&&!s.follow[who]&&!s.defense?.[who]&&s.air?.id!==who){
   if(kind==='jump'){view.move={id:who,start:0};return view;}
   if(kind==='reach'&&s.owner&&!s.action&&!s.pivot&&!s.receive&&inReach(player,others.find(a=>a.id===s.owner))){
     view.move=reachFor(player,s);return view;
   }
 }
 return null;
}
function readMotion(s,v){
 if(v.kind==='finish')return s.air?.id===v.who?s.air:null;
 if(v.kind==='jump')return s.guard[v.who];
 if(v.kind==='reach')return s.defense?.[v.who];
}
export function advancePreview(v,s,time,dt){
 v.elapsed+=dt;
 const kind=v.kind,who=v.who;
 if(v.elapsed>1.28)return false;
 if(kind==='release'){
   const shot=s.shot,matched=shot?.id===who&&s.serial===v.serial+1;
   if(!matched&&(v.confirmed||s.owner!==who||s.serial!==v.serial||s.since!==v.source||v.elapsed>.69))return false;
   const lag=matched?v.age-(time-s.since):0;
   if(matched&&(lag<=0||shot.broken||shot.scored||s.ball.last||s.owner||s.ball.landed))return false;
   v.confirmed=!!matched;
   // Ease the short lead out before the ball meets the rim. Recompute
   // from observed velocity if a contest changed the launch direction.
   const step=dt*(matched?clamp(.96-lag*5.7,.51,.96):.89);
   v.age+=step;
   ballStep(v.ball,step);
   if(matched&&v.seen!==s){
     const b={...s.ball};
     ballStep(b,clamp(v.age-(s.t-s.since),0,.633));
     const factor=range(b,v.ball)>.93?1:.348;
     for(const key of ['x','y','z','vx','vy','vz'])v.ball[key]=mix(v.ball[key],b[key],factor);
     v.seen=s;
   }
   return !v.ball.landed&&v.age<1.058;
 }
 const real=readMotion(s,v);
 if(real){
   v.confirmed=true;v.move=real;
   if(real.released||real.tipped||s.receive?.leap&&s.owner===who)return false;
 }else if(v.confirmed||v.elapsed>.711||kind==='finish'&&s.owner!==who)return false;
 const target=real?time-real.start:0;
 const bound=kind==='finish'?v.move.release:kind==='reach'?reachTime:.917;
 if(real&&target>=v.age)return false;
 const rate=real?clamp(.94-(v.age-target)*7.3,.43,.94):.86;
 v.age=Math.min(bound-.012,v.age+rate*dt);
 return true;
}
export function previewState(v,s,time){
 const id=v.who,start=time-v.age;
 if(v.kind==='release'){
   return {...s,owner:'',action:null,mode:'shot',ball:v.ball,dribble:null,
     follow:{...s.follow,[id]:{...v.follow,start}},shot:{id}};
 }
 const act={...v.move,start};
 if(v.kind==='finish')return {...s,air:act,action:act};
 if(v.kind==='jump')return {...s,guard:{...s.guard,[id]:act}};
 return {...s,defense:{...s.defense,[id]:act}};
}