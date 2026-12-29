import {kitchen as K,rackSpot,rackAddress,outputRack,byOrder,transferTime} from './pizza-plan.js';
import {menu} from './pizza-food.js';
import {dist} from './math.js';

// Both columns of the Ready rack are visible from the same aisle. Put each
// number on its own section of shelf lip, even for the pan behind another.
export function rackTag(slot){
 const {y}=rackSpot(slot);
 return {x:outputRack.x+1.083,y:y-.103,z:outputRack.z+(slot%2?.241:-.163),width:.379,height:.134};
}
export function traceTag(tag,p,ax,ay,az,last){
 if(ax>-.051||p.x<=tag.x||dist(p,K.ready)>3.032)return;
 const at=(tag.x-p.x)/ax;
 const z=p.z+az*at,y=p.y+ay*at;
 const pad=last===tag?.011:.002;
 if(Math.abs(z-tag.z)>tag.width*.5+pad||Math.abs(y-tag.y)>tag.height*.5+pad)return;
 return {at,x:tag.x,y,z,o:tag};
}
export function tagTarget(w,game,o){
 const {id,rack,number,recipe}=o,t=rackTag(rack);
 const visible=()=>{
   const s=game.state,live=byOrder(s,id);
   return live?.stage==='rack'&&live.rack===rack&&(!live.fromOven||s.t-live.since>=transferTime)&&!game.held;
 };
 const tag=w.focus('ready:'+id,t.x,t.y,t.z,'Lift #'+number,()=>{
   if(visible())game.take(id);
 },{
   ...t,r:3.08,slot:rack,owner:'ready0',hidden:()=>!visible(),
   trace:(...args)=>traceTag(tag,...args),
   sub:()=>rackAddress(rack)+' · '+menu[recipe].name,browse:()=>game.shelf()
 });
 return tag;
}
