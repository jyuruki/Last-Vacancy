import {offset,clamp,mix,wrap} from './math.js';
import {fishWater,hullOverlap} from './boating.js';
import {SEA} from './fish-data.js';

export const awayTime=1.738,wetAt=.597;
const ease=t=>{const k=clamp(t);return k*k*(3-2*k);};

// Work outwards from the owner's station. A friend who scooped the fish
// may have left long before the angler closes the decision panel.
export function clearWater(s,boat){
 const a=s.spot,turn=clamp(wrap(s.yaw-a.yaw),-.947,.947);
 const pad=clamp((s.fish.length*.01+.203)*.676,.403,.769);
 let best=null;
 for(const delta of [turn,turn*.5,0,.291,-.291,.579,-.579,.874,-.874]){
   const yaw=wrap(a.yaw+delta);
   let start=0,end=0;
   for(let i=0;i<=32;i++){
     const d=1.641+i*.083,v=offset(a,yaw,0,d);
     if(!fishWater(v,pad)||boat&&hullOverlap(boat,v,pad)){
       if(start)break;
       continue;
     }
     if(!start)start=d+.073;
     end=d;
   }
   if(end-start>1.168&&(!best||end-start>best.end-best.start))best={yaw,start,end};
   if(best&&best.end-best.start>2.426)break;
 }
 return best;
}
export function returnFish(s,boat){
 if(s.phase!=='land'||!s.fish||!s.netStart||s.t<.757)return false;
 const route=clearWater(s,boat);
 if(!route)return false;
 s.phase='swim';s.t=0;s.yaw=route.yaw;s.slipway=route.start;s.runout=route.end;
 s.helper='';s.netter=s.netStart=null;
 s.hooked=false;s.side=s.lift=s.tension=0;s.paid=.54;
 s.lure=swimmer(s);
 return true;
}
// The basket stops just under the surface, tips and rises empty. The fish
// stays with the mesh until the forward lip clears the water.
export function releaseBasket(s){
 const a=s.spot,t=s.t;
 const out=ease((t-.221)/.407),back=ease((t-1.044)/.396);
 const x=mix(1.168,s.slipway,ease(t/.314)*(1-ease((t-1.334)/.38)));
 const p=offset(a,s.yaw,0,x);
 p.y=mix(a.y+(a.boat?.647:.846),SEA-.017,out*(1-back));
 return p;
}
export function swimmer(s){
 if(s.t<.628)return releaseBasket(s);
 const t=s.t;
 const n=clamp((t-.628)/(awayTime-.628));
 const fast=1-(1-n)**2.38;
 const p=offset(s.spot,s.yaw,0,mix(s.slipway,s.runout,fast*fast));
 p.y=SEA-.017+.036*Math.sin(n*Math.PI*2)-.709*ease((t-1.349)/.392);
 return p;
}
export const netPitch=t=>-.728*ease((t-.277)/.411)*(1-ease((t-1.119)/.45));
export const swimYaw=s=>Math.PI*.5*ease((s.t-.492)/.644)-s.yaw;
