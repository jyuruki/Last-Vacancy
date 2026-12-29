import {droneAt,returnHome,flightStep} from '../../src/bay/drone-flight.js';
import {airNear,overlaps,belly,crown} from '../../src/bay/airspace.js';
import {parks} from '../../src/bay/geography.js';
import {kitchen as K} from '../../src/bay/pizza-plan.js';
import {dist,range} from '../../src/bay/math.js';
export function coverRecalls(w){
 const result={checked:0,failed:[]};
 const sites=[[-11,-42,1.533],[-39,8.286,1.444],[38,-35.691,1.117],[-119,-58.838,1.26]];
 for(const t of parks)if(t.r>1.784)sites.push([t.x+.921,t.z,1.194]);
 const collides=(p,b)=>overlaps(p.x,p.z,b)&&p.y-belly<(b.top??b.y+b.h*.5)-.000001&&p.y+crown>(b.bottom??b.y-b.h*.5)+.000001;
 for(const [x,z,y] of sites){
   const p={...droneAt(result.checked%3),x,z,y,order:'cargo',home:1,state:'hover'};
   if(airNear(w,x,z).some(b=>collides(p,b)))continue;
   returnHome(p,true);
   for(let tick=0;tick<60*19&&p.state!=='armed';tick++){
     const prev={...p};flightStep(p,null,1/60,w);
     if(range(prev,p)>.46){result.failed.push({x,z,tick,why:'jump'});break;}
     if(p.y<18&&dist(p,K.pads[p.index])>1&&airNear(w,p.x,p.z).some(b=>collides(p,b))){
       result.failed.push({x,z,tick,why:'collision',at:[p.x,p.y,p.z]});break;
     }
   }
   if(p.state==='armed'&&p.order==='cargo'&&p.home===1&&range(p,K.pads[p.index])===0)result.checked++;
   else if(result.failed.at(-1)?.x!==x)result.failed.push({x,z,why:'missing parcel'});
 }
 return result;
}